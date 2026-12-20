import { test, expect } from "@playwright/test";
import { launch, fake } from "./support/app";

const A = "/docs/Guide.md";
const B = "/docs/notes/Ideas.md";
const long = "This is a paragraph.\n\n".repeat(45);
const doc = "---\ntitle: Guide\n---\n# Overview\n\n```md\n# Example\n```\n\n"+long+"## Target\n\n"+long+"## Target\n\n"+long;
const seed = {files:{[A]:doc,[B]:"# Ideas"},openAtLaunch:[A]};

test.afterEach(async ({page})=>expect(await fake.unknown(page)).toEqual([]));

test("file tree expands on demand, preserves unsaved tabs and collapses",async ({page})=>{
  await launch(page,seed);
  await page.locator(".tree-toggle").click();
  const tree=page.locator(".file-tree");
  await expect(tree.locator(".selected")).toHaveText("Guide.md");
  await tree.getByText("notes",{exact:true}).click();
  await tree.getByText("Ideas.md").click();
  await expect(page.locator("article h1")).toHaveText("Ideas");
  await page.locator(".mode-seg").last().click();
  await page.locator("textarea.editor").fill("# Changed");
  await tree.getByText("Guide.md").click();
  await tree.getByText("Ideas.md").click();
  await expect(page.locator("textarea.editor")).toHaveValue("# Changed");
  await page.locator(".tree-toggle").click();
  await expect(tree).toHaveCount(0);
});

test("reader, source editor and split preview jump to the correct duplicate heading",async ({page})=>{
  await launch(page,seed);
  await page.locator(".outline-toggle").click();
  const items=page.locator(".toc-item");
  await expect(items).toHaveText(["Overview","Target","Target"]);
  await items.nth(1).click();
  await expect(page.locator("article h2").first()).toBeInViewport();
  await items.last().click();
  await expect(page.locator("article h2").last()).toBeInViewport();
  await page.locator(".mode-seg").last().click();
  const editor=page.locator("textarea.editor");
  await expect(editor).toBeVisible();
  await editor.fill(doc+"\n\nFinal\n=====\n");
  await expect(items.last()).toHaveText("Final");
  await items.nth(2).click();
  await expect.poll(()=>editor.evaluate((t:HTMLTextAreaElement)=>t.selectionStart)).toEqual(doc.lastIndexOf("## Target"));
  await page.locator(".mode-seg").nth(1).click();
  await items.nth(1).click();
  await expect.poll(()=>editor.evaluate((t:HTMLTextAreaElement)=>t.selectionStart)).toEqual(doc.indexOf("## Target"));
  await expect(page.locator(".split-preview h2").first()).toBeInViewport();
});

test("a compact file tree closes after opening a file",async ({page})=>{
  await page.setViewportSize({width:420,height:640});
  await launch(page,seed);
  await page.locator(".tree-toggle").click();
  await page.locator(".file-tree").getByText("notes",{exact:true}).click();
  await page.locator(".file-tree").getByText("Ideas.md").click();
  await expect(page.locator(".file-tree")).toHaveCount(0);
  await expect(page.locator("article h1")).toHaveText("Ideas");
});
