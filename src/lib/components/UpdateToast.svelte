<script lang="ts">
  import { updateAvailable, updateDismissed, dismissUpdate } from "$lib/stores/updater";
  import { installUpdate, updateInstalling, updateProgress, updateError } from "$lib/stores/autoUpdate";
  import { tabStore, HOME_TAB_ID } from "$lib/stores/tabs";
  import { t } from "$lib/i18n";

  const { activeTabId } = tabStore;

  async function openRelease() {
    const target = $updateAvailable?.download || $updateAvailable?.url;
    if (!target) return;
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(target);
    } catch {
      window.open(target, "_blank");
    }
  }
</script>

<!-- Hide the toast on the home tab — UpdateBanner shows there instead. -->
{#if $updateAvailable && !$updateDismissed && $activeTabId !== HOME_TAB_ID}
  <div class="update-toast">
    <div class="update-content">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 2v8M5 7l3 3 3-3" />
        <path d="M3 12v1h10v-1" />
      </svg>
      <span class="update-text">
        {#if $updateInstalling}
          {#if $updateProgress >= 0}{$t('update.downloadingShort', { progress: $updateProgress })}{:else}{$t('update.installingShort')}{/if}
        {:else if $updateError}
          {$t('update.failed')}
        {:else}
          {$t('update.toastAvailable', { version: $updateAvailable.version })}
        {/if}
      </span>
    </div>
    <div class="update-actions">
      {#if $updateInstalling}
        <!-- buttons hidden while installing; progress shows in the text -->
      {:else if $updateError}
        <button class="update-btn download" onclick={openRelease}>{$t('update.downloadManually')}</button>
        <button class="update-btn dismiss" onclick={dismissUpdate}>{$t('update.later')}</button>
      {:else}
        <button class="update-btn download" onclick={installUpdate}>{$t('update.updateNow')}</button>
        <button class="update-btn dismiss" onclick={dismissUpdate}>{$t('update.later')}</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  /* The app's own surface (paper, 16px corners, the dialogs' shadow), big
     enough to be noticed: it is the only sign that an update is waiting. */
  .update-toast {
    position: fixed;
    bottom: 44px;
    right: 20px;
    z-index: 100;
    display: flex;
    flex-direction: column;
    gap: 14px;
    width: min(380px, calc(100vw - 40px));
    padding: 16px 16px 14px;
    background: var(--paper);
    color: var(--ink);
    border: 1px solid var(--line);
    border-radius: 16px;
    box-shadow: 0 16px 48px #08282026, 0 3px 9px #08282010;
    font: 14px "Segoe UI", system-ui, sans-serif;
    animation: slideUp 0.3s ease-out;
  }

  :global(html.dark) .update-toast {
    box-shadow: 0 18px 48px #0007;
  }

  @keyframes slideUp {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .update-content {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .update-content svg {
    box-sizing: content-box;
    width: 18px;
    height: 18px;
    padding: 9px;
    border-radius: 50%;
    background: var(--wash);
    color: var(--accent);
    flex-shrink: 0;
  }

  .update-text {
    font-weight: 600;
    line-height: 1.35;
  }

  .update-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }

  .update-actions:empty {
    display: none;
  }

  .update-btn {
    padding: 8px 16px;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    border: 1px solid transparent;
    border-radius: 9px;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;
    white-space: nowrap;
  }

  /* Dark green with white text in the light theme. In the dark theme the
     accent is a light green, so the text on it is dark. */
  .update-btn.download {
    background: #1b5446;
    color: #fff;
  }

  .update-btn.download:hover {
    background: #164639;
  }

  :global(html.dark) .update-btn.download {
    background: var(--accent);
    color: #0f1f1b;
  }

  :global(html.dark) .update-btn.download:hover {
    filter: brightness(1.08);
  }

  .update-btn.dismiss {
    background: transparent;
    border-color: var(--line);
    color: var(--ink);
  }

  .update-btn.dismiss:hover {
    background: var(--wash);
    color: var(--accent);
  }

  @media print {
    .update-toast { display: none !important; }
  }
</style>
