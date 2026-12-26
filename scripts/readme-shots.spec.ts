import { test, expect, type Page } from "@playwright/test";
import { launch } from "../tests/e2e/support/app";

// Not a test: it draws the pictures of the READMEs and the web page, in
// English and Turkish, into .github/assets. See readme-shots.config.ts.

const FENCE = "```";

const T = {
  en: {
    docs: "/Documents", start: "Getting started.md", sub: "Notes",
    others: ["Notes/Ideas.md", "Notes/Meeting.md", "Archive/Sample.md", "Projects/Plan.md", "Reading list.md", "Roadmap.md"],
    startDoc: `# First steps with MDViewer

Drag a Markdown file onto the window or open one with **Ctrl + O**. Press **Ctrl + E** to edit this document.

## Shortcuts

| Action | Windows |
| --- | --- |
| Switch between reading and editing | Ctrl + E |
| Save | Ctrl + S |
| Save as | Ctrl + Shift + S |
| Find in document | Ctrl + F |
| Show Markdown source | Ctrl + U |
| Zen mode | Ctrl + Shift + F |

## To do

- [x] Open a Markdown file
- [ ] Change a line in Split view
- [ ] Save the document under another name

## Code and math

${FENCE}pascal
begin
  ShowMessage('Hello, world!');
end.
${FENCE}

The area of a circle is $A = \\pi r^2$.

## Flowchart

${FENCE}mermaid
flowchart LR
    A[Open file] --> B[Edit]
    B --> C[Preview]
    C --> D[Save]
${FENCE}
`,
    notes: "/Notes", box: "Callouts.md", table: "Stock.md", home: "Home.md", plan: "Road Map.md",
    callouts: "# Release checklist\n\nBefore a version goes out, read these once. #release\n\n> [!note]\n> The version number lives in three files. Change all of them.\n\n> [!tip] Build twice\n> A quick build first, the signed one after the tests pass.\n\n> [!warning]\n> The updater trusts one key. Never commit it.\n\n> [!success] Done\n> Windows, macOS and Linux files are attached to the release.\n",
    tableDoc: "# Stock\n\nWhat is on the shelf this week. #shop\n\n| Item       | Shelf | Count | Note          |\n| :--------- | :---: | ----: | ------------- |\n| Apples     |  A1   |    24 | from the farm |\n| Figs       |  A2   |    12 |               |\n| Watermelon |  B1   |     3 | order more    |\n\nNext delivery on Friday.\n",
    homeDoc: "# Home\n\n- [[Road Map]]\n- [[Stock]]\n- [[Callouts]]\n\nThe colour of the cover is still open. #design\n",
    planDoc: "# Road Map\n\nPick a colour, then print. The colour decides the paper. #design #release\n",
    cmd: "table", find: "colour", put: "color", cell: "Figs", split: "Split",
    vault: {
      "/Vault/Home.md": "# Home\n\n[[Roadmap]] [[Meeting notes]] [[Setup]] [[Journal]] [[Ideas]]\n",
      "/Vault/Roadmap.md": "# Roadmap\n\n[[Setup]] [[Release 0.9]] [[Ideas]]\n",
      "/Vault/Journal.md": "# Journal\n\n[[Meeting notes]]\n",
      "/Vault/Ideas.md": "# Ideas\n\n[[Document graph]] [[Wikilinks]]\n",
      "/Vault/Reading list.md": "# Reading list\n",
      "/Vault/Projects/Setup.md": "# Setup\n\n[[Build]] [[Signing]]\n",
      "/Vault/Projects/Build.md": "# Build\n\n[[Signing]]\n",
      "/Vault/Projects/Signing.md": "# Signing\n\n[[Release 0.9]]\n",
      "/Vault/Projects/Release 0.9.md": "# Release 0.9\n\n[[Document graph]] [[Wikilinks]]\n",
      "/Vault/Projects/Document graph.md": "# Document graph\n\n[[Wikilinks]]\n",
      "/Vault/Projects/Wikilinks.md": "# Wikilinks\n",
      "/Vault/Meetings/Meeting notes.md": "# Meeting notes\n\n[[Roadmap]] [[Decisions]]\n",
      "/Vault/Meetings/Decisions.md": "# Decisions\n\n[[Release 0.9]]\n",
    } as Record<string, string>,
  },
  tr: {
    docs: "/Belgeler", start: "Başlangıç.md", sub: "Notlar",
    others: ["Notlar/Fikirler.md", "Notlar/Toplantı.md", "Arşiv/Örnek.md", "Projeler/Plan.md", "Okuma listesi.md", "Yol haritası.md"],
    startDoc: `# MDViewer ile ilk adımlar

Bir Markdown dosyasını pencereye sürükleyin veya **Ctrl + O** ile açın. Bu belgeyi düzenlemek için **Ctrl + E** tuşlarına basın.

## Kısayollar

| İşlem | Windows |
| --- | --- |
| Okuma ve düzenleme arasında geçiş | Ctrl + E |
| Kaydet | Ctrl + S |
| Farklı kaydet | Ctrl + Shift + S |
| Belgede bul | Ctrl + F |
| Markdown kaynağını göster | Ctrl + U |
| Odaklanma modu | Ctrl + Shift + F |

## Yapılacaklar

- [x] Markdown dosyasını aç
- [ ] Bölünmüş görünümde bir satırı değiştir
- [ ] Belgeyi farklı bir adla kaydet

## Kod ve matematik

${FENCE}pascal
begin
  ShowMessage('Merhaba, dünya!');
end.
${FENCE}

Bir çemberin alanı $A = \\pi r^2$ formülüyle hesaplanır.

## Akış şeması

${FENCE}mermaid
flowchart LR
    A[Dosya aç] --> B[Düzenle]
    B --> C[Önizle]
    C --> D[Kaydet]
${FENCE}
`,
    notes: "/Notlar", box: "Uyarılar.md", table: "Stok.md", home: "Ana.md", plan: "Yol Haritası.md",
    callouts: "# Yayın kontrol listesi\n\nBir sürüm çıkmadan önce bunları bir kez okuyun. #yayın\n\n> [!note]\n> Sürüm numarası üç dosyada durur. Hepsini değiştirin.\n\n> [!tip] İki kez derleyin\n> Önce hızlı derleme, testler geçince imzalı olan.\n\n> [!warning]\n> Güncelleyici tek bir anahtara güvenir. Onu asla depoya koymayın.\n\n> [!success] Tamam\n> Windows, macOS ve Linux dosyaları sürüme eklendi.\n",
    tableDoc: "# Stok\n\nBu hafta rafta olanlar. #dükkan\n\n| Ürün   | Raf | Adet | Not            |\n| :----- | :-: | ---: | -------------- |\n| Elma   | A1  |   24 | çiftlikten     |\n| İncir  | A2  |   12 |                |\n| Karpuz | B1  |    3 | sipariş verin  |\n\nSonraki teslimat cuma günü.\n",
    homeDoc: "# Ana\n\n- [[Yol Haritası]]\n- [[Stok]]\n- [[Uyarılar]]\n\nKapağın rengi hâlâ belli değil. #tasarım\n",
    planDoc: "# Yol Haritası\n\nÖnce renk seçilecek, sonra baskı. Kâğıdı renk belirler. #tasarım #yayın\n",
    cmd: "tablo", find: "renk", put: "ton", cell: "İncir", split: "Böl",
    vault: {
      "/Kasa/Ana sayfa.md": "# Ana sayfa\n\n[[Yol haritası]] [[Toplantı notları]] [[Kurulum]] [[Günlük]] [[Fikirler]]\n",
      "/Kasa/Yol haritası.md": "# Yol haritası\n\n[[Kurulum]] [[Sürüm 0.9]] [[Fikirler]]\n",
      "/Kasa/Günlük.md": "# Günlük\n\n[[Toplantı notları]]\n",
      "/Kasa/Fikirler.md": "# Fikirler\n\n[[Belge ağı]] [[Wiki bağlantıları]]\n",
      "/Kasa/Okuma listesi.md": "# Okuma listesi\n",
      "/Kasa/Projeler/Kurulum.md": "# Kurulum\n\n[[Derleme]] [[İmzalama]]\n",
      "/Kasa/Projeler/Derleme.md": "# Derleme\n\n[[İmzalama]]\n",
      "/Kasa/Projeler/İmzalama.md": "# İmzalama\n\n[[Sürüm 0.9]]\n",
      "/Kasa/Projeler/Sürüm 0.9.md": "# Sürüm 0.9\n\n[[Belge ağı]] [[Wiki bağlantıları]]\n",
      "/Kasa/Projeler/Belge ağı.md": "# Belge ağı\n\n[[Wiki bağlantıları]]\n",
      "/Kasa/Projeler/Wiki bağlantıları.md": "# Wiki bağlantıları\n",
      "/Kasa/Toplantılar/Toplantı notları.md": "# Toplantı notları\n\n[[Yol haritası]] [[Kararlar]]\n",
      "/Kasa/Toplantılar/Kararlar.md": "# Kararlar\n\n[[Sürüm 0.9]]\n",
    } as Record<string, string>,
  },
} as const;

