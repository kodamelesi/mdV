import { test, expect } from "@playwright/test";
import { launch, fake } from "./support/app";

// Open Folder in the File menu: picks a folder and shows it in Files.

const A = "/vault/Home.md";
const FILES = {
  [A]: "# Home\n",
  "/vault/Second.md": "# Second\n",
  "/elsewhere/Far.md": "# Far\n",
  "/elsewhere/deep/Further.md": "# Further\n",
};

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

const tree = (page: import("@playwright/test").Page) => page.locator("aside.file-tree");

async function runFromPalette(page: import("@playwright/test").Page, words: string) {
  await page.keyboard.press("Control+Shift+KeyP");
  await page.keyboard.type(words);
  await page.keyboard.press("Enter");
}

test("Open Folder opens Files at the picked folder", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await expect(tree(page)).toHaveCount(0);

  await fake.queueOpen(page, "/elsewhere");
  await runFromPalette(page, "open folder");

  await expect(tree(page)).toBeVisible();
  await expect(tree(page)).toContainText("Far.md");
  await expect(tree(page)).not.toContainText("Second.md");
});

test("Open Folder changes the folder of an open Files panel, and a cancelled dialog changes nothing", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.keyboard.press("Control+Shift+KeyB");
  await expect(tree(page)).toContainText("Second.md");

  await runFromPalette(page, "open folder");
  await expect(tree(page)).toContainText("Second.md");

  await fake.queueOpen(page, "/elsewhere");
  await runFromPalette(page, "open folder");
  await expect(tree(page)).toContainText("Far.md");
  await expect(tree(page)).not.toContainText("Second.md");
});

test("Open Folder is in the File menu", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.locator(".main-menu").click();
  await fake.queueOpen(page, "/elsewhere");
  await page.getByRole("button", { name: "Open folder" }).click();
  await expect(tree(page)).toContainText("Far.md");
});

test("Open Folder works with no document open, and a file of the folder opens from it", async ({ page }) => {
  await launch(page, { files: FILES });
  await expect(tree(page)).toHaveCount(0);

  await page.locator(".main-menu").click();
  await fake.queueOpen(page, "/elsewhere");
  await page.locator(".main-panel").getByRole("button", { name: "Open folder" }).click();

  await expect(tree(page)).toBeVisible();
  await expect(tree(page)).toContainText("Far.md");
  await expect(tree(page)).toContainText("deep");

  await tree(page).getByText("Far.md").click();
  await expect(page.locator("h1", { hasText: "Far" })).toBeVisible();
  await expect(tree(page)).toContainText("Far.md");
});

test("the start page has an Open folder button", async ({ page }) => {
  await launch(page, { files: FILES });
  await fake.queueOpen(page, "/elsewhere");
  await page.locator(".start").getByRole("button", { name: "Open folder" }).click();
  await expect(tree(page)).toContainText("Far.md");
});

test("Files sits right under the toolbar while no tab row is drawn", async ({ page }) => {
  await launch(page, { files: FILES });
  await fake.queueOpen(page, "/elsewhere");
  await page.locator(".start").getByRole("button", { name: "Open folder" }).click();
  await expect(tree(page)).toContainText("Far.md");
  const top = async () => Math.round((await tree(page).boundingBox())!.y);
  expect(await top()).toBe(44);

  // Opening a document brings the tab row, and Files moves down under it.
  await tree(page).getByText("Far.md").click();
  await expect(page.locator("h1", { hasText: "Far" })).toBeVisible();
  await expect.poll(top).toBe(88);
});
