<script lang="ts">
  import { tick, untrack } from "svelte";
  import { X, Search, FileText } from "@lucide/svelte";
  import { t } from "$lib/i18n";
  import { graphRoot, searchFolder } from "$lib/tauri/links";
  import { stripVerbatimPrefix } from "$lib/utils/path";
  import { groupByFile, highlightParts, type SearchMatch } from "$lib/utils/folder-search";

  let { visible = $bindable(false), currentPath = "", initialQuery = "", onOpen }: {
    visible: boolean;
    /** What to search for when the window opens; "" keeps the last search. */
    initialQuery?: string;
    /** The open document: it decides which folder is searched. */
    currentPath?: string;
    onOpen: (path: string, line: number) => void;
  } = $props();

  const MIN_QUERY = 2;
  let dialog: HTMLDialogElement;
  let list = $state<HTMLElement>();
  let root = $state("");
  let query = $state("");
  let matches = $state<SearchMatch[]>([]);
  let truncated = $state(false);
  /** "idle" before a search, then what the last one came to. */
  let status = $state<"idle" | "searching" | "done" | "failed">("idle");
  let selected = $state(0);
  let run = 0;

  const groups = $derived(groupByFile(matches));
  const searched = $derived(query.trim());

  $effect(() => {
    if (visible) {
      dialog.showModal();
      untrack(() => {
        root = graphRoot(currentPath);
        if (initialQuery) query = initialQuery;
        // The last search is kept, so the list can be worked through one
        // result after another; the text is selected for a new one.
        tick().then(() => dialog.querySelector("input")?.select());
      });
    } else dialog.close();
  });

  // Search a moment after typing stops. A later search wins over one still
  // reading the folder.
  $effect(() => {
    const text = query.trim();
    const folder = root;
    if (!visible) return;
    const id = ++run;
    if (!folder || [...text].length < MIN_QUERY) {
      matches = [];
      truncated = false;
      status = "idle";
      return;
    }
    status = "searching";
    const timer = setTimeout(async () => {
      try {
        const found = await searchFolder(folder, text);
        if (id !== run) return;
        matches = found.matches;
        truncated = found.truncated;
        selected = 0;
        status = "done";
      } catch {
        if (id === run) { matches = []; status = "failed"; }
      }
    }, 220);
    return () => clearTimeout(timer);
  });

  function open(match: SearchMatch) {
    visible = false;
    onOpen(match.path, match.line);
  }

  function key(e: KeyboardEvent) {
    // A search field keeps the first Escape to itself, to empty the field.
    if (e.key === "Escape") {
      e.preventDefault();
      visible = false;
      return;
    }
    if (!matches.length) return;
    if (e.key === "Enter") {
      e.preventDefault();
      open(matches[selected] ?? matches[0]);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      selected = (selected + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length;
      tick().then(() => list?.querySelector(".hit.selected")?.scrollIntoView({ block: "nearest" }));
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal folder-search" aria-label={$t("folderSearch.title")} bind:this={dialog}
  oncancel={() => visible = false} onkeydown={e => e.stopPropagation()}
  onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible}
    <header>
      <div class="heading">
        <h2>{$t("folderSearch.title")}</h2>
        {#if root}<p title={stripVerbatimPrefix(root)}>{stripVerbatimPrefix(root)}</p>{/if}
      </div>
      <button class="modal-x" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
    </header>
    {#if root}
      <label class="search">
        <Search size={16}/>
        <!-- svelte-ignore a11y_autofocus -->
        <input type="search" bind:value={query} onkeydown={key} placeholder={$t("folderSearch.placeholder")}
          aria-label={$t("folderSearch.placeholder")} autofocus spellcheck="false"/>
      </label>
    {/if}
    <div class="results" bind:this={list}>
      {#if !root}
        <p class="message" role="status">{$t("folderSearch.noFolder")}</p>
      {:else if status === "failed"}
        <p class="message" role="status">{$t("folderSearch.failed")}</p>
      {:else if status === "done" && !matches.length}
        <p class="message" role="status">{$t("folderSearch.none", { query: searched })}</p>
      {:else if !matches.length}
        <p class="message" role="status">{$t(status === "searching" ? "folderSearch.searching" : "folderSearch.hint")}</p>
      {:else}
        {#each groups as group (group.path)}
          <section>
            <h3 title={group.path}>
              <FileText size={14}/><span class="name">{group.name}</span>
              {#if group.folder}<span class="where">{group.folder}</span>{/if}
              <span class="n">{group.matches.length}</span>
            </h3>
            {#each group.matches as match (match.line)}
              {@const index = matches.indexOf(match)}
              <button class="hit" class:selected={index === selected} onclick={() => open(match)}
                onpointermove={() => selected = index}>
                <span class="line">{match.line + 1}</span>
                <span class="text">{#each highlightParts(match.text, searched) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>
              </button>
            {/each}
          </section>
        {/each}
      {/if}
    </div>
    {#if matches.length}
      <footer>
        <span>{$t("folderSearch.count", { matches: matches.length, files: groups.length })}</span>
        {#if truncated}<span class="warn">{$t("folderSearch.truncated")}</span>{/if}
      </footer>
    {/if}
  {/if}
</dialog>

<style>
  .folder-search {width:min(760px,94vw);height:min(680px,86dvh);overflow:hidden}
  .folder-search[open] {display:flex;flex-direction:column}
  header {display:flex;align-items:center;gap:8px;padding:16px 14px 10px 22px}
  .heading {flex:1;min-width:0}
  h2 {font:23px/1.2 Georgia,serif;margin:0}
  header p {margin:2px 0 0;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .search {display:flex;align-items:center;gap:9px;margin:0 22px 12px;padding:0 12px;height:38px;border:1px solid var(--line);
    border-radius:9px;background:var(--desk);color:var(--muted);transition:border-color .12s}
  .search:focus-within {border-color:var(--accent)}
  .search input {flex:1;min-width:0;border:none;outline:none;background:none;color:var(--ink);font:14px "Segoe UI",sans-serif}
  .search input::placeholder {color:var(--muted)}
  .search input::-webkit-search-cancel-button {display:none}
  .results {flex:1;min-height:0;overflow-y:auto;padding:4px 12px 12px;border-top:1px solid var(--line)}
  .message {margin:0;padding:15% 12% 0;text-align:center;color:var(--muted);font-size:14px;line-height:1.6}
  section {margin-top:10px}
  h3 {display:flex;align-items:center;gap:7px;margin:0;padding:5px 10px;font-size:13px;font-weight:600;color:var(--ink)}
  h3 :global(svg) {flex:none;color:var(--accent)}
  .name {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .where {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:400;font-size:12px;color:var(--muted)}
  .n {margin-left:auto;flex:none;font-weight:500;font-size:11px;color:var(--muted)}
  .hit {display:flex;gap:10px;width:100%;padding:6px 10px;border-radius:9px;text-align:left;cursor:pointer;
    font-size:13px;line-height:1.45;color:var(--ink)}
  .hit.selected {background:var(--wash)}
  .line {flex:none;width:34px;text-align:right;color:var(--muted);font:12px/1.6 ui-monospace,Consolas,monospace}
  .text {min-width:0;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  mark {background:color-mix(in srgb,var(--rust) 26%,transparent);color:inherit;border-radius:3px;padding:0 1px}
  button:focus-visible {outline:2px solid var(--accent);outline-offset:1px}
  footer {display:flex;justify-content:space-between;gap:16px;padding:9px 22px;border-top:1px solid var(--line);
    font-size:12px;color:var(--muted)}
  .warn {color:var(--rust)}
</style>
