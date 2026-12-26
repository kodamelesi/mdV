/** Finding colour codes in a document's text, for the swatch shown on hover. Pure functions, no DOM. */
export interface ColorMatch {
  start: number;
  end: number;
  /** The code as written: `#1A1B26`, `rgb(26, 27, 38)`. */
  text: string;
}

const CODE = /#[0-9a-f]+|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([^()\n]{3,80}\)/gi;

/**
 * `#facade` in a sentence is a tag and `#164` an issue: outside code a hex
 * colour has six or eight digits and does not look like a lowercase word.
 */
function isHex(code: string, inCode: boolean): boolean {
  const digits = code.slice(1);
  if (digits.length !== 6 && digits.length !== 8) return inCode && (digits.length === 3 || digits.length === 4);
  return inCode || !/^[a-f]+$/.test(digits) || /^(.)\1+$/.test(digits);
}

/** The colour code at `offset` in `text`, or null. */
export function colorAt(text: string, offset: number, inCode: boolean): ColorMatch | null {
  for (const match of text.matchAll(CODE)) {
    const start = match.index;
    const end = start + match[0].length;
    if (start > offset) return null;
    if (end < offset) continue;
    if (match[0][0] === "#") {
      // Part of something longer: an address, an entity, a name.
      if (/[\w&#/-]/.test(text[start - 1] ?? "") || /[\w-]/.test(text[end] ?? "") || !isHex(match[0], inCode)) continue;
    }
    return { start, end, text: match[0] };
  }
  return null;
}

/** `rgb(26, 27, 38)`, as the browser computes it, written as `#1A1B26`. Null for any other form. */
export function rgbToHex(rgb: string): string | null {
  const parts = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(rgb);
  if (!parts) return null;
  const pair = (n: number) => Math.round(n).toString(16).padStart(2, "0").toUpperCase();
  const alpha = parts[4] === undefined ? "" : pair(Number(parts[4]) * 255);
  return "#" + [parts[1], parts[2], parts[3]].map((n) => pair(Number(n))).join("") + alpha;
}
