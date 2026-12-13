import { ext } from "../lib/ext.js";
import * as settings from "../lib/settings.js";
import { Drollery } from "../lib/api.js";
import { sendClip } from "../lib/send.js";
import { addTag, hostOf } from "../lib/clip.js";
import { t, translatePage } from "../lib/i18n.js";
import { createUnfinished } from "../lib/unfinished.js";
import { latestOnly } from "../lib/suggest.js";
import { wireTabKeys, markSelected } from "../lib/tabs.js";
import { icon } from "../lib/icons.js";
import { scanPage } from "../content/scan.js";
import { scanPlaylist } from "../content/playlist.js";
import { videoId, playlistId } from "../lib/youtube.js";
import { playlistDrafts } from "../lib/batch.js";
import { openInDrollery } from "../lib/opentab.js";

const $ = (id) => document.getElementById(id);

const state = { s: null, api: null, mode: "link", page: null, media: [], picks: new Set(), filter: "all", hideSmall: false, draft: null, tags: [], people: [], saved: null, playlist: [] };
const picture = new Map();                                              // person id -> local address of the picture

async function init() {
  translatePage();
  state.s = await settings.load();
  $("open-options").addEventListener("click", () => { ext.runtime.openOptionsPage(); });
  $("setup-go").addEventListener("click", () => { ext.runtime.openOptionsPage(); window.close(); });
  if (!settings.configured(state.s)) { $("setup").hidden = false; return; }
  state.api = new Drollery(state.s.server, state.s.key, { allowed: () => settings.stillAllowed(state.s) });
  $("main").hidden = false;
  state.tags = settings.defaultTagList(state.s);
  state.api.me().then((me) => { $("who").textContent = me.username ? t("signedInAs", me.username) : t("connected"); }, (e) => { $("who").textContent = e.message; $("who").style.color = "var(--bad)"; });

  $("done-open").addEventListener("click", () => { openInDrollery(ext, state.api.base, state.saved?.id ? state.api.itemUrl(state.saved.id) : state.api.base); });
  $("done-again").addEventListener("click", () => location.reload());
  $("done-close").addEventListener("click", () => window.close());
  $("batch-stop").addEventListener("click", () => { $("batch-stop").disabled = true; ext.runtime.sendMessage({ type: "batch-stop" }); });

  const draftId = new URLSearchParams(location.search).get("draft");
  // several clips still being sent, or a result nobody has seen yet, come first (a window made for one clip is about that clip)
  if (!draftId && (await batchRecord())) return watchBatch();
  if (draftId) await openDraft(draftId); else await openPage();

  wireTabs(); wireTags(); wirePeople();
  $("save").addEventListener("click", save);
  $("media-allow").addEventListener("click", allowSite);
  $("pick-all").addEventListener("click", () => { state.media.forEach((m, i) => { if (visible(m)) state.picks.add(i); }); render(); });
  $("pick-clear").addEventListener("click", () => { state.picks.clear(); render(); });
  $("hide-small").addEventListener("change", (e) => { state.hideSmall = e.target.checked; buildGrid(); render(); });
  $("playlist-all").addEventListener("change", render);
  renderTags(); renderPeople(); render();
}

// ---------------------------------------------------------------- what is there to clip
async function openPage() {
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  state.tab = tab;
  let scan = null;
  state.scanError = "";
  if (tab?.id != null && /^https?:/i.test(tab.url ?? "")) {
    try {
      scan = (await ext.scripting.executeScript({ target: { tabId: tab.id }, func: scanPage }))[0]?.result ?? null;
      if (!scan) state.scanError = t("scanNoAnswer");
    } catch (e) { state.scanError = e?.message || String(e); }       // a page the browser does not let us read: say why instead of "nothing found"
  }
  state.page = scan ?? { url: tab?.url ?? "", title: tab?.title ?? "", description: "", selection: "", media: [] };
  state.media = state.page.media;
  $("media-count").textContent = state.media.length ? String(state.media.length) : "";
  $("text-body").value = state.page.selection;
  const web = /^https?:/i.test(state.page.url);
  $("link-title").textContent = state.page.title || hostOf(state.page.url) || t("thisPage");
  $("link-url").textContent = state.page.url;
  await findPlaylist(tab);
  // on a YouTube video or playlist the video is what is wanted, not the pictures around it
  const youtube = videoId(state.page.url) || state.playlist.length;
  state.mode = state.page.selection ? "text" : youtube ? "link" : state.media.length ? "media" : web ? "link" : "text";
  if (!web) { for (const m of ["media", "link", "shot"]) document.querySelector(`.tab[data-mode=${m}]`).disabled = true; }
  buildFilters();
  buildGrid();
}

