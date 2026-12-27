<script lang="ts">
  import { onMount } from "svelte";
  import { Minus, Square, Copy, X } from "@lucide/svelte";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { t } from "$lib/i18n";

  const appWindow = getCurrentWindow();
  let maximized = $state(false);
  async function updateState() {
    maximized = await appWindow.isMaximized();
  }
  onMount(() => {
    void updateState();
    const off = appWindow.onResized(updateState);
    return () => { void off.then(unlisten => unlisten()); };
  });
</script>

<div class="caption" data-tauri-drag-region="false">
  <button data-tip={$t("menu.minimize")} aria-label={$t("menu.minimize")} onclick={()=>appWindow.minimize()}><Minus size={16}/></button>
  <button data-tip={$t(maximized ? "workspace.restore" : "menu.maximize")} aria-label={$t(maximized ? "workspace.restore" : "menu.maximize")} onclick={()=>appWindow.toggleMaximize()}>
    {#if maximized}<Copy size={13}/>{:else}<Square size={12}/>{/if}
  </button>
  <button class="close" data-tip={$t("common.close")} aria-label={$t("common.close")} onclick={()=>appWindow.close()}><X size={17}/></button>
</div>

<style>
  .caption {display:flex;align-items:stretch;height:44px;flex:none}
  button {width:45px;display:grid;place-items:center;cursor:default;color:inherit;transition:background .12s}
  button:hover {background:color-mix(in srgb,currentColor 12%,transparent)}
  .close:hover {background:#c63939;color:white}
  button:focus-visible {outline-offset:-4px}
  @media(max-width:900px) {button{width:36px}}
  @media(max-width:600px) {button{width:30px}}
  @media print {.caption{display:none}}
</style>
