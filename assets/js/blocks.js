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

function stmEscapeAttr(str) {
  return String(str || "").replace(/"/g, "&quot;");
}

function stmFormatInline(str) {
  if (!str) return "";
  let out = String(str).trim();

  // 若 markdown 編輯器存出的是完整 <p>...</p>，先剝除最外層單一 <p> 包裹避免雙層段落
  const singlePMatch = out.match(/^<p>([\s\S]*)<\/p>$/i);
  if (singlePMatch && !/<p[\s>]/i.test(singlePMatch[1])) {
    out = singlePMatch[1];
  }

  // 1. 將 Markdown 連結 [文字](網址) 轉成可點擊超連結
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+|\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-stm font-semibold underline underline-offset-2 hover:text-stm-dark">$1</a>'
  );

  // 2. 若內容已有 HTML <a> 標籤，補上新視窗與樣式（不影響既有屬性）
  out = out.replace(
    /<a\s+([^>]*?)href=["'](https?:\/\/[^"']+|\/[^"']+)["']([^>]*)>/gi,
    (match, before, href, after) => {
      const hasTarget = /target=/i.test(before + after);
      const hasRel = /rel=/i.test(before + after);
      const hasClass = /class=/i.test(before + after);
      const targetAttr = (!hasTarget && /^https?:\/\//i.test(href)) ? ' target="_blank"' : "";
      const relAttr = (!hasRel && /^https?:\/\//i.test(href)) ? ' rel="noopener noreferrer"' : "";
      const clsAttr = hasClass
        ? ""
        : ' class="text-stm font-semibold underline underline-offset-2 hover:text-stm-dark"';
      return `<a ${before}href="${href}"${after}${targetAttr}${relAttr}${clsAttr}>`;
    }
  );

  // 3. 處理粗體、斜體與換行
  out = out
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\r?\n/g, "<br />");

  return out;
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
      return `<p class="${st}${sz} ${co}${al} leading-[1.75] ${extraClass}">${stmFormatInline(txt)}</p>`;
    }).filter(Boolean).join("");
  }
  if (fallbackText) {
    return fallbackText.split(/\n\s*\n/).filter(Boolean).map(c =>
      `<p class="text-sm text-stone-700 leading-[1.75] ${extraClass}">${stmFormatInline(c.trim())}</p>`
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

function stmRenderBlocks(blocks, lang) {
  if (!Array.isArray(blocks) || blocks.length === 0) return "";
  return blocks.map(b => {
    const type = b.block_type || "paragraph";
    const txt = stmPickLang(b, "text", lang);
    const al = STM_ALIGN_MAP[b.align] || STM_ALIGN_MAP.left;
    const co = STM_COLOR_MAP[b.color] || STM_COLOR_MAP.default;
    const sz = STM_SIZE_MAP[b.size] || STM_SIZE_MAP.normal;
    const st = STM_STYLE_MAP[b.style] || STM_STYLE_MAP.normal;

    if (type === "divider") return `<hr class="my-6 border-line" />`;
    if (type === "heading") {
      if (!txt) return "";
      const hSize = b.size === "xl" ? "text-2xl md:text-3xl" : (b.size === "sm" ? "text-base" : "text-lg md:text-xl");
      const hColor = b.color === "default" ? "text-stm" : co;
      return `<h2 class="font-serif font-bold ${hSize} ${hColor}${al} pt-3 pb-1 border-b border-parchment">${stmFormatInline(txt)}</h2>`;
    }
    if (type === "image") {
      if (!b.image) return "";
      const safeImg = stmEscapeAttr(b.image);
      const safeAlt = stmEscapeAttr(txt);
      return `<figure class="my-4 ${al === "text-center" ? "mx-auto text-center" : ""}">
        <img src="${safeImg}" alt="${safeAlt}" class="rounded-xl border border-line shadow-sm max-h-[480px] object-contain ${al === "text-center" ? "mx-auto" : ""}" />
        ${txt ? `<figcaption class="mt-2 text-xs text-stone-500 ${al}">${stmFormatInline(txt)}</figcaption>` : ""}
      </figure>`;
    }
    if (type === "button") {
      if (!txt || !b.url) return "";
      const isSecondary = b.color === "muted";
      const btnCls = isSecondary
        ? "bg-parchment text-stone-800 border border-line hover:border-stm"
        : (b.color === "gold" ? "bg-gold text-white hover:opacity-90" : "bg-stm text-white hover:bg-stm-dark");
      return `<div class="pt-2 ${al}">
        <a href="${stmEscapeAttr(b.url)}" ${b.external !== false ? 'target="_blank" rel="noopener"' : ''} class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm shadow-2xs transition ${btnCls}">
          <span>${stmFormatInline(txt)}</span>${b.external !== false ? '<span>↗</span>' : ''}
        </a>
      </div>`;
    }
    if (!txt) return "";
    return `<p class="${st} ${sz}${co} ${al} leading-[1.8]">${stmFormatInline(txt)}</p>`;
  }).filter(Boolean).join("");
}

/**
 * 包裝長文區塊，讓卡片說明在超過 maxHeight 時預設折疊並提供展開/收合按鈕
 */
function stmCollapsibleWrap(innerHtml, maxHeight = 160, lang = "en") {
  if (!innerHtml) return "";
  const labels = {
    zh: { more: "展開全文", less: "收合內容" },
    ms: { more: "Baca lagi", less: "Kurangkan" },
    en: { more: "Read more", less: "Show less" }
  };
  const pair = labels[lang] || labels.en;

  return `
    <div class="stm-collapsible-wrap">
      <div class="stm-collapsible-body space-y-2" data-collapsible-body data-collapsed-height="${maxHeight}">
        ${innerHtml}
      </div>
      <button type="button"
        class="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-stm hover:text-stm-dark underline underline-offset-2 cursor-pointer"
        data-collapsible-toggle
        data-more-label="${stmEscapeAttr(pair.more)}"
        data-less-label="${stmEscapeAttr(pair.less)}"
        style="display:none;">
        ${pair.more}
      </button>
    </div>
  `;
}

function stmBindReadMore(root = document) {
  const blocks = root.querySelectorAll("[data-collapsible-body]");
  blocks.forEach((body) => {
    const toggleBtn = body.parentElement?.querySelector("[data-collapsible-toggle]");
    if (!toggleBtn) return;

    const collapsedMaxHeight = Number(body.dataset.collapsedHeight || 160);
    body.classList.remove("is-expanded");
    body.style.maxHeight = "";

    const needsCollapse = body.scrollHeight > collapsedMaxHeight + 16;
    if (!needsCollapse) {
      body.classList.add("is-expanded");
      body.style.maxHeight = "";
      toggleBtn.style.display = "none";
      return;
    }

    toggleBtn.style.display = "inline-flex";
    body.style.maxHeight = `${collapsedMaxHeight}px`;
    toggleBtn.textContent = toggleBtn.dataset.moreLabel || "Read more";
    toggleBtn.setAttribute("aria-expanded", "false");

    toggleBtn.onclick = () => {
      const expanded = body.classList.toggle("is-expanded");
      if (expanded) {
        body.style.maxHeight = `${body.scrollHeight}px`; toggleBtn.textContent = toggleBtn.dataset.lessLabel \vert{}\vert{} "Show less"; toggleBtn.setAttribute("aria-expanded", "true"); } else { body.style.maxHeight = `${collapsedMaxHeight}px`;
        toggleBtn.textContent = toggleBtn.dataset.moreLabel || "Read more";
        toggleBtn.setAttribute("aria-expanded", "false");
      }
    };
  });
}

function stmRenderLogo(containerId, logoImage) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const fallbackHtml = `<span class="w-10 h-10 rounded-xl bg-gradient-to-br from-stm to-stm-dark text-white font-serif font-bold flex items-center justify-center text-sm shadow-sm ring-1 ring-stm/20">STM</span>`;
  if (logoImage && logoImage.trim()) {
    const safeSrc = stmEscapeAttr(logoImage.trim());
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
      return `<a href="${stmEscapeAttr(l.url)}" ${l.external ? 'target="_blank" rel="noopener"' : ''} class="${cls}">${label}</a>`;
    }).join("");
  }

  const mobileNav = document.getElementById("mobile-nav");
  if (mobileNav && links.length > 0) {
    mobileNav.innerHTML = links.slice(0, 6).map(l => {
      const label = stmPickLang(l, "label", lang);
      const isMatch = currentPath === l.url || (l.url === "/index.html" && (window.location.pathname === "/" || window.location.pathname.endsWith("/index.html")));
      const cls = isMatch ? "text-stm font-bold flex flex-col items-center" : "text-stone-600 flex flex-col items-center";
      return `<a href="${stmEscapeAttr(l.url)}" ${l.external ? 'target="_blank" rel="noopener"' : ''} class