/** A YouTube page that shows a playlist offers to send all of its videos. */
async function findPlaylist(tab) {
  const list = playlistId(state.page.url);
  state.playlist = [];
  if (list && tab?.id != null) {
    try { state.playlist = (await ext.scripting.executeScript({ target: { tabId: tab.id }, func: scanPlaylist, args: [list] }))[0]?.result ?? []; }
    catch { /* the page cannot be read: only the link is offered */ }
  }
  $("playlist").hidden = state.playlist.length < 2;
  $("playlist-label").textContent = t("playlistAll", state.playlist.length);
  $("playlist-all").checked = state.playlist.length > 1 && !videoId(state.page.url);          // on the list's own page it is what is meant
}

const wholePlaylist = () => !state.draft && state.mode === "link" && state.playlist.length > 1 && $("playlist-all").checked;

/** Firefox (and Chrome, on some pages) only lets the clipper read a page after the person allows the site: ask, then look again. */
async function allowSite() {
  try {
    if (await ext.permissions.request({ origins: [new URL(state.tab.url).origin + "/*"] })) await openPage();
  } catch (e) { state.scanError = e?.message || String(e); render(); }
}

async function openDraft(id) {
  document.body.classList.add("window");
  const key = `draft:${id}`;
  state.draft = (await ext.storage.local.get(key))[key];
  if (!state.draft) { $("main").hidden = true; return fail(new Error(t("clipGone"))); }
  ext.storage.local.remove(key);
  const d = state.draft;
  state.page = { url: d.pageUrl ?? d.url ?? "", title: d.pageTitle ?? "" };
  $("tabs").hidden = true;
  // without the row of tabs these are plain parts of the window, not tab panels
  for (const panel of document.querySelectorAll(".panel")) for (const name of ["role", "aria-labelledby", "tabindex"]) panel.removeAttribute(name);
  state.mode = d.kind === "image" ? "shot" : d.kind;
  if (d.kind === "image") { $("preview-img").src = d.dataUrl; $("preview").hidden = false; }
  if (d.full && !d.still) { $("preview").classList.add("tall"); $("preview").tabIndex = 0; }          // focusable, so that the keyboard can scroll it
  const note = d.cut ? t("shotCut") : d.still ? t("shotStill") : "";
  $("preview-note").textContent = note; $("preview-note").hidden = !note;
  if (d.kind === "media" && d.mediaKind === "image") { $("preview-img").src = d.url; $("preview").hidden = false; }
  if (d.kind === "media" && d.mediaKind !== "image") { $("preview-img").removeAttribute("src"); $("link-title").textContent = hostOf(d.url); $("link-url").textContent = d.url; state.mode = "link"; }
  if (d.kind === "link") { $("link-title").textContent = d.pageTitle || hostOf(d.url); $("link-url").textContent = d.url; }
  if (d.kind === "text") $("text-body").value = d.text;
}

const READ_HINT = 1500;
const SMALL = 150;                                           // pictures with a side shorter than this (px) are hidden by "Hide small pictures"
const KIND_LABEL = { image: () => t("filterImages"), video: () => t("filterVideos"), audio: () => t("filterSounds") };

function visible(m) {
  if (state.filter !== "all" && m.kind !== state.filter) return false;
  return !(state.hideSmall && m.kind === "image" && m.w && m.h && Math.min(m.w, m.h) < SMALL);
}

function buildFilters() {
  const counts = { image: 0, video: 0, audio: 0 };
  for (const m of state.media) counts[m.kind] = (counts[m.kind] ?? 0) + 1;
  const kinds = Object.keys(counts).filter((k) => counts[k] > 0);
  $("media-filters").hidden = state.media.length < 2 || !!state.draft;
  const row = $("filter-kinds");
  row.replaceChildren();
  for (const [key, label, n] of [["all", t("filterAll"), state.media.length], ...kinds.map((k) => [k, KIND_LABEL[k](), counts[k]])]) {
    if (key !== "all" && kinds.length < 2) continue;         // one kind only: nothing to choose between
    const b = document.createElement("button");
    b.type = "button"; b.className = "pill"; b.setAttribute("aria-pressed", String(state.filter === key));
    b.append(label); const c = document.createElement("small"); c.textContent = String(n); b.append(c);
    b.addEventListener("click", () => { state.filter = key; buildFilters(); buildGrid(); render(); });
    row.append(b);
  }
}

