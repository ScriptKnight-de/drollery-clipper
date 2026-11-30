import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync, statSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
process.env.CLIPPER_CRX_KEY = join(tmpdir(), `drollery-clipper-test-key-${process.pid}.pem`);          // never the real signing key
import { build, manifestFor } from "../scripts/build.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = JSON.parse(readFileSync(join(root, "src/manifest.json"), "utf8"));

// never the real dist/: it holds the release files, and a test build is signed with a throwaway key
const outDir = mkdtempSync(join(tmpdir(), "drollery-clipper-test-dist-"));
after(() => { rmSync(outDir, { recursive: true, force: true }); rmSync(process.env.CLIPPER_CRX_KEY, { force: true }); });

function walk(dir) { return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; }); }

test("the two manifests differ only where the browsers differ", () => {
  const c = manifestFor("chrome", base), f = manifestFor("firefox", base);
  assert.equal(c.manifest_version, 3); assert.equal(f.manifest_version, 3);
  assert.equal(c.background.service_worker, "background.js"); assert.equal(c.background.scripts, undefined);
  assert.deepEqual(f.background.scripts, ["background.js"]); assert.equal(f.background.service_worker, undefined);
  const gecko = f.browser_specific_settings.gecko;
  assert.equal(gecko.id, "drollery-clipper@scriptknight.de");                          // permanent: another ID is another add-on
  assert.ok(parseInt(gecko.strict_min_version, 10) >= 140);                            // older ones would not ask for data consent
  assert.deepEqual([...gecko.data_collection_permissions.required].sort(), ["authenticationInfo", "browsingActivity", "websiteContent"]);
  assert.equal(c.browser_specific_settings, undefined);
  const strip = ({ background, browser_specific_settings, minimum_chrome_version, ...rest }) => rest;
  assert.deepEqual(strip(c), strip(f));
});

test("permissions stay small: no access to all sites unless the person grants it", () => {
  assert.ok(!base.host_permissions);
  assert.deepEqual([...base.permissions].sort(), ["activeTab", "contextMenus", "scripting", "storage", "unlimitedStorage"]);
  assert.deepEqual(base.optional_host_permissions, ["http://*/*", "https://*/*"]);
  assert.ok(!base.content_scripts);                                                    // nothing runs on a page until the person clicks
});

test("a build has every file the manifest names, and a package in each browser's own format", () => {
  const out = build(outDir);
  assert.equal(out.length, 2);
  for (const r of out) for (const f of [r.dir, ...r.files]) assert.ok(f.startsWith(outDir), `built outside the test folder: ${f}`);
  const names = out.flatMap((r) => r.files.map((f) => f.split("/").pop())).sort();
  assert.deepEqual(names, [`drollery-clipper-chrome-${base.version}.crx`, `drollery-clipper-chrome-${base.version}.zip`, `drollery-clipper-firefox-${base.version}.xpi`]);
  for (const r of out) for (const f of r.files) assert.ok(existsSync(f), f);
  for (const { dir, zip, browser } of out) {
    const m = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    const named = [...Object.values(m.icons), ...Object.values(m.action.default_icon), m.action.default_popup, m.options_ui.page, "background.js"];
    for (const f of named) assert.ok(existsSync(join(dir, f)), `${browser}: ${f}`);
    assert.ok(existsSync(zip), zip);
    const listing = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).split("\n");
    assert.ok(listing.includes("manifest.json") && listing.includes("popup/popup.html"));
    assert.ok(!listing.some((n) => n.endsWith("icon.svg")));
  }
});

test("every page and script a built page loads exists, and nothing is loaded from outside", () => {
  const dir = build(outDir)[0].dir;
  for (const file of walk(dir).filter((f) => f.endsWith(".html"))) {
    const html = readFileSync(file, "utf8");
    const loaded = html.replace(/<a\b[^>]*>/g, "");
    for (const [, ref] of loaded.matchAll(/(?:src|href)="([^"]+)"/g)) {
      assert.ok(!/^(https?:)?\/\//.test(ref), `${file} loads ${ref}`);
      assert.ok(existsSync(join(dirname(file), ref)), `${file}: ${ref} is missing`);
    }
    assert.ok(!/<script(?![^>]*src=)[^>]*>/i.test(html), `${file} has an inline script`);          // extension pages do not allow them
    assert.ok(!/\son\w+="/i.test(html), `${file} has an inline handler`);
  }
});

test("every script parses", () => {
  const dir = build(outDir)[0].dir;
  for (const file of walk(dir).filter((f) => f.endsWith(".js"))) execFileSync(process.execPath, ["--check", file]);
});

test("every import resolves to a file", () => {
  const dir = build(outDir)[1].dir;
  for (const file of walk(dir).filter((f) => f.endsWith(".js"))) {
    for (const [, ref] of readFileSync(file, "utf8").matchAll(/from "(\.[^"]+)"/g)) assert.ok(existsSync(join(dirname(file), ref)), `${file}: ${ref}`);
  }
});

test("version numbers agree", () => {
  assert.equal(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version, base.version);
});

test("the .crx wraps exactly the Chrome zip, and the .xpi is the Firefox files in a zip with the manifest at its root", () => {
  const out = build(outDir);
  const chrome = out.find((r) => r.browser === "chrome"), firefox = out.find((r) => r.browser === "firefox");
  const crx = readFileSync(chrome.crx);
  assert.equal(crx.subarray(0, 4).toString(), "Cr24");
  assert.deepEqual(crx.subarray(12 + crx.readUInt32LE(8)), readFileSync(chrome.zip));
  assert.match(chrome.id, /^[a-p]{32}$/);
  for (const r of [chrome, firefox]) assert.ok(execFileSync("unzip", ["-Z1", r.zip], { encoding: "utf8" }).split("\n").includes("manifest.json"));
  assert.ok(firefox.zip.endsWith(".xpi"));
  const inFirefox = JSON.parse(execFileSync("unzip", ["-p", firefox.zip, "manifest.json"], { encoding: "utf8" }));
  assert.ok(inFirefox.browser_specific_settings.gecko.id);
  assert.ok(execFileSync("unzip", ["-Z1", firefox.zip], { encoding: "utf8" }).includes("_locales/de/messages.json"));          // both languages in the one package
});
