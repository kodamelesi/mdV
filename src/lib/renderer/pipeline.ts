import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";
import taskLists from "markdown-it-task-lists";
import anchor from "markdown-it-anchor";
import texmath from "markdown-it-texmath";
import footnote from "markdown-it-footnote";
import katex from "katex";
import hljs from "highlight.js/lib/core";
import { convertFileSrc } from "@tauri-apps/api/core";
import { translate, type MessageKey } from "../i18n";

// Register common languages
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import python from "highlight.js/lib/languages/python";
import rust from "highlight.js/lib/languages/rust";
import go from "highlight.js/lib/languages/go";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import yaml from "highlight.js/lib/languages/yaml";
import xml from "highlight.js/lib/languages/xml";
import css from "highlight.js/lib/languages/css";
import sql from "highlight.js/lib/languages/sql";
import markdown from "highlight.js/lib/languages/markdown";
import java from "highlight.js/lib/languages/java";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import shell from "highlight.js/lib/languages/shell";
import diff from "highlight.js/lib/languages/diff";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import ini from "highlight.js/lib/languages/ini";
import swift from "highlight.js/lib/languages/swift";
import kotlin from "highlight.js/lib/languages/kotlin";
import ruby from "highlight.js/lib/languages/ruby";
import php from "highlight.js/lib/languages/php";
import plaintext from "highlight.js/lib/languages/plaintext";

/**
 * Heading id, the way GitHub and VS Code build it, so a `[text](#id)` table of
 * contents written for either one resolves here too. Unicode letters and digits
 * are kept: an ASCII-only `\w` stripped every accent, so `## Suites prévues`
 * became `suites-prvues` and its `#suites-prévues` link went nowhere.
 */
export function slugifyHeading(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}_\s-]/gu, "")
    .replace(/\s/g, "-");
}

hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("python", python);
hljs.registerLanguage("rust", rust);
hljs.registerLanguage("go", go);
hljs.registerLanguage("bash", bash);
hljs.registerLanguage("json", json);
hljs.registerLanguage("yaml", yaml);
hljs.registerLanguage("xml", xml);
hljs.registerLanguage("html", xml);
hljs.registerLanguage("css", css);
hljs.registerLanguage("sql", sql);
hljs.registerLanguage("markdown", markdown);
hljs.registerLanguage("java", java);
hljs.registerLanguage("c", c);
hljs.registerLanguage("cpp", cpp);
hljs.registerLanguage("shell", shell);
hljs.registerLanguage("diff", diff);
hljs.registerLanguage("dockerfile", dockerfile);
hljs.registerLanguage("toml", ini);
hljs.registerLanguage("ini", ini);
hljs.registerLanguage("swift", swift);
hljs.registerLanguage("kotlin", kotlin);
hljs.registerLanguage("ruby", ruby);
hljs.registerLanguage("php", php);
hljs.registerLanguage("jsx", javascript);
hljs.registerLanguage("tsx", typescript);
// Also registers the `text` and `txt` aliases. Unregistered, those fences fell
// through to highlightAuto, which guessed a language and coloured prose.
hljs.registerLanguage("plaintext", plaintext);

export interface RenderResult {
  html: string;
  frontmatter: Record<string, unknown> | null;
  wordCount: number;
  /**
   * Absolute on-disk paths of every local image the document references, after
   * resolution against `baseDir`. The caller hands these to the `allow_assets`
   * command, which is the only way a file becomes fetchable by the webview's
   * asset protocol (issue #31) — and which serves only files inside the
   * document's own folder tree or a pinned folder, whatever this list says.
   */
  assetPaths: string[];
  /** True when the frontmatter declares `marp: true` — a Marp slide deck (#44). */
  isMarp: boolean;
}

/**
 * Whether a parsed frontmatter block marks the document as a Marp deck. The
 * naive frontmatter parser stores values as strings, so `marp: true` arrives as
 * the string `"true"`; accept both that and a real boolean.
 */
export function isMarpDoc(frontmatter: Record<string, unknown> | null): boolean {
  const v = frontmatter?.marp;
  return v === true || v === "true";
}

/** Matches a leading `---\n…\n---\n` frontmatter block (same shape renderFull strips). */
const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/;

