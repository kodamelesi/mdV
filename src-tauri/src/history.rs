//! Earlier versions of documents. Every write the app makes to a document
//! first puts the text it is about to replace aside, in the app's own data
//! folder: one folder per document, one file per version. Nothing is written
//! beside the documents, and nothing leaves the computer.
//!
//! Keeping a version never stands in the way of the write itself: when it
//! fails, the document is still saved.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Versions kept per document.
const MAX_VERSIONS: usize = 50;
/// All versions of one document together, in bytes.
const MAX_BYTES: u64 = 20 * 1024 * 1024;
const MAX_AGE: Duration = Duration::from_secs(90 * 24 * 60 * 60);
/// Saves that follow one another without the user asking (auto-save, ticking
/// tasks) become one version when they are closer together than this.
const MERGE_WITHIN: Duration = Duration::from_secs(5 * 60);
/// In each document's folder: the path of the document it belongs to.
const PATH_FILE: &str = "path.txt";

/// Where the versions are. Unset until the app is set up, and in tests: then
/// nothing is kept.
static ROOT: OnceLock<PathBuf> = OnceLock::new();

/// Set the folder for the versions and take out the ones that are too old.
pub fn start(root: PathBuf) {
    if ROOT.set(root.clone()).is_ok() {
        std::thread::spawn(move || sweep(&root, SystemTime::now()));
    }
}

fn millis(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

/// The folder of one document's versions: a fixed-length name made from its
/// path (FNV-1a), since a path can be too long and holds separators.
fn folder_of(root: &Path, document: &str) -> PathBuf {
    let path = document.strip_prefix(r"\\?\").unwrap_or(document).replace('\\', "/");
    // Only Linux tells `A.md` from `a.md`.
    let path = if cfg!(target_os = "linux") { path } else { path.to_lowercase() };
    let hash = path.bytes().fold(0xcbf2_9ce4_8422_2325_u64, |h, b| (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3));
    root.join(format!("{hash:016x}"))
}

#[derive(serde::Serialize, Debug, Clone, PartialEq)]
pub struct Version {
    /// `<kept>-<written>`: when it was put aside and when it had been written, in milliseconds.
    pub id: String,
    /// When this text was written to the document.
    pub written: u64,
    pub size: u64,
}

/// `<kept>-<written>` and nothing else: the id becomes a file name.
fn parse_id(id: &str) -> Option<(u64, u64)> {
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit());
    let (kept, written) = id.split_once('-')?;
    if !digits(kept) || !digits(written) {
        return None;
    }
    Some((kept.parse().ok()?, written.parse().ok()?))
}

/// The versions in a document's folder, the latest first.
fn versions_in(folder: &Path) -> Vec<Version> {
    let mut found: Vec<(u64, Version)> = fs::read_dir(folder)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|entry| {
            let name = entry.file_name().into_string().ok()?;
            let id = name.strip_suffix(".md")?;
            let (kept, written) = parse_id(id)?;
            Some((kept, Version { id: id.to_string(), written, size: entry.metadata().ok()?.len() }))
        })
        .collect();
    found.sort_by(|a, b| b.0.cmp(&a.0));
    found.into_iter().map(|(_, version)| version).collect()
}

fn file_of(folder: &Path, version: &Version) -> PathBuf {
    folder.join(format!("{}.md", version.id))
}

fn kept_at(version: &Version) -> u64 {
    parse_id(&version.id).map_or(0, |(kept, _)| kept)
}

/// Take out what is over the limits, and the folder once it holds no version.
fn prune(folder: &Path, now: SystemTime) {
    let oldest = millis(now).saturating_sub(MAX_AGE.as_millis() as u64);
    let mut bytes = 0;
    let mut left = 0;
    for (i, version) in versions_in(folder).iter().enumerate() {
        bytes += version.size;
        // The latest one stays whatever its size.
        let over = i >= MAX_VERSIONS || (i > 0 && bytes > MAX_BYTES) || kept_at(version) < oldest;
        if !over || fs::remove_file(file_of(folder, version)).is_err() {
            left += 1;
        }
    }
    if left == 0 {
        let _ = fs::remove_file(folder.join(PATH_FILE));
        // Only when empty.
        let _ = fs::remove_dir(folder);
    }
}

