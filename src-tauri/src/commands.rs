use std::fs;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

/// Explicitly quit the app — used by the "Close on Escape" setting when
/// closing the last tab. On macOS this is needed because the standard
/// "close window" behavior leaves the app running in the dock.
///
/// SAFETY: this bypasses any pending dirty-tab confirmation. Callers MUST
/// close all dirty tabs via the frontend tab store (which surfaces a
/// confirm() prompt) before invoking this. Currently only invoked from the
/// close-on-ESC flow in `+page.svelte`, which guarantees this — either the
/// last tab is closed via `handleCloseTab` first (dirty prompt included), or
/// the invocation only happens from the home tab when no file tabs exist.
#[tauri::command]
pub fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

/// Extensions the app is allowed to read from / write to on behalf of the
/// web view. MDHero is a markdown app: a document, its links and its saves are
/// text. Bounding the two filesystem commands to this set means that even if a
/// script ever ran in the web view (see the Mermaid/CSP hardening), it cannot
/// turn `read_markdown_file` / `write_markdown_file` into an arbitrary-file
/// read/write primitive against `~/.ssh/id_rsa`, `authorized_keys` and the
/// like. (Felipe Boralli disclosure, 2026-08-14.)
const ALLOWED_TEXT_EXTENSIONS: &[&str] = &["md", "markdown", "mdown", "mkd", "mdx", "txt", "text"];

fn has_allowed_extension(p: &Path) -> bool {
    p.extension()
        .and_then(|e| e.to_str())
        .map(|e| ALLOWED_TEXT_EXTENSIONS.iter().any(|a| a.eq_ignore_ascii_case(e)))
        .unwrap_or(false)
}

#[tauri::command]
pub fn read_markdown_file(path: String) -> Result<String, String> {
    let p = Path::new(&path);

    if !has_allowed_extension(p) {
        return Err(format!("Refusing to read a non-text file: {}", path));
    }

    if !p.exists() {
        return Err(format!("File not found: {}", path));
    }

    if !p.is_file() {
        return Err(format!("Not a file: {}", path));
    }

    fs::read_to_string(p).map_err(|e| {
        // `read_to_string` rejects anything that is not valid UTF-8, which is
        // what a UTF-16 save looks like — Notepad offers it in the same Save As
        // dropdown that produces the BOM in #122. The raw io error ("stream did
        // not contain valid UTF-8") tells a user nothing they can act on.
        if e.kind() == std::io::ErrorKind::InvalidData {
            format!(
                "{} is not UTF-8 encoded, so it cannot be opened. \
                 Re-save it as UTF-8 (in Notepad: File > Save As > Encoding: UTF-8).",
                path
            )
        } else {
            format!("Failed to read file: {}", e)
        }
    })
}

/// Write a document, keeping what it held before as an earlier version.
/// `merge`: a save the user did not ask for, one of many in a row.
#[tauri::command]
pub fn write_markdown_file(path: String, content: String, merge: Option<bool>) -> Result<(), String> {
    let p = Path::new(&path);

    if !has_allowed_extension(p) {
        return Err(format!("Refusing to write a non-text file: {}", path));
    }

    if p.exists() && !p.is_file() {
        return Err(format!("Not a file: {}", path));
    }

    crate::history::keep(&path, &content, merge.unwrap_or(false));
    fs::write(p, content).map_err(|e| format!("Failed to write file: {}", e))
}

/// The current user's home directory.
///
/// `std::env::var("HOME")` is not set on Windows, so every caller that used it
/// failed there — the "Plans" list was permanently empty on Windows builds.
/// Kept dependency-free on purpose: `USERPROFILE` (plus the HOMEDRIVE/HOMEPATH
/// fallback for older/roaming setups) is what Windows actually provides.
pub fn home_dir() -> Option<std::path::PathBuf> {
    #[cfg(windows)]
    {
        if let Some(profile) = std::env::var_os("USERPROFILE").filter(|s| !s.is_empty()) {
            return Some(std::path::PathBuf::from(profile));
        }
        match (
            std::env::var_os("HOMEDRIVE").filter(|s| !s.is_empty()),
            std::env::var_os("HOMEPATH").filter(|s| !s.is_empty()),
        ) {
            (Some(drive), Some(rest)) => {
                let mut joined = std::ffi::OsString::from(drive);
                joined.push(&rest);
                Some(std::path::PathBuf::from(joined))
            }
            _ => None,
        }
    }
    #[cfg(not(windows))]
    {
        std::env::var_os("HOME")
            .filter(|s| !s.is_empty())
            .map(std::path::PathBuf::from)
    }
}

/// Strip Windows' verbatim prefix (`\\?\`) that `canonicalize` returns.
///
/// The prefix is valid but leaks into anything that displays the path, and it
/// breaks naive string handling on the frontend. `\\?\UNC\server\share` folds
/// back to `\\server\share`. No-op on other platforms.
fn strip_verbatim_prefix(path: String) -> String {
    #[cfg(windows)]
    {
        if let Some(rest) = path.strip_prefix(r"\\?\UNC\") {
            return format!(r"\\{}", rest);
        }
        if let Some(rest) = path.strip_prefix(r"\\?\") {
            return rest.to_string();
        }
    }
    path
}

/// The directory the app was started from, kept so a relative path on the
/// command line still means what it meant there after `leave_launch_dir`.
static LAUNCH_DIR: std::sync::OnceLock<std::path::PathBuf> = std::sync::OnceLock::new();

/// Move the process out of the directory it was started from.
///
/// Explorer starts the app in the folder of the document that was opened, and
/// Windows keeps a handle on a process's working directory: that folder could
/// not be renamed or deleted until the app exited, even with every tab closed.
/// The app's own folder is used instead, which nobody renames while it runs.
pub fn leave_launch_dir() {
    let Ok(launch) = std::env::current_dir() else { return };
    let _ = LAUNCH_DIR.set(launch);
    let home = std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(Path::to_path_buf))
        .unwrap_or_else(std::env::temp_dir);
    if std::env::set_current_dir(&home).is_err() {
        let _ = std::env::set_current_dir(std::env::temp_dir());
    }
}

/// `path` as an absolute path; a relative one is relative to the directory
/// the app was started from.
fn absolute_from_launch_dir(path: &Path) -> Result<std::path::PathBuf, String> {
    if path.is_absolute() {
        return Ok(path.to_path_buf());
    }
    let base = match LAUNCH_DIR.get() {
        Some(dir) => dir.clone(),
        None => std::env::current_dir()
            .map_err(|e| format!("Failed to determine current directory: {}", e))?,
    };
    Ok(base.join(path))
}

#[tauri::command]
pub fn resolve_path(path: String) -> Result<String, String> {
    let absolute = absolute_from_launch_dir(Path::new(&path))?;

    absolute
        .canonicalize()
        .unwrap_or(absolute)
        .to_str()
        .map(|s| strip_verbatim_prefix(s.to_string()))
        .ok_or_else(|| format!("Path is not valid UTF-8: {}", path))
}

/// Whether a path exists on disk. Used by the local-file-link handler (#30)
/// to surface a graceful "file not found" toast before attempting to open,
/// instead of silently no-opping or replacing the current document.
#[tauri::command]
pub fn path_exists(path: String) -> bool {
    Path::new(&path).exists()
}

