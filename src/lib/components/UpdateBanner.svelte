<script lang="ts">
  import { updateAvailable, updateDismissed, dismissUpdate } from "$lib/stores/updater";
  import { installUpdate, updateInstalling, updateProgress, updateError } from "$lib/stores/autoUpdate";
  import { t } from "$lib/i18n";

  async function openDownload() {
    const target = $updateAvailable?.download || $updateAvailable?.url;
    if (!target) return;
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(target);
    } catch {
      window.open(target, "_blank");
    }
  }

  async function openReleaseNotes() {
    if (!$updateAvailable?.url) return;
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl($updateAvailable.url);
    } catch {
      window.open($updateAvailable.url, "_blank");
    }
  }
</script>

{#if $updateAvailable && !$updateDismissed}
  <div class="banner" class:important={$updateAvailable.severity === "important"}>
    <div class="banner-icon">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 2v8M5 7l3 3 3-3" />
        <path d="M3 12v1h10v-1" />
      </svg>
    </div>
    <div class="banner-text">
      {#if $updateInstalling}
        <span class="banner-title">
          {#if $updateProgress >= 0}{$t('update.downloading', { progress: $updateProgress })}{:else}{$t('update.installing')}{/if}
        </span>
      {:else if $updateError}
        <span class="banner-title">{$t('update.failed')}</span>
        <span class="banner-notes" data-tip={$updateError}>{$updateError}</span>
      {:else}
        <span class="banner-title">{$t('update.available')}<strong>v{$updateAvailable.version}</strong></span>
        {#if $updateAvailable.notes}
          <span class="banner-notes" data-tip={$updateAvailable.notes}>{$updateAvailable.notes}</span>
        {/if}
      {/if}
    </div>
    <div class="banner-actions">
      {#if $updateInstalling}
        <!-- progress shown in the title while installing -->
      {:else if $updateError}
        <button class="banner-btn primary" onclick={openDownload}>{$t('update.downloadManually')}</button>
        <button class="banner-btn dismiss" onclick={dismissUpdate}>{$t('update.later')}</button>
      {:else}
        {#if $updateAvailable.url}
          <button class="banner-btn link" onclick={openReleaseNotes}>{$t('update.releaseNotes')}</button>
        {/if}
        <button class="banner-btn primary" onclick={installUpdate}>{$t('update.updateNow')}</button>
        <button class="banner-btn dismiss" onclick={dismissUpdate} data-tip={$t('update.dismiss')}>{$t('update.later')}</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .banner {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    background: var(--wash);
    border: 1px solid var(--line);
    border-radius: 12px;
    color: var(--accent);
  }
  :global(html.dark) .banner {
    background: rgba(69, 148, 117, 0.12);
    border-color: rgba(69, 148, 117, 0.25);
    color: var(--accent);
  }

  .banner.important {
    background: #FEF3C7;
    border-color: #FCD34D;
    color: #92400E;
  }
  :global(html.dark) .banner.important {
    background: rgba(245, 158, 11, 0.15);
    border-color: rgba(251, 191, 36, 0.3);
    color: #FCD34D;
  }

  .banner-icon {
    flex-shrink: 0;
    display: flex;
    align-items: center;
  }

  .banner-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .banner-title {
    font-size: 14px;
    font-weight: 600;
  }

  .banner-notes {
    font-size: 12px;
    opacity: 0.75;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .banner-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .banner-btn {
    padding: 7px 14px;
    font-size: 13px;
    font-weight: 600;
    border: none;
    border-radius: 9px;
    cursor: pointer;
    transition: background 0.12s, color 0.12s;
    white-space: nowrap;
    background: transparent;
    color: inherit;
  }

  /* Dark green with white text in the light theme; the dark theme's accent is
     a light green, so the text on it is dark. */
  .banner-btn.primary {
    background: #1b5446;
    color: #fff;
  }
  .banner-btn.primary:hover { background: #164639; }
  :global(html.dark) .banner-btn.primary { background: var(--accent); color: #0f1f1b; }
  :global(html.dark) .banner-btn.primary:hover { filter: brightness(1.08); }

  .banner-btn.link { text-decoration: underline; opacity: 0.85; }
  .banner-btn.link:hover { opacity: 1; }

  .banner-btn.dismiss { opacity: 0.7; }
  .banner-btn.dismiss:hover {
    opacity: 1;
    background: rgba(0, 0, 0, 0.06);
  }
  :global(html.dark) .banner-btn.dismiss:hover { background: rgba(255, 255, 255, 0.08); }

  @media print {
    .banner { display: none !important; }
  }
</style>
