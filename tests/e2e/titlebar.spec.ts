import {test,expect} from "@playwright/test";
import {launch,fake} from "./support/app";

test("Windows title bar keeps all controls inside the window and invokes the main menu",async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,"platform",{value:"Win32"}));
  await launch(page,{files:{"/docs/long-title-example-123456789.md":"# A long heading for a narrow window"},openAtLaunch:["/docs/long-title-example-123456789.md"]});
  for (const width of [400,520,660,690,850,900,1050,1100,1440]){
    await page.setViewportSize({width,height:600});
    await expect(page.locator(".caption button")).toHaveCount(3);
    const hidden=await page.locator(".toolbar button").evaluateAll(buttons=>buttons.filter(b=>{
      const r=b.getBoundingClientRect();
      if(!r.width) return false;
      return !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }).map(b=>b.getAttribute("title")));
    expect(hidden,"controls at "+width).toEqual([]);
  }
  await page.locator(".main-menu").click();
  await expect(page.locator(".main-panel")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".commands")).toContainText("Undo");
  await page.keyboard.press("Escape");
  await expect(page.locator(".main-panel")).toBeHidden();
  await expect(page.locator("article h1")).toBeVisible();
  await page.getByRole("button",{name:"Minimize",exact:true}).click();
  await page.getByRole("button",{name:"Maximize",exact:true}).click();
  await page.locator(".caption .close").click();
  for(const command of ["minimize","toggle_maximize","close"])expect(await fake.callsTo(page,"plugin:window|"+command)).toHaveLength(1);
});

test("folder tree shows Markdown ancestors and hides unrelated folders",async({page})=>{
  await launch(page,{files:{"/docs/a.md":"# A","/docs/files/list.txt":"text","/docs/notes/nested/b.MD":"# B","/docs/hidden/.cache/c.md":"# C"},openAtLaunch:["/docs/a.md"]});
  await page.locator(".tree-toggle").click();
  await expect(page.locator(".file-tree .entry")).toHaveText(["notes","a.md"]);
});
