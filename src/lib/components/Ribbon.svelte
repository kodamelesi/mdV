<script lang="ts">
  // The strip of icons down the left edge of the window: the places one goes
  // to all day (Files, search, the graph, tags, today's note) one click away,
  // with Settings at the bottom. Each button runs the same command as its
  // entry in the main menu, so the two can never disagree.
  import { FolderTree, FolderSearch, Waypoints, Hash, ListChecks, NotebookPen, CalendarDays, Settings } from "@lucide/svelte";
  import { t, type MessageKey } from "$lib/i18n";
  import { shortcuts, shortcutText, type CommandId } from "$lib/shortcuts";
  import { treeOpen } from "$lib/stores/workspace";

  let { canFiles = false, filesShown = false }: {
    /** There is something for Files to show: a document, or a chosen folder. */
    canFiles?: boolean;
    /** Files is on screen right now. */
    filesShown?: boolean;
  } = $props();

  const run = (id: string) => () =>
    (window as unknown as { __mdhero_menu: (id: string) => void }).__mdhero_menu(id);
  /** The name, with its keys when it has any. */
  const tip = (label: MessageKey, id: CommandId) => ($shortcuts[id] ? `${$t(label)} (${$shortcutText[id]})` : $t(label));
</script>

<nav class="ribbon" aria-label={$t("workspace.ribbon")}>
  <button class="tree-toggle" class:active={filesShown} aria-expanded={$treeOpen} disabled={!canFiles}
    onclick={run("files")} data-tip-side="right" data-tip={tip("workspace.files", "files")} aria-label={$t("workspace.files")}>
    <FolderTree size={18}/>
  </button>
  <button onclick={run("folder_search")} data-tip-side="right" data-tip={tip("folderSearch.title", "folder_search")} aria-label={$t("folderSearch.title")}>
    <FolderSearch size={18}/>
  </button>
  <button onclick={run("graph")} data-tip-side="right" data-tip={tip("graph.title", "graph")} aria-label={$t("graph.title")}>
    <Waypoints size={18}/>
  </button>
  <button onclick={run("tags")} data-tip-side="right" data-tip={tip("tags.title", "tags")} aria-label={$t("tags.title")}>
    <Hash size={18}/>
  </button>
  <button onclick={run("tasks")} data-tip-side="right" data-tip={tip("tasks.title", "tasks")} aria-label={$t("tasks.title")}>
    <ListChecks size={18}/>
  </button>
  <button onclick={run("daily_note")} data-tip-side="right" data-tip={tip("notes.dailyNote", "daily_note")} aria-label={$t("notes.dailyNote")}>
    <NotebookPen size={18}/>
  </button>
  <button onclick={run("calendar")} data-tip-side="right" data-tip={tip("calendar.title", "calendar")} aria-label={$t("calendar.title")}>
    <CalendarDays size={18}/>
  </button>
  <span class="space"></span>
  <button onclick={run("settings")} data-tip-side="right" data-tip={tip("settings.title", "settings")} aria-label={$t("settings.title")}>
    <Settings size={18}/>
  </button>
</nav>

<style>
  .ribbon {position:fixed;left:0;top:var(--chrome-top);bottom:0;width:var(--ribbon-w);z-index:16;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;background:var(--desk);color:var(--muted);border-right:1px solid var(--line);user-select:none}
  button {width:32px;height:32px;display:grid;place-items:center;flex:none;border-radius:7px;cursor:pointer;color:inherit;transition:background .12s,color .12s}
  button:hover:enabled,button.active {background:var(--wash);color:var(--accent)}
  button:disabled {opacity:.38;cursor:default}
  .space {flex:1}
  @media print {.ribbon{display:none}}
</style>
