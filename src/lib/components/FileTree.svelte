<script lang="ts">
  import { untrack } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { ArrowUp, ChevronRight, FileText, Folder, FolderOpen, FolderPlus, RefreshCw, X } from "@lucide/svelte";
  import { get } from "svelte/store";
  import { t } from "$lib/i18n";
  import { tabStore } from "$lib/stores/tabs";
  import { pinnedFolders } from "$lib/stores/pinned";
  import { treeRoot, treeChanges, rootRequest, toggleTree, key, parentFolder } from "$lib/stores/workspace";
  import { isWatchablePath, openFile } from "$lib/tauri/files";
  import { onWindowFocus } from "$lib/tauri/pinned-files";
  import { basename, stripVerbatimPrefix } from "$lib/utils/path";

  let { path, overlay }: { path:string; overlay:boolean } = $props();
  type Entry = { name:string; path:string; directory:boolean };
  type Listing = Entry[] | "loading" | "failed";
  let listings = $state<Record<string,Listing>>({});
  let expanded = $state<Record<string,boolean>>({});
  const requests = new Map<string,number>();
  let serial = 0;
  const collator = new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});

  async function load(folder:string) {
    const id = ++serial;
    requests.set(folder,id);
    if (!Array.isArray(listings[folder])) listings[folder] = "loading";
    try {
      const result = await invoke<Entry[]>("list_tree_entries",{folder});
      if (requests.get(folder) !== id) return;
      listings[folder] = result.sort((a,b)=>Number(b.directory)-Number(a.directory) || collator.compare(a.name,b.name));
    } catch {
      if (requests.get(folder) === id) listings[folder] = "failed";
    }
  }
  function refresh() {
    if (!$treeRoot) return;
    void load($treeRoot);
    for (const folder of Object.keys(expanded)) if (expanded[folder]) void load(folder);
  }
  $effect(()=>onWindowFocus(refresh));
  $effect(()=>{ void $treeChanges; untrack(refresh); });

  function changeRoot(folder:string, reveal = "") {
    treeRoot.set(folder);
    requests.clear();
    listings = {};
    expanded = {};
    if (!folder) return;
    void load(folder);
    let parent = parentFolder(reveal);
    while (parent && key(parent)!==key(folder) && key(parent).startsWith(key(folder)+"/")) {
      expanded[parent] = true;
      void load(parent);
      const next = parentFolder(parent);
      if (next === parent) break;
      parent = next;
    }
  }
  // Follow an external file switch but retain the workspace when opening a descendant.
  let previous = "";
  $effect(()=>{
    const current = path;
    if (current === previous) return;
    const root = get(treeRoot);
    const local = isWatchablePath(current);
    const inside = local && root && key(current).startsWith(key(root)+"/");
    if (!previous || (local && !inside)) {
      changeRoot(inside || !local ? root || get(pinnedFolders)[0] || "" : parentFolder(current),local ? current : "");
    }
    previous = current;
  });
  // Open Folder in the File menu. Declared after the effect above, so a panel
  // that the command has just opened ends up at the picked folder.
  $effect(()=>{
    const folder = $rootRequest;
    if (!folder) return;
    untrack(()=>changeRoot(folder));
    rootRequest.set("");
  });
  async function choose() {
    const folder = await open({directory:true,multiple:false});
    if (typeof folder==="string") changeRoot(folder);
  }
  function select(entry:Entry) {
    if (entry.directory) {
      expanded[entry.path] = !expanded[entry.path];
      if (expanded[entry.path]) void load(entry.path);
      return;
    }
    const existing = get(tabStore.tabs).find(tab=>key(tab.filePath)===key(entry.path));
    if (existing) tabStore.switchTab(existing.id);
    else void openFile(entry.path);
    if (overlay) toggleTree();
  }
</script>

{#snippet children(folder:string)}
  {@const entries=listings[folder]}
  {#if Array.isArray(entries)}
    {#each entries as entry (entry.path)}
      {@const opened=expanded[entry.path] ?? false}
      <button class="entry" data-file-path={entry.path} class:selected={key(entry.path)===key(path)} data-tip={stripVerbatimPrefix(entry.path)}
        aria-expanded={entry.directory ? opened : undefined} onclick={()=>select(entry)}>
        {#if entry.directory}
          <ChevronRight size={13} style={opened ? "transform:rotate(90deg)" : ""}/>
          {#if opened}<FolderOpen size={16}/>{:else}<Folder size={16}/>{/if}
        {:else}
          <FileText size={15}/>
        {/if}
        <span>{entry.name}</span>
      </button>
      {#if entry.directory && opened}<div class="nested">{@render children(entry.path)}</div>{/if}
    {:else}
      <p>{$t("empty.noMarkdown")}</p>
    {/each}
  {:else}
    <p>{entries==="failed" ? $t("workspace.failed") : $t("common.loading")}</p>
  {/if}
{/snippet}

<aside class="file-tree" aria-label={$t("workspace.files")}>
  <div class="tree-head">
    <strong>{$t("workspace.files")}</strong>
    <button data-tip={$t("workspace.folder")} aria-label={$t("workspace.folder")} onclick={choose}><FolderPlus size={16}/></button>
    <button data-tip={$t("workspace.refresh")} aria-label={$t("workspace.refresh")} onclick={refresh}><RefreshCw size={14}/></button>
    <button data-tip={$t("common.close")} aria-label={$t("common.close")} onclick={toggleTree}><X size={16}/></button>
  </div>
  {#if $treeRoot}
    <div class="root">
      <button data-tip={$t("workspace.parent")} aria-label={$t("workspace.parent")} disabled={parentFolder($treeRoot)===$treeRoot} onclick={()=>changeRoot(parentFolder($treeRoot),path)}><ArrowUp size={14}/></button>
      <span data-tip={stripVerbatimPrefix($treeRoot)}>{basename($treeRoot)}</span>
    </div>
    <div class="branches">{@render children($treeRoot)}</div>
  {:else}
    <button class="choose" onclick={choose}><FolderPlus size={17}/>{$t("workspace.folder")}</button>
  {/if}
</aside>

<style>
  .file-tree {position:fixed;left:var(--tree-start);top:var(--chrome-top);bottom:0;width:var(--tree-width);display:flex;flex-direction:column;background:var(--desk);color:var(--ink);border-right:1px solid var(--line);z-index:16;font-size:13px}
  .tree-head,.root,button {display:flex;align-items:center}
  .tree-head {padding:16px 10px 12px 18px}
  strong {font-weight:650;font-size:14px;margin-right:auto}
  button {cursor:pointer;gap:7px;min-height:29px;padding:6px;border-radius:6px}
  button:hover:enabled {background:var(--wash);color:var(--accent)}
  button:disabled {opacity:.3;cursor:default}
  button :global(svg) {flex:none}
  .root {gap:4px;padding:4px 11px;color:var(--muted);font-size:12px;font-weight:600;border-block:1px solid var(--line)}
  .branches {overflow:auto;padding:10px 9px;flex:1}
  .nested {margin-left:12px;padding-left:6px;border-left:1px solid var(--line)}
  .entry {width:100%;text-align:left;min-width:86px}
  .entry:not([aria-expanded]) {padding-left:26px}
  .entry[aria-expanded] :global(svg:nth-child(2)) {color:var(--rust)}
  .selected {background:var(--paper);color:var(--accent);font-weight:600;box-shadow:inset 3px 0 var(--accent)}
  span {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  p {padding:12px;color:var(--muted)}
  .choose {margin:12px;background:var(--wash)}
  @media print {.file-tree{display:none}}
</style>
