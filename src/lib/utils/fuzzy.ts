/**
 * Matching a few typed letters against a name, for the command palette and
 * the file picker: "srcbtn" finds "src/Button.md". No Tauri and no DOM.
 */
import { fold } from "./folder-search";

export interface FuzzyMatch {
  /** Higher is a better match. */
  score: number;
  /** Where in the text the typed characters were found, in order. */
  at: number[];
}

const isBreak = (c: string | undefined) => c === undefined || /[\s/\\._\-]/.test(c);

/**
 * Whether the characters of `query` occur in `text` in that order, case and
 * spaces aside, and how well: letters in a row, at the start of a word and
 * early in the text count for more. null when they do not all occur.
 */
export function fuzzyMatch(query: string, text: string): FuzzyMatch | null {
  const q = [...fold(query)].filter((c) => !/\s/.test(c));
  const chars = [...text];
  const t = chars.map((c) => fold(c));
  if (!q.length) return { score: 0, at: [] };

  // The whole query as one piece is the best there is.
  const whole = q.join("");
  const piece = t.join("").indexOf(whole);
  if (piece >= 0 && t.join("").length === t.length) {
    const at = q.map((_, i) => piece + i);
    return { score: 1000 + (isBreak(chars[piece - 1]) ? 200 : 0) - piece - (t.length - q.length) * 0.1, at };
  }

  let score = 0;
  const at: number[] = [];
  let from = 0;
  for (const c of q) {
    let found = -1;
    // Prefer the start of a word to the first place the letter turns up.
    for (let i = from; i < t.length; i++) {
      if (t[i] !== c) continue;
      if (found < 0) found = i;
      if (isBreak(chars[i - 1])) { found = i; break; }
      if (i === from && at.length) { found = i; break; }
    }
    if (found < 0) return null;
    score += 10;
    if (at.length && found === at[at.length - 1] + 1) score += 15;
    if (isBreak(chars[found - 1])) score += 12;
    score -= Math.min(found - from, 8);
    at.push(found);
    from = found + 1;
  }
  return { score: score - (t.length - q.length) * 0.1, at };
}

export interface Ranked<T> { item: T; at: number[] }

/**
 * The items that match `query`, best first; all of them, in their own order,
 * when nothing is typed. `text` is what an item is matched by.
 */
export function rank<T>(items: T[], query: string, text: (item: T) => string): Ranked<T>[] {
  if (!query.trim()) return items.map((item) => ({ item, at: [] }));
  const found: (Ranked<T> & { score: number; order: number })[] = [];
  items.forEach((item, order) => {
    const match = fuzzyMatch(query, text(item));
    if (match) found.push({ item, at: match.at, score: match.score, order });
  });
  return found.sort((a, b) => b.score - a.score || a.order - b.order);
}

/** `text` cut into the matched characters (`hit`) and the runs between. */
export function markParts(text: string, at: number[]): { text: string; hit: boolean }[] {
  if (!at.length) return text ? [{ text, hit: false }] : [];
  const hits = new Set(at);
  const parts: { text: string; hit: boolean }[] = [];
  [...text].forEach((c, i) => {
    const hit = hits.has(i);
    const last = parts[parts.length - 1];
    if (last && last.hit === hit) last.text += c;
    else parts.push({ text: c, hit });
  });
  return parts;
}
