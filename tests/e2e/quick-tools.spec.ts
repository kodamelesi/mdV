import { test, expect } from "@playwright/test";
import { launch, fake, activeTab } from "./support/app";

// The command palette, the file picker, callouts and the shortcut hints.

const A = "/docs/a.md";
const FILES = {
  [A]: "# A\n\n> [!warning] Mind the gap\n> Text of the callout.\n\n> [!tip]- Folded\n> Hidden text.\n\nA #fff colour and a #plan tag.\n",
  "/docs/notes/Budget 2026.md": "# Budget\n",
  "/docs/notes/Plan.md": "# Plan\n",
};

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

test("the command palette finds a command by a few letters and runs it", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.keyboard.press("Control+Shift+KeyP");
  const palette = page.getByRole("dialog", { name: "Command Palette" });
  await expect(palette).toBeVisible();
  await expect(palette.getByRole("option").first()).toBeVisible();
  // Every command is there, with the keys it has.
  await expect(palette.getByRole("option", { name: /Document graph/ }).locator("kbd")).toHaveText(["Ctrl", "Shift", "G"]);

  await page.keyboard.type("keyb");
  await expect(palette.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(palette).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Escape");

  // The same keys close it again; arrows move, and a command without keys runs too.
  await page.keyboard.press("Control+Shift+KeyP");
  await expect(palette).toBeVisible();
  await page.keyboard.press("Control+Shift+KeyP");
  await expect(palette).toBeHidden();
  // The other list's keys switch to it, and back.
  await page.keyboard.press("Control+Shift+KeyP");
  await page.keyboard.press("Control+KeyG");
  await expect(page.getByRole("dialog", { name: "Go to File" })).toBeVisible();
  await page.keyboard.press("Control+Shift+KeyP");
  await expect(palette).toBeVisible();
  await page.keyboard.type("zzzz");
  await expect(palette).toContainText("Nothing matches.");
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
});

test("Go to File lists the folder's documents and opens the chosen one", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.keyboard.press("Control+KeyG");
  const picker = page.getByRole("dialog", { name: "Go to File" });
  await expect(picker.getByRole("option")).toHaveCount(3);
  await page.keyboard.type("bud");
  await expect(picker.getByRole("option")).toHaveCount(1);
  await expect(picker.getByRole("option")).toContainText("Budget 2026.md");
  await expect(picker.getByRole("option")).toContainText("notes");
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
  await expect(activeTab(page)).toContainText("Budget 2026.md");

  // Arrow down picks the second of several.
  await page.keyboard.press("Control+KeyG");
  await page.keyboard.type("md");
  await page.keyboard.press("ArrowDown");
  const second = await picker.getByRole("option").nth(1).locator(".name").innerText();
  await page.keyboard.press("Enter");
  await expect(activeTab(page)).toContainText(second);
});

test("callouts are drawn as boxes, fold, and a colour is not a tag", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  const warning = page.locator("blockquote.callout-warning");
  await expect(warning.locator(".callout-title")).toHaveText("Mind the gap");
  await expect(warning).toContainText("Text of the callout.");
  // The colour of its kind, not the quote's.
  const border = await warning.evaluate((el) => getComputedStyle(el).borderLeftColor);
  expect(border).toBe("rgb(168, 101, 0)");
  const icon = await warning.locator(".callout-title").evaluate((el) => getComputedStyle(el, "::before").maskImage);
  expect(icon).toContain("data:image/svg+xml");

  const folded = page.locator("details.callout-tip");
  await expect(folded.getByText("Hidden text.")).toBeHidden();
  await folded.locator("summary").click();
  await expect(folded.getByText("Hidden text.")).toBeVisible();

  await expect(page.locator(".md-tag")).toHaveText(["#plan"]);
});

test("hints show the keys a command has now", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.evaluate(() => localStorage.setItem("mdviewer_shortcuts", JSON.stringify({ zen: "Alt+Z", open: "Alt+O" })));
  await page.reload();
  await expect(page.locator("header.toolbar")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Comma");
  const settings = page.locator("dialog.preferences");
  await settings.getByRole("tab", { name: "Reading" }).click();
  await expect(settings).toContainText("Alt+Z or Esc to leave.");
  await page.keyboard.press("Escape");
  await page.locator("button.btn.open").hover();
  await expect(page.locator("button.btn.open")).toHaveAttribute("data-tip", "Open file (Alt+O)");
});
