import {test,expect} from "@playwright/test";
import {launch} from "./support/app";

test("Turkish workspace creates an editable template and keeps it open when navigating home", async ({page})=>{
  await page.setViewportSize({width:1000,height:705});
  await page.addInitScript(()=>localStorage.setItem("mdhero_locale","tr"));
  await launch(page,{firstRun:true});
  await expect(page.locator(".panorama")).toBeVisible();
  await page.locator(".template").first().click();
  await expect(page.locator("textarea.editor")).toHaveValue(/# Toplantı notları/);
  await expect(page.locator(".save-btn")).toBeEnabled();
  await page.locator(".home-tab").click();
  await expect(page.locator(".panorama")).toBeVisible();
  await page.locator(".tab[data-index]").first().click();
  await expect(page.locator("textarea.editor")).toHaveValue(/# Toplantı notları/);
});

test("Recent files are filtered without changing the stored list",async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem("mdhero-recent-files",JSON.stringify(
    ["Roadmap.md","Guide.md"].map(name=>({name,path:"/notes/"+name,openedAt:Date.now()})))));
  await launch(page,{});
  const filter=page.getByRole("searchbox");
  await filter.fill("road");
  await expect(page.getByText("Roadmap.md",{exact:true})).toBeVisible();
  await expect(page.getByText("Guide.md",{exact:true})).toHaveCount(0);
  await filter.clear();
  await expect(page.getByText("Guide.md",{exact:true})).toBeVisible();
});

test("compact toolbar keeps file actions and mode controls reachable", async ({page})=>{
  await page.setViewportSize({width:400,height:600});
  await launch(page,{files:{"/docs/notes.md":"# Notes"},openAtLaunch:["/docs/notes.md"]});
  await page.locator(".more").click();
  await expect(page.locator(".actions")).toBeVisible();
  await page.locator(".more").click();
  await expect(page.locator(".actions")).toBeHidden();
  await page.getByRole("button",{name:"Edit",exact:true}).click();
  await expect(page.locator("textarea.editor")).toBeVisible();
  await expect(page.getByRole("button", { name: "Toggle theme" })).toBeInViewport();
});