/**
 * Drop a byte-order mark at offset 0.
 *
 * U+FEFF there is an encoding *signature*, not document content — Notepad's
 * "UTF-8 with BOM" and many Windows tools prepend it. It is valid UTF-8, so
 * Rust's `read_to_string` and Swift's `String(contentsOf:)` both hand it
 * through untouched. markdown-it then sees `\uFEFF# Heading`, a line that no
 * longer begins with `#`, and *every* leading block construct degrades to a
 * paragraph — heading, list, blockquote, fenced code — taking frontmatter
 * parsing and Marp detection down with it (#122).
 *
 * Only offset 0 is stripped. Anywhere else U+FEFF is a legitimate zero-width
 * no-break space that belongs to the document.
 *
 * This lives in the pipeline rather than in the Rust read command because the
 * Quick Look extension never calls that command — it reads the file itself in
 * `quicklook/Preview.swift` and shares only this module. Stripping here is what
 * fixes both hosts at once.
 */
function stripBom(markdown: string): string {
  return markdown.charCodeAt(0) === 0xfeff ? markdown.slice(1) : markdown;
}

/**
 * Return the markdown body with any leading YAML-ish frontmatter block removed.
 * `renderFull` strips frontmatter internally, but the stored document content
 * keeps it — Marp slide splitting needs the body without it (#44).
 */
export function stripFrontmatter(markdown: string): string {
  const source = stripBom(markdown);
  const m = source.match(FRONTMATTER_RE);
  return m ? m[2] : source;
}

let md: MarkdownIt | null = null;
let initialized = false;

/**
 * Render a single newline as a line break (markdown-it `breaks`, #161), for
 * LLM output and notes written one item per line. Off by default, which is
 * standard Markdown: the app turns it on from the user's setting, and the
 * Quick Look extension, which never reads settings, always renders without it.
 * The `<br>` comes from markdown-it's own renderer, so `html: false` still
 * escapes any `<br>` typed in the document.
 */
let hardBreaks = false;

/** Turn hard line breaks on or off. Returns true when the value changed, so a
 *  caller knows whether already-rendered documents need rendering again. */
export function setHardLineBreaks(on: boolean): boolean {
  if (on === hardBreaks) return false;
  hardBreaks = on;
  md?.set({ breaks: on });
  return true;
}

/**
 * Stamp top-level block elements with `data-source-line="N"` (0-indexed line in
 * source markdown). Used by the scroll-sync logic to map view ↔ raw ↔ editor.
 */
function addSourceLinePlugin(mdInstance: MarkdownIt) {
  mdInstance.core.ruler.push("source-line", (state) => {
    for (const token of state.tokens) {
      if (token.map && token.level === 0 && token.type.endsWith("_open")) {
        token.attrSet("data-source-line", String(token.map[0] + (state.env?.lineOffset ?? 0)));
      }
    }
  });
}

// Text-bearing blocks that should auto-detect direction. Code and math are
// deliberately excluded — they must stay LTR regardless of surrounding text.
const DIR_AUTO_BLOCKS = new Set([
  "paragraph_open",
  "heading_open",
  "blockquote_open",
  "list_item_open",
  "td_open",
  "th_open",
]);

