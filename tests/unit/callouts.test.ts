import { describe, it, expect, vi } from "vitest";

// No DOM in the unit env: DOMPurify is a passthrough, as in tags.test.ts.
vi.mock("dompurify", () => ({ default: { sanitize: (html: string) => html } }));
const { render } = await import("../../src/lib/renderer/pipeline");
import { setLocale } from "../../src/lib/i18n";

describe("callouts", () => {
  it("turn a [!kind] quote into a titled box and keep the text", () => {
    setLocale("en");
    const html = render("> [!warning]\n> Mind the *gap*.");
    expect(html).toContain('<blockquote class="callout callout-warning"');
    expect(html).toContain('<div class="callout-title">Warning</div>');
    expect(html).toContain("Mind the <em>gap</em>.");
    expect(html).not.toContain("[!warning]");
  });

  it("name the kind in the interface language", () => {
    setLocale("tr");
    expect(render("> [!tip]\n> x")).toContain('<div class="callout-title">İpucu</div>');
    setLocale("en");
  });

  it("use a title of their own, with its formatting", () => {
    const html = render("> [!NOTE] Read **this** first\n> Body");
    expect(html).toContain('<div class="callout-title">Read <strong>this</strong> first</div>');
    expect(html).toContain("callout-note");
  });

  it("know the other names of a kind, and draw an unknown one as a note", () => {
    expect(render("> [!caution]\n> x")).toContain("callout-warning");
    expect(render("> [!error]\n> x")).toContain("callout-danger");
    const html = render("> [!recipe]\n> x");
    expect(html).toContain("callout-note");
    expect(html).toContain('<div class="callout-title">Recipe</div>');
  });

  it("fold with - and +", () => {
    const closed = render("> [!faq]- Why?\n> Because.");
    expect(closed).toMatch(/<details class="callout callout-question"[^>]*>\s*<summary class="callout-title">Why\?<\/summary>/);
    expect(closed).not.toMatch(/<details[^>]* open/);
    expect(closed).toContain("</details>");
    expect(render("> [!faq]+ Why?\n> Because.")).toMatch(/<details[^>]* open=""/);
  });

  it("can be only a title, or go on in more blocks", () => {
    const only = render("> [!info] Just this");
    expect(only).toContain('<div class="callout-title">Just this</div>');
    expect(only).not.toContain("<p>");
    const more = render("> [!example]\n>\n> - one\n> - two");
    expect(more).toContain("callout-example");
    expect(more).toContain("<li");
  });

  it("leave ordinary quotes, and brackets elsewhere, alone", () => {
    expect(render("> Just a quote")).not.toContain("callout");
    expect(render("> text\n> [!note] later")).not.toContain("callout");
    expect(render("[!note] not in a quote")).not.toContain("callout");
  });

  it("nest", () => {
    const html = render("> [!note]\n> outer\n> > [!danger]\n> > inner");
    expect(html).toContain("callout-note");
    expect(html).toContain("callout-danger");
  });
});

describe("colours are not tags", () => {
  const tags = (html: string) => [...html.matchAll(/data-tag="([^"]+)"/g)].map((m) => m[1]);
  it("skips #fff and #1a2b3c but keeps words that happen to be hex", () => {
    expect(tags(render("Use #fff, #FFFFFF, #333, #1a2b3c and #ff000080 here."))).toEqual([]);
    expect(tags(render("A #bad #facade, #cafe1 and #abc tag."))).toEqual(["bad", "facade", "cafe1", "abc"]);
  });
});
