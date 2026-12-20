<script lang="ts">
  import { tick, untrack } from "svelte";
  import { Search, FileText, ChevronRight } from "@lucide/svelte";
  import { t } from "$lib/i18n";
  import type { MessageKey } from "$lib/i18n/types";
  import { COMMANDS, commandFor, keyCaps, shortcuts } from "$lib/shortcuts";
  import { graphRoot, scanDocumentLinks } from "$lib/tauri/links";
  import { isMac } from "$lib/utils/platform";
  import { markParts, rank } from "$lib/utils/fuzzy";

  /**
   * One list to type into, for two things: every command of the app
   * ("commands"), or the documents of the folder ("files").
   */
  let { mode = $bindable(null), currentPath = "", onCommand, onOpen }: {
    /** What is listed; null is closed. */
    mode: "commands" | "files" | null;
    /** The open document: it decides which folder's documents are listed. */
    currentPath?: string;
    onCommand: (id: string) => void;
    onOpen: (path: string) => void;
  } = $props();

  interface Row { id: string; name: string; detail: string; keys: string }

  /** Commands that have no shortcut of their own, so the Shortcuts list lacks them. */
  const MORE: { id: string; label: MessageKey }[] = [
    { id: "open_url", label: "empty.openUrl" },
    { id: "close_all", label: "menu.closeAllTabs" },
    { id: "whats_new", label: "whatsNew.title" },
    { id: "check_updates", label: "menu.checkUpdates" },
    { id: "about", label: "menu.about" },
  ];
  const MAX_SHOWN = 200;
  const mac = isMac();

  let dialog: HTMLDialogElement;
  let list = $state<HTMLElement>();
  let query = $state("");
  let selected = $state(0);
  let files = $state<Row[]>([]);
  let status = $state<"ready" | "loading" | "none" | "failed">("ready");
  let run = 0;

  // "Search in Folder..." reads better in a list without its three dots.
  const plain = (name: string) => name.replace(/(\.\.\.|…)$/, "");
  const commands = $derived<Row[]>([
    ...COMMANDS.filter((c) => c.id !== "palette").map((c) => ({ id: c.id, name: plain($t(c.label as MessageKey)), detail: "", keys: $shortcuts[c.id] })),
    ...MORE.map((c) => ({ id: c.id, name: plain($t(c.label)), detail: "", keys: "" })),
  ]);
  const rows = $derived(mode === "files" ? files : commands);
  const ranked = $derived(rank(rows, query, (row) => (mode === "files" ? row.detail : row.name)));
  const shown = $derived(ranked.slice(0, MAX_SHOWN));

  $effect(() => {
    if (mode) {
      const kind = mode;
      if (!dialog.open) dialog.showModal();
      untrack(() => {
        query = "";
        selected = 0;
        if (kind === "files") void loadFiles();
        tick().then(() => dialog.querySelector("input")?.focus());
      });
    } else dialog.close();
  });

  $effect(() => {
    void query;
    selected = 0;
  });

  async function loadFiles() {
    const id = ++run;
    const root = graphRoot(currentPath);
    files = [];
    if (!root) { status = "none"; return; }
    status = "loading";
    try {
      const scan = await scanDocumentLinks(root);
      if (id !== run) return;
      files = scan.files.map((f) => ({ id: f.path, name: f.name, detail: f.rel_path.replace(/\\/g, "/"), keys: "" }));
      status = "ready";
    } catch {
      if (id === run) status = "failed";
    }
  }

  function choose(row: Row | undefined) {
    if (!row) return;
    const kind = mode;
    mode = null;
    // After the window is gone: a command may open another one.
    tick().then(() => (kind === "files" ? onOpen(row.id) : onCommand(row.id)));
  }

  function key(e: KeyboardEvent) {
    // The keys that opened a list close it, and the other list's keys switch
    // to it: the page does not hear key presses made in here.
    const command = commandFor(e, $shortcuts);
    if (command === "palette" || command === "quick_open") {
      e.preventDefault();
      const wanted = command === "palette" ? "commands" : "files";
      mode = mode === wanted ? null : wanted;
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      mode = null;
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(shown[selected]?.item);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!shown.length) return;
      selected = (selected + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length;
      tick().then(() => list?.querySelector(".row.selected")?.scrollIntoView({ block: "nearest" }));
    }
  }

  /** A file's folder below the searched one, "" at the top. */
  const folderOf = (detail: string) => detail.includes("/") ? detail.slice(0, detail.lastIndexOf("/")) : "";
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal quick-pick" aria-label={$t(mode === "files" ? "quickOpen.title" : "palette.title")} bind:this={dialog}
  oncancel={() => mode = null} onkeydown={e => e.stopPropagation()}
  onclick={e => { if (e.target === dialog) mode = null; }}>
  {#if mode}
    <label class="search">
      {#if mode === "files"}<Search size={17}/>{:else}<ChevronRight size={18}/>{/if}
      <!-- svelte-ignore a11y_autofocus -->
      <input type="text" bind:value={query} onkeydown={key} autofocus spellcheck="false" autocomplete="off"
        placeholder={$t(mode === "files" ? "quickOpen.placeholder" : "palette.placeholder")}
        aria-label={$t(mode === "files" ? "quickOpen.title" : "palette.title")}/>
    </label>
    <div class="rows" bind:this={list} role="listbox">
      {#if mode === "files" && status !== "ready"}
        <p class="message" role="status">{$t(status === "loading" ? "folderSearch.searching" : status === "none" ? "folderSearch.noFolder" : "folderSearch.failed")}</p>
      {:else if !shown.length}
        <p class="message" role="status">{$t(mode === "files" && !files.length ? "quickOpen.empty" : "quickPick.none")}</p>
      {:else}
        {#each shown as { item, at }, index (item.id)}
          <button class="row" class:selected={index === selected} role="option" aria-selected={index === selected}
            onclick={() => choose(item)} onpointermove={() => selected = index}>
            {#if mode === "files"}
              {@const cut = item.detail.length - item.name.length}
              <FileText size={15}/>
              <span class="name">{#each markParts(item.name, at.filter(i => i >= cut).map(i => i - cut)) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>
              {#if folderOf(item.detail)}<span class="detail">{#each markParts(folderOf(item.detail), at.filter(i => i < cut - 1)) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>{/if}
            {:else}
              <span class="name">{#each markParts(item.name, at) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>
              {#if item.keys}<span class="keys">{#each keyCaps(item.keys, mac) as cap}<kbd>{cap}</kbd>{/each}</span>{/if}
            {/if}
          </button>
        {/each}
      {/if}
    </div>
    {#if mode === "files" && ranked.length > MAX_SHOWN}
      <footer>{$t("quickOpen.more", { shown: MAX_SHOWN, count: ranked.length })}</footer>
    {/if}
  {/if}
</dialog>

<style>
  /* Near the top of the window, as such lists are everywhere. */
  .quick-pick {width:min(620px,92vw);max-height:min(520px,76dvh);margin-top:11dvh;overflow:hidden}
  .quick-pick[open] {display:flex;flex-direction:column}
  .search {display:flex;align-items:center;gap:10px;padding:0 18px;height:52px;color:var(--muted);flex:none}
  .search input {flex:1;min-width:0;border:none;outline:none;background:none;color:var(--ink);font:15px "Segoe UI",sans-serif}
  .search input::placeholder {color:var(--muted)}
  .rows {flex:1;min-height:0;overflow-y:auto;padding:6px 8px 8px;border-top:1px solid var(--line)}
  .message {margin:0;padding:26px 12%;text-align:center;color:var(--muted);font-size:14px;line-height:1.6}
  .row {display:flex;align-items:center;gap:10px;width:100%;padding:7px 10px;border-radius:9px;text-align:left;cursor:pointer;
    font-size:14px;line-height:1.4;color:var(--ink)}
  .row.selected {background:var(--wash)}
  .row :global(svg) {flex:none;color:var(--accent)}
  .name {flex:none;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .detail {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:var(--muted)}
  .keys {margin-left:auto;display:flex;gap:4px;flex:none}
  kbd {min-width:22px;padding:2px 6px;border:1px solid var(--line);border-radius:6px;background:var(--desk);color:var(--muted);
    font:11px/1.4 "Segoe UI",sans-serif;text-align:center}
  mark {background:none;color:var(--accent);font-weight:700}
  .row:focus-visible {outline:2px solid var(--accent);outline-offset:-2px}
  footer {padding:8px 18px;border-top:1px solid var(--line);font-size:12px;color:var(--muted);flex:none}
</style>