// A paragraph whose whole content is `<div dir="rtl">` / `<div dir="ltr">` (any
// other attributes tolerated and ignored) or `</div>`. Raw HTML is disabled in
// the renderer, so these arrive as ordinary paragraphs of text; we recognise
// exactly these two shapes and nothing else.
//
// Two guards keep this linear in the input, because the renderer runs on the
// UI thread and a document is attacker-controlled: the tag shape is checked
// with a pattern that has no overlapping quantifiers, and the `dir` value is
// then read from the attribute text by a second bounded search. A wrapper line
// is a few dozen characters, so anything longer is not even inspected.
const DIR_WRAPPER_MAX_LEN = 256;
const DIR_WRAPPER_TAG = /^<div(?:\s[^>]*)?>$/i;
const DIR_WRAPPER_VALUE = /(?:^|\s)dir\s*=\s*["']?(rtl|ltr)["']?(?=\s|>|$)/i;
const DIR_WRAPPER_CLOSE = /^<\/div\s*>$/i;

/** "rtl" / "ltr" when `content` is exactly a direction wrapper line, else null. */
function wrapperDirection(content: string): "rtl" | "ltr" | null {
  if (content.length > DIR_WRAPPER_MAX_LEN || !DIR_WRAPPER_TAG.test(content)) return null;
  const m = content.slice(4, -1).match(DIR_WRAPPER_VALUE);
  return m ? (m[1].toLowerCase() as "rtl" | "ltr") : null;
}

/**
 * Give each text-bearing block a direction (#64, #95).
 *
 * By default that is `dir="auto"`: the block picks its own base direction from
 * its first strong-directional character, so RTL paragraphs (Hebrew/Arabic)
 * right-align on their own, like the browser and VSCode, without forcing a
 * whole-document direction. Mixed LTR/RTL docs resolve per block.
 *
 * Authors of RTL documents also write `<div dir="rtl">` … `</div>` around
 * sections, the way GitHub renders them. Raw HTML stays off in this renderer,
 * so those lines would otherwise print as literal text; instead a paragraph
 * that is exactly such a wrapper line is dropped and every block inside gets
 * that explicit direction. That also covers what `auto` gets wrong on its own —
 * a Persian paragraph beginning with a product name or a number. Nothing else
 * about HTML changes. `dir` is a standard global attribute, so DOMPurify keeps
 * it. A `</div>` with no open wrapper stays as text.
 */
function addDirPlugin(mdInstance: MarkdownIt) {
  mdInstance.core.ruler.push("dir", (state) => {
    const tokens = state.tokens;
    const kept: typeof tokens = [];
    const stack: string[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      // A wrapper is a paragraph of its own. `hidden` paragraphs are the
      // implicit ones inside tight list items; a `<div>` typed as a bullet is
      // text, not a wrapper, so bullets never vanish.
      if (
        token.type === "paragraph_open" &&
        !token.hidden &&
        tokens[i + 1]?.type === "inline" &&
        tokens[i + 2]?.type === "paragraph_close"
      ) {
        const content = tokens[i + 1].content.trim();
        const open = wrapperDirection(content);
        if (open) {
          stack.push(open);
          i += 2;
          continue;
        }
        if (
          stack.length > 0 &&
          content.length <= DIR_WRAPPER_MAX_LEN &&
          DIR_WRAPPER_CLOSE.test(content)
        ) {
          stack.pop();
          i += 2;
          continue;
        }
      }
      if (DIR_AUTO_BLOCKS.has(token.type)) {
        token.attrSet("dir", stack.length > 0 ? stack[stack.length - 1] : "auto");
      }
      kept.push(token);
    }
    state.tokens = kept;
  });
}

const DETAILS_OPEN = /^<details(\s+open)?\s*>\s*(?:<summary>([\s\S]*?)<\/summary>)?$/i;
const DETAILS_SUMMARY = /^<summary>([\s\S]*?)<\/summary>$/i;
const DETAILS_CLOSE = /^<\/details\s*>$/i;

/**
 * Collapsible sections, as GitHub renders them (#266):
 *
 *     <details>
 *     <summary>Click to expand</summary>
 *
 *     Hidden **Markdown**
 *
 *     </details>
 *
 * Raw HTML stays off (`html: false`). Only a paragraph that is exactly one of
 * these tags becomes the element; what is between them is ordinary Markdown.
 * The summary takes Markdown emphasis and the simple tags `<b>`, `<i>`,
 * `<strong>`, `<em>` and `<code>`; anything else in it is shown as text. A
 * `</details>` with nothing open stays text, and a section left open is closed
 * at the end of the block it started in.
 */
function addDetailsPlugin(mdInstance: MarkdownIt) {
  const summaryHtml = (text: string) => {
    const markdown = text
      .trim()
      .replace(/<\/?(?:b|strong)>/gi, "**")
      .replace(/<\/?(?:i|em)>/gi, "*")
      .replace(/<\/?code>/gi, "`");
    return `<summary>${mdInstance.renderInline(markdown)}</summary>\n`;
  };
  mdInstance.core.ruler.push("details", (state) => {
    if (state.inlineMode) return;
    const tokens = state.tokens;
    const kept: typeof tokens = [];
    /** Nesting level each open section started at. */
    const open: number[] = [];
    const html = (content: string, level: number) => {
      const token = new state.Token("html_block", "", 0);
      token.content = content;
      token.level = level;
      token.block = true;
      kept.push(token);
    };
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      // The block a section was opened in ends: so does the section.
      while (open.length && token.level < open[open.length - 1]) html("</details>\n", open.pop()!);
      if (
        token.type === "paragraph_open" &&
        !token.hidden &&
        tokens[i + 1]?.type === "inline" &&
        tokens[i + 2]?.type === "paragraph_close"
      ) {
        const content = tokens[i + 1].content.trim();
        const opening = DETAILS_OPEN.exec(content);
        if (opening) {
          html(opening[1] ? "<details open>\n" : "<details>\n", token.level);
          if (opening[2] !== undefined) html(summaryHtml(opening[2]), token.level);
          open.push(token.level);
          i += 2;
          continue;
        }
        if (open.length && open[open.length - 1] === token.level) {
          const summary = DETAILS_SUMMARY.exec(content);
          if (summary) {
            html(summaryHtml(summary[1]), token.level);
            i += 2;
            continue;
          }
          if (DETAILS_CLOSE.test(content)) {
            html("</details>\n", open.pop()!);
            i += 2;
            continue;
          }
        }
      }
      kept.push(token);
    }
    while (open.length) html("</details>\n", open.pop()!);
    state.tokens = kept;
  });
}

