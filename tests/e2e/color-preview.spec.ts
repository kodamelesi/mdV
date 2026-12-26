import { test, expect, type Page } from "@playwright/test";
import { launch, fake } from "./support/app";

// A colour code under the pointer is shown as a colour.

const DOC = `# Theme

| Item | Colour |
|---|---|
| Window | \`#1A1B26\` |
| Range | \`#3D59A1\`–\`#24283B\` |

In a sentence: #C0CAF5 too. Not one: \`#nothex\`.

\`\`\`css
a { color: rgb(255, 0, 0); }
\`\`\`
`;

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

const card = (page: Page) => page.locator(".color-card");

/** Rest the pointer in the middle of `text`, wherever elements split it. */
async function point(page: Page, text: string) {
  const at = await page.evaluate((text) => {
    const walker = document.createTreeWalker(document.querySelector("article")!, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      const i = node.data.indexOf(text);
      if (i < 0) continue;
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + text.length);
      const r = range.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }
    throw new Error("not found: " + text);
  }, text);
  await page.mouse.move(at.x, at.y);
  return at;
}

test("hovering a colour code shows the colour", async ({ page }) => {
  await launch(page, { files: { "/v/Theme.md": DOC }, openAtLaunch: ["/v/Theme.md"] });
  const at = await point(page, "#1A1B26");
  await expect(card(page)).toContainText("rgb(26, 27, 38)");
  await expect(card(page).locator(".swatch span")).toHaveCSS("background-color", "rgb(26, 27, 38)");
  const box = (await card(page).boundingBox())!;
  expect(box.y).toBeGreaterThan(at.y);
  expect(box.y - at.y).toBeLessThan(40);

  await point(page, "#24283B");
  await expect(card(page).locator("b")).toHaveText("#24283B");
  await point(page, "#C0CAF5");
  await expect(card(page).locator("b")).toHaveText("#C0CAF5");
  // Split by the highlighting; hex is the other form here.
  await point(page, "255");
  await expect(card(page)).toContainText("rgb(255, 0, 0)");
  await expect(card(page)).toContainText("#FF0000");

  await point(page, "#nothex");
  await expect(card(page)).toBeHidden();
  // Right of the code, in the same cell: not on it.
  const code = await point(page, "#1A1B26");
  await expect(card(page)).toBeVisible();
  await page.mouse.move(code.x + 90, code.y);
  await expect(card(page)).toBeHidden();
});
