import { writable } from "svelte/store";
import { stripVerbatimPrefix } from "$lib/utils/path";

export const treeOpen = writable(typeof localStorage !== "undefined" && localStorage.getItem("mdv.tree") === "true");
export const treeRoot = writable("");
export function toggleTree() {
  treeOpen.update(open => {
    localStorage.setItem("mdv.tree", String(!open));
    return !open;
  });
}

export function parentFolder(path: string): string {
  const p = stripVerbatimPrefix(path);
  if (/^\\\\[^\\]+\\[^\\]+\\?$/.test(p)) return p;
  const i = Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\"));
  if (i < 0) return "";
  return p.slice(0, i === 0 || p[i-1] === ":" ? i+1 : i);
}

export function key(path: string) {
  const p = stripVerbatimPrefix(path);
  return (p.includes("\\") ? p.replaceAll("\\","/").toLowerCase() : p).replace(/\/$/,"");
}
