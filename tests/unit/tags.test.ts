import { describe, it, expect, vi } from "vitest";

// No DOM in the unit env: DOMPurify is a passthrough, as in details-and-tasks.test.ts.
vi.mock("dompurify", () => ({ default: { sanitize: (html: string) => html } }));
const { render } = await import("../../src/lib/renderer/pipeline");
import { buildGraph, hasTag, tagCounts, type ScannedFile } from "../../src/lib/utils/doc-graph";
import { exportName } from "../../src/lib/utils/export";

const tags = (html: string) => [...html.matchAll(/class="md-tag" data-tag="([^"]+)"/g)].map((m) => m[1]);

describe("#tags in the rendered document", () => {
  it("become chips, with Unicode letters and nested tags", () => {
    const html = render("A #plan and (#work/sub), #İş. Also #2026-goals");
    expect(tags(html)).toEqual(["plan", "work/sub", "İş", "2026-goals"]);
    expect(html).toContain('<span class="md-tag" data-tag="plan">#plan</span> and');
  });

  it("leave alone what is not a tag", () => {
    expect(tags(render("Issue #123, a#b, C# and `#code`.\n\n```\n#fenced\n```\n\n[#inlink](x.md) https://a.b/#frag"))).toEqual([]);
    expect(render("# Heading")).toContain("<h1");
    expect(tags(render("#notheading at the start"))).toEqual(["notheading"]);
  });

  it("drop a trailing dash or slash from the tag but keep it in the text", () => {
    const html = render("see #draft- now");
    expect(tags(html)).toEqual(["draft"]);
    expect(html).toContain("#draft</span>- now");
  });
});

describe("tags in the document graph", () => {
  const file = (name: string, list: string[]): ScannedFile =>
    ({ name, path: "/v/" + name, rel_path: name, links: [], wikilinks: [], tags: list });
  const graph = buildGraph([file("a.md", ["Work", "plan"]), file("b.md", ["work/sub", "WORK"]), file("c.md", []), { ...file("d.md", []), tags: undefined }]);

  it("are kept lower-cased, each once", () => {
    expect(graph.nodes.map((n) => n.tags)).toEqual([["work", "plan"], ["work/sub", "work"], [], []]);
  });

  it("are counted by how many documents carry them", () => {
    expect(tagCounts(graph.nodes)).toEqual([{ tag: "work", count: 2 }, { tag: "plan", count: 1 }, { tag: "work/sub", count: 1 }]);
  });

  it("find documents by a tag or by one above it", () => {
    expect(hasTag(["work/sub"], "#work")).toBe(true);
    expect(hasTag(["work"], "#WORK")).toBe(true);
    expect(hasTag(["workshop"], "#work")).toBe(false);
    expect(hasTag(["work"], "#")).toBe(false);
  });
});

describe("the name offered for an exported file", () => {
  it("is the document's name without its extension and without what Windows refuses", () => {
    expect(exportName("Notes.md")).toBe("Notes");
    expect(exportName('a<b>:"c".md')).toBe("a-b---c-");
    expect(exportName("https://x/y?z")).toBe("https---x-y-z");
    expect(exportName(".md")).toBe("document");
  });
});