fn sweep(root: &Path, now: SystemTime) {
    for entry in fs::read_dir(root).into_iter().flatten().flatten() {
        if entry.path().is_dir() {
            prune(&entry.path(), now);
        }
    }
}

fn keep_in(root: &Path, document: &str, next: &str, merge: bool, now: SystemTime) -> std::io::Result<()> {
    let path = Path::new(document);
    // Text only, as everything the app reads and writes.
    let Ok(text) = fs::read_to_string(path) else { return Ok(()) };
    if text == next || text.trim().is_empty() {
        return Ok(());
    }
    let folder = folder_of(root, document);
    let kept = versions_in(&folder);
    if let Some(latest) = kept.first() {
        let age = millis(now).saturating_sub(kept_at(latest));
        if merge && age < MERGE_WITHIN.as_millis() as u64 {
            return Ok(());
        }
        if latest.size == text.len() as u64 && fs::read_to_string(file_of(&folder, latest)).is_ok_and(|t| t == text) {
            return Ok(());
        }
    }
    let written = fs::metadata(path).and_then(|m| m.modified()).map_or(millis(now), millis);
    fs::create_dir_all(&folder)?;
    fs::write(folder.join(PATH_FILE), document)?;
    // Two in one millisecond must not become one.
    let stamp = millis(now).max(kept.first().map_or(0, |v| kept_at(v) + 1));
    fs::write(folder.join(format!("{stamp}-{written}.md")), text)?;
    prune(&folder, now);
    Ok(())
}

/// Put aside what `document` holds now, before `next` is written over it.
/// With `merge`, not when the last version is only minutes old.
pub fn keep(document: &str, next: &str, merge: bool) {
    let Some(root) = ROOT.get() else { return };
    if let Err(e) = keep_in(root, document, next, merge, SystemTime::now()) {
        eprintln!("Could not keep the earlier version of {document}: {e}");
    }
}

fn moved_in(root: &Path, old: &str, new: &str) {
    let (from, to) = (folder_of(root, old), folder_of(root, new));
    if from == to || !from.is_dir() {
        return;
    }
    // Another document may have had the new name before: its versions stay.
    if fs::create_dir_all(&to).is_err() {
        return;
    }
    for version in versions_in(&from) {
        let _ = fs::rename(file_of(&from, &version), file_of(&to, &version));
    }
    let _ = fs::write(to.join(PATH_FILE), new);
    let _ = fs::remove_file(from.join(PATH_FILE));
    let _ = fs::remove_dir(&from);
}

/// The document has a new path: its versions go along.
pub fn moved(old: &str, new: &str) {
    if let Some(root) = ROOT.get() {
        moved_in(root, old, new);
    }
}

fn read_in(root: &Path, document: &str, id: &str) -> Result<String, String> {
    parse_id(id).ok_or("invalid")?;
    fs::read_to_string(folder_of(root, document).join(format!("{id}.md"))).map_err(|e| e.to_string())
}

fn delete_in(root: &Path, document: &str) -> Result<(), String> {
    let folder = folder_of(root, document);
    for version in versions_in(&folder) {
        fs::remove_file(file_of(&folder, &version)).map_err(|e| e.to_string())?;
    }
    let _ = fs::remove_file(folder.join(PATH_FILE));
    let _ = fs::remove_dir(&folder);
    Ok(())
}

/// The earlier versions of a document, the latest first.
#[tauri::command(async)]
pub fn list_versions(path: String) -> Vec<Version> {
    ROOT.get().map_or_else(Vec::new, |root| versions_in(&folder_of(root, &path)))
}

/// The text of one of them.
#[tauri::command(async)]
pub fn read_version(path: String, id: String) -> Result<String, String> {
    read_in(ROOT.get().ok_or("no history")?, &path, &id)
}

