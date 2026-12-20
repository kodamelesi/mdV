import { describe, it, expect } from "vitest";
import { fold, groupByFile, highlightParts, type SearchMatch } from "../../src/lib/utils/folder-search";
import { backlinksOf, type ScannedFile } from "../../src/lib/utils/doc-graph";

describe("the folder search's results", () => {
  it("folds case one character for one, with the Turkish i letters as one", () => {
    expect(fold("İstanbul IŞIK ışık Straße")).toBe("istanbul işik işik straße");
    expect(fold("İ").length).toBe(1);
  });

  it("marks every place the query matches, whatever its case", () => {
    expect(highlightParts("The Roadmap and the ROADMAP", "roadmap")).toEqual([
      { text: "The ", hit: false }, { text: "Roadmap", hit: true },
      { text: " and the ", hit: false }, { text: "ROADMAP", hit: true },
    ]);
    expect(highlightParts("İstanbul'da", " istanbul ")).toEqual([{ text: "İstanbul", hit: true }, { text: "'da", hit: false }]);
    expect(highlightParts("nothing here", "zzz")).toEqual([{ text: "nothing here", hit: false }]);
    expect(highlightParts("text", "")).toEqual([{ text: "text", hit: false }]);
  });

  it("groups the matches by document, keeping their order", () => {
    const m = (path: string, rel: string, line: number): SearchMatch => ({ name: rel.split(/[\\/]/).pop()!, path, rel_path: rel, line, text: "" });
    const groups = groupByFile([m("C:\\v\\a.md", "a.md", 1), m("C:\\v\\s\\d\\b.md", "s\\d\\b.md", 0), m("C:\\v\\a.md", "a.md", 7)]);
    expect(groups.map((g) => [g.name, g.folder, g.matches.map((x) => x.line)])).toEqual([["a.md", "", [1, 7]], ["b.md", "s/d", [0]]]);
  });
});

describe("backlinks", () => {
  const file = (rel: string, links: string[] = [], wikilinks: string[] = []): ScannedFile =>
    ({ name: rel.split("/").pop()!, path: "C:\\vault\\" + rel.replaceAll("/", "\\"), rel_path: rel.replaceAll("/", "\\"), links, wikilinks });
  const files = [
    file("Plan.md", ["Plan.md"], ["Plan"]),
    file("index.md", [], ["Plan"]),
    file("notes/log.md", ["../Plan.md", "../Plan.md"]),
    file("notes/other.md", ["log.md"]),
    file("Zeta.md", [], ["plan"]),
  ];

  it("are the documents that link to this one, by name, each once and never itself", () => {
    expect(backlinksOf(files, "C:\\vault\\Plan.md").map((b) => [b.label, b.folder])).toEqual([["index", ""], ["log", "notes"], ["Zeta", ""]]);
    expect(backlinksOf(files, "c:/vault/notes/log.md").map((b) => b.label)).toEqual(["other"]);
  });

  it("are none for a document nothing links to, or one outside the folder", () => {
    expect(backlinksOf(files, "C:\\vault\\index.md")).toEqual([]);
    expect(backlinksOf(files, "C:\\elsewhere\\x.md")).toEqual([]);
  });
});
