<script lang="ts">
  import { onMount } from "svelte";
  import { FileText, ListChecks, RefreshCw, Search } from "@lucide/svelte";
  import { t } from "$lib/i18n";
  import { graphRoot } from "$lib/tauri/links";
  import { listTasks, type FolderTask } from "$lib/tauri/tasks";
  import { stripVerbatimPrefix } from "$lib/utils/path";
  import { fold } from "$lib/utils/folder-search";
  import { plainInline } from "$lib/utils/plain-inline";

  // The tasks of every document in the folder, as the page of its own tab:
  // it reads the folder each time the tab comes to the front.
  let { currentPath, onOpen, onToggle }: {
    /** The document on screen before: it picks the folder. */
    currentPath: string;
    onOpen: (path: string, line: number) => void;
    /** Tick the task in its document. True when that was done. */
    onToggle: (task: FolderTask) => Promise<boolean>;
  } = $props();

  let alive = true;
  let root = $state("");
  let status = $state<"loading" | "ready" | "noFolder" | "failed">("loading");
  let tasks = $state<FolderTask[]>([]);
  let truncated = $state(false);
  let query = $state("");
  let showDone = $state(false);
  let busy = false;
  /** Ticked here since the folder was read: they stay in sight, to be put back. */
  let ticked = $state<string[]>([]);

  const id = (task: FolderTask) => `${task.path}\n${task.line}`;
  const open = $derived(tasks.filter((task) => task.state !== "done").length);
  const shown = $derived.by(() => {
    const wanted = fold(query.trim());
    return tasks.filter((task) => (showDone || task.state !== "done" || ticked.includes(id(task)))
      && (!wanted || fold(task.text).includes(wanted) || fold(task.rel_path).includes(wanted)));
  });
  const groups = $derived.by(() => {
    const byPath = new Map<string, FolderTask[]>();
    for (const task of shown) byPath.set(task.path, [...(byPath.get(task.path) ?? []), task]);
    return [...byPath.values()];
  });

  onMount(() => {
    void load();
    return () => (alive = false);
  });

  async function load() {
    root = graphRoot(currentPath);
    if (!root) { status = "noFolder"; return; }
    try {
      const found = await listTasks(root);
      if (!alive) return;
      tasks = found.tasks;
      truncated = found.truncated;
      ticked = [];
      status = "ready";
    } catch {
      if (alive) status = "failed";
    }
  }

  async function toggle(e: MouseEvent, task: FolderTask) {
    // The box shows what the document says, so it changes when that has.
    e.preventDefault();
    if (busy) return;
    busy = true;
    const done = await onToggle(task);
    busy = false;
    if (!alive) return;
    if (!done) { void load(); return; }
    task.state = task.state === "done" ? "open" : "done";
    if (!ticked.includes(id(task))) ticked = [...ticked, id(task)];
  }

  const folderOf = (task: FolderTask) => {
    const rel = task.rel_path.replaceAll("\\", "/");
    return rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "";
  };
</script>

<svelte:window onfocus={() => { if (!busy) void load(); }}/>

