<script lang="ts">
  import { get } from "svelte/store";
  import { t, locale, setLocale, SUPPORTED_LOCALES, type Locale } from "$lib/i18n";

  let { visible = $bindable(false) }: { visible: boolean } = $props();

  // Choosing a language persists it (setLocale writes localStorage), so this
  // first-run dialog never shows again.
  function choose(l: Locale) {
    setLocale(l);
    visible = false;
  }

  // Dismissing without choosing keeps the auto-detected locale, but still
  // persists it so the dialog doesn't nag on every launch.
  function dismiss() {
    setLocale(get(locale));
    visible = false;
  }

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === e.currentTarget) dismiss();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      dismiss();
    }
  }
</script>

{#if visible}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="lang-backdrop" onclick={handleBackdropClick} onkeydown={handleKeydown}>
    <div class="lang-dialog">
      <h2 class="lang-title">{$t('languageDialog.title')}</h2>
      <div class="lang-list">
        {#each SUPPORTED_LOCALES as l (l.code)}
          <button
            class="lang-option"
            class:selected={$locale === l.code}
            onclick={() => choose(l.code)}
          >
            <span class="lang-native">{l.nativeName}</span>
            <span class="lang-english">{l.label}</span>
          </button>
        {/each}
      </div>
      <p class="lang-hint">{$t('languageDialog.hint')}</p>
    </div>
  </div>
{/if}

<style>
  /* Same surface as dialog.md-modal and the Settings dialog (app.css). */
  .lang-backdrop {position:fixed;inset:0;display:flex;justify-content:center;background:#071e1b66;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);z-index:60;align-items:center}
  .lang-dialog {width:min(340px,94vw);padding:22px 12px 14px;display:flex;flex-direction:column;gap:12px;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:16px;
    box-shadow:0 16px 48px #08282026,0 3px 9px #08282010;font:13px/1.45 "Segoe UI",sans-serif;}
  :global(html.dark) .lang-dialog {box-shadow:0 18px 48px #0007}
  .lang-title {font:23px/1.2 Georgia,serif;margin:0;text-align:center}
  .lang-list {display:flex;flex-direction:column;gap:3px}
  .lang-option {display:flex;align-items:baseline;justify-content:space-between;gap:12px;min-height:36px;padding:7px 12px;border-radius:9px;cursor:pointer;transition:background .12s}
  .lang-option:hover {background:var(--wash);color:var(--accent)}
  .lang-option:focus-visible {outline:2px solid var(--accent);outline-offset:2px}
  .lang-option.selected {background:#1b5446;color:white}
  :global(html.dark) .lang-option.selected {background:var(--wash);color:var(--accent)}
  .lang-native {font-size:14px;font-weight:500}
  .lang-english {font-size:12px;color:var(--muted)}
  .lang-option.selected .lang-english {color:inherit;opacity:.75}
  .lang-hint {font-size:12px;color:var(--muted);text-align:center;margin:0;line-height:1.45}
</style>