/**
 * `- [>] task`: a task that is under way (#263). The task-list plugin knows
 * `[ ]` and `[x]` only and left this one as a bullet with the literal `[>]`.
 * It is drawn as a third state of the same checkbox.
 */
function addInProgressTasks(mdInstance: MarkdownIt) {
  mdInstance.core.ruler.push("task_in_progress", (state) => {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i++) {
      const inline = tokens[i];
      if (inline.type !== "inline" || tokens[i - 1].type !== "paragraph_open" || tokens[i - 2].type !== "list_item_open") continue;
      const first = inline.children?.[0];
      if (!first || first.type !== "text" || !/^\[>\] \S/.test(first.content)) continue;
      first.content = first.content.slice(3);
      inline.content = inline.content.slice(3);
      const box = new state.Token("html_inline", "", 0);
      box.content = '<input class="task-list-item-checkbox task-in-progress" disabled="" type="checkbox" aria-checked="mixed">';
      inline.children!.unshift(box);
      tokens[i - 2].attrJoin("class", "task-list-item");
    }
  });
}

/** The kinds of callout there are, by every name a kind can be written with. */
const CALLOUT_KINDS: Record<string, string> = {
  note: "note", abstract: "abstract", summary: "abstract", tldr: "abstract", info: "info", todo: "todo",
  tip: "tip", hint: "tip", important: "important", success: "success", check: "success", done: "success",
  question: "question", help: "question", faq: "question", warning: "warning", caution: "warning", attention: "warning",
  failure: "failure", fail: "failure", missing: "failure", danger: "danger", error: "danger", bug: "bug",
  example: "example", quote: "quote", cite: "quote",
};

/**
 * Callouts, as Obsidian and GitHub write them: a quote whose first line is
 * `[!note]`, optionally with a title after it.
 *
 *     > [!warning] Mind the gap
 *     > Text of the callout.
 *
 * The quote gets `class="callout callout-warning"` and a title line; without
 * a title of its own it is the kind's name in the interface language. A `-`
 * or `+` after the bracket (`[!tip]-`) makes it a section that folds, closed
 * or open. An unknown kind is drawn as a note under the name it was given.
 *
 * Runs before the inline rule, so only the text has to change: what is left
 * of the paragraph is parsed like any other.
 */
