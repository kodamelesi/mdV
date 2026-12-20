<script lang="ts">
  import { X, ArrowUpRight } from "@lucide/svelte";
  import { t, locale } from "$lib/i18n";
  import { RELEASES, notesFor } from "$lib/changelog";

  let { visible = $bindable(false), currentVersion = "" }: { visible: boolean; currentVersion?: string } = $props();
  let dialog: HTMLDialogElement;
  $effect(() => { if (visible) dialog.showModal(); else dialog.close(); });

  const day = $derived(new Intl.DateTimeFormat($locale, { dateStyle: "long", timeZone: "UTC" }));
  function formatDate(date: string): string {
    const parsed = new Date(date + "T00:00:00Z");
    return Number.isNaN(parsed.getTime()) ? date : day.format(parsed);
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal whats-new" aria-label={$t("whatsNew.title")} bind:this={dialog}
  oncancel={() => visible = false} onkeydown={e => e.stopPropagation()}
  onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible}
    <header>
      <h2>{$t("whatsNew.title")}</h2>
      <button class="modal-x" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
    </header>
    <div class="releases">
      {#each RELEASES as release (release.version)}
        <section class:current={release.version === currentVersion}>
          <h3>
            <span class="version">{$t("about.version", { version: release.version })}</span>
            {#if release.version === currentVersion}<span class="pill">{$t("whatsNew.current")}</span>{/if}
            <time datetime={release.date}>{formatDate(release.date)}</time>
          </h3>
          <ul>
            {#each notesFor(release, $locale) as note}<li>{note}</li>{/each}
          </ul>
        </section>
      {/each}
    </div>
    <footer>
      <a href="https://github.com/kodamelesi/mdV/releases" target="_blank" rel="noopener noreferrer">
        {$t("whatsNew.allReleases")} <ArrowUpRight size={14}/>
      </a>
    </footer>
  {/if}
</dialog>

<style>
  dialog.whats-new {width:min(600px,94vw); max-height:min(720px,88dvh); overflow:hidden}
  dialog.whats-new[open] {display:flex; flex-direction:column}
  header {display:flex; align-items:center; justify-content:space-between; padding:18px 16px 14px 24px; border-bottom:1px solid var(--line)}
  h2 {font:23px Georgia,serif; margin:0; color:var(--ink)}
  .releases {overflow-y:auto; padding:6px 24px 10px; user-select:text}
  section {padding:16px 0 14px; border-bottom:1px solid var(--line)}
  section:last-child {border-bottom:0}
  h3 {display:flex; align-items:center; gap:9px; margin:0 0 9px; font-size:13px}
  .version {font:17px Georgia,serif; color:var(--ink)}
  .pill {background:var(--wash); color:var(--accent); border-radius:20px; padding:2px 9px; font-size:11px; font-weight:600}
  time {margin-left:auto; color:var(--muted); font-size:12px; font-weight:400}
  ul {margin:0; padding-left:18px; list-style:disc; color:var(--ink); line-height:1.55}
  li {margin:5px 0}
  li::marker {color:var(--accent)}
  section:not(.current) li {color:var(--muted)}
  footer {padding:11px 24px 13px; border-top:1px solid var(--line); background:var(--desk)}
  a {display:inline-flex; align-items:center; gap:4px; color:var(--accent); font-size:12px}
  a:hover {text-decoration:underline}
</style>
