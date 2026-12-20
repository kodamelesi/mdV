import { describe, it, expect, vi } from "vitest";

// The unit env has no DOM, so DOMPurify is a passthrough here, as in
// footnotes.test.ts. The e2e spec checks what survives the real sanitizer.
vi.mock("dompurify", () => ({ default: { sanitize: (html: string) => html } }));

const { render } = await import("../../src/lib/renderer/pipeline");
const flat = (html: string) => html.replace(/\s*data-source-line="\d+"/g, "").replace(/\s*dir="auto"/g, "");

describe("collapsible sections", () => {
  it("renders <details> with its summary, and Markdown between the tags", () => {
    const html = flat(render("<details>\n<summary><b>Click</b> to *expand*</summary>\n\nHidden **text**\n\n- one\n\n</details>\n\nAfter"));
    expect(html).toContain("<details>\n<summary><strong>Click</strong> to <em>expand</em></summary>");
    expect(html).toContain("<p>Hidden <strong>text</strong></p>");
    expect(html).toContain("<li>one</li>");
    expect(html).toMatch(/<\/ul>\s*<\/details>\s*<p>After<\/p>/);
    expect(html).not.toContain("&lt;details");
  });

  it("takes the summary as a paragraph of its own, the open attribute, and nesting", () => {
    const html = flat(render("<details open>\n\n<summary>Outer</summary>\n\n<details><summary>Inner</summary>\n\nDeep\n\n</details>\n\n</details>"));
    expect(html).toContain("<details open>\n<summary>Outer</summary>\n<details>\n<summary>Inner</summary>");
    expect(html.match(/<\/details>/g)).toHaveLength(2);
  });

  it("keeps any other HTML in a summary as text", () => {
    const html = render("<details>\n<summary>A <img src=x onerror=alert(1)> <script>x</script></summary>\n\n</details>");
    expect(html).not.toMatch(/<img|<script/);
    expect(html).toContain("&lt;img");
  });

  it("leaves a stray </details> and a <summary> outside a section as text", () => {
    expect(render("</details>")).toContain("&lt;/details&gt;");
    expect(render("<summary>Alone</summary>")).toContain("&lt;summary&gt;");
  });

  it("closes a section that is never closed, at the end of the block it started in", () => {
    expect(flat(render("<details>\n\nText")).trim().endsWith("</details>")).toBe(true);
    const quoted = flat(render("> <details>\n>\n> Inside\n\nOutside"));
    expect(quoted).toMatch(/<\/details>\s*<\/blockquote>\s*<p>Outside<\/p>/);
  });

  it("does not treat the tags as elements inside code or a list item", () => {
    expect(render("```\n<details>\n```")).toContain("&lt;details&gt;");
    expect(render("- <details>")).toContain("&lt;details&gt;");
  });
});

describe("a task under way", () => {
  it("draws - [>] as a third state of the checkbox, beside [ ] and [x]", () => {
    const html = render("- [x] done\n- [>] running\n- [ ] todo");
    expect(html.match(/<li[^>]*class="task-list-item["\s]/g)).toHaveLength(3);
    expect(html).toContain('<input data-task-line="1" class="task-list-item-checkbox task-in-progress" type="checkbox" aria-checked="mixed"> running');
    expect(html).not.toContain("[&gt;]");
  });

  it("leaves [>] alone outside a list item and without text after it", () => {
    expect(render("[>] running")).toContain("[&gt;] running");
    expect(render("- [>]")).not.toContain("task-in-progress");
    expect(render("- text [>] later")).not.toContain("task-in-progress");
  });

  it("gives every box the line its task starts on, counted past the front matter, and leaves none disabled", () => {
    const html = render("---\ntitle: x\n---\n\n- [x] done\n  more\n- [ ] todo\n\n1. [>] numbered");
    expect([...html.matchAll(/data-task-line="(\d+)"/g)].map((m) => m[1])).toEqual(["4", "6", "8"]);
    expect(html).not.toContain("disabled");
  });
});
