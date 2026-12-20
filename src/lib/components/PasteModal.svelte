<script lang="ts">
  import { isLlmEscaped, unescapeLlmOutput } from "$lib/utils/llm";
  import { MOD } from "$lib/utils/platform";
  import { isUrl, toRawUrl, urlToFileName } from "$lib/utils/url";
  import { renderFull } from "$lib/renderer/pipeline";
  import { tabStore } from "$lib/stores/tabs";
  import { document as docStore } from "$lib/stores/document";
  import { t, translate } from "$lib/i18n";

  let { visible = $bindable(false), defaultMode = "paste" }: { visible: boolean; defaultMode?: "paste" | "url" } = $props();

  let mode = $state<"paste" | "url">("paste");
  let text = $state("");
  let urlInput = $state("");
  let llmMode = $state(true);
  let autoDetected = $state(false);
  let urlLoading = $state(false);
  let urlError = $state("");

  function handleRender() {
    if (!text.trim()) return;

    let markdown = text;
    if (llmMode && isLlmEscaped(text)) {
      markdown = unescapeLlmOutput(text);
    }

    const result = renderFull(markdown);
    const now = new Date();
    const timeLabel = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const fileName = translate("pasteModal.pastedTitle", { time: timeLabel });

    const pastePath = `paste://${Date.now()}`;
    tabStore.addTab(pastePath, fileName, markdown, result.html, result.frontmatter, result.wordCount);

    docStore.set({
      filePath: pastePath,
      fileName,
      content: markdown,
      renderedHtml: result.html,
      frontmatter: result.frontmatter,
      wordCount: result.wordCount,
      loading: false,
      error: null,
    });

    text = "";
    visible = false;
  }

  async function handleFetchUrl() {
    const trimmed = urlInput.trim();
    if (!trimmed || !isUrl(trimmed)) {
      urlError = translate("pasteModal.errValidUrl");
      return;
    }

    urlLoading = true;
    urlError = "";

    try {
      const rawUrl = toRawUrl(trimmed);
      const res = await fetch(rawUrl);

      if (!res.ok) {
        if (res.status === 404) {
          urlError = translate("pasteModal.err404");
        } else if (res.status === 403) {
          urlError = translate("pasteModal.err403");
        } else {
          urlError = translate("pasteModal.errFetch", { status: res.status });
        }
        urlLoading = false;
        return;
      }

      const markdown = await res.text();

      // Check if it looks like markdown/text (not HTML or binary)
      if (markdown.trim().startsWith("<!DOCTYPE") || markdown.trim().startsWith("<html")) {
        urlError = translate("pasteModal.errHtml");
        urlLoading = false;
        return;
      }

      const result = renderFull(markdown);
      const fileName = urlToFileName(trimmed);
      const urlPath = `url://${trimmed}`;

      tabStore.addTab(urlPath, fileName, markdown, result.html, result.frontmatter, result.wordCount);

      docStore.set({
        filePath: urlPath,
        fileName,
        content: markdown,
        renderedHtml: result.html,
        frontmatter: result.frontmatter,
        wordCount: result.wordCount,
        loading: false,
        error: null,
      });

      urlInput = "";
      visible = false;
    } catch (err) {
      urlError = translate("pasteModal.errNetwork", { msg: err instanceof Error ? err.message : translate("pasteModal.errReach") });
    }

    urlLoading = false;
  }

  function handleInput() {
    if (text.length > 10) {
      autoDetected = isLlmEscaped(text);
    } else {
      autoDetected = false;
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      visible = false;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (mode === "paste") {
        handleRender();
      } else {
        handleFetchUrl();
      }
    }
  }

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === e.currentTarget) {
      visible = false;
    }
  }

  $effect(() => {
    if (visible) {
      text = "";
      urlInput = "";
      urlError = "";
      autoDetected = false;
      mode = defaultMode;
    }
  });
</script>

