import { test, expect } from "@playwright/test";
import { launch, fake, activeTab } from "./support/app";

// The document graph: the Markdown documents of a folder and the links
// between them, and the [[wikilinks]] those links are often written with.

const INDEX = "/vault/index.md";
const FILES = {
  [INDEX]: "# Index\n\nSee [[Plan]], [the log](notes/log.md) and [[Deep idea|an idea]].\n",
  "/vault/Plan.md": "# Plan\n\nBack to [[index]].\n",
  "/vault/notes/log.md": "# Log\n\nNothing linked.\n",
  "/vault/notes/deep/Deep idea.md": "# Deep idea\n",
  "/vault/alone.md": "# Alone\n",
};

test.afterEach(async ({ page }) => {
  expect(await fake.unknown(page)).toEqual([]);
});

test("the graph shows the folder's documents and links, and opens a document", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [INDEX] });
  await page.keyboard.press("ControlOrMeta+Shift+KeyG");

  const graph = page.getByRole("region", { name: "Document graph" });
  await expect(graph).toContainText("5 documents · 3 links");
  await expect(graph).toContainText("/vault");
  await expect(graph.locator("canvas")).toBeVisible();

  await graph.getByRole("searchbox").fill("log");
  await page.keyboard.press("Enter");
  await expect(graph).toBeHidden();
  await expect(activeTab(page)).toHaveText("log.md");

  // The graph keeps its tab, to go back to.
  await page.locator(".graph-tab").click();
  await expect(graph).toContainText("5 documents · 3 links");
});

test("the graph is a tab: it opens from the main menu and closes like one", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [INDEX] });
  await page.evaluate(() => (window as any).__mdhero_graph());
  const graph = page.getByRole("region", { name: "Document graph" });
  await expect(graph).toContainText("5 documents");
  const tab = page.locator(".graph-tab");
  await expect(tab).toHaveText("Document graph");
  await expect(tab).toHaveAttribute("aria-selected", "true");
  // No window over the page: the document's tab is still there to go to.
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  await tab.locator(".tab-close").click();
  await expect(tab).toHaveCount(0);
  await expect(graph).toBeHidden();
  await expect(activeTab(page)).toHaveText("index.md");
});

test("without a document or folder the graph says what it needs", async ({ page }) => {
  await launch(page);
  await page.waitForFunction(() => typeof (window as any).__mdhero_graph === "function");
  await page.evaluate(() => (window as any).__mdhero_graph());
  await expect(page.getByRole("region", { name: "Document graph" })).toContainText("Open a document or a folder first");
});

test("a wikilink opens the document beside it, or the one of that name deeper in the folder", async ({ page }) => {
  await launch(page, { files: FILES, openAtLaunch: [INDEX] });
  const doc = page.locator("article.md-content");

  await doc.getByRole("link", { name: "an idea" }).click();
  await expect(activeTab(page)).toHaveText("Deep idea.md");

  await page.locator(".tab", { hasText: "index.md" }).click();
  await doc.getByRole("link", { name: "Plan" }).click();
  await expect(activeTab(page)).toHaveText("Plan.md");
  await doc.getByRole("link", { name: "index" }).click();
  await expect(activeTab(page)).toHaveText("index.md");
});

test("a wikilink to a document that does not exist says so", async ({ page }) => {
  await launch(page, { files: { [INDEX]: "[[Nowhere]]\n" }, openAtLaunch: [INDEX] });
  await page.locator("article.md-content").getByRole("link", { name: "Nowhere" }).click();
  await expect(page.locator(".toast-text")).toContainText("Nowhere.md");
  await expect(activeTab(page)).toHaveText("index.md");
});