/// Allow the webview's asset protocol to serve specific image files — but only
/// files a document is entitled to.
///
/// The frontend resolves every local `<img src>` to an absolute path during
/// rendering and hands the list here (issue #31). Each path is canonicalized
/// (so symlinks cannot smuggle a file in) and must sit inside one of the
/// document's asset roots, see [`asset_roots`]. Anything else is refused and
/// returned to the caller so it can be logged. There is no static scope in
/// `tauri.conf.json` any more: the only files the webview can ever fetch are
/// the ones a document legitimately referenced from its own tree.
///
/// Why the bound matters: DOMPurify is the only thing between a markdown file
/// and script execution in the webview, and `csp` is null. Before this check a
/// document could write `![x](../../../.ssh/id_rsa)` and make that file
/// fetchable, so a single sanitizer bypass would have been a file-exfiltration
/// primitive across the whole disk. Now it is bounded to what the user opened.
#[tauri::command]
pub fn allow_assets(
    app: AppHandle,
    document_path: String,
    pinned_folders: Vec<String>,
    paths: Vec<String>,
) -> Result<Vec<String>, String> {
    let (allowed, rejected) = partition_assets(Path::new(&document_path), &pinned_folders, &paths);
    let scope = app.asset_protocol_scope();
    for p in &allowed {
        scope
            .allow_file(p)
            .map_err(|e| format!("Failed to allow asset {}: {}", p.display(), e))?;
    }
    Ok(rejected)
}

/// Split the requested asset paths into the canonical files that may be
/// served and the requests that must be refused. Pure so it can be tested
/// without an app handle.
pub fn partition_assets(
    document_path: &Path,
    pinned_folders: &[String],
    paths: &[String],
) -> (Vec<PathBuf>, Vec<String>) {
    let ceiling = home_dir().and_then(|h| fs::canonicalize(h).ok());
    partition_assets_below(document_path, pinned_folders, paths, ceiling.as_deref())
}

/// [`partition_assets`] with an explicit ceiling for the git-root walk; see
/// [`git_root`]. Split out so the ceiling is testable without a real home.
fn partition_assets_below(
    document_path: &Path,
    pinned_folders: &[String],
    paths: &[String],
    ceiling: Option<&Path>,
) -> (Vec<PathBuf>, Vec<String>) {
    let roots = asset_roots(document_path, pinned_folders, ceiling);
    let mut allowed = Vec::new();
    let mut rejected = Vec::new();
    for p in paths {
        match fs::canonicalize(p) {
            Ok(c) if c.is_file() && roots.iter().any(|r| c.starts_with(r)) => allowed.push(c),
            _ => rejected.push(p.clone()),
        }
    }
    (allowed, rejected)
}

/// The directory trees a document may load images from:
///
/// 1. the directory the document lives in — widened to the enclosing git
///    checkout when there is one, because `docs/guide.md` referencing
///    `../assets/diagram.png` is how repositories are laid out;
/// 2. every folder the user pinned in the sidebar — an explicit act of trust
///    and the escape hatch for vaults that keep attachments beside the notes
///    tree rather than inside it.
///
/// Everything is canonicalized so comparison happens on real paths. A document
/// that does not exist on disk (`new://`, `paste://`) contributes no root, so
/// only pinned folders remain.
fn asset_roots(document_path: &Path, pinned_folders: &[String], ceiling: Option<&Path>) -> Vec<PathBuf> {
    let mut roots = Vec::new();
    if let Ok(doc) = fs::canonicalize(document_path) {
        if let Some(dir) = doc.parent() {
            roots.push(git_root(dir, ceiling).unwrap_or_else(|| dir.to_path_buf()));
        }
    }
    for folder in pinned_folders {
        if let Ok(f) = fs::canonicalize(folder) {
            if f.is_dir() {
                roots.push(f);
            }
        }
    }
    roots
}

/// Nearest ancestor (including `dir` itself) that holds a `.git` entry — a
/// directory for a normal checkout, a file for worktrees and submodules.
///
/// The walk never reaches `ceiling` (the home directory in production), any
/// ancestor of it, or a filesystem root. Without that, a dotfiles repo at
/// `~/.git` would widen every document under home to the whole home
/// directory — exactly the exposure this bound exists to remove.
fn git_root(dir: &Path, ceiling: Option<&Path>) -> Option<PathBuf> {
    dir.ancestors()
        .take_while(|a| a.parent().is_some() && ceiling.map_or(true, |c| !c.starts_with(a)))
        .find(|a| a.join(".git").exists())
        .map(Path::to_path_buf)
}

#[tauri::command]
pub fn list_claude_plans() -> Result<Vec<PlanFile>, String> {
    let home = home_dir().ok_or_else(|| "Cannot determine home directory".to_string())?;
    let plans_dir = home.join(".claude").join("plans");

    if !plans_dir.exists() {
        return Ok(Vec::new());
    }

    let mut plans: Vec<PlanFile> = Vec::new();

    let entries =
        fs::read_dir(&plans_dir).map_err(|e| format!("Failed to read plans directory: {}", e))?;

    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            if let Some(ext) = path.extension() {
                if ext == "md" || ext == "markdown" {
                    let name = path
                        .file_name()
                        .map(|n| n.to_string_lossy().to_string())
                        .unwrap_or_default();
                    let modified = entry
                        .metadata()
                        .ok()
                        .and_then(|m| m.modified().ok())
                        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                        .map(|d| d.as_millis() as u64)
                        .unwrap_or(0);
                    plans.push(PlanFile {
                        name,
                        path: path.to_string_lossy().to_string(),
                        modified,
                    });
                }
            }
        }
    }

    // Sort by most recent first
    plans.sort_by(|a, b| b.modified.cmp(&a.modified));

    Ok(plans)
}

#[derive(serde::Serialize)]
pub struct PlanFile {
    pub name: String,
    pub path: String,
    pub modified: u64,
}

// `async` runs the scan off the main thread, so a big or slow folder can't
// freeze the window while it is read.
#[tauri::command(async)]
pub fn list_folder_md_files(folder: String, max_depth: Option<u32>) -> Result<Vec<MdFile>, String> {
    let root = Path::new(&folder);
    if !root.exists() || !root.is_dir() {
        return Ok(Vec::new());
    }

    let depth_limit = max_depth.unwrap_or(3);
    let mut files: Vec<MdFile> = Vec::new();
    collect_md_files(root, root, depth_limit, 0, &mut files);

    // Sort by most recent first
    files.sort_by(|a, b| b.modified.cmp(&a.modified));

    // Cap at 50 files to keep UI fast
    files.truncate(50);

    Ok(files)
}

fn collect_md_files(
    root: &Path,
    dir: &Path,
    max_depth: u32,
    current_depth: u32,
    files: &mut Vec<MdFile>,
) {
    if current_depth > max_depth {
        return;
    }

    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };

    for entry in entries.flatten() {
        let path = entry.path();

        // Skip hidden directories/files
        if let Some(name) = path.file_name() {
            if name.to_string_lossy().starts_with('.') {
                continue;
            }
        }

        // Take the type from the listing: asking again is a round trip per
        // entry on a slow share. A symlink is still resolved, so linked
        // folders and files are followed.
        let (is_dir, is_file) = match entry.file_type() {
            Ok(t) if t.is_symlink() => (path.is_dir(), path.is_file()),
            Ok(t) => (t.is_dir(), t.is_file()),
            Err(_) => continue,
        };

        // Skip common non-content directories
        if is_dir {
            if let Some(name) = path.file_name() {
                let n = name.to_string_lossy();
                if matches!(
                    n.as_ref(),
                    "node_modules"
                        | "target"
                        | "dist"
                        | "build"
                        | ".git"
                        | "__pycache__"
                        | "vendor"
                ) {
                    continue;
                }
            }
            collect_md_files(root, &path, max_depth, current_depth + 1, files);
            continue;
        }

        if is_file {
            if let Some(ext) = path.extension() {
                if ext == "md" || ext == "markdown" || ext == "mdown" || ext == "mkd" {
                    let name = path
                        .file_name()
                        .map(|n| n.to_string_lossy().to_string())
                        .unwrap_or_default();

                    // Relative path from the root folder
                    let rel_path = path
                        .strip_prefix(root)
                        .map(|p| p.to_string_lossy().to_string())
                        .unwrap_or_default();

                    let modified = entry
                        .metadata()
                        .ok()
                        .and_then(|m| m.modified().ok())
                        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                        .map(|d| d.as_millis() as u64)
                        .unwrap_or(0);

                    files.push(MdFile {
                        name,
                        path: path.to_string_lossy().to_string(),
                        rel_path,
                        modified,
                    });
                }
            }
        }
    }
}

