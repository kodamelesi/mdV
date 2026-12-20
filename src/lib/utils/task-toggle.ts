/**
 * Ticking a task off by clicking its checkbox in the rendered document: the
 * change is made in the Markdown source, on the line the task starts on.
 */

/** A list marker, behind any quote markers, then the task's `[ ]`. */
const TASK = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)([ xX>])(\])/;

/**
 * `text` with the task on `line` (from 0) ticked or cleared: `[ ]` and `[>]`
 * become `[x]`, `[x]` becomes `[ ]`. Null when that line is not a task, which
 * means the source is not what was rendered: nothing must be written then.
 */
export function toggleTaskAt(text: string, line: number): string | null {
  if (line < 0) return null;
  let start = 0;
  for (let i = 0; i < line; i++) {
    const next = text.indexOf("\n", start);
    if (next < 0) return null;
    start = next + 1;
  }
  const end = text.indexOf("\n", start);
  const current = text.slice(start, end < 0 ? text.length : end);
  const match = TASK.exec(current);
  if (!match) return null;
  const mark = match[2] === "x" || match[2] === "X" ? " " : "x";
  const at = start + match[1].length;
  return text.slice(0, at) + mark + text.slice(at + 1);
}
