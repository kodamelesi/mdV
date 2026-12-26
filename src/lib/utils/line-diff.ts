/**
 * What changes, line by line, when one text becomes another: for the version
 * history. Pure functions, no Tauri and no DOM.
 */
export interface DiffLine {
  kind: "same" | "added" | "removed";
  text: string;
}

/** A run of lines that are shown, or the number of unchanged lines left out. */
export type DiffPart = { lines: DiffLine[] } | { skipped: number };

/** Above this many pairs of lines the changed middle is shown as one block: comparing them all takes too long. */
const MAX_PAIRS = 4_000_000;

const linesOf = (text: string) => {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  // The end of the last line is not a line of its own.
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
};

/** Every line of both texts, in order: removed ones before the added ones in their place. */
export function diffLines(from: string, to: string): DiffLine[] {
  const a = linesOf(from);
  const b = linesOf(to);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }

  const same = (text: string): DiffLine => ({ kind: "same", text });
  const out: DiffLine[] = a.slice(0, start).map(same);
  const n = endA - start;
  const m = endB - start;
  let i = 0;
  let j = 0;
  if (n * m > 0 && n * m <= MAX_PAIRS) {
    // How many lines the rest of both texts have in common, from each pair on.
    const width = m + 1;
    const common = new Uint32Array((n + 1) * width);
    for (let x = n - 1; x >= 0; x--) {
      for (let y = m - 1; y >= 0; y--) {
        common[x * width + y] = a[start + x] === b[start + y]
          ? common[(x + 1) * width + y + 1] + 1
          : Math.max(common[(x + 1) * width + y], common[x * width + y + 1]);
      }
    }
    while (i < n && j < m) {
      if (a[start + i] === b[start + j]) { out.push(same(a[start + i])); i++; j++; }
      else if (common[(i + 1) * width + j] >= common[i * width + j + 1]) out.push({ kind: "removed", text: a[start + i++] });
      else out.push({ kind: "added", text: b[start + j++] });
    }
  }
  while (i < n) out.push({ kind: "removed", text: a[start + i++] });
  while (j < m) out.push({ kind: "added", text: b[start + j++] });
  return out.concat(a.slice(endA).map(same));
}

/** The changed lines with `context` unchanged ones around them; the rest is counted. */
export function diffParts(lines: DiffLine[], context = 3): DiffPart[] {
  const shown = new Uint8Array(lines.length);
  lines.forEach((line, i) => {
    if (line.kind !== "same") shown.fill(1, Math.max(0, i - context), i + context + 1);
  });
  // One line left out would take as much room as the line itself.
  lines.forEach((_, i) => {
    if (!shown[i] && (shown[i - 1] ?? 1) === 1 && (shown[i + 1] ?? 1) === 1 && lines.length > 1) shown[i] = 1;
  });
  const parts: DiffPart[] = [];
  lines.forEach((line, i) => {
    const last = parts[parts.length - 1];
    if (shown[i]) {
      if (last && "lines" in last) last.lines.push(line);
      else parts.push({ lines: [line] });
    } else if (last && "skipped" in last) last.skipped++;
    else parts.push({ skipped: 1 });
  });
  return parts;
}
