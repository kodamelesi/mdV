import {test,expect} from "@playwright/test";
import {launch} from "./support/app";

test.beforeEach(async ({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,"platform",{value:"Win32"}));
});

test("menu editor commands preserve selection and undo without losing the tab",async({page})=>{
  const file="/docs/notes.md";
  await launch(page,{files:{[file]:"# Notes"},openAtLaunch:[file]});
  await page.locator(".mode-seg").last().click();
  const editor=page.locator("textarea.editor");
  await editor.fill("# Something else");
  await page.locator(".main-menu").click();
  await page.locator(".category").nth(1).click();
  await page.locator(".commands button").first().click();
  await expect(editor).toHaveValue("# Notes");
  await page.locator(".main-menu").click();
  await page.locator(".category").nth(1).click();
  await page.locator(".commands button").filter({hasText:"Select All"}).click();
  await expect.poll(()=>editor.evaluate((e:HTMLTextAreaElement)=>e.selectionEnd-e.selectionStart)).toBe(7);
});

test("menu fits a small window, dismisses outside, and creates a new tab",async({page})=>{
  await page.setViewportSize({width:400,height:300});
  await launch(page,{});
  const trigger=page.locator(".main-menu");
  await trigger.click();
  const panel=page.locator(".main-panel");
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(el=>el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(300);
  await page.mouse.click(398,160);
  await expect(panel).toBeHidden();
  await trigger.click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.locator("textarea.editor")).toBeVisible();
});

test("changing categories by hover and opening settings",async({page})=>{
  await launch(page,{});
  await page.locator(".main-menu").click();
  await page.locator(".category").nth(4).hover();
  await expect(page.locator(".commands")).toContainText("About MDViewer");
  await page.locator(".rail button").filter({hasText:"Settings"}).click();
  await expect(page.locator(".main-panel")).toBeHidden();
  await expect(page.locator(".settings-section").first()).toBeVisible();
});
