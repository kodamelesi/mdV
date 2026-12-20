import { invoke } from "@tauri-apps/api/core";
import { get } from "svelte/store";
import { pinnedFolders } from "$lib/stores/pinned";
import { treeRoot, key, parentFolder } from "$lib/stores/workspace";
import { backlinksOf, type DocumentLinks } from "$lib/utils/doc-graph";
import type { FolderSearch } from "$lib/utils/folder-search";
import { backlinks } from "$lib/stores/toc";

/** Every Markdown document below `folder`, with the link targets in it. */
export function scanDocumentLinks(folder: string): Promise<DocumentLinks> {
  return invoke<DocumentLinks>("scan_document_links", { folder });
}

/**
 * The folder the document graph and `[[name]]` links look in: the one open in
 * Files, else the pinned folder that holds the document, else the document's
 * own folder. "" when there is nothing to go by.
 */
export function graphRoot(docPath: string): string {
  const tree = get(treeRoot);
  if (tree) return tree;
  const pinned = get(pinnedFolders);
  const isFile = !!docPath && !/^(paste|url|new):\/\//.test(docPath);
  if (!isFile) return pinned[0] ?? "";
  const doc = key(docPath);
  const holders = pinned.filter((folder) => doc.startsWith(key(folder) + "/"));
  return holders.sort((a, b) => b.length - a.length)[0] ?? parentFolder(docPath);
}

/** The lines of the folder's Markdown documents that contain `query`. */
export function searchFolder(folder: string, query: string): Promise<FolderSearch> {
  return invoke<FolderSearch>("search_folder", { folder, query });
}

let backlinksRun = 0;

/**
 * Fill the `backlinks` store for the document at `docPath`: the documents of
 * its folder (`graphRoot`) that link to it. A document that is not a file has
 * none. A later call wins over one still reading the folder.
 */
export async function refreshBacklinks(docPath: string): Promise<void> {
  const run = ++backlinksRun;
  const isFile = !!docPath && !/^(paste|url|new):\/\//.test(docPath);
  const root = isFile ? graphRoot(docPath) : "";
  if (!root) {
    backlinks.set([]);
    return;
  }
  try {
    const scan = await scanDocumentLinks(root);
    if (run === backlinksRun) backlinks.set(backlinksOf(scan.files, docPath));
  } catch {
    if (run === backlinksRun) backlinks.set([]);
  }
}

export interface Renamed { path: string; links: number; files: number }

/**
 * Give the document a new file name and change the links to it in the
 * documents of `folder`. Rejects with "invalid" or "exists", or the system's
 * own message.
 */
export function renameDocument(path: string, newName: string, folder: string): Promise<Renamed> {
  return invoke<Renamed>("rename_document", { path, newName, folder });
}

/** Replace `query` in every document of the folder, case ignored. */
export function replaceInFolder(folder: string, query: string, replacement: string): Promise<{ replacements: number; files: number }> {
  return invoke("replace_in_folder", { folder, query, replacement });
}

/** Make a document unless it is there already: true when it was made. */
export function createDocument(path: string, contents: string): Promise<boolean> {
  return invoke<boolean>("create_document", { path, contents });
}
