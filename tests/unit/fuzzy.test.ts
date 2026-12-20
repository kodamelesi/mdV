import { describe, it, expect } from "vitest";
import { fuzzyMatch, markParts, rank } from "../../src/lib/utils/fuzzy";
import { COMMANDS, keysText } from "../../src/lib/shortcuts";

describe("fuzzyMatch", () => {
  it("finds letters in order and nothing else", () => {
    expect(fuzzyMatch("srcbtn", "src/Button.md")).not.toBeNull();
    expect(fuzzyMatch("btnsrc", "src/Button.md")).toBeNull();
    expect(fuzzyMatch("", "anything")).toEqual({ score: 0, at: [] });
  });

  it("ignores case, spaces and the Turkish dotted and dotless i", () => {
    expect(fuzzyMatch("ISTANBUL", "İstanbul notları.md")).not.toBeNull();
    expect(fuzzyMatch("open file", "OpenFile")).not.toBeNull();
  });

  it("says where the letters are", () => {
    expect(fuzzyMatch("gf", "Go to File")?.at).toEqual([0, 6]);
    expect(fuzzyMatch("file", "Go to File")?.at).toEqual([6, 7, 8, 9]);
  });
});

describe("rank", () => {
  const names = ["Search in Folder", "Find", "Files", "Go to File", "Toggle Theme"];
  const top = (query: string) => rank(names, query, (n) => n).map((r) => r.item);

  it("keeps everything, in order, when nothing is typed", () => {
    expect(top("  ")).toEqual(names);
  });

  it("puts a whole word before scattered letters, and a word's start before its middle", () => {
    expect(top("file")[0]).toBe("Files");
    expect(top("fi").slice(0, 2)).toEqual(["Find", "Files"]);
    expect(top("gtf")).toEqual(["Go to File"]);
    expect(top("zzz")).toEqual([]);
  });

  it("prefers the shorter of two equal matches", () => {
    expect(rank(["notes/plan-2026.md", "plan.md"], "plan", (n) => n)[0].item).toBe("plan.md");
  });
});

describe("markParts", () => {
  it("cuts the text at the matched letters", () => {
    expect(markParts("Go to File", [0, 6])).toEqual([
      { text: "G", hit: true }, { text: "o to ", hit: false }, { text: "F", hit: true }, { text: "ile", hit: false },
    ]);
    expect(markParts("plain", [])).toEqual([{ text: "plain", hit: false }]);
  });
});

describe("the palette's own commands", () => {
  it("have shortcuts that clash with no other", () => {
    const keys = COMMANDS.filter((c) => c.keys).map((c) => c.keys);
    expect(new Set(keys).size).toBe(keys.length);
    expect(COMMANDS.find((c) => c.id === "palette")?.keys).toBe("Ctrl+Shift+P");
  });

  it("are written as one text for hints", () => {
    expect(keysText("Ctrl+Shift+F")).toBe("Ctrl+Shift+F");
    expect(keysText("Ctrl+Shift+F", true)).toBe("⌘⇧F");
    expect(keysText("")).toBe("");
  });
});
