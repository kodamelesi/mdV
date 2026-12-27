<script lang="ts">
  import { tick, untrack } from "svelte";
  import { X, History, RotateCcw, Trash2 } from "@lucide/svelte";
  import { t, locale } from "$lib/i18n";
  import { deleteVersions, listVersions, readVersion, type Version } from "$lib/tauri/history";
  import { diffLines, diffParts } from "$lib/utils/line-diff";

  /**
   * The earlier versions of the open document, and what going back to one
   * would change. `onRestore` does that and answers with what went wrong, ""
   * when it is done.
   */
  let { visible = $bindable(false), path = "", name = "", text = "", onRestore }: {
    visible: boolean;
    path?: string;
    name?: string;
    /** The document as it is now, unsaved changes included. */
    text?: string;
    onRestore: (text: string) => Promise<string>;
  } = $props();

  let dialog: HTMLDialogElement;
  let list = $state<HTMLElement>();
  let versions = $state<Version[]>([]);
  let status = $state<"loading" | "ready" | "failed">("loading");
  let selected = $state("");
  /** The selected version's text, null while it is read. */
  let old = $state<string | null>(null);
  let error = $state("");
  let busy = $state(false);
  /** The delete button waits for its second press. */
  let asking = $state(false);
  let run = 0;

  const when = $derived(new Intl.DateTimeFormat($locale, { dateStyle: "medium", timeStyle: "short" }));
  const lines = $derived(visible && old !== null ? diffLines(text, old) : []);
  const parts = $derived(diffParts(lines));
  const added = $derived(lines.filter((l) => l.kind === "added").length);
  const removed = $derived(lines.filter((l) => l.kind === "removed").length);

  $effect(() => {
    if (visible) {
      dialog.showModal();
      untrack(() => void load());
    } else dialog.close();
  });

  async function load() {
    versions = [];
    selected = "";
    old = null;
    error = "";
    asking = busy = false;
    status = "loading";
    try {
      versions = await listVersions(path);
      status = "ready";
      if (versions.length) {
        await select(versions[0].id);
        list?.querySelector<HTMLElement>(".selected")?.focus();
      }
    } catch {
      status = "failed";
    }
  }

  async function select(id: string) {
    const mine = ++run;
    selected = id;
    old = null;
    error = "";
    asking = false;
    try {
      const read = await readVersion(path, id);
      if (mine === run) old = read;
    } catch (err) {
      if (mine === run) error = $t("history.failed", { err: String(err) });
    }
  }

  function key(e: KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const next = versions[versions.findIndex((v) => v.id === selected) + (e.key === "ArrowDown" ? 1 : -1)];
    if (!next) return;
    void select(next.id);
    tick().then(() => list?.querySelector<HTMLElement>(".selected")?.focus());
  }

  async function restore() {
    if (busy || old === null) return;
    busy = true;
    error = await onRestore(old);
    busy = false;
    if (!error) visible = false;
  }

  async function remove() {
    if (!asking) { asking = true; return; }
    try {
      await deleteVersions(path);
      await load();
    } catch (err) {
      error = $t("history.failed", { err: String(err) });
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal history" aria-label={$t("history.title")} bind:this={dialog}
  oncancel={() => visible = false} onkeydown={e => e.stopPropagation()}
  onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible}
    <header>
      <div class="heading"><h2>{$t("history.title")}</h2><p data-tip={path}>{name}</p></div>
      <button type="button" class="modal-x" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
    </header>
    {#if status !== "ready" || !versions.length}
      <div class="empty">
        <History size={26}/>
        <p role="status">{status === "loading" ? "…" : status === "failed" ? $t("history.failed", { err: "" }) : $t("history.none")}</p>
      </div>
    {:else}
      <div class="body">
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <ul bind:this={list} onkeydown={key} aria-label={$t("history.title")}>
          {#each versions as version (version.id)}
            <li><button type="button" class="version" class:selected={version.id === selected} aria-current={version.id === selected}
              onclick={() => select(version.id)}>{when.format(version.written)}</button></li>
          {/each}
        </ul>
        <div class="change">
          <p class="legend">
            {#if old !== null}
              {#if added || removed}
                {$t("history.legend")}
                <span class="count"><b class="plus">+{added}</b> <b class="minus">−{removed}</b></span>
              {:else}{$t("history.same")}{/if}
            {/if}
          </p>
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="diff" tabindex="0" role="region" aria-label={$t("history.changes")}>
            {#if added || removed}
              {#each parts as part}
                {#if "skipped" in part}<div class="gap">{$t("history.skipped", { count: part.skipped })}</div>
                {:else}{#each part.lines as line}<div class="line {line.kind}"><span class="sign" aria-hidden="true">{line.kind === "added" ? "+" : line.kind === "removed" ? "−" : ""}</span><span class="text">{line.text || " "}</span></div>{/each}{/if}
              {/each}
            {/if}
          </div>
        </div>
      </div>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <footer>
        <button type="button" class="plain" class:ask={asking} onclick={remove}><Trash2 size={14}/>{$t(asking ? "history.deleteConfirm" : "history.delete")}</button>
        <span class="hint">{$t("history.hint")}</span>
        <button type="button" class="primary" disabled={busy || old === null || (!added && !removed)} onclick={restore}><RotateCcw size={14}/>{$t("history.restore")}</button>
      </footer>
    {/if}
  {/if}
</dialog>

<style>
  .history {width:min(980px,94vw);height:min(700px,88dvh);overflow:hidden}
  .history[open] {display:flex;flex-direction:column}
  header {display:flex;align-items:center;gap:8px;padding:16px 14px 12px 22px}
  .heading {flex:1;min-width:0}
  h2 {font:23px/1.2 Georgia,serif;margin:0}
  header p {margin:2px 0 0;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .empty {flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:0 14%;color:var(--muted);
    text-align:center;font-size:14px;line-height:1.6;border-top:1px solid var(--line)}
  .empty p {margin:0}
  .body {flex:1;min-height:0;display:flex;border-top:1px solid var(--line)}
  ul {flex:none;width:214px;margin:0;padding:8px;list-style:none;overflow-y:auto;border-right:1px solid var(--line);background:var(--desk)}
  .version {display:block;width:100%;padding:8px 11px;border-radius:9px;text-align:left;cursor:pointer;color:var(--ink);font-size:13px;line-height:1.4}
  .version:hover {background:color-mix(in srgb,var(--ink) 6%,transparent)}
  .version.selected {background:var(--wash);color:var(--accent);font-weight:600}
  .change {flex:1;min-width:0;display:flex;flex-direction:column}
  .legend {display:flex;gap:14px;justify-content:space-between;margin:0;padding:9px 18px;min-height:37px;font-size:12.5px;color:var(--muted);border-bottom:1px solid var(--line)}
  .count {flex:none;font-variant-numeric:tabular-nums}
  .plus {color:var(--accent)}
  .minus {color:var(--rust)}
  .diff {flex:1;min-height:0;overflow-y:auto;padding:8px 0;font:12.5px/1.6 "Cascadia Mono",Consolas,"SF Mono",Menlo,monospace;user-select:text}
  .line {display:flex;padding:0 18px 0 0}
  .sign {flex:none;width:30px;text-align:center;user-select:none;color:var(--muted)}
  .text {flex:1;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}
  .line.added {background:color-mix(in srgb,var(--accent) 15%,transparent)}
  .line.added .sign {color:var(--accent)}
  .line.removed {background:color-mix(in srgb,var(--rust) 14%,transparent)}
  .line.removed .sign {color:var(--rust)}
  .gap {margin:6px 0;padding:3px 30px;background:var(--desk);color:var(--muted);font:11.5px/1.6 "Segoe UI",sans-serif}
  .error {margin:0;padding:9px 22px 0;font-size:12.5px;color:var(--rust)}
  footer {display:flex;align-items:center;gap:14px;padding:12px 22px 14px;border-top:1px solid var(--line)}
  .hint {flex:1;min-width:0;font-size:12px;line-height:1.45;color:var(--muted)}
  footer button {flex:none;display:flex;align-items:center;gap:7px;height:34px;padding:0 14px;border-radius:9px;font:600 13px "Segoe UI",sans-serif;cursor:pointer}
  .plain {border:1px solid var(--line);color:var(--ink);background:none}
  .plain:hover {background:var(--wash)}
  .plain.ask {border-color:var(--rust);color:var(--rust)}
  /* --accent is light in the dark theme: the text on it has to be dark there. */
  .primary {background:#1b5446;color:#fff;border:1px solid transparent}
  :global(html.dark) .primary {background:var(--accent);color:#0f1f1b}
  .primary:disabled {opacity:.5;cursor:default}
  button:focus-visible, .diff:focus-visible {outline:2px solid var(--accent);outline-offset:-2px}
  footer button:focus-visible {outline-offset:2px}
  @media (max-width:640px) {ul {width:150px} .hint {display:none} footer {justify-content:space-between}}
</style>
