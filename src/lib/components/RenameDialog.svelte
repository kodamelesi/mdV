<script lang="ts">
  import { tick, untrack } from "svelte";
  import { X } from "@lucide/svelte";
  import { t } from "$lib/i18n";

  /**
   * Asks for a document's new name. `onRename` does the work and answers
   * with what went wrong, or "" when the document has its new name.
   */
  let { visible = $bindable(false), name = "", onRename }: {
    visible: boolean;
    /** The file name now, with its extension. */
    name?: string;
    onRename: (newName: string) => Promise<string>;
  } = $props();

  let dialog: HTMLDialogElement;
  let value = $state("");
  let error = $state("");
  let busy = $state(false);

  const extension = $derived(/\.[^.]+$/.exec(name)?.[0] ?? "");
  const stem = $derived(extension ? name.slice(0, -extension.length) : name);

  $effect(() => {
    if (visible) {
      dialog.showModal();
      untrack(() => {
        value = stem;
        error = "";
        tick().then(() => dialog.querySelector("input")?.select());
      });
    } else dialog.close();
  });

  async function submit(e: Event) {
    e.preventDefault();
    const wanted = value.trim();
    if (busy || !wanted) return;
    if (wanted === stem) { visible = false; return; }
    busy = true;
    error = await onRename(wanted);
    busy = false;
    if (!error) visible = false;
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal rename" aria-label={$t("rename.title")} bind:this={dialog}
  oncancel={() => visible = false} onkeydown={e => e.stopPropagation()}
  onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible}
    <form onsubmit={submit}>
      <header>
        <h2>{$t("rename.title")}</h2>
        <button type="button" class="modal-x" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
      </header>
      <label class="field">
        <!-- svelte-ignore a11y_autofocus -->
        <input type="text" bind:value oninput={() => error = ""} aria-label={$t("rename.label")} autofocus spellcheck="false" autocomplete="off"/>
        {#if extension}<span class="ext">{extension}</span>{/if}
      </label>
      <p class="hint" class:error role={error ? "alert" : undefined}>{error || $t("rename.hint")}</p>
      <footer>
        <button type="button" class="plain" onclick={() => visible = false}>{$t("common.cancel")}</button>
        <button type="submit" class="primary" disabled={busy || !value.trim()}>{$t("rename.action")}</button>
      </footer>
    </form>
  {/if}
</dialog>

<style>
  .rename {width:min(460px,92vw)}
  form {padding:18px 22px 20px}
  header {display:flex;align-items:center;justify-content:space-between;margin:0 -8px 14px 0}
  h2 {font:23px/1.2 Georgia,serif;margin:0}
  .field {display:flex;align-items:center;gap:6px;padding:0 12px;height:40px;border:1px solid var(--line);border-radius:9px;background:var(--desk);
    transition:border-color .12s}
  .field:focus-within {border-color:var(--accent)}
  .field input {flex:1;min-width:0;border:none;outline:none;background:none;color:var(--ink);font:14px "Segoe UI",sans-serif}
  .ext {flex:none;color:var(--muted);font-size:13px}
  .hint {margin:10px 0 0;font-size:12.5px;line-height:1.5;color:var(--muted);min-height:2.6em}
  .hint.error {color:var(--rust)}
  footer {display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
  footer button {height:34px;padding:0 16px;border-radius:9px;font:600 13px "Segoe UI",sans-serif;cursor:pointer}
  .plain {border:1px solid var(--line);color:var(--ink);background:none}
  .plain:hover {background:var(--wash)}
  /* --accent is light in the dark theme: the text on it has to be dark there. */
  .primary {background:#1b5446;color:#fff;border:1px solid transparent}
  :global(html.dark) .primary {background:var(--accent);color:#0f1f1b}
  .primary:disabled {opacity:.5;cursor:default}
  button:focus-visible {outline:2px solid var(--accent);outline-offset:2px}
</style>
