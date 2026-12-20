import { test, expect } from "@playwright/test";
import { launch, fake, activeTab } from "./support/app";

// Renaming with links, replacing in the folder, daily notes, templates and the tag list.

const A = "/vault/Home.md";
const FILES = {
  [A]: "# Home\n\nSee [[Old Plan]] and [the plan](notes/Old%20Plan.md). #work\n",
  "/vault/notes/Old Plan.md": "# Old plan\n\nThe colour of the plan. #work/q1 #idea\n",
  "/vault/notes/Other.md": "# Other\n\nNo colour here, but a Colour there. #idea\n",
  "/vault/Templates/Meeting.md": "# {{title}}\n\nDate: {{date}}\n\n## Notes\n",
  "/vault/Templates/Daily.md": "# Day {{date}}\n\n- [ ] first thing\n",
};

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

test("renaming a document changes the links to it", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  // With Files open the folder is /vault: the links to rewrite are looked for there.
  await page.keyboard.press("Control+Shift+KeyB");
  await page.keyboard.press("Control+KeyG");
  await page.keyboard.type("old");
  await page.keyboard.press("Enter");
  await expect(activeTab(page)).toContainText("Old Plan.md");
  await page.keyboard.press("F2");
  const dialog = page.getByRole("dialog", { name: "Rename" });
  await expect(dialog.getByRole("textbox")).toHaveValue("Old Plan");
  await expect(dialog).toContainText(".md");

  // A name that is taken is refused, and the dialog stays.
  await dialog.getByRole("textbox").fill("Other");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText("A document with that name is already there.");

  await dialog.getByRole("textbox").fill("New Plan");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(activeTab(page)).toContainText("New Plan.md");
  await expect(page.locator(".toast")).toContainText("Links updated: 2, in 1 documents.");

  const files = await fake.files(page);
  expect(files["/vault/notes/Old Plan.md"]).toBeUndefined();
  expect(files["/vault/notes/New Plan.md"]).toContain("# Old plan");
  expect(files[A]).toBe("# Home\n\nSee [[New Plan]] and [the plan](notes/New%20Plan.md). #work\n");
});

test("Replace all changes every document of the folder, after asking", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.keyboard.press("Control+Shift+KeyH");
  const dialog = page.getByRole("dialog", { name: "Search in folder" });
  await dialog.getByRole("searchbox").fill("colour");
  await expect(dialog.locator(".hit")).toHaveCount(2);
  await dialog.getByRole("button", { name: "Replace", exact: true }).click();
  await dialog.getByPlaceholder("Replace with…").fill("color");
  await dialog.getByRole("button", { name: "Replace all" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Every “colour” in the folder becomes “color”");
  expect((await fake.files(page))["/vault/notes/Other.md"]).toContain("colour");

  await dialog.getByRole("button", { name: "Yes, replace" }).click();
  await expect(dialog).toContainText("Replaced: 3, in 2 documents.");
  await expect(dialog.locator(".hit")).toHaveCount(0);
  const files = await fake.files(page);
  expect(files["/vault/notes/Other.md"]).toBe("# Other\n\nNo color here, but a color there. #idea\n");
  expect(files["/vault/notes/Old Plan.md"]).toContain("The color of the plan.");
});

test("Daily Note makes today's note from the Daily template, once", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem("mdhero-settings") ?? "{}");
    localStorage.setItem("mdhero-settings", JSON.stringify({ ...stored, dailyFolder: "Journal" }));
  });
  await page.reload();
  await expect(page.locator("header.toolbar")).toBeVisible();
  await page.keyboard.press("Control+Shift+KeyD");
  await expect(activeTab(page)).toContainText(`${today()}.md`);
  const path = `/vault/Journal/${today()}.md`;
  expect((await fake.files(page))[path]).toBe(`# Day ${today()}\n\n- [ ] first thing\n`);
  await expect(page.locator("article.md-content h1")).toHaveText(`Day ${today()}`);

  // A second time opens the same note and leaves what is in it.
  await page.keyboard.press("Control+Shift+KeyD");
  await expect(activeTab(page)).toContainText(`${today()}.md`);
  expect((await fake.files(page))[path]).toBe(`# Day ${today()}\n\n- [ ] first thing\n`);
});

test("New from Template starts an unsaved document with the fields filled in", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.keyboard.press("Control+Shift+KeyN");
  const picker = page.getByRole("dialog", { name: "New from Template" });
  await expect(picker.getByRole("option")).toHaveCount(2);
  await page.keyboard.type("meet");
  await expect(picker.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
  await expect(page.locator("textarea.editor")).toHaveValue(`# Meeting\n\nDate: ${today()}\n\n## Notes\n`);
});

test("Tags lists the folder's tags, then the documents of the chosen one", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [A] });
  await page.keyboard.press("Control+Shift+KeyL");
  const picker = page.getByRole("dialog", { name: "Tags" });
  await expect(picker.getByRole("option")).toHaveText([/idea\s*2/, /work\s*1/, /work\/q1\s*1/]);
  await page.keyboard.type("wor");
  await page.keyboard.press("Enter");
  // #work also finds the document tagged #work/q1.
  await expect(picker.locator(".chip")).toHaveText("work");
  await expect(picker.getByRole("option")).toHaveCount(2);
  await page.keyboard.press("Backspace");
  await expect(picker.getByRole("option")).toHaveCount(3);
  await page.keyboard.type("idea");
  await page.keyboard.press("Enter");
  await page.keyboard.type("other");
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
  await expect(activeTab(page)).toContainText("Other.md");
});