#[derive(serde::Serialize)]
pub struct TreeEntry {
    name: String,
    path: String,
    directory: bool,
}

pub(crate) fn is_markdown(path: &Path) -> bool {
    path.extension().and_then(|v| v.to_str()).is_some_and(|ext| {
        ["md", "markdown", "mdown", "mkd", "mdx"].iter().any(|x| x.eq_ignore_ascii_case(ext))
    })
}

// Ignore hidden entries and links at every level. A junction may point back
// to an ancestor or outside the selected workspace.
fn tree_kind(entry: &fs::DirEntry) -> Option<fs::FileType> {
    if entry.file_name().to_string_lossy().starts_with('.') {
        return None;
    }
    let kind = entry.file_type().ok()?;
    if kind.is_symlink() { return None; }
    #[cfg(windows)]
    if kind.is_dir() {
        use std::os::windows::fs::MetadataExt;
        if entry.metadata().ok()?.file_attributes() & 0x400 != 0 { return None; }
    }
    Some(kind)
}

// Stop at the first Markdown document. Keep a worklist instead of a recursive
// call stack and release directory handles before descending.
fn contains_markdown(root: &Path) -> bool {
    let mut pending = vec![root.to_path_buf()];
    while let Some(folder) = pending.pop() {
        let Ok(entries) = fs::read_dir(folder) else { continue };
        for entry in entries.flatten() {
            let Some(kind) = tree_kind(&entry) else { continue };
            if kind.is_file() && is_markdown(&entry.path()) { return true; }
            if kind.is_dir() { pending.push(entry.path()); }
        }
    }
    false
}

#[tauri::command(async)]
pub fn list_tree_entries(folder: String) -> Result<Vec<TreeEntry>, String> {
    let mut children = Vec::new();
    for entry in fs::read_dir(folder).map_err(|e| e.to_string())?.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let Some(kind) = tree_kind(&entry) else { continue };
        let path = entry.path();
        if (kind.is_dir() && contains_markdown(&path)) || (kind.is_file() && has_allowed_extension(&path)) {
            children.push(TreeEntry {
                name,
                path: path.to_string_lossy().into_owned(),
                directory: kind.is_dir(),
            });
        }
    }
    Ok(children)
}

#[derive(serde::Serialize)]
pub struct MdFile {
    pub name: String,
    pub path: String,
    pub rel_path: String,
    pub modified: u64,
}

#[cfg(test)]
mod fs_scope_tests {
    use super::test_support::scratch;
    use super::{has_allowed_extension, read_markdown_file, write_markdown_file};
    use std::fs;
    use std::path::Path;

    #[test]
    fn text_extensions_are_allowed_case_insensitively() {
        for ok in ["/x/a.md", "/x/a.MARKDOWN", "/x/a.Txt", "/x/a.mkd", "/x/a.mdx"] {
            assert!(has_allowed_extension(Path::new(ok)), "{ok} should be allowed");
        }
    }

    #[test]
    fn sensitive_and_extensionless_paths_are_refused() {
        for bad in [
            "/home/u/.ssh/id_rsa",
            "/home/u/.ssh/authorized_keys",
            "/etc/passwd",
            "/home/u/.bashrc",
            "/home/u/a.sh",
            "/home/u/a.exe",
            "/home/u/Makefile",
        ] {
            assert!(!has_allowed_extension(Path::new(bad)), "{bad} should be refused");
        }
    }

    #[test]
    fn read_and_write_reject_a_non_text_path_before_touching_disk() {
        // The path does not exist; the extension guard must fire first, so the
        // error is the refusal, never a "file not found".
        let err = read_markdown_file("/home/u/.ssh/id_rsa".into()).unwrap_err();
        assert!(err.contains("Refusing to read"), "got: {err}");
        let err = write_markdown_file("/root/.ssh/authorized_keys".into(), "x".into(), None).unwrap_err();
        assert!(err.contains("Refusing to write"), "got: {err}");
    }

    #[test]
    fn a_utf8_bom_is_returned_to_the_caller_untouched() {
        // #122 is fixed in the renderer, not here, because the Quick Look
        // extension never calls this command. Pinning the pass-through keeps
        // the read non-destructive: a BOM'd file that is edited and saved is
        // written back with its signature intact, rather than silently having
        // its encoding changed.
        let dir = scratch("bom");
        let file = dir.join("bom.md");
        fs::write(&file, b"\xEF\xBB\xBF# Head\n").unwrap();

        let got = read_markdown_file(file.to_string_lossy().into_owned()).unwrap();
        assert_eq!(got, "\u{FEFF}# Head\n");

        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn a_non_utf8_file_reports_the_encoding_rather_than_the_io_error() {
        // Notepad offers UTF-16 in the same Save As dropdown that produces the
        // BOM in #122. `read_to_string` rejects it with "stream did not contain
        // valid UTF-8", which tells a user nothing actionable.
        let dir = scratch("utf16");
        let file = dir.join("utf16.md");
        // UTF-16 LE BOM followed by "# Hi"
        fs::write(&file, b"\xFF\xFE\x23\x00\x20\x00\x48\x00\x69\x00").unwrap();

        let err = read_markdown_file(file.to_string_lossy().into_owned()).unwrap_err();
        assert!(err.contains("not UTF-8 encoded"), "got: {err}");
        assert!(err.contains("Re-save it as UTF-8"), "got: {err}");
        assert!(!err.contains("stream did not contain"), "raw io error leaked: {err}");

        fs::remove_dir_all(&dir).ok();
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::strip_verbatim_prefix;

    #[test]
    fn strips_the_verbatim_prefix_canonicalize_returns() {
        assert_eq!(
            strip_verbatim_prefix(r"\\?\C:\Users\hugo\a.md".to_string()),
            r"C:\Users\hugo\a.md"
        );
        assert_eq!(
            strip_verbatim_prefix(r"\\?\UNC\server\share\a.md".to_string()),
            r"\\server\share\a.md"
        );
        assert_eq!(
            strip_verbatim_prefix(r"C:\Users\hugo\a.md".to_string()),
            r"C:\Users\hugo\a.md"
        );
    }
}

#[cfg(test)]
pub(crate) mod test_support {
    use std::fs;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static COUNTER: AtomicUsize = AtomicUsize::new(0);

    /// A fresh directory under the OS temp dir. On macOS that lives behind a
    /// symlink (`/var` → `/private/var`), which is deliberate: it proves the
    /// comparison happens on canonical paths, not on the strings handed in.
    ///
    /// The counter is what keeps directories distinct: every test in a binary
    /// shares one `process::id()`, and the harness runs them on threads.
    pub fn scratch(prefix: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "mdhero-{}-{}-{}",
            prefix,
            std::process::id(),
            COUNTER.fetch_add(1, Ordering::SeqCst)
        ));
        // Windows hands out process ids again, so a folder a past run left
        // behind can carry this very name; start from an empty one.
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }
}

#[cfg(test)]
mod asset_scope_tests {
    use super::test_support::scratch;
    use super::{partition_assets, partition_assets_below};
    use std::fs;
    use std::path::Path;


