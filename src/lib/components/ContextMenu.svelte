<script lang="ts">
  import { tick } from "svelte";
  import { Copy, Scissors, Clipboard, Scan, Search, Undo2, Redo2, FileText, Link2,
    FolderOpen, FilePlus2, ClipboardPaste, Sparkles, ChevronRight, ArrowLeft, MessageSquare, Globe, Columns2 } from "@lucide/svelte";
  import { openUrl } from "@tauri-apps/plugin-opener";
  import { t } from "$lib/i18n";
  import { shortcuts, shortcutText } from "$lib/shortcuts";
  import { aiLookup, assembleUrlByIds, type Provider } from "$lib/stores/aiLookup";
  import { showToast } from "$lib/stores/toast";
  import { copyFileName, copyPath } from "$lib/utils/clipboard";
  import { basename } from "$lib/utils/path";
  import { newDocument, revealInFileManager } from "$lib/tauri/files";

  let { onCustom, canBeside = false, besideShown = false }: {
    onCustom: (selection: string) => void;
    /** A document is in front that another one can stand beside. */
    canBeside?: boolean;
    /** One stands beside it now. */
    besideShown?: boolean;
  } = $props();
  let panel: HTMLDivElement;
  let field = $state<HTMLInputElement | HTMLTextAreaElement | null>(null);
  let article = $state<HTMLElement | null>(null);
  let entry = $state<HTMLElement | null>(null);
  let path = $state("");
  /** The click was on the document, or on the empty space around it. */
  let onPage = $state(false);
  let selected = $state("");
  let provider = $state<Provider | null>(null);
  let previous: HTMLElement | null;
  let x = 0, y = 0, start = 0, end = 0;
  let writable = $derived(field && !field.readOnly && !field.disabled);
  const hook = (name: string) => (window as any)["__mdhero_" + name]?.();

  function close() {
    if (!panel.matches(":popover-open")) return;
    const restore = panel.contains(document.activeElement);
    panel.hidePopover();
    if (restore) previous?.focus({preventScroll:true});
  }

  async function position() {
    await tick();
    panel.style.left = Math.max(8, Math.min(x, innerWidth - panel.offsetWidth - 8)) + "px";
    panel.style.top = Math.max(8, Math.min(y, innerHeight - panel.offsetHeight - 8)) + "px";
    panel.scrollTop = 0;
  }

  async function openMenu(e: MouseEvent) {
    if (e.defaultPrevented || !(e.target instanceof Element)) return;
    // The system's own menu has the spelling suggestions.
    if (e.shiftKey && e.target instanceof HTMLTextAreaElement && e.target.spellcheck) return;
    e.preventDefault();
    if (panel.contains(e.target)) return;
    close();
    previous = document.activeElement as HTMLElement | null;
    field = e.target.closest("textarea,input");
    entry = e.target.closest(".md-content") ? null : e.target.closest("button[data-file-path]");
    path = entry?.dataset.filePath ?? "";
    article = e.target.closest(".md-content,.raw-source,.message-text,details");
    if (!article && !field && !entry && e.target.closest("dialog,.dialog,.modal,.context-panel,.main-panel")) return;
    onPage = !!e.target.closest(".content-main,.beside");
    provider = null;
    start = field?.selectionStart ?? 0;
    end = field?.selectionEnd ?? 0;
    selected = field ? field.value.slice(start,end) : window.getSelection()?.toString() ?? "";
    x = e.clientX; y = e.clientY;
    panel.showPopover();
    await position();
  }

  function keys(e: KeyboardEvent) {
    if (!panel.matches(":popover-open")) return;
    if ((e.key === "Enter" || e.key === " ") && !panel.contains(document.activeElement)) {
      e.preventDefault(); e.stopImmediatePropagation();
      panel.querySelector<HTMLButtonElement>("button:enabled")?.focus();
      return;
    }
    if (!["Escape","ArrowDown","ArrowUp","ArrowLeft","Tab"].includes(e.key)) {
      if (e.key !== "Enter" && e.key !== " ") close();
      return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === "Escape" || e.key === "ArrowLeft") {
      if (provider) { provider = null; void position(); } else close();
      return;
    }
    const buttons = Array.from(panel.querySelectorAll("button:enabled")) as HTMLButtonElement[];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const step = e.key === "ArrowUp" || e.shiftKey ? -1 : 1;
    buttons[i < 0 && step < 0 ? buttons.length-1 : (i+step+buttons.length)%buttons.length]?.focus();
  }

  async function run(action: () => unknown) {
    close();
    try {
      if (field) {
        field.focus({preventScroll:true});
        if (field.selectionStart !== null) field.setSelectionRange(start,end);
      }
      const result = await action();
      if (result === false) showToast($t("common.copyFailed"));
    } catch { showToast($t("common.copyFailed")); }
  }

  async function paste() {
    const target = field;
    const text = await navigator.clipboard.readText();
    if (target === document.activeElement && text) return document.execCommand("insertText",false,text);
  }

  function selectAll() {
    if (field) field.select();
    else if (article) window.getSelection()?.selectAllChildren(article);
  }
