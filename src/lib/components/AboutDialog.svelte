<script lang="ts">
  import { onMount } from "svelte";
  import { X, ArrowUpRight } from "@lucide/svelte";
  import { getVersion } from "@tauri-apps/api/app";
  import license from "../../../LICENSE?raw";
  import mark from "$lib/assets/mark.svg";
  import { t } from "$lib/i18n";

  let { visible = $bindable(false) }: { visible: boolean } = $props();
  let appVersion = $state("");
  let dialog: HTMLDialogElement;
  onMount(() => { getVersion().then(v => appVersion = v).catch(() => {}); });
  $effect(() => { if (visible) dialog.showModal(); else dialog.close(); });
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal" aria-label={$t("about.title")} bind:this={dialog}
  oncancel={() => visible = false} onkeydown={e => e.stopPropagation()}
  onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible}
    <section>
      <button class="modal-x" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
      <img src={mark} alt="" width="58" height="58"/>
      <h2>MDViewer</h2>
      {#if appVersion}<small>{$t("about.version", { version: appVersion })}</small>{/if}
      <p>{$t("about.description")}</p>
      <div class="credit"><span>AY</span><div>{$t("about.credit")}<strong>Ali YEŞİLOĞLU</strong></div></div>
      <a href="https://github.com/vaibhav-kakde-in/mdhero" target="_blank" rel="noopener noreferrer">
        MDHero © 2026 Vaibhav Kakde <ArrowUpRight size={14}/>
      </a>
      <details><summary>MIT License</summary><div>{license}</div></details>
    </section>
  {/if}
</dialog>

<style>
  section {text-align:center;padding:30px;background:linear-gradient(var(--desk),var(--paper) 45%)}
  .modal-x {position:absolute;right:15px;top:15px}
  img {margin:auto}
  h2 {font:34px Georgia,serif;margin:8px 0}
  small {background:var(--wash);color:var(--accent);border-radius:20px;padding:4px 10px}
  p {margin:16px auto;color:var(--muted)}
  .credit {background:var(--desk);border:1px solid var(--line);border-radius:13px;display:flex;align-items:center;text-align:left;color:var(--muted);padding:15px;gap:13px;font-size:12px}
  span {border-radius:50%;background:var(--accent);color:var(--paper);font:18px/42px Georgia;text-align:center;width:42px}
  strong {display:block;font-size:15px;color:var(--ink);margin-top:2px}
  a {display:inline-flex;align-items:center;gap:4px;color:var(--accent);margin:20px 0 6px}
  a:hover {text-decoration:underline}
  details {font-size:12px;color:var(--muted)}
  summary {cursor:pointer}
  details div {white-space:pre-wrap;text-align:left;user-select:text;margin-top:10px}
</style>
