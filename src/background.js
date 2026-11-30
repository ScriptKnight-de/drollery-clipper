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

const MENU_NOW = "drollery-now", MENU_MORE = "drollery-more", MENU_ROOT = "drollery";
const ALL = ["page", "image", "video", "audio", "link", "selection"];

async function buildMenus() {
  await ext.contextMenus.removeAll();
  ext.contextMenus.create({ id: MENU_ROOT, title: "Drollery", contexts: ALL });
  ext.contextMenus.create({ id: MENU_NOW, parentId: MENU_ROOT, title: t("saveToDrollery"), contexts: ALL });
  ext.contextMenus.create({ id: MENU_MORE, parentId: MENU_ROOT, title: t("menuDetails"), contexts: ALL });
}
ext.runtime.onInstalled.addListener(buildMenus);
ext.runtime.onStartup?.addListener(buildMenus);
const tidy = () => cleanUp(ext.storage.local).catch(() => { /* next time */ });
ext.runtime.onInstalled.addListener(tidy);
ext.runtime.onStartup?.addListener(tidy);

ext.contextMenus.onClicked.addListener(async (info, tab) => {
  const s = await settings.load();
  if (!settings.configured(s)) return ext.runtime.openOptionsPage();
  const draft = draftFromMenu(info, tab);
  if (info.menuItemId === MENU_MORE) return openDraft(draft);
  await quickSave(s, draft, tab?.id);
});

async function quickSave(s, draft, tabId) {
  const api = new Drollery(s.server, s.key);
  try {
    const r = await sendClip(api, draft, { tags: settings.defaultTagList(s) }, { includeSource: s.includeSource, unfinished: createUnfinished(ext.storage.local) });
    badge(tabId, "✓", "#1fa463", r.status === "duplicate" ? t("badgeDuplicate") : r.status === "queued" ? t("badgeQueued") : t("badgeSaved"));
  } catch (e) {
    badge(tabId, "!", "#c43d33", e.message || t("badgeFailed"));
  }
}

function badge(tabId, text, color, title) {
  const area = ext.action;
  const target = tabId != null ? { tabId } : {};
  area.setBadgeBackgroundColor({ color, ...target });
  area.setBadgeText({ text, ...target });
  area.setTitle({ title: `Drollery: ${title}`, ...target });
  setTimeout(() => { area.setBadgeText({ text: "", ...target }); area.setTitle({ title: t("actionTitle"), ...target }); }, 5000);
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
  const mark = (text) => ext.action.setBadgeText({ text, tabId });
  try {
    const tab = await ext.tabs.get(tabId);
    const { dataUrl, cut, still } = await captureFullPage(ext, tabId, { progress: (part) => mark(`${Math.round(part * 100)}%`) });
    mark("");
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
    } else if (msg.type === "open-draft") {
      await openDraft(msg.draft);
    }
  })().then(() => respond({ ok: true }), (e) => respond({ ok: false, error: e?.message }));
  return true;
});
