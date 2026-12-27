<script lang="ts">
  import { X, RotateCcw, Search } from "@lucide/svelte";
  import { t } from "$lib/i18n";
  import { isMac } from "$lib/utils/platform";
  import {
    COMMANDS, FIXED, assign, bindingOf, keyCaps, refusal, reset, shortcutOverrides, shortcuts,
    type CommandId, type ShortcutGroup,
  } from "$lib/shortcuts";

  let { visible = $bindable(false) }: { visible: boolean } = $props();
  const mac = isMac();
  let dialog: HTMLDialogElement;
  /** The command whose new keys are being waited for. */
  let recording = $state<CommandId | null>(null);
  let notice = $state("");
  let warn = $state(false);
  let query = $state("");

  $effect(() => {
    if (visible) dialog.showModal();
    else { dialog.close(); recording = null; notice = ""; query = ""; }
  });

  const groups: { id: ShortcutGroup; label: string }[] = [
    { id: "file", label: "menu.file" }, { id: "edit", label: "menu.edit" }, { id: "view", label: "menu.view" },
  ];
  const matches = (text: string) => !query.trim() || text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const shown = $derived(groups
    .map((group) => ({ ...group, commands: COMMANDS.filter((c) => c.group === group.id && (matches($t(c.label as any)) || matches($shortcuts[c.id]))) }))
    .filter((group) => group.commands.length));
  const fixedShown = $derived(FIXED.filter((f) => matches($t(f.label as any)) || f.keys.some(matches)));
  const changed = $derived(Object.keys($shortcutOverrides).length > 0);
  const name = (id: CommandId) => $t(COMMANDS.find((c) => c.id === id)!.label as any).replace(/[.…]+$/, "");

  function say(text: string, warning = false) { notice = text; warn = warning; }

  function apply(result: { overrides: typeof $shortcutOverrides; taken: CommandId | null }, id: CommandId) {
    shortcutOverrides.set(result.overrides);
    say(result.taken ? $t("shortcuts.taken", { keys: $shortcuts[id], from: name(result.taken) }) : "", !!result.taken);
  }

  /** While a row waits for keys, every key press is its answer. */
  function onKey(e: KeyboardEvent) {
    e.stopPropagation();
    if (!recording) return;
    e.preventDefault();
    if (e.key === "Escape") { recording = null; say(""); return; }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "Backspace" || e.key === "Delete")) {
      apply(assign($shortcutOverrides, recording, ""), recording);
      recording = null;
      return;
    }
    const keys = bindingOf(e);
    if (!keys) return;
    const why = refusal(keys);
    if (why) { say($t(why === "reserved" ? "shortcuts.reserved" : "shortcuts.needsModifier", { keys }), true); return; }
    const id = recording;
    recording = null;
    apply(assign($shortcutOverrides, id, keys), id);
  }

  function record(id: CommandId) {
    recording = recording === id ? null : id;
    say("");
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal shortcuts" aria-label={$t("shortcuts.title")} bind:this={dialog}
  oncancel={(e) => { if (recording) { e.preventDefault(); recording = null; } else visible = false; }}
  onkeydowncapture={onKey} onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible}
    <header>
      <div class="heading">
        <h2>{$t("shortcuts.title")}</h2>
        <p>{$t("shortcuts.hint")}</p>
      </div>
      <label class="search">
        <Search size={15}/>
        <input type="search" bind:value={query} placeholder={$t("shortcuts.filter")} aria-label={$t("shortcuts.filter")} spellcheck="false"/>
      </label>
      <button class="modal-x" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
    </header>
    <div class="list">
      {#each shown as group (group.id)}
        <section>
          <h3>{$t(group.label as any)}</h3>
          {#each group.commands as command (command.id)}
            {@const keys = $shortcuts[command.id]}
            <div class="row" class:recording={recording === command.id}>
              <span class="name">{name(command.id)}</span>
              <button class="keys" onclick={() => record(command.id)} aria-label={$t("shortcuts.change", { name: name(command.id) })}
                data-tip={$t("shortcuts.clickToChange")}>
                {#if recording === command.id}
                  <span class="waiting">{$t("shortcuts.press")}</span>
                {:else if keys}
                  {#each keyCaps(keys, mac) as cap}<kbd>{cap}</kbd>{/each}
                {:else}
                  <span class="none">{$t("shortcuts.none")}</span>
                {/if}
              </button>
              <button class="undo" disabled={$shortcutOverrides[command.id] === undefined}
                onclick={() => { recording = null; apply(reset($shortcutOverrides, command.id), command.id); }}
                data-tip={$t("shortcuts.reset")} aria-label={$t("shortcuts.resetOne", { name: name(command.id) })}><RotateCcw size={14}/></button>
            </div>
          {/each}
        </section>
      {/each}
      {#if fixedShown.length}
        <section>
          <h3>{$t("shortcuts.fixed")}</h3>
          {#each fixedShown as item (item.label)}
            <div class="row fixed">
              <span class="name">{$t(item.label as any)}</span>
              <span class="keys">
                {#each item.keys as keys, i}{#if i}<span class="or">·</span>{/if}{#each keyCaps(keys, mac) as cap}<kbd>{cap}</kbd>{/each}{/each}
              </span>
            </div>
          {/each}
        </section>
      {/if}
      {#if !shown.length && !fixedShown.length}<p class="empty">{$t("shortcuts.noMatch")}</p>{/if}
    </div>
    <footer>
      <span class="notice" class:warn role="status">{notice || (recording ? $t("shortcuts.recordingHint") : "")}</span>
      <button class="reset-all" disabled={!changed}
        onclick={() => { recording = null; shortcutOverrides.set({}); say($t("shortcuts.allReset")); }}>{$t("shortcuts.resetAll")}</button>
    </footer>
  {/if}
</dialog>

<style>
  dialog.shortcuts {width:min(640px,94vw); height:min(760px,88dvh); overflow:hidden}
  dialog.shortcuts[open] {display:flex; flex-direction:column}
  header {display:flex; align-items:center; gap:10px; padding:16px 14px 13px 24px; border-bottom:1px solid var(--line)}
  .heading {flex:1; min-width:0}
  h2 {font:23px/1.2 Georgia,serif; margin:0; color:var(--ink)}
  header p {margin:3px 0 0; font-size:12px; color:var(--muted)}
  .search {display:flex; align-items:center; gap:7px; width:170px; padding:0 10px; height:32px; border:1px solid var(--line);
    border-radius:9px; background:var(--desk); color:var(--muted)}
  .search:focus-within {border-color:var(--accent)}
  .search input {flex:1; min-width:0; border:none; outline:none; background:none; color:var(--ink); font:13px "Segoe UI",sans-serif}
  .search input::placeholder {color:var(--muted)}
  .search input::-webkit-search-cancel-button {display:none}
  .list {flex:1; min-height:0; overflow-y:auto; padding:4px 16px 12px}
  section {margin-top:14px}
  h3 {margin:0 0 4px; padding:0 8px; font-size:11px; font-weight:600; letter-spacing:.06em; text-transform:uppercase; color:var(--muted)}
  .row {display:flex; align-items:center; gap:6px; min-height:38px; padding:0 4px 0 8px; border-radius:9px}
  .row:hover, .row.recording {background:var(--wash)}
  .name {flex:1; min-width:0; font-size:13.5px; color:var(--ink); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
  .keys {display:flex; align-items:center; gap:4px; min-height:28px; padding:2px 6px; border-radius:8px; border:1px solid transparent}
  button.keys {cursor:pointer}
  button.keys:hover {border-color:var(--line); background:var(--paper)}
  .row.recording button.keys {border-color:var(--accent); background:var(--paper)}
  kbd {min-width:22px; padding:2px 7px; border:1px solid var(--line); border-bottom-width:2px; border-radius:6px; background:var(--paper);
    color:var(--ink); font:600 11.5px "Segoe UI",sans-serif; text-align:center; white-space:nowrap}
  .or {color:var(--muted); margin:0 2px}
  .waiting {color:var(--accent); font-size:12.5px; font-weight:600}
  .none {color:var(--muted); font-size:12.5px}
  .undo {display:flex; padding:7px; border-radius:8px; color:var(--muted); cursor:pointer}
  .undo:hover:not(:disabled) {background:var(--paper); color:var(--accent)}
  .undo:disabled {visibility:hidden}
  .row.fixed {padding-right:38px}
  .empty {margin:0; padding:12% 0; text-align:center; color:var(--muted); font-size:14px}
  footer {display:flex; align-items:center; gap:14px; min-height:52px; padding:9px 16px 9px 24px; border-top:1px solid var(--line); background:var(--desk)}
  .notice {flex:1; min-width:0; font-size:12.5px; line-height:1.4; color:var(--muted)}
  .notice.warn {color:var(--rust)}
  .reset-all {flex:none; padding:7px 13px; border:1px solid var(--line); border-radius:9px; background:var(--paper); color:var(--ink);
    font-size:13px; cursor:pointer}
  .reset-all:hover:not(:disabled) {border-color:var(--accent); color:var(--accent)}
  .reset-all:disabled {opacity:.45; cursor:default}
  button:focus-visible {outline:2px solid var(--accent); outline-offset:1px}
</style>
