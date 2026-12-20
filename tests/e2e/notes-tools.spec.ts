import { test, expect } from "@playwright/test";
import { launch, fake, activeTab } from "./support/app";

// Backlinks in the outline sidebar, search in every document of the folder,
// and ticking a task by clicking its box.

const PLAN = "/vault/Plan.md";
const FILES = {
  [PLAN]: "# Plan\n\n- [ ] write the roadmap\n- [x] collect ideas\n\nNothing else.\n",
  "/vault/index.md": "# Index\n\nSee [[Plan]] and [the log](notes/log.md).\n",
  "/vault/notes/log.md": "# Log\n\nFirst line.\n\n## Later\n\nThe Roadmap moved, see [plan](../Plan.md).\n",
  "/vault/alone.md": "# Alone\n\nNo links.\n",
};

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

test("the outline lists the documents that link to the open one, and opens them", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [PLAN] });
  await page.locator(".outline-toggle").click();
  const sidebar = page.locator(".toc-sidebar");
  await expect(sidebar).toContainText("Backlinks");
  const links = sidebar.locator(".backlink");
  await expect(links).toHaveText(["index", "lognotes"]);
  await links.nth(1).click();
  await expect(activeTab(page)).toHaveText("log.md");
});

test("search in folder finds lines in every document and opens the document there", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [PLAN] });
  await page.keyboard.press("ControlOrMeta+Shift+KeyH");
  const dialog = page.getByRole("dialog", { name: "Search in folder" });
  await expect(dialog).toContainText("/vault");
  await dialog.getByRole("searchbox").fill("roadmap");
  await expect(dialog).toContainText("2 lines in 2 documents");
  await expect(dialog.locator("mark")).toHaveText(["roadmap", "Roadmap"]);

  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(activeTab(page)).toHaveText("log.md");
  await expect(page.locator("article .search-landing")).toContainText("The Roadmap moved");
});

test("search in folder says so when nothing matches", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [PLAN] });
  await page.waitForFunction(() => typeof (window as any).__mdhero_folder_search === "function");
  await page.evaluate(() => (window as any).__mdhero_folder_search());
  const dialog = page.getByRole("dialog", { name: "Search in folder" });
  await dialog.getByRole("searchbox").fill("zzzz");
  await expect(dialog).toContainText("Nothing found for “zzzz”.");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("clicking a task's box ticks it in the file; clicking its text does not", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [PLAN] });
  const boxes = page.locator("article .task-list-item input[type=checkbox]");
  await expect(boxes).toHaveCount(2);
  await expect(boxes.nth(0)).not.toBeChecked();

  // By coordinates: Playwright's own click on a label goes to its input.
  const text = (await page.locator("article .task-list-item label").first().boundingBox())!;
  await page.mouse.click(text.x + text.width - 20, text.y + text.height / 2);
  await page.waitForTimeout(300);
  await expect(boxes.nth(0)).not.toBeChecked();
  expect((await fake.files(page))[PLAN]).toContain("- [ ] write the roadmap");

  await boxes.nth(0).click();
  await expect(boxes.nth(0)).toBeChecked();
  expect((await fake.files(page))[PLAN]).toBe(FILES[PLAN].replace("- [ ] write", "- [x] write"));
  await expect(activeTab(page)).toHaveText("Plan.md");

  await boxes.nth(1).click();
  await expect(boxes.nth(1)).not.toBeChecked();
  expect((await fake.files(page))[PLAN]).toContain("- [ ] collect ideas");
});

test("a task is not ticked while the document has unsaved edits", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [PLAN] });
  await page.keyboard.press("ControlOrMeta+KeyE");
  const editor = page.locator("textarea.editor");
  await editor.evaluate((el: HTMLTextAreaElement) => { el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
  await page.keyboard.type("more");
  await page.keyboard.press("ControlOrMeta+KeyE");
  const box = page.locator("article .task-list-item input[type=checkbox]").first();
  await box.click();
  await expect(page.locator(".toast-text")).toContainText("Save before ticking a task");
  expect((await fake.files(page))[PLAN]).toBe(FILES[PLAN]);
});
