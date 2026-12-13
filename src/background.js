// Menus, one-click saving, and the screenshot steps that must go on after the popup has closed.
import { ext } from "./lib/ext.js";
import * as settings from "./lib/settings.js";
import { Drollery } from "./lib/api.js";
import { sendClip } from "./lib/send.js";
import { draftFromMenu } from "./lib/clip.js";
import { t } from "./lib/i18n.js";
import { createUnfinished } from "./lib/unfinished.js";
import { cleanUp } from "./lib/cleanup.js";
import { captureFullPage, toDataUrl } from "./lib/fullshot.js";
import { playlistId } from "./lib/youtube.js";
import { playlistDrafts } from "./lib/batch.js";
import { createBatchJob } from "./lib/batchjob.js";
import { scanPlaylist } from "./content/playlist.js";

const MENU_NOW = "drollery-now", MENU_MORE = "drollery-more", MENU_ROOT = "drollery", MENU_LIST = "drollery-playlist";
const ALL = ["page", "image", "video", "audio", "link", "selection"];

async function buildMenus() {
  await ext.contextMenus.removeAll();
  ext.contextMenus.create({ id: MENU_ROOT, title: "Drollery", contexts: ALL });
  ext.contextMenus.create({ id: MENU_NOW, parentId: MENU_ROOT, title: t("saveToDrollery"), contexts: ALL });
  ext.contextMenus.create({ id: MENU_MORE, parentId: MENU_ROOT, title: t("menuDetails"), contexts: ALL });
  ext.contextMenus.create({ id: MENU_LIST, parentId: MENU_ROOT, title: t("menuPlaylist"), contexts: ALL, documentUrlPatterns: ["*://*.youtube.com/*"] });
}
ext.runtime.onInstalled.addListener(buildMenus);
ext.runtime.onStartup?.addListener(buildMenus);
const tidy = () => cleanUp(ext.storage.local).catch(() => { /* next time */ });
ext.runtime.onInstalled.addListener(tidy);
ext.runtime.onStartup?.addListener(tidy);

ext.contextMenus.onClicked.addListener(async (info, tab) => {
  const s = await settings.load();
  if (!settings.configured(s)) return ext.runtime.openOptionsPage();
  if (info.menuItemId === MENU_LIST) return savePlaylist(s, info, tab);
  const draft = draftFromMenu(info, tab);
  if (info.menuItemId === MENU_MORE) return openDraft(draft);
  await quickSave(s, draft, tab?.id);
});

const client = (s) => new Drollery(s.server, s.key, { allowed: () => settings.stillAllowed(s) });

async function quickSave(s, draft, tabId) {
  const api = client(s);
  startWork(tabId);                                                     // at once: a big file can take minutes
  try {
    const r = await sendClip(api, draft, { tags: settings.defaultTagList(s) }, { includeSource: s.includeSource, unfinished: createUnfinished(ext.storage.local) });
    endWork(tabId);
    badge(tabId, "✓", "#1fa463", r.status === "duplicate" ? t("badgeDuplicate") : r.status === "queued" ? t("badgeQueued") : t("badgeSaved"));
  } catch (e) {
    endWork(tabId);
    badge(tabId, "!", "#c43d33", e.message || t("badgeFailed"));
  }
}

/** Every video of the playlist on this page, each as a download of its own. */
async function savePlaylist(s, info, tab) {
  const tabId = tab?.id;
  try {
    const list = playlistId(info.linkUrl) || playlistId(tab?.url);
    const videos = list ? (await ext.scripting.executeScript({ target: { tabId }, func: scanPlaylist, args: [list] }))[0]?.result ?? [] : [];
    if (!videos.length) throw new Error(t("playlistNone"));
    await startBatch(s, playlistDrafts(videos), { tags: settings.defaultTagList(s) });
  } catch (e) {
    badge(tabId, "!", "#c43d33", e.message || t("badgeFailed"));
  }
}

// ---- several clips at once: they are sent from here, so that they go on when the popup closes ----
// The button for all tabs shows how far it is, and then the result until the popup has shown it.
function showBatch(record) {
  if (!record) return paint(undefined, "", null, t("actionTitle"));
  const { sum, running } = record;
  const done = sum.saved + sum.duplicate + sum.queued + sum.failed;
  if (running) {
    const short = `${done}/${sum.total}`;
    return paint(undefined, short.length <= 4 ? short : `${Math.round((done / sum.total) * 100)}%`, "#5c5c61", `Drollery: ${t("savingMany", done, sum.total)}`);
  }
  const bad = sum.failed || sum.skipped;
  paint(undefined, bad ? "!" : "✓", bad ? "#c43d33" : "#1fa463", `Drollery: ${t("doneManyText", sum.saved, sum.duplicate, sum.queued, sum.failed)}${sum.skipped ? " " + t("batchSkipped", sum.skipped) : ""}`);
}

const batch = createBatchJob(ext, showBatch);
batch.status().catch(() => { /* nothing was running */ });          // a script started anew may find one that was cut off

async function startBatch(s, drafts, fields) {
  const options = { includeSource: s.includeSource, unfinished: createUnfinished(ext.storage.local) };
  return batch.start(client(s), drafts, fields, options, () => settings.stillAllowed(s));
}

// The toolbar button, per tab: "working" while one-click saves run, a result for a few seconds, then "working" again or nothing.
const working = new Map(), fading = new Map();          // tab -> saves still running, tab -> the timer that takes a result away