    fn touch(path: &Path) -> String {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, b"x").unwrap();
        path.to_string_lossy().into_owned()
    }

    fn s(p: &Path) -> String {
        p.to_string_lossy().into_owned()
    }

    #[test]
    fn accepts_an_image_beside_the_document_and_returns_it_canonical() {
        let dir = scratch("asset-scope");
        let doc = dir.join("note.md");
        touch(&doc);
        let pic = touch(&dir.join("pic.png"));

        let (allowed, rejected) = partition_assets(&doc, &[], &[pic.clone()]);

        assert_eq!(allowed, vec![fs::canonicalize(&pic).unwrap()]);
        assert!(rejected.is_empty());
    }

    #[test]
    fn accepts_images_in_subfolders_of_the_document() {
        let dir = scratch("asset-scope");
        let doc = dir.join("note.md");
        touch(&doc);
        let pic = touch(&dir.join("img").join("deep").join("pic.png"));

        let (allowed, rejected) = partition_assets(&doc, &[], &[pic]);

        assert_eq!(allowed.len(), 1);
        assert!(rejected.is_empty());
    }

    #[test]
    fn rejects_traversal_above_the_document_tree() {
        let dir = scratch("asset-scope");
        let doc = dir.join("notes").join("note.md");
        touch(&doc);
        let secret = touch(&dir.join("secret.txt"));
        // Exactly what `![x](../secret.txt)` resolves to in the renderer.
        let traversal = s(&dir.join("notes").join("..").join("secret.txt"));

        let (allowed, rejected) = partition_assets(&doc, &[], &[secret.clone(), traversal.clone()]);

        assert!(allowed.is_empty());
        assert_eq!(rejected, vec![secret, traversal]);
    }

    #[test]
    fn widens_to_the_enclosing_git_checkout_but_no_further() {
        let dir = scratch("asset-scope");
        let repo = dir.join("repo");
        fs::create_dir_all(repo.join(".git")).unwrap();
        let doc = repo.join("docs").join("guide.md");
        touch(&doc);
        let inside = touch(&repo.join("assets").join("diagram.png"));
        let above = touch(&dir.join("outside.png"));

        let (allowed, rejected) = partition_assets(&doc, &[], &[inside.clone(), above.clone()]);

        assert_eq!(allowed, vec![fs::canonicalize(&inside).unwrap()]);
        assert_eq!(rejected, vec![above]);
    }

    #[test]
    fn never_widens_to_the_ceiling_or_above_it() {
        // A dotfiles checkout at ~/.git must not turn "~" into an asset root.
        let dir = scratch("asset-scope");
        let home = dir.join("home");
        fs::create_dir_all(home.join(".git")).unwrap();
        fs::create_dir_all(dir.join(".git")).unwrap(); // and one above home
        let doc = home.join("notes").join("note.md");
        touch(&doc);
        let elsewhere = touch(&home.join("Pictures").join("pic.png"));
        let beside = touch(&home.join("notes").join("pic.png"));
        let ceiling = fs::canonicalize(&home).unwrap();

        let (allowed, rejected) =
            partition_assets_below(&doc, &[], &[elsewhere.clone(), beside.clone()], Some(&ceiling));

        assert_eq!(allowed, vec![fs::canonicalize(&beside).unwrap()]);
        assert_eq!(rejected, vec![elsewhere]);
    }

    #[test]
    fn a_checkout_below_the_ceiling_still_widens() {
        let dir = scratch("asset-scope");
        let home = dir.join("home");
        let repo = home.join("code").join("repo");
        fs::create_dir_all(repo.join(".git")).unwrap();
        let doc = repo.join("docs").join("guide.md");
        touch(&doc);
        let inside = touch(&repo.join("assets").join("d.png"));
        let ceiling = fs::canonicalize(&home).unwrap();

        let (allowed, rejected) = partition_assets_below(&doc, &[], &[inside], Some(&ceiling));

        assert_eq!(allowed.len(), 1);
        assert!(rejected.is_empty());
    }

    #[test]
    fn a_git_file_marks_a_checkout_too() {
        // Worktrees and submodules keep a `.git` *file*, not a directory.
        let dir = scratch("asset-scope");
        let repo = dir.join("wt");
        touch(&repo.join(".git"));
        let doc = repo.join("docs").join("guide.md");
        touch(&doc);
        let inside = touch(&repo.join("assets").join("diagram.png"));

        let (allowed, _) = partition_assets(&doc, &[], &[inside]);

        assert_eq!(allowed.len(), 1);
    }

    #[test]
    fn a_pinned_folder_is_an_allowed_root() {
        let dir = scratch("asset-scope");
        let doc = dir.join("notes").join("note.md");
        touch(&doc);
        let shared = touch(&dir.join("attachments").join("pic.png"));

        let (allowed, rejected) = partition_assets(&doc, &[], &[shared.clone()]);
        assert!(allowed.is_empty());
        assert_eq!(rejected, vec![shared.clone()]);

        let pinned = vec![s(&dir.join("attachments"))];
        let (allowed, rejected) = partition_assets(&doc, &pinned, &[shared]);
        assert_eq!(allowed.len(), 1);
        assert!(rejected.is_empty());
    }

    #[test]
    fn a_pinned_folder_does_not_match_by_string_prefix() {
        let dir = scratch("asset-scope");
        let doc = dir.join("elsewhere").join("note.md");
        touch(&doc);
        let pic = touch(&dir.join("attachments-private").join("pic.png"));

        let pinned = vec![s(&dir.join("attachments"))];
        fs::create_dir_all(dir.join("attachments")).unwrap();
        let (allowed, rejected) = partition_assets(&doc, &pinned, &[pic.clone()]);

        assert!(allowed.is_empty());
        assert_eq!(rejected, vec![pic]);
    }

    #[cfg(unix)]
    #[test]
    fn rejects_a_symlink_that_escapes_the_tree() {
        let dir = scratch("asset-scope");
        let doc = dir.join("notes").join("note.md");
        touch(&doc);
        let secret = dir.join("secret.txt");
        touch(&secret);
        let link = dir.join("notes").join("innocent.png");
        std::os::unix::fs::symlink(&secret, &link).unwrap();

        let (allowed, rejected) = partition_assets(&doc, &[], &[s(&link)]);

        assert!(allowed.is_empty());
        assert_eq!(rejected, vec![s(&link)]);
    }

    #[test]
    fn rejects_missing_files_and_directories() {
        let dir = scratch("asset-scope");
        let doc = dir.join("note.md");
        touch(&doc);
        fs::create_dir_all(dir.join("folder")).unwrap();
        let missing = s(&dir.join("nope.png"));
        let folder = s(&dir.join("folder"));

        let (allowed, rejected) = partition_assets(&doc, &[], &[missing.clone(), folder.clone()]);

        assert!(allowed.is_empty());
        assert_eq!(rejected, vec![missing, folder]);
    }

    #[test]
    fn a_document_that_is_not_on_disk_gets_only_pinned_roots() {
        let dir = scratch("asset-scope");
        let pic = touch(&dir.join("pic.png"));
        let doc = Path::new("paste://1");

        let (allowed, rejected) = partition_assets(doc, &[], &[pic.clone()]);
        assert!(allowed.is_empty());
        assert_eq!(rejected, vec![pic.clone()]);

        let (allowed, _) = partition_assets(doc, &[s(&dir)], &[pic]);
        assert_eq!(allowed.len(), 1);
    }
}

// --- Document graph ---------------------------------------------------------

/// One Markdown document of a scanned folder, with the link targets found in
/// it exactly as written. The front end decides which of them point at
/// another document of the folder.
#[derive(serde::Serialize, Debug)]
pub struct LinkedFile {
    pub name: String,
    pub path: String,
    pub rel_path: String,
    /// `[text](target)` and `[label]: target`, without URLs.
    pub links: Vec<String>,
    /// `[[target]]` and `[[target|label]]`.
    pub wikilinks: Vec<String>,
    /// `#tag` in the text and `tags:` in the front matter, without the `#`.
    pub tags: Vec<String>,
}

#[derive(serde::Serialize, Debug)]
pub struct DocumentLinks {
    pub files: Vec<LinkedFile>,
    /// True when the folder holds more documents than `MAX_GRAPH_FILES`.
    pub truncated: bool,
}

/// A graph of more documents than this is unreadable and slow to lay out.
const MAX_GRAPH_FILES: usize = 1500;
/// A bigger file is listed, but not read for links.
const MAX_LINK_SCAN_BYTES: u64 = 2 * 1024 * 1024;
const SKIPPED_FOLDERS: [&str; 6] = ["node_modules", "target", "dist", "build", "__pycache__", "vendor"];

/// A Markdown document found by `markdown_files`, with its text unless the
/// file is bigger than `MAX_LINK_SCAN_BYTES` or cannot be read.
pub(crate) struct FolderDocument {
    pub name: String,
    pub path: String,
    pub rel_path: String,
    pub text: Option<String>,
}

