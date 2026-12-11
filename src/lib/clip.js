// Small pure helpers, shared by the popup, the background script and the tests. Nothing in here touches the browser.
import { t } from "./i18n.js";
import { videoId, videoUrl } from "./youtube.js";

/**
 * The address of the Drollery server as the user typed it, made tidy. Returns { ok, url, origin } or { ok: false, error }.
 * The API key and the clips travel to it, so it has to be https; plain http is only for a server in your own network. An address
 * typed without either gets https, or http when it is clearly local.
 */
export function normalizeServer(input) {
  let text = String(input ?? "").trim();
  if (!text) return { ok: false, error: t("errNoServer") };
  const typed = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  let u;
  try {
    u = new URL(typed ? text : "http://" + text);
    if (!typed && !isLocalHost(u.hostname)) u = new URL("https://" + text);
  } catch { return { ok: false, error: t("errNotAddress") }; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, error: t("errScheme") };
  if (u.username || u.password) return { ok: false, error: t("errCreds") };
  if (u.protocol === "http:" && !isLocalHost(u.hostname)) return { ok: false, error: t("errNeedHttps"), needsHttps: true };
  const path = u.pathname.replace(/\/+$/, "");
  return { ok: true, url: u.origin + path, origin: u.origin };
}

/** True for a name or address that only means something inside your own network (or on this computer). `host` as URL.hostname gives it. */
export function isLocalHost(host) {
  const h = String(host).toLowerCase().replace(/\.$/, "");
  if (h.startsWith("[")) return /^\[(::1\]$|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/.test(h);          // loopback, unique local, link local
  const ip = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(h);
  if (ip) {
    const a = Number(ip[1]), b = Number(ip[2]);
    return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127);          // the last: shared space, which Tailscale uses
  }
  return !h.includes(".") || /\.(localhost|local|lan|internal|home\.arpa|fritz\.box)$/.test(h);
}

/** Tags the way Drollery writes them: no #, lower case, no repeats. Commas, spaces and line breaks separate them. */
export function parseTags(text) {
  const out = [];
  for (const raw of String(text ?? "").split(/[\s,;]+/)) {
    const tag = raw.replace(/^#+/, "").trim().toLowerCase().slice(0, 60);
    if (tag && !out.includes(tag)) out.push(tag);
    if (out.length >= 50) break;
  }
  return out;
}

export function addTag(list, raw) {
  return parseTags([...list, raw].join(" "));
}

/** Cut a text to n characters, ending with an ellipsis. */
export function truncate(text, n) {
  const s = String(text ?? "");
  return s.length <= n ? s : s.slice(0, Math.max(0, n - 1)).trimEnd() + "…";
}

const MIME_EXT = {
  "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/avif": "avif", "image/bmp": "bmp",
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/x-matroska": "mkv", "video/ogg": "ogv",
  "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/wav": "wav", "audio/x-wav": "wav", "audio/flac": "flac", "audio/webm": "weba", "audio/aac": "aac", "audio/opus": "opus",
};
const KNOWN_EXT = new Set(Object.values(MIME_EXT).concat(["jpeg", "mov", "m4v", "opus", "oga"]));

/** A file name for something fetched from `url` whose type is `mime`: the name in the address when it has a usable one, else a made-up one. */
export function filenameFor(url, mime = "", fallback = "clip") {
  const type = String(mime).split(";")[0].trim().toLowerCase();
  let name = "";
  try { name = decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() ?? ""); } catch { /* not an address */ }
  name = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().slice(0, 100);
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  if (name && KNOWN_EXT.has(ext)) return name;
  const want = MIME_EXT[type] ?? "";
  const base = (dot > 0 ? name.slice(0, dot) : name) || fallback;
  return want ? `${base}.${want}` : base;
}

/** image | video | audio | other, from a mime type. */
export function kindOfMime(mime) {
  const t = String(mime).split("/")[0].toLowerCase();
  return t === "image" || t === "video" || t === "audio" ? t : "other";
}