/** The app in this language and the light theme, as someone who has used it before. */
async function prepare(page: Page, lang: string, extra: Record<string, string> = {}) {
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(([l, more]) => {
    if (sessionStorage.getItem("__fake_seeded")) return;
    localStorage.setItem("mdhero_locale", l as string);
    localStorage.setItem("mdhero-theme", "light");
    for (const [k, v] of Object.entries(more as Record<string, string>)) localStorage.setItem(k, v);
    sessionStorage.setItem("__fake_seeded", "1");
  }, [lang, extra] as const);
}

for (const lang of ["en", "tr"] as const) {
  const t = T[lang];
  const out = (name: string) => `.github/assets/${lang}/${name}.png`;

  test(`${lang}: start page`, async ({ page }) => {
    const files = Object.fromEntries([[`${t.docs}/${t.start}`, t.startDoc], ...t.others.map((o) => [`${t.docs}/${o}`, "# " + o])]);
    await prepare(page, lang);
    await launch(page, { files });
    await expect(page.locator(".panorama")).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: out("workspace") });
  });

  test(`${lang}: reading, the menu, settings, split`, async ({ page }) => {
    const file = `${t.docs}/${t.start}`;
    const files = Object.fromEntries([[file, t.startDoc], ...t.others.map((o) => [`${t.docs}/${o}`, "# " + o])]);
    await prepare(page, lang);
    await launch(page, { files, openAtLaunch: [file] });
    await page.locator(".tree-toggle").click();
    await page.locator(".file-tree").getByText(t.sub, { exact: true }).click();
    if (!(await page.locator(".toc-sidebar").isVisible())) await page.locator(".outline-toggle").click();
    await expect(page.locator(".toc-item").first()).toBeVisible();
    await page.mouse.move(600, 500);
    await page.waitForTimeout(500);
    await page.screenshot({ path: out("reader") });

    await page.locator(".main-menu").click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: out("menu") });
    await page.keyboard.press("Escape");

    await page.keyboard.press("ControlOrMeta+Comma");
    await page.waitForTimeout(350);
    await page.getByRole("combobox").first().click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: out("settings-language") });
    await page.keyboard.press("Escape");
    await page.locator(".dialog-close").click();

    await page.locator(".tree-toggle").click();
    await page.locator(".outline-toggle").click();
    await page.locator(".mode-seg").nth(1).click();
    await page.evaluate(() => (window as any).__mdhero_menu("toggle_theme"));
    await page.mouse.move(600, 700);
    await page.waitForTimeout(700);
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.screenshot({ path: out("split-dark") });
  });

  test(`${lang}: callouts, the palette, replace, tables`, async ({ page }) => {
    const files = {
      [`${t.notes}/${t.home}`]: t.homeDoc,
      [`${t.notes}/${t.plan}`]: t.planDoc,
      [`${t.notes}/${t.box}`]: t.callouts,
      [`${t.notes}/${t.table}`]: t.tableDoc,
    };
    await prepare(page, lang, { "mdv.tree": "true" });
    await launch(page, { files, openAtLaunch: [`${t.notes}/${t.home}`, `${t.notes}/${t.box}`] });
    await page.evaluate((p) => (window as any).__mdhero_open_path(p), `${t.notes}/${t.box}`);
    await expect(page.locator(".callout").first()).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: out("callouts") });

    await page.keyboard.press("Control+Shift+KeyP");
    await page.keyboard.type(t.cmd);
    await page.waitForTimeout(400);
    await page.screenshot({ path: out("palette") });
    await page.keyboard.press("Escape");

    await page.keyboard.press("Control+Shift+KeyH");
    await page.keyboard.type(t.find);
    await page.locator("dialog[open] .toggle").click();
    await page.locator("dialog[open] .replace input").fill(t.put);
    await page.locator("dialog[open] .go").click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: out("replace") });
    await page.keyboard.press("Escape");

    // Wider for this one and without Files: the lines of a table have to fit
    // the editor's half unbroken, or the columns do not read as lined up.
    await page.setViewportSize({ width: 1400, height: 875 });
    await page.locator(".tree-toggle").click();
    await expect(page.locator(".file-tree")).toHaveCount(0);
    await page.evaluate((p) => (window as any).__mdhero_open_path(p), `${t.notes}/${t.table}`);
    await page.waitForTimeout(300);
    await page.evaluate(() => (window as any).__mdhero_menu("toggle_edit"));
    const editor = page.locator("textarea.editor");
    await expect(editor).toBeVisible();
    await page.locator("header.toolbar button", { hasText: t.split }).first().click();
    await editor.evaluate((el: HTMLTextAreaElement, word) => { const at = el.value.indexOf(word); el.focus(); el.setSelectionRange(at, at); }, t.cell);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(700);
    await page.screenshot({ path: out("table") });
  });

  test(`${lang}: the document graph`, async ({ page }) => {
    await prepare(page, lang, { "mdv.tree": "true" });
    await launch(page, { files: t.vault, openAtLaunch: [Object.keys(t.vault)[1]] });
    await page.keyboard.press("ControlOrMeta+Shift+KeyG");
    await expect(page.locator(".graph canvas")).toBeVisible();
    await page.mouse.move(700, 690);
    // The graph moves until it has settled.
    await page.waitForTimeout(3500);
    await page.screenshot({ path: out("graph") });
  });
}
