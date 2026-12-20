<script lang="ts">
  import { tick } from "svelte";
  import { aiLookup, assembleUrl, type Provider } from "$lib/stores/aiLookup";
  import { t, translate } from "$lib/i18n";
  import Select from "./Select.svelte";

  let {
    visible = $bindable(false),
    selection = "",
  }: { visible: boolean; selection?: string } = $props();

  let promptText = $state("");
  let providerId = $state("");
  let error = $state("");
  let sending = $state(false);
  let promptEl: HTMLTextAreaElement | undefined = $state();

  const providers = $derived($aiLookup.providers);
  const defaultProviderId = $derived($aiLookup.defaultProviderId);
  const selectedProvider = $derived<Provider | undefined>(
    providers.find((p) => p.id === providerId),
  );
  const hasSelection = $derived(selection.trim().length > 0);
  const canSend = $derived(
    !!selectedProvider && promptText.trim().length > 0 && !sending,
  );

  // When the modal opens, reset transient state and focus the textarea. We
  // intentionally keep `promptText` blank each time — saved templates exist for
  // the "remember this wrapper" case; this modal is for ad-hoc prompts.
  $effect(() => {
    if (visible) {
      promptText = "";
      providerId = defaultProviderId || providers[0]?.id || "";
      error = "";
      sending = false;
      tick().then(() => promptEl?.focus());
    }
  });

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === e.currentTarget) visible = false;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      visible = false;
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      handleSend();
    }
  }

  async function handleSend() {
    if (!canSend || !selectedProvider) return;
    sending = true;
    error = "";

    // Compose final prompt: user's wrapper + selection if present.
    // The provider's URL template has `{prompt}` (validated on save); the
    // composed string gets URL-encoded into that slot by assembleUrl.
    const composed = hasSelection ? `${promptText}\n\n${selection}` : promptText;

    try {
      // Reuse the provider's URL template with a synthetic prompt template
      // that's just the composed string. assembleUrl substitutes {selection}
      // first (no-op here, since composed has no token) then URL-encodes
      // into {prompt}.
      const url = assembleUrl(selectedProvider.urlTemplate, composed, "");
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      visible = false;
    } catch (err) {
      error = err instanceof Error ? err.message : translate("customPrompt.errOpenUrl");
      sending = false;
    }
  }
</script>

{#if visible}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="dialog-backdrop" onclick={handleBackdropClick} onkeydown={handleKeydown}>
    <div class="dialog">
      <div class="dialog-header">
        <h2 class="dialog-title">{$t('customPrompt.title')}</h2>
        <button onclick={() => (visible = false)} class="dialog-close" aria-label={$t('common.close')}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
            <line x1="3" y1="3" x2="11" y2="11"/><line x1="11" y1="3" x2="3" y2="11"/>
          </svg>
        </button>
      </div>

      <div class="dialog-body">
        {#if hasSelection}
          <div class="field">
            <div class="field-label">{$t('customPrompt.selectedText')}</div>
            <div class="selection-box" aria-readonly="true">{selection}</div>
          </div>
        {:else}
          <p class="no-selection-hint">{$t('customPrompt.noSelection')}</p>
        {/if}

        <div class="field">
          <label class="field-label" for="custom-prompt-text">
            {$t('customPrompt.yourPrompt')}
            {#if hasSelection}<span class="field-hint">{$t('customPrompt.selectionAppended')}</span>{/if}
          </label>
          <textarea
            id="custom-prompt-text"
            bind:this={promptEl}
            bind:value={promptText}
            placeholder={hasSelection
              ? $t('customPrompt.placeholderWithSelection')
              : $t('customPrompt.placeholderEmpty')}
            class="prompt-input"
            rows="4"
          ></textarea>
        </div>

        <div class="field field-row">
          <label class="field-label" for="custom-prompt-provider">{$t('customPrompt.provider')}</label>
          {#if providers.length === 0}
            <div class="no-providers">{$t('customPrompt.noProviders')}</div>
          {:else}
            <Select
              id="custom-prompt-provider"
              value={providerId}
              options={providers.map((p) => ({ value: p.id, label: p.name }))}
              onchange={(id) => (providerId = id)}
            />
          {/if}
        </div>

        {#if error}
          <div class="error">{error}</div>
        {/if}
      </div>

      <div class="dialog-footer">
        <button onclick={() => (visible = false)} class="btn btn-secondary">
          {$t('common.cancel')}
        </button>
        <button onclick={handleSend} disabled={!canSend} class="btn btn-primary">
          {sending ? $t('customPrompt.opening') : $t('customPrompt.send')}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  /* Same surface as dialog.md-modal and the Settings dialog (app.css). */
  .dialog-backdrop {position:fixed;inset:0;display:flex;justify-content:center;background:#071e1b66;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);z-index:50;align-items:flex-start;padding-top:10vh}
  .dialog {width:min(520px,94vw);max-height:80vh;display:flex;flex-direction:column;overflow:hidden;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:16px;
    box-shadow:0 16px 48px #08282026,0 3px 9px #08282010;font:13px/1.45 "Segoe UI",sans-serif;}
  :global(html.dark) .dialog {box-shadow:0 18px 48px #0007}
  .dialog-header {display:flex;align-items:center;justify-content:space-between;padding:16px 14px 4px 20px}
  .dialog-title {font:23px/1.2 Georgia,serif;margin:0}
  .dialog-close {display:flex;align-items:center;justify-content:center;padding:7px;border-radius:9px;color:var(--muted);cursor:pointer;transition:background .12s}
  .dialog-close:hover {background:var(--wash);color:var(--accent)}
  button:focus-visible {outline:2px solid var(--accent);outline-offset:2px}
  .dialog-body {padding:12px 20px 18px;overflow-y:auto;display:flex;flex-direction:column;gap:14px}
  .field {display:flex;flex-direction:column;gap:6px}
  .field-row {flex-direction:row;align-items:center;justify-content:space-between;gap:12px}
  .field-label {font-weight:600}
  .field-hint {font-weight:400;font-size:12px;color:var(--muted);margin-left:6px}
  .selection-box {background:var(--desk);border:1px solid var(--line);border-left:3px solid var(--rust);border-radius:9px;padding:10px 12px;max-height:120px;overflow-y:auto;white-space:pre-wrap;word-break:break-word;user-select:text}
  .no-selection-hint {font-size:12px;color:var(--muted);margin:0}
  .prompt-input {width:100%;padding:10px 12px;font:13px/1.45 "Segoe UI",sans-serif;resize:vertical;background:var(--desk);border:1px solid var(--line);border-radius:9px;color:var(--ink);outline:none;transition:border-color .12s}
  .prompt-input:focus {border-color:var(--accent)}
  .prompt-input::placeholder {color:var(--muted)}
  .no-providers,.error {font-size:12px;color:var(--rust)}
  .error {padding:7px 11px;background:color-mix(in srgb,var(--rust) 12%,transparent);border-radius:9px}
  .dialog-footer {display:flex;justify-content:flex-end;gap:10px;padding:14px 20px;border-top:1px solid var(--line);background:var(--desk)}
  .btn {padding:7px 14px;border:1px solid var(--line);border-radius:9px;background:var(--paper);color:var(--ink);font:500 13px "Segoe UI",sans-serif;cursor:pointer;white-space:nowrap}
  .btn:hover:enabled {box-shadow:0 0 0 2px var(--line)}
  .btn-primary {background:var(--accent);border-color:transparent;color:var(--paper)}
  .btn-primary:disabled {opacity:.45;cursor:not-allowed}
</style>