/// The Markdown documents of `folder` and the folders below it, at most
/// `MAX_GRAPH_FILES` of them: the second value is true when there are more.
/// Hidden entries, symlinks and `SKIPPED_FOLDERS` are left out. Sorted, so the
/// same folder always gives the same list.
pub(crate) fn markdown_files(folder: &str) -> (Vec<FolderDocument>, bool) {
    let root = Path::new(folder);
    let mut files = Vec::new();
    if !root.is_dir() {
        return (files, false);
    }
    let mut pending = vec![root.to_path_buf()];
    while let Some(dir) = pending.pop() {
        let Ok(entries) = fs::read_dir(&dir) else { continue };
        let mut entries: Vec<_> = entries.flatten().collect();
        entries.sort_by_key(|e| e.file_name());
        for entry in entries {
            let Some(kind) = tree_kind(&entry) else { continue };
            let path = entry.path();
            if kind.is_dir() {
                let name = entry.file_name();
                if !SKIPPED_FOLDERS.iter().any(|s| name.eq_ignore_ascii_case(s)) {
                    pending.push(path);
                }
                continue;
            }
            if !kind.is_file() || !is_markdown(&path) {
                continue;
            }
            if files.len() >= MAX_GRAPH_FILES {
                return (files, true);
            }
            let small = entry.metadata().map(|m| m.len() <= MAX_LINK_SCAN_BYTES).unwrap_or(false);
            let text = if small { fs::read(&path).ok() } else { None };
            files.push(FolderDocument {
                name: entry.file_name().to_string_lossy().into_owned(),
                rel_path: path.strip_prefix(root).map(|p| p.to_string_lossy().into_owned()).unwrap_or_default(),
                path: path.to_string_lossy().into_owned(),
                text: text.map(|bytes| String::from_utf8_lossy(&bytes).into_owned()),
            });
        }
    }
    (files, false)
}

// `async` keeps the window responsive while a big folder is read.
#[tauri::command(async)]
pub fn scan_document_links(folder: String) -> Result<DocumentLinks, String> {
    let (documents, truncated) = markdown_files(&folder);
    let files = documents
        .into_iter()
        .map(|doc| {
            let (links, wikilinks) = doc.text.as_deref().map(extract_links).unwrap_or_default();
            let tags = doc.text.as_deref().map(extract_tags).unwrap_or_default();
            LinkedFile { name: doc.name, path: doc.path, rel_path: doc.rel_path, links, wikilinks, tags }
        })
        .collect();
    Ok(DocumentLinks { files, truncated })
}

#[derive(serde::Serialize, Debug)]
pub struct SearchMatch {
    pub name: String,
    pub path: String,
    pub rel_path: String,
    /// Line of the match, from 0.
    pub line: usize,
    /// The line's text, trimmed and cut to `MAX_SEARCH_LINE_CHARS`.
    pub text: String,
}

#[derive(serde::Serialize, Debug)]
pub struct FolderSearch {
    pub matches: Vec<SearchMatch>,
    /// True when there are more matches or more documents than are returned.
    pub truncated: bool,
}

const MAX_SEARCH_MATCHES: usize = 500;
/// One document full of the word must not use up the whole list.
const MAX_SEARCH_MATCHES_PER_FILE: usize = 30;
const MAX_SEARCH_LINE_CHARS: usize = 240;

/// One character folded for a search that ignores case. Every character
/// gives exactly one, so a position in the folded text is the same position
/// in the original. The Turkish `I`, `ı` and `İ` fold to `i` with the plain
/// one: the usual lower-casing turns `İ` into two characters and keeps `ı`
/// apart from `i`, so "istanbul" would not find "İstanbul".
pub(crate) fn fold_char(c: char) -> char {
    match c {
        'I' | 'ı' | 'İ' => 'i',
        _ => {
            let mut lower = c.to_lowercase();
            match (lower.next(), lower.next()) {
                (Some(l), None) => l,
                _ => c,
            }
        }
    }
}

fn fold(text: &str) -> String {
    text.chars().map(fold_char).collect()
}

/// The lines of the folder's Markdown documents that contain `query`, case
/// ignored. A query shorter than two characters finds nothing.
#[tauri::command(async)]
pub fn search_folder(folder: String, query: String) -> Result<FolderSearch, String> {
    let needle = fold(query.trim());
    let mut matches = Vec::new();
    if needle.chars().count() < 2 {
        return Ok(FolderSearch { matches, truncated: false });
    }
    let (documents, mut truncated) = markdown_files(&folder);
    'files: for doc in documents {
        let Some(text) = doc.text else { continue };
        let mut in_file = 0;
        for (line, raw) in text.lines().enumerate() {
            let Some(at) = fold(raw).find(&needle) else { continue };
            if matches.len() >= MAX_SEARCH_MATCHES {
                truncated = true;
                break 'files;
            }
            if in_file >= MAX_SEARCH_MATCHES_PER_FILE {
                truncated = true;
                break;
            }
            in_file += 1;
            // `at` is a byte offset in the folded line; the excerpt wants
            // characters, which are the same in both.
            let before = fold(raw)[..at].chars().count();
            matches.push(SearchMatch {
                name: doc.name.clone(),
                path: doc.path.clone(),
                rel_path: doc.rel_path.clone(),
                line,
                text: search_excerpt(raw, before),
            });
        }
    }
    Ok(FolderSearch { matches, truncated })
}

/// The part of `line` shown for a match `before` characters in: the whole
/// line when it is short, else a window that starts a little before the match.
fn search_excerpt(line: &str, before: usize) -> String {
    let trimmed = line.trim();
    if trimmed.chars().count() <= MAX_SEARCH_LINE_CHARS {
        return trimmed.to_string();
    }
    let skip = before.saturating_sub(40);
    let mut cut: String = line.chars().skip(skip).take(MAX_SEARCH_LINE_CHARS).collect();
    if skip > 0 {
        cut.insert(0, '…');
    }
    cut.push('…');
    cut
}

/// True for `https:`, `mailto:` and the like, which never name a document of
/// the folder. A Windows drive (`C:\notes\a.md`) is a path, not a scheme.
pub(crate) fn is_url_target(target: &str) -> bool {
    if target.starts_with("//") {
        return true;
    }
    let Some(colon) = target.find(':') else { return false };
    let scheme = &target[..colon];
    scheme.len() > 1
        && scheme.starts_with(|c: char| c.is_ascii_alphabetic())
        && scheme.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '.' | '-'))
        && !scheme.eq_ignore_ascii_case("file")
}

