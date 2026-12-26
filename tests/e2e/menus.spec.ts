import { test, expect } from "@playwright/test";
import { launch, typeAtEnd, activeTab, fake } from "./support/app";

test.beforeEach(async ({page}) => {
  await page.setViewportSize({width:980,height:620});
  await page.addInitScript(() => localStorage.setItem("mdhero_locale","tr"));
  const file="/Belgeler/Başlangıç.md";
  await page.addInitScript(path => localStorage.setItem("mdhero-recent-files", JSON.stringify([{name:"Başlangıç.md", path, openedAt:Date.now()}])),file);
  await launch(page,{firstRun:true,openAtLaunch:[file],files:{[file]:"# Çalışma alanı\n\nNotlarınızı Markdown ile düzenleyin.\n\n## İlk adımlar\n\n- Dosya açın\n- Başlıklar arasında gezinin"}});
});

test("reader and tab context commands",async ({page}) => {
  const heading = page.locator("article h1").first();
  await heading.evaluate(el => getSelection()?.selectAllChildren(el));
  await heading.click({button:"right",position:{x:40,y:18}});
  const panel = page.locator(".context-panel:visible");
  await expect(panel.getByText("Kopyala")).toBeEnabled();
  if (process.env.MD_PREVIEW) await page.screenshot({path:".tools/context7.png"});
  await panel.getByText(/ChatGPT/).click();
  await expect(panel.getByText("ChatGPT",{exact:true})).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await activeTab(page).click({button:"right"});
  await expect(panel.getByText("Sekmeyi kapat")).toBeVisible();
  if (process.env.MD_PREVIEW) await page.screenshot({path:".tools/tab7.png"});
});

test("editor menu and safe dismissal",async ({page}) => {
  await page.emulateMedia({colorScheme:"dark"});
  await typeAtEnd(page," xyz");
  const editor = page.locator("textarea.editor");
  await editor.click({button:"right"});
  await page.locator(".context-panel:visible").getByText("Tümünü seç").click();
  expect(await editor.evaluate((el: HTMLTextAreaElement) => el.selectionEnd-el.selectionStart)).toBeGreaterThan(5);
  const close = () => page.evaluate(() => (window as any).__mdhero_close_tab());
  await close();
  const dialog = page.locator("dialog[open]");
  await expect(dialog.getByText("İptal")).toBeFocused();
  if (process.env.MD_PREVIEW) await page.screenshot({path:".tools/dialog7.png"});
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(editor).toHaveValue(/xyz$/);
  await close();
  await dialog.locator(".modal-x").click();
  await expect(editor).toHaveValue(/xyz$/);
  await close();
  await dialog.getByText("Kaydetmeden kapat").click();
  await expect(activeTab(page)).toHaveCount(0);
});

test("about includes both credits",async ({page}) => {
  await page.locator(".main-menu").click();
  await page.locator(".category").last().click();
  await page.locator(".commands").getByText("MDViewer hakkında").click();
  await expect(page.locator("dialog[open]")).toContainText("Ali YEŞİLOĞLU");
  await expect(page.locator("dialog[open]")).toContainText("Vaibhav Kakde");
  if (process.env.MD_PREVIEW) await page.screenshot({path:".tools/about7.png"});
});

test("save through the message dialog retains edits", async ({page}) => {
  await typeAtEnd(page, " saved");
  await page.evaluate(() => (window as any).__mdhero_close_tab());
  await page.locator("dialog[open] .primary").click();
  await expect(activeTab(page)).toHaveCount(0);
  expect((await fake.files(page))["/Belgeler/Başlangıç.md"]).toMatch(/ saved$/);
});

test("recent file commands use the original file path", async ({page}) => {
  await page.locator(".home-tab").click();
  await page.locator(".item[data-file-path]").first().click({button:"right"});
  const menu = page.locator(".context-panel:visible");
  await expect(menu.getByText("Yolu kopyala")).toBeEnabled();
  await menu.getByText("Aç…",{exact:true}).click();
  await expect(activeTab(page)).toHaveText("Başlangıç.md");
});
