<script lang="ts">
  import { tick } from "svelte";
  import { cubicOut } from "svelte/easing";
  import { get } from "svelte/store";
  import { FileText, ChevronRight, PanelLeft, PanelTop, Link2, FolderOpen, FolderPlus, FolderMinus, X, PanelsTopLeft, PanelRightClose, CopyX, Ungroup, Columns2, ListChecks, Waypoints } from "@lucide/svelte";
  import { tabStore, HOME_TAB_ID, GRAPH_TAB_ID, TASKS_TAB_ID, type Tab } from "$lib/stores/tabs";
  import {
    settings,
    clampTabsWidth,
    maxTabsWidthFor,
    DEFAULT_TABS_WIDTH,
    MIN_TABS_WIDTH,
  } from "$lib/stores/settings";
  import { tocVisible, tocEntries } from "$lib/stores/toc";
  import { newDocument, revealInFileManager } from "$lib/tauri/files";
  import { copyFileName, copyPath } from "$lib/utils/clipboard";
  import { createDelayedCall } from "$lib/utils/delayed-call";
  import { tabsToClose, type CloseScope } from "$lib/utils/close-tabs";
  import { stripVerbatimPrefix, tabFolderLabel, tabsNeedingFolder } from "$lib/utils/path";
  import { GROUP_COLORS, groupLabel, isGroupEdge, tabRuns, type GroupColor } from "$lib/utils/tab-groups";
  import WindowControls from "./WindowControls.svelte";
  import PanelResizer from "./PanelResizer.svelte";
  import { translate, t, type MessageKey } from "$lib/i18n";

  // Windows draws its own title bar. With the tabs in the top row, that row
  // is the title bar: it carries the window buttons and moves the window.
  const windows = typeof navigator !== "undefined" && /^Win/i.test(navigator.platform);

  let {
    onCloseTab = (id: string) => tabStore.closeTab(id),
    onCloseTabs = (ids: string[]) => ids.forEach((id) => tabStore.closeTab(id)),
    onBeside,
  }: {
    /** Show a tab's document beside the one in front. */
    onBeside?: (tab: Tab) => void;
    /** Returns `false` when the user chose to keep the tab (unsaved changes). */
    onCloseTab?: (id: string) => void | boolean | Promise<void | boolean>;
    /** Closes these tabs one after the other, asking about unsaved changes. */
    onCloseTabs?: (ids: string[]) => void;
  } = $props();

  const { tabs, activeTabId, groups, openPages } = tabStore;
  /** The pages that have a tab but are not documents. */
  const PAGES = {
    [GRAPH_TAB_ID]: { icon: Waypoints, title: "graph.title", name: "graph-tab" },
    [TASKS_TAB_ID]: { icon: ListChecks, title: "tasks.title", name: "tasks-tab" },
  } as const;
  let dragIndex = $state(-1);
  let tabDrop = $state<TabDrop | null>(null);
  let contextMenuTab = $state<Tab | null>(null);
  let contextMenuPos = $state({ x: 0, y: 0 });
  let contextMenuEl = $state<HTMLElement | null>(null);
  // Result of the last copy (or failed reveal), shown in place of the label of
  // the entry clicked.
  let copyFeedback = $state<{ item: "path" | "name" | "reveal"; text: string } | null>(null);

  // Tabs in a row across the top, or in a resizable panel on the left.
  let side = $derived($settings.tabsPosition === "side");
  // Side tabs whose folder goes under their name, to tell same-named files apart.
  let withFolder = $derived(tabsNeedingFolder($tabs));
  // What the bar draws: tab groups, and the loose tabs between them.
  let runs = $derived(tabRuns($tabs, $groups));
  // What each run is told apart by. Not its first tab: closing that tab would
  // then rebuild the whole run, and the tabs after it could not slide over.
  let runKeys = $derived.by(() => {
    const seen = new Map<string, number>();
    return runs.map((run, i) => {
      const base = run.group ? `g:${run.group.id}` : `u:${runs[i - 1]?.group?.id ?? ""}`;
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      return n ? `${base}#${n}` : base;
    });
  });

  /**
   * A tab that opens grows from nothing and one that closes shrinks to
   * nothing, so the tabs after it slide into place instead of jumping.
   * Along the row in the top bar, down the list in the side panel.
   */
  function tabSlide(node: HTMLElement) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return { duration: 0 };
    const vertical = !!node.closest(".tabbar.side");
    const box = node.getBoundingClientRect();
    const size = vertical ? box.height : box.width;
    const cs = getComputedStyle(node);
    const [a, b] = vertical
      ? [parseFloat(cs.paddingTop), parseFloat(cs.paddingBottom)]
      : [parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight)];
    return {
      duration: 170,
      easing: cubicOut,
      css: (t: number) =>
        vertical
          ? `height:${t * size}px;min-height:0;padding-top:${t * a}px;padding-bottom:${t * b}px;opacity:${t};overflow:hidden;flex:none;pointer-events:none`
          : `width:${t * size}px;min-width:0;padding-left:${t * a}px;padding-right:${t * b}px;opacity:${t};overflow:hidden;flex:none;pointer-events:none`,
    };
  }
  // The group whose editor (name, colour, actions) is open, from a right-click
  // on its chip or right after it was created.
  let groupMenuId = $state<string | null>(null);
  let menuGroup = $derived(groupMenuId ? $groups.find((g) => g.id === groupMenuId) ?? null : null);
  let groupNameInput = $state<HTMLInputElement | null>(null);

  const COLOR_NAMES: Record<GroupColor, MessageKey> = {
    blue: "tabbar.groupColors.blue",
    red: "tabbar.groupColors.red",
    yellow: "tabbar.groupColors.yellow",
    green: "tabbar.groupColors.green",
    pink: "tabbar.groupColors.pink",
    purple: "tabbar.groupColors.purple",
    cyan: "tabbar.groupColors.cyan",
    orange: "tabbar.groupColors.orange",
    grey: "tabbar.groupColors.grey",
  };

  function toggleTabsPosition() {
    settings.update((s) => ({ ...s, tabsPosition: s.tabsPosition === "side" ? "top" : "side" }));
  }

  /** The width the side panel shares with the document: the window, less the
   *  table of contents when it is showing. */
  function availableWidth(): number {
    const toc = get(tocVisible) && get(tocEntries).length > 0 ? get(settings).tocWidth : 0;
    return window.innerWidth - toc;
  }

  function handleClose(e: MouseEvent, id: string) {
    e.stopPropagation();
    onCloseTab(id);
  }

  // Middle-click anywhere on a tab closes it, matching browsers/VS Code (#46).
  // Only clean tabs: a dirty tab needs the unsaved-changes dialog, and opening
  // that native modal from an auxclick handler wedges it in WKWebView (the modal
  // becomes unresponsive). So middle-click skips dirty tabs — the X button (a
  // plain click) still closes them with the prompt.
  function handleAuxClick(e: MouseEvent, id: string) {
    if (e.button !== 1) return;
    e.preventDefault();
    if ($tabs.find((t) => t.id === id)?.dirty) return;
    onCloseTab(id);
  }

  function handleMouseDown(e: MouseEvent, idx: number) {
    // Suppress the middle-button default (autoscroll) so the tab close on
    // auxclick fires cleanly on the first click (#46) — but don't close here;
    // closing on mousedown mis-fires as the row re-renders. Don't start a drag.
    if (e.button === 1) {
      e.preventDefault();
      return;
    }
    // Only the left button starts a drag.
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest(".tab-close") || (e.target as HTMLElement).closest(".dropdown")) return;
    e.preventDefault();
    dragIndex = idx;

    function handleMouseMove(ev: MouseEvent) {
      tabDrop = tabDropAt(ev, idx);
    }

    function handleMouseUp() {
      if (dragIndex >= 0 && tabDrop) {
        tabStore.reorderTabs(dragIndex, tabDrop.to, tabDrop.pastEdge);
      }
      dragIndex = -1;
      tabDrop = null;
      (window as any).__mdhero_tab_dragging = false;
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    }

    (window as any).__mdhero_tab_dragging = true;
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  }

  // The line drawn where a drag will land: before or after a tab, or before or
  // after a whole group. `index` is the tab the drop is aimed at.
  type DropMark = { tab: number; index: number; after: boolean } | { group: string; index: number; after: boolean };
  // Where a dragged tab would land: `to` is the place of the tab it is dropped
  // on (as `moveTab` takes it), `pastEdge` whether it goes past the edge of that
  // tab's group rather than joining it, `mark` where the drop line is drawn.
  type TabDrop = { to: number; pastEdge: boolean; mark: DropMark | null };

  /**
   * Where a tab dragged from `from` would land, from the pointer. Tabs are
   * found by their `data-index` (their place in the tab list), since group
   * chips sit between them and folded groups hide some of them. A group's
   * tab joins the group, except on the half that faces the way the dragged
   * tab is heading when it is the group's last tab; a group's chip, and the
   * space past the last tab, are outside every group.
   */
  function tabDropAt(ev: MouseEvent, from: number): TabDrop | null {
    const pos = side ? ev.clientY : ev.clientX;
    const items = document.querySelectorAll<HTMLElement>(
      ".tabbar-files .tab[data-index], .tabbar-files .group-chip[data-group-chip]"
    );
    let end = -Infinity;
    for (const item of items) {
      const rect = item.getBoundingClientRect();
      const start = side ? rect.top : rect.left;
      const stop = side ? rect.bottom : rect.right;
      end = Math.max(end, stop);
      if (pos < start || pos >= stop) continue;

      const chipGroup = item.dataset.groupChip;
      if (chipGroup) {
        // Just before the group, which is also where a tab leaves it to the left.
        const first = $tabs.findIndex((t) => t.groupId === chipGroup);
        return { to: from < first ? first - 1 : first, pastEdge: true, mark: { group: chipGroup, index: first, after: false } };
      }
      const index = Number(item.dataset.index);
      if (index === from) return { to: index, pastEdge: false, mark: null };
      const movingRight = index > from;
      const facing = movingRight ? pos >= (start + stop) / 2 : pos < (start + stop) / 2;
      const pastEdge = facing && isGroupEdge($tabs, from, index);
      const groupId = $tabs[index].groupId;
      const mark = pastEdge && groupId ? { group: groupId, index, after: movingRight } : null;
      return { to: index, pastEdge, mark };
    }
    if (items.length > 0 && pos >= end) {
      const lastRun = runs[runs.length - 1];
      const index = lastRun.tabs[lastRun.tabs.length - 1].index;
      const mark = lastRun.group ? { group: lastRun.group.id, index, after: true } : { tab: index, index, after: true };
      return { to: $tabs.length - 1, pastEdge: true, mark };
    }
    // Between two items: keep aiming where the pointer last was.
    return tabDrop;
  }

  // A group dragged by its chip (its header on the side) moves as a block.
  // It aims at a loose tab, and lands next to it as a dragged tab would, or
  // at another group, and lands past all of it. `index` is the tab passed to
  // `reorderGroup`; `after` puts the drop mark on the side it will land.
  let draggedGroupId = $state<string | null>(null);
  let groupDrop = $state<DropMark | null>(null);
  // Set for the click that ends a drag, so that it does not fold the group.
  let swallowChipClick = false;

  function groupDropAt(ev: MouseEvent, groupId: string): DropMark | null {
    const items = document.querySelectorAll<HTMLElement>(
      ".tabbar-files .tab[data-index], .tabbar-files .group-chip[data-group-chip]"
    );
    for (const item of items) {
      const rect = item.getBoundingClientRect();
      const inside = side
        ? ev.clientY >= rect.top && ev.clientY < rect.bottom
        : ev.clientX >= rect.left && ev.clientX < rect.right;
      if (!inside) continue;
      const tabIndex = Number(item.dataset.index);
      const targetGroup = item.dataset.groupChip ?? $tabs[tabIndex]?.groupId ?? null;
      if (targetGroup === groupId) return null;
      const index = targetGroup ? $tabs.findIndex((t) => t.groupId === targetGroup) : tabIndex;
      const after = index > $tabs.findIndex((t) => t.groupId === groupId);
      return targetGroup ? { group: targetGroup, index, after } : { tab: tabIndex, index, after };
    }
    // Between two items: keep aiming where the pointer last was.
    return groupDrop;
  }

  function handleGroupMouseDown(e: MouseEvent, groupId: string) {
    if (e.button !== 0) return;
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY };

    function handleMouseMove(ev: MouseEvent) {
      // A few pixels of slack, so that a slightly shaky click still folds.
      if (!draggedGroupId && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 4) return;
      draggedGroupId = groupId;
      groupDrop = groupDropAt(ev, groupId);
    }

    function handleMouseUp() {
      if (draggedGroupId && groupDrop) tabStore.reorderGroup(groupId, groupDrop.index);
      swallowChipClick = !!draggedGroupId;
      setTimeout(() => (swallowChipClick = false));
      draggedGroupId = null;
      groupDrop = null;
      (window as any).__mdhero_tab_dragging = false;
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    }

    (window as any).__mdhero_tab_dragging = true;
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  }

  function handleGroupChipClick(groupId: string) {
    if (swallowChipClick) return;
    tabStore.toggleGroup(groupId);
  }

  /** Which side of this tab or group the dragged tab or group would land on, if it is the target. */
  function dropSide(target: { tab: number } | { group: string }): "before" | "after" | null {
    const drop = groupDrop ?? tabDrop?.mark;
    if (!drop) return null;
    const hit = "tab" in target
      ? "tab" in drop && drop.tab === target.tab
      : "group" in drop && drop.group === target.group;
    return hit ? (drop.after ? "after" : "before") : null;
  }

  function handleNewTab() {
    newDocument();
  }

  // A tab backed by a real file has a canonical absolute path to copy; paste://,
  // url://, and not-yet-saved new:// tabs don't.
  function isFileTab(tab: Tab): boolean {
    return !!tab.filePath
      && !tab.filePath.startsWith("paste://")
      && !tab.filePath.startsWith("url://")
      && !tab.filePath.startsWith("new://");
  }

  // Every document tab gets the menu, since any of them can be closed and the
  // tabs can be moved from any of them; the copy entries only show for tabs
  // backed by a file.
  async function handleContextMenu(e: MouseEvent, tab: Tab) {
    e.preventDefault();
    groupMenuId = null;
    contextMenuTab = tab;
    copyFeedback = null;
    // The previous menu may still be showing its feedback: its close must not
    // shut this one.
    closeAfterFeedback.cancel();
    await placeMenu(e.currentTarget as HTMLElement);
  }

  // Shared by the tab menu and the group editor: only one is open at a time.
  async function placeMenu(anchor: HTMLElement) {
    const rect = anchor.getBoundingClientRect();
    const menuWidth = 160;
    const maxX = window.innerWidth - menuWidth - 8;
    // Beside a side tab rather than under it, where the menu would cover the
    // next tab down.
    contextMenuPos = side
      ? { x: Math.min(rect.right + 4, maxX), y: rect.top }
      : { x: Math.min(rect.left, maxX), y: rect.bottom + 4 };
    // Beside a side tab near the bottom of the window, the menu would run past
    // the bottom edge, and a translated menu wider than 160px can run past the
    // right edge: move it back inside.
    await tick();
    if (!contextMenuEl) return;
    const box = contextMenuEl.getBoundingClientRect();
    const overflowX = box.right - (window.innerWidth - 8);
    const overflowY = box.bottom - (window.innerHeight - 8);
    if (overflowX > 0 || overflowY > 0) {
      contextMenuPos = {
        x: Math.max(8, contextMenuPos.x - Math.max(0, overflowX)),
        y: Math.max(8, contextMenuPos.y - Math.max(0, overflowY)),
      };
    }
  }

  function closeContextMenu() {
    contextMenuTab = null;
    copyFeedback = null;
    groupMenuId = null;
  }

  // The group editor opens with its name field focused, as in Chrome, so a
  // new group can be named right away.
  async function openGroupMenu(anchor: HTMLElement, groupId: string) {
    contextMenuTab = null;
    copyFeedback = null;
    groupMenuId = groupId;
    // As for the tab menu: a copy's pending close must not shut the editor.
    closeAfterFeedback.cancel();
    await placeMenu(anchor);
    groupNameInput?.focus();
    groupNameInput?.select();
  }

  function handleGroupContextMenu(e: MouseEvent, groupId: string) {
    e.preventDefault();
    openGroupMenu(e.currentTarget as HTMLElement, groupId);
  }

  function handleGroupChipKeydown(e: KeyboardEvent, groupId: string) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    tabStore.toggleGroup(groupId);
  }

  async function handleNewGroupFromMenu() {
    if (!contextMenuTab) return;
    const groupId = tabStore.createGroup(contextMenuTab.id);
    closeContextMenu();
    await tick();
    const chip = document.querySelector<HTMLElement>(`[data-group-chip="${groupId}"]`);
    if (chip) await openGroupMenu(chip, groupId);
  }

  function handleMoveToGroupFromMenu(groupId: string) {
    if (!contextMenuTab) return;
    tabStore.moveToGroup(contextMenuTab.id, groupId);
    closeContextMenu();
  }

  function handleRemoveFromGroupFromMenu() {
    if (!contextMenuTab) return;
    tabStore.removeFromGroup(contextMenuTab.id);
    closeContextMenu();
  }

  function handleToggleGroupFromMenu() {
    if (!groupMenuId) return;
    const id = groupMenuId;
    closeContextMenu();
    tabStore.toggleGroup(id);
  }

  function handleUngroupFromMenu() {
    if (!groupMenuId) return;
    const id = groupMenuId;
    closeContextMenu();
    tabStore.ungroup(id);
  }

  // One tab at a time through the same close as the X, so each tab with
  // unsaved changes asks first, and "Keep Editing" stops there. The active tab
  // goes last, so the tabs shown in between are not other tabs of the group.
  async function handleCloseGroupFromMenu() {
    if (!groupMenuId) return;
    const id = groupMenuId;
    closeContextMenu();
    const members = get(tabs).filter((t) => t.groupId === id);
    members.sort((a, b) => Number(a.id === get(activeTabId)) - Number(b.id === get(activeTabId)));
    for (const tab of members) {
      if ((await onCloseTab(tab.id)) === false) break;
    }
  }

  // Leaves the feedback up long enough to read before the menu closes.
  const closeAfterFeedback = createDelayedCall(closeContextMenu, 900);

  async function handleCopy(item: "path" | "name") {
    if (!contextMenuTab) return;
    const copy = item === "path" ? copyPath : copyFileName;
    const success = await copy(contextMenuTab.filePath);
    copyFeedback = { item, text: success ? translate("common.copied") : translate("common.copyFailed") };
    closeAfterFeedback.schedule();
  }

  // On success the file manager window is the feedback, so the menu just
  // closes. It fails when the file was moved or deleted since it was opened.
  async function handleReveal() {
    if (!contextMenuTab) return;
    try {
      await revealInFileManager(contextMenuTab.filePath);
      closeContextMenu();
    } catch (err) {
      console.error("revealItemInDir failed:", err);
      copyFeedback = { item: "reveal", text: translate("tabbar.openFileLocationFailed") };
      closeAfterFeedback.schedule();
    }
  }

  // Escape dismisses the menu and nothing else. The page's own Escape handler
  // listens on window too, but in the bubble phase, so without this it would
  // also close the active tab (close-on-Escape setting).
  function handleMenuKeydown(e: KeyboardEvent) {
    if (e.key !== "Escape" || (!contextMenuTab && !groupMenuId)) return;
    e.preventDefault();
    e.stopPropagation();
    closeContextMenu();
  }

  function handleBesideFromMenu() {
    if (!contextMenuTab) return;
    const tab = contextMenuTab;
    closeContextMenu();
    onBeside?.(tab);
  }

  function handleCloseFromMenu() {
    if (!contextMenuTab) return;
    const id = contextMenuTab.id;
    closeContextMenu();
    onCloseTab(id);
  }

  // Close Other Tabs / Tabs to the Right (Below) / All Tabs (#127).
  function handleCloseManyFromMenu(scope: CloseScope) {
    if (!contextMenuTab) return;
    const anchor = contextMenuTab.id;
    const ids = tabsToClose($tabs, anchor, scope);
    closeContextMenu();
    // As in a browser, the tab the menu was opened on takes the place of the one
    // on show when that one is about to go.
    if (scope !== "all" && $activeTabId !== null && ids.includes($activeTabId)) {
      tabStore.switchTab(anchor);
    }
    onCloseTabs(ids);
  }

  function handleTogglePositionFromMenu() {
    closeContextMenu();
    toggleTabsPosition();
  }