/// The link targets in a Markdown text: `(links, wikilinks)`. Code blocks and
/// code spans are skipped. Anchors (`#heading`) are cut off, since the graph
/// links documents, not headings.
pub fn extract_links(text: &str) -> (Vec<String>, Vec<String>) {
    let mut links = Vec::new();
    let mut wikilinks = Vec::new();
    let mut fence: Option<(char, usize)> = None;
    for line in text.lines() {
        let trimmed = line.trim_start();
        let marker = trimmed.chars().next().filter(|c| *c == '`' || *c == '~');
        let run = marker.map_or(0, |m| trimmed.chars().take_while(|c| *c == m).count());
        if let Some((open, len)) = fence {
            if marker == Some(open) && run >= len && trimmed[run..].trim().is_empty() {
                fence = None;
            }
            continue;
        }
        if run >= 3 {
            fence = marker.map(|m| (m, run));
            continue;
        }
        // `[label]: target` on a line of its own.
        if trimmed.starts_with('[') && !trimmed.starts_with("[[") {
            if let Some(end) = trimmed.find("]:") {
                // `<a b.md>` may hold spaces; a bare target ends at the first one.
                let rest = trimmed[end + 2..].trim();
                let target = match rest.strip_prefix('<') {
                    Some(angle) => angle.split('>').next(),
                    None => rest.split_whitespace().next(),
                };
                push_link(&mut links, target.unwrap_or(""));
                continue;
            }
        }
        let chars: Vec<char> = line.chars().collect();
        let mut i = 0;
        while i < chars.len() {
            match chars[i] {
                '\\' => i += 1,
                '`' => {
                    // Skip the code span, when it is closed on this line.
                    let ticks = chars[i..].iter().take_while(|c| **c == '`').count();
                    let mut j = i + ticks;
                    let mut close = None;
                    while j < chars.len() {
                        if chars[j] == '`' {
                            let n = chars[j..].iter().take_while(|c| **c == '`').count();
                            if n == ticks {
                                close = Some(j + n);
                                break;
                            }
                            j += n;
                        } else {
                            j += 1;
                        }
                    }
                    i = close.unwrap_or(i + ticks) - 1;
                }
                '[' if chars.get(i + 1) == Some(&'[') => {
                    if let Some(len) = chars[i + 2..].windows(2).position(|w| w == [']', ']']) {
                        let inner: String = chars[i + 2..i + 2 + len].iter().collect();
                        let target = inner.split(['|', '#']).next().unwrap_or("").trim_end_matches('\\').trim();
                        if !target.is_empty() && !target.contains(['[', ']']) {
                            wikilinks.push(target.to_string());
                            i += len + 3;
                        }
                    }
                }
                ']' if chars.get(i + 1) == Some(&'(') => {
                    let start = i + 2;
                    let mut j = start;
                    let target: String = if chars.get(start) == Some(&'<') {
                        while j < chars.len() && chars[j] != '>' {
                            j += 1;
                        }
                        chars[(start + 1).min(j)..j].iter().collect()
                    } else {
                        let mut depth = 0;
                        while j < chars.len() {
                            match chars[j] {
                                '(' => depth += 1,
                                ')' if depth == 0 => break,
                                ')' => depth -= 1,
                                c if c.is_whitespace() => break,
                                _ => {}
                            }
                            j += 1;
                        }
                        chars[start..j].iter().collect()
                    };
                    push_link(&mut links, &target);
                    i = j.min(chars.len().saturating_sub(1));
                }
                _ => {}
            }
            i += 1;
        }
    }
    (links, wikilinks)
}

fn is_tag_char(c: char) -> bool {
    c.is_alphanumeric() || matches!(c, '_' | '-' | '/')
}

fn push_tag(tags: &mut Vec<String>, raw: &str) {
    let tag = raw.trim().trim_matches(['"', '\'']).trim_start_matches('#').trim_end_matches(['/', '-']);
    let valid = !tag.is_empty() && tag.chars().all(is_tag_char) && tag.chars().any(|c| !c.is_numeric());
    if valid && !tags.iter().any(|t| t.to_lowercase() == tag.to_lowercase()) {
        tags.push(tag.to_string());
    }
}

/// Whether `tag` reads as a colour (`#fff`, `#1a2b3c`) and not as a tag: the
/// length of one, only hex digits, and a digit in it or one letter repeated.
/// `#bad` and `#facade` stay tags. The same rule as `isColor` in pipeline.ts.
fn is_color(tag: &str) -> bool {
    if !matches!(tag.len(), 3 | 4 | 6 | 8) || !tag.chars().all(|c| c.is_ascii_hexdigit()) {
        return false;
    }
    let first = tag.chars().next().map(|c| c.to_ascii_lowercase());
    tag.chars().any(|c| c.is_ascii_digit()) || tag.chars().all(|c| Some(c.to_ascii_lowercase()) == first)
}

/// The tags of a Markdown text, each once, as first written: `#tag` in the
/// text (not in code, not `#123`, not the `#` of a heading or of a link's
/// address) and the `tags:` of the front matter, as a list or on one line.
pub fn extract_tags(text: &str) -> Vec<String> {
    let mut tags = Vec::new();
    let mut lines = text.lines().peekable();
    if lines.peek().map(|l| l.trim_end()) == Some("---") {
        lines.next();
        let mut in_tags = false;
        for line in lines.by_ref() {
            let trimmed = line.trim();
            if trimmed == "---" || trimmed == "..." {
                break;
            }
            if let Some(item) = trimmed.strip_prefix('-').filter(|_| in_tags) {
                push_tag(&mut tags, item);
                continue;
            }
            in_tags = false;
            let Some((key, value)) = trimmed.split_once(':') else { continue };
            if !line.starts_with(char::is_whitespace) && matches!(key.trim().to_lowercase().as_str(), "tags" | "tag") {
                let value = value.trim().trim_start_matches('[').trim_end_matches(']');
                if value.is_empty() {
                    in_tags = true;
                }
                for part in value.split([',', ' ']) {
                    push_tag(&mut tags, part);
                }
            }
        }
    }
    let mut fence: Option<(char, usize)> = None;
    for line in lines {
        let trimmed = line.trim_start();
        let marker = trimmed.chars().next().filter(|c| *c == '`' || *c == '~');
        let run = marker.map_or(0, |m| trimmed.chars().take_while(|c| *c == m).count());
        if let Some((open, len)) = fence {
            if marker == Some(open) && run >= len && trimmed[run..].trim().is_empty() {
                fence = None;
            }
            continue;
        }
        if run >= 3 {
            fence = marker.map(|m| (m, run));
            continue;
        }
        let chars: Vec<char> = line.chars().collect();
        let mut in_code = false;
        let mut i = 0;
        while i < chars.len() {
            match chars[i] {
                '\\' => i += 1,
                '`' => in_code = !in_code,
                // A link's address: `](#heading)` is not a tag.
                ']' if !in_code && chars.get(i + 1) == Some(&'(') => {
                    while i < chars.len() && chars[i] != ')' {
                        i += 1;
                    }
                }
                '#' if !in_code && (i == 0 || chars[i - 1].is_whitespace() || matches!(chars[i - 1], '(' | ',' | ';')) => {
                    let end = chars[i + 1..].iter().position(|c| !is_tag_char(*c)).map_or(chars.len(), |n| i + 1 + n);
                    let tag: String = chars[i + 1..end].iter().collect();
                    if !is_color(tag.trim_end_matches(['/', '-'])) {
                        push_tag(&mut tags, &tag);
                    }
                    i = end.max(i + 1) - 1;
                }
                _ => {}
            }
            i += 1;
        }
    }
    tags
}

const EXPORT_EXTENSIONS: &[&str] = &["html", "htm", "svg", "png", "docx"];
const IMAGE_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "gif", "webp"];
const MAX_PASTED_IMAGE_BYTES: usize = 25 * 1024 * 1024;

fn extension_in(path: &Path, allowed: &[&str]) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| allowed.iter().any(|a| e.eq_ignore_ascii_case(a)))
}

/// Write something the app exported (a document as HTML, a diagram as SVG or
/// PNG) to the file the user picked in the save dialog. Only those kinds of
/// file: the page must not be able to write, say, a program.
#[tauri::command(async)]
pub fn write_export_file(path: String, contents: Vec<u8>) -> Result<(), String> {
    let p = Path::new(&path);
    if !extension_in(p, EXPORT_EXTENSIONS) {
        return Err(format!("Refusing to export to this kind of file: {}", path));
    }
    if p.exists() && !p.is_file() {
        return Err(format!("Not a file: {}", path));
    }
    fs::write(p, contents).map_err(|e| format!("Failed to write file: {}", e))
}

