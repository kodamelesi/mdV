<script lang="ts">
  import MainMenu from "./MainMenu.svelte";
  import WindowControls from "./WindowControls.svelte";
  const windows = typeof navigator !== "undefined" && /^Win/i.test(navigator.platform);
  import { document } from "../stores/document";
  import { printPage } from "$lib/tauri/print";
  import { shortcutText } from "$lib/shortcuts";
  import { settings } from "../stores/settings";
  import { themeMode, cycleTheme } from "../stores/theme";
  import { tocVisible, tocEntries, activeHeadingId, outlineHasContent } from "../stores/toc";
  import { tabStore } from "../stores/tabs";
  import {FolderTree,ListTree,Ellipsis,Presentation,Save,ALargeSmall,Sun,Moon,SunMoon,Settings,Maximize2,CodeXml,Copy,FileCode,FileDown,FolderOpen,ClipboardPaste,Link2,FolderSearch,BookOpen,Columns2,PenLine} from "@lucide/svelte";
  import { copyAsRichText, copyAsMarkdown } from "../utils/clipboard";
  import { t, translate } from "$lib/i18n";
  import ReaderControls from "./ReaderControls.svelte";
  import brandLogo from "$lib/assets/mark.svg";

  import { treeOpen } from "$lib/stores/workspace";
  const modes = [
    {id:"view",label:"toolbar.view",icon:BookOpen},
    {id:"split",label:"toolbar.split",icon:Columns2},
    {id:"edit",label:"toolbar.edit",icon:PenLine}
  ] as const;
  let {
    showTree, showOutline,
    onPaste = () => {},
    onOpen = () => {},
    onUrl = () => {},
    rawMode = false,
    onRawToggle = () => {},
    isEditing = false,
    dirty = false,
    canEdit = false,
    editMode = "view",
    onSetMode = (_m: "view" | "split" | "edit") => {},
    onSave = () => {},
    onOpenSettings = () => {},
    canPresent = false,
    presenting = false,
    onTogglePresent = () => {},
    under = false,
  }: {
    showTree: () => void;
    showOutline: () => void;
    onPaste?: () => void;
    onOpen?: () => void;
    onUrl?: () => void;
    rawMode?: boolean;
    onRawToggle?: () => void;
    isEditing?: boolean;
    dirty?: boolean;
    canEdit?: boolean;
    editMode?: "view" | "split" | "edit";
    onSetMode?: (m: "view" | "split" | "edit") => void;
    onSave?: () => void;
    onOpenSettings?: () => void;
    canPresent?: boolean;
    presenting?: boolean;
    onTogglePresent?: () => void;
    /** The tab row is above: it is the title bar and has the window buttons. */
    under?: boolean;
  } = $props();

  let currentHeading = $derived(
    $activeHeadingId && $tocEntries.length > 0
      ? $tocEntries.find((e) => e.id === $activeHeadingId)?.text ?? null
      : null
  );

  let showReaderControls = $state(false);
  let showMore = $state(false);
  let copyFeedback = $state("");

  function closeAll() {
    showReaderControls = false;
    showMore = false;
  }

  function toggleReaderControls() {
    const next = !showReaderControls;
    closeAll();
    showReaderControls = next;
  }

  function handleThemeToggle() {
    closeAll();
    themeMode.update((m) => cycleTheme(m));
  }

  function toggleWidthMode() {
    closeAll();
    settings.update((s) => ({
      ...s,
      widthMode: s.widthMode === "wide" ? "comfortable" : "wide",
    }));
  }

  async function handleCopyRichText() {
    const article = globalThis.document?.querySelector("article.prose");
    if (!article || !$document.content) return;
    const success = await copyAsRichText(article.innerHTML, $document.content);
    copyFeedback = success ? translate("common.copied") : translate("common.copyFailed");
    showMore = false;
    setTimeout(() => (copyFeedback = ""), 1500);
  }

  async function handleCopyMarkdown() {
    if (!$document.content) return;
    const success = await copyAsMarkdown($document.content);
    copyFeedback = success ? translate("common.copied") : translate("common.copyFailed");
    showMore = false;
    setTimeout(() => (copyFeedback = ""), 1500);
  }

  function getThemeIcon(mode: string): string {
    switch (mode) {
      case "light": return "\u2600";
      case "dark": return "\u263E";
      default: return "\u25D1";
    }
  }

  /** A tooltip that names the keys, without them when the command has none. */
  const withKeys = (key: "toolbar.openTitle" | "toolbar.saveDirty", keys: string) => $t(key, { keys }).replace(/\s*[(（]—[)）]/, "");
