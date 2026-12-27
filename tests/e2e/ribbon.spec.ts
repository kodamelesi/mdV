import { test, expect } from "@playwright/test";
import { launch, fake } from "./support/app";

// The ribbon: the strip of icons down the left edge of the window.

const A = "/docs/Guide.md";
const FILES = { [A]: "# Guide\n\n## One\n\ntext\n" };

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

test("the ribbon stands left of the document and its buttons run their commands", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  const ribbon = page.locator(".ribbon");
  await expect(ribbon).toBeVisible();

  // Nothing of the document is under it.
  const strip = (await ribbon.boundingBox())!;
  const doc = (await page.locator("article.md-content").boundingBox())!;
  expect(strip.x).toBe(0);
  expect(doc.x).toBeGreaterThanOrEqual(strip.x + strip.width);

  // Files opens and closes from it.
  const files = ribbon.getByRole("button", { name: "Files" });
  await files.click();
  await expect(page.locator(".file-tree")).toBeVisible();
  const tree = (await page.locator(".file-tree").boundingBox())!;
  expect(Math.round(tree.x)).toBe(Math.round(strip.x + strip.width));
  await files.click();
  await expect(page.locator(".file-tree")).toHaveCount(0);

  await ribbon.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator("dialog[open]")).toBeVisible();
});

test("each button's tooltip is its name, with its keys only when it has any", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  const tips = await page.locator(".ribbon button").evaluateAll((all) => all.map((b) => (b as HTMLElement).dataset.tip));
  expect(tips).toEqual([
    "Files (Ctrl+Shift+B)", "Search in folder (Ctrl+Shift+H)", "Document graph (Ctrl+Shift+G)", "Tags (Ctrl+Shift+L)",
    "Tasks (Ctrl+Shift+K)", "Daily Note (Ctrl+Shift+D)", "Daily Note Calendar", "Settings (Ctrl+,)",
  ]);
});

test("the start page has the ribbon, with Files off", async ({ page }) => {
  await launch(page, { files: FILES });
  const ribbon = page.locator(".ribbon");
  await expect(ribbon).toBeVisible();
  await expect(ribbon.getByRole("button", { name: "Files" })).toBeDisabled();
});
