import { test, expect } from "@playwright/test";
import { launch, fake } from "./support/app";

// "What's new": the changes of this release and the ones before it.

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

test("What's new lists the releases, newest first, and closes with Escape", async ({ page }) => {
  await launch(page);
  await page.waitForFunction(() => typeof (window as any).__mdhero_whats_new === "function");
  const dialog = page.getByRole("dialog", { name: "What’s new" });
  // Not opened unasked: the test build's version has no notes of its own.
  await expect(dialog).toBeHidden();

  await page.evaluate(() => (window as any).__mdhero_whats_new());
  await expect(dialog).toBeVisible();
  const versions = await dialog.locator("h3 .version").allTextContents();
  expect(versions.length).toBeGreaterThan(3);
  expect(versions).toContain("Version 0.9.0");
  expect(versions.at(-1)).toBe("Version 0.8.1");
  await expect(dialog).toContainText("Document graph");
  await expect(dialog.getByRole("link", { name: /All releases on GitHub/ })).toHaveAttribute("href", /kodamelesi\/mdV\/releases$/);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
