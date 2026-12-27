/**
 * The document as shown, as a Word file: headings, lists, tables, links and
 * equations are Word's own, so they can be edited there. Built from the
 * rendered page, so what the preview understands is what Word gets.
 */
import { zip } from "./zip";
import { ommlOf } from "./omml";
import { standaloneSvg, svgToPng } from "./export";

/** The room between the margins of an A4 page, in pixels (96 to the inch). */
const PAGE_WIDTH = 602;
const PAGE_HEIGHT = 880;
const EMU = 9525;

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const escape = (text: string) =>
  text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface Format { bold?: boolean; italic?: boolean; strike?: boolean; code?: boolean; link?: boolean; mark?: boolean; vert?: "superscript" | "subscript" }
interface Place { quote: number; indent: number; bold?: boolean }

function properties(f: Format): string {
  const p = (f.link ? '<w:rStyle w:val="Hyperlink"/>' : f.code ? '<w:rStyle w:val="CodeText"/>' : "") + (f.bold ? "<w:b/>" : "") + (f.italic ? "<w:i/>" : "")
    + (f.strike ? "<w:strike/>" : "") + (f.mark ? '<w:highlight w:val="yellow"/>' : "") + (f.vert ? `<w:vertAlign w:val="${f.vert}"/>` : "");
  return p ? `<w:rPr>${p}</w:rPr>` : "";
}

const run = (text: string, f: Format = {}) => (text ? `<w:r>${properties(f)}<w:t xml:space="preserve">${escape(text)}</w:t></w:r>` : "");

/** Whether runs show anything: text that is not just space, a picture, an equation. */
const shows = (content: string) => /<w:drawing|<m:oMath/.test(content) || /\S/.test(content.replace(/<[^>]*>/g, ""));

const BLOCKS = new Set(["P", "DIV", "UL", "OL", "PRE", "TABLE", "BLOCKQUOTE", "DETAILS", "SUMMARY", "HR", "SECTION", "FIGURE", "DL", "H1", "H2", "H3", "H4", "H5", "H6"]);

class Writer {
  body: string[] = [];
  images: { name: string; data: Uint8Array }[] = [];
  relations: string[] = [];
  /** A numbering of its own for every list: [ordered, first number]. */
  lists: [boolean, number][] = [];
  private ids = 0;
  private anchors = new Map<string, string>();
  private pending: string[] = [];

  constructor(private article: HTMLElement) {
    for (const link of article.querySelectorAll('a[href^="#"]')) {
      const id = this.fragment(link);
      if (id && !this.anchors.has(id)) this.anchors.set(id, `b${this.anchors.size + 1}`);
    }
  }

  private fragment(link: Element): string {
    const raw = (link.getAttribute("href") ?? "").slice(1);
    try { return decodeURIComponent(raw); } catch { return raw; }
  }

  private relation(type: string, target: string, external = false): string {
    const id = `rId${this.relations.length + 10}`;
    this.relations.push(`<Relationship Id="${id}" Type="${REL}/${type}" Target="${escape(target)}"${external ? ' TargetMode="External"' : ""}/>`);
    return id;
  }

  /** Remember a link's target: it is marked at the start of the next paragraph. */
  private arrive(el: Element) {
    const name = el.id && this.anchors.get(el.id);
    if (!name) return;
    this.anchors.delete(el.id);
    const id = ++this.ids;
    this.pending.push(`<w:bookmarkStart w:id="${id}" w:name="${name}"/><w:bookmarkEnd w:id="${id}"/>`);
    this.used.set(el.id, name);
  }
  private used = new Map<string, string>();

  paragraph(content: string, place: Place, style = "", extra = "") {
    if (!content && !this.pending.length) return;
    const text = content.replace(/<[^>]*>/g, "");
    const strong = /[A-Za-zÀ-ɏͰ-ӿ\u0590-\u08ff]/.exec(text)?.[0] ?? "";
    const props = (style || place.quote ? `<w:pStyle w:val="${style || "Quote"}"/>` : "") + extra
      + (/[\u0590-\u08ff]/.test(strong) ? "<w:bidi/>" : "")
      + (place.indent && !extra.includes("<w:ind") ? `<w:ind w:left="${place.indent}"/>` : "");
    this.body.push(`<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ""}${this.pending.join("")}${content}</w:p>`);
    this.pending = [];
  }

