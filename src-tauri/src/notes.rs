//! Changes to the documents of a folder that reach past the open one:
//! renaming a document and the links to it, replacing a text everywhere, and
//! making a new document (a daily note).

use crate::commands::{fold_char, is_markdown, is_url_target, markdown_files};
use std::fs;
use std::path::{Path, PathBuf};

const MARKDOWN_EXTENSIONS: [&str; 5] = [".md", ".markdown", ".mdown", ".mkd", ".mdx"];

/// Compared form of a path: `/` separators, lower case, no trailing slash.
/// The same as `norm` in doc-graph.ts.
fn norm(path: &str) -> String {
    let path = path.strip_prefix(r"\\?\").unwrap_or(path);
    path.replace('\\', "/").to_lowercase().trim_end_matches('/').to_string()
}

fn dir_of(path: &str) -> &str {
    path.rfind('/').map_or("", |i| &path[..i])
}

fn without_markdown_ext(path: &str) -> &str {
    MARKDOWN_EXTENSIONS.iter().find_map(|ext| path.strip_suffix(ext)).unwrap_or(path)
}

/// Resolve `.` and `..` in an already normalised path.
fn collapse(path: &str) -> String {
    let mut out: Vec<&str> = Vec::new();
    for part in path.split('/') {
        match part {
            "." => {}
            "" if !out.is_empty() => {}
            ".." => {
                let root = out.len() == 1 && (out[0].is_empty() || out[0].ends_with(':'));
                if !out.is_empty() && !root {
                    out.pop();
                }
            }
            _ => out.push(part),
        }
    }
    out.join("/")
}

fn percent_decode(text: &str) -> String {
    let bytes = text.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        let hex = (bytes[i] == b'%').then(|| text.get(i + 1..i + 3)).flatten().and_then(|h| u8::from_str_radix(h, 16).ok());
        match hex {
            Some(byte) => {
                out.push(byte);
                i += 3;
            }
            None => {
                out.push(bytes[i]);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// A document of the folder: its full path and its path below the folder.
struct Listed {
    path: String,
    rel: String,
}

/// The document a `[[target]]` names. The same rule as `resolveWikilink` in
/// doc-graph.ts: by its path from the root, else by the end of its path; the
/// extension is optional, case never matters, and of several the one beside
/// the linking document wins, then the one nearest the root.
fn resolve_wikilink<'a>(target: &str, from_path: &str, files: &'a [Listed]) -> Option<&'a str> {
    let wanted = norm(target.trim());
    let wanted = wanted.trim_start_matches("./").trim_start_matches('/');
    if wanted.is_empty() {
        return None;
    }
    let from = norm(from_path);
    let from_dir = dir_of(&from);
    let mut best: Option<(usize, String, &str)> = None;
    for file in files {
        let rel = norm(&file.rel);
        let bare = without_markdown_ext(&rel);
        let exact = rel == wanted || bare == wanted;
        let tail = rel.ends_with(&format!("/{wanted}")) || bare.ends_with(&format!("/{wanted}"));
        if !exact && !tail {
            continue;
        }
        let beside = dir_of(&norm(&file.path)) == from_dir;
        let rank = (if exact { 0 } else if beside { 1 } else { 2 }) * 1000 + rel.split('/').count();
        let better = match &best {
            None => true,
            Some((r, best_rel, _)) => rank < *r || (rank == *r && rel < *best_rel),
        };
        if better {
            best = Some((rank, rel, &file.path));
        }
    }
    best.map(|(_, _, path)| path)
}

/// How a link's target is written, which decides how a new one is.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum LinkKind {
    /// `[[target]]`, also with `|text` or `#heading` after it (not given).
    Wiki,
    /// `[text](target)`: spaces and brackets have to be encoded.
    Paren,
    /// `[text](<target>)` and `[label]: <target>`: written as it is.
    Angle,
    /// `[label]: target`: ends at the first space.
    Definition,
}

/// `text` with the link targets `visit` gives a new text for, and how many
/// it changed. Everything else is kept to the character, line endings
/// included. What counts as a link is what `extract_links` counts: nothing in
/// a code block or a code span.
pub fn rewrite_links(text: &str, visit: &mut dyn FnMut(LinkKind, &str) -> Option<String>) -> (String, usize) {
    let mut out = String::with_capacity(text.len());
    let mut changed = 0;
    let mut fence: Option<(char, usize)> = None;
    for whole in text.split_inclusive('\n') {
        let line = whole.strip_suffix('\n').map(|l| l.strip_suffix('\r').unwrap_or(l)).unwrap_or(whole);
        let ending = &whole[line.len()..];
        let trimmed = line.trim_start();
        let marker = trimmed.chars().next().filter(|c| *c == '`' || *c == '~');
        let run = marker.map_or(0, |m| trimmed.chars().take_while(|c| *c == m).count());
        if let Some((open, len)) = fence {
            if marker == Some(open) && run >= len && trimmed[run..].trim().is_empty() {
                fence = None;
            }
            out.push_str(whole);
            continue;
        }
        if run >= 3 {
            fence = marker.map(|m| (m, run));
            out.push_str(whole);
            continue;
        }
        // `[label]: target` on a line of its own.
        if trimmed.starts_with('[') && !trimmed.starts_with("[[") {
            if let Some(end) = trimmed.find("]:") {
                let after = &trimmed[end + 2..];
                let rest = after.trim_start();
                let at = line.len() - rest.len();
                let (kind, from, len) = match rest.strip_prefix('<') {
                    Some(angle) => (LinkKind::Angle, at + 1, angle.find('>').unwrap_or(angle.len())),
                    None => (LinkKind::Definition, at, rest.find(char::is_whitespace).unwrap_or(rest.len())),
                };
                let target = &line[from..from + len];
                match (!target.is_empty()).then(|| visit(kind, target)).flatten() {
                    Some(new) => {
                        out.push_str(&line[..from]);
                        out.push_str(&new);
                        out.push_str(&line[from + len..]);
                        changed += 1;
                    }
                    None => out.push_str(line),
                }
                out.push_str(ending);
                continue;
            }
        }
        let chars: Vec<char> = line.chars().collect();
        // chars[..copied] are in `out` already.
        let mut copied = 0;
        let put = |out: &mut String, copied: &mut usize, from: usize, to: usize, new: &str| {
            out.extend(&chars[*copied..from]);
            out.push_str(new);
            *copied = to;
        };
        let mut i = 0;
        while i < chars.len() {
            match chars[i] {
                '\\' => i += 1,
                '`' => {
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
                        let first = inner.split(['|', '#']).next().unwrap_or("");
                        let target = first.trim_end_matches('\\').trim();
                        if !target.is_empty() && !target.contains(['[', ']']) {
                            if let Some(new) = visit(LinkKind::Wiki, target) {
                                // `\|` in a table cell keeps its backslash.
                                let escape = if first.trim_end().ends_with('\\') { "\\" } else { "" };
                                let whole = format!("{new}{escape}{}", &inner[first.len()..]);
                                put(&mut out, &mut copied, i + 2, i + 2 + len, &whole);
                                changed += 1;
                            }
                            i += len + 3;
                        }
                    }
                }
                ']' if chars.get(i + 1) == Some(&'(') => {
                    let start = i + 2;
                    let mut j = start;
                    let (kind, from) = if chars.get(start) == Some(&'<') {
                        while j < chars.len() && chars[j] != '>' {
                            j += 1;
                        }
                        (LinkKind::Angle, (start + 1).min(j))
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
                        (LinkKind::Paren, start)
                    };
                    let target: String = chars[from..j].iter().collect();
                    if let Some(new) = (!target.is_empty()).then(|| visit(kind, &target)).flatten() {
                        put(&mut out, &mut copied, from, j, &new);
                        changed += 1;
                    }
                    i = j.min(chars.len().saturating_sub(1));
                }
                _ => {}
            }
            i += 1;
        }
        out.extend(&chars[copied..]);
        out.push_str(ending);
    }
    (out, changed)
}