/// Save an image pasted into the editor in an `images` folder beside the
/// document, under a name made of the document's and `stamp` (the time, from
/// the page). Returns the path to write in the Markdown, relative to the
/// document and with `/`: `images/notes-20261220-101500.png`.
#[tauri::command(async)]
pub fn save_pasted_image(document: String, stamp: String, extension: String, contents: Vec<u8>) -> Result<String, String> {
    let doc = Path::new(&document);
    if !doc.is_file() || !has_allowed_extension(doc) {
        return Err(format!("Not a saved document: {}", document));
    }
    let extension = extension.to_ascii_lowercase();
    if !IMAGE_EXTENSIONS.contains(&extension.as_str()) {
        return Err(format!("Not an image type: {}", extension));
    }
    if contents.is_empty() || contents.len() > MAX_PASTED_IMAGE_BYTES {
        return Err("The image is empty or too large".into());
    }
    let dir = doc.parent().ok_or("The document has no folder")?.join("images");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create the images folder: {}", e))?;
    // Only what is safe in a file name and in a Markdown link without escapes.
    let clean = |text: &str| -> String {
        text.chars().map(|c| if c.is_alphanumeric() || c == '-' || c == '_' { c } else { '-' }).collect()
    };
    let stem = clean(doc.file_stem().and_then(|s| s.to_str()).unwrap_or("image"));
    let stamp = clean(&stamp);
    let mut name = format!("{}-{}.{}", stem, stamp, extension);
    let mut n = 2;
    while dir.join(&name).exists() {
        name = format!("{}-{}-{}.{}", stem, stamp, n, extension);
        n += 1;
    }
    fs::write(dir.join(&name), contents).map_err(|e| format!("Failed to write the image: {}", e))?;
    Ok(format!("images/{}", name))
}

fn push_link(links: &mut Vec<String>, raw: &str) {
    let target = raw.split(['#', '?']).next().unwrap_or("").trim();
    if !target.is_empty() && !is_url_target(target) {
        links.push(target.to_string());
    }
}

#[cfg(test)]
mod document_links_tests {
    use super::test_support::scratch;
    use super::{extract_links, extract_tags, scan_document_links, search_excerpt, search_folder};
    use super::{save_pasted_image, write_export_file};

    #[test]
    fn colours_are_not_tags() {
        assert!(extract_tags("Use #fff, #FFFFFF, #333, #1a2b3c and #ff000080 here.").is_empty());
        assert_eq!(extract_tags("A #bad #facade, #cafe1 and #abc tag."), ["bad", "facade", "cafe1", "abc"]);
        // In the front matter a tag is a tag, whatever it looks like.
        assert_eq!(extract_tags("---\ntags: [fff]\n---\ntext"), ["fff"]);
    }

    #[test]
    fn tags_come_from_the_text_and_the_front_matter() {
        let text = "---\ntitle: x\ntags: [work, Plan]\nother:\n  - nope\n---\n# Heading\n\n#idea and (#work/sub), not #123 or a#b or `#code`.\nSee [x](#anchor) and https://a.b/#frag. #PLAN #2026-goals\n```\n#fenced\n```\n";
        assert_eq!(extract_tags(text), vec!["work", "Plan", "idea", "work/sub", "2026-goals"]);
        assert_eq!(extract_tags("---\ntags:\n  - a\n  - '#b'\ntitle: t\n---\n"), vec!["a", "b"]);
        assert_eq!(extract_tags("---\ntags: one two\n---\n#İş"), vec!["one", "two", "İş"]);
        assert!(extract_tags("# Title\n\nC# and F# are #1.").is_empty());
    }

    #[test]
    fn exports_only_to_the_kinds_of_file_the_app_makes() {
        let dir = scratch("export");
        let ok = dir.join("out.HTML").to_string_lossy().into_owned();
        write_export_file(ok.clone(), b"<p>x</p>".to_vec()).unwrap();
        assert_eq!(fs::read(&ok).unwrap(), b"<p>x</p>");
        assert!(write_export_file(dir.join("run.exe").to_string_lossy().into_owned(), vec![1]).is_err());
        assert!(write_export_file(dir.join("noext").to_string_lossy().into_owned(), vec![1]).is_err());
    }

    #[test]
    fn a_pasted_image_goes_into_images_beside_the_document() {
        let dir = scratch("paste");
        let doc = dir.join("My notes.md");
        fs::write(&doc, "x").unwrap();
        let document = doc.to_string_lossy().into_owned();
        let first = save_pasted_image(document.clone(), "20261220-101500".into(), "PNG".into(), vec![1, 2, 3]).unwrap();
        assert_eq!(first, "images/My-notes-20261220-101500.png");
        assert_eq!(fs::read(dir.join("images").join("My-notes-20261220-101500.png")).unwrap(), vec![1, 2, 3]);
        let second = save_pasted_image(document.clone(), "20261220-101500".into(), "png".into(), vec![4]).unwrap();
        assert_eq!(second, "images/My-notes-20261220-101500-2.png");
        assert!(save_pasted_image(document.clone(), "../../x".into(), "png".into(), vec![1]).unwrap().starts_with("images/My-notes-------x"));
        assert!(save_pasted_image(document.clone(), "s".into(), "exe".into(), vec![1]).is_err());
        assert!(save_pasted_image(document, "s".into(), "png".into(), vec![]).is_err());
        assert!(save_pasted_image(dir.join("none.md").to_string_lossy().into_owned(), "s".into(), "png".into(), vec![1]).is_err());
    }
    use super::{MAX_SEARCH_LINE_CHARS, MAX_SEARCH_MATCHES_PER_FILE};
    use std::fs;

    #[test]
    fn search_finds_lines_in_every_document_ignoring_case() {
        let dir = scratch("search");
        fs::create_dir_all(dir.join("sub")).unwrap();
        fs::create_dir_all(dir.join("node_modules")).unwrap();
        fs::write(dir.join("a.md"), "# Plan\n\nThe Roadmap is here.\nNothing.\n").unwrap();
        fs::write(dir.join("sub").join("b.md"), "x\nroadmap again, and ROADMAP\n").unwrap();
        fs::write(dir.join("node_modules").join("c.md"), "roadmap\n").unwrap();
        fs::write(dir.join("notes.txt"), "roadmap\n").unwrap();

        let found = search_folder(dir.to_string_lossy().into_owned(), " roadMAP ".into()).unwrap();
        let lines: Vec<_> = found.matches.iter().map(|m| (m.name.as_str(), m.line, m.text.as_str())).collect();
        assert_eq!(lines, vec![("a.md", 2, "The Roadmap is here."), ("b.md", 1, "roadmap again, and ROADMAP")]);
        assert!(!found.truncated);
        assert!(found.matches[1].rel_path.starts_with("sub") && found.matches[1].rel_path.ends_with("b.md"));
    }

    #[test]
    fn search_treats_the_turkish_i_letters_as_one() {
        let dir = scratch("search-tr");
        fs::write(dir.join("a.md"), "İstanbul\nIŞIK\nışık\nother\n").unwrap();
        let folder = dir.to_string_lossy().into_owned();
        assert_eq!(search_folder(folder.clone(), "istanbul".into()).unwrap().matches.len(), 1);
        assert_eq!(search_folder(folder.clone(), "ışık".into()).unwrap().matches.len(), 2);
        assert_eq!(search_folder(folder, "İŞİK".into()).unwrap().matches.len(), 2);
    }

    #[test]
    fn search_needs_two_characters_and_caps_what_it_returns() {
        let dir = scratch("search-cap");
        fs::write(dir.join("a.md"), "word\n".repeat(100)).unwrap();
        let folder = dir.to_string_lossy().into_owned();
        assert!(search_folder(folder.clone(), "w".into()).unwrap().matches.is_empty());
        let found = search_folder(folder, "word".into()).unwrap();
        assert_eq!(found.matches.len(), MAX_SEARCH_MATCHES_PER_FILE);
        assert!(found.truncated);
    }

    #[test]
    fn search_cuts_a_long_line_around_the_match() {
        let line = format!("{} needle {}", "ş".repeat(400), "b".repeat(400));
        let cut = search_excerpt(&line, 401);
        assert!(cut.contains("needle"));
        assert!(cut.starts_with('…') && cut.ends_with('…'));
        assert!(cut.chars().count() <= MAX_SEARCH_LINE_CHARS + 2);
    }

    #[test]
    fn finds_markdown_links_and_wikilinks() {
        let (links, wiki) = extract_links(
            "See [a](notes/a.md), [b](<my notes/b c.md> \"title\") and [[Plan]].\n\
             [[Folder/Deep note|shown]] [[Idea#Part two]] ![[diagram.png]]\n\
             [ref]: ../other.md#top\n\
             [paren](a_(1).md)",
        );
        assert_eq!(links, ["notes/a.md", "my notes/b c.md", "../other.md", "a_(1).md"]);
        assert_eq!(wiki, ["Plan", "Folder/Deep note", "Idea", "diagram.png"]);
    }

