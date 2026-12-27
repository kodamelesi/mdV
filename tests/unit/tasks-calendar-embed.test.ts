import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import { firstWeekday, monthDays } from "../../src/lib/utils/calendar";
import { plainInline } from "../../src/lib/utils/plain-inline";
import { crc32, zip } from "../../src/lib/utils/zip";
import { dayName } from "../../src/lib/utils/templates";

// The unit env has no DOM, so DOMPurify is a passthrough here.
vi.mock("dompurify", () => ({ default: { sanitize: (html: string) => html } }));
const { renderFull, sectionOf } = await import("../../src/lib/renderer/pipeline");

describe("the calendar", () => {
  it("starts the week where the language does", () => {
    expect(firstWeekday("tr")).toBe(1);
    expect(firstWeekday("en")).toBe(0);
  });

  it("lays a month out in whole weeks", () => {
    const days = monthDays(2026, 1, 1); // February 2026 starts on a Sunday
    expect(days).toHaveLength(35);
    expect(dayName(days[0])).toBe("2026-01-26");
    expect(dayName(days[34])).toBe("2026-03-01");
    expect(monthDays(2026, 1, 0)).toHaveLength(28);
    expect(new Set(monthDays(2026, 9, 1).map(dayName)).size).toBe(35); // the clocks change in October
  });
});

it("shows a line of Markdown as it reads", () => {
  expect(plainInline("**Call** [Ann](a.md) about [[Plan|the plan]], see [[Notes]]")).toBe("Call Ann about the plan, see Notes");
  expect(plainInline("run `a_b_c` and ~~not~~ *this*")).toBe("run a_b_c and not this");
  expect(plainInline("2 * 3 * 4 and snake_case_name")).toBe("2 * 3 * 4 and snake_case_name");
});

it("packs a ZIP whose parts can be found again", () => {
  expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  const bytes = zip([{ name: "a.txt", data: "hello" }, { name: "ö/b.bin", data: new Uint8Array([1, 2, 3]) }]);
  const view = new DataView(bytes.buffer);
  const end = bytes.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  expect(view.getUint16(end + 10, true)).toBe(2);
  const directory = view.getUint32(end + 16, true);
  expect(view.getUint32(directory, true)).toBe(0x02014b50);
  expect(directory + view.getUint32(end + 12, true)).toBe(end);
});

describe("embedded notes", () => {
  it("marks an embed of a note, and only that", () => {
    const html = (text: string) => renderFull(text).html;
    expect(html("![[Plan]]")).toContain('class="wikilink wiki-embed"');
    expect(html("![[Plan#First steps]]")).toContain('data-heading="First steps"');
    for (const text of ["[[Plan]]", "![[file.pdf]]", "![[Plan#^block]]", "![[picture.png]]", "`![[Plan]]`"]) expect(html(text), text).not.toContain("wiki-embed");
  });

  it("takes the part under a heading, up to the next of its level", () => {
    const text = "---\ntitle: x\n---\n# A\none\n## B c\ntwo\n### D\nthree\n## E\nfour\n";
    expect(sectionOf(text, "")).toBe("# A\none\n## B c\ntwo\n### D\nthree\n## E\nfour\n");
    expect(sectionOf(text, "B c")).toBe("## B c\ntwo\n### D\nthree");
    expect(sectionOf(text, "A#e")).toBe("## E\nfour\n");
    expect(sectionOf(text, "Nothing")).toBeNull();
  });
});

it("lets the exports read the document's own pictures", () => {
  // Without it a fetch of a local picture is refused, and the HTML and Word
  // files are written without it: only in the built app, not in a browser.
  const conf = JSON.parse(readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
  const connect = /connect-src ([^;]*)/.exec(conf.app.security.csp)![1].split(" ");
  expect(connect).toEqual(expect.arrayContaining(["asset:", "http://asset.localhost"]));
});
