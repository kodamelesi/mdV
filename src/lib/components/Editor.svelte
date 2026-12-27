<script lang="ts">
  import { TextCursor, FileCode } from "@lucide/svelte";
  import { settings as readerSettings } from "$lib/stores/settings";
  import { sourceHeadings, activeHeadingId } from "$lib/stores/toc";
  import { onMount, onDestroy, tick } from "svelte";
  import { searchQuery, searchActiveIndex, searchTotal } from "$lib/stores/search";
  import { findMatches, buildHighlightHtml } from "$lib/utils/text-search";
  import { gutterHtml as buildGutterHtml, gutterWidth as buildGutterWidth, lineCount as countLines } from "$lib/utils/line-gutter";
  import { highlightMarkdownLines } from "$lib/utils/markdown-highlight";
  import { patchLines } from "$lib/utils/line-patch";
  import { diffText, editKind, historyFor, type HistoryState, type TextSelection } from "$lib/utils/edit-history";
  import { formatForShortcut, type FormatEdit } from "$lib/utils/markdown-format";
  import { insertTable, tableEdit, type TableAction } from "$lib/utils/markdown-table";
  import { isMac } from "$lib/utils/platform";
  import { completionEdit, completionSpot, suggestionsFor, type CompletionSpot, type Suggestion } from "$lib/utils/link-complete";
  import type { ScannedFile } from "$lib/utils/doc-graph";
  import EditorSuggest from "./EditorSuggest.svelte";

  let {
    value,
    onChange,
    historyKey,
    diskRevision = 0,
    fontSize = 14,
    lineHeight = 1.6,
    maxWidth = "720px",
    showLineNumbers = false,
    syntaxHighlighting = false,
    spellcheck = false,
    split = false,
    previewLeft = false,
    onPasteImage,
    documentPath = "",
    onScanFolder,
  }: {
    value: string;
    onChange: (newValue: string) => void;
    /** Whose undo history this editor uses: the tab id, so it outlives the editor. */
    historyKey: string;
    /** Moves when the file was reloaded from disk into this clean tab (#177). */
    diskRevision?: number;
    fontSize?: number;
    lineHeight?: number;
    maxWidth?: string;
    showLineNumbers?: boolean;
    syntaxHighlighting?: boolean;
    /** Let the system's spelling checker underline what it does not know. */
    spellcheck?: boolean;
    split?: boolean;
    /** In Split, the preview takes the left half and the editor the right (#233). */
    previewLeft?: boolean;
    /**
     * An image was pasted: save it and answer with the Markdown to put at the
     * cursor, or null to put nothing. Without it, pasting an image does nothing.
     */
    onPasteImage?: (image: File) => Promise<string | null>;
    /** The document being edited: it is not offered as a link to itself. */
    documentPath?: string;
    /** The documents and tags to offer after `[[` and `#`. Without it nothing is offered. */
    onScanFolder?: () => Promise<ScannedFile[]>;
  } = $props();

  /** A pasted image becomes a link to the saved file, as one undoable edit. */
  async function handlePaste(e: ClipboardEvent) {
    if (!onPasteImage) return;
    const items = Array.from(e.clipboardData?.items ?? []);
    // Text wins: a copy from a spreadsheet or a browser carries a picture of
    // the text as well, and the text is what is meant.
    if (items.some((item) => item.kind === "string" && item.type === "text/plain")) return;
    const image = items.find((item) => item.kind === "file" && item.type.startsWith("image/"))?.getAsFile();
    if (!image) return;
    e.preventDefault();
    const markdown = await onPasteImage(image);
    const ta = textareaEl;
    if (!markdown || !ta) return;
    const before = currentSelection();
    replaceRange(ta, before.start, before.end, markdown);
    editHistory.record(ta.value, before, currentSelection(), "other");
    afterChange();
  }

  let textareaEl: HTMLTextAreaElement | undefined = $state();
  let backdropEl: HTMLDivElement | undefined = $state();
  let syntaxEl: HTMLDivElement | undefined = $state();
  let gutterEl: HTMLDivElement | undefined = $state();

  // Local mirror so cursor doesn't jump on parent state updates
  // svelte-ignore state_referenced_locally
  let localValue = $state(value);

  // svelte-ignore state_referenced_locally
  const editHistory = historyFor(historyKey, value);

  // Keep local in sync if parent value changes from a different source
  // (e.g. external file reload while not editing — though unlikely while editor is mounted)
  $effect(() => {
    if (value !== localValue && document.activeElement !== textareaEl) {
      localValue = value;
      editHistory.recordExternal(value);
    }
  });

  // The file changed on disk and this tab had nothing unsaved (#177): take
  // the new text even while the textarea has focus, which the effect above
  // skips so that the parent catching up with typing can't undo a keystroke.
  // This one moves only on a reload, never on typing. The caret stays where
  // it was, clamped to the new text, instead of jumping to the end.
  // svelte-ignore state_referenced_locally
  let seenRevision = diskRevision;
  $effect(() => {
    if (diskRevision === seenRevision) return;
    seenRevision = diskRevision;
    const ta = textareaEl;
    const caret = ta && document.activeElement === ta ? { start: ta.selectionStart, end: ta.selectionEnd } : null;
    if (value !== localValue) {
      localValue = value;
      editHistory.recordExternal(value);
    }
    if (caret && ta) {
      void tick().then(() => {
        const n = ta.value.length;
        ta.setSelectionRange(Math.min(caret.start, n), Math.min(caret.end, n));
      });
    }
  });

  // Line-number gutter. Rendered as a third transparent mirror that wraps
  // identically to the textarea (same font, width, padding), so each logical
  // line's block has the same height as in the textarea and its number — a CSS
  // counter on the block — lines up with the block's top, even when the line
  // soft-wraps to several rows (continuation rows get no number, like a
  // wrapping code editor). No JS height measuring needed. The raw view (#110)
  // shares the same helpers.
  const lineCount = $derived(countLines(localValue));
  const gutterWidth = $derived(buildGutterWidth(lineCount));

  // --- Find-in-editor highlight backdrop --------------------------------------
  // mark.js can't highlight a <textarea> (its contents aren't markable DOM text),
  // so the find overlay's edit-mode path mirrors the text into an aria-hidden
  // backdrop sitting exactly behind the transparent textarea and paints <mark>s
  // there. The textarea's opaque text renders on top of the (transparent)
  // backdrop text, so only the match backgrounds show through.
  const matches = $derived(findMatches(localValue, $searchQuery));
  // Mirror the text with an appended trailing newline so the pre-wrap backdrop
  // reserves the same final line a <textarea> always keeps. Without it the
  // backdrop is ~1 line shorter, so near the document bottom its scrollTop
  // clamps to a smaller max and the highlights drift ~1 line below the text.
  // `matches` are computed on the un-suffixed `localValue`, so the extra newline
  // sits past every match and can't shift any offset.
  const highlightHtml = $derived(
    $searchQuery ? buildHighlightHtml(localValue + "\n", matches, $searchActiveIndex) : ""
  );

  // Publish the match count so the overlay's "n/total" counter and its
  // Enter / prev / next navigation work while editing.
  $effect(() => {
    searchTotal.set($searchQuery ? matches.length : 0);
  });

  // --- Syntax highlighting (#73) ----------------------------------------------
  // Same mirror technique as the find backdrop: a <textarea> cannot color parts
  // of its text, so the colored copy is painted in a layer just behind it and
  // the textarea's own text is made transparent, leaving its caret and
  // selection on top. The layer sits above the find backdrop so the colored
  // text shows over the match backgrounds.
  //
  // One element per line, patched in place (see line-patch.ts) rather than
  // re-rendered whole, so a keystroke only redraws the lines it changed. No
  // trailing newline needed here, unlike the find backdrop: a final empty line
  // gets its own (one-line-tall) element, just as the textarea keeps it.
  let syntaxLines: string[] = [];
  let syntaxLinesEl: HTMLDivElement | undefined;

  $effect(() => {
    const el = syntaxEl;
    if (!el) return;
    const next = highlightMarkdownLines(localValue);
    // A remounted layer (setting switched off and on) starts out empty.
    const prev = el === syntaxLinesEl ? syntaxLines : [];
    patchLines(el, prev, next, "sl");
    syntaxLines = next;
    syntaxLinesEl = el;
    // Line the layer up once it has rendered: when it mounts on a scrolled
    // textarea, and after an edit that grew the text past the height the
    // layer could scroll to before.
    syncBackdropScroll();
  });

  function syncBackdropScroll() {
    if (backdropEl && textareaEl) {
      backdropEl.scrollTop = textareaEl.scrollTop;
      backdropEl.scrollLeft = textareaEl.scrollLeft;
    }
    if (syntaxEl && textareaEl) {
      syntaxEl.scrollTop = textareaEl.scrollTop;
      syntaxEl.scrollLeft = textareaEl.scrollLeft;
    }
    if (gutterEl && textareaEl) {
      gutterEl.scrollTop = textareaEl.scrollTop;
    }
  }

  // Scroll the active match into view whenever it changes (next/prev/new search).
  $effect(() => {
    const idx = $searchActiveIndex;
    if (!$searchQuery || matches.length === 0) return;
    // Defer until the backdrop has rendered the new active <mark>.
    requestAnimationFrame(() => {
      const ta = textareaEl;
      const mark = backdropEl?.querySelector<HTMLElement>(`mark[data-match-index="${idx}"]`);
      if (!ta || !mark) return;
      const target = mark.offsetTop - ta.clientHeight / 2;
      ta.scrollTop = Math.max(0, target);
      syncBackdropScroll();
    });
  });

  onMount(() => {
    // The native menu on Linux has no built-in Undo/Redo, so its items send
    // this event to the focused element instead (see +page.svelte).
    const onMenuHistory = (e: Event) => {
      e.preventDefault();
      if ((e as CustomEvent).detail === "redo") redo();
      else undo();
    };
    textareaEl?.addEventListener("mdherohistory", onMenuHistory);
    // The table commands of the menu and the command palette.
    textareaEl?.addEventListener("mdherotable", (e) => {
      const ta = textareaEl;
      if (!ta) return;
      const action = (e as CustomEvent).detail as TableAction | "insert";
      ta.focus();
      const edit = action === "insert" ? insertTable(ta.value, currentSelection()) : tableEdit(ta.value, currentSelection(), action);
      if (edit) applyFormat(ta, edit);
      else e.preventDefault();
    });
    tick().then(() => {
      textareaEl?.setSelectionRange(0,0);
      try {
        textareaEl?.focus({ preventScroll: true });
      } catch {
        textareaEl?.focus();
      }
    });
  });

  onDestroy(() => {
    // Don't leave a stale match count behind when leaving edit mode.
    searchTotal.set(0);
  });

  // Which logical line the caret is on, for the current-line highlight. Read
  // from selectionStart on every caret move (input, click, arrow keys, focus).
  let activeLine = $state(0);
  let column = $state(1);

  // Rebuilt on each caret move so the active line can be marked. O(lines) per
  // keystroke — fine for typical docs; switch to a single positioned highlight
  // bar if it ever lags on very large files.
  $effect(() => {
    const line = activeLine;
    if (!$sourceHeadings) return;
    let id: string | null = null;
    for (const h of $sourceHeadings) {
      if ((h.line ?? 0) > line) break;
      id = h.id;
    }
    activeHeadingId.set(id);
  });
  const gutterHtml = $derived(showLineNumbers ? buildGutterHtml(localValue, activeLine) : "");
  function updateActiveLine() {
    if (!textareaEl) return;
    const prefix = localValue.slice(0, textareaEl.selectionStart);
    activeLine = prefix.split("\n").length - 1;
    column = prefix.length - prefix.lastIndexOf("\n");
  }

  // --- Undo / redo (#182) -----------------------------------------------------
  // Every edit goes into `editHistory`, and Cmd/Ctrl+Z, the Edit menu and the
  // context menu all undo from it instead of from the textarea's own history.
  // The app's own edits go through execCommand so the browser still treats them
  // as editing (it scrolls the caret into view and keeps Undo enabled in the
  // native menus); `applying` keeps them from being recorded twice.
  let selectionBefore: TextSelection = { start: 0, end: 0 };
  let applying = false;

  // Where the cursor was when focus left. A dialog that closes hands focus
  // back, and the web view then sometimes puts the cursor at the very start
  // or the very end (once something was typed in the dialog, for one): a
  // command from the palette would act on the wrong place. A click sets its
  // own cursor right after this.
  let leftAt: TextSelection | null = null;
  function handleFocus() {
    const ta = textareaEl;
    if (ta && leftAt && leftAt.end <= ta.value.length && (ta.selectionStart !== leftAt.start || ta.selectionEnd !== leftAt.end)) {
      ta.setSelectionRange(leftAt.start, leftAt.end);
    }
    leftAt = null;
    updateActiveLine();
  }

  function currentSelection(): TextSelection {
    return { start: textareaEl?.selectionStart ?? 0, end: textareaEl?.selectionEnd ?? 0 };
  }

  /** Replaces `start`..`end` with `text` as a browser edit, falling back to setRangeText. */
  function replaceRange(ta: HTMLTextAreaElement, start: number, end: number, text: string) {
    applying = true;
    try {
      ta.setSelectionRange(start, end);
      const done = text ? document.execCommand("insertText", false, text) : document.execCommand("delete");
      if (!done) ta.setRangeText(text, start, end, "end");
    } finally {
      applying = false;
    }
  }

  function afterChange() {
    if (!textareaEl) return;
    localValue = textareaEl.value;
    onChange(localValue);
    updateActiveLine();
    syncBackdropScroll();
  }

  function restore(state: HistoryState | null) {
    const ta = textareaEl;
    if (!state || !ta) return;
    ta.focus();
    const { at, removed, inserted } = diffText(ta.value, state.text);
    replaceRange(ta, at, at + removed.length, inserted);
    if (ta.value !== state.text) ta.value = state.text;
    ta.setSelectionRange(state.selection.start, state.selection.end);
    afterChange();
  }

  function undo() {
    restore(editHistory.undo());
  }

  function redo() {
    restore(editHistory.redo());
  }

  function handleBeforeInput(e: InputEvent) {
    // Undo/Redo from the native Edit menu or the right-click menu.
    if (e.inputType === "historyUndo" || e.inputType === "historyRedo") {
      e.preventDefault();
      if (e.inputType === "historyUndo") undo();
      else redo();
      return;
    }
    if (!e.isComposing) selectionBefore = currentSelection();
  }

  function handleInput(e: Event) {
    if (applying) return;
    const ie = e as InputEvent;
    // An IME composition is recorded once, when it ends.
    if (!ie.isComposing) {
      editHistory.record(textareaEl!.value, selectionBefore, currentSelection(), editKind(ie.inputType));
    }
    afterChange();
    if (ie.isComposing) return;
    // Deleting narrows an open list but does not open one.
    if (ie.inputType === "insertText" || (spot && ie.inputType?.startsWith("delete"))) updateSuggestions();
    else closeSuggestions();
  }

  function handleCompositionEnd() {
    editHistory.record(textareaEl!.value, selectionBefore, currentSelection(), "type");
    updateSuggestions();
  }

  // --- Suggestions after `[[` and `#` -------------------------------------------
  // Opened by typing only, never by moving the cursor into a link. The folder
  // is read anew each time a list opens; until that is done the last reading
  // serves.
  let spot = $state<CompletionSpot | null>(null);
  let suggestions = $state<Suggestion[]>([]);
  let chosen = $state(0);
  let suggestAt = $state({ x: 0, y: 0, up: false });
  let scanned: ScannedFile[] = [];
  /** Where Escape closed the list: it stays closed for that link or tag. */
  let dismissed = -1;
  const suggesting = $derived(!!spot && suggestions.length > 0);

  function closeSuggestions() {
    spot = null;
    suggestions = [];
  }

  /** Where the character at `offset` is drawn, in the editor's own box. */
  function caretBox(offset: number): { x: number; y: number; height: number } | null {
    const layer = backdropEl?.cloneNode(false) as HTMLElement | undefined;
    if (!layer || !backdropEl?.parentElement || !textareaEl) return null;
    const mark = document.createElement("span");
    // A character of its own: an empty span has no place in the line.
    mark.textContent = localValue[offset] && localValue[offset] !== "\n" ? localValue[offset] : "\u200b";
    layer.append(localValue.slice(0, offset), mark, localValue.slice(offset + 1));
    backdropEl.parentElement.append(layer);
    const box = { x: mark.offsetLeft, y: mark.offsetTop - textareaEl.scrollTop, height: mark.offsetHeight };
    layer.remove();
    return box;
  }

  function placeSuggestions() {
    const box = spot && textareaEl ? caretBox(spot.from) : null;
    if (!box || !textareaEl) return;
    const { clientWidth, clientHeight } = textareaEl;
    const width = Math.min(340, clientWidth - 16);
    const below = clientHeight - box.y - box.height;
    const up = below < 260 && box.y > below;
    suggestAt = {
      x: Math.max(8, Math.min(box.x - 14, clientWidth - width - 8)),
      y: up ? clientHeight - box.y + 4 : box.y + box.height + 4,
      up,
    };
  }

  function listSuggestions() {
    if (!spot) return;
    suggestions = suggestionsFor(spot, scanned, documentPath);
    chosen = 0;
    if (suggestions.length) placeSuggestions();
  }

  /** After typing: open the list, narrow it down or close it. */
  function updateSuggestions() {
    const ta = textareaEl;
    if (!ta || !onScanFolder) return;
    const next = ta.selectionStart === ta.selectionEnd ? completionSpot(ta.value, ta.selectionStart) : null;
    if (next?.from !== dismissed) dismissed = -1;
    if (!next || next.from === dismissed) return closeSuggestions();
    const opened = spot?.from !== next.from || spot.kind !== next.kind;
    spot = next;
    listSuggestions();
    if (!opened) return;
    onScanFolder().then((files) => {
      scanned = files;
      if (spot?.from === next.from) listSuggestions();
    }, () => {});
  }

  /** The cursor went somewhere else without typing. */
  function checkSuggestions() {
    if (!spot || !textareaEl) return;
    const { start, end } = currentSelection();
    if (start !== end || start !== spot.from + spot.query.length) closeSuggestions();
  }

  function choose(item: Suggestion) {
    const ta = textareaEl;
    if (!ta || !spot) return;
    const edit = completionEdit(ta.value, spot, currentSelection().start, item.insert);
    closeSuggestions();
    applyFormat(ta, { start: edit.start, end: edit.end, text: edit.text, selection: { start: edit.caret, end: edit.caret } });
  }

  /** The keys the open list takes; true when it took this one. */
  function suggestionKey(e: KeyboardEvent): boolean {
    if (!suggesting || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      chosen = (chosen + (e.key === "ArrowDown" ? 1 : -1) + suggestions.length) % suggestions.length;
    } else if (e.key === "Enter" || e.key === "Tab") {
      choose(suggestions[chosen]);
    } else if (e.key === "Escape") {
      dismissed = spot!.from;
      closeSuggestions();
    } else return false;
    e.preventDefault();
    e.stopPropagation();
    return true;
  }

  /** The letter a shortcut was typed with, by layout or, on non-Latin layouts, by key position. */
  function shortcutLetter(e: KeyboardEvent): string {
    const key = e.key.toLowerCase();
    if (/^[a-z]$/.test(key)) return key;
    return e.code.startsWith("Key") ? e.code.slice(3).toLowerCase() : key;
  }

  /** Applies a formatting shortcut (#208) as one undoable edit. */
  function applyFormat(ta: HTMLTextAreaElement, edit: FormatEdit) {
    const before = currentSelection();
    replaceRange(ta, edit.start, edit.end, edit.text);
    ta.setSelectionRange(edit.selection.start, edit.selection.end);
    editHistory.record(ta.value, before, currentSelection(), "other");
    afterChange();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (suggestionKey(e)) return;
    const t = e.target as HTMLTextAreaElement;
    if ((e.metaKey || e.ctrlKey) && !e.altKey) {
      const letter = shortcutLetter(e);
      // Ctrl+Y is redo on Windows and Linux only; on macOS it's Emacs "yank".
      if (letter === "z" || (letter === "y" && e.ctrlKey && !e.shiftKey && !isMac())) {
        e.preventDefault();
        if (letter === "y" || e.shiftKey) redo();
        else undo();
        return;
      }
      const format = formatForShortcut(letter, e.shiftKey);
      if (format) {
        e.preventDefault();
        applyFormat(t, format(t.value, currentSelection()));
        return;
      }
    }

    // In a table, Tab and Shift+Tab go from cell to cell and Enter goes down
    // a row; the columns are lined up on the way.
    if ((e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing) {
      const edit = tableEdit(t.value, currentSelection(), e.key === "Enter" ? "enter" : e.shiftKey ? "prev" : "next");
      if (edit) {
        e.preventDefault();
        applyFormat(t, edit);
        return;
      }
    }

    // Tab inserts 2 spaces instead of moving focus
    if (e.key === "Tab" && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      const before = currentSelection();
      replaceRange(t, before.start, before.end, "  ");
      editHistory.record(t.value, before, currentSelection(), "other");
      afterChange();
    }
  }
</script>

<div class="editor-wrap" class:split class:preview-left={split && previewLeft}>
  <div class="editor-stack" class:with-gutter={showLineNumbers} style="max-width: {maxWidth}; --gutter-w: {gutterWidth};">
    {#if showLineNumbers}
      <!-- Line-number gutter: a transparent mirror wrapping identically to the
           textarea; CSS counters on each line block render the numbers. -->
      <div
        bind:this={gutterEl}
        class="editor-gutter"
        aria-hidden="true"
        style="font-size: {fontSize}px; line-height: {lineHeight};"
      >{@html gutterHtml}</div>
    {/if}
    <!-- Highlight layer: mirrors the textarea text so search matches can be
         painted behind the transparent textarea. -->
    <div
      bind:this={backdropEl}
      class="editor-backdrop"
      class:with-gutter={showLineNumbers}
      aria-hidden="true"
      style="font-size: {fontSize}px; line-height: {lineHeight};"
    >{@html highlightHtml}</div>
    {#if syntaxHighlighting}
      <!-- Syntax layer (#73): the visible, colored copy of the text, one
           div.sl per line, filled by the effect above. -->
      <div
        bind:this={syntaxEl}
        class="editor-backdrop editor-syntax"
        class:with-gutter={showLineNumbers}
        aria-hidden="true"
        style="font-size: {fontSize}px; line-height: {lineHeight};"
      ></div>
    {/if}
    <textarea
      bind:this={textareaEl}
      bind:value={localValue}
      onbeforeinput={handleBeforeInput}
      oninput={handleInput}
      oncompositionstart={() => (selectionBefore = currentSelection())}
      oncompositionend={handleCompositionEnd}
      onkeydown={handleKeydown}
      onpaste={handlePaste}
      onselect={() => { updateActiveLine(); checkSuggestions(); }}
      onkeyup={() => { updateActiveLine(); checkSuggestions(); }}
      onclick={() => { updateActiveLine(); checkSuggestions(); }}
      onfocus={handleFocus}
      onblur={() => { leftAt = currentSelection(); closeSuggestions(); }}
      onscroll={() => { syncBackdropScroll(); if (suggesting) placeSuggestions(); }}
      class="editor"
      class:with-gutter={showLineNumbers}
      class:highlighted={syntaxHighlighting}
      style="font-size: {fontSize}px; line-height: {lineHeight};"
      {spellcheck}
      autocomplete="off"
      autocapitalize="off"
      aria-autocomplete="list"
      aria-controls={suggesting ? "editor-suggest" : undefined}
      aria-activedescendant={suggesting ? `editor-suggest-${chosen}` : undefined}
    ></textarea>
    {#if suggesting}
      <EditorSuggest items={suggestions} selected={chosen} x={suggestAt.x} y={suggestAt.y} up={suggestAt.up}
        onChoose={choose} onHover={(index) => (chosen = index)}/>
    {/if}
  </div>
  {#if !$readerSettings.zenMode}
    <div class="editor-info">
      <FileCode size={14}/> Markdown
      <span><TextCursor size={13}/> {activeLine+1}:{column}</span>
      <span>{lineCount} ¶</span>
    </div>
  {/if}
</div>

<style>
  .editor-info {position:absolute; inset:auto 0 0; display:flex; align-items:center; gap:8px; padding:0 16px;height:27px;border-top:1px solid var(--line);font:12px "Segoe UI",sans-serif;color:var(--muted);background:var(--desk)}
  .editor-info span {display:flex;align-items:center;gap:5px}
  .editor-info span:first-of-type {margin-left:auto}
  .editor-wrap:has(.editor-info) {padding-bottom:27px}
  .editor-wrap {
    /* Fixed positioning so the editor cannot contribute to window scroll height.
       Sits below the sticky toolbar and top tabs (`--chrome-top`), right of
       the side tabs panel when there is one (`--tabs-w`), and fills the
       remaining viewport. This guarantees a single scrollbar (the textarea's). */
    position: fixed;
    top: var(--chrome-top, 88px);
    left: var(--doc-left);
    right: var(--doc-right);
    bottom: 0;
    display: flex;
    justify-content: center;
    background: #fafafa;
    z-index: 1;
  }

  :global(html.dark) .editor-wrap {
    background: #161618;
  }

  /* Split mode (#19): editor occupies the left half; the preview pane (in
     +page) fills the right half. A divider marks the seam. */
  .editor-wrap.split {
    right: calc((100% - var(--doc-left) + var(--doc-right)) / 2);
    border-right: 1px solid #e5e5e5;
  }

  :global(html.dark) .editor-wrap.split {
    border-right-color: #2c2c2e;
  }

  /* Preview on the left (#233): the editor takes the right half, and the
     divider moves to its left edge. */
  .editor-wrap.split.preview-left {
    left: calc((100% + var(--doc-left) - var(--doc-right)) / 2);
    right: var(--doc-right);
    border-right: none;
    border-left: 1px solid #e5e5e5;
  }

  :global(html.dark) .editor-wrap.split.preview-left {
    border-left-color: #2c2c2e;
  }

  .editor-stack {
    position: relative;
    flex: 1;
    width: 100%;
    height: 100%;
  }

  /* The textarea, the highlight backdrop, and the line-number gutter MUST share
     identical text metrics and box sizing so their wrapped lines line up. */
  .editor,
  .editor-backdrop,
  .editor-gutter {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 32px;
    border: none;
    font-family: "Cascadia Mono", Consolas, "SF Mono", "JetBrains Mono", "Fira Code", Menlo, monospace;
    tab-size: 2;
    -moz-tab-size: 2;
    white-space: pre-wrap;
    word-wrap: break-word;
    overflow-wrap: break-word;
    box-sizing: border-box;
    /* Both layers MUST reserve an identical scrollbar gutter, otherwise their
       lines wrap at different widths. The textarea is the scroll container, so
       when its vertical scrollbar appears it shrinks the text width by the
       scrollbar's size; the backdrop (no scrollbar) would keep the full width,
       so its lines wrap later and the highlights drift up by one row per
       differently-wrapped line, accumulating down the document. Forcing
       `overflow-y: scroll` on BOTH always reserves the same gutter (zero with
       macOS overlay scrollbars, ~15px with classic ones), keeping them in sync. */
    overflow-x: hidden;
    overflow-y: scroll;
  }

  .editor {
    background: transparent;
    outline: none;
    resize: none;
    color: #1c1c1e;
    z-index: 1;
  }

  :global(html.dark) .editor {
    color: #e5e5e7;
  }

  .editor::placeholder {
    color: #aeaeb2;
  }

  /* With syntax highlighting the text is drawn by the syntax layer below, so
     the textarea only shows its caret and a see-through selection. The caret
     color must be set explicitly: it defaults to the (now transparent) text
     color. */
  .editor.highlighted {
    color: transparent;
    caret-color: #1c1c1e;
  }

  /* Repeats `color: transparent`: the dark `.editor` rule above is more
     specific than `.editor.highlighted` and would paint the plain text back
     over the colored layer. */
  :global(html.dark) .editor.highlighted {
    color: transparent;
    caret-color: #e5e5e7;
  }

  .editor.highlighted::selection {
    color: transparent;
    background: rgba(0, 122, 255, 0.22);
  }

  :global(html.dark) .editor.highlighted::selection {
    background: rgba(10, 132, 255, 0.35);
  }

  .editor-backdrop {
    color: transparent;
    pointer-events: none;
    user-select: none;
    z-index: 0;
  }

  /* Same base color as the plain textarea. */
  .editor-backdrop.editor-syntax {
    color: #1c1c1e;
  }

  :global(html.dark) .editor-backdrop.editor-syntax {
    color: #e5e5e7;
  }

  /* An empty line's block would collapse to zero height and pull every line
     below it up; a zero-width space keeps it one line tall, as the gutter
     does, without adding a character to the text. */
  .editor-syntax :global(.sl:empty)::before {
    content: "\200b";
  }

  /* Token colors for the spans markdown-highlight.ts emits, light then dark,
     drawn from the GitHub palette the code blocks in the preview already use.
     Color, weight, style and decoration only: anything that changes a glyph's
     width (size, letter spacing, padding) would make this layer wrap
     differently from the textarea and pull the text away from the caret. No
     backgrounds either, or they would hide the find matches painted below. */
  .editor-syntax :global(.md-mark) { color: #8c959f; }
  .editor-syntax :global(.md-heading) { color: var(--accent); font-weight: 700; }
  .editor-syntax :global(.md-strong) { font-weight: 700; }
  .editor-syntax :global(.md-em) { font-style: italic; }
  .editor-syntax :global(.md-strike) { color: #6e7781; text-decoration: line-through; }
  .editor-syntax :global(.md-code) { color: var(--rust); }
  .editor-syntax :global(.md-math) { color: #116329; }
  .editor-syntax :global(.md-link) {
    color: var(--accent);
    text-decoration: underline;
    text-decoration-color: rgba(9, 105, 218, 0.35);
    text-underline-offset: 2px;
  }
  .editor-syntax :global(.md-url) { color: #6e7781; }
  .editor-syntax :global(.md-list) { color: #bc4c00; }
  .editor-syntax :global(.md-quote) { color: #57606a; }
  .editor-syntax :global(.md-meta) { color: #57606a; }
  .editor-syntax :global(.md-key) { color: #953800; }

  :global(html.dark) .editor-syntax :global(.md-mark) { color: #6e7681; }
  :global(html.dark) .editor-syntax :global(.md-heading) { color: var(--accent); }
  :global(html.dark) .editor-syntax :global(.md-strike) { color: #8b949e; }
  :global(html.dark) .editor-syntax :global(.md-code) { color: #d2a8ff; }
  :global(html.dark) .editor-syntax :global(.md-math) { color: #7ee787; }
  :global(html.dark) .editor-syntax :global(.md-link) {
    color: #58a6ff;
    text-decoration-color: rgba(88, 166, 255, 0.4);
  }
  :global(html.dark) .editor-syntax :global(.md-url) { color: #8b949e; }
  :global(html.dark) .editor-syntax :global(.md-list) { color: #ffa657; }
  :global(html.dark) .editor-syntax :global(.md-quote) { color: #9198a1; }
  :global(html.dark) .editor-syntax :global(.md-meta) { color: #9198a1; }
  :global(html.dark) .editor-syntax :global(.md-key) { color: #ffa657; }

  /* With the gutter on, both text layers shift right by the gutter width so
     their text starts after the numbers and still wraps at a matching width. */
  .editor.with-gutter,
  .editor-backdrop.with-gutter {
    padding-left: calc(32px + var(--gutter-w));
  }

  /* Line-number gutter. Transparent full-width text mirror (so line blocks wrap
     to the same heights as the textarea); the number is a CSS counter drawn in
     the left strip. overflow:hidden + JS scrollTop sync keeps it aligned.
     ponytail: exact on macOS overlay scrollbars (0px); on classic scrollbars the
     textarea reserves a ~15px gutter this layer doesn't, so long wrapped lines
     can drift — same known trade-off the search backdrop documents above. */
  .editor-gutter {
    padding-left: calc(32px + var(--gutter-w));
    color: transparent;
    pointer-events: none;
    user-select: none;
    overflow: hidden;
    z-index: 0;
    counter-reset: gl;
  }

  .editor-gutter :global(.gl) {
    counter-increment: gl;
    position: relative;
  }

  .editor-gutter :global(.gl)::before {
    content: counter(gl);
    position: absolute;
    left: calc(-1 * var(--gutter-w));
    width: calc(var(--gutter-w) - 8px);
    text-align: right;
    color: #b0b0b5;
  }

  :global(html.dark) .editor-gutter :global(.gl)::before {
    color: #5a5a5e;
  }

  /* Current line: full-width subtle highlight + a brighter, higher-contrast
     number, the way a code editor marks the caret's line. */
  .editor-gutter :global(.gl.active) {
    background: rgba(0, 0, 0, 0.035);
  }

  :global(html.dark) .editor-gutter :global(.gl.active) {
    background: rgba(255, 255, 255, 0.045);
  }

  .editor-gutter :global(.gl.active)::before {
    color: #3f3f46;
    font-weight: 500;
  }

  :global(html.dark) .editor-gutter :global(.gl.active)::before {
    color: #c8c8cd;
  }

  /* Gutter column: a faint tint + hairline divider separating the numbers from
     the text. Static (doesn't scroll), painted behind the numbers. */
  .editor-stack.with-gutter::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: calc(32px + var(--gutter-w) - 4px);
    border-right: 1px solid rgba(0, 0, 0, 0.06);
    background: rgba(0, 0, 0, 0.015);
    z-index: 0;
    pointer-events: none;
  }

  :global(html.dark) .editor-stack.with-gutter::before {
    border-right-color: rgba(255, 255, 255, 0.07);
    background: rgba(255, 255, 255, 0.02);
  }

  /* In the backdrop only the <mark> backgrounds should be visible; the real,
     opaque textarea text sits on top, so keep the mark text transparent. */
  .editor-backdrop :global(mark.mdv-search-highlight) {
    color: transparent;
    background-color: #fde68a;
    border-radius: 2px;
  }

  :global(html.dark) .editor-backdrop :global(mark.mdv-search-highlight) {
    background-color: #854d0e;
  }

  .editor-backdrop :global(mark.mdv-search-active) {
    color: transparent !important;
    background-color: #f97316 !important;
  }

  :global(html.dark) .editor-backdrop :global(mark.mdv-search-active) {
    background-color: #ea580c !important;
  }
</style>
