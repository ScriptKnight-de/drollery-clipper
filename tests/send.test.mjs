import "./english.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { sendClip } from "../src/lib/send.js";
import { Drollery } from "../src/lib/api.js";
import { createUnfinished } from "../src/lib/unfinished.js";

function fakeApi(over = {}) {
  const calls = [];
  const api = {
    calls,
    ingest: async (url, clip) => { calls.push(["ingest", url, clip]); return { job_id: 7 }; },
    upload: async (blob, name) => { calls.push(["upload", blob.type, name, blob.size]); return over.upload ?? { id: 5, created: true }; },
    patch: async (id, body) => { calls.push(["patch", id, body]); return {}; },
    get: async (id) => { calls.push(["get", id]); return { tags: ["old"] }; },
  };
  return api;
}
const realFetch = globalThis.fetch;
const reply = (body, type, ok = true, headers = {}) => async () => new Response(body, { status: ok ? 200 : 404, headers: { "content-type": type, ...headers } });
const restore = () => { globalThis.fetch = realFetch; };

test("a link goes to Drollery as an address, with what was typed", async () => {
  const api = fakeApi();
  const r = await sendClip(api, { kind: "link", url: "https://v.example/watch?v=1", pageUrl: "https://v.example/watch?v=1", pageTitle: "A video" },
    { title: "", description: "", tags: ["Cats", "#funny"], people: [3] }, { includeSource: true });
  assert.deepEqual(r, { status: "queued", jobId: 7 });
  assert.deepEqual(api.calls[0], ["ingest", "https://v.example/watch?v=1", { title: "", description: "Source: A video – https://v.example/watch?v=1", tags: ["cats", "funny"], people: [3] }]);
});

test("a picture the browser can fetch is uploaded and then described", async () => {
  const api = fakeApi();
  globalThis.fetch = reply("PNGDATA", "image/png");
  try {
    const r = await sendClip(api, { kind: "media", url: "https://cdn.example/cat.png", pageUrl: "https://p.example/", pageTitle: "Cats" }, { title: "My cat", description: "", tags: ["cat"], people: [] }, { includeSource: true });
    assert.deepEqual(r, { status: "saved", id: 5 });
    assert.deepEqual(api.calls[0].slice(0, 3), ["upload", "image/png", "cat.png"]);
    assert.deepEqual(api.calls[1], ["patch", 5, { title: "My cat", description: "Source: Cats – https://p.example/", tags: ["cat"] }]);
  } finally { restore(); }
});

test("with nothing typed nothing is patched except the source line, and no title is invented for media", async () => {
  const api = fakeApi();
  globalThis.fetch = reply("x", "video/mp4");
  try {
    await sendClip(api, { kind: "media", url: "https://c.example/a.mp4", pageUrl: "https://p.example/", pageTitle: "" }, { title: "", description: "", tags: [], people: [] }, { includeSource: false });
    assert.deepEqual(api.calls.map((c) => c[0]), ["upload"]);
  } finally { restore(); }
});

test("when the browser cannot fetch the file, Drollery is asked to download it", async () => {
  for (const make of [reply("<html>", "text/html"), reply("", "image/png", false), async () => { throw new TypeError("blocked"); }, reply("x", "image/png", true, { "content-length": String(400 * 1024 * 1024) })]) {
    const api = fakeApi();
    globalThis.fetch = make;
    try {
      const r = await sendClip(api, { kind: "media", url: "https://c.example/a.png", pageUrl: "https://p.example/", pageTitle: "" }, { title: "T", description: "", tags: [], people: [] }, {});
      assert.equal(r.status, "queued");
      assert.equal(api.calls[0][0], "ingest"); assert.equal(api.calls[0][2].title, "T");
    } finally { restore(); }
  }
});

test("a file Drollery already has keeps its title and gains the tags", async () => {
  const api = fakeApi({ upload: { id: 9, created: false } });
  globalThis.fetch = reply("x", "image/png");
  try {
    const r = await sendClip(api, { kind: "media", url: "https://c.example/a.png", pageUrl: "", pageTitle: "" }, { title: "Other", description: "other", tags: ["new"], people: [1] }, {});
    assert.deepEqual(r, { status: "duplicate", id: 9 });
    assert.deepEqual(api.calls.map((c) => c[0]), ["upload", "get", "patch"]);
    assert.deepEqual(api.calls[2], ["patch", 9, { tags: ["old", "new"] }]);            // no title, no description, no people
  } finally { restore(); }
});

