import { test, expect, type Page } from "@playwright/test";
import { launch, fake } from "./support/app";

// The list the editor shows while a [[link]] or a #tag is typed.

const FILES = {
  "/vault/Home.md": "# Home\n\n",
  "/vault/Road Map.md": "# Road Map\n\n#design\n",
  "/vault/Projects/Setup.md": "# Setup\n\n#design #release\n",
  "/vault/Stock.md": "# Stock\n",
};

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

const editor = (page: Page) => page.locator("textarea.editor");
const list = (page: Page) => page.locator(".suggest");

async function start(page: Page) {
  await launch(page, { files: FILES, openAtLaunch: ["/vault/Home.md"] });
  await page.keyboard.press("Control+KeyE");
  await expect(editor(page)).toBeVisible();
  await editor(page).evaluate((el: HTMLTextAreaElement) => { el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
}

test("[[ lists the documents, and the chosen one becomes the link", async ({ page }) => {
  await start(page);
  await page.keyboard.type("See [[");
  await expect(list(page).getByRole("option")).toHaveText([/Setup\s*Projects/, /Road Map/, /Stock/]);
  await page.keyboard.press("ArrowDown");
  await expect(list(page).locator(".selected")).toContainText("Road Map");
  await page.keyboard.type("set");
  await expect(list(page).getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(list(page)).toHaveCount(0);
  await expect(editor(page)).toHaveValue("# Home\n\nSee [[Setup]]");
  await page.keyboard.type(" and [[sto");
  await list(page).getByRole("option").first().click();
  await expect(editor(page)).toBeFocused();
  await expect(editor(page)).toHaveValue("# Home\n\nSee [[Setup]] and [[Stock]]");
  // Choosing is one step back.
  await page.keyboard.press("Control+KeyZ");
  await expect(editor(page)).toHaveValue("# Home\n\nSee [[Setup]] and [[sto");
});

test("# lists the tags; Escape closes the list and leaves the text", async ({ page }) => {
  await start(page);
  await page.keyboard.type("#");
  await expect(list(page)).toHaveCount(0);
  await page.keyboard.type("de");
  await expect(list(page).getByRole("option")).toHaveText([/design\s*2/]);
  await page.keyboard.press("Tab");
  await expect(editor(page)).toHaveValue("# Home\n\n#design");
  await page.keyboard.type(" #rel");
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.type("e");
  await expect(list(page)).toHaveCount(0);
  await expect(editor(page)).toBeVisible();
  // With the list closed, Enter is a new line again.
  await page.keyboard.press("Enter");
  await expect(editor(page)).toHaveValue("# Home\n\n#design #rele\n");
});

test("the list stands at the cursor and goes when the cursor leaves", async ({ page }) => {
  await start(page);
  await page.keyboard.type("[[");
  const box = (await list(page).boundingBox())!;
  const area = (await editor(page).boundingBox())!;
  const line = await editor(page).evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
  // Under the third line of the text.
  expect(Math.abs(box.y - (area.y + 32 + 3 * line))).toBeLessThan(8);
  await page.keyboard.press("ArrowLeft");
  await expect(list(page)).toHaveCount(0);
  // At the foot of a long document the list opens upwards, inside the window.
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  for (let i = 0; i < 45; i++) await page.keyboard.press("Enter");
  await page.keyboard.type("[[");
  const low = (await list(page).boundingBox())!;
  expect(low.y + low.height).toBeLessThan(page.viewportSize()!.height);
});
