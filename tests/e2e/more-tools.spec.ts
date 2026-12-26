import { test, expect } from "@playwright/test";
import { launch, fake, activeTab } from "./support/app";

// Tags, link previews, diagrams, HTML export, pasted images and print margins.

const DOC = "/vault/Plan.md";
const FILES = {
  [DOC]: "# Plan\n\nA #work note. See [[Ideas]] and [the log](log.md).\n\n```mermaid\ngraph TD\n  A[Start] --> B[End]\n```\n\n- [ ] task\n",
  "/vault/Ideas.md": "---\ntags: [work, later]\n---\n# Ideas\n\nFirst **idea** here. #work\n",
  "/vault/log.md": "# Log\n\nNothing tagged.\n",
};

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

test("a #tag is a chip; clicking it searches the folder for the tag", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  const chip = page.locator("article .md-tag");
  await expect(chip).toHaveText("#work");
  await chip.click();
  const dialog = page.getByRole("dialog", { name: "Search in folder" });
  await expect(dialog.getByRole("searchbox")).toHaveValue("#work");
  await expect(dialog).toContainText("2 lines in 2 documents");
});

test("the graph lists the tags and lights the documents of one", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  await page.keyboard.press("ControlOrMeta+Shift+KeyG");
  const dialog = page.getByRole("region", { name: "Document graph" });
  const tag = dialog.locator(".tags .tag").first();
  await expect(tag).toContainText("#work");
  await expect(tag).toContainText("2");
  await tag.click();
  await expect(tag).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByRole("searchbox")).toHaveValue("#work");
});

test("resting on a link to a document shows how that document begins", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  await page.locator("article a", { hasText: "Ideas" }).hover();
  const card = page.locator(".link-tooltip.link-preview");
  await expect(card).toBeVisible();
  await expect(card.locator(".link-preview-title")).toHaveText("Ideas");
  await expect(card.locator("strong")).toHaveText("idea");
  await expect(card).not.toContainText("tags:");
  await page.mouse.move(5, 5);
  await expect(card).toBeHidden();
});

test("a diagram opens large, zooms, and is saved as SVG", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  const diagram = page.locator("article .mermaid-diagram");
  await expect(diagram.locator("svg")).toBeVisible();
  await diagram.hover();
  await diagram.getByRole("button", { name: "Enlarge" }).click();
  const dialog = page.getByRole("dialog", { name: "Diagram" });
  await expect(dialog.locator(".sheet svg")).toBeVisible();
  const before = await dialog.locator(".percent").textContent();
  await dialog.getByRole("button", { name: "Zoom in" }).click();
  await expect(dialog.locator(".percent")).not.toHaveText(before!);

  await fake.queueSave(page, "/out/Plan-diagram.svg");
  await dialog.getByRole("button", { name: "SVG" }).click();
  await expect.poll(async () => (await fake.files(page))["/out/Plan-diagram.svg"] ?? "").toContain("<svg");
  expect((await fake.files(page))["/out/Plan-diagram.svg"]).toContain('xmlns="http://www.w3.org/2000/svg"');

  await fake.queueSave(page, "/out/Plan-diagram.png");
  await dialog.getByRole("button", { name: "PNG" }).click();
  await expect.poll(async () => (await fake.files(page))["/out/Plan-diagram.png"] ?? "").toMatch(/<png \d{3,} bytes>/);
});

test("Export as HTML writes one file with the document and its styles", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  await expect(page.locator("article .mermaid-diagram svg")).toBeVisible();
  await fake.queueSave(page, "/out/Plan.html");
  await page.keyboard.press("ControlOrMeta+Shift+KeyE");
  await expect.poll(async () => (await fake.files(page))["/out/Plan.html"] ?? "").toContain("</html>");
  const html = (await fake.files(page))["/out/Plan.html"];
  expect(html).toContain("<title>Plan</title>");
  expect(html).toContain("<h1");
  expect(html).toContain("<style>");
  expect(html).toContain("md-tag");
  expect(html).not.toContain('class="diagram-tools"');
  expect(html).not.toContain("<script");
});

test("an image pasted into the editor is saved beside the document and linked", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  await page.keyboard.press("ControlOrMeta+KeyE");
  const editor = page.locator("textarea.editor");
  await expect(editor).toBeVisible();
  await editor.evaluate((el: HTMLTextAreaElement) => {
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array([137, 80, 78, 71])], "shot.png", { type: "image/png" }));
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(editor).toHaveValue(/!\[\]\(images\/Plan-\d{8}-\d{6}\.png\)$/);
  const saved = Object.keys(await fake.files(page)).filter((p) => p.startsWith("/vault/images/"));
  expect(saved).toHaveLength(1);
  await expect(activeTab(page)).toContainText("Plan.md");
});

test("the print margin chosen in Settings becomes the page's margin", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  expect(await page.locator("#print-margin").count()).toBe(0);
  await page.keyboard.press("ControlOrMeta+Comma");
  const dialog = page.locator("dialog.preferences");
  await dialog.getByRole("tab", { name: "Reading" }).click();
  const rowEl = dialog.locator(".setting-row", { hasText: "Print margins" });
  await rowEl.locator("button").first().click();
  await page.getByRole("option", { name: /Wide/ }).click();
  await expect.poll(() => page.evaluate(() => document.getElementById("print-margin")?.textContent)).toBe("@page { margin: 30mm; }");
});