</script>

<svelte:window oncontextmenu={openMenu} onkeydowncapture={keys} onblur={close} onresize={close}
  onpointerdowncapture={e => { if (!panel.contains(e.target as Node)) close(); }}
  onwheelcapture={e => { if (!panel.contains(e.target as Node)) close(); }}/>

{#snippet item(icon: typeof Copy, label: string, action: () => unknown, shortcut = "", disabled = false)}
  {@const Icon = icon}
  <button class="dropdown-item" {disabled} onclick={() => run(action)}>
    <Icon size={16}/>{label}{#if shortcut}<kbd>{shortcut}</kbd>{/if}
  </button>
{/snippet}

{#snippet beside()}
  {#if canBeside && onPage}
    <div class="dropdown-separator"></div>
    {@render item(Columns2,$t(besideShown ? "beside.hide" : "beside.title"),() => (window as any).__mdhero_menu("beside"),$shortcuts.beside ? $shortcutText.beside : "")}
  {/if}
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div popover="manual" class="context-panel" bind:this={panel} onmousedown={e => e.preventDefault()}>
  {#if provider}
    {@const current = provider}
    <button class="dropdown-item context-title" onclick={() => { provider = null; position(); }}><ArrowLeft size={16}/>{current.name}</button>
    {#each current.prompts as prompt}
      {@render item(MessageSquare,prompt.name,() => {
        const url = assembleUrlByIds(current.id,prompt.id,selected);
        if (url) return openUrl(url);
      })}
    {:else}
      <div class="context-title">{$t("contextMenu.noPrompts")}</div>
    {/each}
  {:else if path}
    <div class="context-title">{basename(path)}</div>
    {@render item(FolderOpen,$t("menu.open"),() => entry?.click())}
    <div class="dropdown-separator"></div>
    {@render item(FileText,$t("tabbar.copyFileName"),() => copyFileName(path))}
    {@render item(Link2,$t("tabbar.copyPath"),() => copyPath(path))}
    {@render item(FolderOpen,$t("tabbar.openFileLocation"),() => revealInFileManager(path))}
  {:else if field || article}
    {#if writable}
      {@render item(Undo2,$t("menu.undo"),() => hook("undo"),"Ctrl+Z")}
      {@render item(Redo2,$t("menu.redo"),() => hook("redo"),"Ctrl+Y")}
      <div class="dropdown-separator"></div>
      {@render item(Scissors,$t("menu.cut"),() => document.execCommand("cut"),"Ctrl+X",!selected)}
    {/if}
    {@render item(Copy,$t("menu.copy"),() => navigator.clipboard.writeText(selected),"Ctrl+C",!selected)}
    {#if writable}{@render item(Clipboard,$t("menu.paste"),paste,"Ctrl+V")}{/if}
    {@render item(Scan,$t("menu.selectAll"),selectAll,"Ctrl+A")}
    {#if article?.matches(".md-content,.raw-source")}
      {@render item(Search,$t("menu.find"),() => hook("find"),"Ctrl+F")}
      {@render beside()}
      <div class="dropdown-separator"></div>
      {@render item(Globe,$t("contextMenu.searchGoogle"),() => openUrl("https://www.google.com/search?q="+encodeURIComponent(selected)),"",!selected.trim())}
      {#each $aiLookup.providers as p}
        <button class="dropdown-item" disabled={!selected.trim()} onclick={() => { provider = p; position(); }}>
          <Sparkles size={16}/>{$t("contextMenu.ask",{name:p.name})}<span class="end-icon"><ChevronRight size={14}/></span>
        </button>
      {/each}
      {@render item(MessageSquare,$t("contextMenu.customPrompt"),() => onCustom(selected))}
    {/if}
  {:else}
    {@render item(FilePlus2,$t("empty.newDocument"),() => newDocument(),"Ctrl+T")}
    {@render item(FolderOpen,$t("menu.open"),() => hook("open_file"),"Ctrl+O")}
    {@render item(ClipboardPaste,$t("menu.pasteMarkdown"),() => hook("paste"),"Ctrl+Shift+V")}
    {@render beside()}
  {/if}
</div>