function buildGrid() {
  const grid = $("media-grid");
  grid.replaceChildren();
  let shown = 0;
  state.media.forEach((m, i) => {
    if (!visible(m)) return;
    shown++;
    const b = document.createElement("button");
    b.className = "tile"; b.type = "button"; b.dataset.i = String(i); b.setAttribute("aria-pressed", String(state.picks.has(i))); b.title = m.alt || m.url;
    if (m.kind === "image" || m.poster) { const img = document.createElement("img"); img.src = m.kind === "image" ? m.url : m.poster; img.alt = ""; img.loading = "lazy"; img.referrerPolicy = "no-referrer"; b.append(img); }
    else { const big = document.createElement("span"); big.className = "bigicon"; big.append(icon(m.kind)); b.append(big); }
    const kind = document.createElement("span"); kind.className = "kind"; kind.append(icon(m.kind), m.w && m.h ? `${m.w}×${m.h}` : t("kind" + m.kind[0].toUpperCase() + m.kind.slice(1)));
    const tick = document.createElement("span"); tick.className = "tick"; tick.append(icon("tick"));
    b.append(kind, tick);
    b.addEventListener("click", () => { if (!state.picks.delete(i)) state.picks.add(i); render(); });
    grid.append(b);
  });
  state.shown = shown;
}

// ---------------------------------------------------------------- tabs and visibility
function wireTabs() {
  const tabs = [...document.querySelectorAll(".tab")];
  const select = (tab) => { state.mode = tab.dataset.mode; render(); };
  for (const tab of tabs) tab.addEventListener("click", () => select(tab));
  wireTabKeys($("tabs"), tabs, select);
  $("shot-visible").addEventListener("click", () => shot("shot-visible"));
  $("shot-region").addEventListener("click", () => shot("shot-region"));
  $("shot-full").addEventListener("click", () => shot("shot-full"));
}

async function shot(type) {
  $("shot-error").hidden = true;
  const buttons = document.querySelectorAll(".shot"), busy = (on) => { for (const b of buttons) b.disabled = on; $("shot-busy").textContent = on && type === "shot-full" ? t("shotBusy") : ""; };
  busy(true);
  const answer = ext.runtime.sendMessage({ type, tabId: state.tab.id }).catch((e) => ({ ok: false, error: e.message }));
  // A full page takes a while, and Esc on the page stops it: close after the hint could be read, so that the keys go to the page.
  // A failure that comes at once is still shown here; a later one shows on the toolbar button.
  const res = await (type === "shot-full" ? Promise.race([answer, new Promise((r) => setTimeout(r, READ_HINT))]) : answer);
  busy(false);
  if (res?.ok === false) { $("shot-error").textContent = res.error || t("shotFailed"); $("shot-error").hidden = false; return; }
  window.close();
}

function render() {
  const mode = state.mode, draft = state.draft;
  const tabs = [...document.querySelectorAll(".tab")];
  markSelected(tabs, tabs.find((tab) => tab.dataset.mode === mode));
  for (const name of ["media", "link", "shot", "text"]) $(`panel-${name}`).hidden = draft ? !(name === mode && name !== "shot") : name !== mode;
  if (draft && draft.kind === "media" && draft.mediaKind === "image") $("panel-link").hidden = true;
  const ready = mode === "shot" ? Boolean(draft) : mode === "media" ? state.picks.size > 0 : mode === "text" ? Boolean($("text-body").value.trim()) : true;
  $("form").hidden = $("foot").hidden = !(mode !== "shot" || draft);
  $("save").disabled = !ready;
  const many = mode === "media" && !draft && state.picks.size > 1;
  $("save-text").textContent = many ? t("saveMany", state.picks.size) : t(({ link: "saveLink", media: "saveToDrollery", text: "saveText", shot: "saveToDrollery" })[mode] ?? "saveToDrollery");
  if (wholePlaylist()) $("save-text").textContent = t("saveMany", state.playlist.length);
  $("title").disabled = many || wholePlaylist();                   // one title cannot fit several files: each keeps its own
  $("title").placeholder = many || wholePlaylist() ? t("titleMany") : t("titlePlaceholder");
  $("pick-count").textContent = state.picks.size ? t("selectedCount", state.picks.size) : "";
  $("pick-clear").hidden = state.picks.size === 0;
  document.querySelectorAll(".tile").forEach((tile) => tile.setAttribute("aria-pressed", String(state.picks.has(Number(tile.dataset.i)))));
  const blocked = Boolean(state.scanError) && state.media.length === 0 && !draft;
  $("media-empty").hidden = state.media.length > 0 || !!draft || blocked;
  $("media-blocked").hidden = !blocked;
  $("media-blocked-text").textContent = blocked ? t("mediaBlocked", state.scanError) : "";
  $("media-grid").hidden = state.media.length === 0;
  $("media-none").hidden = !(state.media.length > 0 && state.shown === 0);
  // a panel with nothing in it to focus has to take the focus itself, so that the keyboard gets to its text
  if (!draft) { if (!state.media.length && !blocked) $("panel-media").tabIndex = 0; else $("panel-media").removeAttribute("tabindex"); }
}
document.addEventListener("input", (e) => { if (e.target.id === "text-body") render(); });