function startWork(tabId) { working.set(tabId, (working.get(tabId) ?? 0) + 1); rest(tabId); }
function endWork(tabId) { const n = working.get(tabId) - 1; if (n > 0) working.set(tabId, n); else working.delete(tabId); }

function paint(tabId, text, color, title) {
  const area = ext.action;
  const target = tabId != null ? { tabId } : {};
  if (color) area.setBadgeBackgroundColor({ color, ...target });
  area.setBadgeText({ text, ...target });
  area.setTitle({ title, ...target });
}

/** What the button shows when there is no result to show. */
function rest(tabId) {
  clearTimeout(fading.get(tabId));
  fading.delete(tabId);
  if (working.has(tabId)) paint(tabId, "…", "#5c5c61", `Drollery: ${t("badgeSaving")}`);
  else paint(tabId, "", null, t("actionTitle"));
}

function badge(tabId, text, color, title) {
  clearTimeout(fading.get(tabId));
  paint(tabId, text, color, `Drollery: ${title}`);
  fading.set(tabId, setTimeout(() => rest(tabId), 5000));
}

// ---- drafts: a clip that is being prepared in a window of its own (the toolbar popup closes whenever the page is clicked) ----
async function openDraft(draft) {
  const id = crypto.randomUUID();
  await ext.storage.local.set({ [`draft:${id}`]: draft });
  await ext.windows.create({ url: ext.runtime.getURL(`popup/popup.html?draft=${id}`), type: "popup", width: 440, height: 760 });
}

async function takeVisible(windowId) {
  return ext.tabs.captureVisibleTab(windowId, { format: "png" });
}

async function crop(dataUrl, rect, dpr) {
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const sx = Math.max(0, Math.round(rect.x * dpr)), sy = Math.max(0, Math.round(rect.y * dpr));
  const sw = Math.min(bitmap.width - sx, Math.round(rect.w * dpr)), sh = Math.min(bitmap.height - sy, Math.round(rect.h * dpr));
  const canvas = new OffscreenCanvas(sw, sh);
  canvas.getContext("2d").drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  const blob = await canvas.convertToBlob({ type: "image/png" });
  return toDataUrl(blob);
}

let capturing = false;          // one full page at a time (the script stays alive while it works, so a variable is enough)

/** The popup may be gone before this is done (a click on the page closes it), so progress and failure show on the toolbar button. */
async function fullPage(tabId) {
  if (capturing) throw new Error(t("shotBusy"));
  capturing = true;
  const mark = (text) => paint(tabId, text, null, `Drollery: ${t("shotBusy")}`);
  try {
    const tab = await ext.tabs.get(tabId);
    mark("0%");
    const { dataUrl, cut, still, stopped } = await captureFullPage(ext, tabId, { progress: (part) => mark(`${Math.round(part * 100)}%`) });
    rest(tabId);
    if (stopped) return;
    await openDraft({ kind: "image", dataUrl, pageUrl: tab.url, pageTitle: tab.title, full: true, cut, still });
  } catch (e) {
    badge(tabId, "!", "#c43d33", e.message || t("shotFailed"));
    throw e;
  } finally { capturing = false; }
}

// The tab an area is being selected on. Not kept in a variable: the browser may stop an idle background script while the person is
// still choosing, and the one that is started for the answer would know nothing. storage.session lasts as long as the browser runs.
const REGION = "pendingRegion";

ext.runtime.onMessage.addListener((msg, sender, respond) => {
  (async () => {
    if (msg.type === "shot-visible") {
      const tab = await ext.tabs.get(msg.tabId);
      const dataUrl = await takeVisible(tab.windowId);
      await openDraft({ kind: "image", dataUrl, pageUrl: tab.url, pageTitle: tab.title });
    } else if (msg.type === "shot-full") {
      await fullPage(msg.tabId);
    } else if (msg.type === "shot-region") {
      const tab = await ext.tabs.get(msg.tabId);
      await ext.storage.session.set({ [REGION]: { id: tab.id, windowId: tab.windowId, url: tab.url, title: tab.title } });
      await ext.scripting.executeScript({ target: { tabId: tab.id }, files: ["content/region.js"] });
    } else if (msg.type === "region" && sender.tab) {
      const tab = (await ext.storage.session.get(REGION))[REGION];
      if (tab?.id !== sender.tab.id) return;
      await ext.storage.session.remove(REGION);
      if (msg.cancelled) return;
      const full = await takeVisible(tab.windowId);
      const dataUrl = await crop(full, msg.rect, msg.dpr);
      await openDraft({ kind: "image", dataUrl, pageUrl: tab.url, pageTitle: tab.title });
    } else if (msg.type === "batch-start") {
      const s = await settings.load();
      if (!settings.configured(s)) throw new Error(t("errWithdrawn"));
      await startBatch(s, msg.drafts, msg.fields);
    } else if (msg.type === "batch-status") {
      return { batch: await batch.status() };
    } else if (msg.type === "batch-stop") {
      await batch.stop();
    } else if (msg.type === "batch-seen") {
      await batch.seen();
    } else if (msg.type === "open-draft") {
      await openDraft(msg.draft);
    }
  })().then((more) => respond({ ok: true, ...more }), (e) => respond({ ok: false, error: e?.message }));
  return true;
});
