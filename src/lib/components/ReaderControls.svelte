<script lang="ts">
  import { settings, MIN_FONT_SIZE, MAX_FONT_SIZE, MIN_LINE_HEIGHT, MAX_LINE_HEIGHT } from "$lib/stores/settings";
  import { t, type MessageKey } from "$lib/i18n";

  let { visible = false }: { visible: boolean } = $props();

  const FONT_KEYS: Record<string, MessageKey> = {
    sans: "reader.fontSans",
    serif: "reader.fontSerif",
    mono: "reader.fontMono",
  };
</script>

{#if visible}
  <div class="rc-panel">
    <div class="rc-arrow"></div>
    <h3 class="rc-title">{$t('reader.title')}</h3>

    <div class="rc-group">
      <span class="rc-label">{$t('reader.font')}</span>
      <div class="rc-segmented">
        {#each ["sans", "serif", "mono"] as font}
          <button
            onclick={() => settings.update((s) => ({ ...s, fontFamily: font as "sans" | "serif" | "mono" }))}
            class="rc-seg-btn"
            class:active={$settings.fontFamily === font}
          >
            {$t(FONT_KEYS[font])}
          </button>
        {/each}
      </div>
    </div>

    <div class="rc-group">
      <div class="rc-label-row">
        <span class="rc-label">{$t('reader.textSize')}</span>
        <span class="rc-value">{$settings.fontSize}px</span>
      </div>
      <input
        type="range"
        min={MIN_FONT_SIZE}
        max={MAX_FONT_SIZE}
        step="1"
        value={$settings.fontSize}
        oninput={(e) => settings.update((s) => ({ ...s, fontSize: parseInt(e.currentTarget.value) }))}
        class="rc-range"
      />
    </div>

    <div class="rc-group">
      <div class="rc-label-row">
        <span class="rc-label">{$t('reader.lineSpacing')}</span>
        <span class="rc-value">{$settings.lineHeight.toFixed(1)}</span>
      </div>
      <input
        type="range"
        min={MIN_LINE_HEIGHT}
        max={MAX_LINE_HEIGHT}
        step="0.1"
        value={$settings.lineHeight}
        oninput={(e) => settings.update((s) => ({ ...s, lineHeight: parseFloat(e.currentTarget.value) }))}
        class="rc-range"
      />
    </div>

    <div class="rc-group">
      <span class="rc-label">{$t('reader.longCodeLines')}</span>
      <div class="rc-segmented">
        <button
          onclick={() => settings.update((s) => ({ ...s, wrapCodeBlocks: false }))}
          class="rc-seg-btn"
          class:active={!$settings.wrapCodeBlocks}
        >
          {$t('reader.codeScroll')}
        </button>
        <button
          onclick={() => settings.update((s) => ({ ...s, wrapCodeBlocks: true }))}
          class="rc-seg-btn"
          class:active={$settings.wrapCodeBlocks}
        >
          {$t('reader.codeWrap')}
        </button>
      </div>
    </div>

    <div class="rc-group">
      <span class="rc-label">{$t('reader.widthMode')}</span>
      <div class="rc-segmented">
        <button
          onclick={() => settings.update((s) => ({ ...s, widthMode: "comfortable" }))}
          class="rc-seg-btn"
          class:active={$settings.widthMode === "comfortable"}
        >
          {$t('reader.comfortable')}
        </button>
        <button
          onclick={() => settings.update((s) => ({ ...s, widthMode: "wide" }))}
          class="rc-seg-btn"
          class:active={$settings.widthMode === "wide"}
        >
          {$t('reader.wide')}
        </button>
      </div>
    </div>

    <div class="rc-group" class:disabled={$settings.widthMode === "wide"} style="margin-bottom: 0;">
      <div class="rc-label-row">
        <span class="rc-label">{$t('reader.contentWidth')}</span>
        <span class="rc-value">{$settings.widthMode === "wide" ? $t('reader.wide') : `${$settings.maxWidth}px`}</span>
      </div>
      <input
        type="range"
        min="560"
        max="3840"
        step="80"
        value={$settings.maxWidth}
        disabled={$settings.widthMode === "wide"}
        oninput={(e) => settings.update((s) => ({ ...s, maxWidth: parseInt(e.currentTarget.value) }))}
        class="rc-range"
      />
    </div>
  </div>
{/if}

<style>
  /* A pop-over in the shared surface (app.css), like the context menu. */
  .rc-panel {position:fixed;right:12px;top:48px;width:256px;z-index:30;padding:16px;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:16px;
    box-shadow:0 16px 48px #08282026,0 3px 9px #08282010;font:13px/1.45 "Segoe UI",sans-serif;}
  :global(html.dark) .rc-panel {box-shadow:0 18px 48px #0007}
  .rc-arrow {display:none}
  .rc-title {font:bold 16px Georgia,serif;letter-spacing:-.3px;margin:0 0 14px}
  .rc-group {margin-bottom:15px}
  /* Content width has no effect while "Wide" is active — dim + block it so the
     dependency is visible rather than a silently dead slider. */
  .rc-group.disabled {opacity:.4}
  .rc-group.disabled .rc-range {cursor:not-allowed}
  .rc-label {font-size:12px;font-weight:600}
  .rc-label-row {display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
  .rc-value {font:11px Consolas,monospace;color:var(--muted)}
  .rc-segmented {display:flex;gap:2px;padding:3px;margin-top:7px;border-radius:10px;background:var(--desk);border:1px solid var(--line)}
  .rc-seg-btn {flex:1;padding:4px 0;border-radius:7px;font-size:12px;font-weight:500;color:var(--muted);cursor:pointer;transition:background .12s,color .12s}
  .rc-seg-btn:hover:not(.active) {color:var(--accent)}
  .rc-seg-btn:focus-visible {outline:2px solid var(--accent);outline-offset:1px}
  .rc-seg-btn.active {background:#1b5446;color:white}
  :global(html.dark) .rc-seg-btn.active {background:var(--wash);color:var(--accent)}
  .rc-range {width:100%;height:4px;-webkit-appearance:none;appearance:none;background:var(--line);border-radius:2px;outline:none;cursor:pointer}
  .rc-range::-webkit-slider-thumb {-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:var(--accent);cursor:pointer;border:2px solid var(--paper);box-shadow:0 1px 3px #0003}
  .rc-range:focus-visible::-webkit-slider-thumb {box-shadow:0 0 0 2px var(--accent)}
  @media print {.rc-panel {display:none!important}}
</style>
