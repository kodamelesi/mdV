<script lang="ts">
  import { onMount, tick } from "svelte";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import {
    Menu, X, Files, PenLine, PanelsTopLeft, AppWindow, Info, Settings, LogOut, FolderPlus,
    FilePlus2, FolderOpen, Save, SaveAll, Printer, PanelTopClose, CopyX,
    ClipboardPaste, Undo2, Redo2, Scissors, Copy, Clipboard, Scan, Search,
    SunMoon, Focus, Maximize, Minimize, Minus, Square, FolderTree, ListTree,
    RefreshCw, ChevronRight, Link2, Check, Waypoints, Sparkles, FolderSearch, Keyboard, FileCode2, FileSearch, SquareTerminal, PencilLine, History, CalendarDays, NotebookPen, ListChecks, Columns2, FileType2, LayoutTemplate, Hash, Table, AlignHorizontalSpaceAround
  } from "@lucide/svelte";
  import { t, type MessageKey } from "$lib/i18n";
  import { tabStore } from "$lib/stores/tabs";
  import { newDocument } from "$lib/tauri/files";
  import { treeOpen, treeRoot } from "$lib/stores/workspace";
  import { tocVisible, outlineHasContent } from "$lib/stores/toc";
  import { shortcuts } from "$lib/shortcuts";
  import { showToast } from "$lib/stores/toast";
  import mark from "$lib/assets/mark.svg";

  type Action = () => unknown;
  type Item = {
    label: MessageKey; icon: typeof Files; run: Action;
    keys?: string; disabled?: boolean; divider?: boolean; checked?: boolean;
  };
  let { onOpen, onUrl, onPaste, onSave, onOpenSettings, showTree, showOutline,
    closeOthers, dirty, isEditing, hasDocument, logo = "" }: {
    /** The app's mark, when it is the button that opens the menu. */
    logo?: string;
    onOpen: Action; onUrl: Action; onPaste: Action; onSave: Action; onOpenSettings: Action;
    showTree: Action; showOutline: Action; closeOthers: Action;
    dirty: boolean; isEditing: boolean; hasDocument: boolean;
  } = $props();

  const app = getCurrentWindow();
  const { tabs } = tabStore;
  let visible = $state(false);
  let keyboard = $state(false);
  let section = $state(0);
  let trigger: HTMLButtonElement;
  let panel = $state<HTMLDivElement>();
  let fullscreen = $state(false);
  let maximized = $state(false);
  let previous: HTMLElement | null = null;
  let range: Range | null = null;

  // Use the same guarded command handlers as the desktop accelerators.
  type Command = "save_as" | "print" | "close_tab" | "close_all_tabs" | "undo" | "redo" |
    "find" | "folder_search" | "export_html" | "shortcuts" | "toggle_theme" | "zen" | "graph" | "whats_new" | "about" | "check_updates" | "quit" | "palette" | "quick_open";
  /** A command by its id, as the page's `menuCommand` knows it. */
  function menu(id: string): Action {
    return () => (window as unknown as { __mdhero_menu: (id: string) => void }).__mdhero_menu(id);
  }
  function command(name: Command): Action {
    return () => (window as unknown as Record<string, Action>)["__mdhero_" + name]();
  }
  async function edit(action: "copy" | "cut" | "paste" | "selectAll") {
    const editor = document.querySelector<HTMLTextAreaElement>("textarea.editor");
    if (editor) editor.focus({preventScroll:true});
    if (action === "paste" && editor) {
      const text = await navigator.clipboard.readText();
      if (text && editor.isConnected && document.activeElement === editor)
        document.execCommand("insertText", false, text);
    } else if (action === "selectAll" && !editor) {
      const article = document.querySelector("article.md-content, .raw-source");
      if (article) window.getSelection()?.selectAllChildren(article);
    } else {
      document.execCommand(action);
    }
  }

  const groups = [
    { label:"menu.file", icon:Files }, { label:"menu.edit", icon:PenLine },
    { label:"menu.view", icon:PanelsTopLeft }, { label:"menu.window", icon:AppWindow },
    { label:"workspace.help", icon:Info }
  ] as const;
  const commands = $derived<Item[][]>([
    [
      {label:"empty.newDocument",icon:FilePlus2,keys:$shortcuts.new_document,run:()=>newDocument()},
      {label:"empty.openFile",icon:FolderOpen,keys:$shortcuts.open,run:onOpen},
      {label:"workspace.folder",icon:FolderPlus,keys:$shortcuts.open_folder,run:menu("open_folder")},
      {label:"quickOpen.title",icon:FileSearch,keys:$shortcuts.quick_open,run:command("quick_open")},
      {label:"empty.openUrl",icon:Link2,run:onUrl},
      {label:"notes.dailyNote",icon:NotebookPen,keys:$shortcuts.daily_note,run:menu("daily_note"),divider:true},
      {label:"calendar.title",icon:CalendarDays,keys:$shortcuts.calendar,run:menu("calendar")},
      {label:"notes.fromTemplate",icon:LayoutTemplate,keys:$shortcuts.from_template,run:menu("from_template")},
      {label:"menu.pasteMarkdown",icon:ClipboardPaste,keys:$shortcuts.paste_md,run:onPaste},
      {label:"common.save",icon:Save,keys:$shortcuts.save,run:onSave,disabled:!dirty,divider:true},
      {label:"menu.saveAs",icon:SaveAll,keys:$shortcuts.save_as,run:command("save_as"),disabled:!hasDocument},
      {label:"rename.title",icon:PencilLine,keys:$shortcuts.rename,run:menu("rename"),disabled:!hasDocument},
      {label:"history.title",icon:History,keys:$shortcuts.history,run:menu("history"),disabled:!hasDocument},
      {label:"menu.exportHtml",icon:FileCode2,keys:$shortcuts.export_html,run:command("export_html"),disabled:!hasDocument || isEditing},
      {label:"menu.exportDocx",icon:FileType2,keys:$shortcuts.export_docx,run:menu("export_docx"),disabled:!hasDocument || isEditing},
      {label:"menu.print",icon:Printer,keys:$shortcuts.print,run:command("print"),disabled:!hasDocument || isEditing},
      {label:"menu.closeTab",icon:PanelTopClose,keys:$shortcuts.close_tab,run:command("close_tab"),disabled:!hasDocument,divider:true},
      {label:"menu.closeAllTabs",icon:CopyX,run:command("close_all_tabs"),disabled:!$tabs.length}
    ],[
      {label:"menu.undo",icon:Undo2,keys:"Ctrl+Z",run:command("undo"),disabled:!isEditing},
      {label:"menu.redo",icon:Redo2,keys:"Ctrl+Y",run:command("redo"),disabled:!isEditing},
      {label:"menu.cut",icon:Scissors,keys:"Ctrl+X",run:()=>edit("cut"),disabled:!isEditing,divider:true},
      {label:"menu.copy",icon:Copy,keys:"Ctrl+C",run:()=>edit("copy"),disabled:!hasDocument},
      {label:"menu.paste",icon:Clipboard,keys:"Ctrl+V",run:()=>edit("paste"),disabled:!isEditing},
      {label:"menu.selectAll",icon:Scan,keys:"Ctrl+A",run:()=>edit("selectAll"),disabled:!hasDocument},
      {label:"table.insert",icon:Table,keys:$shortcuts.table_insert,run:menu("table_insert"),disabled:!isEditing,divider:true},
      {label:"table.format",icon:AlignHorizontalSpaceAround,keys:$shortcuts.table_format,run:menu("table_format"),disabled:!isEditing},
      {label:"menu.find",icon:Search,keys:$shortcuts.find,run:command("find"),disabled:!hasDocument,divider:true},
      {label:"folderSearch.title",icon:FolderSearch,keys:$shortcuts.folder_search,run:command("folder_search")}
    ],[
      {label:"workspace.files",icon:FolderTree,keys:$shortcuts.files,run:showTree,checked:$treeOpen,disabled:!hasDocument && !$treeRoot},
      {label:"workspace.outline",icon:ListTree,keys:$shortcuts.outline,run:showOutline,checked:$tocVisible,disabled:!hasDocument || !$outlineHasContent},
      {label:"graph.title",icon:Waypoints,keys:$shortcuts.graph,run:command("graph")},
      {label:"tags.title",icon:Hash,keys:$shortcuts.tags,run:menu("tags")},
      {label:"tasks.title",icon:ListChecks,keys:$shortcuts.tasks,run:menu("tasks")},
      {label:"beside.title",icon:Columns2,keys:$shortcuts.beside,run:menu("beside"),disabled:!hasDocument},
      {label:"menu.toggleTheme",icon:SunMoon,keys:$shortcuts.toggle_theme,run:command("toggle_theme"),divider:true},
      {label:"menu.zenMode",icon:Focus,keys:$shortcuts.zen,run:command("zen"),disabled:!hasDocument},
      {label:fullscreen?"workspace.exitFull":"menu.fullscreen",icon:fullscreen?Minimize:Maximize,run:()=>app.setFullscreen(!fullscreen)}
    ],[
      {label:"menu.minimize",icon:Minus,run:()=>app.minimize()},
      {label:maximized?"workspace.restore":"menu.maximize",icon:Square,run:()=>app.toggleMaximize()},
      {label:"common.close",icon:X,run:()=>app.close(),divider:true}
    ],[
      {label:"palette.title",icon:SquareTerminal,keys:$shortcuts.palette,run:command("palette")},
      {label:"shortcuts.title",icon:Keyboard,keys:$shortcuts.shortcuts,run:command("shortcuts")},
      {label:"whatsNew.title",icon:Sparkles,run:command("whats_new")},
      {label:"menu.about",icon:Info,run:command("about")},
      {label:"menu.checkUpdates",icon:RefreshCw,run:command("check_updates")}
    ]
  ]);

  function dismiss(restore = false) {
    clearTimeout(hover);
    visible = false;
    if (restore) (previous?.isConnected ? previous : trigger).focus({preventScroll:true});
  }
  async function toggle(event:MouseEvent) {
    if (visible) { dismiss(true); return; }
    closeOthers();
    previous = document.activeElement as HTMLElement;
    const selection = window.getSelection();
    range = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0).cloneRange() : null;
    section = 0;
    visible = true;
    void app.isFullscreen().then(v=>fullscreen=v);
    void app.isMaximized().then(v=>maximized=v);
    await tick();
    if (!visible) return;
    keyboard = event.detail === 0;
    panel?.querySelector<HTMLButtonElement>(".category")?.focus({preventScroll:true});
  }
  async function execute(run:Action) {
    dismiss(true);
    const editor = document.querySelector<HTMLTextAreaElement>("textarea.editor");
    if (section === 1 && editor) editor.focus({preventScroll:true});
    else if (range && range.commonAncestorContainer.isConnected) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    try { await run(); } catch { showToast($t("common.copyFailed")); }
  }
  // A diagonal pointer path from the rail to a command crosses other rows.
  // Switch only when the pointer actually rests on one of them.
  let hover: ReturnType<typeof setTimeout>;
  function preview(event:PointerEvent,index:number) {
    if (event.pointerType !== "mouse") return;
    clearTimeout(hover);
    hover = setTimeout(()=>choose(index),160);
  }
  function choose(index:number) {
    clearTimeout(hover);
    section=index;
    panel?.querySelector(".commands")?.scrollTo(0,0);
  }
  function keydown(event:KeyboardEvent) {
    if (!visible || !panel) return;
    const key = event.key;
    if (key === "Escape") {
      event.stopImmediatePropagation();
      event.preventDefault();
      dismiss(true);
      return;
    }
    if (key === "Tab") keyboard = true;
    if (event.ctrlKey || event.altKey || event.metaKey) {dismiss(true);return;}
    if (!["ArrowDown","ArrowUp","ArrowLeft","ArrowRight","Home","End"].includes(key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    keyboard = true;
    const inCommands = !!panel.querySelector(".commands :focus");
    const right = key === "ArrowRight" || (inCommands && key !== "ArrowLeft");
    const buttons = Array.from(panel.querySelectorAll<HTMLButtonElement>(right ? ".commands button:enabled" : ".rail button"));
    if (!buttons.length) return;
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let next = key==="End" ? buttons.length-1 : key==="ArrowLeft" ? section : 0;
    if (key==="ArrowUp" || key==="ArrowDown") next=(current + (key==="ArrowUp" ? -1 : 1) + buttons.length)%buttons.length;
    buttons[next].focus();
    if (!right && next < groups.length) choose(next);
  }
  onMount(()=>{
    function outside(event:Event) {
      if (visible && event.target instanceof Node && !panel?.contains(event.target) && !trigger.contains(event.target)) dismiss();
    }
    window.addEventListener("keydown",keydown,true);
    window.addEventListener("pointerdown",outside,true);
    window.addEventListener("focusin",outside,true);
    return ()=>{
      clearTimeout(hover);
      window.removeEventListener("keydown",keydown,true);
      window.removeEventListener("pointerdown",outside,true);
      window.removeEventListener("focusin",outside,true);
    };
  });
  // The panel is as tall as its longest section needs, so that no section
  // scrolls while the window has the room: 36px a command, 13px a divider,
  // 20px of padding and the panel's own border.
  const tallest = $derived(Math.max(...commands.map((list) => list.length * 36 + list.filter((item) => item.divider).length * 13)) + 22);
</script>

<svelte:window onblur={()=>dismiss()}/>
<button bind:this={trigger} class="main-menu" class:logo={!!logo} class:opened={visible} data-tip={visible ? undefined : $t("workspace.menu")} aria-label={$t("workspace.menu")}
  aria-haspopup="dialog" aria-expanded={visible} onmousedown={e=>e.preventDefault()} onclick={toggle}>
  {#if logo}<img src={logo} alt="" width="30" height="30"/>{:else if visible}<X size={18}/>{:else}<Menu size={18}/>{/if}
</button>
{#if visible}
  <div bind:this={panel} class="main-panel" class:keyboard style:--menu-h={tallest+"px"} role="dialog" aria-label={$t("workspace.menu")} data-tauri-drag-region="false">
    <div class="rail">
      <div class="identity"><img src={mark} alt="" width="27" height="27"/> MDViewer</div>
      {#each groups as group,i}
        <button class="category" class:chosen={section===i} aria-pressed={section===i}
          onclick={()=>choose(i)} onpointerenter={e=>preview(e,i)} onpointerleave={()=>clearTimeout(hover)}>
          <group.icon size={16}/>{$t(group.label)}
          {#if section===i}<ChevronRight size={14} class="arrow"/>{/if}
        </button>
      {/each}
      <div class="spacer"></div>
      <button onclick={()=>execute(onOpenSettings)}><Settings size={16}/>{$t("toolbar.settingsAria")}</button>
      <button class="quit" onclick={()=>execute(command("quit"))}><LogOut size={16}/>{$t("workspace.exit")}</button>
    </div>
    <div class="commands">
      {#each commands[section] as item (item.label)}
        {#if item.divider}<hr/>{/if}
        <button disabled={item.disabled} onclick={()=>execute(item.run)}>
          <item.icon size={16}/><span>{$t(item.label)}</span>
          {#if item.keys}<kbd>{item.keys}</kbd>{:else if item.checked}<Check size={15}/>{/if}
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  button {display:flex;align-items:center;gap:10px;padding:0 11px;min-height:35px;width:100%;border-radius:8px;color:inherit;font-weight:500;text-align:left;cursor:pointer;transition:background .12s}
  button :global(svg) {flex:none}
  .main-menu {justify-content:center;width:31px;min-height:31px;margin-right:2px;padding:0;flex:none}
  .main-menu.logo {width:38px;min-height:36px;margin-right:4px}
  .main-menu.logo img {-webkit-user-drag:none}
  .main-menu:hover,.main-menu.opened {background:color-mix(in srgb,currentColor 13%,transparent)}
  .main-panel {position:absolute;top:calc(100% + 5px);left:8px;display:grid;grid-template-columns:145px minmax(0,1fr);width:min(466px,calc(100vw - 16px));height:min(max(372px,var(--menu-h)),calc(100dvh - 60px));overflow:hidden;background:var(--paper);border:1px solid var(--line);color:var(--ink);border-radius:16px;box-shadow:0 16px 48px #08282026,0 3px 9px #08282010;font:13px "Segoe UI",sans-serif;z-index:3}
  :global(html.dark) .main-panel {box-shadow:0 18px 48px #0007}
  .main-panel:not(.keyboard) button:focus-visible {outline:none}
  .rail,.commands {overflow-y:auto;min-height:0;padding:10px}
  .rail {display:flex;flex-direction:column;gap:3px;background:var(--desk);border-right:1px solid var(--line)}
  .identity {display:flex;align-items:center;gap:7px;padding:6px 4px 12px;font:bold 16px Georgia,serif;letter-spacing:-.5px}
  .rail button {flex-shrink:0}
  .rail :global(.arrow) {margin-left:auto}
  .rail button.chosen {background:#1b5446;color:white}
  :global(html.dark) .rail button.chosen {background:var(--wash);color:var(--accent)}
  .spacer {flex:1;min-height:6px;border-bottom:1px solid var(--line);margin:0 5px 4px}
  .commands button {min-height:36px}
  .commands span {flex:1}
  .commands :global(svg) {color:var(--accent)}
  button:disabled {opacity:.43;cursor:default}
  .commands button:hover:enabled,.rail button:hover:not(.chosen) {background:var(--wash);color:var(--accent)}
  .rail .quit:hover:not(.chosen) {color:var(--rust)}
  kbd {font:11px Consolas,monospace;color:var(--muted);white-space:nowrap}
  hr {border-color:var(--line);margin:6px 10px}
  @media(max-width:500px) {
    .main-panel {grid-template-columns:125px minmax(0,1fr)}
    .rail,.commands {padding:6px}
    button {padding:0 7px;gap:7px}
    kbd {display:none}
    .main-menu {width:25px}
  }
  @media print {.main-panel,.main-menu {display:none}}
</style>
