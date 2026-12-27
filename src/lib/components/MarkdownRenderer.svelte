<script lang="ts" module>
  /** The body-level tooltips of the renderers on screen; there can be two. */
  const tooltips = new Set<HTMLElement>();
</script>

<script lang="ts">
  import { onMount, tick } from "svelte";
  import { settings, fontFamilyMap, getContentMaxWidth } from "$lib/stores/settings";
  import { renderedHeadings, activeHeadingId, extractToc, isObserverPaused } from "$lib/stores/toc";
  import { t, translate } from "$lib/i18n";
  import mermaid from "mermaid";
  import DOMPurify from "dompurify";
  import { colorAt, rgbToHex } from "$lib/utils/colors";
  import { resolveLocalPath } from "$lib/renderer/pipeline";
  import { getBaseDir } from "$lib/tauri/files";
  import type { Embed } from "$lib/utils/embed";
  import { MERMAID_SANITIZE_CONFIG } from "$lib/renderer/mermaid-sanitize";

  let {
    html = "",
    onImageClick = (_src: string, _all: string[], _idx: number) => {},
    onLocalLink,
    onTaskToggle,
    onDiagram,
    onTag,
    onLinkPreview,
    onEmbed,
    documentPath = "",
    companion = false,
  }: {
    /**
     * The note an embed (`![[Note]]`) stands for, read from the document at
     * `from`. Null when there is none: the embed then stays a link.
     */
    onEmbed?: (name: string, heading: string, from: string) => Promise<Embed | null>;
    /** The document shown; embeds are looked for from here. */
    documentPath?: string;
    /** A second document beside the main one: it leaves the outline alone. */
    companion?: boolean;
    html: string;
    onImageClick?: (src: string, allImages: string[], index: number) => void;
    /**
     * Called when a link to a local file (relative or absolute path, no URL
     * scheme) is clicked. The parent resolves it against the current document
     * and opens it in-app or via the OS (issue #30). When omitted, such links
     * fall back to the external opener.
     */
    /** `wikilink` is the name of a `[[name]]` link, as written. */
    onLocalLink?: (href: string, wikilink?: string) => void;
    /**
     * A task's checkbox was clicked; `line` is the source line the task
     * starts on. The parent changes the Markdown and the box follows from
     * the new render. Without it the boxes only show their state.
     */
    onTaskToggle?: (line: number) => void;
    /** A drawn diagram was asked to be shown large. */
    onDiagram?: (svg: SVGSVGElement) => void;
    /** A `#tag` was clicked. */
    onTag?: (tag: string) => void;
    /**
     * The start of the document a local link leads to, as HTML, for a card
     * shown while the pointer rests on the link. Null when there is nothing
     * to show (not a document, not found).
     */
    onLinkPreview?: (href: string, wikilink?: string) => Promise<{ title: string; html: string } | null>;
  } = $props();

  /**
   * A click on a task. The box never changes by itself: what it shows is
   * what the source says. Only a click on the box counts, not one on the
   * task's text, where people select and follow links.
   */
  function taskClick(e: MouseEvent) {
    const target = e.target as HTMLElement | null;
    const tag = target?.closest?.<HTMLElement>(".md-tag");
    if (tag && onTag && articleEl?.contains(tag)) {
      e.preventDefault();
      onTag(tag.dataset.tag ?? "");
      return;
    }
    const tool = target?.closest?.<HTMLElement>(".diagram-tools button");
    const diagram = target?.closest?.<HTMLElement>(".mermaid-diagram");
    if (diagram && onDiagram && articleEl?.contains(diagram) && (tool || !window.getSelection()?.toString())) {
      const svg = diagram.querySelector("svg");
      if (svg) onDiagram(svg);
      return;
    }
    const item = target?.closest?.(".task-list-item");
    if (!item || !articleEl?.contains(item)) return;
    if (!(target instanceof HTMLInputElement) || target.type !== "checkbox") {
      // The plugin wraps the task in a <label>: without this, a click on the
      // text would be passed on to the box.
      if (target?.closest("label") && !target.closest("a")) e.preventDefault();
      return;
    }
    e.preventDefault();
    const line = Number(target.dataset.taskLine);
    if (onTaskToggle && Number.isInteger(line)) onTaskToggle(line);
  }

  /** True for hrefs that are real URLs (browser/mail/etc.), not filesystem paths. */
  function isUrlHref(href: string): boolean {
    // Any explicit scheme except file: — http, https, mailto, tel, data, blob…
    // `file:` is a local file (handled by onLocalLink), so it's excluded here.
    return /^(?!file:)[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//");
  }

  // Source lines are for finding a place in the main document only.
  const shownHtml = $derived(companion ? html.replace(/ data-source-line="\d+"/g, "") : html);
  let articleEl: HTMLElement | undefined = $state();
  let observer: IntersectionObserver | undefined;
  let lastMermaidTheme = "";
  let tooltipEl: HTMLDivElement | undefined;

  /** Counts hovers, so a preview that arrives late for a link already left is dropped. */
  let previewHover = 0;

  function hideTooltip() {
    previewHover++;
    if (tooltipEl) tooltipEl.style.display = "none";
  }

  /** The colour code under the pointer, shown as a swatch beside it. */
  let color = $state<{ value: string; other: string; left: number; top: number } | null>(null);
  let colorFrame = 0;

  function hideColor() {
    cancelAnimationFrame(colorFrame);
    color = null;
  }

  function trackColor(e: MouseEvent) {
    const { clientX, clientY } = e;
    cancelAnimationFrame(colorFrame);
    colorFrame = requestAnimationFrame(() => (color = colorUnder(clientX, clientY)));
  }

  function colorUnder(x: number, y: number): typeof color {
    const target = document.elementFromPoint(x, y);
    // A link has its own card.
    if (!target || !articleEl?.contains(target) || target.closest("a[href], svg, .katex, button")) return null;
    const caret = document.caretRangeFromPoint?.(x, y);
    if (caret?.startContainer.nodeType !== Node.TEXT_NODE) return null;
    // Highlighting splits `rgb(…)` over several elements: read the line around
    // the pointer from the whole block.
    const code = target.closest("pre, code");
    const block = target.closest("pre") ?? code ?? target;
    if (!block.contains(caret.startContainer)) return null;
    const nodes: { node: Text; start: number }[] = [];
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let text = "";
    let offset = -1;
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (node === caret.startContainer) offset = text.length + caret.startOffset;
      nodes.push({ node, start: text.length });
      text += node.data;
    }
    if (offset < 0) return null;
    const from = text.lastIndexOf("\n", offset - 1) + 1;
    const lineEnd = text.indexOf("\n", offset);
    const found = colorAt(text.slice(from, lineEnd < 0 ? undefined : lineEnd), offset - from, !!code);
    if (!found || !CSS.supports("color", found.text)) return null;

    // The caret is the nearest one, however far: the pointer has to be on the code itself.
    const range = document.createRange();
    const at = (position: number, end: boolean) => {
      const place = nodes.findLast((n) => (end ? n.start < position : n.start <= position))!;
      return [place.node, position - place.start] as const;
    };
    range.setStart(...at(from + found.start, false));
    range.setEnd(...at(from + found.end, true));
    const rect = [...range.getClientRects()].find((r) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 3 && y <= r.bottom + 3);
    if (!rect) return null;

    const probe = document.createElement("span");
    probe.style.color = found.text;
    articleEl.appendChild(probe);
    const rgb = getComputedStyle(probe).color;
    probe.remove();
    const other = found.text[0] === "#" ? rgb : (rgbToHex(rgb) ?? "");
    const [width, height] = [220, 72];
    const below = rect.bottom + 6 + height <= window.innerHeight - 8;
    return {
      value: found.text, other,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      top: below ? rect.bottom + 6 : rect.top - height - 6,
    };
  }

  /** How deep embeds go into one another. */
  const MAX_EMBED_DEPTH = 3;
  /** What each embed showed last, put back at once when the document is rendered again. */
  let embeds = new Map<string, Embed>();
  let embedsOf = "";
  let embedRun = 0;

  /** Put the notes that `![[Note]]` stands for in place of their links, in `scope`. */
  async function renderEmbeds(scope: HTMLElement, from: string, chain: string[], run: number): Promise<void> {
    if (!onEmbed || !from) return;
    const find = onEmbed;
    await Promise.all([...scope.querySelectorAll<HTMLElement>("a.wiki-embed")].map(async (link) => {
      const name = link.dataset.wikilink ?? "";
      const heading = link.dataset.heading ?? "";
      const key = `${from}\n${name}\n${heading}`;
      const fits = (note: Embed) => !chain.includes(note.path.toLowerCase());
      let box: HTMLElement | null = null;
      const known = embeds.get(key);
      if (known && fits(known)) box = place(link, known, run, chain);
      const note = await find(name, heading, from).catch(() => null);
      if (run !== embedRun) return;
      if (note) embeds.set(key, note);
      else embeds.delete(key);
      if (!note || !fits(note)) { box?.replaceWith(link); return; }
      if (box && known && known.html === note.html && known.path === note.path) return;
      place(box ?? link, note, run, chain);
    }));
  }

  function place(at: HTMLElement, note: Embed, run: number, chain: string[]): HTMLElement {
    const box = document.createElement("div");
    box.className = "embed";
    box.dataset.embedPath = note.path;
    const title = document.createElement("a");
    title.className = "embed-title";
    title.href = encodeURI(note.path);
    title.textContent = note.title;
    const body = document.createElement("div");
    body.className = "embed-body";
    // Rendered by the same pipeline as the document, so sanitised.
    body.innerHTML = note.html;
    // Line numbers and ids are the other document's: here they would point
    // scrolling, the outline and a click on a task at the wrong place.
    body.querySelectorAll("[id], [data-source-line], [data-task-line]").forEach((el) => {
      el.removeAttribute("id");
      el.removeAttribute("data-source-line");
      el.removeAttribute("data-task-line");
    });
    body.querySelectorAll("input").forEach((box) => (box.disabled = true));
    body.querySelectorAll('a[href^="#"]').forEach((link) => link.removeAttribute("href"));
    box.append(title, body);
    // An embed on a line of its own takes the place of its paragraph.
    const paragraph = at.parentElement;
    if (paragraph?.tagName === "P" && paragraph.childNodes.length === 1) {
      const line = paragraph.getAttribute("data-source-line");
      if (line) box.setAttribute("data-source-line", line);
      paragraph.replaceWith(box);
    } else {
      const line = at.getAttribute("data-source-line");
      if (line) box.setAttribute("data-source-line", line);
      at.replaceWith(box);
    }
    dress();
    if (chain.length < MAX_EMBED_DEPTH) void renderEmbeds(body, note.path, [...chain, note.path.toLowerCase()], run);
    return box;
  }

  /** Give what is in the article its buttons, tooltips and click handlers; twice does nothing. */
  function dress() {
    addCodeCopyButtons();
    addImageClickHandlers();
    addLinkTooltips();
    addLinkHandlers();
    void renderMermaidBlocks();
  }

  /** A link's address; inside an embedded note, a relative one starts from that note's folder. */
  function hrefOf(link: Element): string {
    const href = link.getAttribute("href") ?? "";
    const note = link.closest<HTMLElement>("[data-embed-path]")?.dataset.embedPath;
    if (!note || !href || href.startsWith("#") || link.classList.contains("embed-title") || isUrlHref(href)) return href;
    return encodeURI(resolveLocalPath(href.replace(/[?#].*$/, ""), getBaseDir(note)));
  }

  function initMermaid() {
    const isDark = document.documentElement.classList.contains("dark");
    const theme = isDark ? "dark" : "default";
    if (theme === lastMermaidTheme) return;
    lastMermaidTheme = theme;
    mermaid.initialize({
      startOnLoad: false,
      theme,
      // #security: strict keeps Mermaid from emitting HTML labels or click-node
      // JS/URL bindings from untrusted diagram source; the SVG is then sanitized
      // again below as defense in depth. (Felipe Boralli disclosure, 2026-08-14.)
      securityLevel: "strict",
      // #security: render labels as SVG <text>, never as HTML inside
      // <foreignObject>. DOMPurify >= 3.4 strips HTML from foreignObject (it is
      // a known XSS vector -- the same class the Mermaid disclosure was about),
      // which would otherwise leave every diagram with empty shapes. Keeping
      // labels in pure SVG means there is no HTML inside the SVG to sanitize.
      // The Quick Look path already carries these (#117); the drift guard in
      // tests/unit/quicklook-bundle.test.ts keeps the two from separating.
      htmlLabels: false,
      flowchart: { htmlLabels: false },
      class: { htmlLabels: false },
      themeVariables: isDark ? {
        primaryColor: "#E1EEE6",
        primaryTextColor: "#e5e5e7",
        primaryBorderColor: "#216A57",
        lineColor: "#8e8e93",
        secondaryColor: "#1c1c1e",
        tertiaryColor: "#2c2c2e",
        noteBkgColor: "#2c2c2e",
        noteTextColor: "#e5e5e7",
        actorTextColor: "#e5e5e7",
        actorLineColor: "#636366",
        signalColor: "#aeaeb2",
        signalTextColor: "#e5e5e7",
      } : {},
    });
  }

  async function renderMermaidBlocks() {
    if (!articleEl) return;
    const blocks = articleEl.querySelectorAll("code.language-mermaid");
    if (blocks.length === 0) return;

    initMermaid();

    for (const block of blocks) {
      const pre = block.parentElement;
      if (!pre || pre.tagName !== "PRE") continue;
      if (pre.dataset.mermaidRendered) continue;
      // An embedded note arriving meanwhile starts this again: not for this one.
      pre.dataset.mermaidRendered = "started";

      const source = block.textContent ?? "";
      const id = `mermaid-${Math.random().toString(36).slice(2, 10)}`;

      try {
        const { svg } = await mermaid.render(id, source);
        const container = document.createElement("div");
        container.className = "mermaid-diagram my-4 flex justify-center";
        // What it was drawn for: print turns a dark one light (see the print styles).
        container.dataset.drawn = lastMermaidTheme;
        // #security: never trust Mermaid's SVG straight into the DOM. Even in
        // strict mode this is the last gate before an <svg> from an untrusted
        // document is live. The allowlist lives in renderer/mermaid-sanitize.ts
        // because the Quick Look extension renders diagrams too and the two
        // paths must not drift apart; see the notes there before changing it.
        container.innerHTML = DOMPurify.sanitize(svg, MERMAID_SANITIZE_CONFIG);
        if (onDiagram) {
          // A large diagram is unreadable at the page's width: a button (and
          // a click on the diagram) opens it where it can be zoomed and saved.
          container.classList.add("zoomable");
          const tools = document.createElement("div");
          tools.className = "diagram-tools";
          const open = document.createElement("button");
          open.type = "button";
          open.textContent = translate("diagram.open");
          tools.appendChild(open);
          container.appendChild(tools);
        }
        pre.replaceWith(container);
      } catch {
        // Leave the code block as-is if Mermaid fails
        pre.dataset.mermaidRendered = "failed";
      }
    }
  }

  function setupTocObserver() {
    if (!articleEl) return;
    if (observer) observer.disconnect();

    const headings = articleEl.querySelectorAll("h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]");
    if (headings.length === 0) return;

    observer = new IntersectionObserver(
      (entries) => {
        if (isObserverPaused()) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            activeHeadingId.set(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: "-80px 0px -70% 0px", threshold: 0 }
    );

    headings.forEach((h) => observer!.observe(h));
  }

  onMount(() => {
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(colorFrame);
      // Remove the body-level tooltip so it can't outlive the component.
      if (tooltipEl) tooltips.delete(tooltipEl);
      tooltipEl?.remove();
      embedRun++;
      tooltipEl = undefined;
    };
  });

  $effect(() => {
    // Re-run when html changes
    html;

    // A re-render (e.g. opening a linked file in a new tab) replaces the
    // article, so a hover's mouseleave may never fire — clear any stuck tooltip.
    hideTooltip();
    hideColor();

    tick().then(() => {
      if (!articleEl) return;

      if (!companion) {
        // Extract TOC entries
        renderedHeadings.set(extractToc(articleEl));
        // Set up intersection observer for active heading
        setupTocObserver();
      }
      dress();
      if (embedsOf !== documentPath) {
        embeds = new Map();
        embedsOf = documentPath;
      }
      void renderEmbeds(articleEl, documentPath, [documentPath.toLowerCase()], ++embedRun);
    });
  });

  // The copy buttons are plain DOM, so relabel them when the language changes.
  $effect(() => {
    const label = $t("markdown.copy");
    articleEl?.querySelectorAll(".code-copy-btn").forEach((btn) => (btn.textContent = label));
  });

  function addImageClickHandlers() {
    if (!articleEl) return;
    const imgs = articleEl.querySelectorAll("img");
    const allSrcs = Array.from(imgs).map((img) => img.src).filter(Boolean);

    imgs.forEach((img, idx) => {
      if (img.dataset.lightboxBound) return;
      img.dataset.lightboxBound = "true";
      img.style.cursor = "zoom-in";
      img.addEventListener("click", () => {
        onImageClick(img.src, allSrcs, idx);
      });
    });
  }

  /**
   * A link's address as shown in its tooltip. A local path is shown decoded
   * (`Toplantı.md`, not `Toplant%C4%B1.md`); a web address is left as written,
   * so the tooltip never shows a URL as something other than what it is.
   */
  function readableHref(href: string): string {
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//")) return href;
    try {
      return decodeURI(href);
    } catch {
      return href;
    }
  }

  function addLinkTooltips() {
    if (!articleEl) return;

    // Create tooltip element once
    // Sweep any orphaned tooltips left by dev HMR reloads so they can't pile up.
    document.querySelectorAll(".link-tooltip").forEach((el) => {
      if (!tooltips.has(el as HTMLElement)) el.remove();
    });
    if (!tooltipEl || !tooltipEl.isConnected) {
      tooltipEl = document.createElement("div");
      tooltipEl.className = "link-tooltip";
      tooltips.add(tooltipEl);
      document.body.appendChild(tooltipEl);
    }

    const links = articleEl.querySelectorAll("a[href]");
    links.forEach((link) => {
      if ((link as HTMLElement).dataset.tooltipBound) return;
      (link as HTMLElement).dataset.tooltipBound = "true";

      link.addEventListener("mouseenter", (e) => {
        const href = hrefOf(link);
        if (!href || href.startsWith("#")) return;
        tooltipEl!.classList.remove("link-preview");
        tooltipEl!.textContent = readableHref(href);
        tooltipEl!.style.display = "block";
        const rect = (e.target as HTMLElement).getBoundingClientRect();
        tooltipEl!.style.left = `${rect.left}px`;
        tooltipEl!.style.top = `${rect.bottom + 4}px`;
        // A link to another document: after a moment, show how it begins.
        const wikilink = (link as HTMLElement).dataset.wikilink;
        if (!onLinkPreview || (wikilink === undefined && isUrlHref(link.getAttribute("href") ?? "") && !link.classList.contains("embed-title"))) return;
        const hover = ++previewHover;
        setTimeout(async () => {
          if (hover !== previewHover) return;
          const preview = await onLinkPreview(href, wikilink).catch(() => null);
          if (hover !== previewHover || !preview || !tooltipEl || !link.isConnected) return;
          const title = document.createElement("div");
          title.className = "link-preview-title";
          title.textContent = preview.title;
          const body = document.createElement("div");
          body.className = "link-preview-body md-content prose prose-slate dark:prose-invert";
          // Rendered by the same pipeline as the document, so sanitised.
          body.innerHTML = preview.html;
          tooltipEl.replaceChildren(title, body);
          tooltipEl.classList.add("link-preview");
          // Keep the card inside the window: above the link when there is no room below.
          const box = tooltipEl.getBoundingClientRect();
          const left = Math.max(8, Math.min(rect.left, window.innerWidth - box.width - 8));
          const below = rect.bottom + 6 + box.height <= window.innerHeight - 8;
          tooltipEl.style.left = `${left}px`;
          tooltipEl.style.top = `${below ? rect.bottom + 6 : Math.max(8, rect.top - box.height - 6)}px`;
        }, 450);
      });

      link.addEventListener("mouseleave", hideTooltip);
    });
  }

  function addLinkHandlers() {
    if (!articleEl) return;
    const links = articleEl.querySelectorAll("a[href]");
    links.forEach((link) => {
      if ((link as HTMLElement).dataset.linkBound) return;
      const href = link.getAttribute("href") ?? "";
      // Skip anchor links (in-page navigation handled by the browser default).
      if (!href || href.startsWith("#")) return;
      (link as HTMLElement).dataset.linkBound = "true";
      link.addEventListener("click", async (e) => {
        e.preventDefault();
        hideTooltip();
        // Local file path (no URL scheme, or a file: URL) → let the parent
        // resolve it against the current document and open it (#30).
        const wikilink = (link as HTMLElement).dataset.wikilink;
        if (onLocalLink && (wikilink !== undefined || link.classList.contains("embed-title") || !isUrlHref(href))) {
          onLocalLink(hrefOf(link), wikilink);
          return;
        }
        // Real URL → external opener (browser, mail client, …).
        try {
          const { openUrl } = await import("@tauri-apps/plugin-opener");
          await openUrl(href);
        } catch {
          window.open(href, "_blank");
        }
      });
    });
  }

  function addCodeCopyButtons() {
    if (!articleEl) return;
    const pres = articleEl.querySelectorAll("pre");

    for (const pre of pres) {
      if (pre.querySelector(".code-copy-btn")) continue;
      if (pre.dataset.mermaidRendered) continue;

      // Make pre relative for absolute positioning of the button
      pre.style.position = "relative";

      const btn = document.createElement("button");
      btn.className = "code-copy-btn";
      btn.textContent = translate("markdown.copy");
      btn.addEventListener("click", () => {
        const code = pre.querySelector("code");
        const text = code?.textContent ?? pre.textContent ?? "";
        navigator.clipboard.writeText(text).then(() => {
          btn.textContent = translate("markdown.copied");
          setTimeout(() => (btn.textContent = translate("markdown.copy")), 1500);
        });
      });

      pre.appendChild(btn);
    }
  }
</script>

<svelte:window onscrollcapture={hideColor} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<article
  bind:this={articleEl}
  onclick={taskClick}
  onmousemove={trackColor}
  onmouseleave={hideColor}
  class:tasks-live={!!onTaskToggle}
  class:tags-live={!!onTag}
  class="md-content prose prose-slate dark:prose-invert max-w-none mx-auto px-8 py-8 transition-all"
  class:wrap-code={$settings.wrapCodeBlocks}
  style="
    max-width: {getContentMaxWidth($settings)};
    font-size: {$settings.fontSize}px;
    line-height: {$settings.lineHeight};
    font-family: {fontFamilyMap[$settings.fontFamily]};
  "
>
  {@html shownHtml}
</article>

{#if color}
  <div class="color-card" style:left="{color.left}px" style:top="{color.top}px" aria-hidden="true">
    <span class="swatch"><span style:background-color={color.value}></span></span>
    <span class="codes"><b>{color.value}</b>{color.other}</span>
  </div>
{/if}

<style>
  .md-content {
    color: #1c1c1e;
  }

  :global(html.dark) .md-content {
    color: #d1d1d6;
    background: transparent;
  }

  /* Override any Tailwind prose white backgrounds in dark mode */
  :global(html.dark) article.prose {
    --tw-prose-body: #d1d1d6;
    --tw-prose-headings: #f2f2f7;
    --tw-prose-bold: #e5e5e7;
    --tw-prose-counters: #8e8e93;
    --tw-prose-bullets: #636366;
    --tw-prose-quotes: #8e8e93;
    --tw-prose-code: var(--accent);
    --tw-prose-pre-bg: #1c1c1e;
    --tw-prose-th-borders: #3a3a3c;
    --tw-prose-td-borders: #2c2c2e;
  }

  /* Typography refinement */
  article :global(h1) {
    font-size: 1.75em;
    font-weight: 700;
    letter-spacing: -0.02em;
    margin-top: 1.5em;
    color: #1c1c1e;
  }

  :global(html.dark) article :global(h1) {
    color: #f2f2f7;
  }

  article :global(h2) {
    font-size: 1.4em;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: #1c1c1e;
  }

  :global(html.dark) article :global(h2) {
    color: #e5e5e7;
  }

  article :global(h3) {
    font-size: 1.15em;
    font-weight: 600;
    color: #1c1c1e;
  }

  :global(html.dark) article :global(h3) {
    color: #e5e5e7;
  }

  /* Code */
  article :global(pre) {
    border-radius: 10px;
    padding: 1em 1.2em;
    overflow-x: auto;
    font-size: 0.8em;
    border: 1px solid #e5e5ea;
    background: #f6f8fa !important;
    color: #24292f !important;
  }

  :global(html.dark) article :global(pre) {
    border-color: #2c2c2e;
  }

  /* overflow-wrap breaks a URL or hash longer than the block, which would
     otherwise still force a scrollbar. */
  article.wrap-code :global(pre) {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  article :global(code) {
    font-family: "SF Mono", "JetBrains Mono", "Fira Code", Menlo, monospace;
  }

  article :global(:not(pre) > code) {
    background: #f2f2f7;
    padding: 0.15em 0.4em;
    border-radius: 5px;
    font-size: 0.85em;
    color: var(--accent);
  }

  :global(html.dark) article :global(:not(pre) > code) {
    background: #2c2c2e;
    color: var(--accent);
  }

  /* Strip the literal backticks @tailwindcss/typography adds around inline
     code via ::before/::after — every other markdown renderer omits them. */
  article :global(:not(pre) > code)::before,
  article :global(:not(pre) > code)::after {
    content: none;
  }

  /* Tables */
  article :global(table) {
    border-collapse: collapse;
    width: 100%;
    overflow-x: auto;
    display: block;
    font-size: 0.9em;
  }

  article :global(th),
  article :global(td) {
    border: 1px solid #e5e5ea;
    padding: 0.5em 0.75em;
    text-align: start;
  }

  :global(html.dark) article :global(th),
  :global(html.dark) article :global(td) {
    border-color: #3a3a3c;
  }

  article :global(th) {
    background: #f2f2f7;
    font-weight: 600;
    font-size: 0.9em;
    color: #636366;
  }

  :global(html.dark) article :global(th) {
    background: #1c1c1e;
    color: #aeaeb2;
  }

  /* Blockquotes */
  article :global(blockquote) {
    border-left: 3px solid var(--accent);
    padding-left: 1em;
    margin-left: 0;
    color: #636366;
  }

  :global(html.dark) article :global(blockquote) {
    border-left-color: rgba(69, 148, 117, 0.6);
    color: #8e8e93;
  }

  /* Images */
  article :global(img) {
    max-width: 100%;
    height: auto;
    border-radius: 8px;
  }

  /* Horizontal rules — subtle divider, not a slab */
  article :global(hr) {
    border: none;
    border-top: 1px solid #ededf0;
    margin: 2.5em 0;
  }

  :global(html.dark) article :global(hr) {
    border-top-color: #242426;
  }

  /* Task lists */
  article :global(.task-list-item) {
    list-style: none;
    margin-left: -1.5em;
  }

  /* The plugin renders these as disabled inputs, and Chromium paints a disabled
     checkbox flat grey whatever `accent-color` says, so the box is drawn here. */
  article :global(.task-list-item input[type="checkbox"]) {
    appearance: none;
    -webkit-appearance: none;
    width: 1em;
    height: 1em;
    margin-right: 0.5em;
    vertical-align: -0.125em;
    border: 1.5px solid #c1c1c4;
    border-radius: 4px;
    background-color: transparent;
    background-position: center;
    background-repeat: no-repeat;
    background-size: 0.75em;
    opacity: 1;
    /* Printing leaves backgrounds out, which would print a checked box empty. */
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    transition: background-color 120ms ease, border-color 120ms ease;
  }

  article :global(.task-list-item input[type="checkbox"]:checked) {
    border-color: var(--accent);
    background-color: var(--accent);
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.5l3 3 6-7' fill='none' stroke='%23fff' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  }

  :global(html.dark) article :global(.task-list-item input[type="checkbox"]) {
    border-color: #636366;
  }

  /* The dark theme's accent is a light green: a white tick does not show on
     it, so the tick is dark there. */
  :global(html.dark) article :global(.task-list-item input[type="checkbox"]:checked) {
    border-color: var(--accent);
    background-color: var(--accent);
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.5l3 3 6-7' fill='none' stroke='%230f1f1b' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  }

  article.tasks-live :global(.task-list-item input[type="checkbox"]) {
    cursor: pointer;
  }

  article.tasks-live :global(.task-list-item input[type="checkbox"]:hover) {
    border-color: var(--accent);
  }

  article.tasks-live :global(.task-list-item input[type="checkbox"]:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  /* A task under way, `- [>]`: the box half filled. */
  article :global(.task-list-item input.task-in-progress) {
    border-color: var(--accent);
    background-image: linear-gradient(90deg, var(--accent) 50%, transparent 50%);
    background-size: 100% 100%;
  }

  /* Collapsible sections (<details>) */
  article :global(details) {
    margin: 1em 0;
    padding: 0.55em 1em;
    border: 1px solid var(--line);
    border-radius: 9px;
  }

  article :global(details > summary) {
    cursor: pointer;
    font-weight: 600;
  }

  article :global(details > summary::marker) {
    color: var(--accent);
  }

  article :global(details[open] > summary) {
    margin-bottom: 0.6em;
  }

  article :global(details > :last-child) {
    margin-bottom: 0.2em;
  }

  /* Footnotes */
  article :global(.footnote-ref a) {
    text-decoration: none;
    font-weight: 600;
  }

  article :global(.footnotes) {
    font-size: 0.875em;
    color: #636366;
  }

  :global(html.dark) article :global(.footnotes) {
    color: #8e8e93;
  }

  article :global(hr.footnotes-sep) {
    margin: 2.5em 0 1em;
  }

  article :global(.footnote-backref) {
    text-decoration: none;
  }

  article :global(.footnote-item:target) {
    background: rgba(69, 148, 117, 0.08);
    border-radius: 4px;
  }

  /* Links */
  article :global(a) {
    color: var(--accent);
    text-decoration: none;
  }

  article :global(a:hover) {
    text-decoration: underline;
  }

  :global(html.dark) article :global(a) {
    color: var(--accent);
  }

  /* Code copy button */
  article :global(.code-copy-btn) {
    position: absolute;
    top: 8px;
    right: 8px;
    padding: 3px 10px;
    font-size: 11px;
    font-weight: 500;
    font-family: -apple-system, sans-serif;
    color: #8e8e93;
    background: rgba(255,255,255,0.8);
    border: 1px solid #e5e5ea;
    border-radius: 5px;
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.15s, background 0.15s;
    z-index: 2;
    backdrop-filter: blur(4px);
  }

  :global(html.dark) article :global(.code-copy-btn) {
    background: rgba(44,44,46,0.8);
    border-color: #3a3a3c;
    color: #aeaeb2;
  }

  article :global(pre:hover .code-copy-btn) {
    opacity: 1;
  }

  article :global(.code-copy-btn:hover) {
    background: rgba(255,255,255,0.95);
    color: #1c1c1e;
  }

  :global(html.dark) article :global(.code-copy-btn:hover) {
    background: rgba(58,58,60,0.95);
    color: #e5e5e7;
  }

  /* Link tooltip */
  :global(.link-tooltip) {
    display: none;
    position: fixed;
    z-index: 50;
    max-width: 400px;
    padding: 4px 8px;
    font-size: 11px;
    font-family: "SF Mono", monospace;
    color: #636366;
    background: white;
    border: 1px solid #e5e5ea;
    border-radius: 6px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
  }

  :global(html.dark .link-tooltip) {
    background: #2c2c2e;
    border-color: #3a3a3c;
    color: #aeaeb2;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
  }

  /* The same element as a card: how the linked document begins. */
  :global(.link-tooltip.link-preview) {
    width: 380px;
    max-width: calc(100vw - 16px);
    max-height: 260px;
    padding: 0;
    white-space: normal;
    font-family: inherit;
    color: var(--ink);
    background: var(--paper);
    border-color: var(--line);
    border-radius: 12px;
    box-shadow: 0 16px 48px #08282026, 0 3px 9px #08282010;
  }

  :global(html.dark .link-tooltip.link-preview) {
    box-shadow: 0 18px 48px #0007;
  }

  :global(.link-preview-title) {
    padding: 9px 14px 8px;
    border-bottom: 1px solid var(--line);
    font: 600 12.5px "Segoe UI", sans-serif;
    color: var(--accent);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  :global(.link-preview-body) {
    max-height: 215px;
    overflow: hidden;
    padding: 10px 14px 0;
    font-size: 12.5px;
    line-height: 1.5;
    -webkit-mask-image: linear-gradient(#000 78%, transparent);
    mask-image: linear-gradient(#000 78%, transparent);
  }

  :global(.link-preview-body > :first-child) { margin-top: 0 !important; }
  :global(.link-preview-body h1) { font-size: 17px; margin: 0 0 6px; }
  :global(.link-preview-body h2) { font-size: 15px; margin: 8px 0 4px; }
  :global(.link-preview-body h3), :global(.link-preview-body h4) { font-size: 13.5px; margin: 8px 0 4px; }
  :global(.link-preview-body p), :global(.link-preview-body ul), :global(.link-preview-body ol) { margin: 0 0 7px; }
  :global(.link-preview-body pre) { margin: 0 0 7px; font-size: 11.5px; }
  :global(.link-preview-body img) { max-height: 90px; margin: 0 0 7px; }

  .color-card {
    position: fixed;
    z-index: 60;
    display: flex;
    align-items: center;
    gap: 12px;
    max-width: 320px;
    height: 72px;
    padding: 9px 16px 9px 9px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: 0 12px 32px #08282026;
    pointer-events: none;
  }
  /* The checks show through a colour that is not opaque. */
  .swatch {
    flex: none;
    width: 76px;
    height: 100%;
    overflow: hidden;
    border-radius: 7px;
    background: repeating-conic-gradient(#c4c4c4 0 25%, #fff 0 50%) 0 0 / 12px 12px;
    box-shadow: 0 0 0 1px var(--line);
  }
  .swatch span { display: block; height: 100%; }
  .codes {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    font: 11.5px/1.5 "Cascadia Mono", Consolas, "SF Mono", Menlo, monospace;
    color: var(--muted);
  }
  .codes b { font-size: 12.5px; font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
  @media print { .color-card { display: none; } }

  /* A note embedded with `![[Note]]`. */
  article :global(.embed) {
    margin: 1.2em 0;
    padding: 0.7em 0 0.2em 1.2em;
    border-left: 3px solid color-mix(in srgb, var(--accent) 45%, transparent);
  }
  article :global(.embed-title) {
    display: inline-block;
    font: 600 12.5px "Segoe UI", sans-serif;
    color: var(--muted);
    text-decoration: none;
  }
  article :global(.embed-title:hover) { color: var(--accent); }
  article :global(.embed-body > :first-child) { margin-top: 0.4em; }
  article :global(.embed-body > :last-child) { margin-bottom: 0.4em; }

  /* `#tag` in the text. */
  article :global(.md-tag) {
    padding: 1px 7px;
    border-radius: 20px;
    background: var(--wash);
    color: var(--accent);
    font-size: 0.86em;
    font-weight: 500;
    white-space: nowrap;
  }

  article.tags-live :global(.md-tag) { cursor: pointer; }
  article.tags-live :global(.md-tag:hover) { text-decoration: underline; }

  article :global(.mermaid-diagram.zoomable) { position: relative; cursor: zoom-in; }

  article :global(.diagram-tools) {
    position: absolute;
    top: 0;
    right: 0;
    opacity: 0;
    transition: opacity 0.12s;
  }

  article :global(.mermaid-diagram:hover .diagram-tools),
  article :global(.diagram-tools:focus-within) { opacity: 1; }

  article :global(.diagram-tools button) {
    padding: 4px 10px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--paper);
    color: var(--ink);
    font: 600 12px "Segoe UI", sans-serif;
    cursor: pointer;
  }

  article :global(.diagram-tools button:hover) { border-color: var(--accent); color: var(--accent); }

  @media print {
    article :global(.diagram-tools) { display: none; }
    /* A diagram drawn for the dark theme is light lines on dark boxes: on
       paper it is turned into its light counterpart, hues kept. By what it
       was drawn for, not by html.dark: with the theme following the system,
       printing itself switches the page to light. */
    article :global(.mermaid-diagram[data-drawn="dark"] svg) { filter: invert(1) hue-rotate(180deg); }
  }

  /* Code block dark mode override for highlight.js.
   *
   * This mirrors highlight.js's own `github-dark` theme, selector group for
   * selector group, against the `github` (light) theme imported in app.css.
   * It deliberately covers EVERY class the light theme colours — not a
   * hand-picked subset.
   *
   * The subset approach was the bug in #67: any class the light theme styled
   * but the dark override missed kept its light colour against #0d1117.
   * `.hljs-subst`, `.hljs-emphasis` and `.hljs-strong` are #24292e — near-black
   * on a near-black background, i.e. invisible — and `.hljs-bullet` (#735c0f),
   * `.hljs-literal`/`.hljs-operator` (#005cc5) and friends were barely legible.
   * Fixing only the tokens in the bug report would have left the rest invisible.
   *
   * Source: node_modules/highlight.js/styles/github-dark.min.css
   * `tests/unit/hljs-dark-coverage.test.ts` fails if the two ever drift apart,
   * so a highlight.js upgrade that adds a class can't silently reintroduce this.
   */
  :global(html.dark) article :global(pre) {
    background: #0d1117 !important;
    color: #c9d1d9 !important;
  }
  :global(html.dark) article :global(.hljs) { color: #c9d1d9 !important; background: #0d1117 !important; }

  :global(html.dark) article :global(.hljs-doctag),
  :global(html.dark) article :global(.hljs-keyword),
  :global(html.dark) article :global(.hljs-meta .hljs-keyword),
  :global(html.dark) article :global(.hljs-template-tag),
  :global(html.dark) article :global(.hljs-template-variable),
  :global(html.dark) article :global(.hljs-type),
  :global(html.dark) article :global(.hljs-variable.language_) { color: #ff7b72 !important; }

  :global(html.dark) article :global(.hljs-title),
  :global(html.dark) article :global(.hljs-title.class_),
  :global(html.dark) article :global(.hljs-title.class_.inherited__),
  :global(html.dark) article :global(.hljs-title.function_) { color: #d2a8ff !important; }

  :global(html.dark) article :global(.hljs-attr),
  :global(html.dark) article :global(.hljs-attribute),
  :global(html.dark) article :global(.hljs-literal),
  :global(html.dark) article :global(.hljs-meta),
  :global(html.dark) article :global(.hljs-number),
  :global(html.dark) article :global(.hljs-operator),
  :global(html.dark) article :global(.hljs-selector-attr),
  :global(html.dark) article :global(.hljs-selector-class),
  :global(html.dark) article :global(.hljs-selector-id),
  :global(html.dark) article :global(.hljs-variable) { color: #79c0ff !important; }

  :global(html.dark) article :global(.hljs-meta .hljs-string),
  :global(html.dark) article :global(.hljs-regexp),
  :global(html.dark) article :global(.hljs-string) { color: #a5d6ff !important; }

  :global(html.dark) article :global(.hljs-built_in),
  :global(html.dark) article :global(.hljs-symbol) { color: #ffa657 !important; }

  :global(html.dark) article :global(.hljs-code),
  :global(html.dark) article :global(.hljs-comment),
  :global(html.dark) article :global(.hljs-formula) { color: #8b949e !important; }

  :global(html.dark) article :global(.hljs-name),
  :global(html.dark) article :global(.hljs-quote),
  :global(html.dark) article :global(.hljs-selector-pseudo),
  :global(html.dark) article :global(.hljs-selector-tag) { color: #7ee787 !important; }

  :global(html.dark) article :global(.hljs-subst) { color: #c9d1d9 !important; }
  /* The one deliberate deviation from upstream github-dark: its #1f6feb scores
   * 4.08:1 against #0d1117, under the 4.5:1 WCAG AA floor the test enforces.
   * #58a6ff is GitHub's own dark-mode blue and scores 7.49:1. */
  :global(html.dark) article :global(.hljs-section) { color: #58a6ff !important; font-weight: 700; }
  :global(html.dark) article :global(.hljs-bullet) { color: #f2cc60 !important; }
  :global(html.dark) article :global(.hljs-emphasis) { color: #c9d1d9 !important; font-style: italic; }
  :global(html.dark) article :global(.hljs-strong) { color: #c9d1d9 !important; font-weight: 700; }
  :global(html.dark) article :global(.hljs-addition) { color: #aff5b4 !important; background-color: #033a16 !important; }
  :global(html.dark) article :global(.hljs-deletion) { color: #ffdcd7 !important; background-color: #67060c !important; }

  /* Mermaid */
  article :global(.mermaid-diagram) {
    overflow-x: auto;
  }

  article :global(.mermaid-diagram svg) {
    max-width: 100%;
    height: auto;
  }


  /* KaTeX */
  article :global(.katex-display) {
    overflow-x: auto;
    padding: 0.5em 0;
  }

  article :global(.katex) {
    font-size: 1.1em;
  }
</style>