test("a screenshot is uploaded as a png", async () => {
  const api = fakeApi();
  const dataUrl = "data:image/png;base64," + Buffer.from("fakepng").toString("base64");
  globalThis.fetch = async (u) => ({ blob: async () => new Blob([Buffer.from("fakepng")], { type: "image/png" }) });
  try {
    const r = await sendClip(api, { kind: "image", dataUrl, pageUrl: "https://p.example/", pageTitle: "Page" }, { title: "", description: "", tags: [], people: [] }, { includeSource: true });
    assert.equal(r.status, "saved");
    assert.deepEqual(api.calls[0].slice(0, 3), ["upload", "image/png", "screenshot.png"]);
    assert.equal(api.calls[1][2].title, "Page");                                       // a screenshot is named after its page
  } finally { restore(); }
});

test("nothing to send is an error, not a silent success", async () => {
  await assert.rejects(sendClip(fakeApi(), { kind: "nope" }, { tags: [] }, {}), /Nothing to send/);
});

test("when the browser cannot get a file, Drollery is told which page it was on", async () => {
  const api = fakeApi();
  globalThis.fetch = async () => { throw new TypeError("blocked by CORS"); };
  try {
    const r = await sendClip(api, { kind: "media", url: "https://img.example/x", pageUrl: "https://p.example/gallery", pageTitle: "Gallery" }, { title: "", description: "", tags: [], people: [] }, { includeSource: false });
    assert.deepEqual(r, { status: "queued", jobId: 7 });
    assert.equal(api.calls[0][2].referer, "https://p.example/gallery");
  } finally { restore(); }
});

function fakeArea() {
  const data = {};
  return { data, get: async (k) => (k in data ? { [k]: structuredClone(data[k]) } : {}), set: async (o) => { Object.assign(data, structuredClone(o)); } };
}
const typed = { title: "My cat", description: "Mine", tags: ["cat"], people: [3] };
const media = { kind: "media", url: "https://c.example/cat.png", pageUrl: "https://p.example/", pageTitle: "Cats" };
function failingOnce(status = 500) {
  const api = fakeApi();
  const patch = api.patch;
  let failed = false;
  api.patch = async (...a) => { await patch(...a); if (!failed) { failed = true; throw Object.assign(new Error("boom"), { status }); } return {}; };
  return api;
}

test("when the details do not arrive, saving again sends them to the same item, as they are typed now", async () => {
  const api = failingOnce(), area = fakeArea();
  globalThis.fetch = reply("x", "image/png");
  try {
    await assert.rejects(sendClip(api, media, typed, { unfinished: createUnfinished(area) }), /file is saved, but its details are not.*boom/);
    api.calls.length = 0;
    const r = await sendClip(api, media, { ...typed, title: "Better title" }, { unfinished: createUnfinished(area) });          // a new popup, the same storage
    assert.deepEqual(r, { status: "saved", id: 5 });
    assert.deepEqual(api.calls, [["patch", 5, { title: "Better title", description: "Mine", tags: ["cat"], people: [3] }]]);
    assert.deepEqual(area.data.unfinished, {});
  } finally { restore(); }
});

test("a clip that went through is not remembered", async () => {
  const area = fakeArea();
  globalThis.fetch = reply("x", "image/png");
  try {
    await sendClip(fakeApi(), media, typed, { unfinished: createUnfinished(area) });
    assert.deepEqual(area.data.unfinished, {});
  } finally { restore(); }
});

test("an unfinished upload is only taken up for the same clip on the same server, and not after an hour", async () => {
  for (const [draft, base, later] of [[{ ...media, url: "https://c.example/dog.png" }, undefined, 0], [media, "http://other.example", 0], [media, undefined, 61 * 60 * 1000]]) {
    const api = failingOnce(), area = fakeArea();
    let time = 1000;
    const options = { unfinished: createUnfinished(area, () => time) };
    globalThis.fetch = reply("x", "image/png");
    try {
      await assert.rejects(sendClip(api, media, typed, options));
      api.calls.length = 0; api.base = base; time += later;
      await sendClip(api, draft, typed, options);
      assert.equal(api.calls[0][0], "upload");
    } finally { restore(); }
  }
});

