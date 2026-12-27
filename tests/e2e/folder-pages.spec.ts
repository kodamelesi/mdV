import { test, expect, type Page } from "@playwright/test";
import { activeTab, launch, fake, openPath, typeAtEnd } from "./support/app";

// The Tasks page, the daily note calendar, embedded notes, two documents side
// by side, the spelling setting and the Word export.

const PLAN = "/vault/Plan.md";
const LOG = "/vault/sub/Log.md";
const FILES = {
  [PLAN]: "# Plan\n\n- [ ] Call **Ann**\n- [x] Old thing\n- [>] Half way\n",
  [LOG]: "# Log\n\n- [ ] Write it down\n\n## Part\n\nOnly this part. See [the plan](../Plan.md).\n\n## Rest\n\nNot this.\n",
};

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

const menu = (page: Page, id: string) => page.evaluate((id) => (window as any).__mdhero_menu(id), id);
const read = async (page: Page, path: string) => (await fake.files(page))[path];

test("the Tasks page lists, ticks and opens the tasks of the folder", async ({ page }) => {
  await launch(page, { files: { ...FILES, "/vault/2.md": "x" }, openAtLaunch: ["/vault/2.md"] });
  await page.keyboard.press("Control+Shift+KeyK");
  const tasks = page.getByRole("region", { name: "Tasks", exact: true });
  await expect(tasks).toContainText("3 open · 1 done");
  await expect(tasks.locator(".task")).toHaveCount(3);
  await expect(page.locator(".tasks-tab.active")).toHaveText("Tasks");

  await tasks.getByRole("checkbox", { name: "Call Ann" }).click();
  await expect(tasks).toContainText("2 open · 2 done");
  expect(await read(page, PLAN)).toContain("- [x] Call **Ann**");
  // It stays in sight, and can be put back.
  await expect(tasks.locator(".task.finished")).toHaveCount(1);
  await tasks.getByRole("checkbox", { name: "Call Ann" }).click();
  await expect(tasks).toContainText("3 open · 1 done");
  expect(await read(page, PLAN)).toBe(FILES[PLAN]);

  await tasks.getByRole("button", { name: "Show done" }).click();
  await expect(tasks.locator(".task")).toHaveCount(4);
  await tasks.getByRole("searchbox").fill("write");
  await expect(tasks.locator(".task")).toHaveCount(1);
  await tasks.getByRole("button", { name: "Write it down" }).click();
  await expect(activeTab(page)).toHaveText("Log.md");
});

test("a task that moved, or whose document has unsaved changes, is left alone", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [PLAN] });
  await menu(page, "tasks");
  const tasks = page.getByRole("region", { name: "Tasks", exact: true });
  await expect(tasks.locator(".task")).toHaveCount(3);
  await fake.setFile(page, LOG, "# Log\n\n- [ ] Another one\n");
  await tasks.getByRole("checkbox", { name: "Write it down" }).click();
  await expect(tasks.getByRole("checkbox", { name: "Another one" })).toBeVisible();
  expect(await read(page, LOG)).toBe("# Log\n\n- [ ] Another one\n");

  await page.locator(".tab", { hasText: "Plan.md" }).click();
  await typeAtEnd(page, "unsaved");
  await menu(page, "tasks");
  await tasks.getByRole("checkbox", { name: "Call Ann" }).click();
  await expect(page.getByText("There are unsaved changes")).toBeVisible();
  expect(await read(page, PLAN)).toBe(FILES[PLAN]);
});

test("the calendar marks the days with a note and opens or makes one", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 1, 11, 12));
  await launch(page, { files: { ...FILES, "/vault/2026-02-03.md": "# Third\n" }, openAtLaunch: [PLAN] });
  await menu(page, "calendar");
  const calendar = page.getByRole("dialog", { name: "Daily Note Calendar" });
  await expect(calendar).toContainText("February 2026");
  await expect(calendar.locator(".noted")).toHaveText(["3"]);
  await expect(calendar.locator(".today")).toHaveText("11");
  await calendar.locator(".noted").click();
  await expect(activeTab(page)).toHaveText("2026-02-03.md");

  // From the Tasks page too.
  await menu(page, "tasks");
  await menu(page, "calendar");
  await page.keyboard.press("PageDown");
  await expect(calendar).toContainText("March 2026");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(activeTab(page)).toHaveText("2026-03-12.md");
  expect(await read(page, "/vault/2026-03-12.md")).toBe("# 2026-03-12\n\n");
});

