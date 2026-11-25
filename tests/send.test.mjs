import "./english.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { sendClip } from "../src/lib/send.js";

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
const reply = (body, type, ok = true, headers = {}) => async () => ({ ok, headers: { get: (k) => headers[k.toLowerCase()] ?? null }, blob: async () => new Blob([body], { type }) });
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
