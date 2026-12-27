<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { shortcutText } from "$lib/shortcuts";
  import { open } from "@tauri-apps/plugin-dialog";
  import { openFileDialog, openFile, newDocument } from "../tauri/files";
  import { recentFiles, clearRecentFiles } from "../stores/recents";
  import { pinnedFolders } from "../stores/pinned";
  import { scanPinnedFolders, onWindowFocus, type MdFile } from "../tauri/pinned-files";
  import { settings, stepFontSize, DEFAULT_FONT_SIZE } from "../stores/settings";
  import UpdateBanner from "./UpdateBanner.svelte";
  import { basename, shortenHomePath } from "$lib/utils/path";
  import { locale, t, formatRelativeTime } from "$lib/i18n";
  import Landscape from "./Landscape.svelte";
  import {FolderOpen,Plus,Minus,FileText,ClipboardPaste,Link2,FolderPlus,NotebookPen,CalendarDays,ListChecks,ChevronRight} from "@lucide/svelte";

  let { onPaste, onOpenUrl = () => {} }: { onPaste: () => void; onOpenUrl?: () => void } = $props();

  interface PlanFile {
    name: string;
    path: string;
    modified: number;
  }

  let plans = $state<PlanFile[]>([]);
  let folderFiles = $state<Record<string, MdFile[]>>({});
  let plansHidden = $state(localStorage.getItem("mdhero_plans_hidden") === "true");

  function hidePlans() {
    plansHidden = true;
    localStorage.setItem("mdhero_plans_hidden", "true");
  }

  function showPlans() {
    plansHidden = false;
    localStorage.removeItem("mdhero_plans_hidden");
  }

  $effect(() => {
    invoke<PlanFile[]>("list_claude_plans").then((p) => { plans = p; }).catch(() => {});
  });

  // Pinned folders are read fresh on mount, when the pinned list changes, and
  // when the window regains focus, so files added by another program show
  // without a restart (#228). The old list stays on screen until the new one
  // is in. Scans can finish out of order, so a result is only shown if its
  // scan started after the one on screen.
  let scansStarted = 0;
  let scanShown = 0;
  async function refreshFolders(folders: readonly string[]) {
    const scan = ++scansStarted;
    const files = await scanPinnedFolders(folders);
    if (scan > scanShown) {
      scanShown = scan;
      folderFiles = files;
    }
  }
  $effect(() => {
    void refreshFolders($pinnedFolders);
  });
  $effect(() => onWindowFocus(() => void refreshFolders($pinnedFolders)));

  async function addPinnedFolder() {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (selected && typeof selected === "string") {
        pinnedFolders.add(selected);
      }
    } catch {}
  }

  function removePinnedFolder(e: MouseEvent, path: string) {
    e.stopPropagation();
    pinnedFolders.remove(path);
    const { [path]: _, ...rest } = folderFiles;
    folderFiles = rest;
  }


  function formatTime(ts: number): string {
    return formatRelativeTime(ts, $t);
  }


  function formatPlanName(name: string): string {
    return name.replace(/\.md$/, "").replace(/[-_]/g, " ");
  }

  // Scale home screen UI based on font size setting (17px = 1.0)
  let scale = $derived($settings.fontSize / DEFAULT_FONT_SIZE);
  let filter = $state("");
  const recent = $derived($recentFiles.filter(file => file.path.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase())));
  const templates = $derived([
    {icon:NotebookPen,title:$t("empty.meeting"),body:"## "+$t("empty.notes")+"\n\n- \n\n## "+$t("empty.tasks")+"\n\n- [ ] "},
    {icon:CalendarDays,title:$t("empty.week"),body:Array.from({length:7},(_,i)=>"## "+new Intl.DateTimeFormat($locale,{weekday:"long"}).format(new Date(2024,0,1+i))+"\n\n- [ ] ").join("\n\n")},
    {icon:ListChecks,title:$t("empty.project"),body:"## "+$t("empty.notes")+"\n\n> ...\n\n## "+$t("empty.tasks")+"\n\n- [ ] ...\n- [ ] ...\n- [ ] ..."}
  ]);
</script>