    #[test]
    fn leaves_out_urls_anchors_and_code() {
        let (links, wiki) = extract_links(
            "[site](https://example.com/a.md) [mail](mailto:a@b.c) [top](#top) [net](//host/a.md)\n\
             `[[not a link]]` and ``[x](code.md)`` then \\[[escaped]]\n\
             ```md\n[[in a block]] [y](block.md)\n```\n\
             ~~~\n[[tilde]]\n~~~\n\
             [drive](C:\\notes\\a.md) [[]] [[real]]",
        );
        assert_eq!(links, ["C:\\notes\\a.md"]);
        assert_eq!(wiki, ["real"]);
    }

    #[test]
    fn scans_a_folder_and_skips_hidden_and_build_folders() {
        let dir = scratch("graph");
        for (file, text) in [
            ("index.md", "[[Plan]] and [deep](sub/deep.md)"),
            ("Plan.md", "back to [index](index.md)"),
            ("sub/deep.md", "nothing"),
            (".obsidian/hidden.md", "[[index]]"),
            ("node_modules/pkg/readme.md", "[[index]]"),
            ("notes.txt", "[[index]]"),
        ] {
            let path = dir.join(file);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, text).unwrap();
        }
        let scan = scan_document_links(dir.to_string_lossy().into_owned()).unwrap();
        assert!(!scan.truncated);
        let mut names: Vec<_> = scan.files.iter().map(|f| f.rel_path.replace('\\', "/")).collect();
        names.sort();
        assert_eq!(names, ["Plan.md", "index.md", "sub/deep.md"]);
        let index = scan.files.iter().find(|f| f.name == "index.md").unwrap();
        assert_eq!(index.wikilinks, ["Plan"]);
        assert_eq!(index.links, ["sub/deep.md"]);
    }

    #[test]
    fn a_missing_folder_is_an_empty_graph() {
        let scan = scan_document_links(scratch("gone").join("nope").to_string_lossy().into_owned()).unwrap();
        assert!(scan.files.is_empty());
    }
}

#[cfg(test)]
mod pinned_folder_scan_tests {
    use super::list_folder_md_files;
    use super::test_support::scratch;
    use std::fs;
    use std::path::Path;
    use std::time::{Duration, SystemTime};

    fn touch(path: &Path) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, b"x").unwrap();
    }

    #[test]
    fn tree_only_lists_branches_with_visible_markdown() {
        let dir = scratch("tree");
        fs::create_dir(dir.join("empty")).unwrap();
        for f in ["text/notes.txt", "hidden/.cache/a.md", "code/a.rs", "nested/a/b/c/d/file.MD",
                  "direct/file.mdx", "legacy/file.markdown", "notes.txt"] {
            touch(&dir.join(f));
        }
        let mut names: Vec<_> = super::list_tree_entries(dir.to_string_lossy().into_owned())
            .unwrap().into_iter().map(|entry| entry.name).collect();
        names.sort();
        assert_eq!(names, ["direct", "legacy", "nested", "notes.txt"]);
    }

    /// What a scan of `dir` lists: sorted relative paths, `/`-separated.
    fn scan(dir: &Path, max_depth: Option<u32>) -> Vec<String> {
        let mut found: Vec<String> = list_folder_md_files(dir.to_string_lossy().into_owned(), max_depth)
            .unwrap()
            .into_iter()
            .map(|f| f.rel_path.replace('\\', "/"))
            .collect();
        found.sort();
        found
    }

    #[test]
    fn lists_only_markdown_files() {
        let dir = scratch("pinned-scan");
        for name in ["a.md", "b.markdown", "c.mdown", "d.mkd", "e.txt", "f.mdx", "g.md.bak", "README"] {
            touch(&dir.join(name));
        }
        // A folder is walked, never listed, whatever it is called.
        fs::create_dir_all(dir.join("folder.md")).unwrap();

        assert_eq!(scan(&dir, None), ["a.md", "b.markdown", "c.mdown", "d.mkd"]);

        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn skips_hidden_entries_and_build_folders_at_any_level() {
        let dir = scratch("pinned-scan");
        touch(&dir.join("docs/kept.md"));
        touch(&dir.join(".hidden.md"));
        touch(&dir.join(".obsidian/note.md"));
        for skipped in ["node_modules", "target", "dist", "build", "__pycache__", "vendor"] {
            touch(&dir.join(skipped).join("note.md"));
            touch(&dir.join("docs").join(skipped).join("note.md"));
        }

        assert_eq!(scan(&dir, None), ["docs/kept.md"]);

        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn stops_three_folders_down_unless_given_another_depth() {
        let dir = scratch("pinned-scan");
        touch(&dir.join("0.md"));
        touch(&dir.join("a/1.md"));
        touch(&dir.join("a/b/2.md"));
        touch(&dir.join("a/b/c/3.md"));
        touch(&dir.join("a/b/c/d/4.md"));

        assert_eq!(scan(&dir, None), ["0.md", "a/1.md", "a/b/2.md", "a/b/c/3.md"]);
        assert_eq!(scan(&dir, Some(1)), ["0.md", "a/1.md"]);
        assert_eq!(scan(&dir, Some(0)), ["0.md"]);

        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn keeps_the_fifty_newest_files_newest_first() {
        let dir = scratch("pinned-scan");
        let an_hour_ago = SystemTime::now() - Duration::from_secs(3600);
        for i in 0..60u64 {
            let path = dir.join(format!("sub{}/{i:02}.md", i % 3));
            touch(&path);
            let file = fs::File::options().write(true).open(&path).unwrap();
            file.set_modified(an_hour_ago + Duration::from_secs(i)).unwrap();
        }

        let files = list_folder_md_files(dir.to_string_lossy().into_owned(), None).unwrap();

        let names: Vec<&str> = files.iter().map(|f| f.name.as_str()).collect();
        let newest_fifty: Vec<String> = (10..60).rev().map(|i| format!("{i:02}.md")).collect();
        assert_eq!(names, newest_fifty);

        fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn a_folder_that_is_not_there_lists_nothing() {
        let dir = scratch("pinned-scan");

        assert!(scan(&dir.join("gone"), None).is_empty());

        fs::remove_dir_all(&dir).ok();
    }

    // The walk takes each entry's type from the directory listing, which does
    // not follow symlinks; a symlink has to be resolved to keep being listed.
    #[cfg(unix)]
    #[test]
    fn follows_symlinks_to_folders_and_files() {
        use std::os::unix::fs::symlink;

        let dir = scratch("pinned-scan");
        let elsewhere = scratch("pinned-scan-target");
        touch(&elsewhere.join("linked.md"));
        symlink(&elsewhere, dir.join("docs")).unwrap();
        symlink(elsewhere.join("linked.md"), dir.join("alias.md")).unwrap();
        symlink(dir.join("nowhere.md"), dir.join("broken.md")).unwrap();

        assert_eq!(scan(&dir, None), ["alias.md", "docs/linked.md"]);

        fs::remove_dir_all(&dir).ok();
        fs::remove_dir_all(&elsewhere).ok();
    }

    // A junction is the Windows link that needs no privilege to create.
    #[cfg(windows)]
    #[test]
    fn follows_a_junction_to_a_folder() {
        let dir = scratch("pinned-scan");
        let elsewhere = scratch("pinned-scan-target");
        touch(&elsewhere.join("linked.md"));
        let made = std::process::Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .arg(dir.join("docs"))
            .arg(&elsewhere)
            .output()
            .unwrap();
        assert!(made.status.success(), "mklink /J failed: {made:?}");

        assert_eq!(scan(&dir, None), ["docs/linked.md"]);

        fs::remove_dir_all(&dir).ok();
        fs::remove_dir_all(&elsewhere).ok();
    }
}