</script>

<svelte:window onkeydowncapture={handleMenuKeydown} />

{#snippet tabName(tab: Tab)}
  {#if tab.diskChanged}<span class="tab-disk" data-tip={$t('tabbar.diskChanged')}>⟳</span>{:else if tab.dirty}<span class="tab-dirty" data-tip={$t('tabbar.unsaved')}>•</span>{/if}{tab.fileName}
{/snippet}

<!-- `idx` is the tab's place in the whole tab list, which drag and drop works on. -->
{#snippet fileTab(tab: Tab, idx: number)}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    role="tab"
    aria-selected={$activeTabId === tab.id}
    tabindex="0"
    onkeydown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        tabStore.switchTab(tab.id);
      }
    }}
    data-index={idx}
    onmousedown={(e) => handleMouseDown(e, idx)}
    onauxclick={(e) => handleAuxClick(e, tab.id)}
    onclick={() => tabStore.switchTab(tab.id)}
    oncontextmenu={(e) => handleContextMenu(e, tab)}
    class="tab"
    transition:tabSlide
    class:active={$activeTabId === tab.id}
    class:drag-over={tabDrop?.to === idx && !tabDrop.pastEdge && dragIndex !== idx && dragIndex >= 0}
    class:drop-before={dropSide({ tab: idx }) === "before"}
    class:drop-after={dropSide({ tab: idx }) === "after"}
    data-tip={side && isFileTab(tab) ? stripVerbatimPrefix(tab.filePath) : undefined}
  >
    <FileText size={14} style="flex-shrink:0;opacity:.75" />
    {#if side && withFolder.has(tab.id)}
      <span class="tab-text">
        <span class="tab-label">{@render tabName(tab)}</span>
        <span class="tab-folder">{tabFolderLabel(tab.filePath, $t)}</span>
      </span>
    {:else}
      <span class="tab-label">{@render tabName(tab)}</span>
    {/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <span
      role="button"
      tabindex="-1"
      onclick={(e) => handleClose(e, tab.id)}
      onkeydown={() => {}}
      class="tab-close"
    >
      <svg width="9" height="9" viewBox="0 0 9 9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><line x1="1.5" y1="1.5" x2="7.5" y2="7.5"/><line x1="7.5" y1="1.5" x2="1.5" y2="7.5"/></svg>
    </span>
  </div>
{/snippet}

<div class="tabbar" class:side class:top={!side}>
  <div class="tabbar-inner">
    <!-- Home tab -->
    <div
      class="tab home-tab"
      class:active={$activeTabId === HOME_TAB_ID}
      onclick={() => tabStore.goHome()}
      role="button"
      tabindex="0"
      onkeydown={(e) => e.key === 'Enter' && tabStore.goHome()}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 6.5L7 2l5 4.5V12H9V9H5v3H2V6.5z"/>
      </svg>
      {#if side}<span class="tab-label">{$t('tabbar.home')}</span>{/if}
    </div>

    <!-- File tabs, and the groups some of them are in -->
    <div class="tabbar-files">
      {#each runs as run, runIndex (runKeys[runIndex])}
        {#if run.group}
          {@const group = run.group}
          <div
            class="tab-group"
            class:collapsed={group.collapsed}
            class:dragging={draggedGroupId === group.id}
            class:drop-before={dropSide({ group: group.id }) === "before"}
            class:drop-after={dropSide({ group: group.id }) === "after"}
            style="--group-color: var(--tab-group-{group.color})"
          >
            <!-- Click folds or unfolds the group, dragging moves it, right-click
                 edits it. -->
            <div
              class="group-chip"
              data-group-chip={group.id}
              role="button"
              tabindex="0"
              aria-expanded={!group.collapsed}
              data-tip={groupLabel(group, $tabs)}
              onmousedown={(e) => handleGroupMouseDown(e, group.id)}
              onclick={() => handleGroupChipClick(group.id)}
              onkeydown={(e) => handleGroupChipKeydown(e, group.id)}
              oncontextmenu={(e) => handleGroupContextMenu(e, group.id)}
            >
              {#if side}
                <span class="group-chevron"><ChevronRight size={12} /></span>
                <span class="group-dot"></span>
                <span class="group-name" class:unnamed={!group.name.trim()}>{groupLabel(group, $tabs)}</span>
                {#if group.collapsed}<span class="group-count">{run.tabs.length}</span>{/if}
              {:else}
                <span
                  class="group-pill"
                  class:dot={!group.name.trim() && !group.collapsed}
                  class:ink-dark={group.color === "yellow" || group.color === "orange"}
                >
                  {group.name.trim()}{#if group.collapsed}<span class="group-count" class:alone={!group.name.trim()}>{run.tabs.length}</span>{/if}
                </span>
              {/if}
            </div>
            {#if !group.collapsed}
              {#each run.tabs as { tab, index } (tab.id)}
                {@render fileTab(tab, index)}
              {/each}
            {/if}
          </div>
        {:else}
          {#each run.tabs as { tab, index } (tab.id)}
            {@render fileTab(tab, index)}
          {/each}
        {/if}
      {/each}
    </div>

    <!-- The pages' tabs (the graph, the tasks): one of each at most, after the documents. -->
    {#each $openPages as id (id)}
      {@const page = PAGES[id as keyof typeof PAGES]}
      {@const Icon = page.icon}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="tab page-tab {page.name}" transition:tabSlide class:active={$activeTabId === id} role="tab" tabindex="0"
        aria-selected={$activeTabId === id}
        onclick={() => tabStore.openPage(id)}
        onauxclick={(e) => { if (e.button === 1) tabStore.closePage(id); }}
        onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tabStore.openPage(id); } }}>
        <Icon size={14} style="flex-shrink:0;opacity:.75" />
        <span class="tab-label">{$t(page.title)}</span>
        <span role="button" tabindex="-1" class="tab-close" aria-label={$t("common.close")}
          onclick={(e) => { e.stopPropagation(); tabStore.closePage(id); }} onkeydown={() => {}}>
          <svg width="9" height="9" viewBox="0 0 9 9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><line x1="1.5" y1="1.5" x2="7.5" y2="7.5"/><line x1="7.5" y1="1.5" x2="1.5" y2="7.5"/></svg>
        </span>
      </div>
    {/each}

    <!-- New tab button -->
    <button class="new-tab-btn" onclick={handleNewTab} data-tip={$t('tabbar.newTab')} aria-label={$t('tabbar.newTab')}>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
        <line x1="6" y1="2" x2="6" y2="10"/>
        <line x1="2" y1="6" x2="10" y2="6"/>
      </svg>
      {#if side}<span>{$t('tabbar.newTab')}</span>{/if}
    </button>
    {#if !side}<div class="tabbar-space" data-tauri-drag-region={windows ? "" : undefined}></div>{/if}
    <button
      class="layout-btn"
      onclick={toggleTabsPosition}
      data-tip={side ? $t('tabbar.showTabsTopTitle') : $t('tabbar.showTabsSideTitle')}
      aria-label={side ? $t('tabbar.showTabsTopTitle') : $t('tabbar.showTabsSideTitle')}
    >
      {#if side}<PanelTop size={14} />{:else}<PanelLeft size={14} />{/if}
    </button>
  </div>
  {#if !side && windows}<WindowControls/>{/if}
</div>
{#if side}
  <!-- z-index 15 like the panel itself. `--tabs-w` is owned by +page.svelte,
       which re-publishes it whenever the stored value changes. -->
  <PanelResizer
    width={$settings.tabsWidth}
    min={MIN_TABS_WIDTH}
    defaultWidth={DEFAULT_TABS_WIDTH}
    clampWidth={(value) => clampTabsWidth(value, availableWidth())}
    maxWidth={() => maxTabsWidthFor(availableWidth())}
    cssVar="--tabs-w"
    resizingClass="tabs-resizing"
    label={$t('tabbar.resize')}
    left="calc(var(--ribbon-w, 0px) + var(--tabs-w, 220px) - 3px)"
    top="var(--chrome-top, 44px)"
    zIndex={15}
    onCommit={(width) => settings.update((s) => ({ ...s, tabsWidth: width }))}
  />
{/if}

{#if contextMenuTab}
  {@const inGroup = contextMenuTab.groupId}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="fixed inset-0 z-[65]" onclick={closeContextMenu} onkeydown={() => {}}></div>
  <div bind:this={contextMenuEl} class="dropdown context-panel" style="left: {contextMenuPos.x}px; top: {contextMenuPos.y}px;">
    <div class="context-title">{contextMenuTab.fileName}</div>
    {#if isFileTab(contextMenuTab)}
      <button onclick={() => handleCopy("name")} class="dropdown-item">
        <FileText size={16}/><span>{copyFeedback?.item === "name" ? copyFeedback.text : $t('tabbar.copyFileName')}</span>
      </button>
      <button onclick={() => handleCopy("path")} class="dropdown-item">
        <Link2 size={16}/><span>{copyFeedback?.item === "path" ? copyFeedback.text : $t('tabbar.copyPath')}</span>
      </button>
      <button onclick={handleReveal} class="dropdown-item">
        <FolderOpen size={16}/><span>{copyFeedback?.item === "reveal" ? copyFeedback.text : $t('tabbar.openFileLocation')}</span>
      </button>
      <div class="dropdown-separator"></div>
    {/if}
    {#if onBeside && $tabs.some((t) => t.id === $activeTabId) && contextMenuTab.id !== $activeTabId}
      <button onclick={handleBesideFromMenu} class="dropdown-item">
        <Columns2 size={16}/><span>{$t('beside.show')}</span>
      </button>
    {/if}
    <button onclick={handleNewGroupFromMenu} class="dropdown-item">
      <FolderPlus size={16}/><span>{inGroup ? $t('tabbar.moveToNewGroup') : $t('tabbar.addToNewGroup')}</span>
    </button>
    {#each $groups.filter((g) => g.id !== inGroup) as group (group.id)}
      <button onclick={() => handleMoveToGroupFromMenu(group.id)} class="dropdown-item">
        <span class="group-swatch-dot" style="--group-color: var(--tab-group-{group.color})"></span>
        <span class="menu-group-label">{$t(inGroup ? 'tabbar.moveToGroup' : 'tabbar.addToGroup', { group: groupLabel(group, $tabs) })}</span>
      </button>
    {/each}
    {#if inGroup}
      <button onclick={handleRemoveFromGroupFromMenu} class="dropdown-item">
        <FolderMinus size={16}/><span>{$t('tabbar.removeFromGroup')}</span>
      </button>
    {/if}
    <div class="dropdown-separator"></div>
    <button onclick={handleCloseFromMenu} class="dropdown-item">
      <X size={16}/><span>{$t('menu.closeTab')}</span><kbd>Ctrl+W</kbd>
    </button>
    <button
      onclick={() => handleCloseManyFromMenu("others")}
      class="dropdown-item"
      disabled={$tabs.length < 2}
    >
      <PanelsTopLeft size={16}/><span>{$t('tabbar.closeOtherTabs')}</span>
    </button>
    <button
      onclick={() => handleCloseManyFromMenu("after")}
      class="dropdown-item"
      disabled={$tabs[$tabs.length - 1]?.id === contextMenuTab.id}
    >
      <PanelRightClose size={16}/><span>{side ? $t('tabbar.closeTabsBelow') : $t('tabbar.closeTabsToRight')}</span>
    </button>
    <button onclick={() => handleCloseManyFromMenu("all")} class="dropdown-item">
      <CopyX size={16}/><span>{$t('menu.closeAllTabs')}</span>
    </button>
    <div class="dropdown-separator"></div>
    <button onclick={handleTogglePositionFromMenu} class="dropdown-item">
      <PanelLeft size={16}/><span>{side ? $t('tabbar.showTabsTop') : $t('tabbar.showTabsSide')}</span>
    </button>
  </div>
{:else if menuGroup}
  {@const group = menuGroup}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="fixed inset-0 z-[65]" onclick={closeContextMenu} onkeydown={() => {}}></div>
  <div bind:this={contextMenuEl} class="dropdown group-editor context-panel" style="left: {contextMenuPos.x}px; top: {contextMenuPos.y}px;">
    <input
      bind:this={groupNameInput}
      class="group-name-input"
      type="text"
      value={group.name}
      placeholder={$t('tabbar.groupNamePlaceholder')}
      aria-label={$t('tabbar.groupName')}
      spellcheck="false"
      oninput={(e) => tabStore.updateGroup(group.id, { name: e.currentTarget.value })}
      onkeydown={(e) => e.key === "Enter" && closeContextMenu()}
    />
    <div class="group-swatches" role="radiogroup" aria-label={$t('tabbar.groupColor')}>
      {#each GROUP_COLORS as color (color)}
        <button
          class="group-swatch"
          class:selected={group.color === color}
          style="--group-color: var(--tab-group-{color})"
          role="radio"
          aria-checked={group.color === color}
          aria-label={$t(COLOR_NAMES[color])}
          data-tip={$t(COLOR_NAMES[color])}
          onclick={() => tabStore.updateGroup(group.id, { color })}
        ></button>
      {/each}
    </div>
    <div class="dropdown-separator"></div>
    <button onclick={handleToggleGroupFromMenu} class="dropdown-item">
      <ChevronRight size={16}/><span>{group.collapsed ? $t('tabbar.expandGroup') : $t('tabbar.collapseGroup')}</span>
    </button>
    <button onclick={handleUngroupFromMenu} class="dropdown-item">
      <Ungroup size={16}/><span>{$t('tabbar.ungroup')}</span>
    </button>
    <button onclick={handleCloseGroupFromMenu} class="dropdown-item">
      <CopyX size={16}/><span>{$t('tabbar.closeGroup')}</span>
    </button>
  </div>
{/if}

<style>
  /* Sticks right under the 44px toolbar (see utils/layout.ts). */
  .tabbar {
    position: sticky;
    top: 44px;
    z-index: 15;
    background: #dee1e6;
    padding: 6px 8px 0;
    overflow-x: auto;
  }

  :global(html.dark) .tabbar {
    background: #111113;
  }

  .tabbar::-webkit-scrollbar {
    height: 0;
  }

  .tabbar-inner {
    display: flex;
    align-items: flex-end;
    gap: 2px;
  }

  .tabbar-files {
    display: flex;
    align-items: flex-end;
    gap: 2px;
  }

  .tab {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 7px 14px;
    font-size: 12px;
    color: #5f6368;
    background: transparent;
    border: none;
    border-radius: 8px 8px 0 0;
    cursor: pointer;
    white-space: nowrap;
    max-width: 200px;
    min-width: 80px;
    transition: background 0.12s, color 0.12s;
    position: relative;
    user-select: none;
  }

  .tab:hover {
    background: rgba(255, 255, 255, 0.5);
  }

  :global(html.dark) .tab {
    color: #8e8e93;
  }

  :global(html.dark) .tab:hover {
    background: rgba(255, 255, 255, 0.05);
  }

  .tab.active {
    background: #fafafa;
    color: #1c1c1e;
    font-weight: 600;
    box-shadow: 0 -1px 3px rgba(0,0,0,0.06);
    border-bottom: 2px solid var(--accent);
  }

  :global(html.dark) .tab.active {
    background: #1e1e20;
    color: #e5e5e7;
    font-weight: 600;
    box-shadow: 0 -1px 3px rgba(0,0,0,0.2);
    border-bottom: 2px solid var(--accent);
  }

  .tab.drag-over {
    border-left: 2px solid var(--accent);
  }

  :global(html.dark) .tab.drag-over {
    border-left-color: var(--accent);
  }

  /* Home tab */
  .home-tab {
    min-width: auto;
    padding: 7px 10px;
    flex-shrink: 0;
  }

  .home-tab svg {
    flex-shrink: 0;
  }

  .tab-label {
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 1;
    text-align: left;
  }

  .tab-disk {
    color: #d97706;
    margin-right: 4px;
    font-size: 0.9em;
  }

  .tab-dirty {
    color: var(--accent);
    font-weight: 700;
    margin-right: 4px;
  }

  :global(html.dark) .tab-dirty {
    color: var(--accent);
  }

  .tab-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    color: #999;
    opacity: 0;
    transition: opacity 0.12s, background 0.12s, color 0.12s;
    flex-shrink: 0;
  }

  .tab:hover .tab-close {
    opacity: 1;
  }

  .tab-close:hover {
    background: rgba(0, 0, 0, 0.08);
    color: #333;
  }

  :global(html.dark) .tab-close:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #e5e5e7;
  }

  /* New tab button */
  .new-tab-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    margin-left: 2px;
    margin-bottom: 2px;
    background: none;
    border: none;
    border-radius: 6px;
    color: #8e8e93;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.12s, color 0.12s;
  }

  .new-tab-btn:hover {
    background: rgba(255, 255, 255, 0.5);
    color: var(--accent);
  }

  :global(html.dark) .new-tab-btn:hover {
    background: rgba(255, 255, 255, 0.08);
    color: var(--accent);
  }

  /* Moves the tabs between the top row and the side panel. At the far end of
     the row; in the panel, on a header line of its own above Home. */
  .layout-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    margin-left: auto;
    margin-bottom: 2px;
    background: none;
    border: none;
    border-radius: 6px;
    color: #8e8e93;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.12s, color 0.12s;
  }

  .layout-btn:hover {
    background: rgba(255, 255, 255, 0.5);
    color: var(--accent);
  }

  :global(html.dark) .layout-btn:hover {
    background: rgba(255, 255, 255, 0.08);
    color: var(--accent);
  }

  /* Side tabs: a fixed panel under the toolbar, as wide as `--tabs-w`. */
  .tabbar.side {
    position: fixed;
    top: var(--chrome-top, 44px);
    left: var(--ribbon-w, 0px);
    bottom: 0;
    width: var(--tabs-w, 220px);
    padding: 4px 6px 12px;
    overflow-x: hidden;
    overflow-y: auto;
    border-right: 1px solid #d2d5da;
  }

  :global(html.dark) .tabbar.side {
    border-right-color: #2c2c2e;
  }

  .tabbar.side .tabbar-inner,
  .tabbar.side .tabbar-files {
    flex-direction: column;
    align-items: stretch;
  }

  .tabbar.side .layout-btn {
    order: -1;
    align-self: flex-end;
    margin: 0 0 2px;
  }

  .tabbar.side .tab {
    max-width: none;
    min-width: 0;
    padding: 6px 6px 6px 10px;
    border-radius: 8px;
  }

  .tabbar.side .home-tab {
    padding: 7px 10px;
    margin-bottom: 4px;
  }

  /* The accent moves from under the tab to its leading edge. */
  .tabbar.side .tab.active {
    border-bottom: none;
    box-shadow: inset 3px 0 0 var(--accent), 0 1px 3px rgba(0,0,0,0.06);
  }

  :global(html.dark) .tabbar.side .tab.active {
    box-shadow: inset 3px 0 0 var(--accent), 0 1px 3px rgba(0,0,0,0.2);
  }

  .tabbar.side .tab.drag-over {
    border-left: none;
    border-top: 2px solid var(--accent);
  }

  :global(html.dark) .tabbar.side .tab.drag-over {
    border-top-color: var(--accent);
  }

  .tab-text {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }

  .tab-folder {
    font-size: 11px;
    font-weight: 400;
    color: #8e8e93;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  :global(html.dark) .tab-folder {
    color: #6e6e73;
  }

  .tabbar.side .new-tab-btn {
    width: auto;
    justify-content: flex-start;
    gap: 8px;
    margin: 4px 0 0;
    padding: 0 10px;
    font-size: 12px;
  }

  /* Tab group colours, Chrome's: deeper on the light interface, lighter on
     the dark one. On `html` because the group editor sits outside the bar. */
  :global(html) {
    --tab-group-grey: #5f6368;
    --tab-group-blue: #1a73e8;
    --tab-group-red: #d93025;
    --tab-group-yellow: #f9ab00;
    --tab-group-green: #1e8e3e;
    --tab-group-pink: #d01884;
    --tab-group-purple: #9334e6;
    --tab-group-cyan: #007b83;
    --tab-group-orange: #fa903e;
  }

  :global(html.dark) {
    --tab-group-grey: #dadce0;
    --tab-group-blue: #8ab4f8;
    --tab-group-red: #f28b82;
    --tab-group-yellow: #fdd663;
    --tab-group-green: #81c995;
    --tab-group-pink: #ff8bcb;
    --tab-group-purple: #c58af9;
    --tab-group-cyan: #78d9ec;
    --tab-group-orange: #fcad70;
  }

  /* A tab group at the top: its chip, then its tabs over a line in its colour. */
  .tab-group {
    display: flex;
    align-items: flex-end;
    gap: 2px;
    position: relative;
  }

  .tab-group::after {
    content: "";
    position: absolute;
    left: 4px;
    right: 0;
    bottom: 0;
    height: 2px;
    border-radius: 1px;
    background: var(--group-color);
    pointer-events: none;
  }

  .tab-group.collapsed {
    align-self: stretch;
  }

  .tab-group.collapsed::after {
    display: none;
  }

  /* A group dragged by its chip fades, and a mark shows where it will land:
     before or after the tab or group it is aimed at. */
  .tab-group.dragging {
    opacity: 0.5;
  }

  .tab.drop-before::before,
  .tab.drop-after::before,
  .tab-group.drop-before::before,
  .tab-group.drop-after::before {
    content: "";
    position: absolute;
    top: 4px;
    bottom: 4px;
    width: 2px;
    border-radius: 1px;
    background: var(--accent);
    pointer-events: none;
  }

  :global(html.dark) .tab.drop-before::before,
  :global(html.dark) .tab.drop-after::before,
  :global(html.dark) .tab-group.drop-before::before,
  :global(html.dark) .tab-group.drop-after::before {
    background: var(--accent);
  }

  .tab.drop-before::before,
  .tab-group.drop-before::before {
    left: -2px;
  }

  .tab.drop-after::before,
  .tab-group.drop-after::before {
    right: -2px;
  }

  .tabbar.side .tab.drop-before::before,
  .tabbar.side .tab-group.drop-before::before {
    top: -2px;
    bottom: auto;
    left: 0;
    right: 0;
    width: auto;
    height: 2px;
  }

  .tabbar.side .tab.drop-after::before,
  .tabbar.side .tab-group.drop-after::before {
    top: auto;
    bottom: -2px;
    left: 0;
    right: 0;
    width: auto;
    height: 2px;
  }

  .group-chip {
    display: flex;
    align-items: center;
    align-self: center;
    flex-shrink: 0;
    margin: 0 2px 0 4px;
    cursor: pointer;
    user-select: none;
    border-radius: 6px;
  }

  .group-chip:focus-visible {
    outline: 2px solid var(--group-color);
    outline-offset: 2px;
  }

  .group-pill {
    display: inline-block;
    max-width: 140px;
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--group-color);
    color: #fff;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .group-pill.ink-dark,
  :global(html.dark) .group-pill {
    color: #202124;
  }

  /* An unnamed, open group shows as a dot, as in Chrome. */
  .group-pill.dot {
    width: 12px;
    height: 12px;
    padding: 0;
    border-radius: 50%;
  }

  .group-pill .group-count {
    margin-left: 5px;
    font-weight: 500;
    opacity: 0.85;
  }

  .group-pill .group-count.alone {
    margin-left: 0;
  }

  /* On the side: a header line (chevron, colour, name), then the tabs,
     indented along a rail in the group's colour. */
  .tabbar.side .tab-group,
  .tabbar.side .tab-group.collapsed {
    flex-direction: column;
    align-items: stretch;
  }

  .tabbar.side .tab-group::after {
    left: 9px;
    right: auto;
    top: 28px;
    bottom: 4px;
    width: 2px;
    height: auto;
  }

  .tabbar.side .tab-group > .tab {
    margin-left: 16px;
  }

  .tabbar.side .group-chip {
    align-self: stretch;
    gap: 6px;
    margin: 0;
    padding: 5px 6px 5px 4px;
    font-size: 12px;
    font-weight: 600;
    color: #3c4043;
    border-radius: 8px;
    transition: background 0.12s;
  }

  .tabbar.side .group-chip:hover {
    background: rgba(255, 255, 255, 0.5);
  }

  :global(html.dark) .tabbar.side .group-chip {
    color: #c7c7cc;
  }

  :global(html.dark) .tabbar.side .group-chip:hover {
    background: rgba(255, 255, 255, 0.05);
  }

  .group-chevron {
    display: flex;
    flex-shrink: 0;
    width: 12px;
    color: #8e8e93;
    transform: rotate(90deg);
    transition: transform 0.12s;
  }

  .tab-group.collapsed .group-chevron {
    transform: none;
  }

  .group-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--group-color);
    flex-shrink: 0;
  }

  .group-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* No name: the header shows its tabs instead ("a.md + 2"), dimmed. */
  .group-name.unnamed {
    font-weight: 400;
    color: #8e8e93;
  }

  .tabbar.side .group-count {
    margin-left: auto;
    font-size: 11px;
    font-weight: 400;
    color: #8e8e93;
  }

  /* The group editor: name, colour, then the actions. */
  .group-editor {
    padding-top: 8px;
  }

  .group-name-input {
    display: block;
    width: calc(100% - 12px);
    margin: 0 6px 8px;
    padding: 5px 8px;
    font-size: 12px;
    color: var(--ink);
    background: var(--desk);
    border: 1px solid var(--line);
    border-radius: 6px;
    outline: none;
  }

  .group-name-input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px rgba(69, 148, 117, 0.2);
  }

  .group-swatches {
    display: flex;
    gap: 6px;
    padding: 0 6px 6px;
  }

  .group-swatch {
    width: 18px;
    height: 18px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: var(--group-color);
    cursor: pointer;
    flex-shrink: 0;
  }

  .group-swatch.selected {
    box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--group-color);
  }

  :global(html.dark) .group-swatch.selected {
    box-shadow: 0 0 0 2px #2c2c2e, 0 0 0 4px var(--group-color);
  }

  .group-swatch:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 4px;
  }

  /* The colour of a group named in the tab menu. */
  .group-swatch-dot {
    width: 10px;
    height: 10px;
    margin-right: 8px;
    border-radius: 50%;
    background: var(--group-color);
    flex-shrink: 0;
  }

  .menu-group-label {
    max-width: 240px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Tabs in the top row. The row is the first thing in the window, above the
     toolbar: the open tab is a block of the toolbar's colour that runs into
     it, the others are plain names with a thin line between them. */
  .tabbar.top {
    top: 0;
    z-index: 21;
    display: flex;
    align-items: stretch;
    height: 44px;
    padding: 0;
    overflow: visible;
    background: var(--desk);
    color: var(--ink);
    user-select: none;
  }
  .tabbar.top .tabbar-inner {
    flex: 1;
    min-width: 0;
    gap: 0;
    padding: 8px 8px 0 10px;
    overflow-x: auto;
    overflow-y: hidden;
  }
  .tabbar.top .tabbar-inner::-webkit-scrollbar { height: 0; }
  .tabbar.top .tabbar-files { gap: 0; min-width: 0; flex: 0 1 auto; }
  .tabbar-space { flex: 1; align-self: stretch; min-width: 28px; }

  .tabbar.top .tab {
    flex: 0 1 auto;
    width: 200px;
    height: 36px;
    min-width: 64px;
    padding: 0 8px 0 14px;
    font-size: 13px;
    color: var(--muted);
    border-radius: 8px 8px 0 0;
    background: linear-gradient(var(--line), var(--line)) no-repeat right center / 1px 16px;
    transition: color 0.12s;
  }
  .tabbar.top .tab:hover { color: var(--ink); background-color: color-mix(in srgb, var(--ink) 6%, transparent); }
  /* No line beside the open tab, on either side of it. */
  .tabbar.top .tab.active,
  .tabbar.top .tab:has(+ .tab.active) { background-image: none; }
  .tabbar.top .tabbar-files .tab > :global(svg:first-child) { display: none; }

  .tabbar.top .tab.active,
  :global(html.dark) .tabbar.top .tab.active {
    z-index: 1;
    background-color: var(--paper);
    color: var(--ink);
    font-weight: 500;
    border-bottom: 0;
    box-shadow: none;
  }
  /* The two small curves that join the open tab to the toolbar under it. */
  .tabbar.top .tab.active::before,
  .tabbar.top .tab.active::after {
    content: "";
    position: absolute;
    bottom: 0;
    width: 8px;
    height: 8px;
    pointer-events: none;
  }
  .tabbar.top .tab.active::before { left: -8px; background: radial-gradient(circle at 0 0, transparent 7.5px, var(--paper) 8px); }
  .tabbar.top .tab.active::after { right: -8px; background: radial-gradient(circle at 100% 0, transparent 7.5px, var(--paper) 8px); }

  .tabbar.top .home-tab { flex: none; min-width: 0; width: 38px; padding: 0; justify-content: center; background-image: none; margin-right: 6px; }
  .tabbar.top .page-tab { background-image: none; }
  /* The start page has a dark toolbar: its tab takes that colour. */
  .tabbar.top .home-tab.active,
  .tabbar.top .page-tab.active,
  :global(html.dark) .tabbar.top .home-tab.active,
  :global(html.dark) .tabbar.top .page-tab.active { background-color: #153d37; color: #f9f6eb; }
  .tabbar.top .page-tab.active .tab-close { color: #f9f6eb; }
  .tabbar.top .page-tab.active::before { background: radial-gradient(circle at 0 0, transparent 7.5px, #153d37 8px); }
  .tabbar.top .page-tab.active::after { background: radial-gradient(circle at 100% 0, transparent 7.5px, #153d37 8px); }
  .tabbar.top .home-tab.active::before { background: radial-gradient(circle at 0 0, transparent 7.5px, #153d37 8px); }
  .tabbar.top .home-tab.active::after { background: radial-gradient(circle at 100% 0, transparent 7.5px, #153d37 8px); }

  .tabbar.top .tab-close { width: 20px; height: 20px; border-radius: 5px; color: var(--muted); }
  .tabbar.top .tab.active .tab-close { opacity: 1; }
  .tabbar.top .tab-close:hover,
  :global(html.dark) .tabbar.top .tab-close:hover { background: color-mix(in srgb, var(--ink) 12%, transparent); color: var(--ink); }

  .tabbar.top .new-tab-btn,
  .tabbar.top .layout-btn { align-self: center; margin: 0 0 6px 6px; color: var(--muted); }
  .tabbar.top .layout-btn { margin-left: 0; }
  .tabbar.top .new-tab-btn:hover,
  .tabbar.top .layout-btn:hover,
  :global(html.dark) .tabbar.top .new-tab-btn:hover,
  :global(html.dark) .tabbar.top .layout-btn:hover { background: color-mix(in srgb, var(--ink) 8%, transparent); color: var(--accent); }

  @media print {
    .tabbar { display: none !important; }
  }
</style>
