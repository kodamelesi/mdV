<script lang="ts">
  import { untrack } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { shortcutText } from "$lib/shortcuts";
  import { open as openDirDialog } from "@tauri-apps/plugin-dialog";
  import { openFile, openFileDialog } from "$lib/tauri/files";
  import { recentFiles, removeRecentFile } from "$lib/stores/recents";
  import { pinnedFolders } from "$lib/stores/pinned";
  import { scanPinnedFolders, onWindowFocus, type MdFile } from "$lib/tauri/pinned-files";
  import { isUrl, toRawUrl, urlToFileName } from "$lib/utils/url";
  import { renderFull } from "$lib/renderer/pipeline";
  import { tabStore } from "$lib/stores/tabs";
  import { document as docStore } from "$lib/stores/document";
  import { basename, shortenHomePath } from "$lib/utils/path";
  import { t, translate, formatRelativeTime } from "$lib/i18n";

  let { visible = $bindable(false) }: { visible: boolean } = $props();

  let urlInput = $state("");
  let urlLoading = $state(false);
  let urlError = $state("");

  interface PlanFile {
    name: string;
    path: string;
    modified: number;
  }

  let plans = $state<PlanFile[]>([]);
  let plansLoading = $state(false);
  let activeTab = $state<"recent" | "plans" | "folders">("recent");
  let folderFiles = $state<Record<string, MdFile[]>>({});
  let expandedDialogFolders = $state<Set<string>>(new Set());

  function toggleDialogFolder(path: string) {
    const next = new Set(expandedDialogFolders);
    if (next.has(path)) {
      next.delete(path);
    } else {
      next.add(path);
    }
    expandedDialogFolders = next;
  }

  async function loadPlans() {
    plansLoading = true;
    try {
      plans = await invoke<PlanFile[]>("list_claude_plans");
    } catch {
      plans = [];
    }
    plansLoading = false;
  }

  async function handleFetchUrl() {
    const trimmed = urlInput.trim();
    if (!trimmed || !isUrl(trimmed)) {
      urlError = translate("openDialog.errValidUrl");
      return;
    }
    urlLoading = true;
    urlError = "";
    try {
      const rawUrl = toRawUrl(trimmed);
      const res = await fetch(rawUrl);
      if (!res.ok) {
        urlError = res.status === 404 ? translate("openDialog.err404") : res.status === 403 ? translate("openDialog.err403") : translate("openDialog.errFailed", { status: res.status });
        urlLoading = false;
        return;
      }
      const markdown = await res.text();
      if (markdown.trim().startsWith("<!DOCTYPE") || markdown.trim().startsWith("<html")) {
        urlError = translate("openDialog.errHtml");
        urlLoading = false;
        return;
      }
      const result = renderFull(markdown);
      const fileName = urlToFileName(trimmed);
      const urlPath = `url://${trimmed}`;
      tabStore.addTab(urlPath, fileName, markdown, result.html, result.frontmatter, result.wordCount);
      docStore.set({ filePath: urlPath, fileName, content: markdown, renderedHtml: result.html, frontmatter: result.frontmatter, wordCount: result.wordCount, loading: false, error: null });
      urlInput = "";
      visible = false;
    } catch (err) {
      urlError = translate("openDialog.errNetwork", { msg: err instanceof Error ? err.message : translate("openDialog.errReach") });
    }
    urlLoading = false;
  }

  function handleOpenSystem() {
    visible = false;
    openFileDialog();
  }

  function handleOpenFile(path: string) {
    visible = false;
    openFile(path);
  }

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === e.currentTarget) {
      visible = false;
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      visible = false;
    }
  }

  function formatTime(ts: number): string {
    return formatRelativeTime(ts, $t);
  }


  function formatPlanName(name: string): string {
    return name.replace(/\.md$/, "").replace(/[-_]/g, " ");
  }

  // Read every pinned folder fresh each time: the dialog stays mounted, so a
  // list read once used to be kept until a restart (#228). Scans can finish
  // out of order, so a result is only shown if its scan started after the
  // one on screen.
  let scansStarted = 0;
  let scanShown = 0;
  async function loadFolderFiles() {
    const scan = ++scansStarted;
    const files = await scanPinnedFolders($pinnedFolders);
    if (scan > scanShown) {
      scanShown = scan;
      folderFiles = files;
    }
  }

  // Coming back to MDViewer with the dialog open picks up files added meanwhile.
  $effect(() => onWindowFocus(() => { if (visible) void loadFolderFiles(); }));

  async function handleAddFolder() {
    try {
      const selected = await openDirDialog({ directory: true, multiple: false });
      if (selected && typeof selected === "string") {
        pinnedFolders.add(selected);
        expandedDialogFolders = new Set(expandedDialogFolders).add(selected);
      }
    } catch {}
  }


  $effect(() => {
    if (visible && activeTab === "plans") {
      loadPlans();
    }
  });

  $effect(() => {
    if (visible && activeTab === "folders") {
      loadFolderFiles();
    }
  });

  // Each time the dialog opens, and only then: reading the pinned folders here
  // without `untrack` ran this again when one was pinned, which switched back
  // to the Recent tab.
  $effect(() => {
    if (!visible) return;
    untrack(() => {
      activeTab = "recent";
      urlInput = "";
      urlError = "";
      // Auto-expand all folders
      expandedDialogFolders = new Set($pinnedFolders);
      // Preload in background
      loadPlans();
      loadFolderFiles();
    });
  });
