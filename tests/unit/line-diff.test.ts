import { describe, it, expect } from "vitest";
import { diffLines, diffParts } from "../../src/lib/utils/line-diff";

const show = (from: string, to: string) =>
  diffLines(from, to).map((l) => ({ same: " ", added: "+", removed: "-" })[l.kind] + l.text);

describe("diffLines", () => {
  it("finds what was added, removed and changed", () => {
    expect(show("a\nb\nc\n", "a\nb\nc\n")).toEqual([" a", " b", " c"]);
    expect(show("a\nb\nc\n", "a\nx\nc\nd\n")).toEqual([" a", "-b", "+x", " c", "+d"]);
    expect(show("", "a\n")).toEqual(["+a"]);
    expect(show("a\n\nb", "b")).toEqual(["-a", "-", " b"]);
  });

  it("takes line ends of either kind, and a missing last one, as the same", () => {
    expect(show("a\r\nb\r\n", "a\nb")).toEqual([" a", " b"]);
  });

  it("gives both texts back whole", () => {
    const from = Array.from({ length: 80 }, (_, i) => `line ${(i * 7) % 13}`).join("\n");
    const to = Array.from({ length: 70 }, (_, i) => `line ${(i * 5) % 11}`).join("\n");
    const lines = diffLines(from, to);
    expect(lines.filter((l) => l.kind !== "added").map((l) => l.text).join("\n")).toBe(from);
    expect(lines.filter((l) => l.kind !== "removed").map((l) => l.text).join("\n")).toBe(to);
  });

  it("does not take long over two large texts with nothing in common", () => {
    const from = Array.from({ length: 5000 }, (_, i) => `a${i}`).join("\n");
    const to = Array.from({ length: 5000 }, (_, i) => `b${i}`).join("\n");
    const started = performance.now();
    expect(diffLines(from, to)).toHaveLength(10000);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe("diffParts", () => {
  it("shows the lines around a change and counts the others", () => {
    const from = Array.from({ length: 20 }, (_, i) => `l${i}`).join("\n");
    const parts = diffParts(diffLines(from, from.replace("l10\n", "")), 2);
    expect(parts.map((p) => ("skipped" in p ? p.skipped : p.lines.map((l) => l.text).join(" ")))).toEqual([8, "l8 l9 l10 l11 l12", 7]);
    expect(diffParts(diffLines("a", "a"))).toEqual([{ skipped: 1 }]);
    // A single line is shown, not counted.
    expect(diffParts(diffLines("a\nb\nc", "a\nb\nx"), 1)).toHaveLength(1);
  });
});
