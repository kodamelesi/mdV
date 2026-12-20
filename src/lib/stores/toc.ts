import { get, writable, derived } from "svelte/store";
import { settings } from "./settings";
import type { Backlink } from "$lib/utils/doc-graph";

export interface TocEntry {
  id: string;
  text: string;
  level: number;
  line?: number;
}

export const renderedHeadings = writable<TocEntry[]>([]);
export const sourceHeadings = writable<TocEntry[] | null>(null);
export const tocEntries = derived([renderedHeadings, sourceHeadings], ([view, source]) => source ?? view);
/** The documents that link to the open one, shown below its headings. */
export const backlinks = writable<Backlink[]>([]);
/** Whether the sidebar has anything to show: headings, or links to this document. */
export const outlineHasContent = derived([tocEntries, backlinks], ([entries, links]) => entries.length > 0 || links.length > 0);
export const activeHeadingId = writable<string | null>(null);
/** Whether the sidebar is wanted. It starts from the saved choice and only
 *  `toggleToc` changes it: a document with no headings, the home tab or edit
 *  mode hide the sidebar without clearing the choice (#178). */
export const tocVisible = writable(get(settings).tocOpen);

// When true, the IntersectionObserver won't update activeHeadingId
let observerPaused = false;

export function setActiveHeading(id: string): void {
  observerPaused = true;
  activeHeadingId.set(id);
  // Resume observer after scroll settles
  setTimeout(() => { observerPaused = false; }, 800);
}

export function isObserverPaused(): boolean {
  return observerPaused;
}

export function extractToc(container: HTMLElement): TocEntry[] {
  const headings = container.querySelectorAll("h1, h2, h3, h4, h5, h6");
  const entries: TocEntry[] = [];

  // A sanitized heading may have lost a reserved id such as "target".
  // Assign a local, unique anchor without reusing the removed attribute.
  const used = new Set(Array.from(container.querySelectorAll("[id]"), el => el.id));
  let serial = 0;
  headings.forEach((el) => {
    if (!el.id) {
      do { el.id = "mdv-heading-" + ++serial; } while (used.has(el.id));
      used.add(el.id);
    }
    const id = el.id;
    const level = parseInt(el.tagName[1], 10);
    const text = el.textContent?.trim() ?? "";
    if (text) {
      entries.push({ id, text, level });
    }
  });

  return entries;
}

export function toggleToc(): void {
  const open = !get(tocVisible);
  tocVisible.set(open);
  settings.update((s) => ({ ...s, tocOpen: open }));
}
