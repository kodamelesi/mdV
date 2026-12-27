<script lang="ts">
  import Mark from "mark.js";
  import {
    searchQuery,
    searchActiveIndex,
    searchTotal,
    resetSearch,
  } from "$lib/stores/search";
  import { cycleIndex } from "$lib/utils/text-search";
  import { t } from "$lib/i18n";

  let { visible = $bindable(false) }: { visible: boolean } = $props();

  let inputEl: HTMLInputElement | undefined = $state();
  let markInstance: Mark | null = null;
  let markTarget: HTMLElement | null = null;

  /**
   * The DOM element to highlight in non-edit modes: the rendered Markdown
   * (`article.prose`) or the raw-source `<pre>`. In edit mode neither exists —
   * the document is a `<textarea>` whose contents aren't markable DOM text, so
   * the Editor component renders its own highlight backdrop instead.
   */
  function getViewTarget(): HTMLElement | null {
    return document.querySelector<HTMLElement>("article.prose, pre.raw-source");
  }

  function clearMarks() {
    markInstance?.unmark();
    markInstance = null;
    markTarget = null;
  }

  function doSearch() {
    const target = getViewTarget();
    if (!target) return; // edit mode: the Editor backdrop owns highlighting

    if (markTarget !== target) {
      markInstance?.unmark();
      markInstance = new Mark(target);
      markTarget = target;
    }
    const instance = markInstance!;

    instance.unmark({
      done: () => {
        if (!$searchQuery.trim()) {
          searchTotal.set(0);
          searchActiveIndex.set(0);
          return;
        }
        instance.mark($searchQuery, {
          separateWordSearch: false,
          className: "mdv-search-highlight",
          done: (count) => {
            searchTotal.set(count);
            searchActiveIndex.set(0);
            if (count > 0) scrollToViewMatch(0);
          },
        });
      },
    });
  }

  function scrollToViewMatch(index: number) {
    const marks = document.querySelectorAll("mark.mdv-search-highlight");
    if (marks.length === 0) return;
    marks.forEach((m) => m.classList.remove("mdv-search-active"));
    const target = marks[index];
    if (target) {
      target.classList.add("mdv-search-active");
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function nextMatch() {
    if ($searchTotal === 0) return;
    searchActiveIndex.set(cycleIndex($searchActiveIndex, $searchTotal, 1));
  }

  function prevMatch() {
    if ($searchTotal === 0) return;
    searchActiveIndex.set(cycleIndex($searchActiveIndex, $searchTotal, -1));
  }

  function close() {
    visible = false;
    clearMarks();
    resetSearch();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) {
        prevMatch();
      } else {
        nextMatch();
      }
    }
  }

  // Focus the input when shown; clear marks + reset state when hidden (covers
  // close button, Esc, the Find menu toggle, and view-mode switches).
  $effect(() => {
    if (visible) {
      inputEl?.focus();
      inputEl?.select();
    } else {
      clearMarks();
      resetSearch();
    }
  });

  // Reset to the first match and re-run view-mode highlighting whenever the
  // query changes while visible. Edit mode is handled reactively by the Editor
  // backdrop, which reads the same query/active-index store.
  $effect(() => {
    $searchQuery; // track
    if (!visible) return;
    searchActiveIndex.set(0);
    doSearch();
  });

  // Move the highlighted/scrolled match when the active index changes (view
  // mode only; the Editor handles scrolling its own active match).
  $effect(() => {
    const idx = $searchActiveIndex;
    if (visible && getViewTarget()) scrollToViewMatch(idx);
  });
</script>

{#if visible}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="search-bar" onkeydown={handleKeydown}>
    <svg class="search-icon" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
      <circle cx="6" cy="6" r="4.5" /><line x1="9.5" y1="9.5" x2="13" y2="13" />
    </svg>

    <input
      bind:this={inputEl}
      bind:value={$searchQuery}
      type="text"
      placeholder={$t('search.placeholder')}
      class="search-input"
    />

    <span class="search-count">
      {#if $searchTotal > 0}
        {$searchActiveIndex + 1}/{$searchTotal}
      {:else if $searchQuery.trim()}
        0
      {/if}
    </span>

    <div class="search-nav">
      <button onclick={prevMatch} disabled={$searchTotal === 0} class="search-nav-btn" data-tip={$t('search.prevTitle')} aria-label={$t('search.prevTitle')}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><polyline points="2,8 6,4 10,8"/></svg>
      </button>
      <button onclick={nextMatch} disabled={$searchTotal === 0} class="search-nav-btn" data-tip={$t('search.nextTitle')} aria-label={$t('search.nextTitle')}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><polyline points="2,4 6,8 10,4"/></svg>
      </button>
    </div>

    <button onclick={close} class="search-close" data-tip={$t('search.closeTitle')} aria-label={$t('search.closeTitle')}>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="2" y1="2" x2="10" y2="10"/><line x1="10" y1="2" x2="2" y2="10"/></svg>
    </button>
  </div>
{/if}

<style>
  /* A small bar in the shared surface (app.css). */
  .search-bar {position:fixed;top:48px;right:12px;z-index:40;display:flex;align-items:center;gap:6px;padding:5px 6px 5px 11px;
    background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:12px;
    box-shadow:0 16px 48px #08282026,0 3px 9px #08282010;font:13px "Segoe UI",sans-serif}
  :global(html.dark) .search-bar {box-shadow:0 18px 48px #0007}
  .search-bar:focus-within {border-color:var(--accent)}
  .search-icon {color:var(--accent);flex-shrink:0}
  .search-input {width:200px;padding:3px 0;font-size:13px;background:transparent;border:none;outline:none;color:var(--ink)}
  .search-input::placeholder {color:var(--muted)}
  .search-count {font:11px Consolas,monospace;color:var(--muted);min-width:34px;text-align:center;flex-shrink:0}
  .search-nav {display:flex;gap:1px}
  .search-nav-btn,.search-close {display:flex;align-items:center;justify-content:center;width:26px;height:26px;color:var(--muted);border-radius:8px;cursor:pointer;transition:background .12s,color .12s}
  .search-nav-btn:hover:not(:disabled),.search-close:hover {background:var(--wash);color:var(--accent)}
  .search-nav-btn:focus-visible,.search-close:focus-visible {outline:2px solid var(--accent);outline-offset:1px}
  .search-nav-btn:disabled {opacity:.3;cursor:default}
  /* Highlight styles */
  :global(mark.mdv-search-highlight) {background-color:color-mix(in srgb,var(--rust) 26%,transparent);color:inherit;padding:1px 0;border-radius:3px}
  :global(mark.mdv-search-active) {background-color:var(--rust)!important;color:var(--paper)!important}
  @media print {.search-bar {display:none!important}}
</style>
