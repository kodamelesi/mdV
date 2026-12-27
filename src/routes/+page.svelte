<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { open as pickFolder } from "@tauri-apps/plugin-dialog";
  import { printPage } from "$lib/tauri/print";
  import { document as docStore } from "$lib/stores/document";
  import { tabStore, HOME_TAB_ID, GRAPH_TAB_ID, TASKS_TAB_ID, isPageTab, type Tab } from "$lib/stores/tabs";
  import { sourceOutline, initRenderer, renderFull, resolveLocalPath, isMarpDoc, sectionOf, setHardLineBreaks, stripFrontmatter } from "$lib/renderer/pipeline";
  import { readMarkdownFile,
    allowAssets,
    getBaseDir,
    isWatchablePath,
    newDocument,
    openFile,
    openFileDialog,
    openWithSystem,
    pathExists,
    resolvePath,
    saveAsNewDocument,
    saveFile,
    saveTabAs,
    chooseSaveAsPath,
    checkSaveAsTarget,
    suggestSaveAsName,
    unwatchFile,
    watchFile,
    reloadFile,
  } from "$lib/tauri/files";
  import { showToast } from "$lib/stores/toast";
  import { basename } from "$lib/utils/path";
  import { promptOverwrite, promptUnsaved } from "$lib/utils/unsaved-prompt";
  import { PRINT_MARGINS, settings, getContentMaxWidth, stepFontSize, DEFAULT_FONT_SIZE } from "$lib/stores/settings";
  import { initFileWatcher, stopFileWatcher } from "$lib/tauri/watcher";
  import { restoreSession } from "$lib/tauri/session";
  import { attachSplitSync, type SplitSync } from "$lib/utils/split-sync";
  import { themeMode, cycleTheme } from "$lib/stores/theme";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { invoke } from "@tauri-apps/api/core";
  import FileTree from "$lib/components/FileTree.svelte";
  import { treeOpen, toggleTree, treeRoot, treeChanged, rootRequest } from "$lib/stores/workspace";
  import { sourceHeadings, renderedHeadings, toggleToc, tocVisible, outlineHasContent } from "$lib/stores/toc";
  import Toolbar from "$lib/components/Toolbar.svelte";
  import MarkdownRenderer from "$lib/components/MarkdownRenderer.svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import EmptyState from "$lib/components/EmptyState.svelte";
  import TableOfContents from "$lib/components/TableOfContents.svelte";
  import TabBar from "$lib/components/TabBar.svelte";
  import SearchOverlay from "$lib/components/SearchOverlay.svelte";
  import PasteModal from "$lib/components/PasteModal.svelte";
  import OpenDialog from "$lib/components/OpenDialog.svelte";
  import SettingsDialog from "$lib/components/SettingsDialog.svelte";
  import LanguageDialog from "$lib/components/LanguageDialog.svelte";
  import AboutDialog from "$lib/components/AboutDialog.svelte";
  import GraphView from "$lib/components/GraphView.svelte";
  import TasksView from "$lib/components/TasksView.svelte";
  import BesideView from "$lib/components/BesideView.svelte";
  import type { Embed } from "$lib/utils/embed";
  import { docxExport } from "$lib/utils/docx";
  import CalendarDialog from "$lib/components/CalendarDialog.svelte";
  import type { FolderTask } from "$lib/tauri/tasks";
  import WhatsNewDialog from "$lib/components/WhatsNewDialog.svelte";
  import { whatsNewDue } from "$lib/changelog";
  import { getVersion } from "@tauri-apps/api/app";
  import { graphRoot, scanDocumentLinks, refreshBacklinks } from "$lib/tauri/links";
  import FolderSearch from "$lib/components/FolderSearch.svelte";
  import QuickPick, { type PickMode } from "$lib/components/QuickPick.svelte";
  import RenameDialog from "$lib/components/RenameDialog.svelte";
  import HistoryDialog from "$lib/components/HistoryDialog.svelte";
  import { createDocument, renameDocument } from "$lib/tauri/links";
  import { dayName, fillTemplate, joinPath } from "$lib/utils/templates";
  import { clearDrafts, hashText, readDrafts, writeDrafts } from "$lib/utils/drafts";
  import ShortcutsDialog from "$lib/components/ShortcutsDialog.svelte";
  import { COMMANDS, commandFor, shortcuts, type CommandId } from "$lib/shortcuts";
  import { toggleTaskAt } from "$lib/utils/task-toggle";
  import DiagramViewer from "$lib/components/DiagramViewer.svelte";
  import { exportName, htmlExport, saveExport, standaloneSvg, type SvgImage } from "$lib/utils/export";
  import { resolveWikilink } from "$lib/utils/doc-graph";
  import CustomPromptModal from "$lib/components/CustomPromptModal.svelte";
  import Tooltip from "$lib/components/Tooltip.svelte";
  import ContextMenu from "$lib/components/ContextMenu.svelte";
  import MessageDialog from "$lib/components/MessageDialog.svelte";
  import { notifyMessage } from "$lib/stores/messages";
  import FrontmatterBar from "$lib/components/FrontmatterBar.svelte";
  import StatusBar from "$lib/components/StatusBar.svelte";
  import ProgressBar from "$lib/components/ProgressBar.svelte";
  import ScrollToTop from "$lib/components/ScrollToTop.svelte";
  import ImageLightbox from "$lib/components/ImageLightbox.svelte";
  import UpdateToast from "$lib/components/UpdateToast.svelte";
  import Toast from "$lib/components/Toast.svelte";
  import Editor from "$lib/components/Editor.svelte";
  import PresentationView from "$lib/components/PresentationView.svelte";
  import { updateScrollPercent } from "$lib/stores/recents";
  import { checkForUpdates, updateAvailable, updateDismissed, checkInFlight } from "$lib/stores/updater";
  import { get } from "svelte/store";
  import { t, translate, hasChosenLocale } from "$lib/i18n";
  import { getCurrentSourceLine, scrollToSourceLine, type ViewMode } from "$lib/utils/scroll-sync";
  import { gutterHtml, gutterWidth, lineCount } from "$lib/utils/line-gutter";
  import { createWheelZoom } from "$lib/utils/wheel-zoom";
  import { chromeTop, sideTabsWidth, RIBBON_WIDTH, SIDE_TABS_CHROME, TOP_TABS_CHROME } from "$lib/utils/layout";
  import Ribbon from "$lib/components/Ribbon.svelte";
  import { saveProgress, getProgress } from "$lib/stores/readingProgress";

  let rendererReady = $state(false);
  let searchVisible = $state(false);
  let pasteVisible = $state(false);
  let pasteDefaultMode = $state<"paste" | "url">("paste");
  let openVisible = $state(false);
  let settingsVisible = $state(false);
  let languageVisible = $state(false);
  let aboutVisible = $state(false);
  let whatsNewVisible = $state(false);
  let folderSearchVisible = $state(false);
  let shortcutsVisible = $state(false);
  let pickMode = $state<PickMode | null>(null);
  let renameVisible = $state(false);
  let historyVisible = $state(false);
  let calendarVisible = $state(false);
  let diagramVisible = $state(false);
  let diagramImage = $state<SvgImage | null>(null);
  let appVersion = $state("");
  // The document the graph or the tasks were asked for from: it is marked in
  // the graph and picks the folder.
  let graphFrom = $state("");
  const openPages = tabStore.openPages;
  function showGraph() {
    if (activeTab) graphFrom = activeTab.filePath;
    tabStore.openPage(GRAPH_TAB_ID);
  }
  function showTasks() {
    if (activeTab) graphFrom = activeTab.filePath;
    tabStore.openPage(TASKS_TAB_ID);
  }
  let customPromptVisible = $state(false);
  let customPromptSelection = $state("");
  // Zen mode lives in settings so it is remembered across launches and the
  // Settings switch, the View menu, Cmd/Ctrl+Shift+F and Esc all agree (#216).
  let zenMode = $derived($settings.zenMode);
  function setZen(on: boolean) {
    if ($settings.zenMode !== on) settings.update((s) => ({ ...s, zenMode: on }));
  }
  let rawMode = $state(false);
  let presenting = $state(false);
  // Split mode (#19): editor + live preview side by side. Both Split and Edit
  // are "editing" states (activeTab.isEditing true); splitMode just adds the
  // preview pane, so save / dirty / editContent all keep working unchanged.
  let splitMode = $state(false);
  let splitPreviewHtml = $state("");
  let splitPreviewTimer: ReturnType<typeof setTimeout> | undefined;
  let contentMaxWidth = $derived(getContentMaxWidth($settings));

  // Raw-view line numbers (#110). Same gutter treatment as the editor, driven by
  // the same `showLineNumbers` setting so the two views agree.
  let rawGutterOn = $derived($settings.showLineNumbers);
  let rawGutterWidth = $derived(gutterWidth(lineCount($docStore.content)));
  let rawGutterHtml = $derived(rawGutterOn ? gutterHtml($docStore.content) : "");

  // Lightbox state
  let lightboxVisible = $state(false);
  let lightboxImages = $state<string[]>([]);
  let lightboxIndex = $state(0);

  // Aggregated flag for any modal/overlay being visible. The close-on-ESC gate
  // and any future "is the user mid-interaction?" check should read this so a
  // new modal can't silently miss the gate by being added to state but not the
  // ESC handler. Each modal's own ESC handler also calls stopPropagation(); the
  // two together cover both focus-inside and focus-outside-modal cases.
  let anyModalVisible = $derived(
    searchVisible || pasteVisible || openVisible || settingsVisible || aboutVisible || whatsNewVisible || folderSearchVisible || shortcutsVisible || renameVisible || historyVisible || calendarVisible || pickMode !== null || diagramVisible || customPromptVisible || lightboxVisible || languageVisible
  );

  // Reading progress: debounced scroll save + restore guard
  let isRestoring = false;
  let restoreTimer: ReturnType<typeof setTimeout> | undefined;
  let scrollSaveTimer: ReturnType<typeof setTimeout> | undefined;

  function handleScrollForProgress() {
    if (isRestoring) return;
    const tab = tabStore.getActiveTab();
    if (!tab || tab.isEditing) return;
    if (tab.filePath.startsWith("paste://")) return;

    clearTimeout(scrollSaveTimer);
    scrollSaveTimer = setTimeout(() => {
      // Tiny-file edge case: skip save if document fits in viewport
      if (document.documentElement.scrollHeight <= window.innerHeight) return;
      const line = getCurrentSourceLine("viewer");
      saveProgress(tab.filePath, line);
    }, 500);
  }

  function saveProgressNow() {
    clearTimeout(scrollSaveTimer);
    const tab = tabStore.getActiveTab();
    if (!tab || tab.isEditing) return;
    if (tab.filePath.startsWith("paste://")) return;
    // Tiny-file edge case: skip save if document fits in viewport
    if (document.documentElement.scrollHeight <= window.innerHeight) return;
    const line = getCurrentSourceLine("viewer");
    saveProgress(tab.filePath, line);
  }

  function handleVisibilityChange() {
    if (document.hidden) saveProgressNow();
  }

  function restoreProgress(filePath: string) {
    const savedLine = getProgress(filePath);
    if (!savedLine || savedLine <= 1) return;

    isRestoring = true;
    clearTimeout(restoreTimer);

    tick().then(() => {
      requestAnimationFrame(() => {
        const article = document.querySelector("article.prose");
        if (!article) { isRestoring = false; return; }

        const elements = Array.from(article.querySelectorAll<HTMLElement>("[data-source-line]"));
        if (elements.length === 0) { isRestoring = false; return; }

        // Find the saved line if it still exists, else fall back to the last
        // element (handles file-shrunk case where saved line no longer exists)
        let target: HTMLElement | null = null;
        for (const el of elements) {
          const elLine = parseInt(el.getAttribute("data-source-line") || "0", 10);
          if (elLine >= savedLine) { target = el; break; }
        }
        if (!target) target = elements[elements.length - 1];

        // Tiny-file edge case: don't restore if document fits in viewport
        const docHeight = document.documentElement.scrollHeight;
        if (docHeight <= window.innerHeight) { isRestoring = false; return; }

        target.scrollIntoView({ behavior: "smooth", block: "start" });

        // Clear isRestoring on scrollend (preferred) with 1s timeout fallback
        // for WebViews that don't support the scrollend event
        const clearRestoring = () => {
          clearTimeout(restoreTimer);
          window.removeEventListener("scrollend", clearRestoring);
          isRestoring = false;
        };
        window.addEventListener("scrollend", clearRestoring, { once: true });
        restoreTimer = setTimeout(clearRestoring, 1000);
      });
    });
  }

  const { tabs, activeTabId } = tabStore;

  let activeTab = $derived<Tab | null>($tabs.find((t) => t.id === $activeTabId) ?? null);
  let canEditActive = $derived(
    !!activeTab?.filePath
    && !activeTab.filePath.startsWith("paste://")
    && !activeTab.filePath.startsWith("url://")
  );
  let currentMode = $derived<ViewMode>(
    activeTab?.isEditing ? "editor" : rawMode ? "raw" : "viewer"
  );
  // Which segment of the View/Split/Edit control is active.
  let activeEditMode = $derived<"view" | "split" | "edit">(
    activeTab?.isEditing ? (splitMode ? "split" : "edit") : "view"
  );

  // Publish the ToC width (#108) as a CSS variable so the fixed sidebar and the
  // document's right padding always agree on one number.
  $effect(() => {
    document.documentElement.style.setProperty("--toc-w", `${$settings.tocWidth}px`);
  });

  let viewport = $state(1024);
  const navigation = $derived(!!activeTab && !zenMode && !presenting);
  // Files also shows with no document open, once a folder has been picked
  // (Open Folder), so that a folder can be the way into the app.
  const treeShown = $derived(!zenMode && !presenting && $treeOpen && (!!activeTab || !!$treeRoot));
  const tocShown = $derived(navigation && $tocVisible && $outlineHasContent);
  // What stands left of Files and the document: the ribbon, then the side
  // tabs panel when the tabs are there.
  const sideWidth = $derived(zenMode ? 0 : RIBBON_WIDTH + sideTabsWidth($settings));
  const treeWidth = $derived(Math.max(198, Math.min(264, Math.round(viewport * .19))));
  // The document shown beside the one in front, when there is one.
  let besideId = $state<string | null>(null);
  const besideTab = $derived<Tab | null>($tabs.find((t) => t.id === besideId) ?? null);
  const besideShown = $derived(!!besideTab && !!activeTab && besideTab.id !== activeTab.id && !zenMode && !presenting);
  const minPage = $derived(activeEditMode === "split" || besideShown ? 600 : 380);
  const treeOverlay = $derived(viewport - sideWidth - treeWidth < minPage);
  const leftSpace = $derived(sideWidth + (treeShown && !treeOverlay ? treeWidth : 0));
  const tocOverlay = $derived(viewport - leftSpace - $settings.tocWidth < minPage);
  const narrow = $derived(viewport - sideWidth < treeWidth + $settings.tocWidth + 80);

  // The documents that link to the open one, for the outline sidebar. Read
  // again after a save and when the folder in Files changes; a moment late,
  // so that flipping through tabs does not read the folder for each.
  $effect(() => {
    const path = activeTab?.filePath ?? "";
    void activeTab?.lastSavedAt;
    void $treeRoot;
    if (!navigation || !$tocVisible) return;
    const timer = setTimeout(() => void refreshBacklinks(path), 200);
    return () => clearTimeout(timer);
  });

  function showTree() {
    if (!$treeOpen && narrow && tocShown) toggleToc();
    toggleTree();
  }
  /** Open Folder: asks for a folder and shows it in Files. */
  async function openFolder() {
    const folder = await pickFolder({ directory: true, multiple: false });
    if (typeof folder !== "string") return;
    // Set here too: with no document open the panel only shows once it has a folder.
    treeRoot.set(folder);
    if (!$treeOpen) showTree();
    rootRequest.set(folder);
  }
  function showOutline() {
    if (!$tocVisible && narrow && treeShown) toggleTree();
    toggleToc();
  }

  // The raw source and editor have no rendered headings. Keep their outline
  // in sync without re-running the parser for every individual keystroke.
  $effect(() => {
    const source = activeTab?.isEditing ? activeTab.editContent : rawMode ? $docStore.content : null;
    if (source === null) { sourceHeadings.set(null); return; }
    const timer = setTimeout(() => sourceHeadings.set(sourceOutline(source)), 120);
    return () => clearTimeout(timer);
  });

  // Same for the side tabs panel, and the height of the chrome above the
  // document, which loses the tab row when the tabs move to the side (see
  // utils/layout.ts). Zen mode hides the tabs, so it takes the panel away too.
  const tabsRow = $derived(($tabs.length > 0 || $openPages.length > 0) && $settings.tabsPosition !== "side");
  $effect(() => {
    const width = zenMode ? 0 : sideTabsWidth($settings);
    const root = document.documentElement;
    root.style.setProperty("--tabs-w", `${width}px`);
    root.style.setProperty("--ribbon-w", `${zenMode ? 0 : RIBBON_WIDTH}px`);
    // With no tab open there is no tab row either (the TabBar below is not
    // drawn), so Files on the start page begins right under the toolbar.
    const chrome = tabsRow ? TOP_TABS_CHROME : SIDE_TABS_CHROME;
    root.style.setProperty("--chrome-top", `${chrome}px`);
    // Where an in-page link (#heading) should land: below the chrome, or at
    // the very top in zen mode, which removes the toolbar and tab row
    // (scroll-margin-top in app.css).
    root.style.setProperty("--anchor-top", `${zenMode ? 0 : chrome}px`);
  });

  /**
   * Render every open tab again after a render setting changed (#161: hard
   * line breaks), so the change shows in documents that are already open, not
   * only in the next one. Only what each tab shows is replaced; its text and
   * its unsaved edits are left alone (see tabStore.setRendered). The split
   * preview follows by itself: setRendered replaces the active tab's object,
   * which re-runs the preview's effect below.
   */
  function rerenderOpenTabs() {
    const baseDirOf = (path: string) => (isWatchablePath(path) ? getBaseDir(path) : undefined);
    for (const t of get(tabStore.tabs)) {
      const r = renderFull(t.content, baseDirOf(t.filePath));
      tabStore.setRendered(t.id, r.html, r.frontmatter, r.wordCount);
    }
    // The document on screen: unsaved edits are what View mode shows after
    // leaving the editor (see switchMode), so render those when there are any.
    const tab = tabStore.getActiveTab();
    if (tab) {
      const r = renderFull(tab.dirty ? tab.editContent : tab.content, baseDirOf(tab.filePath));
      docStore.set({
        filePath: tab.filePath,
        fileName: tab.fileName,
        content: tab.content,
        renderedHtml: r.html,
        frontmatter: r.frontmatter,
        wordCount: r.wordCount,
        loading: false,
        error: null,
      });
    }
  }

  // Settings → "Keep single line breaks" (#161). The saved value is applied at
  // launch in onMount, before any tab renders; this follows later changes.
  $effect(() => {
    const on = $settings.hardLineBreaks;
    if (setHardLineBreaks(on)) untrack(rerenderOpenTabs);
  });

  // Live-render the editor content into the split preview pane, debounced so
  // fast typing stays smooth. ponytail: full re-render per debounce tick; fine
  // for typical docs — add incremental rendering only if a huge file lags.
  $effect(() => {
    if (!splitMode || !activeTab?.isEditing) return;
    const content = activeTab.editContent;
    const baseDir = getBaseDir(activeTab.filePath);
    clearTimeout(splitPreviewTimer);
    splitPreviewTimer = setTimeout(() => {
      const result = renderFull(content, baseDir);
      allowAssets(result.assetPaths, activeTab.filePath);
      splitPreviewHtml = result.html;
      // The re-render replaced the preview's blocks; put it back where the
      // editor is so typing never leaves the two panes on different sections.
      tick().then(() => splitSync?.syncFromEditor());
    }, 120);
    return () => clearTimeout(splitPreviewTimer);
  });

  // Split-mode scroll sync (#74): editor and preview follow each other. Keyed
  // on the mode string and the tab id, not the tab object, so a keystroke
  // (which replaces the tab object) does not re-attach the listeners, but a
  // tab switch does: each tab gets its own Editor, hence a new textarea (#129).
  // Attached after tick so both panes exist; the first sync lands the preview
  // where the editor already is.
  let splitSync: SplitSync | null = null;
  $effect(() => {
    if (activeEditMode !== "split") return;
    void $activeTabId;
    let gone = false;
    tick().then(() => {
      if (gone) return;
      const ta = document.querySelector<HTMLTextAreaElement>("textarea.editor");
      const preview = document.querySelector<HTMLElement>("main.split-preview");
      if (!ta || !preview) return;
      splitSync = attachSplitSync(ta, preview);
      splitSync.syncFromEditor();
    });
    return () => {
      gone = true;
      splitSync?.dispose();
      splitSync = null;
    };
  });

  // Marp presentation (#44). `presenting` is a page-level view mode (like rawMode);
  // it's only meaningful when the active doc is a Marp deck.
  let activeIsMarp = $derived(isMarpDoc($docStore.frontmatter));
  let activePaginate = $derived(
    $docStore.frontmatter?.paginate === true || $docStore.frontmatter?.paginate === "true"
  );

  function togglePresent() {
    presenting = !presenting;
    if (presenting) {
      // Entering the slideshow supersedes raw/edit/split.
      rawMode = false;
      splitMode = false;
      if (activeTab?.isEditing) tabStore.setEditing(activeTab.id, false);
    }
  }

  /**
   * Switch view mode while preserving the source-line position so the user
   * stays anchored at the same place in the document.
   */
  function switchMode(target: ViewMode) {
    if (!activeTab || target === currentMode) return;
    if (target === "editor" && !canEditActive) return;

    // An explicit mode switch (raw/edit) leaves the slideshow (#44).
    presenting = false;

    // Close the find overlay on any mode change so a search started against one
    // target (viewer/raw/editor) can't leave a stale match count or highlights
    // behind when the on-screen target changes.
    searchVisible = false;

    const line = getCurrentSourceLine(currentMode);

    // Apply state changes for the target mode
    if (target === "editor") {
      tabStore.setEditing(activeTab.id, true);
    } else {
      // Exiting edit mode: re-render so the viewer shows what was just edited.
      // With unsaved changes that is `editContent` (in-memory), and the dirty
      // indicator keeps marking that it isn't on disk yet. Without them it is
      // the file's own text: edits that went back to exactly what is saved
      // (typing then deleting, undo, a formatting shortcut pressed twice) make
      // the tab clean again, and skipping the render left the viewer showing
      // the last unsaved preview.
      if (activeTab.isEditing) {
        const baseDir = getBaseDir(activeTab.filePath);
        const source = activeTab.dirty ? activeTab.editContent : activeTab.content;
        const result = renderFull(source, baseDir);
        // Fire-and-forget: referenced images were almost always allowed at open;
        // a brand-new external image typed mid-edit self-heals on the next
        // render/reload. Not worth making this sync path async (#31).
        allowAssets(result.assetPaths, activeTab.filePath);
        // Update the rendered HTML in the docStore so the viewer reflects
        // what was edited. We do NOT call tabStore.updateTabContent or
        // markSaved — the source on disk is unchanged, and dirty stays as it is.
        docStore.set({
          filePath: activeTab.filePath,
          fileName: activeTab.fileName,
          content: activeTab.content,             // disk content (unchanged)
          renderedHtml: result.html,              // preview of unsaved edits
          frontmatter: result.frontmatter,
          wordCount: result.wordCount,
          loading: false,
          error: null,
        });
      }
      if (activeTab.isEditing) tabStore.setEditing(activeTab.id, false);
      rawMode = target === "raw";
      splitMode = false; // leaving editing always leaves split
    }

    // Scroll the destination after it renders. Two rAFs are needed for the
    // editor — the first lets Svelte mount the textarea, the second lets the
    // browser compute its scrollHeight before we set scrollTop.
    tick().then(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => scrollToSourceLine(target, line));
      });
    });
  }

  /** Saves the tab. Returns false if nothing was written — not dirty, the
   *  Save-As dialog was cancelled, the on-disk version was kept, or the write
   *  failed. Callers that gate a destructive action on a save need that (#160). */
  async function handleSave(tab: Tab): Promise<boolean> {
    if (!tab.dirty) return true;
    try {
      let targetPath = tab.filePath;
      let targetName = tab.fileName;
      // An unsaved `new://` document has no location yet — prompt for one on
      // this first save, which rebinds the tab to the chosen real path (#63).
      if (tab.filePath.startsWith("new://")) {
        const saved = await saveAsNewDocument(tab.id, tab.editContent);
        if (!saved) return false; // cancelled — keep editing, stays dirty
        targetPath = saved;
        targetName = basename(saved);
      } else {
        if (tab.diskChanged) {
          // The file changed on disk while these edits were unsaved (#97).
          // Overwrite is the explicit answer; Escape and the close box cancel
          // the save and leave both versions intact (#160).
          const overwrite = await promptOverwrite(
            translate("page.diskChangedMsg", { name: tab.fileName }),
            translate("page.diskChangedTitle")
          );
          if (!overwrite) return false;
        }
        await saveFile(tab.filePath, tab.editContent);
      }
      await finishSave(tab, targetPath, targetName);
      return true;
    } catch (err) {
      console.error("Save failed:", err);
      await notifyMessage(translate("page.saveFailed", { err: String(err) }));
      return false;
    }
  }

  /** After a write: mark the tab saved and re-render it from its (possibly new)
   *  location, so relative images resolve against the folder it now lives in. */
  async function finishSave(tab: Tab, targetPath: string, targetName: string): Promise<void> {
    const baseDir = getBaseDir(targetPath);
    const result = renderFull(tab.editContent, baseDir);
    await allowAssets(result.assetPaths, targetPath);
    tabStore.markSaved(tab.id);
    tabStore.updateTabContent(
      targetPath,
      tab.editContent,
      result.html,
      result.frontmatter,
      result.wordCount
    );
    // Sync docStore so the rendered view reflects the saved content immediately
    // when the user toggles out of edit mode (the tab-sync $effect only fires on
    // active-tab change, not on content updates of the same tab).
    docStore.set({
      filePath: targetPath,
      fileName: targetName,
      content: tab.editContent,
      renderedHtml: result.html,
      frontmatter: result.frontmatter,
      wordCount: result.wordCount,
      loading: false,
      error: null,
    });
  }

  /** One Save As at a time: the menu accelerator and the keydown fallback can
   *  both see the same keystroke, and two dialogs must never be open at once. */
  let saveAsInFlight = false;

  /**
   * File → Save As… (Cmd/Ctrl+Shift+S, #164). Writes the tab's current text,
   * saved or not, to a file the user picks and moves the tab there. The old
   * file is not touched. Returns true when something was written.
   */
  async function handleSaveAs(tab: Tab): Promise<boolean> {
    if (saveAsInFlight) return false;
    saveAsInFlight = true;
    try {
      const onDisk = !/^(new|paste|url):\/\//.test(tab.filePath);
      const picked = await chooseSaveAsPath(onDisk ? tab.filePath : suggestSaveAsName(tab.fileName));
      if (!picked) return false; // cancelled: nothing changes
      const chosen = await resolvePath(picked).catch(() => picked);
      const others = $tabs.filter((t) => t.id !== tab.id).map((t) => t.filePath);
      const check = checkSaveAsTarget(chosen, onDisk ? tab.filePath : null, others);
      if (check === "same-file") return await handleSave(tab);
      if (check === "not-text") {
        await notifyMessage(translate("files.saveAsNotText", { name: basename(chosen) }));
        return false;
      }
      if (check === "open-in-other-tab") {
        await notifyMessage(translate("files.saveAsOpenElsewhere", { name: basename(chosen) }));
        return false;
      }
      const bound = await saveTabAs(tab.id, tab.filePath, chosen, tab.editContent);
      await finishSave(tab, bound, basename(bound));
      return true;
    } catch (err) {
      console.error("Save As failed:", err);
      await notifyMessage(translate("page.saveFailed", { err: String(err) }));
      return false;
    } finally {
      saveAsInFlight = false;
    }
  }

  /**
   * Open a local file linked from the rendered markdown (issue #30). Resolves
   * the href against the current document's directory: markdown files open in a
   * new in-app tab, other files (PDF, images, …) open in the OS default app,
   * and a missing target surfaces a toast without disturbing the current tab.
   */
  /**
   * The document a `[[name]]` link means when no file of that name sits beside
   * the linking document: Obsidian looks for it anywhere in the vault. Here
   * the vault is the folder `graphRoot` gives.
   */
  async function findWikilinkTarget(name: string, fromPath: string): Promise<string | null> {
    const root = graphRoot(fromPath);
    if (!root) return null;
    try {
      return resolveWikilink(name, fromPath, (await scanDocumentLinks(root)).files);
    } catch {
      return null;
    }
  }

  /** The documents and tags the editor offers after `[[` and `#`. */
  async function scanForSuggestions() {
    const root = notesRoot();
    return root ? (await scanDocumentLinks(root)).files : [];
  }

  /**
   * Open a document at a line: a result of the folder search. The block the
   * line is in is scrolled to and marked for a moment.
   */
  async function openAtLine(path: string, line: number) {
    await openFile(path);
    await tick();
    // Two frames: the new tab's document has to be rendered and laid out.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      scrollToSourceLine(currentMode, line);
      if (currentMode !== "viewer") return;
      let block: HTMLElement | null = null;
      for (const el of document.querySelectorAll<HTMLElement>("article.md-content [data-source-line]")) {
        if (Number(el.dataset.sourceLine) > line) break;
        block = el;
      }
      if (!block) return;
      block.classList.add("search-landing");
      setTimeout(() => block?.classList.remove("search-landing"), 1800);
    }));
  }

  /** Where a local link leads: the document's path, or null when it is not one or is not there. */
  async function linkedDocument(href: string, wikilink?: string, tab = activeTab): Promise<string | null> {
    if (!tab?.filePath || /^(paste|url|new):\/\//.test(tab.filePath)) return null;
    const target = href.replace(/[?#].*$/, "").replace(/^file:\/\//i, "");
    if (!target) return null;
    let resolved = resolveLocalPath(target, getBaseDir(tab.filePath));
    if (!(await pathExists(resolved))) {
      const found = wikilink ? await findWikilinkTarget(wikilink, tab.filePath) : null;
      if (!found) return null;
      resolved = found;
    }
    return /\.(md|markdown|mdown|mkd|mdx)$/i.test(resolved) ? resolved : null;
  }

  /** How the document behind a link begins, for the card shown on hover. */
  async function previewLink(href: string, wikilink?: string, tab = activeTab): Promise<{ title: string; html: string } | null> {
    const path = await linkedDocument(href, wikilink, tab);
    if (!path) return null;
    const text = stripFrontmatter(await readMarkdownFile(path));
    // Enough to fill the card, cut at a line so no Markdown is left half open.
    // A code fence left open by the cut is closed.
    let start = text.split("\n").slice(0, 24).join("\n").slice(0, 1400);
    if (start.length === 1400) start = start.slice(0, start.lastIndexOf("\n") + 1 || 1400);
    if (((start.match(/^(```|~~~)/gm) ?? []).length) % 2) start += "\n```";
    if (!start.trim()) return null;
    return { title: basename(path).replace(/\.[^.]+$/, ""), html: renderFull(start, getBaseDir(path)).html };
  }

  /** The note an embed (`![[Note]]`) in the document at `from` stands for. */
  async function embeddedNote(name: string, heading: string, from: string): Promise<Embed | null> {
    if (!isFilePath(from)) return null;
    const file = /\.(md|markdown|mdown|mkd|mdx)$/i.test(name) ? name : name + ".md";
    let path = resolveLocalPath(file, getBaseDir(from));
    if (!(await pathExists(path))) path = (await findWikilinkTarget(name, from)) ?? "";
    if (!path) return null;
    // As it is in its tab when it is open, unsaved changes included.
    const open = get(tabs).find((t) => t.filePath === path);
    const text = sectionOf(open ? (open.dirty ? open.editContent : open.content) : await readMarkdownFile(path), heading);
    if (text === null) return null;
    const { html, assetPaths } = renderFull(text, getBaseDir(path));
    if (assetPaths.length) await allowAssets(assetPaths, path);
    const title = basename(path).replace(/\.[^.]+$/, "");
    return { title: heading ? `${title} › ${heading}` : title, html, path };
  }

  // ── A second document beside the one in front ─────────────────────────
  const besideHtml = $derived(!besideShown || !besideTab ? "" : besideTab.dirty
    ? renderFull(besideTab.editContent, getBaseDir(besideTab.filePath)).html : besideTab.renderedHtml);
  /** The document in front, to go beside when the one beside comes to the front. */
  let frontId: string | null = null;
  $effect(() => {
    const id = $activeTabId;
    if (!id || id === HOME_TAB_ID || isPageTab(id)) return;
    untrack(() => {
      if (id === besideId) besideId = $tabs.some((t) => t.id === frontId) ? frontId : null;
      frontId = id;
    });
  });

  /** Show the document at `path` beside the one in front, opening it if need be. */
  async function openBeside(path: string) {
    const front = activeTab;
    if (!front) return;
    let tab = $tabs.find((t) => t.filePath === path);
    if (!tab) {
      await openFile(path);
      tab = get(tabs).find((t) => t.id === get(activeTabId));
      tabStore.switchTab(front.id);
      await tick();
    }
    if (!tab || tab.id === front.id) { showToast(translate("beside.same")); return; }
    besideId = tab.id;
  }

  function toggleBeside() {
    if (besideShown) besideId = null;
    else if (activeTab && !anyModalVisible) pickMode = "beside";
  }

  function showDiagram(svg: SVGSVGElement) {
    diagramImage = standaloneSvg(svg);
    diagramVisible = true;
  }

  let folderSearchQuery = $state("");
  /** A `#tag` was clicked: find it in every document of the folder. */
  function searchTag(tag: string) {
    if (!tag || anyModalVisible) return;
    folderSearchQuery = "#" + tag;
    folderSearchVisible = true;
  }

  /**
   * An image pasted into the editor is saved in `images` beside the document,
   * and a link to it goes where the cursor is.
   */
  async function pasteImage(image: File): Promise<string | null> {
    const tab = activeTab;
    if (!tab?.filePath || /^(paste|url|new):\/\//.test(tab.filePath)) {
      showToast(translate("page.imageNeedsFile"));
      return null;
    }
    const extension = ({ "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" } as Record<string, string>)[image.type];
    if (!extension) {
      showToast(translate("page.imageTypeUnknown"));
      return null;
    }
    const now = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
    try {
      const contents = Array.from(new Uint8Array(await image.arrayBuffer()));
      const path = await invoke<string>("save_pasted_image", { document: tab.filePath, stamp, extension, contents });
      return `![](${path})`;
    } catch (err) {
      showToast(translate("page.imageSaveFailed", { err: String(err) }));
      return null;
    }
  }

  let exportInFlight = false;
  /** Save the document as shown: as one HTML file with its styles and images inside, or as a Word file. */
  async function exportDocument(kind: "html" | "docx") {
    const tab = activeTab;
    const article = document.querySelector<HTMLElement>("article.md-content");
    if (!tab || exportInFlight) return;
    if (!article || currentMode !== "viewer") {
      showToast(translate("page.exportNeedsPreview"));
      return;
    }
    exportInFlight = true;
    try {
      const name = exportName(tab.fileName);
      const bytes = kind === "docx" ? await docxExport(article, name) : new TextEncoder().encode(await htmlExport(article, name));
      const path = await saveExport(`${name}.${kind}`, kind === "docx" ? "Word" : "HTML", kind, bytes);
      if (path) showToast(translate("page.exported", { name: basename(path) }));
    } catch (err) {
      showToast(translate("page.saveFailed", { err: String(err) }));
    } finally {
      exportInFlight = false;
    }
  }

  // The margins of a printed page, from Settings (#259).
  $effect(() => {
    const margin = PRINT_MARGINS[$settings.printMargin];
    let style = document.getElementById("print-margin");
    if (!margin) { style?.remove(); return; }
    if (!style) {
      style = document.createElement("style");
      style.id = "print-margin";
      document.head.appendChild(style);
    }
    style.textContent = `@page { margin: ${margin}; }`;
  });

  /** One task toggle at a time: the second click waits for the first write. */
  let taskToggleBusy = false;

  /**
   * A task's checkbox was clicked in the rendered document: tick it in the
   * Markdown and save, as if it had been typed and saved. Only for a file
   * with nothing unsaved; with unsaved edits the click would save those too.
   */
  async function handleTaskToggle(line: number) {
    const tab = activeTab;
    if (!tab || taskToggleBusy || tab.isEditing || !canEditActive || tab.filePath.startsWith("new://")) return;
    if (tab.dirty || tab.diskChanged) {
      showToast(translate("page.taskNeedsSave"));
      return;
    }
    const next = toggleTaskAt(tab.content, line);
    if (next === null) return;
    taskToggleBusy = true;
    try {
      await saveFile(tab.filePath, next, true);
      tabStore.updateEditContent(tab.id, next);
      await finishSave({ ...tab, editContent: next }, tab.filePath, tab.fileName);
    } catch (err) {
      console.error("Task toggle failed:", err);
      showToast(translate("page.saveFailed", { err: String(err) }));
    } finally {
      taskToggleBusy = false;
    }
  }

  /**
   * Tick a task of the Tasks page in its document. False when it was not
   * done: the document has unsaved changes, or no longer reads as it did.
   */
  async function toggleListedTask(task: FolderTask): Promise<boolean> {
    const tab = $tabs.find((t) => t.filePath === task.path);
    if (tab && (tab.dirty || tab.diskChanged)) {
      showToast(translate("page.taskNeedsSave"));
      return false;
    }
    try {
      const text = await readMarkdownFile(task.path);
      const line = text.split("\n")[task.line]?.trimEnd() ?? "";
      const next = line.endsWith(task.text) ? toggleTaskAt(text, task.line) : null;
      if (next === null) {
        showToast(translate("tasks.changed"));
        return false;
      }
      await saveFile(task.path, next, true);
      if (tab) await reloadFile(task.path);
      return true;
    } catch (err) {
      showToast(translate("page.saveFailed", { err: String(err) }));
      return false;
    }
  }

  async function handleLocalLink(href: string, wikilink?: string, tab = activeTab) {
    // paste:// and url:// tabs have no real base dir to resolve against — keep
    // the prior external-opener behavior for their links.
    if (!tab || !tab.filePath || tab.filePath.startsWith("paste://") || tab.filePath.startsWith("url://") || tab.filePath.startsWith("new://")) {
      try {
        const { openUrl } = await import("@tauri-apps/plugin-opener");
        await openUrl(href);
      } catch {}
      return;
    }

    // Strip a trailing #fragment / ?query — we open the file, not an in-file
    // anchor (cross-file anchor scroll is out of scope for now). A bare "#frag"
    // was already handled as in-page navigation in the renderer.
    let target = href.replace(/[?#].*$/, "");
    // file: URLs arrive here (they're local) — reduce to a plain path.
    target = target.replace(/^file:\/\//i, "");
    if (!target) return;

    let resolved = resolveLocalPath(target, getBaseDir(tab.filePath));
    const name = basename(resolved);

    if (!(await pathExists(resolved))) {
      const found = wikilink ? await findWikilinkTarget(wikilink, tab.filePath) : null;
      if (!found) {
        showToast(translate("page.cantFind", { name }));
        return;
      }
      resolved = found;
    }

    if (/\.(md|markdown|mdown|mkd|mdx)$/i.test(resolved)) {
      await openFile(resolved);
      return;
    }

    // Security: never hand executable/script types to the OS opener. A clicked
    // link with deceptive text could otherwise launch a pre-existing payload in
    // one click. The capability independently permits only PDFs and common
    // raster images; keep this denylist as defense-in-depth.
    if (isExecutablePath(resolved)) {
      showToast(translate("page.wontOpenExecutable", { name }));
      return;
    }

    try {
      await openWithSystem(resolved);
    } catch {
      showToast(translate("page.couldntOpen", { name }));
    }
  }

  // Extensions that can run code when opened with the OS default handler.
  const EXECUTABLE_EXTENSIONS = new Set([
    // macOS / shell / scripting
    "app", "command", "sh", "bash", "zsh", "scpt", "applescript",
    "terminal", "workflow", "action", "osascript",
    // Windows
    "exe", "bat", "cmd", "com", "scr", "ps1", "vbs", "vbe", "js", "jse",
    "wsf", "msi", "msp", "cpl", "lnk", "reg", "hta", "pif",
    // cross-platform
    "jar",
  ]);

  function isExecutablePath(path: string): boolean {
    const name = path.split(/[\\/]/).pop() || "";
    const dot = name.lastIndexOf(".");
    if (dot < 0) return false;
    return EXECUTABLE_EXTENSIONS.has(name.slice(dot + 1).toLowerCase());
  }

  // View / Split / Edit segmented control (#19). Split & Edit are both editing
  // states; splitMode is the only difference. Routed through switchMode so the
  // source-line position is preserved across the change.
  function setMode(target: "view" | "split" | "edit") {
    if (!activeTab) return;
    if (target === "view") {
      splitMode = false;
      switchMode(rawMode ? "raw" : "viewer");
      return;
    }
    if (!canEditActive) return;
    if (target === "edit") {
      splitMode = false;
      switchMode("editor");
    } else {
      switchMode("editor");
      splitMode = true;
    }
  }

  function handleEditToggle() {
    if (!canEditActive || !activeTab) return;
    // Cmd+E toggles full Edit against View (never Split).
    setMode(activeTab.isEditing ? "view" : "edit");
  }

  function handleRawToggle() {
    if (activeTab?.isEditing) return;
    switchMode(rawMode ? "viewer" : "raw");
  }

  async function handleCloseTab(id: string): Promise<boolean> {
    const t = $tabs.find((x) => x.id === id);
    if (!t) return false;
    if (t.dirty) {
      // Only explicit action may discard edits.
      const choice = await promptUnsaved(
        translate("page.unsavedChangesOne", { name: t.fileName }),
        translate("page.unsavedChangesTitle")
      );
      if (choice === "cancel") return false;
      if (choice === "save") {
        if (!(await handleSave(t))) return false; // save cancelled or failed
      }
    }
    // Flush reading progress before closing — catches the case where user
    // scrolls and closes within the 500ms debounce window
    if (t.id === $activeTabId) {
      saveProgressNow();
    }
    // Re-read the tab: saving a `new://` document rebinds it to the real path
    // it was just written to, and `t` is a snapshot from before that. Unwatching
    // the stale `new://` path would leave the real file watched after the tab
    // closed.
    const watchedPath = $tabs.find((x) => x.id === id)?.filePath ?? t.filePath;
    tabStore.closeTab(id);
    unwatchFile(watchedPath);
    return true;
  }

  // Close the active tab, from either Cmd+W route (the File > Close Tab menu
  // item, or the keydown fallback). The guard makes a double-fire harmless: if
  // a platform delivers both the menu accelerator and the keydown for one press,
  // the second call returns instead of closing a second tab. handleCloseTab
  // always awaits at least a microtask, so the flag is set before it can re-enter.
  // Print the rendered document via the native dialog (#89), from File > Print,
  // Cmd/Ctrl+P, or the toolbar. Same conditions as the toolbar button: there
  // must be a rendered document and it must not be in the editor. The flag
  // makes a double-fire harmless if a platform delivers both the menu
  // accelerator and the keydown for one press — WebView2 also binds Ctrl+P
  // itself, and two print dialogs is worse than none.
  let printInFlight = false;
  function printDocument() {
    if (printInFlight) return;
    if (!$docStore.renderedHtml || activeTab?.isEditing) return;
    printInFlight = true;
    try {
      printPage();
    } finally {
      // A short hold covers the menu+keydown pair arriving back to back.
      setTimeout(() => { printInFlight = false; }, 300);
    }
  }

  let closeInFlight = false;
  async function closeActiveTab() {
    if (closeInFlight) return;
    closeInFlight = true;
    try {
      const t = tabStore.getActiveTab();
      if (t) await handleCloseTab(t.id);
      else if (isPageTab($activeTabId)) tabStore.closePage($activeTabId!);
    } finally {
      closeInFlight = false;
    }
  }

  // Close several tabs one after the other (#127): the tab menu's Close Other
  // Tabs / Tabs to the Right / All Tabs, and File > Close All Tabs. Each goes
  // through handleCloseTab, so a tab with unsaved changes asks first, and the
  // first Cancel (or failed save) stops there, leaving the rest open.
  let closeManyInFlight = false;
  async function closeTabs(ids: string[]) {
    if (closeManyInFlight) return;
    closeManyInFlight = true;
    try {
      for (const id of ids) {
        if (!(await handleCloseTab(id))) break;
      }
    } finally {
      closeManyInFlight = false;
    }
  }

  // Close-on-ESC: close the active file tab, and quit the app if it was the last
  // one (on macOS closing the window alone leaves the app in the dock). Async
  // because the dirty-confirm dialog is — a cancelled discard must not quit.
  async function closeActiveTabOnEscape() {
    const tabsBeforeClose = $tabs.length;
    if (isPageTab($activeTabId)) {
      tabStore.closePage($activeTabId!);
    } else if (activeTab && activeTab.id !== HOME_TAB_ID) {
      const closed = await handleCloseTab(activeTab.id);
      if (closed && tabsBeforeClose === 1) {
        closeDrafts();
        invoke("quit_app").catch(() => {});
      }
    } else if (tabsBeforeClose === 0) {
      // Active is home tab and no file tabs are open → quit
      closeDrafts();
      invoke("quit_app").catch(() => {});
    }
    // Else: home tab is active with file tabs in background — do nothing.
  }

  onMount(() => {
    // Before the first render: restored tabs and launch files must come up
    // with the user's line-break setting, not be rendered twice (#161).
    setHardLineBreaks(get(settings).hardLineBreaks);
    initRenderer();
    rendererReady = true;

    // First run: ask for a language. The picker highlights the OS-detected
    // one (English when the OS language isn't supported); choosing or
    // dismissing stores a choice, so it only ever appears once.
    const firstRun = !hasChosenLocale();
    if (firstRun) languageVisible = true;

    // After an update, show what changed, once. Not over another dialog and
    // not on a first run, where the language picker is already up.
    getVersion().then((version) => {
      appVersion = version;
      if (whatsNewDue(version, firstRun) && !anyModalVisible) whatsNewVisible = true;
    }).catch(() => {});

    // Expose functions for native menu and OS file-open handlers
    (window as any).__mdhero_open_file = () => { openVisible = true; };
    (window as any).__mdhero_open_path = (path: string) => {
      if (path && rendererReady) {
        openFile(path);
      }
    };
    (window as any).__mdhero_paste = () => {
      pasteDefaultMode = "paste";
      pasteVisible = true;
    };
    (window as any).__mdhero_toggle_theme = () => {
      themeMode.update((m) => cycleTheme(m));
    };
    (window as any).__mdhero_find = () => {
      searchVisible = !searchVisible;
    };
    // Edit > Undo / Redo on Linux, where muda has no built-in items (menu.rs).
    // The editor keeps its own history and claims the event; any other field
    // falls back to the browser's undo.
    const historyCommand = (command: "undo" | "redo") => {
      const el = document.activeElement;
      const claimed = el && !el.dispatchEvent(new CustomEvent("mdherohistory", { detail: command, cancelable: true }));
      if (!claimed) document.execCommand(command);
    };
    (window as any).__mdhero_undo = () => historyCommand("undo");
    (window as any).__mdhero_redo = () => historyCommand("redo");
    // File > Close Tab (Cmd/Ctrl+W). The menu item declared this accelerator
    // but lib.rs had no branch for its id, so the event was dropped — and
    // because the native menu consumes the key, the keydown fallback never ran
    // either: the shortcut and the menu item were both dead.
    (window as any).__mdhero_close_tab = () => {
      void closeActiveTab();
    };
    (window as any).__mdhero_close_all_tabs = () => {
      void closeTabs($tabs.map((t) => t.id));
    };
    (window as any).__mdhero_print = () => {
      printDocument();
    };
    // File > Save As… (Cmd/Ctrl+Shift+S, #164).
    (window as any).__mdhero_save_as = () => {
      if (activeTab) void handleSaveAs(activeTab);
    };
    (window as any).__mdhero_zen = () => {
      setZen(!zenMode);
    };
    (window as any).__mdhero_graph = () => {
      showGraph();
    };
    (window as any).__mdhero_folder_search = () => {
      folderSearchQuery = "";
      folderSearchVisible = true;
    };
    // An item of the native menu (the menu bar on macOS) was chosen.
    (window as any).__mdhero_menu = menuCommand;
    (window as any).__mdhero_palette = () => runCommand("palette");
    (window as any).__mdhero_quick_open = () => runCommand("quick_open");
    (window as any).__mdhero_shortcuts = () => {
      shortcutsVisible = true;
    };
    (window as any).__mdhero_export_html = () => {
      void exportDocument("html");
    };
    (window as any).__mdhero_whats_new = () => {
      whatsNewVisible = true;
    };
    (window as any).__mdhero_about = () => {
      aboutVisible = true;
    };
    // App-quit guard (#54): the red-button (CloseRequested) and Cmd+Q / menu
    // Quit (custom "quit" menu item) both route here rather than terminating, so
    // quitting with unsaved edits gets the same confirm dialog as tab close.
    // A single prompt covers all dirty tabs and defaults to cancel.
    (window as any).__mdhero_quit = async () => {
      const dirty = $tabs.filter((t) => t.dirty);
      if (dirty.length > 0) {
        const msg =
          dirty.length === 1
            ? translate("page.unsavedChangesOne", { name: dirty[0].fileName })
            : translate("page.unsavedChangesMany", { count: dirty.length });
        const choice = await promptUnsaved(msg, translate("page.unsavedChangesTitle"));
        // Cancel, Escape, the close box and a dialog that fails all land here.
        // The old code quit on a dialog failure, which is the same data loss by
        // a different route (#160).
        if (choice === "cancel") return;
        if (choice === "save") {
          for (const t of dirty) {
            // An unsaved `new://` tab opens a Save-As dialog; cancelling that
            // one aborts the quit rather than dropping the document.
            if (!(await handleSave(t))) return;
          }
        }
      }
      saveProgressNow();
      closeDrafts();
      invoke("quit_app").catch(() => {});
    };
    (window as any).__mdhero_check_updates = async () => {
      if (get(checkInFlight)) return;
      // Reset dismissal so a manual check always re-surfaces an available update.
      updateDismissed.set(false);
      await checkForUpdates(true);
      // If still nothing, give the user explicit feedback — silence is confusing
      // when a menu item is the trigger.
      if (!get(updateAvailable)) {
        await notifyMessage(translate("page.upToDate"), "info");
      }
    };
    // Listen for keyboard shortcuts and scroll for reading progress
    window.addEventListener("keydown", handleKeydown);
    window.addEventListener("keyup", handleKeyup);
    // Not passive: the page must not scroll under a Ctrl + wheel zoom.
    window.addEventListener("wheel", handleWheel, { passive: false });
    // Safety net: if focus leaves while j/k is held, keyup may never fire — stop the loop.
    window.addEventListener("blur", stopScroll);
    // Leaving the window is a pause in typing too.
    const saveOnBlur = () => void autoSaveAll();
    window.addEventListener("blur", saveOnBlur);
    window.addEventListener("scroll", handleScrollForProgress, { passive: true });
    window.addEventListener("beforeunload", saveProgressNow);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // One file-changed listener for the session (#97); which files are watched
    // follows the tabs (open / close / save-as), not the active document.
    void initFileWatcher();

    void (async () => {
      // Bring back last run's tabs first (#72), so a file opened via "Open
      // With" or the CLI below lands on top of them as the active tab.
      if ($settings.restoreTabsOnLaunch) {
        try {
          await restoreSession();
        } catch {}
      }

      // Check for files opened via "Open With" / double-click (buffered in Rust state)
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        const openedFiles = await invoke<string[]>("get_opened_files");
        if (openedFiles.length > 0) {
          await openFile(openedFiles[0]);
        }
      } catch {}

      // Unsaved text of a run that ended without asking (a crash, a power cut).
      await recoverDrafts();

      // Check for updates (non-blocking, skips in dev)
      checkForUpdates();

      // Check for CLI file argument
      try {
        const { getMatches } = await import("@tauri-apps/plugin-cli");
        const matches = await getMatches();
        if (matches.args?.file?.value) {
          await openFile(matches.args.file.value as string);
        }
      } catch {
        // CLI plugin may not be available in dev
      }
    })();

    return () => {
      stopFileWatcher();
      window.removeEventListener("keydown", handleKeydown);
      window.removeEventListener("keyup", handleKeyup);
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("blur", stopScroll);
      stopScroll();
      window.removeEventListener("scroll", handleScrollForProgress);
      window.removeEventListener("beforeunload", saveProgressNow);
      window.removeEventListener("blur", saveOnBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  });

  let lastKey = "";
  let lastKeyTime = 0;

  // Continuous vim j/k scrolling. Instead of firing a per-press smooth animation
  // (which eases per 100px chunk and gets cancelled/restarted by OS key-repeat,
  // producing visible stutter), we drive a single requestAnimationFrame loop while
  // the key is held and stop it on keyup. This matches the native, continuous feel
  // of arrow-key/trackpad scrolling. The half-page (d/u) and gg/G jumps stay smooth.
  //
  // Velocity is time-based (px/sec, scaled by the frame delta) rather than a fixed
  // px-per-frame step, so the speed stays consistent regardless of display refresh
  // rate (60Hz vs 120Hz ProMotion) and roughly matches native arrow-key scrolling.
  const SCROLL_SPEED = 1000; // px per second
  let scrollRAF: number | null = null;
  let scrollDir = 0; // -1 = up, +1 = down, 0 = stopped
  let scrollLastTs = 0;
  const pressedScrollKeys = new Set<"j" | "k">();
  let activeScrollKey: "j" | "k" | null = null;

  function updateScrollDirection() {
    scrollDir = activeScrollKey === "j" ? 1 : activeScrollKey === "k" ? -1 : 0;
  }

  function startScroll(key: "j" | "k") {
    pressedScrollKeys.add(key);
    activeScrollKey = key;
    updateScrollDirection();
    if (scrollRAF !== null) return;
    scrollLastTs = 0;
    const step = (ts: number) => {
      if (scrollDir === 0) {
        scrollRAF = null;
        return;
      }
      // First frame establishes the baseline timestamp; no movement yet.
      const dt = scrollLastTs === 0 ? 0 : ts - scrollLastTs;
      scrollLastTs = ts;
      window.scrollBy(0, scrollDir * SCROLL_SPEED * (dt / 1000));
      scrollRAF = requestAnimationFrame(step);
    };
    scrollRAF = requestAnimationFrame(step);
  }

  function stopScroll() {
    pressedScrollKeys.clear();
    activeScrollKey = null;
    scrollDir = 0;
    scrollLastTs = 0;
    if (scrollRAF !== null) {
      cancelAnimationFrame(scrollRAF);
      scrollRAF = null;
    }
  }

  function releaseScrollKey(key: "j" | "k") {
    pressedScrollKeys.delete(key);
    if (activeScrollKey !== key) return;

    if (pressedScrollKeys.has("j")) {
      activeScrollKey = "j";
    } else if (pressedScrollKeys.has("k")) {
      activeScrollKey = "k";
    } else {
      activeScrollKey = null;
    }

    updateScrollDirection();
    if (scrollDir === 0) stopScroll();
  }

  function isInputFocused(): boolean {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || (el as HTMLElement).isContentEditable;
  }

  function jumpToHeading(direction: "prev" | "next") {
    const headings = document.querySelectorAll("main article h1[id], main article h2[id], main article h3[id], main article h4[id], main article h5[id], main article h6[id]");
    if (headings.length === 0) return;
    const offset = chromeTop() + 5;
    const scrollY = window.scrollY + offset;

    if (direction === "next") {
      for (const h of headings) {
        const top = (h as HTMLElement).offsetTop;
        if (top > scrollY + 5) {
          window.scrollTo({ top: top - offset, behavior: "smooth" });
          return;
        }
      }
    } else {
      const arr = Array.from(headings).reverse();
      for (const h of arr) {
        const top = (h as HTMLElement).offsetTop;
        if (top < scrollY - 5) {
          window.scrollTo({ top: top - offset, behavior: "smooth" });
          return;
        }
      }
    }
  }

  // Move the active tab by `delta` positions through the visible tab order
  // ([Home, ...file tabs], less those folded away in a tab group), wrapping
  // around at both ends.
  function cycleTab(delta: number) {
    const order = [HOME_TAB_ID, ...tabStore.shownTabs().map((t) => t.id), ...$openPages];
    if (order.length <= 1) return;
    const current = order.indexOf($activeTabId ?? HOME_TAB_ID);
    const base = current === -1 ? 0 : current;
    const next = (base + delta + order.length) % order.length;
    const nextId = order[next];
    if (nextId === HOME_TAB_ID) {
      tabStore.goHome();
    } else if (isPageTab(nextId)) {
      tabStore.openPage(nextId);
    } else {
      tabStore.switchTab(nextId);
    }
  }

  // Ctrl + mouse wheel zooms like Cmd/Ctrl+= and Cmd/Ctrl+-. Ctrl on every
  // platform, as in browsers; a touchpad pinch arrives the same way.
  const wheelZoomStep = createWheelZoom();

  function handleWheel(e: WheelEvent) {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const step = wheelZoomStep(e);
    if (step !== 0) {
      settings.update((s) => ({ ...s, fontSize: stepFontSize(s.fontSize, step) }));
    }
  }

  /** What each command of the Shortcuts window does. */
  function runCommand(id: CommandId) {
    const w = window as unknown as Record<string, () => void>;
    switch (id) {
      case "new_document": newDocument(); break;
      case "open": if (!anyModalVisible) openVisible = true; break;
      case "paste_md": if (!anyModalVisible) w.__mdhero_paste(); break;
      case "save": if (activeTab?.dirty) void handleSave(activeTab); break;
      case "save_as": if (activeTab) void handleSaveAs(activeTab); break;
      case "export_html": void exportDocument("html"); break;
      case "export_docx": void exportDocument("docx"); break;
      case "beside": toggleBeside(); break;
      case "print": printDocument(); break;
      case "close_tab": void closeActiveTab(); break;
      case "quit": w.__mdhero_quit(); break;
      case "toggle_edit": handleEditToggle(); break;
      case "toggle_raw": handleRawToggle(); break;
      case "find": if (activeTab) searchVisible = !searchVisible; break;
      case "folder_search": if (!anyModalVisible) { folderSearchQuery = ""; folderSearchVisible = true; } break;
      case "files": if (activeTab || $treeRoot) showTree(); break;
      case "open_folder": if (!anyModalVisible) void openFolder(); break;
      case "outline": if (activeTab && $outlineHasContent) showOutline(); break;
      case "graph": if (!anyModalVisible) showGraph(); break;
      case "tasks": if (!anyModalVisible) showTasks(); break;
      case "calendar":
        if (anyModalVisible) break;
        if (notesRoot()) calendarVisible = true;
        else showToast(translate("notes.needFolder"));
        break;
      case "toggle_theme": themeMode.update((m) => cycleTheme(m)); break;
      case "zen": setZen(!zenMode); break;
      case "zoom_in": settings.update((s) => ({ ...s, fontSize: stepFontSize(s.fontSize, 1) })); break;
      case "zoom_out": settings.update((s) => ({ ...s, fontSize: stepFontSize(s.fontSize, -1) })); break;
      case "zoom_reset": settings.update((s) => ({ ...s, fontSize: DEFAULT_FONT_SIZE })); break;
      case "next_tab": cycleTab(1); break;
      case "prev_tab": cycleTab(-1); break;
      case "settings": settingsVisible = !settingsVisible; break;
      case "shortcuts": if (!anyModalVisible) shortcutsVisible = true; break;
      // The same keys again close it; the other list takes its place.
      case "palette": if (pickMode || !anyModalVisible) pickMode = pickMode === "commands" ? null : "commands"; break;
      case "quick_open": if (pickMode || !anyModalVisible) pickMode = pickMode === "files" ? null : "files"; break;
      case "table_insert": tableCommand("insert"); break;
      case "table_row": tableCommand("row"); break;
      case "table_column": tableCommand("column"); break;
      case "table_delete_row": tableCommand("delete_row"); break;
      case "table_delete_column": tableCommand("delete_column"); break;
      case "table_format": tableCommand("format"); break;
      case "tags": if (pickMode || !anyModalVisible) pickMode = pickMode === "tags" ? null : "tags"; break;
      case "from_template": if (pickMode || !anyModalVisible) pickMode = pickMode === "templates" ? null : "templates"; break;
      case "daily_note": if (!anyModalVisible) void openDailyNote(); break;
      case "rename":
        if (anyModalVisible) break;
        if (activeTab && isFilePath(activeTab.filePath)) renameVisible = true;
        else if (activeTab) showToast(translate("rename.needFile"));
        break;
      case "history":
        if (anyModalVisible) break;
        if (activeTab && isFilePath(activeTab.filePath)) historyVisible = true;
        else if (activeTab) showToast(translate("history.needFile"));
        break;
    }
  }

  /** A table command of the menu or the palette: the editor does it, at its cursor. */
  function tableCommand(action: string) {
    const editor = document.querySelector<HTMLTextAreaElement>("textarea.editor");
    if (!editor) { showToast(translate("table.needEditor")); return; }
    const done = editor.dispatchEvent(new CustomEvent("mdherotable", { detail: action, cancelable: true }));
    if (!done) showToast(translate(action === "insert" ? "table.inTable" : "table.needTable"));
  }

  // ── Auto-save and drafts ──────────────────────────────────────────────
  /** Tabs whose unsaved text can simply be written: they have a file, and it did not change under them. */
  const autoSavable = (t: Tab) => t.dirty && isFilePath(t.filePath) && !t.diskChanged;
  let autoSaving = false;
  let autoSaveFailed = "";

  async function autoSaveAll() {
    if (autoSaving || !$settings.autoSave) return;
    autoSaving = true;
    try {
      for (const tab of get(tabs).filter(autoSavable)) {
        const text = tab.editContent;
        try {
          await saveFile(tab.filePath, text, true);
          const result = renderFull(text, getBaseDir(tab.filePath));
          await allowAssets(result.assetPaths, tab.filePath);
          tabStore.markSavedAs(tab.id, text);
          tabStore.updateTabContent(tab.filePath, text, result.html, result.frontmatter, result.wordCount);
          if (tabStore.getActiveTab()?.id === tab.id) {
            docStore.set({ filePath: tab.filePath, fileName: tab.fileName, content: text, renderedHtml: result.html,
              frontmatter: result.frontmatter, wordCount: result.wordCount, loading: false, error: null });
          }
          autoSaveFailed = "";
        } catch (err) {
          // Say it once per document, not after every pause in typing.
          if (autoSaveFailed !== tab.filePath) showToast(translate("page.saveFailed", { err: String(err) }));
          autoSaveFailed = tab.filePath;
        }
      }
    } finally {
      autoSaving = false;
    }
  }

  // Two seconds after the last change; every change moves $tabs and starts the wait again.
  $effect(() => {
    if (!$settings.autoSave || !$tabs.some(autoSavable)) return;
    const timer = setTimeout(() => void autoSaveAll(), 2000);
    return () => clearTimeout(timer);
  });

  /** False until the drafts of the last run were looked at: they must not be written over first. */
  let draftsReady = $state(false);
  /** Set when the app is closing by the user's choice: nothing is a draft any more. */
  let draftsClosed = false;

  function saveDraftsNow() {
    if (!draftsReady || draftsClosed) return;
    writeDrafts(get(tabs)
      .filter((t) => t.dirty && (isFilePath(t.filePath) || t.filePath.startsWith("new://")))
      .map((t) => ({ path: t.filePath, name: t.fileName, text: t.editContent, base: hashText(t.content) })));
  }

  function closeDrafts() {
    draftsClosed = true;
    clearDrafts();
  }

  $effect(() => {
    void $tabs;
    if (!draftsReady) return;
    const timer = setTimeout(saveDraftsNow, 1000);
    return () => clearTimeout(timer);
  });

  /** Put back the unsaved text the last run ended with, if it ended without asking. */
  async function recoverDrafts() {
    const drafts = readDrafts();
    let count = 0;
    for (const draft of drafts) {
      try {
        if (isFilePath(draft.path) && (await pathExists(draft.path))) {
          await openFile(draft.path);
          const tab = get(tabs).find((t) => t.filePath === draft.path);
          if (!tab || tab.content === draft.text) continue;
          const changed = hashText(tab.content) !== draft.base;
          tabStore.setEditing(tab.id, true);
          tabStore.updateEditContent(tab.id, draft.text);
          if (changed) tabStore.markDiskChanged(tab.id);
        } else if (draft.text.trim()) {
          newDocument(draft.text);
        } else continue;
        count++;
      } catch {}
    }
    draftsReady = true;
    if (count) showToast(translate("page.draftsRestored", { count }));
  }

  const isFilePath = (path: string) => !!path && !/^(new|paste|url):\/\//.test(path);

  /** Reload the open documents that are saved: something changed them on disk. */
  function reloadOpenDocuments() {
    for (const tab of $tabs) if (isFilePath(tab.filePath) && !tab.dirty) void reloadFile(tab.filePath);
    void refreshBacklinks(activeTab?.filePath ?? "");
    treeChanged();
  }

  /**
   * Rename the open document, and with it the links to it in its folder.
   * Answers with what went wrong, "" when it is done.
   */
  async function renameActive(newName: string): Promise<string> {
    const tab = activeTab;
    if (!tab || !isFilePath(tab.filePath)) return translate("rename.needFile");
    // The documents that link here are rewritten on disk, under any unsaved changes.
    if ($tabs.some((t) => t.dirty)) return translate("rename.saveFirst");
    const old = tab.filePath;
    try {
      const done = await renameDocument(old, newName, graphRoot(old));
      const name = basename(done.path);
      unwatchFile(old);
      tabStore.rebindPath(tab.id, done.path, name);
      watchFile(done.path);
      getCurrentWindow().setTitle(`${name} — MDViewer`).catch(() => {});
      reloadOpenDocuments();
      showToast(done.links ? translate("rename.doneLinks", { name, links: done.links, files: done.files }) : translate("rename.done", { name }));
      return "";
    } catch (err) {
      const code = String(err);
      return code === "exists" ? translate("rename.exists") : code === "invalid" ? translate("rename.invalid") : code;
    }
  }

  /**
   * Put an earlier version of the open document back. What is there now, saved
   * or not, becomes a version itself. Answers with what went wrong.
   */
  async function restoreVersion(text: string): Promise<string> {
    const tab = activeTab;
    if (!tab) return "";
    if (tab.dirty && !(await handleSave(tab))) return translate("history.saveFirst");
    try {
      await saveFile(tab.filePath, text);
      await reloadFile(tab.filePath);
      showToast(translate("history.restored"));
      return "";
    } catch (err) {
      return translate("page.saveFailed", { err: String(err) });
    }
  }

  /** The text of the template `name` in the templates folder, null when there is none. */
  async function templateText(root: string, name: string): Promise<string | null> {
    if (!$settings.templateFolder) return null;
    try {
      return await readMarkdownFile(joinPath(root, $settings.templateFolder, name));
    } catch {
      return null;
    }
  }

  /** The folder notes are made in; from a page such as Tasks, the one it shows. */
  const notesRoot = () => graphRoot(activeTab?.filePath ?? (isPageTab($activeTabId) ? graphFrom : ""));
  const dailyPath = (root: string, when: Date) => joinPath(root, $settings.dailyFolder, dayName(when) + ".md");

  /** Open a day's note, making it first (from the "Daily" template when there is one). */
  async function openDailyNote(when = new Date()) {
    const root = notesRoot();
    if (!root) { showToast(translate("notes.needFolder")); return; }
    // Another day out of the calendar, but the time it is now.
    const now = new Date();
    now.setFullYear(when.getFullYear(), when.getMonth(), when.getDate());
    const day = dayName(now);
    const path = dailyPath(root, now);
    try {
      if (!(await pathExists(path))) {
        const template = (await templateText(root, translate("notes.dailyTemplate") + ".md")) ?? (await templateText(root, "Daily.md"));
        await createDocument(path, template === null ? `# ${day}\n\n` : fillTemplate(template, day, now));
        treeChanged();
      }
      await openFile(path);
    } catch (err) {
      showToast(translate("notes.createFailed", { err: String(err) }));
    }
  }

  /** Start a new document from the chosen template. */
  async function newFromTemplate(path: string) {
    try {
      const name = basename(path).replace(/\.[^.]+$/, "");
      newDocument(fillTemplate(await readMarkdownFile(path), name, new Date()));
    } catch (err) {
      showToast(translate("notes.createFailed", { err: String(err) }));
    }
  }

  /** A command by its id, as the native menu and the command palette name it. */
  function menuCommand(id: string) {
    const w = window as unknown as Record<string, (() => void) | undefined>;
    if (COMMANDS.some((c) => c.id === id)) runCommandOnce(id as CommandId, "menu");
    else if (id === "open_url") { pasteDefaultMode = "url"; pasteVisible = true; }
    else if (id === "close_all") w.__mdhero_close_all_tabs?.();
    else w["__mdhero_" + id]?.();
  }

  /**
   * Run a command once when the same press asks for it twice. On macOS a
   * shortcut can arrive both as the menu's accelerator and as a key press in
   * the page; a toggle run twice would look like nothing happened. Only a
   * command that just came from the other of the two is dropped: quick
   * presses of one key all count.
   */
  let lastCommand: { id: CommandId; from: "key" | "menu"; at: number } | null = null;
  function runCommandOnce(id: CommandId, from: "key" | "menu") {
    const now = performance.now();
    const twice = lastCommand && lastCommand.id === id && lastCommand.from !== from && now - lastCommand.at < 250;
    // Forget it either way: the pair is used up, and the next press is new.
    lastCommand = twice ? null : { id, from, at: now };
    if (!twice) runCommand(id);
  }

  function handleKeydown(e: KeyboardEvent) {
    // Cmd+1-9 tab switching
    if ((e.metaKey || e.ctrlKey) && e.key >= "1" && e.key <= "9") {
      e.preventDefault();
      const idx = parseInt(e.key) - 1;
      if ($tabs[idx]) {
        tabStore.switchTab($tabs[idx].id);
      }
      return;
    }

    // macOS: Cmd+Shift+[ / Cmd+Shift+] cycle tabs (standard macOS convention).
    // Use e.code because Shift turns "["/"]" into "{"/"}" in e.key.
    if (
      e.metaKey
      && e.shiftKey
      && (e.code === "BracketLeft" || e.code === "BracketRight")
    ) {
      e.preventDefault();
      cycleTab(e.code === "BracketRight" ? 1 : -1);
      return;
    }

    // Ctrl+PageDown / Ctrl+PageUp (VS Code convention, also in Chrome).
    if (e.ctrlKey && (e.code === "PageUp" || e.code === "PageDown")) {
      e.preventDefault();
      cycleTab(e.code === "PageDown" ? 1 : -1);
      return;
    }

    // Everything the Shortcuts window lists and lets the user change.
    const command = commandFor(e, $shortcuts);
    if (command) {
      e.preventDefault();
      // A held key repeats: only the ones that are steps may run again.
      if (e.repeat && !["zoom_in", "zoom_out", "next_tab", "prev_tab"].includes(command)) return;
      runCommandOnce(command, "key");
      return;
    }

    // Escape — close panels, then optionally close-tab-on-ESC
    if (e.key === "Escape") {
      if (zenMode) { setZen(false); return; }

      // Exit the Marp slideshow before any modal/close-tab handling (#44).
      if (presenting) { presenting = false; return; }

      // Modals/overlays consume ESC first. Inner handlers stopPropagation when focus
      // is inside them; this guard covers the focus-outside case (modal visible but
      // user clicked elsewhere) so we don't nuke the tab while a modal is still up.
      // Add new modals to `anyModalVisible` (see top of script) to keep this safe.
      if (anyModalVisible) return;

      // Close-on-ESC: opt-in setting. Ignore in edit mode and when an input is focused
      // (so users typing in search/paste/etc. don't accidentally trigger it).
      if (treeShown && treeOverlay) { toggleTree(); return; }
      if (tocShown && tocOverlay) { toggleToc(); return; }
      if ($settings.closeOnEscape && !activeTab?.isEditing && !isInputFocused()) {
        // handleCloseTab is async (native dirty-confirm dialog), so the
        // quit-on-last-tab decision runs in an async helper.
        closeActiveTabOnEscape();
      }
      return;
    }

    // Vim-style keys — only when no input is focused and not in edit mode
    if (isInputFocused() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (activeTab?.isEditing) return;
    if (!$docStore.renderedHtml) return;

    const now = Date.now();

    switch (e.key) {
      case "j":
        e.preventDefault();
        // Ignore OS key-repeat — the rAF loop drives continuous motion until keyup.
        if (e.repeat) break;
        startScroll("j");
        break;
      case "k":
        e.preventDefault();
        if (e.repeat) break;
        startScroll("k");
        break;
      case "d":
        // half page down
        e.preventDefault();
        window.scrollBy({ top: window.innerHeight / 2, behavior: "smooth" });
        break;
      case "u":
        // half page up
        e.preventDefault();
        window.scrollBy({ top: -window.innerHeight / 2, behavior: "smooth" });
        break;
      case "G":
        // Shift+G — go to bottom
        e.preventDefault();
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
        break;
      case "g":
        // gg — go to top (double tap g within 500ms)
        if (lastKey === "g" && now - lastKeyTime < 500) {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
          lastKey = "";
          return;
        }
        break;
      case "/":
        e.preventDefault();
        searchVisible = true;
        break;
      case "n":
        // next search match (handled by SearchOverlay if visible)
        break;
      case "]":
        e.preventDefault();
        jumpToHeading("next");
        break;
      case "[":
        e.preventDefault();
        jumpToHeading("prev");
        break;
    }

    lastKey = e.key;
    lastKeyTime = now;
  }

  function handleKeyup(e: KeyboardEvent) {
    // Stop the continuous j/k scroll loop when the key is released.
    if (e.key === "j" || e.key === "k") releaseScrollKey(e.key);
  }

  // Sync tab switching with document store — only reads $activeTabId and $tabs
  let prevTabId: string | null = null;

  $effect(() => {
    const id = $activeTabId;
    const allTabs = $tabs;

    // Skip if same tab
    if (id === prevTabId) return;

    // Save reading progress for the tab we're leaving.
    // At this point in the $effect, $activeTabId has changed but the DOM still
    // shows the previous tab's content (docStore.set happens below), so
    // getCurrentSourceLine reads the correct article elements. We flush the
    // debounce to ensure nothing is lost on rapid tab switches.
    if (prevTabId && prevTabId !== HOME_TAB_ID && !isPageTab(prevTabId)) {
      const prevTab = allTabs.find((t) => t.id === prevTabId);
      if (prevTab && !prevTab.isEditing && !prevTab.filePath.startsWith("paste://")) {
        clearTimeout(scrollSaveTimer);
        if (document.documentElement.scrollHeight > window.innerHeight) {
          const line = getCurrentSourceLine("viewer");
          saveProgress(prevTab.filePath, line);
        }
      }
    }

    prevTabId = id;

    if (!id || id === HOME_TAB_ID || isPageTab(id)) {
      rawMode = false;
      presenting = false;
      splitMode = false;
      docStore.set({
        filePath: null,
        fileName: null,
        content: "",
        renderedHtml: "",
        frontmatter: null,
        wordCount: 0,
        loading: false,
        error: null,
      });
      renderedHeadings.set([]);
      getCurrentWindow().setTitle("MDViewer").catch(() => {});
      return;
    }

    const tab = allTabs.find((t) => t.id === id);
    if (!tab) return;

    docStore.set({
      filePath: tab.filePath,
      fileName: tab.fileName,
      content: tab.content,
      renderedHtml: tab.renderedHtml,
      frontmatter: tab.frontmatter,
      wordCount: tab.wordCount,
      loading: false,
      error: null,
    });

    // Auto-present a Marp deck on activation when the setting is on and we're not
    // mid-edit (#44). Runs once per tab switch, so an explicit exit (Esc) sticks.
    presenting = isMarpDoc(tab.frontmatter) && get(settings).autoPresentMarp && !tab.isEditing;

    getCurrentWindow().setTitle(`${tab.fileName} — MDViewer`).catch(() => {});

    const savedScroll = tab.scrollTop;
    tick().then(() => {
      requestAnimationFrame(() => {
        window.scrollTo(0, savedScroll);
        // Restore reading progress (smooth-scroll to saved source line)
        // Only if the tab is at scroll 0 (freshly opened or re-opened)
        if (savedScroll === 0) {
          restoreProgress(tab.filePath);
        }
      });
    });
  });

</script>

<svelte:window bind:innerWidth={viewport}/>
<div class="min-h-screen transition-colors page-root"
  style:--tree-width={treeWidth+"px"}
  style:--tree-start={treeOverlay ? "var(--ribbon-w)" : "calc(var(--ribbon-w) + var(--tabs-w))"}
  style:--doc-left={treeShown && !treeOverlay ? "calc(var(--ribbon-w) + var(--tabs-w) + var(--tree-width))" : "calc(var(--ribbon-w) + var(--tabs-w))"}
  style:--toc-room={tocShown && !tocOverlay ? "var(--toc-w)" : "0px"}
  style:--beside-w={besideShown ? "calc((100vw - var(--doc-left) - var(--toc-room)) / 2)" : "0px"}
  style:--doc-right="calc(var(--toc-room) + var(--beside-w))">
  {#if !zenMode}
    <ProgressBar />
    <!-- Tabs in the top row come first: they are the window's title bar, and
         the toolbar sits under them. -->
    {#if tabsRow}<TabBar onCloseTab={handleCloseTab} onCloseTabs={closeTabs} onBeside={(tab) => (besideId = tab.id)} />{/if}
    <Toolbar
      {showTree} {showOutline}
      onOpen={() => (openVisible = true)}
      onPaste={() => { pasteDefaultMode = "paste"; pasteVisible = true; }}
      onUrl={() => { pasteDefaultMode = "url"; pasteVisible = true; }}
      {rawMode}
      onRawToggle={handleRawToggle}
      isEditing={activeTab?.isEditing ?? false}
      dirty={activeTab?.dirty ?? false}
      canEdit={canEditActive}
      editMode={activeEditMode}
      onSetMode={setMode}
      onSave={() => activeTab && handleSave(activeTab)}
      onOpenSettings={() => (settingsVisible = true)}
      canPresent={activeIsMarp}
      presenting={presenting}
      onTogglePresent={togglePresent}
      under={tabsRow}
    />
    {#if $settings.tabsPosition === "side"}<TabBar onCloseTab={handleCloseTab} onCloseTabs={closeTabs} onBeside={(tab) => (besideId = tab.id)} />{/if}
  {/if}
  <DropZone />
  {#if !zenMode && !presenting}<Ribbon canFiles={!!activeTab || !!$treeRoot} filesShown={treeShown}/>{/if}
  {#if treeShown}
    <FileTree path={activeTab?.filePath ?? ""} overlay={treeOverlay}/>
  {/if}
  {#if tocShown}
    <TableOfContents mode={currentMode} overlay={tocOverlay} {leftSpace} onOpen={(path) => openFile(path)}/>
  {/if}
  <SearchOverlay bind:visible={searchVisible} />
  <PasteModal bind:visible={pasteVisible} defaultMode={pasteDefaultMode} />
  <OpenDialog bind:visible={openVisible} />
  <SettingsDialog bind:visible={settingsVisible} />
  <LanguageDialog bind:visible={languageVisible} />
  <MessageDialog />
  <ContextMenu canBeside={!!activeTab && !zenMode && !presenting} {besideShown} onCustom={(text) => { customPromptSelection = text; customPromptVisible = true; }} />
  <Tooltip />
  <AboutDialog bind:visible={aboutVisible} />
  <WhatsNewDialog bind:visible={whatsNewVisible} currentVersion={appVersion} />
  <ShortcutsDialog bind:visible={shortcutsVisible} />
  <QuickPick bind:mode={pickMode} currentPath={activeTab?.filePath ?? ""} templateFolder={$settings.templateFolder}
    onCommand={menuCommand} onOpen={(path) => openFile(path)} onBeside={openBeside} onTemplate={newFromTemplate} />
  <RenameDialog bind:visible={renameVisible} name={activeTab?.fileName ?? ""} onRename={renameActive} />
  <HistoryDialog bind:visible={historyVisible} path={activeTab?.filePath ?? ""} name={activeTab?.fileName ?? ""}
    text={activeTab ? (activeTab.isEditing ? activeTab.editContent : activeTab.content) : ""} onRestore={restoreVersion} />
  <FolderSearch bind:visible={folderSearchVisible} currentPath={activeTab?.filePath ?? ""} initialQuery={folderSearchQuery} onOpen={openAtLine}
    unsaved={$tabs.some((t) => t.dirty)} onReplaced={reloadOpenDocuments} />
  <CalendarDialog bind:visible={calendarVisible} onPick={openDailyNote}
    hasNote={(day) => pathExists(dailyPath(notesRoot(), day))} />
  <DiagramViewer bind:visible={diagramVisible} image={diagramImage} name={activeTab?.fileName ?? ""} />
  <CustomPromptModal bind:visible={customPromptVisible} selection={customPromptSelection} />

  <div class="doc-area">
  {#if $activeTabId === GRAPH_TAB_ID}
    <GraphView currentPath={graphFrom} onOpen={(path) => openFile(path)} />
  {:else if $activeTabId === TASKS_TAB_ID}
    <TasksView currentPath={graphFrom} onOpen={(path, line) => (line ? openAtLine(path, line) : openFile(path))} onToggle={toggleListedTask} />
  {:else if !rendererReady}
    <div class="state-center">
      <p class="state-text pulse">{$t('page.loadingRenderer')}</p>
    </div>
  {:else if $docStore.loading}
    <div class="state-center">
      <p class="state-text pulse">{$t('page.openingFile')}</p>
    </div>
  {:else if $docStore.error}
    <div class="state-center">
      <div class="error-box">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ff3b30" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <p class="error-msg">{$docStore.error}</p>
      </div>
    </div>
  {:else if $docStore.filePath}
    <!-- Gate on filePath, not renderedHtml: an empty file renders to empty HTML,
         and gating on that dropped the user back to the home/recents view with no
         way to edit (#52). A real (even empty) file tab always shows here. -->
    {#if presenting && activeIsMarp}
      <PresentationView
        content={$docStore.content}
        baseDir={activeTab ? getBaseDir(activeTab.filePath) : ""}
        paginate={activePaginate}
        onExit={() => (presenting = false)}
        onLocalLink={handleLocalLink}
      />
    {:else if activeTab?.isEditing && splitMode}
      <!-- Split (#19): editor left, live preview right. Both panes are fixed
           half-width; the Editor's own fixed positioning takes the `split` prop
           to yield the left half. Keyed on the tab (#129): the Editor keeps a
           local copy of the text that it won't overwrite while focused, and a
           tab switch doesn't blur it, so a reused instance kept showing (and
           saving into the new tab) the previous tab's text. -->
      {#key activeTab.id}
        <Editor
          value={activeTab.editContent}
          onChange={(v) => tabStore.updateEditContent(activeTab!.id, v)}
          historyKey={activeTab.id}
          diskRevision={activeTab.diskRevision ?? 0}
          fontSize={$settings.fontSize}
          lineHeight={$settings.lineHeight}
          maxWidth="100%"
          showLineNumbers={$settings.showLineNumbers}
          syntaxHighlighting={$settings.syntaxHighlighting}
          spellcheck={$settings.spellcheck}
          split
          previewLeft={$settings.splitPreviewSide === "left"}
          onPasteImage={pasteImage}
          documentPath={activeTab.filePath}
          onScanFolder={scanForSuggestions}
        />
      {/key}
      <main class="split-preview" class:left={$settings.splitPreviewSide === "left"}>
        <MarkdownRenderer
          html={splitPreviewHtml}
          onImageClick={(src, all, idx) => { lightboxImages = all; lightboxIndex = idx; lightboxVisible = true; }}
          onLocalLink={handleLocalLink}
          onDiagram={showDiagram}
          onLinkPreview={previewLink}
          onEmbed={embeddedNote}
          documentPath={activeTab.filePath}
        />
      </main>
    {:else if activeTab?.isEditing}
      <!-- One Editor per tab, as in Split above (#129). -->
      {#key activeTab.id}
        <Editor
          value={activeTab.editContent}
          onChange={(v) => tabStore.updateEditContent(activeTab!.id, v)}
          historyKey={activeTab.id}
          diskRevision={activeTab.diskRevision ?? 0}
          fontSize={$settings.fontSize}
          lineHeight={$settings.lineHeight}
          maxWidth={contentMaxWidth}
          showLineNumbers={$settings.showLineNumbers}
          syntaxHighlighting={$settings.syntaxHighlighting}
          spellcheck={$settings.spellcheck}
          onPasteImage={pasteImage}
          documentPath={activeTab.filePath}
          onScanFolder={scanForSuggestions}
        />
      {/key}
    {:else if rawMode}
      <main class="content-main" class:toc-spaced={tocShown || besideShown}>
        <div
          class="raw-stack"
          class:with-gutter={rawGutterOn}
          style="max-width: {contentMaxWidth}; --gutter-w: {rawGutterWidth};"
        >
          {#if rawGutterOn}
            <!-- Transparent mirror wrapping identically to the <pre>; CSS
                 counters on each line block draw the numbers. Kept out of the
                 <pre> so `scroll-sync` still reads the source from its
                 textContent. -->
            <div
              class="raw-gutter"
              aria-hidden="true"
              style="font-size: {$settings.fontSize}px; line-height: {$settings.lineHeight};"
            >{@html rawGutterHtml}</div>
          {/if}
          <pre
            class="raw-source"
            class:with-gutter={rawGutterOn}
            style="font-size: {$settings.fontSize}px; line-height: {$settings.lineHeight};"
          ><code>{$docStore.content}</code></pre>
        </div>
      </main>
    {:else}
      <main class="content-main" class:toc-spaced={tocShown || besideShown}>
        <FrontmatterBar />
        <MarkdownRenderer
          html={$docStore.renderedHtml}
          onImageClick={(src, all, idx) => { lightboxImages = all; lightboxIndex = idx; lightboxVisible = true; }}
          onLocalLink={handleLocalLink}
          onTaskToggle={handleTaskToggle}
          onDiagram={showDiagram}
          onTag={searchTag}
          onLinkPreview={previewLink}
          onEmbed={embeddedNote}
          documentPath={$docStore.filePath}
        />
      </main>
    {/if}
    {#if !zenMode && !activeTab?.isEditing && !presenting}
      <StatusBar />
      <ScrollToTop />
    {/if}
    {#if besideShown && besideTab}
      <BesideView name={besideTab.fileName} dirty={besideTab.dirty} onSwap={() => tabStore.switchTab(besideTab.id)} onClose={() => (besideId = null)}>
        {#key besideTab.id}
          <MarkdownRenderer
            html={besideHtml}
            companion
            documentPath={besideTab.filePath}
            onImageClick={(src, all, idx) => { lightboxImages = all; lightboxIndex = idx; lightboxVisible = true; }}
            onLocalLink={(href, wikilink) => handleLocalLink(href, wikilink, besideTab)}
            onDiagram={showDiagram}
            onTag={searchTag}
            onLinkPreview={(href, wikilink) => previewLink(href, wikilink, besideTab)}
            onEmbed={embeddedNote}
          />
        {/key}
      </BesideView>
    {/if}
    <ImageLightbox bind:visible={lightboxVisible} src="" images={lightboxImages} bind:index={lightboxIndex} />
  {:else}
    <EmptyState onPaste={() => { pasteDefaultMode = "paste"; pasteVisible = true; }} onOpenUrl={() => { pasteDefaultMode = "url"; pasteVisible = true; }} />
  {/if}
  </div>
  <UpdateToast />
  <Toast />
</div>

<style>
  .page-root {
    background: var(--paper);
    color: var(--ink);
  }

  :global(html.dark) .page-root {
    background: var(--paper);
    color: var(--ink);
  }

  .state-center {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 75vh;
  }

  .state-text {
    font-size: 14px;
    color: #aeaeb2;
  }

  .pulse {
    animation: pulse 1.5s ease-in-out infinite;
  }

  @keyframes pulse {
    0%, 100% { opacity: 0.5; }
    50% { opacity: 1; }
  }

  .error-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    text-align: center;
    max-width: 400px;
  }

  .error-msg {
    font-size: 13px;
    color: #8e8e93;
    line-height: 1.5;
  }

  .content-main {
    padding-bottom: 4rem;
    transition: padding-right 0.15s ease;
  }

  /* Split preview pane (#19): fixed right half, mirroring the editor's fixed
     left half. Scrolls independently. Sits below the toolbar and top tabs
     (`--chrome-top`, see utils/layout.ts). */
  .split-preview {
    position: fixed;
    top: var(--chrome-top, 88px);
    right: var(--doc-right);
    /* The right half of what the side tabs panel leaves. */
    left: calc((100% + var(--doc-left) - var(--doc-right)) / 2);
    bottom: 0;
    overflow-y: auto;
    padding-bottom: 4rem;
    z-index: 1;
    background: #fafafa;
  }

  /* The preview on the left instead (#233): the editor takes the right half
     (Editor.svelte, `previewLeft`). */
  .split-preview.left {
    left: var(--doc-left);
    right: calc((100% - var(--doc-left) + var(--doc-right)) / 2);
  }

  :global(html.dark) .split-preview {
    background: #161618;
  }

  .content-main.toc-spaced {
    padding-right: var(--doc-right);
  }

  /* While the ToC edge is being dragged, drop the padding transition so the
     document tracks the pointer instead of easing a frame behind it, and stop
     the drag from selecting text as it sweeps across the page. */
  :global(html.toc-resizing) {
    cursor: col-resize;
    user-select: none;
  }

  :global(html.toc-resizing) .content-main {
    transition: none;
  }

  /* Everything in the document column clears the side tabs panel; 0 wide
     when the tabs are on top. The fixed parts (editor, split preview, ToC,
     status bar) offset themselves by the same variable. */
  .doc-area {
    padding-left: var(--doc-left);
    transition: padding-left 0.15s ease;
  }

  :global(html.tabs-resizing) {
    cursor: col-resize;
    user-select: none;
  }

  :global(html.tabs-resizing) .doc-area {
    transition: none;
  }

  .raw-stack {
    position: relative;
    margin: 0 auto;
  }

  .raw-source {
    margin: 0;
    padding: 24px 32px;
    font-family: "SF Mono", "JetBrains Mono", Menlo, monospace;
    color: #1c1c1e;
    white-space: pre-wrap;
    word-break: break-word;
    background: transparent;
    border: none;
  }

  :global(html.dark) .raw-source {
    color: #d1d1d6;
  }

  /* Line-number gutter (#110). The <pre> gains left padding to open the column;
     `measureLineOffsets` reads that padding off the element, so line-anchored
     scroll sync follows the narrower text automatically. */
  .raw-source.with-gutter {
    padding-left: calc(32px + var(--gutter-w));
  }

  /* Mirror of the <pre>: identical box, font and wrapping, transparent text.
     Only the CSS counters on each line block are visible. */
  .raw-gutter {
    position: absolute;
    inset: 0;
    margin: 0;
    padding: 24px 32px 24px calc(32px + var(--gutter-w));
    font-family: "SF Mono", "JetBrains Mono", Menlo, monospace;
    white-space: pre-wrap;
    word-break: break-word;
    box-sizing: border-box;
    color: transparent;
    pointer-events: none;
    user-select: none;
    overflow: hidden;
    counter-reset: gl;
  }

  .raw-gutter :global(.gl) {
    counter-increment: gl;
    position: relative;
  }

  .raw-gutter :global(.gl)::before {
    content: counter(gl);
    position: absolute;
    left: calc(-1 * var(--gutter-w));
    width: calc(var(--gutter-w) - 8px);
    text-align: right;
    color: #b0b0b5;
  }

  :global(html.dark) .raw-gutter :global(.gl)::before {
    color: #5a5a5e;
  }

  /* Faint tint + hairline divider for the gutter column, matching the editor. */
  .raw-stack.with-gutter::before {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 32px;
    width: var(--gutter-w);
    background: rgba(0, 0, 0, 0.02);
    border-right: 1px solid rgba(0, 0, 0, 0.06);
    pointer-events: none;
  }

  :global(html.dark) .raw-stack.with-gutter::before {
    background: rgba(255, 255, 255, 0.025);
    border-right-color: rgba(255, 255, 255, 0.08);
  }

  /* #110: app.css gives every <pre> a 1px print border. The gutter mirror is a
     <div>, so it does not get one — and 2px of content width is enough to wrap
     a long line differently in the two layers, drifting every number below it.
     That border is meant to delimit code blocks inside rendered markdown; the
     raw view is a single <pre> holding the whole document, where it also draws
     an unwanted box around the printout. Dropped here rather than in app.css so
     rendered code blocks keep it. */
  @media print {
    .raw-source {
      border: none !important;
    }
    /* The ToC sidebar and the side tabs aren't printed, so neither is the room
       left for them. */
    .content-main.toc-spaced,
    .doc-area {
      padding-inline: 0;
    }
  }
</style>