test("an unfinished item that was deleted in Drollery is uploaded again", async () => {
  const api = fakeApi(), area = fakeArea(), options = { unfinished: createUnfinished(area) };
  const answers = [500, 404];
  const patch = api.patch;
  api.patch = async (...a) => { await patch(...a); const status = answers.shift(); if (status) throw Object.assign(new Error("no"), { status }); };
  globalThis.fetch = reply("x", "image/png");
  try {
    await assert.rejects(sendClip(api, media, typed, options));
    api.calls.length = 0;
    assert.equal((await sendClip(api, media, typed, options)).status, "saved");
    assert.deepEqual(api.calls.map((c) => c[0]), ["patch", "upload", "patch"]);
  } finally { restore(); }
});

test("a storage that fails does not stop a save or hide the real error", async () => {
  const broken = { get: async () => { throw new Error("storage"); }, set: async () => { throw new Error("storage"); } };
  globalThis.fetch = reply("x", "image/png");
  try {
    assert.equal((await sendClip(fakeApi(), media, typed, { unfinished: createUnfinished(broken) })).status, "saved");
    await assert.rejects(sendClip(failingOnce(), media, typed, { unfinished: createUnfinished(broken) }), /boom/);
  } finally { restore(); }
});

/** An answer without a length that would go on for `chunks` pieces of 10 bytes; says how far it was read and whether it was stopped. */
function endless(chunks) {
  const seen = { pulled: 0, aborted: false };
  const fetch = async (url, { signal }) => {
    signal.addEventListener("abort", () => { seen.aborted = true; });
    const body = new ReadableStream({ pull(c) { if (seen.pulled === chunks) return c.close(); seen.pulled++; c.enqueue(new Uint8Array(10)); } }, { highWaterMark: 0 });
    return new Response(body, { headers: { "content-type": "video/mp4" } });
  };
  return { seen, fetch };
}
const nothingTyped = { title: "", description: "", tags: [], people: [] };

test("a file that turns out too big is not read to the end, and Drollery downloads it", async () => {
  const api = fakeApi(), { seen, fetch } = endless(1000);
  globalThis.fetch = fetch;
  try {
    const r = await sendClip(api, { kind: "media", url: "https://c.example/a.mp4", pageUrl: "", pageTitle: "" }, nothingTyped, { maxBytes: 35 });
    assert.equal(r.status, "queued");
    assert.deepEqual(api.calls.map((c) => c[0]), ["ingest"]);
    assert.deepEqual(seen, { pulled: 4, aborted: true });
  } finally { restore(); }
});

test("a file of exactly the limit is uploaded whole", async () => {
  const api = fakeApi(), { seen, fetch } = endless(4);
  globalThis.fetch = fetch;
  try {
    await sendClip(api, { kind: "media", url: "https://c.example/a.mp4", pageUrl: "", pageTitle: "" }, nothingTyped, { maxBytes: 40 });
    assert.deepEqual(api.calls[0], ["upload", "video/mp4", "a.mp4", 40]);
    assert.equal(seen.aborted, false);
  } finally { restore(); }
});

test("once the agreement is taken back nothing more is sent or fetched, also by a client that is already there", async () => {
  let agreed = true;
  const api = new Drollery("https://lib.example.org", "k", { allowed: async () => agreed });
  const real = globalThis.fetch, asked = [];
  globalThis.fetch = async (url) => { asked.push(url); return new Response(JSON.stringify({ job_id: 1 }), { headers: { "content-type": "application/json" } }); };
  try {
    await sendClip(api, { kind: "link", url: "https://v.example/1" }, {});
    agreed = false;
    await assert.rejects(sendClip(api, { kind: "link", url: "https://v.example/2" }, {}), /withdrawn/);
    await assert.rejects(sendClip(api, { kind: "media", url: "https://p.example/a.png" }, {}), /withdrawn/);
    await assert.rejects(api.tags("a"), /withdrawn/);
    assert.equal(await api.picture("/p/1"), null);
    assert.equal(asked.length, 1);
  } finally { globalThis.fetch = real; }
});
