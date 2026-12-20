import { invoke } from "@tauri-apps/api/core";
import { get } from "svelte/store";
import { pinnedFolders } from "$lib/stores/pinned";
import { treeRoot, key, parentFolder } from "$lib/stores/workspace";
import type { DocumentLinks } from "$lib/utils/doc-graph";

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