<section class="tasks" aria-label={$t("tasks.title")}>
  <header>
    <div class="heading">
      <h2>{$t("tasks.title")}</h2>
      {#if root}
        <p data-tip={stripVerbatimPrefix(root)}>
          <span class="folder">{stripVerbatimPrefix(root)}</span>
          {#if status === "ready"}<span class="count">{$t("tasks.count", { open, done: tasks.length - open })}</span>{/if}
        </p>
      {/if}
    </div>
    {#if status === "ready" && tasks.length}
      <button class="done" aria-pressed={showDone} onclick={() => (showDone = !showDone)}>{$t("tasks.showDone")}</button>
      <label class="search">
        <Search size={15}/>
        <input type="search" bind:value={query} placeholder={$t("tasks.filter")} aria-label={$t("tasks.filter")} spellcheck="false"/>
      </label>
    {/if}
    {#if root}
      <button class="tool" onclick={load} data-tip={$t("graph.refresh")} aria-label={$t("graph.refresh")}><RefreshCw size={16}/></button>
    {/if}
  </header>
  <div class="list">
    {#if groups.length}
      {#each groups as group (group[0].path)}
        <section>
          <h3 data-tip={stripVerbatimPrefix(group[0].path)}>
            <FileText size={14}/><button onclick={() => onOpen(group[0].path, 0)}>{group[0].name.replace(/\.[^.]+$/, "")}</button>
            <span class="where">{folderOf(group[0])}</span><span class="n">{group.length}</span>
          </h3>
          {#each group as task (task.line)}
            <div class="task" class:finished={task.state === "done"}>
              <input type="checkbox" checked={task.state === "done"} indeterminate={task.state === "doing"}
                aria-label={plainInline(task.text)} onclick={(e) => toggle(e, task)}/>
              <button onclick={() => onOpen(task.path, task.line)}>{plainInline(task.text)}</button>
              {#if task.state === "doing"}<span class="doing">{$t("tasks.doing")}</span>{/if}
            </div>
          {/each}
        </section>
      {/each}
    {:else}
      <div class="message" role="status">
        {#if status === "ready"}<ListChecks size={26}/>{/if}
        <p>{status === "noFolder" ? $t("folderSearch.noFolder") : status === "failed" ? $t("folderSearch.failed") : status === "loading" ? $t("folderSearch.searching")
          : !tasks.length ? $t("tasks.none") : query.trim() ? $t("quickPick.none") : $t("tasks.allDone")}</p>
      </div>
    {/if}
  </div>
  {#if truncated}<footer>{$t("folderSearch.truncated")}</footer>{/if}
</section>

<style>
  .tasks {display:flex;flex-direction:column;height:calc(100dvh - var(--chrome-top));overflow:hidden;background:var(--paper);color:var(--ink)}
  header {display:flex;align-items:center;gap:8px;padding:14px 14px 12px 20px;border-bottom:1px solid var(--line)}
  .heading {flex:1;min-width:0}
  h2 {font:23px/1.2 Georgia,serif;margin:0}
  header p {display:flex;gap:10px;margin:2px 0 0;font-size:12px;color:var(--muted)}
  .folder {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .count {flex:none;color:var(--accent);font-weight:500}
  .done {flex:none;height:32px;padding:0 12px;border:1px solid var(--line);border-radius:9px;color:var(--muted);font:500 12.5px "Segoe UI",sans-serif;cursor:pointer}
  .done:hover {color:var(--accent)}
  .done[aria-pressed="true"] {background:var(--wash);border-color:var(--accent);color:var(--accent)}
  .search {display:flex;align-items:center;gap:7px;width:210px;padding:0 10px;height:32px;border:1px solid var(--line);
    border-radius:9px;background:var(--desk);color:var(--muted);transition:border-color .12s}
  .search:focus-within {border-color:var(--accent)}
  .search input {flex:1;min-width:0;border:none;outline:none;background:none;color:var(--ink);font:13px "Segoe UI",sans-serif}
  .search input::placeholder {color:var(--muted)}
  .search input::-webkit-search-cancel-button {display:none}
  .tool {display:flex;padding:7px;color:var(--muted);border-radius:9px;cursor:pointer}
  .tool:hover {background:var(--wash);color:var(--accent)}
  .list {flex:1;min-height:0;overflow-y:auto;padding:8px 20px 28px}
  .list > section {max-width:860px;margin:14px auto 0}
  h3 {display:flex;align-items:center;gap:7px;margin:0;padding:5px 8px;font-size:13px;font-weight:600}
  h3 :global(svg) {flex:none;color:var(--accent)}
  h3 button {font:inherit;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  h3 button:hover {color:var(--accent)}
  .where {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:400;font-size:12px;color:var(--muted)}
  .n {flex:none;font-weight:500;font-size:11px;color:var(--muted)}
  .task {display:flex;align-items:flex-start;gap:11px;padding:0 8px;border-radius:9px;font-size:14px;line-height:1.5}
  .task:hover {background:var(--wash)}
  .task input {flex:none;width:15px;height:15px;margin:9.5px 0 0;accent-color:var(--accent);cursor:pointer}
  .task button {flex:1;min-width:0;padding:6px 0;text-align:left;cursor:pointer;overflow-wrap:anywhere;font:inherit;color:inherit}
  .finished button {color:var(--muted);text-decoration:line-through}
  .doing {flex:none;margin-top:7px;padding:1px 8px;border-radius:20px;background:var(--wash);color:var(--accent);font-size:11px;font-weight:600}
  .message {height:80%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:0 15%;text-align:center;color:var(--muted);font-size:14px;line-height:1.6}
  .message p {margin:0}
  button:focus-visible, .task input:focus-visible {outline:2px solid var(--accent);outline-offset:1px}
  footer {padding:9px 20px;border-top:1px solid var(--line);font-size:12px;color:var(--rust)}
</style>