test("an embedded note shows in place, a part of it by heading", async ({ page }) => {
  await launch(page, {
    files: { ...FILES, "/vault/Main.md": "# Main\n\n![[Plan]]\n\n![[Log#Part]]\n\n![[Missing]]\n\n![[Loop]]\n", "/vault/Loop.md": "Around ![[Main]] and ![[Loop]]\n" },
    openAtLaunch: ["/vault/Main.md"],
  });
  const embeds = page.locator("article > .embed");
  await expect(embeds).toHaveCount(3);
  await expect(embeds.nth(0)).toContainText("Call Ann");
  await expect(embeds.nth(1)).toContainText("Only this part");
  await expect(embeds.nth(1)).not.toContainText("Not this");
  await expect(page.locator("article a.wiki-embed", { hasText: "Missing" })).toBeVisible();
  // A note that embeds what it is in ends there, with links.
  await expect(embeds.nth(2).locator(".embed")).toHaveCount(0);
  await expect(embeds.nth(2).locator("a.wiki-embed")).toHaveText(["Main", "Loop"]);
  // Its tasks and headings are not the document's.
  await expect(embeds.nth(0).locator("input").first()).toBeDisabled();
  await expect(page.locator("article .embed [id], article .embed-body [data-source-line]")).toHaveCount(0);
  // A relative link in it starts from its own folder.
  await embeds.nth(1).getByRole("link", { name: "the plan" }).click();
  await expect(activeTab(page)).toHaveText("Plan.md");
});

test("a second document stands beside the first, and they change places", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [PLAN] });
  await menu(page, "beside");
  await page.keyboard.type("log");
  await page.keyboard.press("Enter");
  const beside = page.getByRole("region", { name: /Beside/ });
  await expect(beside).toContainText("Only this part");
  await expect(activeTab(page)).toHaveText("Plan.md");
  // The page makes room for it (a short transition).
  const right = async () => { const box = await page.locator("main article").boundingBox(); return box!.x + box!.width; };
  const side = await beside.boundingBox();
  await expect.poll(right).toBeLessThanOrEqual(side!.x + 1);

  await beside.getByRole("button", { name: "Bring to the front" }).click();
  await expect(activeTab(page)).toHaveText("Log.md");
  await expect(beside).toContainText("Call Ann");

  // What is typed in one tab shows there when it goes beside.
  await typeAtEnd(page, "Typed.");
  await page.locator(".tab", { hasText: "Plan.md" }).click();
  await expect(beside).toContainText("Typed.");
  await menu(page, "beside");
  await expect(beside).toBeHidden();
  // From a tab's menu, too; closing the tab closes it.
  await page.locator(".tab", { hasText: "Log.md" }).click({ button: "right" });
  await page.getByText("Show beside").click();
  await expect(beside).toBeVisible();

  // And from the menu of the page itself, which also closes it.
  const pageMenu = page.locator(".context-panel");
  await page.locator("main article").click({ button: "right" });
  await pageMenu.getByRole("button", { name: "Close the Document Beside" }).click();
  await expect(beside).toBeHidden();
  await page.locator("main article").click({ button: "right" });
  await pageMenu.getByRole("button", { name: "Show a Document Beside" }).click();
  await page.keyboard.type("log");
  await page.keyboard.press("Enter");
  await expect(beside).toContainText("Only this part");
});

test("spelling is checked in the editor when it is switched on", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [PLAN] });
  await typeAtEnd(page, "x");
  await expect(page.locator("textarea.editor")).toHaveAttribute("spellcheck", "false");
  await menu(page, "settings");
  await page.getByRole("tab", { name: "Editor" }).click();
  await page.locator(".setting-row", { hasText: "Check spelling" }).locator("input").check();
  await page.keyboard.press("Escape");
  await expect(page.locator("textarea.editor")).toHaveAttribute("spellcheck", "true");
});

test("a document is exported to Word", async ({ page }) => {
  await launch(page, {
    files: { [PLAN]: "# Plan\n\nSome **bold** text & a [link](https://example.com/?a=1&b=2), $x^2$.\n\n1. one\n   - two\n\n- [x] done\n\n| A | B |\n|---|--:|\n| 1 | 2 |\n\n```js\nlet a = 1 < 2;\n```\n\n[![badge](https://img.invalid/b.svg)](https://example.com/ci)\n" },
    openAtLaunch: [PLAN],
  });
  await fake.queueSave(page, "/out/Plan");
  await menu(page, "export_docx");
  await expect(page.getByText("Plan.docx")).toBeVisible();
  const [{ path, contents }] = await fake.callsTo(page, "write_export_file");
  expect(path).toBe("/out/Plan.docx");
  const text = Buffer.from(contents).toString("utf8");
  for (const part of ['<w:pStyle w:val="Heading1"/>', "<w:b/>", "https://example.com/?a=1&amp;b=2", "<m:sSup>", "<w:numPr>", "☑ ", "<w:tbl>", '<w:jc w:val="right"/>', "let a = 1 &lt; 2;"]) expect(text).toContain(part);
  // A web picture is not fetched; one in a link does not nest a second link in it.
  expect(text).toContain("[badge]");
  expect(text).not.toMatch(/<w:hyperlink [^>]*>(?:(?!<\/w:hyperlink>).)*<w:hyperlink /);
  const xml = text.slice(text.indexOf("<w:document"), text.indexOf("</w:document>") + 13);
  expect(await page.evaluate((xml) => new DOMParser().parseFromString(xml, "application/xml").querySelector("parsererror")?.textContent ?? "", xml)).toBe("");
});
