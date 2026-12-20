/**
 * Unsaved text, kept aside while it is unsaved, so that a crash or a power cut
 * does not take it. The page writes the drafts of the tabs with unsaved
 * changes a moment after each edit and takes them away when the tab is saved
 * or closed; what is still here at the next start was lost, and is put back.
 */

const KEY = "mdv.drafts";
/** Beyond this a draft is not kept: the store has a few megabytes for everything. */
export const MAX_DRAFT = 1_500_000;

export interface Draft {
  /** The document's path; `new://…` for one that was never saved. */
  path: string;
  name: string;
  text: string;
  /** `hashText` of the file as it was when the edits began. */
  base: string;
}

/** A short fingerprint of a text: enough to tell whether a file changed. */
export function hashText(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${text.length}:${(h >>> 0).toString(36)}`;
}

function isDraft(value: unknown): value is Draft {
  const d = value as Draft;
  return !!d && typeof d.path === "string" && typeof d.name === "string" && typeof d.text === "string" && typeof d.base === "string";
}

export function readDrafts(): Draft[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isDraft) : [];
  } catch {
    return [];
  }
}

/** Keep these drafts and no others. Answers false when they did not fit. */
export function writeDrafts(drafts: Draft[]): boolean {
  const kept = drafts.filter((d) => d.text.length <= MAX_DRAFT);
  try {
    if (kept.length) localStorage.setItem(KEY, JSON.stringify(kept));
    else localStorage.removeItem(KEY);
    return kept.length === drafts.length;
  } catch {
    // Full: better no drafts than old ones that would come back as if they were the latest.
    try { localStorage.removeItem(KEY); } catch {}
    return false;
  }
}

export function clearDrafts(): void {
  writeDrafts([]);
}
