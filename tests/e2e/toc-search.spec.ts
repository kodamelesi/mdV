import { test, expect } from "@playwright/test";
import { launch, fake } from "./support/app";

// The search box of the outline panel.

const A = "/docs/Guide.md";
const FILES = {
  [A]: "# Guide\n\n" + ["Install", "Install on Linux", "Settings", "Işık ayarı", "Shortcuts"]
    .map((title) => `## ${title}\n\n${"A line of text.\n\n".repeat(30)}`).join(""),
  "/docs/Other.md": "# Other\n\n## Only here\n\ntext\n",
};

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

async function outline(page: import("@playwright/test").Page) {
  const panel = page.locator(".toc-sidebar");
  if (!(await panel.isVisible())) await page.keyboard.press("Control+Shift+KeyO");
  await expect(panel).toBeVisible();
  return panel;
}

test("typing narrows the headings, Enter goes to the first match", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  const panel = await outline(page);
  const items = panel.locator(".toc-item");
  await expect(items).toHaveCount(6);

  await panel.getByRole("searchbox").fill("inst lin");
  await expect(items).toHaveText(["Install on Linux"]);

  await page.keyboard.press("Enter");
  await expect(page.locator("h2", { hasText: "Install on Linux" })).toBeInViewport();
});

test("no match says so, and Escape brings every heading back", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  const panel = await outline(page);
  const box = panel.getByRole("searchbox");

  await box.fill("zzz");
  await expect(panel.locator(".toc-item")).toHaveCount(0);
  await expect(panel).toContainText("No heading matches.");

  await page.keyboard.press("Escape");
  await expect(box).toHaveValue("");
  await expect(panel.locator(".toc-item")).toHaveCount(6);
  await expect(panel).toBeVisible();
});
