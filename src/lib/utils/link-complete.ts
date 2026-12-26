/**
 * What the editor offers while a `[[link]]` or a `#tag` is being typed: where
 * the typed part is, what fits it, and the text that choosing puts there.
 * Pure functions, no Tauri and no DOM.
 */
import { fold } from "./folder-search";
import { rank } from "./fuzzy";
import { resolveWikilink, type ScannedFile } from "./doc-graph";

export interface CompletionSpot {
  kind: "note" | "tag";
  /** Start of the typed name in the text, after the `[[` or the `#`. */
  from: number;
  /** What is typed so far, up to the cursor. */
  query: string;
}

export interface Suggestion {
  kind: "note" | "tag";
  /** Tells it apart in the list: the document's path, or the tag. */
  id: string;
  name: string;
  /** The document's folder below the searched one, or how many documents carry the tag. */
  detail: string;
  /** What is written into the text. */
  insert: string;
  /** Which characters of `name` were typed. */
  at: number[];
}

const MARKDOWN_EXT = /\.(md|markdown|mdown|mkd|mdx)$/i;
/** Characters that mean something inside `[[ ]]`: a name with one cannot be linked that way. */
const UNLINKABLE = /[\[\]|#]/;
export const MAX_SUGGESTIONS = 50;

/** Whether the line that starts at `lineStart` is inside a fenced code block. */
function inFence(text: string, lineStart: number): boolean {
  let fence = "";
  for (const match of text.slice(0, lineStart).matchAll(/^ {0,3}(`{3,}|~{3,})(.*)$/gm)) {
    const [, run, rest] = match;
    if (!fence) fence = run;
    else if (run[0] === fence[0] && run.length >= fence.length && !rest.trim()) fence = "";
  }
  return !!fence;
}

/** The link or tag being typed at `caret`, or null when there is none. */
export function completionSpot(text: string, caret: number): CompletionSpot | null {
  const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
  const before = text.slice(lineStart, caret);
  // `![[picture]]` is for pictures, and those are not in the list. A `#` or a
  // `|` ends the name: what follows is a heading or the shown text.
  const link = /(^|[^!\[])\[\[([^\[\]|#]*)$/.exec(before);
  // A `#` alone at the start of a line is a heading on its way.
  const tag = link ? null : /(?:^|[\s(,;])#([\p{L}\p{N}_][\p{L}\p{N}_/-]*)$/u.exec(before);
  const query = link ? link[2] : tag?.[1];
  if (query === undefined) return null;
  // Not in code, where neither means anything.
  const typedFrom = before.length - query.length;
  if ((before.slice(0, typedFrom).match(/`/g)?.length ?? 0) % 2) return null;
  if (inFence(text, lineStart)) return null;
  return { kind: link ? "note" : "tag", from: caret - query.length, query };
}

const dirOf = (path: string) => path.replace(/\\/g, "/").replace(/\/?[^/]*$/, "");
const sameFile = (a: string, b: string) => a.replace(/\\/g, "/").toLowerCase() === b.replace(/\\/g, "/").toLowerCase();

/** The documents a `[[` can link to, named so that the link finds the right one. */
function notes(files: ScannedFile[], currentPath: string): Omit<Suggestion, "at">[] {
  const count = new Map<string, number>();
  const labels = files.map((file) => file.name.replace(MARKDOWN_EXT, ""));
  for (const label of labels) count.set(label.toLowerCase(), (count.get(label.toLowerCase()) ?? 0) + 1);
  return files.flatMap((file, i) => {
    if (sameFile(file.path, currentPath)) return [];
    const rel = file.rel_path.replace(/\\/g, "/").replace(MARKDOWN_EXT, "");
    // The name alone when no other document has it, else with its folder. At
    // the top of the folder there is none to add: a slash in front says so.
    const insert = count.get(labels[i].toLowerCase()) === 1 ? labels[i] : rel.includes("/") ? rel : "/" + rel;
    if (UNLINKABLE.test(insert) || resolveWikilink(insert, currentPath, files) !== file.path) return [];
    return [{ kind: "note" as const, id: file.path, name: labels[i], detail: dirOf(file.rel_path), insert }];
  });
}

/** The tags of the folder as first written, the most used first. */
function tags(files: ScannedFile[]): Omit<Suggestion, "at">[] {
  const found = new Map<string, { tag: string; count: number }>();
  for (const file of files) {
    for (const key of new Set((file.tags ?? []).map((tag) => tag.toLocaleLowerCase()))) {
      const known = found.get(key);
      if (known) known.count++;
      else found.set(key, { tag: file.tags!.find((tag) => tag.toLocaleLowerCase() === key)!, count: 1 });
    }
  }
  return [...found.values()]
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .map(({ tag, count }) => ({ kind: "tag", id: tag, name: tag, detail: String(count), insert: tag }));
}

/** What fits the typed part, best first. */
export function suggestionsFor(spot: CompletionSpot, files: ScannedFile[], currentPath: string): Suggestion[] {
  if (spot.kind === "tag") {
    const typed = fold(spot.query);
    const all = tags(files);
    // Typed out in full: nothing to offer, and Enter is free to end the line.
    if (all.some((s) => fold(s.name) === typed)) return [];
    return rank(all.filter((s) => fold(s.name).includes(typed)), spot.query, (s) => s.name)
      .slice(0, MAX_SUGGESTIONS).map(({ item, at }) => ({ ...item, at }));
  }
  const all = notes(files, currentPath);
  // With a slash the folder is being typed too.
  if (spot.query.includes("/")) {
    return rank(all, spot.query, (s) => (s.detail ? s.detail + "/" : "") + s.name)
      .slice(0, MAX_SUGGESTIONS).map(({ item }) => ({ ...item, at: [] }));
  }
  return rank(all, spot.query, (s) => s.name).slice(0, MAX_SUGGESTIONS).map(({ item, at }) => ({ ...item, at }));
}

export interface CompletionEdit {
  start: number;
  end: number;
  text: string;
  /** Where the cursor goes. */
  caret: number;
}

/**
 * The edit that writes `insert` at `spot`. The rest of an old name after the
 * cursor goes with it, and `]]` is added unless it is there; a `#heading` or
 * `|shown text` that follows stays.
 */
export function completionEdit(text: string, spot: CompletionSpot, caret: number, insert: string): CompletionEdit {
  const after = text.slice(caret);
  if (spot.kind === "tag") {
    const rest = /^[\p{L}\p{N}_/-]*/u.exec(after)![0];
    return { start: spot.from, end: caret + rest.length, text: insert, caret: spot.from + insert.length };
  }
  const closed = /^([^\[\]|#\\\n]*)\]\]/.exec(after);
  if (closed) {
    return { start: spot.from, end: caret + closed[0].length, text: insert + "]]", caret: spot.from + insert.length + 2 };
  }
  const more = /^([^\[\]|#\\\n]*)(?=\\?[|#][^\[\]\n]*\]\])/.exec(after);
  if (more) return { start: spot.from, end: caret + more[0].length, text: insert, caret: spot.from + insert.length };
  return { start: spot.from, end: caret, text: insert + "]]", caret: spot.from + insert.length + 2 };
}
