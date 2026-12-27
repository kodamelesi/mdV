/** MathML, as KaTeX writes it, as Word's own equations (OMML). */

const LARGE = /^[∑∏∐∫∬∭∮⋃⋂⨁⨂⨀⋁⋀⨆]$/;
const ACCENTS: Record<string, string> = { "^": "\u0302", "ˆ": "\u0302", "~": "\u0303", "˜": "\u0303", "ˉ": "\u0304", "¯": "\u0304", "‾": "\u0304", "→": "\u20d7", "⃗": "\u20d7", "˙": "\u0307", "¨": "\u0308", "ˇ": "\u030c" };

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const run = (text: string, upright: boolean) =>
  text ? `<m:r>${upright ? '<m:rPr><m:sty m:val="p"/></m:rPr>' : ""}<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">${escape(text)}</m:t></m:r>` : "";
const part = (name: string, inner: string) => `<m:${name}>${inner}</m:${name}>`;
const textOf = (el: Element | undefined) => (el?.textContent ?? "").replace(/[\u2061-\u2064\u200b]/g, "").trim();

/** An operator that takes what follows it: a sum, an integral. */
function largeOperator(el: Element): string | null {
  if (!/^(munderover|munder|mover|msubsup|msub|msup|mo)$/.test(el.localName)) return null;
  const base = el.localName === "mo" ? el : el.children[0];
  const sign = textOf(base);
  return LARGE.test(sign) ? sign : null;
}

function row(nodes: Element[]): string {
  let out = "";
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    const sign = largeOperator(el);
    if (sign) {
      const kind = el.localName;
      const beside = kind.startsWith("ms") || /^[∫∬∭∮]$/.test(sign);
      const [, a, b] = [...el.children];
      const sub = kind === "mover" || kind === "msup" || kind === "mo" ? undefined : a;
      const sup = kind === "mover" || kind === "msup" ? a : b;
      // Spaces between the sign and what it is of are left out.
      let next = i + 1;
      while (nodes[next]?.localName === "mspace") next++;
      const body = nodes[next] && !largeOperator(nodes[next]) ? convert(nodes[next]) : nodes[next] ? row(nodes.slice(next)) : "";
      out += part("nary", `<m:naryPr><m:chr m:val="${sign}"/><m:limLoc m:val="${beside ? "subSup" : "undOvr"}"/>${sub ? "" : '<m:subHide m:val="1"/>'}${sup ? "" : '<m:supHide m:val="1"/>'}</m:naryPr>`
        + part("sub", sub ? convert(sub) : "") + part("sup", sup ? convert(sup) : "") + part("e", body || run("\u200b", true)));
      if (nodes[next] && largeOperator(nodes[next])) return out;
      i = nodes[next] ? next : i;
      continue;
    }
    out += convert(el);
  }
  return out;
}

function convert(el: Element): string {
  const kids = [...el.children];
  const at = (i: number) => (kids[i] ? convert(kids[i]) : "");
  switch (el.localName) {
    case "mi": {
      const text = textOf(el);
      return run(text, el.getAttribute("mathvariant") === "normal" || [...text].length > 1);
    }
    case "mn": case "mo": return run(textOf(el), true);
    case "mtext": case "ms": return run((el.textContent ?? "").replace(/\u00a0/g, " "), true);
    case "mspace": return parseFloat(el.getAttribute("width") ?? "0") > 0.1 ? run(" ", true) : "";
    case "annotation": case "mphantom": return "";
    case "semantics": return at(0);
    case "mfrac": return part("f", `${el.getAttribute("linethickness") === "0px" ? '<m:fPr><m:type m:val="noBar"/></m:fPr>' : ""}${part("num", at(0))}${part("den", at(1))}`);
    case "msqrt": return part("rad", `<m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/>${part("e", row(kids))}`);
    case "mroot": return part("rad", part("deg", at(1)) + part("e", at(0)));
    case "msup": return part("sSup", part("e", at(0)) + part("sup", at(1)));
    case "msub": return part("sSub", part("e", at(0)) + part("sub", at(1)));
    case "msubsup": return part("sSubSup", part("e", at(0)) + part("sub", at(1)) + part("sup", at(2)));
    case "mover": {
      const accent = ACCENTS[textOf(kids[1])];
      if (accent) return part("acc", `<m:accPr><m:chr m:val="${accent}"/></m:accPr>${part("e", at(0))}`);
      return part("limUpp", part("e", at(0)) + part("lim", at(1)));
    }
    case "munder": return part("limLow", part("e", at(0)) + part("lim", at(1)));
    case "munderover": return part("limLow", part("e", part("limUpp", part("e", at(0)) + part("lim", at(2)))) + part("lim", at(1)));
    case "mtable": {
      const rows = kids.filter((k) => k.localName === "mtr" || k.localName === "mlabeledtr");
      const columns = Math.max(1, ...rows.map((r) => r.children.length));
      const cells = rows.map((r) => part("mr", Array.from({ length: columns }, (_, i) => part("e", r.children[i] ? convert(r.children[i]) : "")).join("")));
      return part("m", `<m:mPr><m:mcs><m:mc><m:mcPr><m:count m:val="${columns}"/><m:mcJc m:val="center"/></m:mcPr></m:mc></m:mcs></m:mPr>${cells.join("")}`);
    }
    default: {
      // Brackets that grow with what is between them.
      const [first, last] = [kids[0], kids[kids.length - 1]];
      const fence = (k?: Element) => k?.localName === "mo" && k.getAttribute("fence") === "true";
      if (kids.length > 2 && fence(first) && fence(last)) {
        return part("d", `<m:dPr><m:begChr m:val="${escape(textOf(first))}"/><m:endChr m:val="${escape(textOf(last))}"/></m:dPr>${part("e", row(kids.slice(1, -1)))}`);
      }
      return row(kids);
    }
  }
}

/** The `<m:oMath>` for a `<math>` element. */
export function ommlOf(math: Element): string {
  return part("oMath", row([...math.children]));
}
