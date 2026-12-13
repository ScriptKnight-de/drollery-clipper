import test from "node:test";
import assert from "node:assert/strict";

// A browser that is just enough for the screenshot steps of background.js.
const session = {}, injected = [], windows = [], local = {};
const tab = { id: 4, windowId: 2, url: "https://p.example/", title: "Page" };
let onMessage;
const area = (data) => ({ get: async (k) => (k === null ? { ...data } : k in data ? { [k]: data[k] } : {}), set: async (o) => { Object.assign(data, o); }, remove: async (k) => { for (const one of [].concat(k)) delete data[one]; } });
const event = { addListener() {} };
const hooks = { installed: [], started: [], clicked: [] }, badges = [];
const hook = (list) => ({ addListener: (f) => { list.push(f); } });
globalThis.chrome = {
  runtime: { onInstalled: hook(hooks.installed), onStartup: hook(hooks.started), onMessage: { addListener: (f) => { onMessage = f; } }, getURL: (p) => p },
  contextMenus: { onClicked: hook(hooks.clicked), removeAll: async () => {}, create() {} },
  action: { setBadgeBackgroundColor() {}, setBadgeText: (o) => { badges.push(o.text); }, setTitle() {} },
  storage: { session: area(session), local: area(local) },
  tabs: { get: async () => tab, captureVisibleTab: async () => "data:image/png;base64,AAAA" },
  scripting: { executeScript: async (o) => { injected.push(o); } },
  windows: { create: async (o) => { windows.push(o); } },
};
globalThis.createImageBitmap = async () => ({ width: 800, height: 600 });
globalThis.OffscreenCanvas = class { getContext() { return { drawImage() {} }; } async convertToBlob() { return new Blob(["x"], { type: "image/png" }); } };
globalThis.FileReader = class { readAsDataURL() { this.result = "data:image/png;base64,eA=="; queueMicrotask(() => this.onload()); } };

await import("./english.mjs");          // only now: it loads lib/ext.js, which takes the browser it finds at that moment

let starts = 0;
/** Start background.js afresh, as the browser does after it stopped it: nothing in its variables survives. */
const start = () => import(`../src/background.js?start=${++starts}`);
const send = (msg, sender = {}) => new Promise((resolve) => onMessage(msg, sender, resolve));
const area10 = { type: "region", rect: { x: 0, y: 0, w: 10, h: 10 }, dpr: 1 };

test("an area chosen after the background script was restarted is still clipped, once", async () => {
  await start();
  assert.deepEqual(await send({ type: "shot-region", tabId: 4 }), { ok: true });
  assert.equal(injected.length, 1);
  await start();
  assert.deepEqual(await send(area10, { tab }), { ok: true });
  assert.equal(windows.length, 1);
  const draft = Object.values(local)[0];
  assert.deepEqual([draft.kind, draft.pageUrl, draft.pageTitle], ["image", tab.url, tab.title]);
  await send(area10, { tab });
  assert.equal(windows.length, 1);
});

test("an area from another tab is ignored, and cancelling forgets the selection", async () => {
  windows.length = 0;
  await start();
  await send({ type: "shot-region", tabId: 4 });
  await send(area10, { tab: { id: 99 } });
  assert.equal(windows.length, 0);
  await send({ type: "region", cancelled: true }, { tab });
  await send(area10, { tab });
  assert.equal(windows.length, 0);
});

test("a browser start and an update remove clips left behind and expired uploads, and nothing else", async () => {
  for (const list of [hooks.installed, hooks.started]) {
    for (const k of Object.keys(local)) delete local[k];
    Object.assign(local, { "draft:a": {}, "draft:b": {}, settings: { server: "x" }, unfinished: { old: { id: 1, at: 0 }, fresh: { id: 2, at: Date.now() } } });
    list.length = 0;
    await start();
    for (const f of list) await f();
    await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(Object.keys(local).sort(), ["settings", "unfinished"]);
    assert.deepEqual(Object.keys(local.unfinished), ["fresh"]);
  }
});

test("a one-click save shows at once that it is working, until the last of them is done", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const k of Object.keys(local)) delete local[k];
  local.settings = { server: "https://lib.example.org", key: "k", consent: 1 };
  hooks.clicked.length = 0; badges.length = 0;
  await start();
  const answers = [], realFetch = globalThis.fetch;
  globalThis.fetch = () => new Promise((resolve) => answers.push(() => resolve(new Response(JSON.stringify({ job_id: 1 }), { headers: { "content-type": "application/json" } }))));
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  try {
    const click = () => hooks.clicked.at(-1)({ menuItemId: "drollery-now", linkUrl: "https://v.example/1" }, tab);
    const first = click(), second = click();
    await settle();
    assert.equal(badges.at(-1), "…");                                       // before the server has answered
    answers[0](); await settle();
    assert.equal(badges.at(-1), "✓");
    t.mock.timers.tick(5000);
    assert.equal(badges.at(-1), "…");                                       // the other one is still on its way
    answers[1](); await Promise.all([first, second]);
    t.mock.timers.tick(5000);
    assert.equal(badges.at(-1), "");
  } finally { globalThis.fetch = realFetch; }
});

test("several files are sent by the background script; Stop and a withdrawn agreement leave the rest out; a restart says so", async () => {
  for (const k of Object.keys(local)) delete local[k];
  for (const k of Object.keys(session)) delete session[k];
  local.settings = { server: "https://lib.example.org", key: "k", consent: 1 };
  await start();
  const answers = [], sent = [], realFetch = globalThis.fetch;
  globalThis.fetch = (url, init) => new Promise((resolve) => { sent.push(JSON.parse(init.body).url); answers.push(() => resolve(new Response(JSON.stringify({ job_id: 1 }), { headers: { "content-type": "application/json" } }))); });
  const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
  const drafts = ["a", "b", "c"].map((x) => ({ kind: "link", url: `https://v.example/${x}` }));
  const status = async () => (await send({ type: "batch-status" })).batch;
  const begin = () => send({ type: "batch-start", drafts, fields: {} });
  try {
    assert.deepEqual(await begin(), { ok: true });                        // answered while the first is still on its way
    await settle();
    assert.equal((await begin()).ok, false);                              // one batch at a time
    answers.shift()(); await settle();
    assert.deepEqual([(await status()).running, (await status()).sum.queued], [true, 1]);
    await send({ type: "batch-stop" });
    answers.shift()(); await settle();
    let now = await status();
    assert.deepEqual([now.running, now.sum.queued, now.sum.skipped, sent.length], [false, 2, 1, 2]);
    assert.equal(badges.at(-1), "!");
    await send({ type: "batch-seen" });
    assert.equal(await status(), null);

    sent.length = 0; answers.length = 0;
    await begin(); await settle();
    local.settings = { ...local.settings, consent: 0 };                   // withdrawn while the first is on its way
    answers.shift()(); await settle();
    now = await status();
    assert.deepEqual([now.running, now.sum.queued, now.sum.skipped, sent.length], [false, 1, 2, 1]);
    await send({ type: "batch-seen" });

    local.settings = { ...local.settings, consent: 1 };
    await begin(); await settle();
    await start();                                                        // the browser stopped the script in the middle
    await settle();
    now = await status();
    assert.deepEqual([now.running, now.sum.skipped], [false, 3]);
    while (answers.length) { answers.shift()(); await settle(); }        // let the cut-off one run out, or its timer keeps Node open
  } finally { globalThis.fetch = realFetch; }
});