{#if visible}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="modal-backdrop" onkeydown={handleKeydown} onclick={handleBackdropClick}>
    <div class="modal">
      <div class="modal-header">
        <div class="modal-header-left">
          <div class="mode-tabs">
            <button class="mode-tab" class:active={mode === "paste"} onclick={() => (mode = "paste")}>{$t('pasteModal.tabPaste')}</button>
            <button class="mode-tab" class:active={mode === "url"} onclick={() => (mode = "url")}>{$t('pasteModal.tabUrl')}</button>
          </div>
          {#if mode === "paste" && autoDetected}
            <span class="llm-badge">{$t('pasteModal.llmDetected')}</span>
          {/if}
        </div>
        <div class="modal-header-right">
          {#if mode === "paste"}
            <label class="llm-toggle">
              <input type="checkbox" bind:checked={llmMode} />
              <span>{$t('pasteModal.llmMode')}</span>
            </label>
          {/if}
          <button aria-label={$t("common.close")} onclick={() => (visible = false)} class="modal-close">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="3" y1="3" x2="11" y2="11"/><line x1="11" y1="3" x2="3" y2="11"/></svg>
          </button>
        </div>
      </div>

      {#if mode === "paste"}
        <div class="modal-body">
          <textarea
            bind:value={text}
            oninput={handleInput}
            placeholder={$t('pasteModal.textareaPlaceholder')}
            class="modal-textarea"
          ></textarea>
        </div>

        <div class="modal-footer">
          <span class="modal-hint">{$t('pasteModal.enterToRender', { mod: MOD })}</span>
          <div class="modal-actions">
            <button onclick={() => (visible = false)} class="btn-cancel">{$t('common.cancel')}</button>
            <button onclick={handleRender} disabled={!text.trim()} class="btn-render">{$t('pasteModal.render')}</button>
          </div>
        </div>
      {:else}
        <div class="modal-body">
          <div class="url-input-row">
            <input
              type="text"
              bind:value={urlInput}
              placeholder="https://github.com/user/repo/blob/main/README.md"
              class="url-input"
            />
            <button onclick={handleFetchUrl} disabled={urlLoading || !urlInput.trim()} class="btn-render">
              {urlLoading ? $t('pasteModal.fetching') : $t('pasteModal.fetch')}
            </button>
          </div>
          {#if urlError}
            <div class="url-error">{urlError}</div>
          {/if}
          <div class="url-hints">
            <p class="url-hints-title">{$t('pasteModal.supportedUrls')}</p>
            <ul>
              <li>{$t('pasteModal.gitHub')}<code>github.com/user/repo/blob/main/file.md</code></li>
              <li>{$t('pasteModal.gist')}<code>gist.github.com/user/id</code></li>
              <li>{$t('pasteModal.gitLab')}<code>gitlab.com/user/repo/-/blob/main/file.md</code></li>
              <li>{$t('pasteModal.bitbucket')}<code>bitbucket.org/user/repo/src/main/file.md</code></li>
              <li>{$t('pasteModal.anyRaw')}<code>https://example.com/doc.md</code></li>
            </ul>
          </div>
        </div>

        <div class="modal-footer">
          <span class="modal-hint">{$t('pasteModal.enterToFetch', { mod: MOD })}</span>
          <div class="modal-actions">
            <button onclick={() => (visible = false)} class="btn-cancel">{$t('common.cancel')}</button>
          </div>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  /* Same surface as dialog.md-modal and the Settings dialog (app.css). */
  .modal-backdrop {position:fixed;inset:0;display:flex;justify-content:center;background:#071e1b66;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);z-index:50;align-items:center}
  .modal {width:min(600px,94vw);max-height:80vh;display:flex;flex-direction:column;overflow:hidden;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:16px;
    box-shadow:0 16px 48px #08282026,0 3px 9px #08282010;font:13px/1.45 "Segoe UI",sans-serif;}
  :global(html.dark) .modal {box-shadow:0 18px 48px #0007}
  .modal-header {display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 14px 4px 20px}
  .modal-header-left {display:flex;align-items:center;gap:10px}
  .modal-header-right {display:flex;align-items:center;gap:10px}
  button:focus-visible,.llm-toggle input:focus-visible {outline:2px solid var(--accent);outline-offset:2px}
  /* The same segmented control as View / Split / Edit in the toolbar. */
  .mode-tabs {display:flex;gap:2px;padding:3px;border-radius:10px;background:var(--desk);border:1px solid var(--line)}
  .mode-tab {padding:5px 13px;border-radius:7px;font-weight:500;color:var(--muted);cursor:pointer;transition:background .12s,color .12s}
  .mode-tab:hover:not(.active) {color:var(--accent)}
  .mode-tab.active {background:#1b5446;color:white}
  :global(html.dark) .mode-tab.active {background:var(--wash);color:var(--accent)}
  .llm-badge {font-size:11px;font-weight:500;padding:2px 9px;border-radius:20px;background:color-mix(in srgb,var(--rust) 14%,transparent);color:var(--rust)}
  .llm-toggle {display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);cursor:pointer}
  .llm-toggle input {accent-color:var(--accent)}
  .modal-close {display:flex;align-items:center;justify-content:center;padding:7px;border-radius:9px;color:var(--muted);cursor:pointer;transition:background .12s}
  .modal-close:hover {background:var(--wash);color:var(--accent)}
  .modal-body {padding:12px 20px 18px;flex:1}
  .modal-textarea {width:100%;height:240px;padding:12px;font-size:13px;font-family:Consolas,"SF Mono",Menlo,monospace;resize:none;background:var(--desk);border:1px solid var(--line);border-radius:9px;color:var(--ink);outline:none;transition:border-color .12s}
  .modal-textarea:focus,.url-input:focus {border-color:var(--accent)}
  .modal-textarea::placeholder,.url-input::placeholder {color:var(--muted)}
  .modal-footer {display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 20px;border-top:1px solid var(--line);background:var(--desk)}
  .modal-hint {color:var(--muted);font:11px Consolas,monospace}
  .modal-actions {display:flex;gap:10px}
  .btn-cancel,.btn-render {padding:7px 14px;border:1px solid var(--line);border-radius:9px;background:var(--paper);color:var(--ink);font:500 13px "Segoe UI",sans-serif;cursor:pointer;white-space:nowrap}
  .btn-render {background:var(--accent);border-color:transparent;color:var(--paper)}
  .btn-cancel:hover,.btn-render:hover:enabled {box-shadow:0 0 0 2px var(--line)}
  .btn-render:disabled {opacity:.4;cursor:default}
  .url-input-row {display:flex;gap:8px}
  .url-input {flex:1;min-width:0;padding:9px 12px;font-size:12px;font-family:Consolas,"SF Mono",Menlo,monospace;background:var(--desk);border:1px solid var(--line);border-radius:9px;color:var(--ink);outline:none;transition:border-color .12s}
  .url-error {margin-top:8px;padding:8px 12px;font-size:12px;color:var(--rust);background:color-mix(in srgb,var(--rust) 12%,transparent);border-radius:9px}
  .url-hints {margin-top:14px;padding:12px 14px;background:var(--desk);border:1px solid var(--line);border-radius:10px;font-size:12px;color:var(--muted)}
  .url-hints-title {font-weight:600;font-size:13px;margin:0 0 6px;color:var(--ink)}
  .url-hints ul {margin:0;padding:0 0 0 16px;list-style:disc}
  .url-hints li {margin:3px 0;line-height:1.5}
  .url-hints code {font:11px Consolas,monospace;padding:1px 4px;background:var(--wash);color:var(--accent);border-radius:5px}
  @media print {.modal-backdrop {display:none!important}}
</style>
