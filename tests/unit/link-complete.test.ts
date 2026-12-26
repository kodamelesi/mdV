import { describe, it, expect } from "vitest";
import { completionEdit, completionSpot, suggestionsFor } from "../../src/lib/utils/link-complete";
import type { ScannedFile } from "../../src/lib/utils/doc-graph";

const file = (rel: string, tags: string[] = []): ScannedFile => ({
  name: rel.split("/").pop()!, path: "/v/" + rel, rel_path: rel, links: [], wikilinks: [], tags,
});
/** The spot at the `^` in the text. */
const spot = (marked: string) => completionSpot(marked.replace("^", ""), marked.indexOf("^"));
/** The text after choosing `insert` at the `^`, with the cursor as `^`. */
const chosen = (marked: string, insert: string) => {
  const text = marked.replace("^", "");
  const caret = marked.indexOf("^");
  const e = completionEdit(text, completionSpot(text, caret)!, caret, insert);
  const out = text.slice(0, e.start) + e.text + text.slice(e.end);
  return out.slice(0, e.caret) + "^" + out.slice(e.caret);
};

describe("completionSpot", () => {
  it("finds the link being typed", () => {
    expect(spot("see [[^")).toEqual({ kind: "note", from: 6, query: "" });
    expect(spot("a\n[[Road m^ap")).toEqual({ kind: "note", from: 4, query: "Road m" });
    for (const no of ["[^", "[[a]]^", "[[a|b^", "[[a#b^", "![[pic^", "[[a\n^"]) expect(spot(no), no).toBeNull();
  });

  it("finds the tag being typed, but not a heading or an address", () => {
    expect(spot("note #ta^")).toEqual({ kind: "tag", from: 6, query: "ta" });
    expect(spot("#iş/pl^")?.query).toBe("iş/pl");
    for (const no of ["#^", "# Title^", "a #^", "http://x.y/#top^"]) expect(spot(no), no).toBeNull();
  });

  it("stays out of code", () => {
    expect(spot("`[[a^`")).toBeNull();
    expect(spot("`x` [[a^")).not.toBeNull();
    expect(spot("```\n#ta^\n```")).toBeNull();
    expect(spot("```\nx\n```\n#ta^")).not.toBeNull();
  });
});

describe("suggestionsFor", () => {
  const files = [file("Home.md", ["Work"]), file("Road Map.md", ["work", "idea"]), file("a/Plan.md"), file("b/Plan.md"), file("Plan.md"), file("C# notes.md")];
  const notes = (query: string, from = "/v/Home.md") => suggestionsFor({ kind: "note", from: 0, query }, files, from).map((s) => s.insert);
  const tags = (query: string) => suggestionsFor({ kind: "tag", from: 0, query }, files, "").map((s) => [s.insert, s.detail]);

  it("offers the other documents, with the folder when a name is not enough", () => {
    expect(notes("")).toEqual(["Road Map", "a/Plan", "b/Plan", "/Plan"]);
    expect(notes("map")).toEqual(["Road Map"]);
    expect(notes("b/pl")).toEqual(["b/Plan"]);
  });

  it("offers tags as written, most used first, and nothing for a finished one", () => {
    expect(tags("i")).toEqual([["idea", "1"]]);
    expect(tags("wo")).toEqual([["Work", "2"]]);
    expect(tags("work")).toEqual([]);
    expect(tags("wk")).toEqual([]);
  });
});

describe("completionEdit", () => {
  it("closes the link once and replaces the rest of an old name", () => {
    expect(chosen("see [[ro^ now", "Road Map")).toBe("see [[Road Map]]^ now");
    expect(chosen("[[ro^]] now", "Road Map")).toBe("[[Road Map]]^ now");
    expect(chosen("[[ro^ad]] now", "Road Map")).toBe("[[Road Map]]^ now");
    expect(chosen("[[ro^ and [[x]]", "Road Map")).toBe("[[Road Map]]^ and [[x]]");
  });

  it("keeps a heading or shown text, and the cells of a table", () => {
    expect(chosen("[[ro^|the map]]", "Road Map")).toBe("[[Road Map^|the map]]");
    expect(chosen("[[ro^ad#Next]]", "Road Map")).toBe("[[Road Map^#Next]]");
    expect(chosen("| [[ro^ | x |", "Road Map")).toBe("| [[Road Map]]^ | x |");
  });

  it("writes a tag over the whole word", () => {
    expect(chosen("a #wo^rk b", "work/plan")).toBe("a #work/plan^ b");
  });
});