/** The page's host without "www.", for showing where something came from. */
export function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

/** Description for a clip: the text itself (if any), then where it came from. */
export function describe({ text = "", pageUrl = "", pageTitle = "", includeSource = true }) {
  const parts = [];
  if (text.trim()) parts.push(text.trim());
  if (includeSource && /^https?:\/\//i.test(pageUrl)) parts.push(`${t("sourceLabel")}: ${pageTitle ? pageTitle + " – " : ""}${pageUrl}`);
  return truncate(parts.join("\n\n"), 2000);
}

/** A title for a clip when the user did not give one. */
export function guessTitle({ title = "", pageTitle = "", url = "", text = "" }) {
  const t = (title || "").trim();
  if (t) return truncate(t, 120);
  if (text.trim()) return truncate(text.trim().replace(/\s+/g, " "), 80);
  if (pageTitle.trim()) return truncate(pageTitle.trim(), 120);
  return hostOf(url);
}

/** Break `text` into lines that each fit `maxWidth` according to `measure(string) -> width`. Long words are cut. */
export function wrapLines(measure, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text).replace(/\r/g, "").split("\n")) {
    if (!paragraph.trim()) { lines.push(""); continue; }
    let line = "";
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      while (measure(word) > maxWidth) {                         // a word wider than the line: cut it where it still fits
        let cut = word.length - 1;
        while (cut > 1 && measure(word.slice(0, cut)) > maxWidth) cut--;
        if (line) { lines.push(line); line = ""; }
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      const next = line ? line + " " + word : word;
      if (line && measure(next) > maxWidth) { lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line);
  }
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** Turn what Drollery answered into words for people. */
export function explainError(status, serverText = "") {
  if (status === 401) return t("err401");
  if (status === 413) return t("err413");
  if (status === 415) return t("err415");
  if (status === 422) return serverText && serverText.length < 160 ? serverText : t("err422");
  if (status === 503) return t("err503");
  if (status >= 500) return t("err500");
  return t("errOther", status);
}

/**
 * The YouTube video a right-click means, or "". Without this a click on a thumbnail saves the thumbnail picture, and a click
 * on an embedded player saves the page around it.
 */
function clickedVideo(info, pageUrl) {
  if (videoUrl(info.linkUrl)) return videoUrl(info.linkUrl);               // a thumbnail or a link to a video
  if (videoUrl(info.frameUrl)) return videoUrl(info.frameUrl);             // a player embedded in another page
  const here = videoId(pageUrl);
  if (!here || info.linkUrl || info.selectionText?.trim()) return "";
  const still = info.mediaType === "image" && !String(info.srcUrl).includes(`/${here}/`);          // some other picture on the page
  return still ? "" : videoUrl(pageUrl);
}

/** What a right-click was on: a YouTube video first, then media beats a link, a link beats a selection, a selection beats the page. */
export function draftFromMenu(info, tab) {
  const base = { pageUrl: tab?.url ?? info.pageUrl ?? "", pageTitle: tab?.title ?? "" };
  const video = clickedVideo(info, info.pageUrl ?? base.pageUrl);
  if (video) {
    const title = info.linkUrl ? info.linkText ?? "" : videoId(base.pageUrl) ? base.pageTitle : "";
    return { kind: "link", url: video, pageUrl: video, pageTitle: title };
  }
  if (info.srcUrl && /^https?:/i.test(info.srcUrl) && ["image", "video", "audio"].includes(info.mediaType)) return { kind: "media", url: info.srcUrl, mediaKind: info.mediaType, ...base };
  if (info.linkUrl) return { kind: "link", url: info.linkUrl, ...base, pageUrl: info.linkUrl, pageTitle: info.linkText ?? "" };
  if (info.selectionText?.trim()) return { kind: "text", text: info.selectionText.trim(), ...base };
  return { kind: "link", url: info.pageUrl ?? base.pageUrl, ...base, pageUrl: info.pageUrl ?? base.pageUrl };
}