/// A file name as a link target of the given kind.
fn encode_name(name: &str, kind: LinkKind) -> String {
    match kind {
        LinkKind::Wiki | LinkKind::Angle => name.to_string(),
        LinkKind::Paren | LinkKind::Definition => name.replace('%', "%25").replace(' ', "%20").replace('(', "%28").replace(')', "%29"),
    }
}

/// The new text of a link target that names the renamed document, None for
/// any other target. `doc` is the linking document, `old` the document's path
/// before, `new_name` its file name now.
fn retarget(kind: LinkKind, target: &str, doc: &str, old: &str, new_name: &str, files: &[Listed]) -> Option<String> {
    let new_stem = without_markdown_ext_any_case(new_name);
    if kind == LinkKind::Wiki {
        if resolve_wikilink(target, doc, files).map(norm) != Some(norm(old)) {
            return None;
        }
        let cut = target.rfind(['/', '\\']).map_or(0, |i| i + 1);
        let had_ext = without_markdown_ext(&target.to_lowercase()).len() != target.len();
        return Some(format!("{}{}", &target[..cut], if had_ext { new_name } else { new_stem }));
    }
    let end = target.find(['#', '?']).unwrap_or(target.len());
    let (path, suffix) = target.split_at(end);
    if path.is_empty() || is_url_target(path) {
        return None;
    }
    let decoded = norm(&percent_decode(path));
    let absolute = decoded.starts_with('/') || decoded.chars().nth(1) == Some(':');
    let full = if absolute { decoded } else { format!("{}/{}", dir_of(&norm(doc)), decoded) };
    if collapse(&full) != norm(old) {
        return None;
    }
    let cut = path.rfind(['/', '\\']).map_or(0, |i| i + 1);
    Some(format!("{}{}{}", &path[..cut], encode_name(new_name, kind), suffix))
}

