<script lang="ts">
  import { TriangleAlert, CircleAlert, Info, X, Save } from "@lucide/svelte";
  import { pendingMessage } from "$lib/stores/messages";
  import { t } from "$lib/i18n";

  let dialog: HTMLDialogElement;
  $effect(() => {
    const current = $pendingMessage;
    if (!current) { dialog.close(); return; }
    try {
      if (!dialog.open) dialog.showModal();
      dialog.querySelector<HTMLButtonElement>(".safe")?.focus();
    } catch {
      current.finish();
    }
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal" bind:this={dialog} aria-labelledby="message-title" aria-describedby="message-text"
  onkeydown={(e) => e.stopPropagation()}
  oncancel={(e) => { e.preventDefault(); $pendingMessage?.finish(); }}>
  {#if $pendingMessage}
    {@const m = $pendingMessage}
    {@const b = m.buttons}
    {@const SymbolIcon = m.kind === "info" ? Info : m.kind === "error" ? CircleAlert : TriangleAlert}
    <header>
      <span class:warning={m.kind !== "info"}><SymbolIcon size={21}/></span>
      <h2 id="message-title">{m.title}</h2>
      <button class="modal-x" aria-label={$t("common.close")} onclick={() => m.finish()}><X size={17}/></button>
    </header>
    <p id="message-text" class="message-text">{m.text}</p>
    <footer>
      {#if b.no}<button class="discard" onclick={() => m.finish(b.no)}>{b.no}</button>{/if}
      {#if b.cancel}<button class="safe" onclick={() => m.finish()}>{b.cancel}</button>{/if}
      <button class="primary" class:safe={!b.cancel} onclick={() => m.finish(b.yes ?? b.ok)}>
        {#if b.yes}<Save size={15}/>{/if}{b.yes ?? b.ok}
      </button>
    </footer>
  {/if}
</dialog>

<style>
  header,footer,button,span {display:flex;align-items:center;gap:10px}
  header {padding:22px 22px 0}
  h2 {font:23px/1.2 Georgia,serif;flex:1}
  span {padding:9px;border-radius:12px;background:var(--wash);color:var(--accent)}
  .warning {background:color-mix(in srgb,var(--rust) 12%,transparent);color:var(--rust)}
  p {padding:18px 24px 25px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;max-height:52dvh;overflow:auto;user-select:text}
  footer {justify-content:flex-end;padding:15px 20px;border-top:1px solid var(--line);background:var(--desk);flex-wrap:wrap}
  footer button {border:1px solid var(--line);padding:8px 14px;background:var(--paper);border-radius:9px;font-weight:500;cursor:pointer}
  .discard {color:var(--rust);margin-right:auto;border-color:transparent;background:transparent}
  .primary {color:var(--paper);background:var(--accent);border-color:transparent}
  footer button:hover {box-shadow:0 0 0 2px var(--line)}
  button:focus-visible {outline:2px solid var(--accent);outline-offset:2px}
</style>