</script>

{#if visible}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="dialog-backdrop" onclick={handleBackdropClick} onkeydown={handleKeydown}>
    <div class="dialog">
      <!-- Header -->
      <div class="dialog-header">
        <h2 class="dialog-title">{$t('openDialog.title')}</h2>
        <button aria-label={$t("common.close")} onclick={() => (visible = false)} class="dialog-close">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="3" y1="3" x2="11" y2="11"/><line x1="11" y1="3" x2="3" y2="11"/></svg>
        </button>
      </div>

      <!-- Browse button -->
      <div class="browse-section">
        <button onclick={handleOpenSystem} class="browse-btn">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 5l4-3h8v11H2V5z"/><line x1="2" y1="5" x2="6" y2="5"/>
          </svg>
          <span>{$t('openDialog.browse')}</span>
          <span class="browse-hint">{$shortcutText.open}</span>
        </button>
        <div class="url-row">
          <input
            type="text"
            bind:value={urlInput}
            placeholder={$t('openDialog.urlPlaceholder')}
            class="url-input-sm"
            onkeydown={(e) => e.key === 'Enter' && handleFetchUrl()}
          />
          <button onclick={handleFetchUrl} disabled={urlLoading || !urlInput.trim()} class="url-fetch-btn">
            {urlLoading ? "..." : $t('openDialog.fetch')}
          </button>
        </div>
        {#if urlError}
          <div class="url-error-sm">{urlError}</div>
        {/if}
      </div>

      <!-- Tabs -->
      <div class="dialog-tabs">
        <button
          class="dialog-tab"
          class:active={activeTab === "recent"}
          onclick={() => (activeTab = "recent")}
        >
          {$t('openDialog.recent')}
          {#if $recentFiles.length > 0}
            <span class="tab-count">{$recentFiles.length}</span>
          {/if}
        </button>
        <button
          class="dialog-tab"
          class:active={activeTab === "folders"}
          onclick={() => { activeTab = "folders"; loadFolderFiles(); }}
        >
          {$t('openDialog.folders')}
          {#if $pinnedFolders.length > 0}
            <span class="tab-count">{$pinnedFolders.length}</span>
          {/if}
        </button>
        <button
          class="dialog-tab"
          class:active={activeTab === "plans"}
          onclick={() => { activeTab = "plans"; loadPlans(); }}
        >
          {$t('openDialog.plans')}
          {#if plans.length > 0}
            <span class="tab-count">{plans.length}</span>
          {/if}
        </button>
      </div>

      <!-- Content -->
      <div class="dialog-content">
        {#if activeTab === "recent"}
          {#if $recentFiles.length === 0}
            <div class="empty-list">
              <p>{$t('openDialog.noRecent')}</p>
            </div>
          {:else}
            {#each $recentFiles as file (file.path)}
              <button class="file-item" onclick={() => handleOpenFile(file.path)}>
                <div class="file-icon">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><rect x="2" y="1" width="10" height="12" rx="1.5"/><line x1="4.5" y1="4" x2="9.5" y2="4"/><line x1="4.5" y1="6.5" x2="8" y2="6.5"/><line x1="4.5" y1="9" x2="9" y2="9"/></svg>
                </div>
                <div class="file-info">
                  <span class="file-name">{file.name}</span>
                  <span class="file-path">{shortenHomePath(file.path)}</span>
                </div>
                <span class="file-time">{formatTime(file.openedAt)}</span>
              </button>
            {/each}
          {/if}
        {:else if activeTab === "folders"}
          {#if $pinnedFolders.length === 0}
            <div class="empty-list">
              <p>{$t('openDialog.noPinned')}</p>
              <button class="add-folder-btn" onclick={handleAddFolder}>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="7" y1="3" x2="7" y2="11"/><line x1="3" y1="7" x2="11" y2="7"/></svg>
                {$t('openDialog.pinFolder')}
              </button>
            </div>
          {:else}
            {#each $pinnedFolders as folder (folder)}
              <div class="folder-section">
                <button class="folder-header" onclick={() => toggleDialogFolder(folder)}>
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" class="folder-chevron" class:expanded={expandedDialogFolders.has(folder)}>
                    <path d="M3 1l4 4-4 4"/>
                  </svg>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1.5 4.5l3-2.5h8v9H1.5V4.5z"/><line x1="1.5" y1="4.5" x2="4.5" y2="4.5"/>
                  </svg>
                  <span class="folder-name">{basename(folder)}</span>
                  <span class="folder-file-count">{folderFiles[folder]?.length ?? '...'}</span>
                  <span class="folder-path">{shortenHomePath(folder)}</span>
                </button>
                {#if expandedDialogFolders.has(folder)}
                  {#if folderFiles[folder]}
                    {#each folderFiles[folder] as file (file.path)}
                      <button class="file-item file-item-nested" onclick={() => handleOpenFile(file.path)}>
                        <div class="file-icon">
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><rect x="2" y="1" width="10" height="12" rx="1.5"/><line x1="4.5" y1="4" x2="9.5" y2="4"/><line x1="4.5" y1="6.5" x2="8" y2="6.5"/><line x1="4.5" y1="9" x2="9" y2="9"/></svg>
                        </div>
                        <div class="file-info">
                          <span class="file-name">{file.name}</span>
                          {#if file.rel_path !== file.name}
                            <span class="file-path">{file.rel_path}</span>
                          {/if}
                        </div>
                        <span class="file-time">{formatTime(file.modified)}</span>
                      </button>
                    {/each}
                  {:else}
                    <div class="folder-loading-inline">{$t('common.loading')}</div>
                  {/if}
                {/if}
              </div>
            {/each}
            <button class="add-folder-inline" onclick={handleAddFolder}>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="6" y1="2" x2="6" y2="10"/><line x1="2" y1="6" x2="10" y2="6"/></svg>
              {$t('openDialog.addFolder')}
            </button>
          {/if}
        {:else}
          {#if plansLoading}
            <div class="empty-list">
              <p>{$t('openDialog.loadingPlans')}</p>
            </div>
          {:else if plans.length === 0}
            <div class="empty-list">
              <p>{$t('openDialog.noPlans')}</p>
              <span class="empty-hint">{$t('openDialog.plansHint')}</span>
            </div>
          {:else}
            {#each plans as plan (plan.path)}
              <button class="file-item" onclick={() => handleOpenFile(plan.path)}>
                <div class="file-icon plan-icon">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><rect x="2" y="1" width="10" height="12" rx="1.5"/><polyline points="5,5 6.5,6.5 9,4"/><line x1="4.5" y1="8.5" x2="9.5" y2="8.5"/><line x1="4.5" y1="10.5" x2="8" y2="10.5"/></svg>
                </div>
                <div class="file-info">
                  <span class="file-name">{formatPlanName(plan.name)}</span>
                  <span class="file-path">{shortenHomePath(plan.path)}</span>
                </div>
                <span class="file-time">{formatTime(plan.modified)}</span>
              </button>
            {/each}
          {/if}
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  /* Same surface as dialog.md-modal and the Settings dialog (app.css). */
  .dialog-backdrop {position:fixed;inset:0;display:flex;justify-content:center;background:#071e1b66;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);z-index:50;align-items:flex-start;padding-top:10vh}
  .dialog {width:min(500px,94vw);max-height:76vh;display:flex;flex-direction:column;overflow:hidden;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:16px;
    box-shadow:0 16px 48px #08282026,0 3px 9px #08282010;font:13px/1.45 "Segoe UI",sans-serif;}
  :global(html.dark) .dialog {box-shadow:0 18px 48px #0007}
  .dialog-header {display:flex;align-items:center;justify-content:space-between;padding:16px 14px 6px 20px}
  .dialog-title {font:23px/1.2 Georgia,serif;margin:0}
  .dialog-close {display:flex;align-items:center;justify-content:center;padding:7px;border-radius:9px;color:var(--muted);cursor:pointer;transition:background .12s}
  .dialog-close:hover {background:var(--wash);color:var(--accent)}
  button:focus-visible,input:focus-visible {outline:2px solid var(--accent);outline-offset:2px}
  .browse-section {padding:10px 20px 14px}
  .browse-btn {display:flex;align-items:center;gap:10px;width:100%;min-height:38px;padding:0 12px;border:1px solid var(--line);border-radius:9px;background:var(--desk);font-weight:500;cursor:pointer;transition:background .12s}
  .browse-btn svg {color:var(--accent);flex:none}
  .browse-btn:hover {background:var(--wash);color:var(--accent)}
  .browse-hint {margin-left:auto;color:var(--muted);font:11px Consolas,monospace}
  .url-row {display:flex;gap:8px;margin-top:8px}
  .url-input-sm {flex:1;min-width:0;padding:8px 11px;font-size:12px;font-family:Consolas,"SF Mono",Menlo,monospace;background:var(--desk);border:1px solid var(--line);border-radius:9px;color:var(--ink);outline:none;transition:border-color .12s}
  .url-input-sm:focus {border-color:var(--accent);outline:none}
  .url-input-sm::placeholder {color:var(--muted);font-family:"Segoe UI",sans-serif}
  .url-fetch-btn {padding:7px 14px;border:1px solid var(--line);border-radius:9px;background:var(--paper);color:var(--ink);font:500 13px "Segoe UI",sans-serif;cursor:pointer;white-space:nowrap;background:var(--accent);border-color:transparent;color:var(--paper)}
  .url-fetch-btn:hover:enabled {box-shadow:0 0 0 2px var(--line)}
  .url-fetch-btn:disabled {opacity:.4;cursor:default}
  .url-error-sm {margin-top:7px;font-size:12px;color:var(--rust)}
  .dialog-tabs {display:flex;gap:20px;padding:0 20px;border-bottom:1px solid var(--line)}
  .dialog-tab {display:flex;align-items:center;gap:6px;padding:8px 0;margin-bottom:-1px;font-weight:500;color:var(--muted);border-bottom:2px solid transparent;cursor:pointer;transition:color .12s}
  .dialog-tab:hover {color:var(--ink)}
  .dialog-tab.active {color:var(--accent);border-bottom-color:var(--accent);font-weight:600}
  .tab-count,.folder-file-count {font-size:11px;font-weight:500;padding:1px 7px;border-radius:20px;background:var(--wash);color:var(--accent);font-variant-numeric:tabular-nums;letter-spacing:0;text-transform:none}
  .dialog-content {flex:1;overflow-y:auto;padding:6px;max-height:50vh;scrollbar-width:thin}
  .file-item {display:flex;align-items:center;gap:11px;width:100%;padding:7px 12px;border-radius:9px;text-align:left;cursor:pointer;transition:background .12s}
  .file-item:hover {background:var(--wash)}
  .file-icon {display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:var(--wash);color:var(--accent);flex:none}
  .file-item:hover .file-icon {background:var(--paper)}
  .plan-icon {background:color-mix(in srgb,var(--rust) 14%,transparent);color:var(--rust)}
  .file-info {flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
  .file-name {font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .file-item:hover .file-name {color:var(--accent)}
  .file-path {font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .file-time {font-size:11px;color:var(--muted);white-space:nowrap;flex:none}
  .empty-list {display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 16px;gap:4px}
  .empty-list p {color:var(--muted);margin:0}
  .empty-hint {font-size:12px;color:var(--muted)}
  .folder-section + .folder-section {border-top:1px solid var(--line);margin-top:4px;padding-top:4px}
  .folder-header {display:flex;align-items:center;gap:7px;width:100%;padding:7px 12px;border-radius:9px;font-weight:600;color:var(--muted);text-align:left;cursor:pointer;transition:background .12s}
  .folder-header:hover {background:var(--wash);color:var(--accent)}
  .folder-chevron {transition:transform .15s;flex:none}
  .folder-chevron.expanded {transform:rotate(90deg)}
  .folder-name {color:var(--ink)}
  .folder-path {margin-left:auto;font-size:11px;font-weight:400;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:190px}
  .file-item-nested {padding-left:26px}
  .folder-loading-inline {padding:8px 26px;font-size:12px;color:var(--muted)}
  .add-folder-btn,.add-folder-inline {display:flex;align-items:center;justify-content:center;gap:6px;border:1px dashed var(--line);border-radius:9px;padding:7px 14px;font-size:12px;font-weight:500;color:var(--muted);cursor:pointer;transition:background .12s,color .12s,border-color .12s}
  .add-folder-btn {margin-top:8px}
  .add-folder-inline {width:calc(100% - 12px);margin:8px 6px 4px}
  .add-folder-btn:hover,.add-folder-inline:hover {background:var(--wash);color:var(--accent);border-color:var(--accent)}
  @media print {.dialog-backdrop {display:none!important}}
</style>
