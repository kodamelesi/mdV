import { test, expect } from "@playwright/test";
import { launch, fake, activeTab } from "./support/app";

// The Shortcuts window: every shortcut listed, changed, taken and put back.

const DOC = "/docs/a.md";
const FILES = { [DOC]: "# A\n\nText.\n" };

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

const row = (page: import("@playwright/test").Page, name: string) =>
  page.getByRole("dialog", { name: "Keyboard shortcuts" }).locator(".row").filter({ hasText: name }).first();

test("F1 lists the shortcuts, and a new one works at once while the old one stops", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  await page.keyboard.press("F1");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeVisible();
  await expect(row(page, "Document graph").locator("kbd")).toHaveText(["Ctrl", "Shift", "G"]);
  await expect(dialog).toContainText("Fixed shortcuts");

  await row(page, "Document graph").locator("button.keys").click();
  await expect(row(page, "Document graph")).toContainText("Press the keys");
  await page.keyboard.press("Alt+KeyG");
  await expect(row(page, "Document graph").locator("kbd")).toHaveText(["Alt", "G"]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.keyboard.press("ControlOrMeta+Shift+KeyG");
  await expect(page.getByRole("dialog", { name: "Document graph" })).toBeHidden();
  await page.keyboard.press("Alt+KeyG");
  await expect(page.getByRole("dialog", { name: "Document graph" })).toBeVisible();
  await page.keyboard.press("Escape");

  // The main menu shows the new keys, and they outlive a restart.
  await page.reload();
  await expect(activeTab(page)).toHaveText("a.md");
  await page.keyboard.press("Alt+KeyG");
  await expect(page.getByRole("dialog", { name: "Document graph" })).toBeVisible();
});

test("keys another command has are taken from it, and a reset gives them back", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  await page.keyboard.press("F1");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await row(page, "Zen").locator("button.keys").click();
  await page.keyboard.press("ControlOrMeta+KeyO");
  await expect(dialog.locator(".notice")).toContainText("taken from");
  await expect(row(page, "Zen").locator("kbd")).toHaveText(["Ctrl", "O"]);
  await expect(row(page, "Open file")).toContainText("None");

  await row(page, "Open file").locator("button.undo").click();
  await expect(row(page, "Open file").locator("kbd")).toHaveText(["Ctrl", "O"]);
  await expect(row(page, "Zen")).toContainText("None");

  await dialog.getByRole("button", { name: "Reset all" }).click();
  await expect(row(page, "Zen").locator("kbd")).toHaveText(["Ctrl", "Shift", "F"]);
  await expect(dialog.getByRole("button", { name: "Reset all" })).toBeDisabled();
});

test("keys that typing or editing needs are refused, and Backspace removes a shortcut", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  await page.keyboard.press("F1");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await row(page, "Print").locator("button.keys").click();
  await page.keyboard.press("KeyG");
  await expect(dialog.locator(".notice")).toContainText("needs Ctrl or Alt");
  await page.keyboard.press("ControlOrMeta+KeyC");
  await expect(dialog.locator(".notice")).toContainText("can’t be used");
  await expect(row(page, "Print")).toContainText("Press the keys");
  await page.keyboard.press("Backspace");
  await expect(row(page, "Print")).toContainText("None");

  await dialog.getByRole("searchbox").fill("zen");
  await expect(dialog.locator(".row")).toHaveCount(2); // Zen mode, and Esc in the fixed list
});

test("the shortcuts the menu used to own still work: open, find, theme", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [DOC] });
  await page.keyboard.press("ControlOrMeta+KeyO");
  await expect(page.locator(".dialog-backdrop")).toBeVisible();
  await page.locator(".dialog-backdrop .dialog-close").click();
  await expect(page.locator(".dialog-backdrop")).toHaveCount(0);

  const theme = () => page.evaluate(() => localStorage.getItem("mdhero-theme") ?? document.documentElement.className);
  const before = await theme();
  await page.keyboard.press("ControlOrMeta+Shift+KeyT");
  await expect.poll(theme).not.toBe(before);

  await page.keyboard.press("ControlOrMeta+KeyF");
  await expect(page.locator("input[type=text], input[type=search]").first()).toBeFocused();
});