function addCallouts(mdInstance: MarkdownIt) {
  mdInstance.core.ruler.before("inline", "callouts", (state) => {
    const tokens = state.tokens;
    for (let i = 0; i + 2 < tokens.length; i++) {
      const open = tokens[i];
      const inline = tokens[i + 2];
      if (open.type !== "blockquote_open" || tokens[i + 1].type !== "paragraph_open" || inline.type !== "inline") continue;
      const head = /^\[!([A-Za-z]+)\]([+-]?)[ \t]*([^\n]*)(?:\n|$)/.exec(inline.content);
      if (!head) continue;
      let end = i + 1;
      while (end < tokens.length && !(tokens[end].type === "blockquote_close" && tokens[end].level === open.level)) end++;
      if (end >= tokens.length) continue;

      const typed = head[1].toLowerCase();
      const kind = CALLOUT_KINDS[typed] ?? "note";
      const fold = head[2];
      const given = head[3].trim();
      const name = CALLOUT_KINDS[typed] ? translate(`callout.${kind}` as MessageKey) : head[1][0].toUpperCase() + head[1].slice(1);
      const title = given ? mdInstance.renderInline(given, state.env) : mdInstance.utils.escapeHtml(name);

      open.attrJoin("class", `callout callout-${kind}`);
      if (fold) {
        open.tag = tokens[end].tag = "details";
        if (fold === "+") open.attrSet("open", "");
      }
      const line = new state.Token("html_block", "", 0);
      line.content = fold ? `<summary class="callout-title">${title}</summary>\n` : `<div class="callout-title">${title}</div>\n`;

      inline.content = inline.content.slice(head[0].length);
      // Nothing after the first line: the paragraph was only the title.
      if (inline.content.trim()) tokens.splice(i + 1, 0, line);
      else tokens.splice(i + 1, 3, line);
    }
  });
}

/**
 * Whether `tag` reads as a colour (`#fff`, `#1a2b3c`) and not as a tag: the
 * length of one, only hex digits, and a digit in it or one letter repeated.
 * `#bad` and `#facade` stay tags. The same rule as `is_color` in Rust.
 */
function isColor(tag: string): boolean {
  if (![3, 4, 6, 8].includes(tag.length) || !/^[0-9a-f]+$/i.test(tag)) return false;
  return /[0-9]/.test(tag) || new Set(tag.toLowerCase()).size === 1;
}

/** `#tag`: a letter, digit or `_`, then those and `/` `-`; not all digits. */
const TAG = /(^|[\s(,;])#([\p{L}\p{N}_][\p{L}\p{N}_/-]*)/gu;

/**
 * `#tag` in running text becomes a chip (`<span class="md-tag" data-tag>`),
 * which the page can make clickable. Not in code, and not inside a link,
 * whose text must stay one piece. The same rule as `extract_tags` in Rust,
 * which collects them for the document graph.
 */
function addTags(mdInstance: MarkdownIt) {
  mdInstance.core.ruler.push("tags", (state) => {
    for (const block of state.tokens) {
      if (block.type !== "inline" || !block.children) continue;
      const out: typeof block.children = [];
      let inLink = 0;
      for (const child of block.children) {
        if (child.type === "link_open") inLink++;
        else if (child.type === "link_close") inLink--;
        if (child.type !== "text" || inLink > 0 || !child.content.includes("#")) {
          out.push(child);
          continue;
        }
        let from = 0;
        for (const match of child.content.matchAll(TAG)) {
          const tag = match[2].replace(/[/-]+$/, "");
          if (!tag || /^\p{N}+$/u.test(tag) || isColor(tag)) continue;
          const at = match.index! + match[1].length;
          const before = new state.Token("text", "", 0);
          before.content = child.content.slice(from, at);
          if (before.content) out.push(before);
          const chip = new state.Token("html_inline", "", 0);
          const safe = mdInstance.utils.escapeHtml(tag);
          chip.content = `<span class="md-tag" data-tag="${safe}">#${safe}</span>`;
          out.push(chip);
          from = at + 1 + tag.length;
        }
        if (from === 0) {
          out.push(child);
          continue;
        }
        const rest = new state.Token("text", "", 0);
        rest.content = child.content.slice(from);
        if (rest.content) out.push(rest);
      }
      block.children = out;
    }
  });
}

/**
 * Give every task checkbox the source line its task starts on
 * (`data-task-line`), so a click on it can be carried out in the Markdown
 * (`toggleTaskAt`). The boxes also stop being `disabled`: a disabled input
 * takes no clicks at all. A click only ever changes the box through the
 * source, so one nobody listens for changes nothing (MarkdownRenderer).
 */
function addTaskLines(mdInstance: MarkdownIt) {
  mdInstance.core.ruler.push("task_lines", (state) => {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i++) {
      const item = tokens[i - 2];
      if (tokens[i].type !== "inline" || item.type !== "list_item_open" || !item.map) continue;
      if (!(item.attrGet("class") ?? "").split(" ").includes("task-list-item")) continue;
      const line = item.map[0] + (state.env?.lineOffset ?? 0);
      const box = tokens[i].children?.find((child) => child.type === "html_inline" && child.content.startsWith("<input "));
      if (!box) continue;
      box.content = box.content.replace(' disabled=""', "").replace("<input ", `<input data-task-line="${line}" `);
    }
  });
}

