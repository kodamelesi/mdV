<script lang="ts" module>
  export type PickMode = "commands" | "files" | "beside" | "templates" | "tags";
</script>

<script lang="ts">
  import { tick, untrack } from "svelte";
  import { Search, FileText, ChevronRight, Hash, LayoutTemplate } from "@lucide/svelte";
  import { t } from "$lib/i18n";
  import type { MessageKey } from "$lib/i18n/types";
  import { COMMANDS, commandFor, keyCaps, shortcuts } from "$lib/shortcuts";
  import { graphRoot, scanDocumentLinks } from "$lib/tauri/links";
  import { isMac } from "$lib/utils/platform";
  import { markParts, rank } from "$lib/utils/fuzzy";
  import { buildGraph, hasTag, tagCounts, type GraphNode } from "$lib/utils/doc-graph";

  /**
   * One list to type into: every command of the app ("commands"), the
   * documents of the folder ("files"), its templates ("templates"), or its
   * tags and then the documents that carry the chosen one ("tags").
   */
  let { mode = $bindable(null), currentPath = "", templateFolder = "", onCommand, onOpen, onBeside, onTemplate }: {
    /** What is listed; null is closed. */
    mode: PickMode | null;
    /** The open document: it decides which folder's documents are listed. */
    currentPath?: string;
    /** The folder, below the listed one, whose documents are the templates. */
    templateFolder?: string;
    onCommand: (id: string) => void;
    onOpen: (path: string) => void;
    /** A document was chosen in "beside": the documents again, to show next to the open one. */
    onBeside: (path: string) => void;
    onTemplate: (path: string) => void;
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
  let nodes = $state<GraphNode[]>([]);
  /** In "tags": the tag whose documents are listed, "" while the tags are. */
  let tag = $state("");
  let status = $state<"ready" | "loading" | "none" | "failed">("ready");
  let run = 0;

  // "Search in Folder..." reads better in a list without its three dots.
  const plain = (name: string) => name.replace(/(\.\.\.|…)$/, "");
  const commands = $derived<Row[]>([
    ...COMMANDS.filter((c) => c.id !== "palette").map((c) => ({ id: c.id, name: plain($t(c.label as MessageKey)), detail: "", keys: $shortcuts[c.id] })),
    ...MORE.map((c) => ({ id: c.id, name: plain($t(c.label)), detail: "", keys: "" })),
  ]);
  const slashed = (path: string) => path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").toLowerCase();
  const templates = $derived.by(() => {
    const folder = slashed(templateFolder);
    return folder ? files.filter((f) => f.detail.toLowerCase().startsWith(folder + "/")) : [];
  });
  const tags = $derived<Row[]>(tagCounts(nodes).map((c) => ({ id: c.tag, name: c.tag, detail: String(c.count), keys: "" })));
  const tagged = $derived.by(() => {
    const paths = new Set(nodes.filter((n) => hasTag(n.tags, tag)).map((n) => n.path));
    return files.filter((f) => paths.has(f.id));
  });
  /** Whether the rows are documents (and not commands or tags). */
  const listsFiles = $derived(mode === "files" || mode === "beside" || mode === "templates" || (mode === "tags" && !!tag));
  const rows = $derived(mode === "commands" ? commands : mode === "templates" ? templates : mode === "tags" ? (tag ? tagged : tags) : files);
  const ranked = $derived(rank(rows, query, (row) => (listsFiles ? row.detail : row.name)));
  const title = $derived<MessageKey>(mode === "files" ? "quickOpen.title" : mode === "beside" ? "beside.title" : mode === "templates" ? "notes.fromTemplate" : mode === "tags" ? "tags.title" : "palette.title");
  const placeholder = $derived<MessageKey>(mode === "files" ? "quickOpen.placeholder" : mode === "beside" ? "beside.placeholder" : mode === "templates" ? "notes.templatePlaceholder"
    : mode === "tags" ? (tag ? "tags.docsPlaceholder" : "tags.placeholder") : "palette.placeholder");
  const shown = $derived(ranked.slice(0, MAX_SHOWN));

  $effect(() => {
    if (mode) {
      const kind = mode;
      if (!dialog.open) dialog.showModal();
      untrack(() => {
        query = "";
        selected = 0;
        tag = "";
        if (kind !== "commands") void loadFiles();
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
    nodes = [];
    if (!root) { status = "none"; return; }
    status = "loading";
    try {
      const scan = await scanDocumentLinks(root);
      if (id !== run) return;
      files = scan.files.map((f) => ({ id: f.path, name: f.name, detail: f.rel_path.replace(/\\/g, "/"), keys: "" }));
      nodes = buildGraph(scan.files).nodes;
      status = "ready";
    } catch {
      if (id === run) status = "failed";
    }
  }

  function choose(row: Row | undefined) {
    if (!row) return;
    if (mode === "tags" && !tag) {
      // A tag was chosen: now its documents.
      tag = row.id;
      query = "";
      return;
    }
    const kind = mode;
    mode = null;
    // After the window is gone: a command may open another one.
    tick().then(() => (kind === "commands" ? onCommand(row.id) : kind === "templates" ? onTemplate(row.id) : kind === "beside" ? onBeside(row.id) : onOpen(row.id)));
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
    if (e.key === "Backspace" && !query && tag) {
      // Back from a tag's documents to the tags.
      e.preventDefault();
      tag = "";
    } else if (e.key === "Escape") {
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
<dialog class="md-modal quick-pick" aria-label={$t(title)} bind:this={dialog}
  oncancel={() => mode = null} onkeydown={e => e.stopPropagation()}
  onclick={e => { if (e.target === dialog) mode = null; }}>
  {#if mode}
    <label class="search">
      {#if mode === "commands"}<ChevronRight size={18}/>{:else if mode === "tags"}<Hash size={17}/>{:else if mode === "templates"}<LayoutTemplate size={17}/>{:else}<Search size={17}/>{/if}
      {#if tag}<button type="button" class="chip" onclick={() => tag = ""} data-tip={$t("tags.title")}>{tag}</button>{/if}
      <!-- svelte-ignore a11y_autofocus -->
      <input type="text" bind:value={query} onkeydown={key} autofocus spellcheck="false" autocomplete="off"
        placeholder={$t(placeholder, { tag })} aria-label={$t(title)}/>
    </label>
    <div class="rows" bind:this={list} role="listbox">
      {#if mode !== "commands" && status !== "ready"}
        <p class="message" role="status">{$t(status === "loading" ? "folderSearch.searching" : status === "none" ? "folderSearch.noFolder" : "folderSearch.failed")}</p>
      {:else if !shown.length}
        <p class="message" role="status">{!rows.length && mode === "templates" ? $t("notes.noTemplates", { folder: templateFolder })
          : $t(!rows.length && mode === "tags" ? "tags.none" : !rows.length && (mode === "files" || mode === "beside") ? "quickOpen.empty" : "quickPick.none")}</p>
      {:else}
        {#each shown as { item, at }, index (item.id)}
          <button class="row" class:selected={index === selected} role="option" aria-selected={index === selected}
            onclick={() => choose(item)} onpointermove={() => selected = index}>
            {#if listsFiles}
              {@const cut = item.detail.length - item.name.length}
              <FileText size={15}/>
              <span class="name">{#each markParts(item.name, at.filter(i => i >= cut).map(i => i - cut)) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>
              {#if folderOf(item.detail)}<span class="detail">{#each markParts(folderOf(item.detail), at.filter(i => i < cut - 1)) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>{/if}
            {:else if mode === "tags"}
              <Hash size={15}/>
              <span class="name">{#each markParts(item.name, at) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>
              <span class="count">{item.detail}</span>
            {:else}
              <span class="name">{#each markParts(item.name, at) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>
              {#if item.keys}<span class="keys">{#each keyCaps(item.keys, mac) as cap}<kbd>{cap}</kbd>{/each}</span>{/if}
            {/if}
          </button>
        {/each}
      {/if}
    </div>
    {#if listsFiles && ranked.length > MAX_SHOWN}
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
  .count {margin-left:auto;flex:none;font-size:12px;color:var(--muted)}
  .chip {flex:none;padding:2px 9px;border-radius:999px;background:var(--wash);color:var(--accent);font:600 12.5px "Segoe UI",sans-serif;cursor:pointer}
  .chip::before {content:"#"}
  .keys {margin-left:auto;display:flex;gap:4px;flex:none}
  kbd {min-width:22px;padding:2px 6px;border:1px solid var(--line);border-radius:6px;background:var(--desk);color:var(--muted);
    font:11px/1.4 "Segoe UI",sans-serif;text-align:center}
  mark {background:none;color:var(--accent);font-weight:700}
  .row:focus-visible {outline:2px solid var(--accent);outline-offset:-2px}
  footer {padding:8px 18px;border-top:1px solid var(--line);font-size:12px;color:var(--muted);flex:none}
</style>
