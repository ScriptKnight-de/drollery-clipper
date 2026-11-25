// Reads the page when the popup opens. The popup hands this function to scripting.executeScript, which runs it inside the page
// (on demand, never on its own) and returns what it returns. It must stay self-contained: only the page's own globals are
// available there, no imports and nothing from this file.
export function scanPage() {
  const abs = (u) => { if (!u) return ""; try { return new URL(u, location.href).href; } catch { return ""; } };
  const web = (u) => /^https?:\/\//i.test(u);
  const seen = new Set(), media = [];
  const add = (item) => {
    if (!item.url || seen.has(item.url)) return;
    seen.add(item.url);
    media.push(item);
  };
  const area = (el) => { const r = el.getBoundingClientRect(); return Math.round(r.width * r.height); };

  for (const el of document.images) {
    const url = abs(el.currentSrc || el.src);
    const w = el.naturalWidth, h = el.naturalHeight;
    if (!web(url) || w < 48 || h < 48) continue;                       // icons and tracking pixels are not worth clipping
    add({ kind: "image", url, w, h, alt: (el.alt || "").slice(0, 120), shown: area(el) });
  }
  for (const el of document.querySelectorAll("video")) {
    const src = abs(el.currentSrc || el.src || el.querySelector("source")?.src || "");
    const poster = abs(el.poster || "");
    if (web(src)) add({ kind: "video", url: src, poster: web(poster) ? poster : "", w: el.videoWidth, h: el.videoHeight, shown: area(el) });
    else if (el.currentSrc.startsWith("blob:")) add({ kind: "video", url: location.href, poster: web(poster) ? poster : "", w: el.videoWidth, h: el.videoHeight, shown: area(el), streaming: true });
  }
  for (const el of document.querySelectorAll("audio")) {
    const src = abs(el.currentSrc || el.src || el.querySelector("source")?.src || "");
    if (web(src)) add({ kind: "audio", url: src, shown: area(el) });
  }
  for (const sel of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    const url = abs(document.querySelector(sel)?.content || "");
    if (web(url)) add({ kind: "image", url, alt: (globalThis.browser ?? globalThis.chrome)?.i18n?.getMessage?.("pageImage") || "Page image", shown: 0, og: true });
  }
  media.sort((a, b) => (b.shown || 0) - (a.shown || 0));

  const meta = (sel) => document.querySelector(sel)?.content?.trim() || "";
  return {
    url: location.href,
    title: document.title || "",
    description: meta('meta[property="og:description"]') || meta('meta[name="description"]'),
    selection: String(getSelection() || "").trim().slice(0, 5000),
    media: media.slice(0, 60),
  };
}
