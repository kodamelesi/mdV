import { describe, it, expect } from "vitest";
import {
  buildGraph, resolveWikilink, seedBodies, stepLayout, type ScannedFile,
} from "../../src/lib/utils/doc-graph";

const ROOT = "C:\\vault";
function file(rel: string, links: string[] = [], wikilinks: string[] = []): ScannedFile {
  const win = rel.replaceAll("/", "\\");
  return { name: rel.split("/").pop()!, path: `${ROOT}\\${win}`, rel_path: win, links, wikilinks };
}
/** The graph's links as "a - b" document names, sorted. */
function pairs(files: ScannedFile[]): string[] {
  const { nodes, edges } = buildGraph(files);
  return edges.map(([a, b]) => [nodes[a].label, nodes[b].label].sort().join(" - ")).sort();
}

describe("the document graph", () => {
  it("links documents through relative Markdown links", () => {
    expect(pairs([
      file("index.md", ["notes/a.md", "./b.md", "notes/My%20note.md"]),
      file("b.md"),
      file("notes/a.md", ["../b.md", "deeper/c"]),
      file("notes/My note.md"),
      file("notes/deeper/c.md"),
    ])).toEqual(["My note - index", "a - b", "a - c", "a - index", "b - index"]);
  });

  it("links documents through wikilinks, by name anywhere in the folder", () => {
    expect(pairs([
      file("index.md", [], ["Plan", "projects/Roadmap", "IDEA"]),
      file("deep/down/Plan.md"),
      file("projects/Roadmap.md"),
      file("Idea.markdown"),
    ])).toEqual(["Idea - index", "Plan - index", "Roadmap - index"]);
  });

  it("counts two documents linking each other once, and never a document to itself", () => {
    const graph = buildGraph([file("a.md", ["b.md", "a.md", "b.md"], ["b", "a"]), file("b.md", ["a.md"])]);
    expect(graph.edges).toEqual([[0, 1]]);
    expect(graph.nodes[0].neighbours).toEqual([1]);
    expect(graph.nodes[1].neighbours).toEqual([0]);
  });

  it("ignores links to anything that is not a document of the folder", () => {
    const graph = buildGraph([file("a.md", ["picture.png", "../outside.md", "missing.md"], ["Nobody"]), file("b.md")]);
    expect(graph.edges).toEqual([]);
    expect(graph.nodes.map((n) => [n.label, n.folder])).toEqual([["a", ""], ["b", ""]]);
  });

  it("does not let .. climb above a drive or the root", () => {
    expect(pairs([file("a.md", ["../../../../vault/b.md"]), file("b.md")])).toEqual(["a - b"]);
  });
});

describe("a wikilink's target", () => {
  const files = [file("Note.md"), file("archive/Note.md"), file("work/Note.md"), file("work/log.md"), file("work/sub/Deep.md")];

  it("is the document with that path from the root, when there is one", () => {
    expect(resolveWikilink("Note", `${ROOT}\\work\\log.md`, files)).toBe(`${ROOT}\\Note.md`);
    expect(resolveWikilink("archive/Note.md", `${ROOT}\\work\\log.md`, files)).toBe(`${ROOT}\\archive\\Note.md`);
  });

  it("prefers the document beside the linking one among same-named ones", () => {
    const nested = files.slice(1);
    expect(resolveWikilink("note", `${ROOT}\\work\\log.md`, nested)).toBe(`${ROOT}\\work\\Note.md`);
    expect(resolveWikilink("note", `${ROOT}\\elsewhere\\x.md`, nested)).toBe(`${ROOT}\\archive\\Note.md`);
  });

  it("finds a name or the end of a path anywhere, and nothing for an unknown name", () => {
    expect(resolveWikilink("Deep", `${ROOT}\\Note.md`, files)).toBe(`${ROOT}\\work\\sub\\Deep.md`);
    expect(resolveWikilink("sub/Deep", `${ROOT}\\Note.md`, files)).toBe(`${ROOT}\\work\\sub\\Deep.md`);
    expect(resolveWikilink("eep", `${ROOT}\\Note.md`, files)).toBeNull();
    expect(resolveWikilink("  ", `${ROOT}\\Note.md`, files)).toBeNull();
  });
});

describe("the graph layout", () => {
  function settle(files: ScannedFile[]) {
    const graph = buildGraph(files);
    const bodies = seedBodies(graph.nodes.length);
    for (let alpha = 1; alpha > 0.01; alpha *= 0.985) stepLayout(bodies, graph, alpha);
    return { graph, bodies };
  }
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

  it("keeps every document apart and in view, linked or not", () => {
    const files = Array.from({ length: 40 }, (_, i) => file(`n${i}.md`, i % 4 ? [`n${i - 1}.md`] : []));
    const { bodies } = settle(files);
    for (const b of bodies) {
      expect(Number.isFinite(b.x) && Number.isFinite(b.y)).toBe(true);
      expect(Math.hypot(b.x, b.y)).toBeLessThan(900);
    }
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) expect(dist(bodies[i], bodies[j])).toBeGreaterThan(8);
  });

  it("puts linked documents closer together than unlinked ones", () => {
    const { bodies } = settle([file("a.md", ["b.md"]), file("b.md"), file("c.md", ["d.md"]), file("d.md")]);
    expect(dist(bodies[0], bodies[1])).toBeLessThan(dist(bodies[0], bodies[2]));
    expect(dist(bodies[2], bodies[3])).toBeLessThan(dist(bodies[1], bodies[3]));
  });

  it("keeps a document without links beside the linked ones, not far off on its own", () => {
    const { bodies } = settle([
      file("Ana.md", ["Yol.md", "Toplanti.md", "Kurulum.md", "Gunluk.md"]),
      file("Gunluk.md"),
      file("Kurulum.md", ["Derin.md", "Toplanti.md"]),
      file("Derin.md"),
      file("Toplanti.md", ["Gunluk.md"]),
      file("Yalniz.md"),
      file("Yol.md", ["Kurulum.md", "Cok.md"]),
      file("Cok.md", ["Ana.md"]),
    ]);
    const lone = bodies[5];
    const linked = bodies.filter((b) => b !== lone);
    const mid = { x: linked.reduce((s, b) => s + b.x, 0) / 7, y: linked.reduce((s, b) => s + b.y, 0) / 7 };
    const reach = Math.max(...linked.map((b) => dist(b, mid)));
    expect(dist(lone, mid)).toBeLessThan(reach * 1.5);
    for (const b of linked) expect(dist(lone, b)).toBeGreaterThan(20);
  });

  it("separates documents that start on the same spot, and leaves a held one where it is", () => {
    const graph = buildGraph([file("a.md"), file("b.md")]);
    const bodies = [{ x: 5, y: 5, vx: 0, vy: 0, fixed: true }, { x: 5, y: 5, vx: 0, vy: 0 }];
    for (let i = 0; i < 30; i++) stepLayout(bodies, graph, 1);
    expect(bodies[0]).toMatchObject({ x: 5, y: 5 });
    expect(dist(bodies[0], bodies[1])).toBeGreaterThan(5);
  });
});
