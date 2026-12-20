import { test, expect } from "@playwright/test";
import { launch, fake } from "./support/app";

// Collapsible <details> sections and the `- [>]` task state, through the real
// sanitizer and in the real page.

const DOC = "/notes/doc.md";
const TEXT = [
  "# Doc",
  "",
  "- [x] done",
  "- [>] running",
  "- [ ] todo",
  "",
  "<details>",
  "<summary><b>More</b> detail</summary>",
  "",
  "Hidden **text**",
  "",
  "</details>",
  "",
].join("\n");

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

test("a <details> section is collapsed until its summary is clicked", async ({ page }) => {
  await launch(page, { files: { [DOC]: TEXT }, openAtLaunch: [DOC] });
  const article = page.locator("article");
  const summary = article.locator("details > summary");
  await expect(summary).toHaveText("More detail");
  await expect(summary.locator("strong")).toHaveText("More");
  await expect(article).not.toContainText("<details>");
  const hidden = article.getByText("Hidden text");
  await expect(hidden).toBeHidden();
  await summary.click();
  await expect(hidden).toBeVisible();
});

test("- [>] is a half-filled checkbox between the checked and the empty one", async ({ page }) => {
  await launch(page, { files: { [DOC]: TEXT }, openAtLaunch: [DOC] });
  const boxes = page.locator("article .task-list-item input[type=checkbox]");
  await expect(boxes).toHaveCount(3);
  await expect(boxes.nth(1)).toHaveClass(/task-in-progress/);
  await expect(page.locator("article")).not.toContainText("[>]");
  const image = await boxes.nth(1).evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(image).toContain("linear-gradient");
});