function addFootnotes(mdInstance: MarkdownIt) {
  mdInstance.use(footnote);
  // A bare superscript number, as GitHub shows it, rather than the plugin's `[1]`
  // or `[1:1]` for a note cited twice.
  mdInstance.renderer.rules.footnote_caption = (tokens, idx) => String(tokens[idx].meta.id + 1);
}

/**
 * Build the one markdown-it instance every render goes through. There used to
 * be two copies of this setup (here and a fallback in `renderFull`), so an
 * option added to one could silently be missing from the other.
 */
function buildRenderer(): MarkdownIt {
  const instance = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: true,
    breaks: hardBreaks,
    highlight: (str, lang) => {
      if (lang && lang !== "mermaid" && hljs.getLanguage(lang)) {
        try {
          return hljs.highlight(str, { language: lang }).value;
        } catch {}
      }
      // No language, or one with no registered grammar: shown plain, as GitHub
      // does (#158). Returning "" lets markdown-it escape the block as text.
      // highlightAuto guessed instead, and read prose as Rust (apostrophes as
      // lifetimes) and short snippets as anything.
      return "";
    },
  });

  instance.use(texmath, {
    engine: katex,
    delimiters: "dollars",
  });

  instance.use(taskLists, { enabled: false, label: true });
  addFootnotes(instance);
  instance.use(anchor, { permalink: false, slugify: slugifyHeading });
  addSourceLinePlugin(instance);
  addDirPlugin(instance);
  addDetailsPlugin(instance);
  addCallouts(instance);
  addInProgressTasks(instance);
  addTaskLines(instance);
  addTags(instance);
  addWikilinks(instance);
  return instance;
}

const WIKI_IMAGE = /\.(png|jpe?g|gif|svg|webp|bmp|avif)$/i;
const WIKI_NOTE = /\.(md|markdown|mdown|mkd|mdx)$/i;
const WIKI_FILE = /\.(md|markdown|mdown|mkd|mdx|txt|text|pdf|png|jpe?g|gif|svg|webp|bmp|avif)$/i;

/**
 * Obsidian-style links: `[[Note]]`, `[[Note|shown text]]`, `[[Note#Heading]]`
 * and `[[#Heading]]`. `![[picture.png]]` embeds the picture. `![[Note]]` and
 * `![[Note#Heading]]` are links marked `wiki-embed`, which the page replaces
 * with the note (MarkdownRenderer); any other embed is shown as a link.
 *
 * The link carries the name as written in `data-wikilink`. A click first
 * looks beside the document (the `href`), then for that name anywhere in the
 * folder, as Obsidian does (`handleLocalLink` in +page.svelte).
 */
function addWikilinks(instance: MarkdownIt): void {
  instance.inline.ruler.before("link", "wikilink", (state, silent) => {
    const src = state.src;
    let pos = state.pos;
    const embed = src.charCodeAt(pos) === 0x21; /* ! */
    if (embed) pos++;
    if (src.charCodeAt(pos) !== 0x5b || src.charCodeAt(pos + 1) !== 0x5b) return false;
    const end = src.indexOf("]]", pos + 2);
    if (end < 0 || end + 2 > state.posMax) return false;
    const inner = src.slice(pos + 2, end);
    if (/[\[\]\n]/.test(inner)) return false;
    // In a table the bar has to be written `\|`.
    const bar = inner.search(/\\?\|/);
    const target = (bar < 0 ? inner : inner.slice(0, bar)).trim();
    const shown = bar < 0 ? "" : inner.slice(inner.indexOf("|", bar) + 1).trim();
    const hash = target.indexOf("#");
    const file = (hash < 0 ? target : target.slice(0, hash)).trim();
    const heading = hash < 0 ? "" : target.slice(hash + 1).trim();
    if (!file && !heading) return false;

    const anchor = heading ? "#" + slugifyHeading(heading) : "";
    const href = file ? encodeURI(WIKI_FILE.test(file) ? file : file + ".md") + anchor : anchor;
    if (!state.md.validateLink(href)) return false;

    if (!silent) {
      const label = shown || (file && heading ? `${file} › ${heading}` : file || heading);
      const text = new state.Token("text", "", 0);
      text.content = label;
      if (embed && WIKI_IMAGE.test(file)) {
        const image = state.push("image", "img", 0);
        image.attrs = [["src", encodeURI(file)], ["alt", ""]];
        image.children = [text];
        image.content = label;
      } else {
        const open = state.push("link_open", "a", 1);
        open.attrs = [["href", href], ["class", "wikilink"]];
        if (file) open.attrs.push(["data-wikilink", file]);
        if (embed && file && (WIKI_NOTE.test(file) || !WIKI_FILE.test(file)) && !heading.startsWith("^")) {
          open.attrs[1][1] += " wiki-embed";
          if (heading) open.attrs.push(["data-heading", heading]);
        }
        state.push("text", "", 0).content = label;
        state.push("link_close", "a", -1);
      }
    }
    state.pos = end + 2;
    return true;
  });
}

