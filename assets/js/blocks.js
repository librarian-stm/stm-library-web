const STM_STYLE_MAP = {
  normal: "font-normal not-italic",
  bold: "font-bold not-italic",
  italic: "italic font-normal",
  callout: "p-3 rounded-lg bg-amber-50/80 border-l-4 border-stm font-medium"
};
const STM_SIZE_MAP = {
  sm: "text-xs",
  normal: "text-sm",
  lg: "text-base md:text-lg",
  xl: "text-lg md:text-xl"
};
const STM_COLOR_MAP = {
  default: "text-stone-700",
  stm: "text-stm",
  gold: "text-gold",
  muted: "text-stone-500"
};
const STM_ALIGN_MAP = {
  left: "text-left",
  center: "text-center"
};

function stmPickLang(obj, base, lang) {
  return (obj && (obj[base + "_" + lang] || obj[base + "_en"])) || "";
}

function stmRenderParagraphs(paragraphs, lang, fallbackText = "", extraClass = "") {
  if (Array.isArray(paragraphs) && paragraphs.length > 0) {
    return paragraphs.map(p => {
      const txt = stmPickLang(p, "text", lang);
      if (!txt) return "";
      const st = STM_STYLE_MAP[p.style] || STM_STYLE_MAP.normal;
      const sz = STM_SIZE_MAP[p.size] || STM_SIZE_MAP.normal;
      const co = STM_COLOR_MAP[p.color] || STM_COLOR_MAP.default;
      const al = STM_ALIGN_MAP[p.align] || STM_ALIGN_MAP.left;
      return `<p class="${st} ${sz} ${co} ${al} leading-relaxed ${extraClass}">${txt}</p>`;
    }).filter(Boolean).join("");
  }
  if (fallbackText) {
    return fallbackText.split(/\n\s*\n/).filter(Boolean).map(c =>
      `<p class="text-sm text-stone-700 leading-relaxed ${extraClass}">${c.trim()}</p>`
    ).join("");
  }
  return "";
}

function stmPlainParagraphs(paragraphs, lang, fallbackText = "") {
  if (Array.isArray(paragraphs) && paragraphs.length > 0) {
    return paragraphs.map(p => stmPickLang(p, "text", lang)).filter(Boolean).join(" ");
  }
  return fallbackText || "";
}
