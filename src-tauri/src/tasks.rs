//! The tasks (`- [ ] …`) of every document in a folder, for the Tasks page.

use crate::commands::markdown_files;

/// More than this is a list nobody reads to the end.
const MAX_TASKS: usize = 5000;

#[derive(serde::Serialize, Debug)]
pub struct Task {
    pub name: String,
    pub path: String,
    pub rel_path: String,
    /// The line the task is on, from 0.
    pub line: usize,
    /// What stands after the box, as written.
    pub text: String,
    /// "open", "doing" (`[>]`) or "done".
    pub state: &'static str,
}

#[derive(serde::Serialize, Debug)]
pub struct FolderTasks {
    pub tasks: Vec<Task>,
    pub truncated: bool,
}

/// The task on `line`: its state and text. The same rule as `TASK` in
/// task-toggle.ts, which ticks it.
fn task_on(line: &str) -> Option<(&'static str, &str)> {
    let mut rest = line.trim_start();
    while let Some(quoted) = rest.strip_prefix('>') {
        rest = quoted.trim_start();
    }
    let digits = rest.bytes().take_while(u8::is_ascii_digit).count();
    let after = if digits > 0 { rest[digits..].strip_prefix(['.', ')'])? } else { rest.strip_prefix(['-', '*', '+'])? };
    let body = after.trim_start();
    if body.len() == after.len() {
        return None;
    }
    let mut chars = body.strip_prefix('[')?.chars();
    let state = match chars.next()? {
        ' ' => "open",
        '>' => "doing",
        'x' | 'X' => "done",
        _ => return None,
    };
    let text = chars.as_str().strip_prefix(']')?;
    let trimmed = text.trim();
    (text.starts_with(char::is_whitespace) && !trimmed.is_empty()).then_some((state, trimmed))
}

/// Every task of a Markdown text with its line; those in code are examples.
fn extract_tasks(text: &str) -> Vec<(usize, &'static str, &str)> {
    let mut tasks = Vec::new();
    let mut fence: Option<(char, usize)> = None;
    for (number, line) in text.lines().enumerate() {
        let trimmed = line.trim_start();
        let marker = trimmed.chars().next().filter(|c| *c == '`' || *c == '~');
        let run = marker.map_or(0, |m| trimmed.chars().take_while(|c| *c == m).count());
        if let Some((open, len)) = fence {
            if marker == Some(open) && run >= len && trimmed[run..].trim().is_empty() {
                fence = None;
            }
        } else if run >= 3 {
            fence = marker.map(|m| (m, run));
        } else if let Some((state, text)) = task_on(line) {
            tasks.push((number, state, text));
        }
    }
    tasks
}

// `async` keeps the window responsive while a big folder is read.
#[tauri::command(async)]
pub fn list_tasks(folder: String) -> FolderTasks {
    let (documents, truncated) = markdown_files(&folder);
    let mut found = FolderTasks { tasks: Vec::new(), truncated };
    for doc in documents {
        for (line, state, text) in doc.text.as_deref().map(extract_tasks).unwrap_or_default() {
            if found.tasks.len() >= MAX_TASKS {
                found.truncated = true;
                return found;
            }
            found.tasks.push(Task {
                name: doc.name.clone(),
                path: doc.path.clone(),
                rel_path: doc.rel_path.clone(),
                line,
                text: text.to_string(),
                state,
            });
        }
    }
    found
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_tasks_with_their_lines_and_states() {
        let text = "# Plan\n- [ ] one\n  * [x] two\n1. [>] three\n> - [X] four **bold**\n\n```\n- [ ] example\n```\n- [ ] after\n";
        assert_eq!(
            extract_tasks(text),
            [(1, "open", "one"), (2, "done", "two"), (3, "doing", "three"), (4, "done", "four **bold**"), (9, "open", "after")]
        );
    }

    #[test]
    fn leaves_out_what_only_looks_like_a_task() {
        for line in ["- [link](a.md)", "-[ ] x", "- [ ]", "- [ ]x", "[ ] x", "- [y] x", "12 [ ] x", "- plain", "", "ğ [ ] x"] {
            assert_eq!(task_on(line), None, "{line}");
        }
    }

    #[test]
    fn reads_a_folder() {
        let dir = std::env::temp_dir().join(format!("mdviewer-tasks-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("sub")).unwrap();
        std::fs::write(dir.join("a.md"), "- [ ] one\r\n- [x] two\r\n").unwrap();
        std::fs::write(dir.join("sub/b.md"), "- [ ] three").unwrap();
        std::fs::write(dir.join("c.txt"), "- [ ] not markdown").unwrap();
        let found = list_tasks(dir.to_string_lossy().into_owned());
        std::fs::remove_dir_all(&dir).ok();
        assert!(!found.truncated);
        let all: Vec<_> = found.tasks.iter().map(|t| (t.name.as_str(), t.line, t.text.as_str())).collect();
        assert_eq!(all, [("a.md", 0, "one"), ("a.md", 1, "two"), ("b.md", 0, "three")]);
    }
}
