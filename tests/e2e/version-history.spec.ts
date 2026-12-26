import { test, expect, type Page } from "@playwright/test";
import { launch, fake, typeAtEnd } from "./support/app";

// Earlier versions of a document: kept by each save, shown with what going
// back would change, and put back.

const A = "/vault/Plan.md";
const FILES = { [A]: "# Plan\n\nFirst line.\n", "/vault/Other.md": "# Other\n\nThe plan is here.\n" };

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

const open = (page: Page) => page.evaluate(() => (window as any).__mdhero_menu("history"));
const dialog = (page: Page) => page.getByRole("dialog", { name: "Version History" });
const versions = (page: Page) => dialog(page).locator(".version");
const saved = (page: Page, text: string) => expect.poll(async () => (await fake.files(page))[A]).toBe(text);

test("a save keeps the text before it, and it can be put back", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await open(page);
  await expect(dialog(page)).toContainText("There are no earlier versions yet");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();

  await typeAtEnd(page, "Second line.\n");
  await page.keyboard.press("Control+KeyS");
  await saved(page, "# Plan\n\nFirst line.\nSecond line.\n");
  await page.keyboard.type("Not saved.\n");

  await open(page);
  await expect(versions(page)).toHaveCount(1);
  // Going back takes out both lines, the unsaved one too.
  await expect(dialog(page).locator(".line.removed .text")).toHaveText(["Second line.", "Not saved."]);
  await dialog(page).getByRole("button", { name: "Restore this version" }).click();
  await expect(dialog(page)).toBeHidden();
  await saved(page, FILES[A]);
  await expect(page.locator("textarea.editor")).toHaveValue(FILES[A]);

  // What was there, unsaved line included, is a version now.
  await open(page);
  await expect(versions(page)).toHaveCount(3);
  await expect(dialog(page).locator(".line.added .text")).toHaveText(["Second line.", "Not saved."]);
  await page.keyboard.press("ArrowDown");
  await expect(dialog(page).locator(".line.added .text")).toHaveText(["Second line."]);
  await page.keyboard.press("ArrowDown");
  await expect(dialog(page)).toContainText("the same as the document is now");
  await expect(dialog(page).getByRole("button", { name: "Restore this version" })).toBeDisabled();
});

test("replacing in the folder keeps every document it changes", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: ["/vault/Other.md"] });
  await page.keyboard.press("Control+Shift+KeyH");
  await page.keyboard.type("plan");
  await page.locator("dialog[open] .toggle").click();
  await page.locator("dialog[open] .replace input").fill("map");
  await page.locator("dialog[open] .go").click();
  await expect(page.locator("dialog[open] .warn")).toContainText("stays in its version history");
  await page.locator("dialog[open] .go").click();
  await expect.poll(async () => (await fake.files(page))["/vault/Other.md"]).toContain("The map is here.");
  await page.keyboard.press("Escape");
  await open(page);
  await expect(dialog(page).locator(".line.added .text")).toHaveText(["The plan is here."]);
});

test("the history of a document can be deleted; a new document has none", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await typeAtEnd(page, "More.\n");
  await page.keyboard.press("Control+KeyS");
  await saved(page, FILES[A] + "More.\n");
  await open(page);
  await dialog(page).getByRole("button", { name: "Delete history" }).click();
  await expect(versions(page)).toHaveCount(1);
  await dialog(page).getByRole("button", { name: "Yes, delete all versions" }).click();
  await expect(dialog(page)).toContainText("There are no earlier versions yet");
  await saved(page, FILES[A] + "More.\n");
  await page.keyboard.press("Escape");

  await page.keyboard.press("Control+KeyT");
  await open(page);
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("Save the document first: a version is kept")).toBeVisible();
});
