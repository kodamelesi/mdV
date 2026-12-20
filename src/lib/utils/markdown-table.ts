/**
 * Editing a Markdown table in the editor: moving from cell to cell, adding and
 * removing rows and columns, and lining the columns up. Every function turns
 * the document and the selection into one replacement, the way the formatting
 * shortcuts do, so the editor applies it as a single undoable edit.
 */

import type { TextSelection } from "./edit-history";
import type { FormatEdit } from "./markdown-format";

export type Align = "" | "left" | "center" | "right";

export type TableAction = "next" | "prev" | "enter" | "row" | "column" | "delete_row" | "delete_column" | "format";

export interface Table {
  /** Where the table's text starts and ends in the document. */
  start: number;
  end: number;
  /** The spaces before the first row: every row gets them. */
  indent: string;
  /** The header row and the rows below it; the line of dashes is in `aligns`. */
  rows: string[][];
  aligns: Align[];
  /** The cell the cursor is in. A cursor on the line of dashes counts as the header's. */
  row: number;
  col: number;
}

const DELIMITER = /^:?-+:?$/;
const FENCE = /^\s{0,3}(```|~~~)/;

/** Where the unescaped pipes of a line are. */
function pipes(line: string): number[] {
  const found: number[] = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "\\") i++;
    else if (line[i] === "|") found.push(i);
  }
  return found;
}

/** The cells of a row, without the spaces around them. */
export function splitRow(line: string): string[] {
  const text = line.trim();
  const at = pipes(text);
  const cells: string[] = [];
  let from = 0;
  for (const p of at) {
    cells.push(text.slice(from, p));
    from = p + 1;
  }
  cells.push(text.slice(from));
  if (text.startsWith("|")) cells.shift();
  if (cells.length && at.length && at[at.length - 1] === text.length - 1) cells.pop();
  return cells.map((cell) => cell.trim());
}

function isDelimiter(line: string): boolean {
  if (!pipes(line).length) return false;
  const cells = splitRow(line);
  return cells.length > 0 && cells.every((cell) => DELIMITER.test(cell));
}

function alignOf(cell: string): Align {
  const left = cell.startsWith(":");
  const right = cell.endsWith(":");
  return left && right ? "center" : right ? "right" : left ? "left" : "";
}

/** How many columns of a fixed-width font the text takes. */
export function displayWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (/\p{M}/u.test(ch) || c === 0x200d || (c >= 0xfe00 && c <= 0xfe0f)) continue;
    const wide =
      (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) ||
      (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60) ||
      (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f300 && c <= 0x1faff) || (c >= 0x20000 && c <= 0x3fffd);
    width += wide ? 2 : 1;
  }
  return width;
}

/** The table the position is in, or null when it is in none. */
export function tableAt(doc: string, pos: number): Table | null {
  const lines = doc.split("\n");
  const starts: number[] = [];
  let offset = 0;
  for (const line of lines) {
    starts.push(offset);
    offset += line.length + 1;
  }
  let at = lines.length - 1;
  for (let i = 0; i < lines.length; i++) {
    if (pos <= starts[i] + lines[i].length) { at = i; break; }
  }
  const isRow = (i: number) => i >= 0 && i < lines.length && pipes(lines[i]).length > 0;
  if (!isRow(at)) return null;

  let top = at;
  while (isRow(top - 1)) top--;
  let bottom = at;
  while (isRow(bottom + 1)) bottom++;

  // The table starts one line above its line of dashes: the nearest such line
  // at or above the cursor, or right below it when the cursor is in the header.
  let dashes = -1;
  for (let i = Math.min(at + 1, bottom); i > top; i--) {
    if (isDelimiter(lines[i]) && !isDelimiter(lines[i - 1])) { dashes = i; break; }
  }
  if (dashes < 0) return null;
  const first = dashes - 1;
  // Another table can follow without a blank line only in broken Markdown; rows end at the block's end.
  let fenced = false;
  for (let i = 0; i < first; i++) if (FENCE.test(lines[i])) fenced = !fenced;
  if (fenced) return null;

  const rows: string[][] = [];
  for (let i = first; i <= bottom; i++) if (i !== dashes) rows.push(splitRow(lines[i]));
  const aligns = splitRow(lines[dashes]).map(alignOf);

  const line = lines[at];
  const lead = line.length - line.trimStart().length;
  const inLine = Math.max(0, pos - starts[at] - lead);
  const text = line.trim();
  let col = pipes(text).filter((p) => p < inLine).length - (text.startsWith("|") ? 1 : 0);
  const row = at <= dashes ? 0 : at - first - 1;
  const count = Math.max(aligns.length, ...rows.map((r) => r.length));
  col = Math.min(Math.max(col, 0), count - 1);

  return {
    start: starts[first],
    end: starts[bottom] + lines[bottom].length,
    indent: lines[first].slice(0, lines[first].length - lines[first].trimStart().length),
    rows,
    aligns,
    row,
    col,
  };
}

interface Laid {
  text: string;
  /** Where each cell's own text starts and ends, in `text`. */
  cells: { start: number; end: number }[][];
}

/** The table's text with its columns lined up. */
export function layOut(rows: string[][], aligns: Align[], indent = ""): Laid {
  const count = Math.max(1, aligns.length, ...rows.map((r) => r.length));
  const widths: number[] = [];
  for (let c = 0; c < count; c++) widths.push(Math.max(3, ...rows.map((r) => displayWidth(r[c] ?? ""))));

  const cells: Laid["cells"] = [];
  const out: string[] = [];
  let offset = 0;
  rows.forEach((row, r) => {
    let line = indent + "|";
    const places: { start: number; end: number }[] = [];
    for (let c = 0; c < count; c++) {
      const cell = row[c] ?? "";
      const space = widths[c] - displayWidth(cell);
      const align = aligns[c] ?? "";
      const before = align === "right" ? space : align === "center" ? Math.floor(space / 2) : 0;
      line += " " + " ".repeat(before);
      places.push({ start: offset + line.length, end: offset + line.length + cell.length });
      line += cell + " ".repeat(space - before) + " |";
    }
    cells.push(places);
    out.push(line);
    offset += line.length + 1;
    if (r === 0) {
      const dashes = indent + "|" + widths.map((w, c) => {
        const align = aligns[c] ?? "";
        const left = align === "left" || align === "center" ? ":" : "-";
        const right = align === "right" || align === "center" ? ":" : "-";
        return " " + left + "-".repeat(w - 2) + right + " |";
      }).join("");
      out.push(dashes);
      offset += dashes.length + 1;
    }
  });
  return { text: out.join("\n"), cells };
}

/** The replacement, without what is the same at both ends of the old and the new text. */
function smallest(doc: string, start: number, end: number, text: string, selection: TextSelection): FormatEdit {
  const old = doc.slice(start, end);
  let head = 0;
  while (head < old.length && head < text.length && old[head] === text[head]) head++;
  let tail = 0;
  while (tail < old.length - head && tail < text.length - head && old[old.length - 1 - tail] === text[text.length - 1 - tail]) tail++;
  return { start: start + head, end: end - tail, text: text.slice(head, text.length - tail), selection };
}

/**
 * What `action` does to the table the selection is in; null when the
 * selection is not in a table or there is nothing for the action to do.
 */
export function tableEdit(doc: string, selection: TextSelection, action: TableAction): FormatEdit | null {
  const table = tableAt(doc, selection.start);
  if (!table || selection.end > table.end || selection.start < table.start) return null;
  const count = Math.max(1, table.aligns.length, ...table.rows.map((r) => r.length));
  const rows = table.rows.map((r) => Array.from({ length: count }, (_, c) => r[c] ?? ""));
  const aligns = Array.from({ length: count }, (_, c) => table.aligns[c] ?? "");
  const blank = () => Array.from({ length: rows[0].length }, () => "");
  let { row, col } = table;
  let select = true;

  switch (action) {
    case "next":
      if (++col >= count) { col = 0; row++; }
      if (row >= rows.length) rows.push(blank());
      break;
    case "prev":
      if (--col < 0) {
        if (row === 0) col = 0;
        else { row--; col = count - 1; }
      }
      break;
    case "enter":
      // Enter on an empty last row ends the table, the way it ends a list.
      if (row > 0 && row === rows.length - 1 && rows[row].every((cell) => cell === "")) {
        rows.pop();
        const laid = layOut(rows, aligns, table.indent);
        const text = laid.text + "\n";
        const caret = table.start + text.length;
        return smallest(doc, table.start, table.end, text, { start: caret, end: caret });
      }
      if (++row >= rows.length) rows.push(blank());
      break;
    case "row":
      rows.splice(++row, 0, blank());
      break;
    case "column":
      col++;
      for (const r of rows) r.splice(col, 0, "");
      aligns.splice(col, 0, "");
      break;
    case "delete_row":
      if (row === 0) return null;
      rows.splice(row, 1);
      row = Math.min(row, rows.length - 1);
      break;
    case "delete_column":
      if (count === 1) return null;
      for (const r of rows) r.splice(col, 1);
      aligns.splice(col, 1);
      col = Math.min(col, count - 2);
      break;
    case "format":
      select = false;
      break;
  }

  const laid = layOut(rows, aligns, table.indent);
  const cell = laid.cells[row][col];
  const end = table.start + cell.end;
  return smallest(doc, table.start, table.end, laid.text, { start: select ? table.start + cell.start : end, end });
}

/** A new, empty table at the cursor, on lines of its own. Null inside a table. */
export function insertTable(doc: string, selection: TextSelection, columns = 3): FormatEdit | null {
  if (tableAt(doc, selection.start)) return null;
  const lineStart = doc.lastIndexOf("\n", selection.end - 1) + 1;
  let lineEnd = doc.indexOf("\n", selection.end);
  if (lineEnd < 0) lineEnd = doc.length;
  // On an empty line the table takes the line; otherwise it goes below the cursor's line.
  const empty = doc.slice(lineStart, lineEnd).trim() === "";
  const start = empty ? lineStart : lineEnd;
  const head = doc.slice(0, start);
  const tail = doc.slice(lineEnd);
  // A table needs an empty line above it, and one below to end it.
  const before = !empty ? "\n\n" : head !== "" && !/(^|\n)[ \t]*\n$/.test(head) ? "\n" : "";
  const after = tail === "" || !/^\n[ \t]*(\n|$)/.test(tail) ? "\n" : "";

  const blank = Array.from({ length: columns }, () => "");
  const laid = layOut([blank, [...blank]], blank.map(() => "" as Align));
  const caret = start + before.length + laid.cells[0][0].start;
  return { start, end: lineEnd, text: before + laid.text + after, selection: { start: caret, end: caret } };
}