export async function initRenderer(): Promise<void> {
  if (initialized) return;
  md = buildRenderer();
  initialized = true;
}

export function render(markdown: string, baseDir?: string): string {
  return renderFull(markdown, baseDir).html;
}

// Reuse the renderer's tokens so fenced examples, Setext titles, duplicate
// slugs and inline formatting follow exactly the same rules as the preview.
export function sourceOutline(markdown: string) {
  const source = stripBom(markdown);
  const fm = source.match(FRONTMATTER_RE);
  const body = fm && /^[^\n:]+:/m.test(fm[1]) ? fm[2] : source;
  const offset = source.slice(0,source.length-body.length).split("\n").length-1;
  const tokens = (md ??= buildRenderer()).parse(body,{});
  return tokens.flatMap((token,i) => {
    if (token.type !== "heading_open" || !token.map) return [];
    const inline = tokens[i+1];
    const text = inline?.children?.map(t => t.content).join("").trim() || inline?.content;
    if (!text) return [];
    const line = token.map[0]+offset;
    return [{text, line, level:Number(token.tag[1]), id: token.attrGet("id") || "line-"+line}];
  });
}

/**
 * The part of a document under `heading`, up to the next heading of its level
 * or above; the whole text for "". Null when there is no such heading.
 */
export function sectionOf(markdown: string, heading: string): string | null {
  const text = stripFrontmatter(markdown);
  if (!heading) return text;
  // `Note#Chapter#Part`: the last one is meant.
  const wanted = slugifyHeading(heading.split("#").pop()!.trim());
  const outline = sourceOutline(text);
  const at = outline.findIndex((h) => slugifyHeading(h.text) === wanted);
  if (at < 0) return null;
  const end = outline.slice(at + 1).find((h) => h.level <= outline[at].level);
  return text.split("\n").slice(outline[at].line, end?.line).join("\n");
}

export function renderFull(markdown: string, baseDir?: string): RenderResult {
  if (!md) {
    // Auto-init synchronously if not yet initialized
    md = buildRenderer();
    initialized = true;
  }

  // A leading BOM would make the first block unparseable; see stripBom (#122).
  // Dropping it cannot shift `data-source-line`, since it removes no newline.
  const source = stripBom(markdown);

  // Extract frontmatter
  let content = source;
  let frontmatter: Record<string, unknown> | null = null;
  const fmMatch = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (fmMatch) {
    try {
      const data: Record<string, unknown> = {};
      fmMatch[1].split("\n").forEach((line) => {
        const colonIdx = line.indexOf(":");
        if (colonIdx > 0) {
          const key = line.slice(0, colonIdx).trim();
          let val: unknown = line.slice(colonIdx + 1).trim();
          if (typeof val === "string" && val.startsWith("[") && val.endsWith("]")) {
            val = val.slice(1, -1).split(",").map((s) => s.trim());
          }
          if (typeof val === "string" && ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))) {
            val = val.slice(1, -1);
          }
          if (key) data[key] = val;
        }
      });
      if (Object.keys(data).length > 0) {
        frontmatter = data;
        content = fmMatch[2];
      }
    } catch {
      // Not valid frontmatter
    }
  }

  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;

  const lineOffset = source.slice(0, source.length - content.length).split("\n").length - 1;
  const raw = md.render(content, { lineOffset });
  let html = DOMPurify.sanitize(raw, {
    ADD_TAGS: [
      "pre", "code", "math", "mrow", "mi", "mo", "mn", "msup", "msub",
      "mfrac", "mover", "munder", "msqrt", "mtable", "mtr", "mtd",
      "annotation", "semantics", "mspace", "mtext", "mpadded",
      "svg", "path", "line", "rect", "circle", "g", "text", "defs",
      "marker", "polygon", "polyline", "foreignObject",
    ],
    ADD_ATTR: [
      "class", "style", "xmlns", "viewBox", "d", "fill", "stroke",
      "stroke-width", "transform", "x", "y", "width", "height",
      "text-anchor", "dominant-baseline", "font-size", "font-family",
      "marker-end", "id", "aria-hidden", "focusable", "role",
      "mathvariant", "encoding",
    ],
  });

  const assetPaths: string[] = [];
  if (baseDir) {
    html = resolveRelativeImages(html, baseDir, assetPaths);
  }

  return { html, frontmatter, wordCount, assetPaths, isMarp: isMarpDoc(frontmatter) };
}

