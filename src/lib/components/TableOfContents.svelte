<script lang="ts">
  import { X, ListTree, Link2, Search } from "@lucide/svelte";
  import { scrollToSourceLine, type ViewMode } from "$lib/utils/scroll-sync";
  import { toggleToc, type TocEntry } from "$lib/stores/toc";
  let { mode, overlay, leftSpace, onOpen }: { mode: ViewMode; overlay:boolean; leftSpace:number; onOpen?: (path: string) => void } = $props();

  import { tocEntries, activeHeadingId, tocVisible, setActiveHeading, backlinks, outlineHasContent } from "$lib/stores/toc";
  import {
    settings,
    clampTocWidth,
    maxTocWidthFor,
    DEFAULT_TOC_WIDTH,
    MIN_TOC_WIDTH,
  } from "$lib/stores/settings";
  import { chromeTop } from "$lib/utils/layout";
  import PanelResizer from "./PanelResizer.svelte";
  import { t, locale } from "$lib/i18n";
  import { document as docStore } from "$lib/stores/document";

  /** The width the ToC shares with the document: the window, less the side
   *  tabs panel when there is one. */
  function availableWidth(): number {
    return window.innerWidth - (overlay ? 0 : leftSpace);
  }

  function scrollToHeading({id,line}: TocEntry) {
    if (overlay) toggleToc();
    if (mode !== "viewer" && line !== undefined) {
      setActiveHeading(id);
      const ta = document.querySelector<HTMLTextAreaElement>("textarea.editor");
      if (ta && mode === "editor") {
        let pos = 0;
        for (let i=0;i<line;i++) {
          const end = ta.value.indexOf("\n",pos);
          if (end < 0) break;
          pos = end+1;
        }
        ta.focus({preventScroll:true});
        ta.setSelectionRange(pos,pos);
      }
      scrollToSourceLine(mode,line);
      return;
    }
    setActiveHeading(id);
    const el = document.querySelector<HTMLElement>("article.md-content #" + CSS.escape(id));
    if (el) {
      const offset = chromeTop() + 12;
      const y = el.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  }

  // Search in the headings: the list narrows as you type, Enter goes to the
  // first match, Escape empties the box. Letters are compared the way the
  // interface language does it, so "ı" and "I" meet in Turkish.
  let query = $state("");
  const fold = (text: string) => text.toLocaleLowerCase($locale);
  const shown = $derived.by(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    if (!words.length) return $tocEntries;
    return $tocEntries.filter((entry) => { const text = fold(entry.text); return words.every((word) => text.includes(word)); });
  });
  // Another document has other headings: start it with an empty box.
  $effect(() => { void $docStore.filePath; query = ""; });
  function searchKey(event: KeyboardEvent) {
    if (event.key === "Enter" && shown.length) { event.preventDefault(); scrollToHeading(shown[0]); }
    else if (event.key === "Escape" && query) { event.stopPropagation(); query = ""; }
  }

  function getIndent(level: number): string {
    return `${(level - 1) * 12}px`;
  }
</script>