  async inline(nodes: Iterable<Node>, f: Format = {}): Promise<string> {
    let out = "";
    for (const node of nodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        out += run((node.textContent ?? "").replace(/[ \t\r\n]+/g, " "), f);
        continue;
      }
      if (!(node instanceof Element)) continue;
      this.arrive(node);
      const inside = (more: Format = {}) => this.inline(node.childNodes, { ...f, ...more });
      if (node.classList.contains("katex")) {
        const math = node.querySelector("math");
        out += math ? ommlOf(math) : run(node.textContent ?? "", f);
        continue;
      }
      switch (node.tagName.toUpperCase()) {
        case "STRONG": case "B": out += await inside({ bold: true }); break;
        case "EM": case "I": out += await inside({ italic: true }); break;
        case "S": case "DEL": out += await inside({ strike: true }); break;
        case "CODE": case "KBD": out += await inside({ code: true }); break;
        case "MARK": out += await inside({ mark: true }); break;
        case "SUP": out += await inside({ vert: "superscript" }); break;
        case "SUB": out += await inside({ vert: "subscript" }); break;
        case "BR": out += "<w:r><w:br/></w:r>"; break;
        case "INPUT": {
          const box = node as HTMLInputElement;
          if (box.type === "checkbox") out += run(box.classList.contains("task-in-progress") ? "◪ " : box.hasAttribute("checked") || box.checked ? "☑ " : "☐ ", f);
          break;
        }
        case "IMG": out += await this.image(node as HTMLImageElement, f); break;
        case "A": out += await this.link(node, f); break;
        case "BUTTON": case "STYLE": case "SCRIPT": break;
        default: out += node.tagName.toLowerCase() === "svg" ? await this.drawing(node as unknown as SVGSVGElement) : await inside();
      }
    }
    return out;
  }

  private async link(el: Element, f: Format): Promise<string> {
    const href = el.getAttribute("href") ?? "";
    if (/^(https?|mailto):/i.test(href)) {
      return `<w:hyperlink r:id="${this.relation("hyperlink", href, true)}">${await this.inline(el.childNodes, { ...f, link: true })}</w:hyperlink>`;
    }
    if (href.startsWith("#")) {
      const id = this.fragment(el);
      const name = this.anchors.get(id) ?? this.used.get(id);
      const target = name && [...this.article.querySelectorAll("[id]")].some((e) => e.id === id);
      if (target) return `<w:hyperlink w:anchor="${name}">${await this.inline(el.childNodes, { ...f, link: true })}</w:hyperlink>`;
    }
    // A link to another document leads nowhere from a Word file: its text stays.
    return this.inline(el.childNodes, f);
  }

  private picture(data: Uint8Array, extension: string, width: number, height: number, alt: string): string {
    const scale = Math.min(1, PAGE_WIDTH / width, PAGE_HEIGHT / height);
    const [cx, cy] = [Math.max(1, Math.round(width * scale * EMU)), Math.max(1, Math.round(height * scale * EMU))];
    const name = `image${this.images.length + 1}.${extension}`;
    this.images.push({ name, data });
    const id = ++this.ids;
    const label = `id="${id}" name="${name}" descr="${escape(alt)}"`;
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr ${label}/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr ${label}/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${this.relation("image", "media/" + name)}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }

  private async image(img: HTMLImageElement, f: Format): Promise<string> {
    try {
      const response = await fetch(img.src);
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      try {
        // Measured from the file: one further down the page may not be loaded yet.
        const loaded = new Image();
        loaded.src = url;
        await loaded.decode();
        const [width, height] = [loaded.naturalWidth || img.width || 300, loaded.naturalHeight || img.height || 150];
        const extension = ({ "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif" } as Record<string, string>)[blob.type];
        if (extension) return this.picture(new Uint8Array(await blob.arrayBuffer()), extension, width, height, img.alt);
        // Word does not read the others (WebP, SVG): drawn as PNG.
        const canvas = document.createElement("canvas");
        const scale = blob.type.includes("svg") ? 2 : 1;
        canvas.width = width * scale;
        canvas.height = height * scale;
        canvas.getContext("2d")!.drawImage(loaded, 0, 0, canvas.width, canvas.height);
        const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!png) throw new Error("not drawn");
        return this.picture(new Uint8Array(await png.arrayBuffer()), "png", width, height, img.alt);
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      // A picture from the web is not fetched: it stays as a link to it.
      const src = img.getAttribute("src") ?? "";
      const name = img.alt || (/^https?:/i.test(src) ? src : "");
      if (!name) return "";
      // In a link already (a badge), it is part of that one: links do not nest.
      const web = /^https?:/i.test(src) && !f.link;
      const text = run(`[${name}]`, { ...f, italic: true, link: web || f.link });
      return web ? `<w:hyperlink r:id="${this.relation("hyperlink", src, true)}">${text}</w:hyperlink>` : text;
    }
  }

  private async drawing(svg: SVGSVGElement): Promise<string> {
    try {
      const image = standaloneSvg(svg);
      const dark = svg.closest<HTMLElement>("[data-drawn]")?.dataset.drawn === "dark";
      return this.picture(await svgToPng(image, dark ? "#161e1f" : "#ffffff"), "png", image.width, image.height, "");
    } catch {
      return "";
    }
  }

  /** Blocks and loose inline content between them, in order. */
  async blocks(parent: Element, place: Place) {
    let loose: Node[] = [];
    const flush = async () => {
      const content = await this.inline(loose, place.bold ? { bold: true } : {});
      if (shows(content)) this.paragraph(content, place);
      loose = [];
    };
    for (const node of parent.childNodes) {
      if (node instanceof HTMLElement && (BLOCKS.has(node.tagName) || node.classList.contains("katex-display") || node.classList.contains("embed-title"))) {
        await flush();
        await this.block(node, place);
      } else loose.push(node);
    }
    await flush();
  }

  private async block(el: HTMLElement, place: Place) {
    this.arrive(el);
    if (el.classList.contains("code-copy-btn") || el.classList.contains("diagram-tools")) return;
    if (el.classList.contains("katex-display")) {
      const math = el.querySelector("math");
      if (math) this.paragraph(`<m:oMathPara>${ommlOf(math)}</m:oMathPara>`, place);
      return;
    }
    const heading = /^H([1-6])$/.exec(el.tagName);
    if (heading) {
      this.paragraph(await this.inline(el.childNodes), place, `Heading${heading[1]}`);
      return;
    }
    switch (el.tagName) {
      case "P":
        // A block can stand in a paragraph of the page (an embedded note, a formula), not in one of Word's.
        if ([...el.children].some((c) => BLOCKS.has(c.tagName) || c.classList.contains("katex-display"))) await this.blocks(el, place);
        else this.paragraph(await this.inline(el.childNodes, place.bold ? { bold: true } : {}), place);
        break;
      case "UL": case "OL": await this.list(el, place, 0); break;
      case "PRE": {
        const lines = (el.querySelector("code")?.textContent ?? "").replace(/\n$/, "").split("\n");
        this.paragraph(lines.map((line) => run(line.replace(/\t/g, "    "))).join("<w:r><w:br/></w:r>") || run(" "), place, "CodeBlock");
        break;
      }
      case "HR": this.paragraph(run(" "), place, "", '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="C8CFCA"/></w:pBdr>'); break;
      case "TABLE": await this.table(el as HTMLTableElement); break;
      case "BLOCKQUOTE": await this.blocks(el, { ...place, quote: place.quote + 1 }); break;
      case "DETAILS": await this.blocks(el, el.classList.contains("callout") ? { ...place, quote: place.quote + 1 } : place); break;
      case "SUMMARY": this.paragraph(await this.inline(el.childNodes, { bold: true }), place); break;
      default: {
        const title = el.classList.contains("callout-title") || el.classList.contains("embed-title");
        await this.blocks(el, title ? { ...place, bold: true } : place);
      }
    }
  }

  private async list(el: HTMLElement, place: Place, level: number) {
    const ordered = el.tagName === "OL";
    const number = this.lists.push([ordered, Number(el.getAttribute("start") ?? 1) || 1]);
    const depth = Math.min(level, 8);
    // In a quote, clear of its line.
    const left = place.indent + 360 * (depth + 1) + (place.quote ? 280 : 0);
    for (const item of el.children) {
      if (item.tagName !== "LI") continue;
      this.arrive(item);
      const task = item.classList.contains("task-list-item");
      let first = true;
      let loose: Node[] = [];
      const write = async (nodes: Iterable<Node>) => {
        const content = await this.inline(nodes);
        if (!shows(content)) return;
        const marker = first && !task ? `<w:numPr><w:ilvl w:val="${depth}"/><w:numId w:val="${number}"/></w:numPr>` : "";
        this.paragraph(content, place, place.quote ? "Quote" : "ListParagraph", `${marker}<w:ind w:left="${left}"${first && !task ? ' w:hanging="360"' : ""}/>`);
        first = false;
      };
      const flush = async () => { if (loose.length) await write(loose); loose = []; };
      for (const node of item.childNodes) {
        if (!(node instanceof HTMLElement) || !BLOCKS.has(node.tagName)) { loose.push(node); continue; }
        await flush();
        if (node.tagName === "UL" || node.tagName === "OL") await this.list(node, place, level + 1);
        else if (node.tagName === "P" && ![...node.children].some((c) => BLOCKS.has(c.tagName) || c.classList.contains("katex-display"))) { this.arrive(node); await write(node.childNodes); }
        else await this.block(node, { ...place, indent: left });
      }
      await flush();
    }
  }

  private async table(el: HTMLTableElement) {
    const rows = [...el.rows];
    const columns = Math.max(1, ...rows.map((row) => row.cells.length));
    // Shares of the page as the preview has them; even ones when it is not laid out.
    const widths = Array.from({ length: columns }, (_, i) => rows[0]?.cells[i]?.offsetWidth || 1);
    const total = widths.reduce((a, b) => a + b, 0);
    const twips = widths.map((w) => Math.max(400, Math.round((w / total) * 9026)));
    let xml = `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="5000" w:type="pct"/></w:tblPr><w:tblGrid>${twips.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>`;
    for (const row of rows) {
      const head = row.parentElement?.tagName === "THEAD";
      xml += `<w:tr>${head ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}`;
      for (let i = 0; i < columns; i++) {
        const cell = row.cells[i];
        const align = cell?.style.textAlign;
        const jc = align === "center" || align === "right" ? `<w:jc w:val="${align}"/>` : "";
        const content = cell ? await this.inline(cell.childNodes, head ? { bold: true } : {}) : "";
        xml += `<w:tc><w:tcPr><w:tcW w:w="${twips[i]}" w:type="dxa"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="E4EDE7"/>' : ""}</w:tcPr><w:p><w:pPr><w:pStyle w:val="TableText"/>${jc}</w:pPr>${content}</w:p></w:tc>`;
      }
      xml += "</w:tr>";
    }
    // Without a paragraph between them two tables would become one.
    this.body.push(`${xml}</w:tbl><w:p><w:pPr><w:pStyle w:val="TableText"/></w:pPr></w:p>`);
  }
}

