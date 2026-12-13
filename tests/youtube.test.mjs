import "./english.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { videoId, videoUrl, playlistId } from "../src/lib/youtube.js";
import { draftFromMenu } from "../src/lib/clip.js";
import { runBatch, playlistDrafts } from "../src/lib/batch.js";
import { openInDrollery } from "../src/lib/opentab.js";

const V = "dQw4w9WgXcQ", WATCH = `https://www.youtube.com/watch?v=${V}`;

test("every way of writing a YouTube video gives the same address", () => {
  for (const a of [WATCH, `https://youtu.be/${V}?t=4`, `https://m.youtube.com/watch?v=${V}&list=PL123`, `https://www.youtube.com/shorts/${V}`,
    `https://www.youtube-nocookie.com/embed/${V}?rel=0`, `https://music.youtube.com/watch?v=${V}`]) assert.equal(videoUrl(a), WATCH, a);
  for (const a of ["", undefined, "https://www.youtube.com/", "https://www.youtube.com/results?search_query=x", "https://www.youtube.com/embed/videoseries?list=PL1",
    `https://notyoutube.com/watch?v=${V}`, "blob:https://www.youtube.com/abc"]) assert.equal(videoId(a), "", String(a));
  assert.equal(playlistId(`${WATCH}&list=PL123`), "PL123");
  assert.equal(playlistId(WATCH), "");
  assert.equal(playlistId("https://example.org/?list=PL123"), "");
});

test("a right-click on a thumbnail saves the video, not the picture", () => {
  const draft = draftFromMenu({ mediaType: "image", srcUrl: `https://i.ytimg.com/vi/${V}/hq720.jpg`, linkUrl: `${WATCH}&pp=abc`, pageUrl: "https://www.youtube.com/" },
    { url: "https://www.youtube.com/", title: "YouTube" });
  assert.deepEqual(draft, { kind: "link", url: WATCH, pageUrl: WATCH, pageTitle: "" });
});

test("a right-click on the player, or on the page of a video, saves that video", () => {
  const tab = { url: `${WATCH}&t=30s`, title: "A video - YouTube" };
  for (const info of [{ mediaType: "video", srcUrl: "blob:https://www.youtube.com/1", pageUrl: tab.url }, { pageUrl: tab.url }])
    assert.deepEqual(draftFromMenu(info, tab), { kind: "link", url: WATCH, pageUrl: WATCH, pageTitle: tab.title });
});

test("a player embedded in another page saves the video, not that page", () => {
  const draft = draftFromMenu({ mediaType: "video", srcUrl: "blob:x", frameUrl: `https://www.youtube.com/embed/${V}`, pageUrl: "https://blog.example/post" },
    { url: "https://blog.example/post", title: "A post" });
  assert.equal(draft.url, WATCH);
});

test("other things on a video's page are still themselves", () => {
  const tab = { url: WATCH, title: "A video" };
  assert.equal(draftFromMenu({ mediaType: "image", srcUrl: "https://yt3.ggpht.com/avatar.jpg", pageUrl: WATCH }, tab).kind, "media");
  assert.equal(draftFromMenu({ selectionText: "a quote", pageUrl: WATCH }, tab).kind, "text");
  assert.equal(draftFromMenu({ linkUrl: "https://example.org/shop", pageUrl: WATCH }, tab).url, "https://example.org/shop");
});

test("a playlist is sent video by video, and one that fails does not stop the rest", async () => {
  const sent = [];
  const api = { ingest: async (url, clip) => { if (url.endsWith("b")) throw new Error("no"); sent.push([url, clip]); return { job_id: 1 }; } };
  const videos = ["a", "b", "c"].map((x) => ({ url: `https://www.youtube.com/watch?v=aaaaaaaaaa${x}`, title: x }));
  const seen = [];
  const sum = await runBatch(api, playlistDrafts(videos), { title: "ignored", tags: ["music"] }, {}, { progress: (s) => seen.push(s.queued + s.failed) });
  assert.deepEqual([sum.total, sum.queued, sum.failed, sum.firstError], [3, 2, 1, "no"]);
  assert.deepEqual(seen, [0, 1, 2, 3]);
  assert.deepEqual(sent.map(([, c]) => [c.title, c.tags]), [["", ["music"]], ["", ["music"]]]);
});

function fakeBrowser(tabs) {
  const calls = [];
  return { calls, tabs: { query: async () => tabs, create: async (o) => calls.push(["create", o]), update: async (id, o) => calls.push(["update", id, o]) },
    windows: { update: async (id, o) => calls.push(["window", id, o]) } };
}
const BASE = "https://lib.example.org";

test("an open Drollery tab is used instead of a new one", async () => {
  const ext = fakeBrowser([{ id: 1, windowId: 10, url: "https://other.example/" }, { id: 2, windowId: 20, url: `${BASE}/settings` }]);
  await openInDrollery(ext, BASE, `${BASE}/items/5`);
  assert.deepEqual(ext.calls, [["update", 2, { active: true, url: `${BASE}/items/5` }], ["window", 20, { focused: true }]]);
});

test("a tab that already shows the page is only brought to the front", async () => {
  const ext = fakeBrowser([{ id: 2, windowId: 20, url: `${BASE}/` }]);
  await openInDrollery(ext, BASE, BASE);
  assert.deepEqual(ext.calls[0], ["update", 2, { active: true }]);
});

test("without a Drollery tab a new one is opened; share pages and look-alike addresses do not count", async () => {
  const ext = fakeBrowser([{ id: 1, url: `${BASE}/s/token` }, { id: 2, url: `${BASE}.evil.example/` }, { id: 3 }]);
  await openInDrollery(ext, BASE, BASE);
  assert.deepEqual(ext.calls, [["create", { url: BASE }]]);
});
