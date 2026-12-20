/**
 * Saving what the app makes out of a document: the document as one HTML
 * file, a diagram as SVG or PNG. The user picks the file in the save dialog
 * and Rust writes it (`write_export_file`), which takes only these kinds.
 */
import { save } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";

/** Ask where to save and write `bytes` there. Null when the dialog was closed. */
export async function saveExport(defaultName: string, kind: string, extension: string, bytes: Uint8Array): Promise<string | null> {
  const path = await save({ defaultPath: defaultName, filters: [{ name: kind, extensions: [extension] }] });
  if (!path) return null;
  const withExtension = new RegExp(`\\.${extension}$`, "i").test(path) ? path : `${path}.${extension}`;
  await invoke("write_export_file", { path: withExtension, contents: Array.from(bytes) });
  return withExtension;
}

/** A file name's stem with what Windows refuses in names taken out. */
export function exportName(fileName: string, fallback = "document"): string {
  const stem = fileName.replace(/\.[^.\\/]+$/, "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").trim();
  return stem || fallback;
}

export interface SvgImage {
  text: string;
  width: number;
  height: number;
}

/**
 * A drawn `<svg>` as a file of its own: with its namespace, and with the
 * size its `viewBox` gives (in the page it is sized by CSS, which a file
 * does not have).
 */
export function standaloneSvg(svg: SVGSVGElement): SvgImage {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const box = svg.viewBox?.baseVal;
  const rect = svg.getBoundingClientRect();
  const width = Math.max(1, Math.round(box && box.width ? box.width : rect.width));
  const height = Math.max(1, Math.round(box && box.height ? box.height : rect.height));
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(width));
  copy.setAttribute("height", String(height));
  copy.style.maxWidth = "";
  if (!copy.getAttribute("style")) copy.removeAttribute("style");
  return { text: new XMLSerializer().serializeToString(copy), width, height };
}

/** The SVG drawn on `background`, as PNG bytes at `scale` times its size. */
export async function svgToPng(image: SvgImage, background: string, scale = 2): Promise<Uint8Array> {
  const picture = new Image();
  picture.decoding = "sync";
  await new Promise<void>((resolve, reject) => {
    picture.onload = () => resolve();
    picture.onerror = () => reject(new Error("The diagram could not be drawn"));
    picture.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(image.text);
  });
  // Keep the canvas within what browsers will allocate.
  const fit = Math.min(scale, 8000 / image.width, 8000 / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * fit));
  canvas.height = Math.max(1, Math.round(image.height * fit));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The diagram could not be turned into a PNG");
  return new Uint8Array(await blob.arrayBuffer());
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function dataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Every style rule of the page as text. Fonts are left out unless `fonts`. */
async function pageCss(fonts: boolean): Promise<string> {
  const out: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRule[];
    try {
      rules = Array.from(sheet.cssRules);
    } catch {
      continue;
    }
    for (const rule of rules) {
      if (rule instanceof CSSFontFaceRule) {
        if (!fonts) continue;
        // A font is a file beside the stylesheet: put it into the rule.
        let text = rule.cssText;
        const base = sheet.href ?? document.baseURI;
        for (const match of [...text.matchAll(/url\((["']?)([^"')]+)\1\)/g)]) {
          if (match[2].startsWith("data:") || !/\.woff2(\?|$)/i.test(match[2])) continue;
          const data = await dataUrl(new URL(match[2], base).href);
          if (data) text = text.replace(match[0], `url("${data}")`);
        }
        out.push(text);
      } else out.push(rule.cssText);
    }
  }
  return out.join("\n");
}

/**
 * The document as it is shown, as one HTML file that needs nothing else:
 * the page's styles and the document's images are put inside it. What only
 * works in the app (copy buttons, diagram tools) is taken out.
 */
export async function htmlExport(article: HTMLElement, title: string): Promise<string> {
  const copy = article.cloneNode(true) as HTMLElement;
  copy.querySelectorAll(".code-copy-btn, .diagram-tools").forEach((el) => el.remove());
  copy.querySelectorAll(".search-landing").forEach((el) => el.classList.remove("search-landing"));
  copy.querySelectorAll<HTMLInputElement>("input[type=checkbox]").forEach((box) => box.setAttribute("disabled", ""));
  copy.classList.remove("tasks-live");
  for (const img of Array.from(copy.querySelectorAll("img"))) {
    const src = img.getAttribute("src") ?? "";
    if (!src || src.startsWith("data:")) continue;
    const data = await dataUrl(img.src || src);
    if (data) img.setAttribute("src", data);
  }
  const root = document.documentElement;
  const css = await pageCss(!!copy.querySelector(".katex"));
  const paper = getComputedStyle(root).getPropertyValue("--paper").trim() || "#fff";
  return `<!doctype html>
<html lang="${escapeHtml(root.lang || "en")}" class="${escapeHtml(root.className)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="MDViewer">
<title>${escapeHtml(title)}</title>
<style>
${css.replace(/<\/style/gi, "<\\/style")}
html, body { height: auto !important; overflow: auto !important; }
html { background: ${paper} !important; }
body { margin: 0; background: ${paper} !important; user-select: text; }
</style>
</head>
<body>
${copy.outerHTML}
</body>
</html>
`;
}
