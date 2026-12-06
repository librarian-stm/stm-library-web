const STM_STYLE_MAP = {
  normal: "font-normal not-italic",
  bold: "font-bold not-italic",
  italic: "italic font-normal",
  callout: "p-4 rounded-xl bg-[#FDF8EE] border-l-4 border-stm font-medium shadow-2xs"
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

// WordPress-like Gutenberg Block Renderer
function stmRenderBlocks(blocks, lang) {
  if (!Array.isArray(blocks) || blocks.length === 0) return "";
  return blocks.map(b => {
    const type = b.block_type || "paragraph";
    const txt = stmPickLang(b, "text", lang);
    const al = STM_ALIGN_MAP[b.align] || STM_ALIGN_MAP.left;
    const co = STM_COLOR_MAP[b.color] || STM_COLOR_MAP.default;
    const sz = STM_SIZE_MAP[b.size] || STM_SIZE_MAP.normal;
    const st = STM_STYLE_MAP[b.style] || STM_STYLE_MAP.normal;

    if (type === "divider") {
      return `<hr class="my-6 border-line" />`;
    }
    if (type === "heading") {
      if (!txt) return "";
      const hSize = b.size === "xl" ? "text-2xl md:text-3xl" : (b.size === "sm" ? "text-base" : "text-lg md:text-xl");
      const hColor = b.color === "default" ? "text-stm" : co;
      return `<h2 class="font-serif font-bold ${hSize} ${hColor} ${al} pt-3 pb-1 border-b border-parchment">${txt}</h2>`;
    }
    if (type === "image") {
      if (!b.image) return "";
      const safeImg = b.image.replace(/"/g, "&quot;");
      return `<figure class="my-4 ${al === "text-center" ? "mx-auto text-center" : ""}">
        <img src="${safeImg}" alt="${txt.replace(/"/g, "&quot;")}" class="rounded-xl border border-line shadow-sm max-h-[480px] object-contain ${al === "text-center" ? "mx-auto" : ""}" />
        ${txt ? `<figcaption class="mt-2 text-xs text-stone-500 ${al}">${txt}</figcaption>` : ""}
      </figure>`;
    }
    if (type === "button") {
      if (!txt || !b.url) return "";
      const isSecondary = b.color === "muted";
      const btnCls = isSecondary
        ? "bg-parchment text-stone-800 border border-line hover:border-stm"
        : (b.color === "gold" ? "bg-gold text-white hover:opacity-90" : "bg-stm text-white hover:bg-stm-dark");
      return `<div class="pt-2 ${al}">
        <a href="${b.url}" ${b.external !== false ? 'target="_blank" rel="noopener"' : ''} class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm shadow-2xs transition ${btnCls}">
          <span>${txt}</span>${b.external !== false ? '<span>↗</span>' : ''}
        </a>
      </div>`;
    }
    // Default: paragraph / callout
    if (!txt) return "";
    return `<p class="${st} ${sz} ${co} ${al} leading-[1.8]">${txt}</p>`;
  }).filter(Boolean).join("");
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

function stmRenderDynamicMenus(menusData, lang) {
  if (!menusData || !Array.isArray(menusData.header_links)) return;
  const links = menusData.header_links.filter(l => l.active !== false);
  const currentPath = window.location.pathname + window.location.search;

  const desktopNav = document.getElementById("desktop-nav");
  if (desktopNav && links.length > 0) {
    desktopNav.innerHTML = links.map(l => {
      const label = stmPickLang(l, "label", lang);
      const isMatch = currentPath === l.url || (l.url === "/index.html" && (window.location.pathname === "/" || window.location.pathname.endsWith("/index.html")));
      const cls = isMatch
        ? "text-stm font-semibold border-b-2 border-stm py-5 -mb-px"
        : "hover:text-stm py-5 border-b-2 border-transparent hover:border-stm/30 transition";
      return `<a href="${l.url}" ${l.external ? 'target="_blank" rel="noopener"' : ''} class="${cls}">${label}</a>`;
    }).join("");
  }

  const mobileNav = document.getElementById("mobile-nav");
  if (mobileNav && links.length > 0) {
    mobileNav.innerHTML = links.slice(0, 6).map(l => {
      const label = stmPickLang(l, "label", lang);
      const isMatch = currentPath === l.url || (l.url === "/index.html" && (window.location.pathname === "/" || window.location.pathname.endsWith("/index.html")));
      const cls = isMatch ? "text-stm font-bold flex flex-col items-center" : "text-stone-600 flex flex-col items-center";
      return `<a href="${l.url}" ${l.external ? 'target="_blank" rel="noopener"' : ''} class="${cls}"><span>${l.icon || '📄'}</span><span>${label}</span></a>`;
    }).join("");
  }
}
