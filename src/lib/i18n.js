// Words for people, in the language of the browser (English and German ship in _locales/). The browser picks the language itself;
// anything it has no message for falls back to English (default_locale in the manifest).
import { ext } from "./ext.js";

let fallback = null;       // only the tests set this: the English messages, because there is no browser to ask in Node

export function useMessages(messages) { fallback = messages; }

/** The text for a message key; `subs` fill $1, $2 … (the placeholders of the message). */
export function t(key, ...subs) {
  const text = ext?.i18n?.getMessage?.(key, subs.map(String));
  if (text) return text;
  const m = fallback?.[key];
  if (!m) return key;
  return m.message.replace(/\$([A-Za-z0-9_@]+)\$/g, (all, name) => {
    const p = m.placeholders?.[name.toLowerCase()];
    const n = p && /^\$(\d)$/.exec(p.content);
    return n ? String(subs[Number(n[1]) - 1] ?? "") : all;
  });
}

/** A message with <b> and <i> in it, as elements (no innerHTML: only these two tags are known, everything else stays text). */
export function richText(el, message) {
  el.replaceChildren();
  for (const part of message.split(/(<(?:b|i)>.*?<\/(?:b|i)>)/g)) {
    const tag = /^<(b|i)>(.*)<\/\1>$/.exec(part);
    if (tag) { const e = document.createElement(tag[1]); e.textContent = tag[2]; el.append(e); } else if (part) el.append(part);
  }
}

/** Fill a page from its data-i18n attributes. data-i18n = text, data-i18n-rich = text with <b>/<i>, data-i18n-<attribute> = an attribute. */
export function translatePage(root = document) {
  document.documentElement.lang = ext?.i18n?.getUILanguage?.().split("-")[0] || "en";
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll("[data-i18n-rich]")) richText(el, t(el.dataset.i18nRich));
  for (const attr of ["placeholder", "title", "aria-label"]) {
    for (const el of root.querySelectorAll(`[data-i18n-${attr}]`)) el.setAttribute(attr, t(el.getAttribute(`data-i18n-${attr}`)));
  }
  document.title = t(document.documentElement.dataset.titleKey || "extName");
}
