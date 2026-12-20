import { describe, it, expect, vi } from "vitest";

// The unit env has no DOM, so DOMPurify is a passthrough here, as in
// footnotes.test.ts.
vi.mock("dompurify", () => ({ default: { sanitize: (html: string) => html } }));

const { render } = await import("../../src/lib/renderer/pipeline");

describe("wikilinks", () => {
  it("turns [[Note]] into a link to Note.md that carries the name as written", () => {
    expect(render("See [[My note]].")).toContain(
      '<a href="My%20note.md" class="wikilink" data-wikilink="My note">My note</a>'
    );
  });

  it("shows the text after the bar, also when the bar is escaped for a table", () => {
    expect(render("[[Plan|the plan]]")).toContain('data-wikilink="Plan">the plan</a>');
    expect(render("| a |\n|---|\n| [[Plan\\|the plan]] |")).toContain('data-wikilink="Plan">the plan</a>');
  });

  it("links to a heading of another document and of this one", () => {
    expect(render("[[Plan#Next steps]]")).toContain('<a href="Plan.md#next-steps" class="wikilink" data-wikilink="Plan">Plan › Next steps</a>');
    expect(render("[[#Next steps]]")).toContain('<a href="#next-steps" class="wikilink">Next steps</a>');
  });

  it("keeps an extension that is already there", () => {
    expect(render("[[notes/todo.txt]]")).toContain('href="notes/todo.txt"');
    expect(render("[[Release 2024.05]]")).toContain('href="Release%202024.05.md"');
  });

  it("embeds a picture and shows any other embed as a link", () => {
    expect(render("![[diagram one.png]]")).toMatch(/<img src="diagram%20one.png" alt="diagram one.png"/);
    expect(render("![[Other note]]")).toContain('data-wikilink="Other note">Other note</a>');
  });

  it("leaves code, empty brackets and unclosed brackets alone", () => {
    expect(render("`[[Note]]`")).toContain("<code>[[Note]]</code>");
    expect(render("```\n[[Note]]\n```")).not.toContain("wikilink");
    expect(render("[[]] and [[ | ]] and [[open")).not.toContain("wikilink");
  });

  it("does not make a link out of a script target", () => {
    expect(render("[[javascript:alert(1)]]")).not.toContain("<a ");
  });

  it("still renders ordinary links and nested brackets", () => {
    expect(render("[text](other.md) and [[a]](b.md)")).toContain('<a href="other.md">text</a>');
  });
});