/// Delete every earlier version of a document. The document itself stays.
#[tauri::command(async)]
pub fn delete_versions(path: String) -> Result<(), String> {
    delete_in(ROOT.get().ok_or("no history")?, &path)
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Scratch {
        dir: PathBuf,
        root: PathBuf,
        doc: String,
    }

    impl Scratch {
        fn new(name: &str) -> Self {
            let dir = std::env::temp_dir().join(format!("mdviewer-history-{name}-{}", std::process::id()));
            fs::remove_dir_all(&dir).ok();
            fs::create_dir_all(&dir).unwrap();
            let doc = dir.join("Plan.md").to_string_lossy().into_owned();
            Scratch { root: dir.join("history"), dir, doc }
        }
        /// Save `text` the way the app does, `at` seconds after the start.
        fn save(&self, text: &str, merge: bool, at: u64) {
            keep_in(&self.root, &self.doc, text, merge, after(at)).unwrap();
            fs::write(&self.doc, text).unwrap();
        }
        fn texts(&self) -> Vec<String> {
            let folder = folder_of(&self.root, &self.doc);
            versions_in(&folder).iter().map(|v| read_in(&self.root, &self.doc, &v.id).unwrap()).collect()
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            fs::remove_dir_all(&self.dir).ok();
        }
    }

    fn after(seconds: u64) -> SystemTime {
        UNIX_EPOCH + Duration::from_secs(1_800_000_000 + seconds)
    }

    #[test]
    fn a_save_keeps_what_was_there() {
        let s = Scratch::new("save");
        s.save("one", false, 0);
        assert!(s.texts().is_empty(), "a new file has nothing before it");
        s.save("two", false, 1);
        s.save("two", false, 2);
        s.save("three", false, 2);
        assert_eq!(s.texts(), ["two", "one"]);
    }

    #[test]
    fn saves_in_a_row_become_one_version() {
        let s = Scratch::new("merge");
        s.save("start", false, 0);
        for i in 0..100 {
            s.save(&format!("typing {i}"), true, 2 + i * 2);
        }
        assert_eq!(s.texts(), ["start"]);
        s.save("later", true, 400);
        assert_eq!(s.texts(), ["typing 99", "start"]);
        // One the user asked for is always kept.
        s.save("asked", false, 401);
        assert_eq!(s.texts(), ["later", "typing 99", "start"]);
    }

    #[test]
    fn old_and_surplus_versions_go() {
        let s = Scratch::new("prune");
        for i in 0..60 {
            s.save(&format!("v{i}"), false, i);
        }
        let texts = s.texts();
        assert_eq!((texts.len(), texts[0].as_str()), (MAX_VERSIONS, "v58"));
        sweep(&s.root, after(89 * 24 * 3600));
        assert_eq!(s.texts().len(), MAX_VERSIONS);
        sweep(&s.root, after(91 * 24 * 3600));
        assert!(s.texts().is_empty());
        assert!(!folder_of(&s.root, &s.doc).exists());
    }

    #[test]
    fn versions_follow_a_renamed_document() {
        let s = Scratch::new("move");
        s.save("one", false, 0);
        s.save("two", false, 1);
        let new = s.dir.join("Road Map.md").to_string_lossy().into_owned();
        moved_in(&s.root, &s.doc, &new);
        assert!(s.texts().is_empty());
        let folder = folder_of(&s.root, &new);
        assert_eq!(versions_in(&folder).len(), 1);
        assert_eq!(fs::read_to_string(folder.join(PATH_FILE)).unwrap(), new);
    }

    #[test]
    fn only_an_id_reads_a_version_and_deleting_leaves_the_document() {
        let s = Scratch::new("read");
        s.save("one", false, 0);
        s.save("two", false, 1);
        for bad in ["", "1", "1-", "../../Plan", "1-2/../3", "+1-2", "path"] {
            assert_eq!(read_in(&s.root, &s.doc, bad), Err("invalid".into()), "{bad}");
        }
        delete_in(&s.root, &s.doc).unwrap();
        assert!(s.texts().is_empty());
        assert_eq!(fs::read_to_string(&s.doc).unwrap(), "two");
    }
}
