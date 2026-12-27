import { test, expect, type Page } from "@playwright/test";
import { launch, fake } from "./support/app";

// The app's own tooltips, on the ribbon, the top bar and the tabs.

const A = "/docs/Guide.md", B = "/docs/Notes.md";
const FILES = { [A]: "# Guide\n\n## One\n\ntext\n", [B]: "# Notes\n" };
const tip = (page: Page) => page.locator(".tooltip");

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

test("a tooltip shows every time the pointer comes to its button, also after a click", async ({ page }) => {
  await launch(page, { files: FILES });
  const ribbon = page.locator(".ribbon");
  // Files is off on the start page, and still says what it is.
  for (const [name, text] of [["Files", "Files (Ctrl+Shift+B)"], ["Tags", "Tags (Ctrl+Shift+L)"], ["Files", "Files (Ctrl+Shift+B)"], ["Daily Note Calendar", "Daily Note Calendar"]]) {
    const button = ribbon.getByRole("button", { name, exact: true });
    await button.hover({ force: true });
    await expect(tip(page)).toBeVisible();
    await expect(tip(page)).toHaveText(text);
    const at = (await button.boundingBox())!, box = (await tip(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(at.x + at.width);
  }
  await page.mouse.move(600, 600);
  await expect(tip(page)).toBeHidden();

  const settings = ribbon.getByRole("button", { name: "Settings" });
  await settings.click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await expect(tip(page)).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  // The pointer never left the button.
  const at = (await settings.boundingBox())!;
  await page.mouse.move(at.x + 5, at.y + 5);
  await expect(tip(page)).toBeVisible();
});

test("the top bar and the tabs have the same tooltips, inside the window", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A, B] });
  const size = page.viewportSize()!;
  const hovers = async (selector: string, text: string) => {
    await page.locator(selector).first().hover({ force: true });
    await expect(tip(page)).toHaveText(text);
    await expect(tip(page)).toBeVisible();
    const box = (await tip(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
  };
  await hovers(".new-tab-btn", "New tab");
  await hovers(".btn.open", "Open file (Ctrl+O)");
  await hovers(".btn.theme", "Toggle theme");
  await hovers(".btn.more", "More actions");
  // Its menu opens without the tooltip over it.
  await page.locator(".btn.more").click();
  await page.locator(".btn.more").hover({ position: { x: 4, y: 4 } });
  await page.waitForTimeout(500);
  await expect(tip(page)).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator(".toolbar .actions")).toHaveCount(0);

  // Tabs at the side say where their file is.
  await page.locator(".layout-btn").click();
  await hovers(".tab:has-text('Guide.md')", A);
});

test("panels and windows have them too, also over a window", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.locator(".ribbon").getByRole("button", { name: "Files" }).click();
  await page.locator(".file-tree").getByRole("button", { name: "Guide.md" }).hover();
  await expect(tip(page)).toHaveText(A);
  await expect(tip(page)).toBeVisible();

  // A divider is as tall as the window: the tooltip is by the pointer.
  await page.locator(".layout-btn").click();
  const divider = (await page.locator(".panel-resizer").first().boundingBox())!;
  await page.mouse.move(divider.x + 1, 400);
  await expect(tip(page)).toBeVisible();
  await expect(tip(page)).toContainText("resize");
  expect(Math.abs((await tip(page).boundingBox())!.y - 400)).toBeLessThan(60);

  await page.locator(".ribbon").getByRole("button", { name: "Daily Note Calendar" }).click();
  const next = page.locator("dialog[open]").getByRole("button", { name: "Next month" });
  await next.hover();
  await expect(tip(page)).toHaveText("Next month");
  // On top of the window, not under it.
  await expect(tip(page)).toBeVisible();
  await expect(page.locator("[title]")).toHaveCount(0);
});
