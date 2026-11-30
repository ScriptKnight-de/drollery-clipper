import "./english.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { captureFullPage, MAX_HEIGHT, MAX_AREA } from "../src/lib/fullshot.js";

const canvases = [];
globalThis.OffscreenCanvas = class {
  constructor(width, height) { Object.assign(this, { width, height, drawn: [] }); canvases.push(this); }
  getContext() { return { drawImage: (...a) => this.drawn.push(a) }; }
  async convertToBlob() { return new Blob(["x"], { type: "image/png" }); }
};
globalThis.FileReader = class { readAsDataURL() { this.result = "data:image/png;base64,eA=="; queueMicrotask(() => this.onload()); } };

/** A browser showing one page: `height` tall, in a window of 1000 x `view`, `dpr` picture pixels per CSS pixel. */
function browser({ height, view = 500, dpr = 1, shrinkTo, leaveAt, goneAt, escAt }) {
  const log = { shots: [], settled: [], restored: 0, waits: [] };
  let y = 0, active = true, real = height;
  globalThis.fetch = async () => ({ blob: async () => new Blob(["p"]) });
  globalThis.createImageBitmap = async () => ({ width: 1000 * dpr, height: view * dpr });
  const steps = {
    preparePage: () => ({ height, view, width: 1000, dpr }),
    wasStopped: () => escAt !== undefined && log.shots.length >= escAt,
    scrollPage: (to) => { if (shrinkTo && to > 0) real = shrinkTo; y = Math.max(0, Math.min(to, real - view)); },
    settlePage: (first, last) => { log.settled.push([first, last]); return log.shots.length === goneAt ? null : { y }; },
    restorePage: () => { log.restored++; },
  };
  const ext = {
    scripting: { executeScript: async ({ func, args }) => [{ result: steps[func.name](...args) }] },
    tabs: {
      get: async () => ({ id: 4, windowId: 2, active }),
      captureVisibleTab: async () => { log.shots.push(y); if (log.shots.length === leaveAt) active = false; return "data:image/png;base64,eA=="; },
    },
  };
  return { ext, log, options: { sleep: async (ms) => { log.waits.push(ms); } } };
}
const run = (b) => { canvases.length = 0; return captureFullPage(b.ext, 4, b.options); };
const places = () => canvases[0].drawn.map((a) => a[6]);          // where each part is drawn, from the top

test("the page is taken a screen at a time to its end, bars once at the top and once at the bottom, and then restored", async () => {
  const b = browser({ height: 1200, dpr: 2 });
  const r = await run(b);
  assert.deepEqual([r.cut, r.still], [false, false]);
  assert.deepEqual(b.log.shots, [0, 500, 700]);
  assert.deepEqual(b.log.settled, [[true, false], [false, false], [false, true]]);
  assert.deepEqual([canvases[0].width, canvases[0].height], [2000, 2400]);
  assert.deepEqual(places(), [0, 1000, 1400]);
  assert.equal(b.log.restored, 1);
});

test("two pictures are never taken less than half a second apart (Chrome allows two a second)", async () => {
  const b = browser({ height: 1500 });
  await run(b);
  assert.equal(b.log.waits.length, 2 * b.log.shots.length);
  assert.ok(b.log.waits[0] + b.log.waits[1] > 500);
});

test("a page that does not scroll gives one picture and says so", async () => {
  const b = browser({ height: 500 });
  const r = await run(b);
  assert.deepEqual([r.still, r.cut, b.log.shots.length], [true, false, 1]);
  assert.deepEqual(b.log.settled, [[true, true]]);
});

test("a very long page is cut at the limit and says so", async () => {
  for (const dpr of [1, 3]) {
    const b = browser({ height: 500_000, dpr });
    const r = await run(b);
    assert.equal(r.cut, true);
    const c = canvases[0];
    assert.ok(c.height <= MAX_HEIGHT && c.width * c.height <= MAX_AREA, `${c.width} x ${c.height}`);
    assert.ok(c.height > MAX_AREA / c.width - 10 || c.height > MAX_HEIGHT - 10);
    assert.equal(b.log.settled.at(-1)[1], true);
  }
});

test("a page that gets shorter on the way ends there, without an empty stretch", async () => {
  const b = browser({ height: 3000, shrinkTo: 800 });
  await run(b);
  assert.deepEqual(b.log.shots, [0, 300]);
  assert.deepEqual(b.log.settled.at(-1), [false, true]);
  assert.equal(canvases.at(-1).height, 800);
});

test("switching to another tab stops it, even while a picture is being taken, and the page is restored", async () => {
  const b = browser({ height: 3000, leaveAt: 2 });
  await assert.rejects(run(b), /no longer in front/);
  assert.equal(b.log.shots.length, 2);
  assert.equal(canvases[0].drawn.length, 1);                                 // the picture of the moment of the switch is thrown away
  assert.equal(b.log.restored, 1);
});

test("a page that was replaced on the way stops it", async () => {
  const b = browser({ height: 3000, goneAt: 1 });
  await assert.rejects(run(b), /page changed/);
  assert.equal(b.log.restored, 1);
});

test("Esc stops it without a picture, also during the last one, and the page is restored", async () => {
  for (const [escAt, taken] of [[0, 0], [2, 2], [6, 6]]) {
    const b = browser({ height: 3000, escAt });
    assert.deepEqual(await run(b), { stopped: true });
    assert.equal(b.log.shots.length, taken);
    assert.equal(b.log.restored, 1);
  }
});
