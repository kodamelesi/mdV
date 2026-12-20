import { test, expect, type Page } from "@playwright/test";
import { launch, fake } from "./support/app";

// Table editing in the editor, auto-save, and the unsaved text that comes back after a crash.

const A = "/vault/Table.md";
const TABLE = "# Stock\n\n| Name | Qty |\n|---|--:|\n| Apple | 3 |\n";
const FILES = { [A]: TABLE, "/vault/Plain.md": "# Plain\n\nSome text.\n" };

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

const editor = (page: Page) => page.locator("textarea.editor");

async function edit(page: Page, caret: number) {
  await page.keyboard.press("Control+KeyE");
  await expect(editor(page)).toBeVisible();
  await editor(page).evaluate((el: HTMLTextAreaElement, at) => { el.focus(); el.setSelectionRange(at, at); }, caret);
}

async function setSetting(page: Page, values: Record<string, unknown>) {
  await page.evaluate((v) => {
    const stored = JSON.parse(localStorage.getItem("mdhero-settings") ?? "{}");
    localStorage.setItem("mdhero-settings", JSON.stringify({ ...stored, ...v }));
  }, values);
  await page.reload();
  await expect(page.locator("header.toolbar")).toBeVisible();
}

test("Tab and Enter move through a table and keep it lined up", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await edit(page, TABLE.indexOf("Name") + 2);

  await page.keyboard.press("Tab");
  await expect(editor(page)).toHaveValue("# Stock\n\n| Name  | Qty |\n| ----- | --: |\n| Apple |   3 |\n");
  // The cell is selected: typing replaces it.
  await page.keyboard.type("Count");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Fig");
  await page.keyboard.press("Tab");
  await page.keyboard.type("12");
  await page.keyboard.press("Enter");
  await expect(editor(page)).toHaveValue(
    "# Stock\n\n| Name  | Count |\n| ----- | ----: |\n| Apple |     3 |\n| Fig   |    12 |\n|       |       |\n"
  );
  // Enter on the empty row ends the table.
  await page.keyboard.press("Enter");
  await page.keyboard.type("After");
  await expect(editor(page)).toHaveValue(
    "# Stock\n\n| Name  | Count |\n| ----- | ----: |\n| Apple |     3 |\n| Fig   |    12 |\nAfter\n"
  );

  // One step back per action.
  await page.keyboard.press("Control+KeyZ");
  await page.keyboard.press("Control+KeyZ");
  await expect(editor(page)).toHaveValue(
    "# Stock\n\n| Name  | Count |\n| ----- | ----: |\n| Apple |     3 |\n| Fig   |    12 |\n|       |       |\n"
  );
});

test("the table commands of the palette work at the cursor", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: ["/vault/Plain.md"] });
  await edit(page, 3);
  const command = async (name: string) => {
    await page.keyboard.press("Control+Shift+KeyP");
    await page.keyboard.type(name);
    await page.keyboard.press("Enter");
  };

  await command("Insert Table");
  await expect(editor(page)).toHaveValue("# Plain\n\n|     |     |     |\n| --- | --- | --- |\n|     |     |     |\n\nSome text.\n");
  // The cursor is still in the first cell when the palette hands focus back.
  await page.keyboard.type("A");
  await command("Add Table Row Below");
  await expect(editor(page)).toHaveValue("# Plain\n\n| A   |     |     |\n| --- | --- | --- |\n|     |     |     |\n|     |     |     |\n\nSome text.\n");
  await page.keyboard.type("B");
  await command("Delete Table Column");
  await expect(editor(page)).toHaveValue("# Plain\n\n|     |     |\n| --- | --- |\n|     |     |\n|     |     |\n\nSome text.\n");

  // Outside a table there is nothing to do, and it says so.
  await editor(page).evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 2));
  await command("Delete Table Row");
  await expect(page.locator(".toast")).toContainText("Put the cursor in a table first.");
});

test("with Save automatically on, changes reach the file without Save", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: ["/vault/Plain.md"] });
  await setSetting(page, { autoSave: true });
  await edit(page, 0);
  await page.keyboard.type("New ");
  expect((await fake.files(page))["/vault/Plain.md"]).toBe("# Plain\n\nSome text.\n");
  await expect.poll(async () => (await fake.files(page))["/vault/Plain.md"], { timeout: 6000 }).toBe("New # Plain\n\nSome text.\n");
  // Typing goes on where it was, and the next pause saves again.
  await page.keyboard.type("text ");
  await expect(editor(page)).toHaveValue("New text # Plain\n\nSome text.\n");
  await expect.poll(async () => (await fake.files(page))["/vault/Plain.md"], { timeout: 6000 }).toBe("New text # Plain\n\nSome text.\n");
});

test("unsaved text comes back after the app ends without asking", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: ["/vault/Plain.md"] });
  await edit(page, 0);
  await page.keyboard.type("Draft ");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("mdv.drafts") ?? ""), { timeout: 4000 }).toContain("Draft # Plain");
  expect((await fake.files(page))["/vault/Plain.md"]).toBe("# Plain\n\nSome text.\n");

  // A reload is what a crash looks like from here: nothing was asked, nothing was saved.
  await page.reload();
  await expect(editor(page)).toHaveValue("Draft # Plain\n\nSome text.\n");
  await expect(page.locator(".toast")).toContainText("Unsaved changes from last time were brought back: 1.");

  // Saved, it is no draft any more.
  await page.keyboard.press("Control+KeyS");
  await expect.poll(async () => (await fake.files(page))["/vault/Plain.md"]).toBe("Draft # Plain\n\nSome text.\n");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("mdv.drafts")), { timeout: 4000 }).toBeNull();
});