fn without_markdown_ext_any_case(name: &str) -> &str {
    let lower = name.to_lowercase();
    let kept = without_markdown_ext(&lower).len();
    if lower.len() == name.len() { &name[..kept] } else { name }
}

#[derive(serde::Serialize, Debug)]
pub struct Renamed {
    /// The document's path now.
    pub path: String,
    /// How many links were changed to the new name, in how many documents.
    pub links: usize,
    pub files: usize,
}

const FORBIDDEN_IN_NAME: [char; 9] = ['/', '\\', ':', '*', '?', '"', '<', '>', '|'];

/// Give the document at `path` the file name `new_name`, in the folder it is
/// in, and change every link to it in the Markdown documents of `folder`
/// (`[[name]]` and `[text](name.md)`) to the new name. Without an extension
/// in `new_name` the document keeps its own. An empty `folder` renames only.
///
/// Errors the page tells apart: "invalid" (not a file name), "exists" (the
/// name is taken); anything else is the system's own message.
#[tauri::command(async)]
pub fn rename_document(path: String, new_name: String, folder: String) -> Result<Renamed, String> {
    let old = PathBuf::from(&path);
    if !is_markdown(&old) || !old.is_file() {
        return Err("invalid".into());
    }
    let mut name = new_name.trim().trim_end_matches('.').to_string();
    if name.is_empty() || name.starts_with('.') || name.contains(FORBIDDEN_IN_NAME) || name.chars().any(char::is_control) {
        return Err("invalid".into());
    }
    if !is_markdown(Path::new(&name)) {
        let ext = old.extension().and_then(|e| e.to_str()).unwrap_or("md");
        name = format!("{name}.{ext}");
    }
    let new = old.with_file_name(&name);
    let same_file = norm(&new.to_string_lossy()) == norm(&path);
    if new == old {
        return Ok(Renamed { path, links: 0, files: 0 });
    }
    if new.exists() && !same_file {
        return Err("exists".into());
    }

    // The folder as it is before the rename: that is what the links mean.
    let listed: Vec<Listed> = if folder.is_empty() {
        Vec::new()
    } else {
        markdown_files(&folder).0.into_iter().map(|d| Listed { path: d.path, rel: d.rel_path }).collect()
    };
    fs::rename(&old, &new).map_err(|e| e.to_string())?;

    let new_path = new.to_string_lossy().into_owned();
    crate::history::moved(&path, &new_path);
    let (mut links, mut files) = (0, 0);
    for doc in &listed {
        let on_disk = if norm(&doc.path) == norm(&path) { new_path.as_str() } else { doc.path.as_str() };
        // Strictly UTF-8: a document that is not would be damaged by writing it back.
        let Ok(text) = fs::read_to_string(on_disk) else { continue };
        let (changed, count) = rewrite_links(&text, &mut |kind, target| retarget(kind, target, &doc.path, &path, &name, &listed));
        if count == 0 {
            continue;
        }
        crate::history::keep(on_disk, &changed, false);
        if fs::write(on_disk, changed).is_ok() {
            links += count;
            files += 1;
        }
    }
    Ok(Renamed { path: new_path, links, files })
}

#[derive(serde::Serialize, Debug)]
pub struct Replaced {
    /// How many places were changed, in how many documents.
    pub replacements: usize,
    pub files: usize,
}

/// `text` with every `needle` (already folded, as characters) replaced, case
/// ignored as the folder search ignores it, and how many there were.
fn replace_folded(text: &str, needle: &[char], replacement: &str) -> (String, usize) {
    let chars: Vec<char> = text.chars().collect();
    let folded: Vec<char> = chars.iter().map(|c| fold_char(*c)).collect();
    let mut out = String::with_capacity(text.len());
    let mut count = 0;
    let mut i = 0;
    while i < chars.len() {
        if folded[i..].starts_with(needle) {
            out.push_str(replacement);
            i += needle.len();
            count += 1;
        } else {
            out.push(chars[i]);
            i += 1;
        }
    }
    (out, count)
}