<div class="empty-root" style="zoom: {scale};">
  <UpdateBanner />
  <section class="panorama">
    <Landscape />
    <div class="intro">
      <h1>{$t('empty.workspace')}</h1>
      <div class="start">
        <button onclick={openFileDialog}><FolderOpen size={17}/>{$t('empty.openFile')}</button>
        <button onclick={() => (window as unknown as { __mdhero_menu: (id: string) => void }).__mdhero_menu("open_folder")}><FolderPlus size={17}/>{$t('workspace.folder')}</button>
        <button onclick={() => newDocument()}><Plus size={17}/>{$t('empty.newDocument')}</button>
      </div>
    </div>
  </section>
  {#snippet fileRow(name: string, path: string, time: string, onClick: () => void, variant: 'file' | 'plan', fullPath: string)}
    <button class="item" data-file-path={fullPath} onclick={onClick} data-tip={path || name}>
      <span class="tile">{#if variant==='plan'}<ListChecks size={18}/>{:else}<FileText size={18}/>{/if}</span>
      <span class="info"><strong>{name}</strong>{#if path}<small>{path}</small>{/if}</span>
      <time>{time}</time>
    </button>
  {/snippet}
  {#snippet templatesList()}
    <section class="section">
      <h2>{$t('empty.templates')}</h2>
      {#each templates as tpl}
        <button class="item template" onclick={() => newDocument("# "+tpl.title+"\n\n"+tpl.body)}>
          <span class="tile"><tpl.icon size={18}/></span><strong>{tpl.title}</strong><ChevronRight size={15}/>
        </button>
      {/each}
    </section>
  {/snippet}
  <div class="columns">
    <div class="library">
      {#if $recentFiles.length}
        <section class="section">
          <div class="section-header">
            <h2>{$t("empty.recentFiles")}</h2>
            <input type="search" bind:value={filter} placeholder={$t('empty.filter')} aria-label={$t('empty.filter')} />
            <button class="section-action" onclick={() => {filter="";clearRecentFiles()}}>{$t("empty.clear")}</button>
          </div>
          {#each recent as file (file.path)}
            {@render fileRow(file.name,shortenHomePath(file.path),formatTime(file.openedAt),()=>openFile(file.path),'file', file.path)}
          {:else}
            <p class="card-empty">{$t("empty.none")}</p>
          {/each}
        </section>
      {:else}
        {@render templatesList()}
      {/if}
            {#if plans.length > 0 && !plansHidden}
        <div class="section">
          <div class="section-header">
            <h2 class="section-title">
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><rect x="2" y="1" width="10" height="12" rx="1.5"/><polyline points="5,5 6.5,6.5 9,4"/><line x1="4.5" y1="8.5" x2="9.5" y2="8.5"/><line x1="4.5" y1="10.5" x2="8" y2="10.5"/></svg>
              {$t('empty.claudePlans')}
            </h2>
            <span class="section-count">{plans.length}</span>
            <button class="section-close" onclick={hidePlans} data-tip={$t('empty.hidePlans')} aria-label={$t('empty.hidePlans')}>
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="2" y1="2" x2="8" y2="8"/><line x1="8" y1="2" x2="2" y2="8"/></svg>
            </button>
          </div>
          <div class="card card-scroll uniform-card">
            {#each plans as plan (plan.path)}
              {@render fileRow(formatPlanName(plan.name), shortenHomePath(plan.path), formatTime(plan.modified), () => openFile(plan.path), 'plan', plan.path)}
            {/each}
          </div>
        </div>
      {/if}

      {#each $pinnedFolders as folder (folder)}
        <div class="section">
          <div class="section-header">
            <h2 class="section-title">
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 4.5l3-2.5h8v9H1.5V4.5z"/><line x1="1.5" y1="4.5" x2="4.5" y2="4.5"/></svg>
              {basename(folder)}
            </h2>
            <span class="section-count">{folderFiles[folder]?.length ?? '...'}</span>
            <button class="section-action unpin" onclick={(e) => removePinnedFolder(e, folder)} data-tip={$t('empty.unpin')} aria-label={$t('empty.unpin')}>
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="2" y1="2" x2="8" y2="8"/><line x1="8" y1="2" x2="2" y2="8"/></svg>
            </button>
          </div>
          <div class="card card-scroll uniform-card">
            {#if !folderFiles[folder]}
              <div class="card-empty">{$t('common.loading')}</div>
            {:else if folderFiles[folder].length === 0}
              <div class="card-empty">{$t('empty.noMarkdown')}</div>
            {:else}
              {#each folderFiles[folder] as file (file.path)}
                {@render fileRow(file.name, file.rel_path !== file.name ? file.rel_path : '', formatTime(file.modified), () => openFile(file.path), 'file', file.path)}
              {/each}
            {/if}
          </div>
        </div>
      {/each}

    </div>
    <aside>
      <section class="section">
        <h2>{$t('empty.actions')}</h2>
        <button class="action" onclick={onPaste}><ClipboardPaste size={17}/>{$t('toolbar.paste')}<kbd>{$shortcutText.paste_md}</kbd></button>
        <button class="action" onclick={onOpenUrl}><Link2 size={17}/>{$t('empty.openUrl')}</button>
        <button class="action" onclick={addPinnedFolder}><FolderPlus size={17}/>{$t('empty.pinFolder')}</button>
        {#if plansHidden && plans.length}<button class="action" onclick={showPlans}><ListChecks size={17}/>{$t('empty.showPlans')}</button>{/if}
      </section>
      {#if $recentFiles.length}{@render templatesList()}{/if}
    </aside>
  </div>
  <div class="footer-row">
    <span><kbd>{$shortcutText.open}</kbd> {$t('empty.footerBrowse')}　 <kbd>{$shortcutText.new_document}</kbd> {$t('empty.footerNewTab')}</span>
    <div class="zoom-controls">
      <button onclick={() => settings.update(s => ({...s,fontSize:stepFontSize(s.fontSize,-1)}))} data-tip={$t('empty.zoomOut')} aria-label={$t('empty.zoomOut')}><Minus size={14}/></button>
      <button onclick={() => settings.update(s => ({...s,fontSize:DEFAULT_FONT_SIZE}))}>{Math.round(scale*100)}%</button>
      <button onclick={() => settings.update(s => ({...s,fontSize:stepFontSize(s.fontSize,1)}))} data-tip={$t('empty.zoomIn')} aria-label={$t('empty.zoomIn')}><Plus size={14}/></button>
    </div>
  </div>
</div>
<style>
  .empty-root {container-type:inline-size; width:min(1100px,93%); margin:auto; padding:clamp(14px,3vw,38px) 0 24px;color:var(--ink)}
  .panorama {position:relative;overflow:hidden;border-radius:15px; height:clamp(188px,26cqw,275px); display:flex; align-items:center}
  .intro {position:relative;padding:0 5%;color:#163d36}
  :global(.dark) .intro {color:#fff1d4}
  h1,h2 {font-family:Georgia,'Times New Roman',serif;letter-spacing:-.035em;font-weight:normal}
  h1 {font-size:clamp(33px,5.2cqw,58px);line-height:1.1;margin:0 0 26px}
  h2 {font-size:23px;display:flex;align-items:center;gap:7px;margin-right:auto;overflow-wrap:anywhere}
  button {display:flex;align-items:center;gap:10px;cursor:pointer;transition:background .15s}
  button:hover {background:var(--wash)}
  .start,.footer-row,.zoom-controls,.section-header {display:flex;align-items:center;gap:9px}
  .start button {padding:10px 16px;border-radius:8px;font-size:13px;font-weight:600;background:#fffcf3;color:#173d35;box-shadow:0 1px 3px #102b2420}
  .start button:first-child {background:#174d41;color:white}
  :global(.dark) .start button:first-child {background:#efaa73;color:#152e28}
  .start button:hover {filter:brightness(1.09);transform:translateY(-1px)}
  .columns {display:grid;grid-template-columns:minmax(0,1fr) 32%;gap:5%;margin:32px 1%}
  aside {border-left:1px solid var(--line);padding-left:12%;min-width:0}
  .section+.section {margin-top:26px}
  .section-header,.section>h2 {margin-bottom:12px}
  .section-action,.section-close,.section-count,.card-empty {font-size:12px;color:var(--muted);padding:5px}
  input {min-width:0;width:32%;border:1px solid var(--line);padding:5px 9px;border-radius:7px;font-size:12px}
  .item,.action {width:100%;padding:12px 5px;font-size:14px;text-align:left;gap:13px;border-bottom:1px solid var(--line)}
  .action {border:none;padding:12px 6px;border-radius:7px}
  .action :global(svg) {color:var(--accent);flex-shrink:0}
  .tile {flex:none;width:34px;height:37px;display:grid;place-items:center;border-radius:7px;background:var(--wash);color:var(--accent)}
  .template:nth-of-type(2) .tile {background:#cd87451c;color:var(--rust)}
  .template:nth-of-type(3) .tile {background:#7891c31c;color:#7589b2}
  .info,.template strong {min-width:0;flex:1}
  strong,small {display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  strong {font-weight:550}
  small,time,kbd,.footer-row {font-size:12px;color:var(--muted)}
  time,kbd {white-space:nowrap}
  kbd {margin-left:auto;font:11px Consolas,monospace}
  .uniform-card {max-height:360px;overflow:auto}
  .footer-row {justify-content:space-between;margin:32px 1% 0}
  .zoom-controls {gap:0}
  .zoom-controls button {padding:6px;border-radius:6px}
  @container (max-width:790px) { .action kbd {display:none} aside {padding-left:7%} }
  @container (max-width:680px) {
    .panorama {background:#f8efd9}
    .intro {background:linear-gradient(90deg,#f8efd9 44%,transparent);width:100%;padding:45px 5%}
    :global(.dark) .intro {background:linear-gradient(90deg,#11362f 38%,transparent 76%)}
    .columns {grid-template-columns:1fr;gap:20px;margin-top:20px}
    aside {border:none;padding:0;grid-row:1}
    aside .section:first-child {display:flex;flex-wrap:wrap;gap:5px}
    aside .section:first-child h2 {display:none}
    .action {width:auto;font-size:12px;gap:5px}
    .start button {padding:9px;gap:5px}
  }
  @container (max-width:425px) {h1 {font-size:28px} .section-header {flex-wrap:wrap} .start,.footer-row {flex-wrap:wrap} }
</style>