</script>

<svelte:window onkeydown={(e)=>{if(e.key==="Escape" && (showMore || showReaderControls)){e.stopImmediatePropagation();closeAll()}}}/>
<header class="toolbar" class:home={!$document.filePath} class:windows class:under data-tauri-drag-region={windows ? "deep" : "false"}>
  <div class="toolbar-left">
    <!-- On Windows the app's mark opens the main menu; elsewhere the menu is
         the system's, and the mark goes to the start page. -->
    {#if windows}
      <MainMenu {onOpen} {onUrl} {onPaste} {onSave} {onOpenSettings} {showTree} {showOutline}
        closeOthers={closeAll} {dirty} {isEditing} hasDocument={!!$document.filePath} logo={brandLogo}/>
      {#if !$document.filePath}<span class="brand"><span>MDViewer</span></span>{/if}
    {:else}
      <button class="brand" onclick={() => tabStore.goHome()} data-tip={$t("tabbar.home")}>
        <img src={brandLogo} alt="MDViewer" width="30" height="30"/>
        {#if !$document.filePath}<span>MDViewer</span>{/if}
      </button>
    {/if}
    {#if $document.filePath}
      <button class="btn open" onclick={onOpen} data-tip={withKeys('toolbar.openTitle',$shortcutText.open)} aria-label={withKeys('toolbar.openTitle',$shortcutText.open)}><FolderOpen size={17}/></button>
      {#if windows}<span class="filename" data-tip={$document.fileName ?? ""}>{dirty ? "• " : ""}{$document.fileName}</span>{/if}
      {#if currentHeading}<span class="current-heading">{currentHeading}</span>{/if}
    {/if}
  </div>
  {#if !$document.filePath}
    <button class="quick-open" onclick={onOpen}><FolderSearch size={16}/>{$t('empty.browseFiles')}<kbd>{$shortcutText.open}</kbd></button>
  {:else}
    <div class="mode-segmented" role="group" aria-label={$t('toolbar.viewModeAria')}>
      {#each modes as mode}
        <button class="mode-seg" class:active={editMode===mode.id} disabled={mode.id!=="view" && !canEdit}
          aria-pressed={editMode===mode.id} data-tip={$t(mode.label)} aria-label={$t(mode.label)} onclick={()=>onSetMode(mode.id)}>
          <mode.icon size={15}/><span>{$t(mode.label)}</span>
        </button>
      {/each}
    </div>
  {/if}
  <div class="toolbar-right">
    {#if $document.filePath}
      {#if canPresent}
        <button class="btn" onclick={onTogglePresent} data-tip={$t(presenting ? 'toolbar.exitPresentTitle' : 'toolbar.presentTitle')} aria-label={$t(presenting ? 'toolbar.exitPresentTitle' : 'toolbar.presentTitle')}><Presentation size={17}/></button>
      {/if}
      {#if isEditing || dirty}
        <button class="btn save-btn" class:dirty onclick={onSave} disabled={!dirty} data-tip={dirty ? withKeys('toolbar.saveDirty',$shortcutText.save) : $t('toolbar.saveClean')} aria-label={dirty ? withKeys('toolbar.saveDirty',$shortcutText.save) : $t('toolbar.saveClean')}><Save size={17}/></button>
      {:else}
        <button class="btn" class:active={showReaderControls} onclick={toggleReaderControls} data-tip={showReaderControls ? undefined : $t('toolbar.readerTitle')} aria-label={$t('toolbar.readerTitle')}><ALargeSmall size={19}/></button>
      {/if}
      <button class="btn outline-toggle" class:active={$tocVisible && $outlineHasContent}
        disabled={!$outlineHasContent} aria-expanded={$tocVisible && $outlineHasContent} onclick={showOutline}
        aria-label={$t("workspace.outline")} data-tip={$outlineHasContent ? $t("toolbar.tocTitle") : $t("toolbar.tocTitleNoHeadings")}>
        <ListTree size={17}/><span>{$t("workspace.outline")}</span>
      </button>
    {/if}
    <button class="btn theme" onclick={handleThemeToggle} data-tip={$t("toolbar.theme")} aria-label={$t("toolbar.theme")}>
      <span class="sr-only">{getThemeIcon($themeMode)}</span>
      {#if $themeMode==="light"}<Sun size={17}/>{:else if $themeMode==="dark"}<Moon size={17}/>{:else}<SunMoon size={17}/>{/if}
    </button>
    {#if !$document.filePath}
      <button class="btn" onclick={onOpenSettings} data-tip={$t("toolbar.settingsAria")} aria-label={$t("toolbar.settingsAria")}><Settings size={17}/></button>
    {:else}
      <button class="btn more" class:active={showMore} aria-expanded={showMore} data-tip={showMore ? undefined : $t("workspace.more")} aria-label={$t("workspace.more")}
        onclick={()=>{const next=!showMore; closeAll(); showMore=next}}><Ellipsis size={20}/></button>
      {#if showMore}
        <div class="actions" data-tauri-drag-region="false">
          <button onclick={()=>{closeAll();onOpen()}}><FolderOpen/>{$t("empty.openFile")}<kbd>{$shortcutText.open}</kbd></button>
          <button onclick={()=>{closeAll();onPaste()}}><ClipboardPaste/>{$t("toolbar.paste")}<kbd>{$shortcutText.paste_md}</kbd></button>
          <button onclick={()=>{closeAll();onUrl()}}><Link2/>{$t("empty.openUrl")}</button>
          <hr/>
          <button onclick={toggleReaderControls}><ALargeSmall/>{$t("toolbar.readerTitle")}</button>
          <button onclick={toggleWidthMode}><Maximize2/>{$t($settings.widthMode==="wide" ? "toolbar.useComfortable" : "toolbar.useWide")}</button>
          <button disabled={isEditing} class:active={rawMode} onclick={()=>{closeAll();onRawToggle()}}><CodeXml/>{$t("toolbar.rawTitle",{keys:$shortcutText.toggle_raw})}</button>
          <hr/>
          <button disabled={isEditing || !$document.content} onclick={handleCopyRichText}><Copy/>{$t("toolbar.copyTitle")} · {$t("toolbar.copyRichText")}</button>
          <button disabled={isEditing || !$document.content} onclick={handleCopyMarkdown}><FileCode/>{$t("toolbar.copyTitle")} · Markdown</button>
          <button disabled={isEditing || !$document.renderedHtml} onclick={()=>{closeAll();printPage()}}><FileDown/>{$t("toolbar.pdfTitle")}<kbd>{$shortcutText.print}</kbd></button>
          <hr/>
          <button aria-label={$t("toolbar.settingsAria")} onclick={()=>{closeAll();onOpenSettings()}}><Settings/>{$t("toolbar.settingsAria")}<kbd>{$shortcutText.settings}</kbd></button>
        </div>
      {/if}
      {#if copyFeedback}<div class="feedback">{copyFeedback}</div>{/if}
    {/if}
    {#if windows && !under}
      <span class="divider"></span>
      <WindowControls/>
    {/if}
  </div>
</header>
{#if showMore || showReaderControls}
  <button class="dismiss" aria-label={$t("common.close")} onclick={closeAll}></button>
{/if}
<ReaderControls visible={showReaderControls}/>
<style>
  .toolbar {position:sticky;top:0;z-index:20;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:6px;padding:0 14px;height:44px;background:var(--paper);color:var(--ink);border-bottom:1px solid var(--line);font-size:13px}
  .toolbar.home {background:#153d37;color:#f9f6eb;border:0}
  .toolbar.under {top:44px}
  .toolbar.windows.under {padding-right:9px}
  .toolbar-left,.toolbar-right,button,.mode-segmented {display:flex;align-items:center;gap:6px;min-width:0}
  .toolbar-right {justify-content:flex-end}
  button {cursor:pointer;flex:none;border-radius:7px;font-weight:500;justify-content:center}
  button:disabled {opacity:.38;cursor:default}
  .brand {font:bold 18px Georgia,serif;letter-spacing:-.6px;margin-right:5px}
  .quick-open {background:#ffffff12;border:1px solid #ffffff23;color:#e1ece6;height:31px;font-size:12px;width:min(35vw,310px);padding:0 12px}
  kbd {margin-left:auto;font:11px Consolas,monospace;opacity:.75}
  .btn {height:31px;min-width:31px;padding:0 7px}
  .btn:hover:enabled,.actions button:hover:enabled,.btn.active,.actions .active {background:var(--wash);color:var(--accent)}
  .home button:hover:enabled {color:white;background:#ffffff19}
  .current-heading {border-left:1px solid var(--line);padding-left:12px;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .mode-segmented {background:var(--desk);padding:3px;gap:2px;border-radius:9px}
  .mode-seg {font-size:12px;color:var(--muted);padding:0 13px;height:27px}
  .mode-seg:hover:enabled {color:var(--accent)}
  .mode-seg.active,.mode-seg.active:hover,.dirty {background:#1b5446;color:#fff;box-shadow:0 1px 3px #0a38252b}
  :global(.dark) .mode-seg.active,:global(.dark) .dirty {background:#abd7bd;color:#143a32}
  .actions,.feedback {position:absolute;top:43px;right:10px;padding:6px;background:var(--paper);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 40px #0b241f26;max-height:calc(100vh - 60px);overflow:auto}
  .feedback {padding:10px 20px}
  .actions button {width:100%;padding:9px 12px;gap:12px;justify-content:flex-start}
  .actions :global(svg) {width:16px;height:16px}
  .actions hr {margin:5px 8px;border-color:var(--line)}
  .dismiss {position:fixed;inset:0;z-index:19;cursor:default}
  @media(max-width:820px){.btn span:not(.sr-only),.current-heading {display:none}.toolbar{padding-inline:8px}.mode-seg{padding-inline:8px}}
  @media(max-width:660px){.mode-seg span,.brand span,.quick-open kbd,.open {display:none}.toolbar-left,.toolbar-right {gap:1px}.toolbar {padding:0 4px}.brand{margin:0}.mode-seg{padding-inline:6px}.btn{min-width:27px;padding:0 5px}.quick-open{width:auto}}
  @media(max-width:470px){.toolbar:not(.home){grid-template-columns:1fr auto auto}.toolbar{gap:2px}.mode-seg{padding-inline:4px}}
  .toolbar.windows {padding:0 0 0 9px;user-select:none;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}
  .windows .toolbar-right,.windows .toolbar-left {height:44px}
  .windows .brand img {-webkit-user-drag:none}
  .windows.home .brand {gap:9px}
  .windows .filename {font-size:12px;font-weight:600;max-width:48%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .windows .current-heading {min-width:0}
  .windows .divider {height:17px;width:1px;background:currentColor;opacity:.18;margin-inline:6px 0}
  @media(max-width:1250px) {
    .windows .current-heading {display:none}
    .windows .toolbar-right {gap:2px}
    .windows .toolbar-right .btn {padding:0 5px}
  }
  @media(max-width:1050px) {
    .windows .btn span:not(.sr-only) {display:none}
    .windows .mode-seg {padding-inline:8px}
    .windows .toolbar-left {gap:3px}
    .windows:not(.home) {grid-template-columns:minmax(0,1fr) auto minmax(20px,1fr) auto}
    .windows:not(.home) .toolbar-right {grid-column:4}
  }
  @media(max-width:860px) {
    .windows .filename,.windows .mode-seg span {display:none}
    .windows:not(.home) {grid-template-columns:auto auto minmax(12px,1fr) auto}
    .windows.home .quick-open {width:27vw}
    .windows .quick-open kbd {display:none}
  }
  @media(max-width:660px) {
    .toolbar.windows {padding-left:3px;gap:1px}
    .windows .divider {display:none}
    .windows.home {grid-template-columns:auto auto 1fr}
    .windows.home .quick-open {width:auto;font-size:11px;padding-inline:6px}
    .windows .toolbar-right,.windows .toolbar-left {gap:0}
    .windows .brand img {width:24px}
    .windows .brand {margin-right:2px}
    .windows .mode-seg {padding-inline:4px}
    .windows .btn,.windows .toolbar-right .btn {min-width:25px;padding:0 4px}
  }
  @media print {.toolbar,.dismiss{display:none}}
</style>