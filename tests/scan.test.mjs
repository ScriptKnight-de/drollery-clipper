// The page scan is handed to scripting.executeScript as a function, so it must work with nothing but the page's globals.
import test from "node:test";
import assert from "node:assert/strict";
import { scanPage } from "../src/content/scan.js";

const box = (w, h) => () => ({ width: w, height: h });

test("scanPage finds images, videos, sounds and the page picture, biggest first", () => {
  const big = { currentSrc: "https://site.example/big.jpg", src: "", naturalWidth: 800, naturalHeight: 600, alt: "big", getBoundingClientRect: box(400, 300) };
  const icon = { currentSrc: "https://site.example/icon.png", src: "", naturalWidth: 16, naturalHeight: 16, alt: "", getBoundingClientRect: box(16, 16) };
  const small = { currentSrc: "", src: "/pics/small.png", naturalWidth: 100, naturalHeight: 100, alt: "", getBoundingClientRect: box(50, 50) };
  const video = { currentSrc: "https://site.example/v.mp4", src: "", poster: "/p.jpg", videoWidth: 640, videoHeight: 360, querySelector: () => null, getBoundingClientRect: box(320, 180) };
  const audio = { currentSrc: "https://site.example/a.mp3", src: "", querySelector: () => null, getBoundingClientRect: box(300, 30) };
  const og = { content: "https://site.example/og.jpg" };
  Object.assign(globalThis, {
    location: { href: "https://site.example/page" },
    getSelection: () => "  chosen words ",
    document: {
      images: [big, icon, small], title: "A page",
      querySelectorAll: (sel) => (sel === "video" ? [video] : sel === "audio" ? [audio] : []),
      querySelector: (sel) => (sel === 'meta[property="og:image"]' ? og : null),
    },
  });
  const r = scanPage();
  assert.equal(r.title, "A page");
  assert.equal(r.selection, "chosen words");
  assert.deepEqual(r.media.map((m) => m.url), [
    "https://site.example/big.jpg", "https://site.example/v.mp4", "https://site.example/a.mp3", "https://site.example/pics/small.png", "https://site.example/og.jpg"]);
  assert.deepEqual(r.media.map((m) => m.kind), ["image", "video", "audio", "image", "image"]);   // the 16 px icon is left out
});