function resolveRelativeImages(html: string, baseDir: string, collected: string[]): string {
  return html.replace(
    /(<img\s[^>]*?\bsrc=")(?!https?:\/\/|data:|blob:|asset:|file:)([^"]+)(")/gi,
    (_match, before, src, after) => {
      const imagePath = resolveLocalPath(src, baseDir);
      try {
        const url = `${before}${convertFileSrc(imagePath)}${after}`;
        collected.push(imagePath);
        return url;
      } catch {
        return `${before}${src}${after}`;
      }
    }
  ).replace(
    /(<(?:img|source)\s[^>]*?\bsrcset=")([^"]+)(")/gi,
    (_match, before, srcset, after) => `${before}${resolveSrcset(srcset, baseDir, collected)}${after}`
  );
}

function resolveSrcset(srcset: string, baseDir: string, collected: string[]): string {
  return srcset
    .split(",")
    .map((candidate) => {
      const trimmed = candidate.trim();
      if (!trimmed) return trimmed;

      const [src, ...descriptor] = trimmed.split(/\s+/);
      if (isExternalSrc(src)) return trimmed;

      try {
        const imagePath = resolveLocalPath(src, baseDir);
        const converted = convertFileSrc(imagePath);
        collected.push(imagePath);
        return [converted, ...descriptor].join(" ");
      } catch {
        return trimmed;
      }
    })
    .join(", ");
}

function isExternalSrc(src: string): boolean {
  return /^(?:https?:\/\/|data:|blob:|asset:|file:)/i.test(src);
}
/**
 * Resolve a local path (image src or markdown link href) against `baseDir`.
 * Decodes `%20`, passes absolute/Windows paths through, and normalizes `./`,
 * `../`, and mixed separators. Shared by image rendering and local-file links
 * (issue #30) so there's a single resolution implementation.
 */
export function resolveLocalPath(src: string, baseDir: string): string {
  const decodedSrc = decodeImageSrc(src);
  if (isAbsolutePath(decodedSrc)) return decodedSrc;
  return normalizePath(`${baseDir}/${decodedSrc}`);
}

function decodeImageSrc(src: string): string {
  try {
    return decodeURI(src);
  } catch {
    return src;
  }
}

function isAbsolutePath(path: string): boolean {
  return path.startsWith("/") || /^[a-zA-Z]:[\\/]/.test(path) || path.startsWith("\\\\");
}

function normalizePath(path: string): string {
  const isWindowsPath = /^[a-zA-Z]:[\\/]/.test(path) || path.startsWith("\\\\");
  const separator = isWindowsPath ? "\\" : "/";
  const normalized = path.replace(/[\\/]+/g, separator);
  const prefix = normalized.startsWith(separator) ? separator : "";
  const parts = normalized.split(separator);
  const stack: string[] = [];

  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === ".." && stack.length > 0 && stack[stack.length - 1] !== "..") {
      stack.pop();
    } else if (part !== ".." || !prefix) {
      stack.push(part);
    }
  }

  return `${prefix}${stack.join(separator)}`;
}

export function isInitialized(): boolean {
  return initialized;
}
