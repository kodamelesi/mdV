/**
 * Search in every document of a folder: the shapes `search_folder` (Rust)
 * returns, and the helpers the results list needs. No Tauri and no DOM.
 */

export interface SearchMatch {
  name: string;
  path: string;
  rel_path: string;
  /** Line of the match, from 0. */
  line: number;
  /** The line's text, trimmed and cut around the match when it is long. */
  text: string;
}

export interface FolderSearch {
  matches: SearchMatch[];
  truncated: boolean;
}

export interface FileMatches {
  path: string;
  name: string;
  /** Folder below the searched one, `/`-separated; "" at the top. */
  folder: string;
  matches: SearchMatch[];
}

/**
 * One character folded for a search that ignores case, the same way
 * `fold_char` does in Rust: always one character for one, and the Turkish
 * `I`, `ı` and `İ` fold to `i`.
 */
function foldChar(c: string): string {
  if (c === "I" || c === "ı" || c === "İ") return "i";
  const lower = c.toLowerCase();
  return lower.length === c.length ? lower : c;
}

export function fold(text: string): string {
  let out = "";
  for (const c of text) out += foldChar(c);
  return out;
}

/** `text` cut into the parts that match `query` (`hit`) and the parts between. */
export function highlightParts(text: string, query: string): { text: string; hit: boolean }[] {
  const needle = fold(query.trim());
  if (!needle) return [{ text, hit: false }];
  const folded = fold(text);
  const parts: { text: string; hit: boolean }[] = [];
  let from = 0;
  for (;;) {
    const at = folded.indexOf(needle, from);
    if (at < 0) break;
    if (at > from) parts.push({ text: text.slice(from, at), hit: false });
    parts.push({ text: text.slice(at, at + needle.length), hit: true });
    from = at + needle.length;
  }
  if (from < text.length || !parts.length) parts.push({ text: text.slice(from), hit: false });
  return parts;
}

/** The matches grouped by document, in the order they came. */
export function groupByFile(matches: SearchMatch[]): FileMatches[] {
  const groups = new Map<string, FileMatches>();
  for (const match of matches) {
    let group = groups.get(match.path);
    if (!group) {
      const rel = match.rel_path.replaceAll("\\", "/");
      const cut = rel.lastIndexOf("/");
      group = { path: match.path, name: match.name, folder: cut < 0 ? "" : rel.slice(0, cut), matches: [] };
      groups.set(match.path, group);
    }
    group.matches.push(match);
  }
  return [...groups.values()];
}