function stylesXml(): string {
  const style = (id: string, name: string, p: string, r: string, based = "Normal", type = "paragraph") =>
    `<w:style w:type="${type}" w:styleId="${id}"${/Code|Table/.test(id) ? ' w:customStyle="1"' : ""}><w:name w:val="${name}"/>${based ? `<w:basedOn w:val="${based}"/>` : ""}${id.startsWith("Heading") ? '<w:next w:val="Normal"/>' : ""}<w:qFormat/>${p ? `<w:pPr>${p}</w:pPr>` : ""}${r ? `<w:rPr>${r}</w:rPr>` : ""}</w:style>`;
  const mono = '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>';
  const shade = '<w:shd w:val="clear" w:color="auto" w:fill="F1F3EF"/>';
  const headings = [36, 28, 24, 22, 21, 21].map((size, i) =>
    style(`Heading${i + 1}`, `heading ${i + 1}`, `<w:keepNext/><w:keepLines/><w:spacing w:before="${i ? 280 : 360}" w:after="${i ? 80 : 140}" w:line="264" w:lineRule="auto"/><w:outlineLvl w:val="${i}"/>`,
      `<w:b/><w:color w:val="1B4F43"/><w:sz w:val="${size}"/>`)).join("");
  const line = '<w:left w:val="single" w:sz="18" w:space="10" w:color="9DBFB2"/>';
  const border = ["top", "left", "bottom", "right", "insideH", "insideV"].map((side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="BFC9C3"/>`).join("");
  return `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft YaHei" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="150" w:line="278" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>`
    + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>'
    + '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>'
    + headings
    + style("ListParagraph", "List Paragraph", '<w:spacing w:after="60"/>', "")
    + style("Quote", "Quote", `<w:pBdr>${line}</w:pBdr><w:ind w:left="280"/>`, '<w:color w:val="46554F"/>')
    + style("CodeBlock", "Code Block", `${shade}<w:spacing w:before="80" w:after="180" w:line="250" w:lineRule="auto"/>`, `${mono}<w:sz w:val="19"/>`)
    + style("TableText", "Table Text", '<w:spacing w:before="40" w:after="40" w:line="252" w:lineRule="auto"/>', "")
    + style("CodeText", "Code Text", "", `${mono}<w:sz w:val="20"/>${shade}`, "", "character")
    + style("Hyperlink", "Hyperlink", "", '<w:color w:val="1F6B8F"/><w:u w:val="single"/>', "", "character")
    + `<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblBorders>${border}</w:tblBorders></w:tblPr></w:style></w:styles>`;
}

function numberingXml(lists: [boolean, number][]): string {
  const levels = (mark: (i: number) => string) => Array.from({ length: 9 }, (_, i) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/>${mark(i)}<w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${360 * (i + 1)}" w:hanging="360"/></w:pPr></w:lvl>`).join("");
  const bullets = levels((i) => `<w:numFmt w:val="bullet"/><w:lvlText w:val="${"•◦▪"[i % 3]}"/>`);
  const numbers = levels((i) => `<w:numFmt w:val="${["decimal", "lowerLetter", "lowerRoman"][i % 3]}"/><w:lvlText w:val="%${i + 1}."/>`);
  const own = lists.map(([ordered, start], i) => `<w:num w:numId="${i + 1}"><w:abstractNumId w:val="${ordered ? 1 : 0}"/>${ordered ? Array.from({ length: 9 }, (_, l) => `<w:lvlOverride w:ilvl="${l}"><w:startOverride w:val="${start}"/></w:lvlOverride>`).join("") : ""}</w:num>`).join("");
  return `${HEAD}<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${bullets}</w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>${numbers}</w:abstractNum>${own}</w:numbering>`;
}

/** The rendered document as the bytes of a .docx file. */
export async function docxExport(article: HTMLElement, title: string): Promise<Uint8Array> {
  const writer = new Writer(article);
  await writer.blocks(article, { quote: 0, indent: 0 });
  const type = (part: string, kind: string) => `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-${kind}+xml"/>`;
  const relation = (id: string, kind: string, target: string) => `<Relationship Id="${id}" Type="${kind}" Target="${target}"/>`;
  const relations = (inner: string) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${inner}</Relationships>`;
  return zip([
    { name: "[Content_Types].xml", data: `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/>${type("word/document.xml", "officedocument.wordprocessingml.document.main")}${type("word/styles.xml", "officedocument.wordprocessingml.styles")}${type("word/numbering.xml", "officedocument.wordprocessingml.numbering")}${type("docProps/core.xml", "package.core-properties")}</Types>` },
    { name: "_rels/.rels", data: relations(relation("rId1", `${REL}/officeDocument`, "word/document.xml") + relation("rId2", "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml")) },
    { name: "docProps/core.xml", data: `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escape(title)}</dc:title></cp:coreProperties>` },
    { name: "word/document.xml", data: `${HEAD}<w:document ${NS}><w:body>${writer.body.join("") || "<w:p/>"}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>` },
    { name: "word/styles.xml", data: stylesXml() },
    { name: "word/numbering.xml", data: numberingXml(writer.lists) },
    { name: "word/_rels/document.xml.rels", data: relations(relation("rId1", `${REL}/styles`, "styles.xml") + relation("rId2", `${REL}/numbering`, "numbering.xml") + writer.relations.join("")) },
    ...writer.images.map((image) => ({ name: `word/media/${image.name}`, data: image.data })),
  ]);
}
