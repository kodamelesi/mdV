<script lang="ts">
  import mark from "$lib/assets/mark.svg";
  import { themeMode } from "$lib/stores/theme";
  import { X, SlidersHorizontal, PanelsTopLeft, BookOpen, PenLine, Sparkles, Monitor, Sun, Moon, Check } from "@lucide/svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { settings, type PrintMargin } from "$lib/stores/settings";
  import { isMac } from "$lib/utils/platform";
  import { shortcutText } from "$lib/shortcuts";
  import { t, locale, setLocale, SUPPORTED_LOCALES, type Locale } from "$lib/i18n";
  import AILookupSettings from "./AILookupSettings.svelte";
  import Select from "./Select.svelte";

  let { visible = $bindable(false) }: { visible: boolean } = $props();

  // Not in the settings store: a new launch decides whether to join this
  // window before its webview exists, so Rust owns this one (#71).
  const showWindowMode = !isMac();
  let openInExistingWindow = $state(false);

  $effect(() => {
    if (visible && showWindowMode) {
      invoke<boolean>("get_open_in_existing_window")
        .then((enabled) => (openInExistingWindow = enabled))
        .catch(() => {});
    }
  });

  function setOpenInExistingWindow(enabled: boolean) {
    openInExistingWindow = enabled;
    invoke("set_open_in_existing_window", { enabled }).catch(() => {
      openInExistingWindow = !enabled;
    });
  }

  const categories = [
    { id:"general", label:"settings.general", icon:SlidersHorizontal },
    { id:"windows", label:"settings.windows", icon:PanelsTopLeft },
    { id:"reading", label:"settings.reading", icon:BookOpen },
    { id:"editor", label:"settings.editor", icon:PenLine },
    { id:"ai", label:"settings.aiLookup", icon:Sparkles }
  ] as const;
  const themes = [
    { id:"system", label:"settings.system", icon:Monitor },
    { id:"light", label:"settings.light", icon:Sun },
    { id:"dark", label:"settings.dark", icon:Moon }
  ] as const;
  let active = $state(0);
  let current = $derived(categories[active]);
  let dialog: HTMLDialogElement;
  let body: HTMLDivElement;

  $effect(() => {
    if (visible) dialog.showModal();
    else dialog.close();
  });

  function choose(index: number) {
    active = index;
    body.scrollTop = 0;
  }

  function onKey(e: KeyboardEvent) {
    e.stopPropagation();
    if ((e.ctrlKey || e.metaKey) && e.key === ",") {
      e.preventDefault();
      visible = false;
    }
    if (!(e.target instanceof HTMLElement) || !e.target.closest('[role="tab"]')) return;
    let next = active;
    switch (e.key) {
      case "ArrowDown": next = (active + 1) % categories.length; break;
      case "ArrowUp": next = (active + categories.length - 1) % categories.length; break;
      case "Home": next = 0; break;
      case "End": next = categories.length - 1; break;
      default: return;
    }
    e.preventDefault();
    choose(next);
    dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next].focus();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="preferences" bind:this={dialog} aria-labelledby="prefs-title" onkeydown={onKey}
  oncancel={() => visible = false} onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible}
    <div class="layout">
      <div class="rail">
        <h2 id="prefs-title"><img src={mark} width="27" height="27" alt=""/>{$t("settings.title")}</h2>
        <div role="tablist" aria-orientation="vertical" aria-label={$t("settings.title")}>
          {#each categories as category,i}
            {@const Icon = category.icon}
            <button role="tab" id="prefs-{category.id}" aria-controls="pane-{category.id}"
              aria-selected={i === active} tabindex={i === active ? 0 : -1} onclick={() => choose(i)}>
              <Icon size={16}/>{$t(category.label)}
            </button>
          {/each}
        </div>
      </div>
      <div class="content">
        <div class="top">
          <h3>{$t(current.label)}</h3>
          <button class="dialog-close" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
        </div>
        <div class="scroll" bind:this={body}>
          {#each categories as category,i}
            <section role="tabpanel" class="settings-section" hidden={i !== active}
              id="pane-{category.id}" aria-labelledby="prefs-{category.id}">
              {#if category.id === "general"}
                <fieldset>
                  <legend>{$t("settings.theme")}</legend>
                  <div class="themes">
                    {#each themes as theme}
                      {@const Symbol = theme.icon}
                      <button class="theme {theme.id}" aria-pressed={$themeMode === theme.id} onclick={() => themeMode.set(theme.id)}>
                        <span class="sample" aria-hidden="true">
                          <span class="mini"><i></i><i></i><i></i></span>
                          {#if $themeMode === theme.id}<span class="check"><Check size={12} strokeWidth={3}/></span>{/if}
                        </span>
                        <span class="caption"><Symbol size={14}/>{$t(theme.label)}</span>
                      </button>
                    {/each}
                  </div>
                </fieldset>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.language')}</span>
                    <span class="setting-hint">{$t('settings.languageHint')}</span>
                  </div>
                  <Select
                    value={$locale}
                    options={SUPPORTED_LOCALES.map((l) => ({ value: l.code, label: l.nativeName, detail: l.label }))}
                    onchange={(code: Locale) => setLocale(code)}
                  />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.autoCheckUpdates')}</span>
                    <span class="setting-hint">{$t('settings.autoCheckUpdatesHint')}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={$settings.autoCheckUpdates}
                    onchange={(e) => settings.update((s) => ({ ...s, autoCheckUpdates: e.currentTarget.checked }))}
                    class="setting-switch"
                  />
                </label>
              {:else if category.id === "windows"}
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.restoreTabs')}</span>
                    <span class="setting-hint">{$t('settings.restoreTabsHint')}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={$settings.restoreTabsOnLaunch}
                    onchange={(e) => settings.update((s) => ({ ...s, restoreTabsOnLaunch: e.currentTarget.checked }))}
                    class="setting-switch"
                  />
                </label>
                {#if showWindowMode}
                <label class="setting-row">
                    <div class="setting-text">
                      <span class="setting-label">{$t('settings.openInExistingWindow')}</span>
                      <span class="setting-hint">{$t('settings.openInExistingWindowHint')}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={openInExistingWindow}
                      onchange={(e) => setOpenInExistingWindow(e.currentTarget.checked)}
                      class="setting-switch"
                    />
                  </label>
                {/if}
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.tabsOnSide')}</span>
                    <span class="setting-hint">{$t('settings.tabsOnSideHint')}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={$settings.tabsPosition === "side"}
                    onchange={(e) => settings.update((s) => ({ ...s, tabsPosition: e.currentTarget.checked ? "side" : "top" }))}
                    class="setting-switch"
                  />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.closeOnEscape')}</span>
                    <span class="setting-hint">{$t('settings.closeOnEscapeHint')}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={$settings.closeOnEscape}
                    onchange={(e) => settings.update((s) => ({ ...s, closeOnEscape: e.currentTarget.checked }))}
                    class="setting-switch"
                  />
                </label>
              {:else if category.id === "reading"}
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.zenMode')}</span>
                    <span class="setting-hint">{$t('settings.zenModeHint', { keys: $shortcutText.zen })}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={$settings.zenMode}
                    onchange={(e) => settings.update((s) => ({ ...s, zenMode: e.currentTarget.checked }))}
                    class="setting-switch"
                  />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.hardLineBreaks')}</span>
                    <span class="setting-hint">{$t('settings.hardLineBreaksHint')}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={$settings.hardLineBreaks}
                    onchange={(e) => settings.update((s) => ({ ...s, hardLineBreaks: e.currentTarget.checked }))}
                    class="setting-switch"
                  />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.autoPresentMarp')}</span>
                    <span class="setting-hint">{#each $t('settings.autoPresentMarpHint').split('{code}') as part, i}{#if i > 0}<code>marp: true</code>{/if}{part}{/each}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={$settings.autoPresentMarp}
                    onchange={(e) => settings.update((s) => ({ ...s, autoPresentMarp: e.currentTarget.checked }))}
                    class="setting-switch"
                  />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.printMargin')}</span>
                    <span class="setting-hint">{$t('settings.printMarginHint')}</span>
                  </div>
                  <Select
                    value={$settings.printMargin}
                    options={[
                      { value: "default", label: $t('settings.printMarginDefault') },
                      { value: "narrow", label: $t('settings.printMarginNarrow'), detail: "10 mm" },
                      { value: "normal", label: $t('settings.printMarginNormal'), detail: "20 mm" },
                      { value: "wide", label: $t('settings.printMarginWide'), detail: "30 mm" },
                    ]}
                    onchange={(margin: PrintMargin) => settings.update((s) => ({ ...s, printMargin: margin }))}
                  />
                </label>
              {:else if category.id === "editor"}
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.lineNumbers')}</span>
                    <span class="setting-hint">{$t('settings.lineNumbersHint')}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={$settings.showLineNumbers}
                    onchange={(e) => settings.update((s) => ({ ...s, showLineNumbers: e.currentTarget.checked }))}
                    class="setting-switch"
                  />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.syntaxHighlighting')}</span>
                    <span class="setting-hint">{$t('settings.syntaxHighlightingHint')}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={$settings.syntaxHighlighting}
                    onchange={(e) => settings.update((s) => ({ ...s, syntaxHighlighting: e.currentTarget.checked }))}
                    class="setting-switch"
                  />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.spellcheck')}</span>
                    <span class="setting-hint">{$t('settings.spellcheckHint')}</span>
                  </div>
                  <input type="checkbox" class="setting-switch" checked={$settings.spellcheck}
                    onchange={(e) => settings.update((s) => ({ ...s, spellcheck: e.currentTarget.checked }))} />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.splitPreviewSide')}</span>
                    <span class="setting-hint">{$t('settings.splitPreviewSideHint')}</span>
                  </div>
                  <Select
                    value={$settings.splitPreviewSide}
                    options={[
                      { value: "right", label: $t('settings.splitPreviewRight') },
                      { value: "left", label: $t('settings.splitPreviewLeft') },
                    ]}
                    onchange={(side: "left" | "right") => settings.update((s) => ({ ...s, splitPreviewSide: side }))}
                  />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.autoSave')}</span>
                    <span class="setting-hint">{$t('settings.autoSaveHint')}</span>
                  </div>
                  <input type="checkbox" class="setting-switch" checked={$settings.autoSave}
                    onchange={(e) => settings.update((s) => ({ ...s, autoSave: e.currentTarget.checked }))} />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.dailyFolder')}</span>
                    <span class="setting-hint">{$t('settings.dailyFolderHint')}</span>
                  </div>
                  <input type="text" class="setting-input" spellcheck="false" value={$settings.dailyFolder}
                    onchange={(e) => settings.update((s) => ({ ...s, dailyFolder: e.currentTarget.value.trim() }))} />
                </label>
                <label class="setting-row">
                  <div class="setting-text">
                    <span class="setting-label">{$t('settings.templateFolder')}</span>
                    <span class="setting-hint">{$t('settings.templateFolderHint')}</span>
                  </div>
                  <input type="text" class="setting-input" spellcheck="false" value={$settings.templateFolder}
                    onchange={(e) => settings.update((s) => ({ ...s, templateFolder: e.currentTarget.value.trim() }))} />
                </label>
              {:else}
                <p class="setting-hint">{$t("settings.aiLookupHint")}</p>
                <AILookupSettings />
              {/if}
            </section>
          {/each}
        </div>
      </div>
    </div>
  {/if}
</dialog>

<style>
  /* Same surface as the main menu and dialog.md-modal (app.css): 16px corners,
     the shared shadow, 13px Segoe UI, a desk-coloured rail with 8px rows. */
  .preferences {
    width:min(780px,96vw); height:min(540px,92dvh); padding:0; margin:auto; overflow:hidden;
    border:1px solid var(--line); border-radius:16px; background:var(--paper); color:var(--ink);
    box-shadow:0 16px 48px #08282026,0 3px 9px #08282010; font:13px/1.45 "Segoe UI",sans-serif;
  }
  :global(html.dark) .preferences {box-shadow:0 18px 48px #0007}
  .preferences::backdrop {background:#071e1b66;backdrop-filter:blur(4px)}
  .layout {display:grid;grid-template-columns:clamp(164px,25%,196px) minmax(0,1fr);height:100%}
  .rail {background:var(--desk);border-right:1px solid var(--line);padding:10px;overflow:auto}
  h2,.top,[role=tab],.caption,.dialog-close,.check {display:flex;align-items:center}
  h2 {gap:8px;padding:6px 4px 12px;font:bold 16px Georgia,serif;letter-spacing:-.5px}
  [role=tablist] {display:flex;flex-direction:column;gap:3px}
  button,.setting-row:has(input),input {cursor:pointer}
  button:focus-visible,input:focus-visible {outline:2px solid var(--accent);outline-offset:2px}
  [role=tab] {gap:10px;width:100%;min-height:36px;padding:0 11px;border-radius:8px;text-align:left;font-weight:500;transition:background .12s}
  [role=tab] :global(svg) {flex:none}
  [role=tab]:hover:not([aria-selected=true]),.dialog-close:hover {background:var(--wash);color:var(--accent)}
  [role=tab][aria-selected=true] {background:#1b5446;color:white}
  :global(html.dark) [role=tab][aria-selected=true] {background:var(--wash);color:var(--accent)}
  .content {min-height:0;display:flex;flex-direction:column}
  .top {justify-content:space-between;gap:10px;min-height:62px;padding:0 15px 0 24px}
  h3 {font:23px/1.2 Georgia,serif}
  .dialog-close {color:var(--muted);padding:7px;border-radius:9px}
  .scroll {overflow:auto;overscroll-behavior:contain;padding:0 24px 20px;scrollbar-width:thin}
  .settings-section {border-top:1px solid var(--line)}
  .setting-row {display:flex;align-items:center;justify-content:space-between;gap:18px;padding:15px 0}
  .setting-row + .setting-row,fieldset + .setting-row {border-top:1px solid var(--line)}
  .setting-text {display:grid;gap:3px;min-width:0}
  .setting-label,legend {font-weight:600}
  .setting-hint {font-size:12px;line-height:1.5;color:var(--muted);overflow-wrap:anywhere}
  p.setting-hint {margin:14px 0}
  code {color:var(--accent);background:var(--wash);border-radius:5px;padding:1px 4px;font:11px Consolas,monospace}
  .setting-row :global(.md-select) {flex:none;max-width:52%}
  .setting-input {flex:0 0 190px;min-width:0;height:34px;padding:0 11px;border:1px solid var(--line);border-radius:9px;background:var(--desk);
    color:var(--ink);font:13px "Segoe UI",sans-serif;outline:none}
  .setting-input:focus {border-color:var(--accent)}
  .setting-switch {appearance:none;flex:0 0 36px;width:36px;height:20px;border-radius:20px;background:color-mix(in srgb,var(--muted) 42%,var(--paper));padding:3px;transition:background .15s}
  .setting-switch::before {content:"";display:block;width:14px;height:14px;border-radius:50%;background:var(--paper);box-shadow:0 1px 3px #0002;transition:transform .15s}
  .setting-switch:checked {background:var(--accent)}
  .setting-switch:checked::before {transform:translateX(16px)}
  fieldset {min-width:0;margin:15px 0 18px}
  .themes {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:10px}
  .theme {color:var(--muted);font-weight:500;border-radius:10px}
  .theme[aria-pressed=true] {color:var(--accent);font-weight:600}
  .sample {display:grid;place-items:center;position:relative;border:1px solid var(--line);border-radius:10px;height:84px;background:#e8e9df}
  .dark .sample {background:#233635}
  .system .sample {background:linear-gradient(115deg,#e8e9df 50%,#233635 50%)}
  .theme:hover .sample {border-color:var(--accent)}
  .theme[aria-pressed=true] .sample {box-shadow:inset 0 0 0 1px var(--accent);border-color:var(--accent)}
  .mini {display:grid;gap:6px;width:68%;padding:12px 10% 11px 24%;border-radius:6px;background:linear-gradient(90deg,#cedad0 25%,#fffef8 25%);box-shadow:0 3px 10px #0a242421}
  .dark .mini {background:linear-gradient(90deg,#314c46 25%,#152422 25%)}
  .system .mini {background:linear-gradient(115deg,transparent 50%,#152422 50%),linear-gradient(90deg,#cedad0 25%,#fffef8 25%)}
  i {height:4px;border-radius:5px;background:#91a39a}
  i:first-child {height:6px;background:#29705c;width:62%}
  .dark i:first-child {background:#92dab9}
  i:last-child {width:80%}
  .check {position:absolute;bottom:7px;right:7px;padding:3px;border-radius:50%;background:var(--accent);color:var(--paper)}
  .caption {justify-content:center;gap:6px;padding-top:7px}
  @media(max-width:690px) {
    .layout {grid-template-columns:32% minmax(0,1fr)}
    .rail {padding:6px}
    .top {min-height:54px;padding-inline:13px 8px}
    h3 {font-size:20px}
    .scroll {padding-inline:13px}
    [role=tab] {padding:6px 7px;gap:7px;overflow-wrap:anywhere}
    .themes {gap:5px}
    .sample {height:66px}
    .mini {width:80%}
    .setting-row {padding:13px 0;gap:8px}
    .setting-row:has(:global(.md-select)) {align-items:stretch;flex-direction:column}
    .setting-row :global(.md-select) {max-width:100%}
  }
  @media(max-width:520px) {
    [role=tab] {align-items:flex-start;flex-direction:column;font-size:12px}
    h2 img,.caption :global(svg),.mini {display:none}
    .sample {height:42px}
    .caption {font-size:11px;overflow-wrap:anywhere}
    .preferences {border-radius:12px}
  }
</style>
