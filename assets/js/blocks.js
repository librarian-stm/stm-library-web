const STM_STYLE_MAP = {
  normal: "font-normal not-italic",
  bold: "font-bold not-italic",
  italic: "italic font-normal",
  callout: "p-3.5 rounded-xl bg-[#FDF8EE] border-l-4 border-stm font-medium shadow-2xs"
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
      return `<p class="${st} ${sz} ${co} ${al} leading-[1.75] ${extraClass}">${txt}</p>`;
    }).filter(Boolean).join("");
  }
  if (fallbackText) {
    return fallbackText.split(/\n\s*\n/).filter(Boolean).map(c =>
      `<p class="text-sm text-stone-700 leading-[1.75] ${extraClass}">${c.trim()}</p>`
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

function stmRenderLogo(containerId, logoImage) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const fallbackHtml = `<span class="w-10 h-10 rounded-xl bg-gradient-to-br from-stm to-stm-dark text-white font-serif font-bold flex items-center justify-center text-sm shadow-sm ring-1 ring-stm/20">STM</span>`;
  if (logoImage && logoImage.trim()) {
    const safeSrc = logoImage.trim().replace(/"/g, "&quot;");
    el.innerHTML = `<img src="${safeSrc}" alt="STM Library Logo" class="h-10 w-auto max-w-[150px] object-contain rounded-md" onerror="this.parentElement.innerHTML='<span class=\'w-10 h-10 rounded-xl bg-gradient-to-br from-stm to-stm-dark text-white font-serif font-bold flex items-center justify-center text-sm shadow-sm\'>STM</span>'" />`;
  } else {
    el.innerHTML = fallbackHtml;
  }
}