/// Replace `query` with `replacement` in every Markdown document of `folder`,
/// case ignored: what `search_folder` finds is what is replaced. A query
/// shorter than two characters replaces nothing.
#[tauri::command(async)]
pub fn replace_in_folder(folder: String, query: String, replacement: String) -> Result<Replaced, String> {
    let needle: Vec<char> = query.trim().chars().map(fold_char).collect();
    let mut done = Replaced { replacements: 0, files: 0 };
    if needle.len() < 2 {
        return Ok(done);
    }
    for doc in markdown_files(&folder).0 {
        if doc.text.is_none() {
            continue;
        }
        let Ok(text) = fs::read_to_string(&doc.path) else { continue };
        let (changed, count) = replace_folded(&text, &needle, &replacement);
        if count > 0 {
            crate::history::keep(&doc.path, &changed, false);
            fs::write(&doc.path, changed).map_err(|e| format!("{}: {e}", doc.name))?;
            done.replacements += count;
            done.files += 1;
        }
    }
    Ok(done)
}

/// Make the Markdown document `path` with `contents`, and the folders above
/// it, unless it is there already: true when it was made. Never writes over
/// a document.
#[tauri::command(async)]
pub fn create_document(path: String, contents: String) -> Result<bool, String> {
    let target = PathBuf::from(&path);
    if !is_markdown(&target) {
        return Err("invalid".into());
    }
    if target.exists() {
        return Ok(false);
    }
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    use std::io::Write;
    match fs::OpenOptions::new().write(true).create_new(true).open(&target) {
        Ok(mut file) => file.write_all(contents.as_bytes()).map(|_| true).map_err(|e| e.to_string()),
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => Ok(false),
        Err(e) => Err(e.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::test_support::scratch;

    fn write(root: &Path, rel: &str, text: &str) -> String {
        let path = root.join(rel);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, text).unwrap();
        path.to_string_lossy().into_owned()
    }

    fn read(root: &Path, rel: &str) -> String {
        fs::read_to_string(root.join(rel)).unwrap()
    }

    #[test]
    fn rewriting_keeps_everything_but_the_targets() {
        let text = "a [[Old]] b\r\n`[[Old]]` and [x](Old.md)\n```\n[[Old]]\n```\n[ref]: Old.md \"t\"\nlast [[Old|shown]] [[Old#h]]";
        let (out, n) = rewrite_links(text, &mut |kind, target| match (kind, target) {
            (LinkKind::Wiki, "Old") => Some("New".into()),
            (_, "Old.md") => Some("New.md".into()),
            _ => None,
        });
        assert_eq!(out, "a [[New]] b\r\n`[[Old]]` and [x](New.md)\n```\n[[Old]]\n```\n[ref]: New.md \"t\"\nlast [[New|shown]] [[New#h]]");
        assert_eq!(n, 5);
        let same = "no links here\r\n\r\n";
        assert_eq!(rewrite_links(same, &mut |_, _| None), (same.to_string(), 0));
    }

    #[test]
    fn renaming_updates_wikilinks_and_markdown_links() {
        let root = scratch("rename");
        let old = write(&root, "notes/Old Name.md", "# Old\n\nSee [[Plan]] and [self](Old%20Name.md#top).\n");
        write(&root, "Plan.md", "[[Old Name]], [[notes/Old Name.md|shown]], [[Old Name#Part]], ![[Old Name]]\n[a](notes/Old%20Name.md) [b](<notes/Old Name.md#x>) [c](./notes/../notes/Old%20Name.md)\n[web](https://x.y/Old%20Name.md) [other](notes/Other.md) `[[Old Name]]`\n\n[ref]: notes/Old%20Name.md\n");
        write(&root, "notes/Other.md", "[up](Old%20Name.md) and [[old name]] and [[Other]]\n");
        write(&root, "deep/a/b.md", "[far](../../notes/Old%20Name.md)\n");

        let done = rename_document(old, "New (2)".into(), root.to_string_lossy().into_owned()).unwrap();
        assert!(done.path.ends_with("New (2).md"));
        assert!(!root.join("notes/Old Name.md").exists());
        assert_eq!(
            read(&root, "Plan.md"),
            "[[New (2)]], [[notes/New (2).md|shown]], [[New (2)#Part]], ![[New (2)]]\n[a](notes/New%20%282%29.md) [b](<notes/New (2).md#x>) [c](./notes/../notes/New%20%282%29.md)\n[web](https://x.y/Old%20Name.md) [other](notes/Other.md) `[[Old Name]]`\n\n[ref]: notes/New%20%282%29.md\n"
        );
        assert_eq!(read(&root, "notes/Other.md"), "[up](New%20%282%29.md) and [[New (2)]] and [[Other]]\n");
        assert_eq!(read(&root, "deep/a/b.md"), "[far](../../notes/New%20%282%29.md)\n");
        // The document's link to itself follows it too.
        assert_eq!(read(&root, "notes/New (2).md"), "# Old\n\nSee [[Plan]] and [self](New%20%282%29.md#top).\n");
        assert_eq!((done.links, done.files), (12, 4));
        fs::remove_dir_all(&root).ok();
    }

    #[test]
    fn renaming_leaves_links_to_another_document_of_the_same_name() {
        let root = scratch("rename-twins");
        let old = write(&root, "a/Note.md", "x");
        write(&root, "b/Note.md", "y");
        write(&root, "b/Here.md", "[[Note]] is the one beside me\n");
        write(&root, "a/Here.md", "[[Note]] is mine\n");
        let done = rename_document(old, "Renamed.md".into(), root.to_string_lossy().into_owned()).unwrap();
        assert_eq!(read(&root, "b/Here.md"), "[[Note]] is the one beside me\n");
        assert_eq!(read(&root, "a/Here.md"), "[[Renamed]] is mine\n");
        assert_eq!((done.links, done.files), (1, 1));
        fs::remove_dir_all(&root).ok();
    }

    #[test]
    fn renaming_refuses_bad_and_taken_names() {
        let root = scratch("rename-bad");
        let old = write(&root, "A.md", "a");
        write(&root, "B.md", "b");
        let folder = root.to_string_lossy().into_owned();
        for bad in ["", "  ", "a/b", "..", "x:y", "what?"] {
            assert_eq!(rename_document(old.clone(), bad.into(), folder.clone()).unwrap_err(), "invalid", "{bad:?}");
        }
        assert_eq!(rename_document(old.clone(), "B".into(), folder.clone()).unwrap_err(), "exists");
        assert_eq!(rename_document(root.join("none.md").to_string_lossy().into_owned(), "C".into(), folder.clone()).unwrap_err(), "invalid");
        assert!(root.join("A.md").exists());
        // Another extension is kept when it is a Markdown one, and no folder renames only.
        let done = rename_document(old, "C.markdown".into(), String::new()).unwrap();
        assert!(done.path.ends_with("C.markdown"));
        assert_eq!((done.links, done.files), (0, 0));
        fs::remove_dir_all(&root).ok();
    }

    #[test]
    fn replacing_ignores_case_and_keeps_the_rest() {
        assert_eq!(replace_folded("İstanbul, istanbul; ISTANBUL\r\n", &"istanbul".chars().collect::<Vec<_>>(), "Ankara"), ("Ankara, Ankara; Ankara\r\n".into(), 3));
        assert_eq!(replace_folded("aaa", &['a', 'a'], "b"), ("ba".into(), 1));

        let root = scratch("replace");
        write(&root, "a.md", "Teh cat. teh dog.\n");
        write(&root, "sub/b.md", "Nothing here.\n");
        write(&root, "c.txt", "teh\n");
        fs::write(root.join("bad.md"), [0xff, 0xfe, b't', b'e', b'h']).unwrap();
        let folder = root.to_string_lossy().into_owned();
        let done = replace_in_folder(folder.clone(), " teh ".into(), "the".into()).unwrap();
        assert_eq!((done.replacements, done.files), (2, 1));
        assert_eq!(read(&root, "a.md"), "the cat. the dog.\n");
        assert_eq!(read(&root, "c.txt"), "teh\n");
        assert_eq!(fs::read(root.join("bad.md")).unwrap(), [0xff, 0xfe, b't', b'e', b'h']);
        let none = replace_in_folder(folder, "x".into(), "y".into()).unwrap();
        assert_eq!((none.replacements, none.files), (0, 0));
        fs::remove_dir_all(&root).ok();
    }

    #[test]
    fn creating_never_writes_over_a_document() {
        let root = scratch("create");
        let path = root.join("daily/2026/2026-12-20.md").to_string_lossy().into_owned();
        assert_eq!(create_document(path.clone(), "# Today\n".into()), Ok(true));
        assert_eq!(create_document(path.clone(), "other".into()), Ok(false));
        assert_eq!(fs::read_to_string(&path).unwrap(), "# Today\n");
        assert_eq!(create_document(root.join("x.exe").to_string_lossy().into_owned(), "".into()).unwrap_err(), "invalid");
        fs::remove_dir_all(&root).ok();
    }
}