// ---------------------------------------------------------------- tags
function chip(label, cls, onRemove, lead) {
  const c = document.createElement("span"); c.className = `chip ${cls}`;
  if (lead) c.append(lead);
  c.append(label);
  const x = document.createElement("button"); x.type = "button"; x.setAttribute("aria-label", t("remove", label)); x.append(icon("cross")); x.addEventListener("click", (e) => { e.stopPropagation(); onRemove(); });
  c.append(x);
  return c;
}

function renderTags() {
  const box = $("tag-chips");
  box.querySelectorAll(".chip").forEach((c) => c.remove());
  state.tags.forEach((t, i) => box.insertBefore(chip(t, "tag", () => { state.tags.splice(i, 1); renderTags(); suggestTags(); }), $("tag-input")));
}

const suggestTags = latestOnly(
  () => state.api.tags($("tag-input").value.trim().replace(/^#/, ""), 8),
  (found) => {
    const box = $("tag-suggest");
    box.replaceChildren();
    for (const t of found.filter((x) => !state.tags.includes(x.tag))) {
      const b = document.createElement("button"); b.type = "button"; b.append(`#${t.tag}`);
      const n = document.createElement("small"); n.textContent = t.n; b.append(n);
      b.addEventListener("mousedown", (e) => e.preventDefault());                    // keep the focus in the field, or its half-typed word would be added first
      b.addEventListener("click", () => { state.tags = addTag(state.tags, t.tag); $("tag-input").value = ""; renderTags(); suggestTags(); $("tag-input").focus(); });
      box.append(b);
    }
  });

function wireTags() {
  const input = $("tag-input");
  const commit = () => { if (input.value.trim()) { state.tags = addTag(state.tags, input.value); input.value = ""; renderTags(); } };
  input.addEventListener("input", () => { if (/[,;\s]$/.test(input.value)) commit(); suggestTags(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); commit(); suggestTags(); }
    else if (e.key === "Backspace" && !input.value && state.tags.length) { state.tags.pop(); renderTags(); suggestTags(); }
  });
  input.addEventListener("blur", commit);
  input.addEventListener("focus", suggestTags);
  $("tag-chips").addEventListener("click", () => input.focus());
  suggestTags();
}

// ---------------------------------------------------------------- people
function avatar(p) {
  const a = document.createElement("span"); a.className = "avatar"; a.textContent = (p.name || "?").trim()[0]?.toUpperCase() ?? "?";
  if (p.picture_url) {
    const apply = (url) => { if (!url) return; const img = document.createElement("img"); img.className = "avatar"; img.alt = ""; img.src = url; a.replaceWith(img); };
    if (picture.has(p.id)) apply(picture.get(p.id)); else state.api.picture(p.picture_url).then((url) => { picture.set(p.id, url); apply(url); });
  }
  return a;
}

function renderPeople() {
  const box = $("person-chips");
  box.querySelectorAll(".chip").forEach((c) => c.remove());
  state.people.forEach((p, i) => box.insertBefore(chip(p.name, "person", () => { state.people.splice(i, 1); renderPeople(); suggestPeople(); }, avatar(p)), $("person-input")));
}

const suggestPeople = latestOnly(
  () => state.api.people($("person-input").value.trim(), 6),
  (found) => {
    const box = $("person-suggest");
    box.replaceChildren();
    for (const p of found.filter((x) => !state.people.some((y) => y.id === x.id))) {
      const b = document.createElement("button"); b.type = "button"; b.append(avatar(p), p.name);
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", () => { state.people.push(p); $("person-input").value = ""; renderPeople(); suggestPeople(); $("person-input").focus(); });
      box.append(b);
    }
  });

function wirePeople() {
  const input = $("person-input");
  input.addEventListener("input", suggestPeople);
  input.addEventListener("focus", suggestPeople);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); $("person-suggest").querySelector("button")?.click(); }
    else if (e.key === "Backspace" && !input.value && state.people.length) { state.people.pop(); renderPeople(); suggestPeople(); }
  });
  $("person-chips").addEventListener("click", () => input.focus());
  suggestPeople();
}