{#if $tocVisible && $outlineHasContent}
  <aside class="toc-sidebar">
    <div class="toc-header">
      <ListTree size={16}/><span>{$t("workspace.outline")}</span>
      <button data-tip={$t("common.close")} aria-label={$t("common.close")} onclick={toggleToc}><X size={16}/></button>
    </div>
    {#if $tocEntries.length > 1}
      <label class="toc-search">
        <Search size={14}/>
        <input type="search" bind:value={query} onkeydown={searchKey} placeholder={$t("toc.filter")} aria-label={$t("toc.filter")} spellcheck="false"/>
      </label>
    {/if}
    <nav class="toc-nav">
      {#if query.trim() && !shown.length}<p class="toc-none">{$t("toc.noMatch")}</p>{/if}
      {#each shown as entry (entry.id)}
        <button
          onclick={() => scrollToHeading(entry)}
          class="toc-item" data-tip={entry.text} aria-current={$activeHeadingId === entry.id ? "location" : undefined}
          class:active={$activeHeadingId === entry.id}
          style="padding-left: calc(12px + {query.trim() ? "0px" : getIndent(entry.level)})"
        >
          {entry.text}
        </button>
      {/each}
    </nav>
    {#if $backlinks.length > 0}
      <div class="toc-header backlinks-header">
        <Link2 size={16}/><span>{$t("workspace.backlinks")}</span><span class="count">{$backlinks.length}</span>
      </div>
      <nav class="toc-nav" aria-label={$t("workspace.backlinks")}>
        {#each $backlinks as link (link.path)}
          <button class="toc-item backlink" data-tip={link.path}
            onclick={() => { if (overlay) toggleToc(); onOpen?.(link.path); }}>
            {link.label}{#if link.folder}<small>{link.folder}</small>{/if}
          </button>
        {/each}
      </nav>
    {/if}
  </aside>

  <PanelResizer
    fromRight
    width={$settings.tocWidth}
    min={MIN_TOC_WIDTH}
    defaultWidth={DEFAULT_TOC_WIDTH}
    clampWidth={(value) => clampTocWidth(value, availableWidth())}
    maxWidth={() => maxTocWidthFor(availableWidth())}
    cssVar="--toc-w"
    resizingClass="toc-resizing"
    label={$t('toc.resize')}
    left="calc(100% - var(--toc-w, 240px) - 3px)"
    top="calc(var(--chrome-top, 88px) + 8px)"
    bottom="calc(var(--status-h, 0px) + 8px)"
    zIndex={17}
    onCommit={(width) => settings.update((s) => ({ ...s, tocWidth: width }))}
  />
{/if}

<style>
  /* A card inset 8px on every side of its `--toc-w` column, so it never sits
     flush against the side tabs panel and the document keeps its padding. It
     ends 8px above the status bar (`--status-h`, published by StatusBar). */
  .toc-sidebar {
    position: fixed;
    right: 0;
    top: var(--chrome-top);
    bottom: 0;
    width: var(--toc-w, 240px);
    background: #fafafa;
    border: 1px solid #e5e5e5;
    border-radius: 10px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.06);
    overflow-y: auto;
    z-index: 14;
  }

  :global(html.dark) .toc-sidebar {
    background: #1c1c1e;
    border-color: #2c2c2e;
    box-shadow: 0 2px 12px rgba(0,0,0,0.3);
  }

  .toc-header button {margin-left:auto;cursor:pointer}
  .toc-header {
    display:flex; align-items:center; gap:8px;
    padding: 12px 16px 8px;
    font-size: 11px;
    font-weight: 600;
    color: #aeaeb2;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .toc-nav {
    padding: 0 8px 16px;
  }
  .toc-search {display:flex; align-items:center; gap:7px; margin:0 12px 8px; padding:5px 9px; border:1px solid var(--line); border-radius:7px; color:var(--muted); background:var(--paper)}
  .toc-search:focus-within {border-color:var(--accent)}
  .toc-search input {flex:1; min-width:0; border:0; outline:0; background:none; color:var(--ink); font-size:12.5px; padding:0}
  .toc-none {margin:4px 12px; font-size:12.5px; color:var(--muted)}

  .toc-item {
    display: block;
    width: 100%;
    text-align: left;
    padding: 4px 12px;
    font-size: 13px;
    color: #636366;
    background: none;
    border: none;
    border-left: 2px solid transparent;
    border-radius: 0;
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    transition: color 0.15s, border-color 0.15s;
    line-height: 1.6;
  }

  :global(html.dark) .toc-item {
    color: #8e8e93;
  }

  .toc-item:hover {
    color: #1c1c1e;
  }

  :global(html.dark) .toc-item:hover {
    color: #e5e5e7;
  }

  .toc-item.active {
    color: var(--accent);
    border-left-color: var(--accent);
    border-left-width: 3px;
    font-weight: 500;
    background: rgba(69, 148, 117, 0.06);
    border-radius: 0 4px 4px 0;
  }

  :global(html.dark) .toc-item.active {
    color: var(--accent);
    border-left-color: var(--accent);
    background: rgba(69, 148, 117, 0.08);
  }

  .backlinks-header {border-top:1px solid var(--line); margin-top:-6px; padding-top:14px}
  .backlinks-header .count {margin-left:auto; font-weight:500; letter-spacing:0}
  .toc-nav:first-of-type:empty {padding:0}
  .backlink small {margin-left:8px; font-size:11px; opacity:.65}

  @media print {
    .toc-sidebar { display: none !important; }
  }
</style>
