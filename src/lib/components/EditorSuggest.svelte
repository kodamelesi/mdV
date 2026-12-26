<script lang="ts">
  import { FileText, Hash } from "@lucide/svelte";
  import { t } from "$lib/i18n";
  import { markParts } from "$lib/utils/fuzzy";
  import type { Suggestion } from "$lib/utils/link-complete";

  /**
   * The list under the cursor while a `[[link]]` or a `#tag` is typed. The
   * editor keeps the focus and the keys; this only shows and takes clicks.
   */
  let { items, selected, x, y, up, onChoose, onHover }: {
    items: Suggestion[];
    selected: number;
    /** Where the list goes in the editor: its left edge, and its top (its bottom with `up`). */
    x: number;
    y: number;
    up: boolean;
    onChoose: (item: Suggestion) => void;
    onHover: (index: number) => void;
  } = $props();

  let list = $state<HTMLElement>();
  $effect(() => {
    list?.children[selected]?.scrollIntoView({ block: "nearest" });
  });
</script>

<div class="suggest" id="editor-suggest" role="listbox" tabindex="-1" bind:this={list}
  aria-label={$t(items[0].kind === "tag" ? "tags.title" : "editorSuggest.documents")}
  style="left:{x}px;{up ? 'bottom' : 'top'}:{y}px"
  onmousedown={(e) => e.preventDefault()}>
  {#each items as item, index (item.id)}
    <!-- The keys are the editor's: it has the focus. -->
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="row" class:selected={index === selected} id="editor-suggest-{index}" role="option" tabindex="-1"
      aria-selected={index === selected} onclick={() => onChoose(item)} onpointermove={() => onHover(index)}>
      {#if item.kind === "tag"}<Hash size={14}/>{:else}<FileText size={14}/>{/if}
      <span class="name">{#each markParts(item.name, item.at) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>
      {#if item.detail}<span class="detail">{item.detail}</span>{/if}
    </div>
  {/each}
</div>

<style>
  .suggest {position:absolute;z-index:3;width:min(340px,calc(100% - 16px));max-height:248px;overflow-y:auto;padding:5px;
    border:1px solid var(--line);border-radius:10px;background:var(--paper);box-shadow:0 10px 30px rgba(0,0,0,.16);outline:none}
  .row {display:flex;align-items:center;gap:8px;padding:6px 9px;border-radius:7px;color:var(--ink);cursor:pointer;
    font:13px/1.4 "Segoe UI",sans-serif}
  .row.selected {background:var(--wash)}
  .row :global(svg) {flex:none;color:var(--accent)}
  .name {flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .detail {flex:1 1 0;min-width:40px;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px;color:var(--muted)}
  mark {background:none;color:var(--accent);font-weight:700}
</style>