// ---------------------------------------------------------------- saving
function currentDraft(index = [...state.picks][0]) {
  const page = { pageUrl: state.page?.url ?? "", pageTitle: state.page?.title ?? "" };
  if (state.draft) {
    const d = state.draft;
    if (d.kind === "text") return { ...d, text: $("text-body").value.trim() };
    return d;
  }
  if (state.mode === "media") {
    const m = state.media[index];
    return m.streaming ? { kind: "link", url: m.url, ...page } : { kind: "media", url: m.url, mediaKind: m.kind, ...page };
  }
  if (state.mode === "text") return { kind: "text", text: $("text-body").value.trim(), ...page };
  return { kind: "link", url: state.page.url, ...page };
}

async function save() {
  const btn = $("save");
  $("error").hidden = true;
  btn.disabled = true;
  const label = $("save-text").textContent;
  $("save-text").textContent = t("saving");
  btn.querySelector("svg").classList.add("spin");
  try {
    const fields = { title: $("title").value, description: $("desc").value, tags: state.tags, people: state.people.map((p) => p.id) };
    const many = wholePlaylist() ? playlistDrafts(state.playlist)
      : state.mode === "media" && !state.draft && state.picks.size > 1 ? [...state.picks].sort((x, y) => x - y).map((i) => currentDraft(i))
      : null;
    if (many) {
      const res = await ext.runtime.sendMessage({ type: "batch-start", drafts: many, fields });
      if (!res?.ok) throw new Error(res?.error || t("somethingWrong"));
      return watchBatch();
    }
    const options = { includeSource: state.s.includeSource, unfinished: createUnfinished(ext.storage.local) };
    state.saved = await sendClip(state.api, currentDraft(), fields, options);
    finish(state.saved);
  } catch (e) {
    $("error").textContent = e.message || t("somethingWrong"); $("error").hidden = false;
    btn.disabled = false; $("save-text").textContent = label; btn.querySelector("svg").classList.remove("spin");
  }
}

// ---------------------------------------------------------------- several at once: the background sends, this only watches
const POLL = 400;

async function batchRecord() {
  const res = await ext.runtime.sendMessage({ type: "batch-status" }).catch(() => null);
  return res?.batch ?? null;
}

async function watchBatch() {
  $("main").hidden = true; $("batch").hidden = false;
  let record = await batchRecord();
  while (record?.running) {
    const { sum } = record;
    $("batch-count").textContent = t("savingMany", Math.min(sum.total, sum.saved + sum.duplicate + sum.queued + sum.failed + 1), sum.total);
    $("batch-stop").disabled = Boolean(record.stopping);
    await new Promise((r) => setTimeout(r, POLL));
    record = await batchRecord();
  }
  $("batch").hidden = true;
  if (!record) return fail(new Error(t("somethingWrong")));
  await ext.runtime.sendMessage({ type: "batch-seen" });
  state.saved = record.sum;
  finish(record.sum);
}

function finish(r) {
  $("main").hidden = true; $("done").hidden = false;
  $("done-again").hidden = Boolean(state.draft);                     // a window made for one clip has nothing else to clip
  if (r.status === "many") {
    document.querySelector(".check").classList.remove("dup");
    $("done-title").textContent = t("doneMany", r.total - r.failed - r.skipped);
    $("done-text").textContent = t("doneManyText", r.saved, r.duplicate, r.queued, r.failed) + (r.failed && r.firstError ? ` (${r.firstError})` : "")
      + (r.skipped ? " " + t("batchSkipped", r.skipped) : "");
    $("done-open").textContent = t("openLibrary");
    $("done-again").textContent = t("clipAnother");
    return;
  }
  const dup = r.status === "duplicate";
  document.querySelector(".check").classList.toggle("dup", dup);
  $("done-title").textContent = dup ? t("doneDuplicate") : r.status === "queued" ? t("doneQueued") : t("doneSaved");
  $("done-text").textContent = dup ? t("doneDuplicateText") : r.status === "queued" ? t("doneQueuedText") : t("doneSavedText");
  $("done-open").textContent = r.id ? t("openInDrollery") : t("openLibrary");
  $("done-again").textContent = t("clipAnother");
}

function fail(e) {
  $("main").hidden = true; $("done").hidden = false;
  document.querySelector(".check").hidden = true;
  $("done-title").textContent = t("somethingWrong"); $("done-text").textContent = e.message || String(e);
  $("done-open").hidden = true; $("done-again").hidden = true;
}

init().catch((e) => fail(e));          // last, when every constant above exists
