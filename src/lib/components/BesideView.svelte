<script lang="ts">
  import type { Snippet } from "svelte";
  import { ArrowLeftRight, FileText, X } from "@lucide/svelte";
  import { t } from "$lib/i18n";

  /** A second document beside the one in front, to read along. */
  let { name, dirty = false, onSwap, onClose, children }: {
    name: string;
    dirty?: boolean;
    /** Bring this one to the front; the other takes its place. */
    onSwap: () => void;
    onClose: () => void;
    children: Snippet;
  } = $props();

  let pane: HTMLElement;

  /** `#heading` links stay in here: the document in front may have the same id. */
  function anchor(e: MouseEvent) {
    const link = (e.target as Element | null)?.closest?.('a[href^="#"]');
    if (!link) return;
    e.preventDefault();
    let id = link.getAttribute("href")!.slice(1);
    try { id = decodeURIComponent(id); } catch {}
    pane.querySelector(`[id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
</script>

<section class="beside" aria-label={$t("beside.title")}>
  <header>
    <FileText size={14}/>
    <span class="name" data-tip={name}>{name}{dirty ? " •" : ""}</span>
    <button onclick={onSwap} data-tip={$t("beside.swap")} aria-label={$t("beside.swap")}><ArrowLeftRight size={15}/></button>
    <button onclick={onClose} data-tip={$t("common.close")} aria-label={$t("common.close")}><X size={15}/></button>
  </header>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="page" bind:this={pane} onclickcapture={anchor}>{@render children()}</div>
</section>

<style>
  .beside {position:fixed;top:var(--chrome-top);bottom:0;right:var(--toc-room);width:var(--beside-w);z-index:9;display:flex;flex-direction:column;
    background:var(--paper);color:var(--ink);border-left:1px solid var(--line)}
  header {flex:none;display:flex;align-items:center;gap:7px;height:37px;padding:0 8px 0 16px;background:var(--desk);border-bottom:1px solid var(--line);
    font-size:12.5px;color:var(--muted);user-select:none}
  header :global(svg) {flex:none}
  .name {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink);font-weight:600}
  button {display:flex;padding:6px;border-radius:7px;cursor:pointer}
  button:hover {background:var(--wash);color:var(--accent)}
  button:focus-visible {outline:2px solid var(--accent);outline-offset:-1px}
  .page {flex:1;min-height:0;overflow-y:auto;padding-bottom:4rem}
  @media print {.beside{display:none}}
</style>
