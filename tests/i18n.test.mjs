import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { en } from "./english.mjs";
import { t } from "../src/lib/i18n.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const de = JSON.parse(readFileSync(join(root, "_locales/de/messages.json"), "utf8"));
const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const sources = walk(root).filter((f) => /\.(js|html)$/.test(f)).map((f) => [f, readFileSync(f, "utf8")]);
const manifest = readFileSync(join(root, "manifest.json"), "utf8");

// every key a page, script or the manifest asks for
function keysUsed() {
  const used = new Set();
  for (const [, text] of sources) {
    for (const m of text.matchAll(/\bt\("([A-Za-z0-9_]+)"\s*[,)]/g)) used.add(m[1]);
    for (const m of text.matchAll(/data-i18n(?:-[a-z-]+)?="([A-Za-z0-9_]+)"/g)) used.add(m[1]);
    for (const m of text.matchAll(/data-title-key="([A-Za-z0-9_]+)"/g)) used.add(m[1]);
    for (const m of text.matchAll(/getMessage\?*\.?\("([A-Za-z0-9_]+)"/g)) used.add(m[1]);
    for (const m of text.matchAll(/say\("([A-Za-z0-9_]+)"/g)) used.add(m[1]);
  }
  for (const m of manifest.matchAll(/__MSG_([A-Za-z0-9_]+)__/g)) used.add(m[1]);
  return used;
}

test("English and German have exactly the same messages", () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
});

test("every message the code asks for exists, and no message is left unused", () => {
  const used = keysUsed();
  for (const key of used) assert.ok(en[key], `missing message ${key}`);
  // keys that are put together or picked from a table in code: "kind" + Image/Video/Audio, and the label of the save button
  const built = new Set(["kindImage", "kindVideo", "kindAudio", "filterVideos", "filterSounds", "saveLink", "saveText"]);
  for (const key of Object.keys(en)) assert.ok(used.has(key) || built.has(key), `unused message ${key}`);
});

test("a message has the same placeholders in both languages", () => {
  const holes = (m) => (m.message.match(/\$[A-Z0-9_]+\$/g) ?? []).sort().join();
  for (const key of Object.keys(en)) {
    assert.equal(holes(de[key]), holes(en[key]), key);
    assert.deepEqual(Object.keys(de[key].placeholders ?? {}), Object.keys(en[key].placeholders ?? {}), key);
  }
});

test("the German messages are German, not copies (apart from names and words both languages share)", () => {
  const same = Object.keys(en).filter((k) => en[k].message === de[k].message);
  const shared = new Set(["extName", "extShort", "tabLink", "tabShot", "tabText", "fieldTags", "descPlaceholder", "kindVideo", "kindAudio", "filterVideos", "filterSounds", "regionKey"]);
  for (const key of same) assert.ok(shared.has(key), `${key} is not translated`);
  assert.ok(same.length < 15);
});

test("t() fills the placeholders, in order", () => {
  assert.equal(t("signedInAs", "ada"), "Signed in as ada");
  assert.equal(t("connectedAsV", "0.17.3", "ada"), "Connected to Drollery 0.17.3 as ada");
  assert.equal(t("errOther", 418), "Drollery answered with an error (418)");
  assert.equal(t("noSuchKey"), "noSuchKey");
});

test("the manifest takes its words from the messages and names the default language", () => {
  const m = JSON.parse(manifest);
  assert.equal(m.default_locale, "en");
  assert.match(m.name, /^__MSG_/); assert.match(m.description, /^__MSG_/); assert.match(m.action.default_title, /^__MSG_/);
});

test("no page keeps an English word that was meant to be translated: every static text has a data-i18n", () => {
  for (const [file, text] of sources.filter(([f]) => f.endsWith(".html"))) {
    const stripped = text.replace(/<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>|<style[\s\S]*?<\/style>|<head>[\s\S]*?<\/head>/g, "");
    for (const m of stripped.matchAll(/<(b|span|p|h1|h2|label|button|small|li)\b([^>]*)>([^<]*[A-Za-z]{3,}[^<]*)</g)) {
      if (m[3].trim() === "Drollery") continue;                       // the name of the product is the same everywhere
      assert.ok(/data-i18n/.test(m[2]), `${file}: "${m[3].trim().slice(0, 40)}" is not translated`);
    }
  }
});
