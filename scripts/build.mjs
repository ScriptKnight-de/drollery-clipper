// Builds the extension for both browsers from src/:
//   dist/chrome, dist/firefox                        the folders (for "Load unpacked" and "Load Temporary Add-on")
//   dist/drollery-clipper-chrome-<version>.crx       Chrome's own format, signed with your key (see crx.mjs)
//   dist/drollery-clipper-chrome-<version>.zip       the same files as a zip, which is what the Chrome Web Store takes
//   dist/drollery-clipper-firefox-<version>.xpi      Firefox's own format (a zip with this ending); Mozilla signs it for a permanent install
// The two browsers differ only in the manifest (how the background script is declared, and Firefox's extension id).
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { packCrx, loadOrMakeKey } from "./crx.mjs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");

export function manifestFor(browser, base) {
  const m = structuredClone(base);
  if (browser === "chrome") {
    m.background = { service_worker: "background.js", type: "module" };
    m.minimum_chrome_version = "123";                     // light-dark() in the stylesheets
  } else {
    m.background = { scripts: ["background.js"], type: "module" };
    // The ID is permanent: another one is another add-on. What is declared here is what goes to the person's own server; Mozilla
    // counts that as transmission. Firefox 140 is the first that shows this declaration and asks for consent when installing.
    m.browser_specific_settings = { gecko: { id: "drollery-clipper@scriptknight.de", strict_min_version: "140.0",
      data_collection_permissions: { required: ["authenticationInfo", "browsingActivity", "websiteContent"] } } };
  }
  return m;
}

/** Builds into `dist` (emptied first). The tests pass a folder of their own, so that they never touch the release files. */
export function build(dist = join(root, "dist")) {
  const base = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));
  rmSync(dist, { recursive: true, force: true });
  const out = [];
  for (const browser of ["chrome", "firefox"]) {
    const dir = join(dist, browser);
    mkdirSync(dir, { recursive: true });
    cpSync(src, dir, { recursive: true, filter: (p) => !p.endsWith("manifest.json") && !p.endsWith("icon.svg") });
    writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifestFor(browser, base), null, 2) + "\n");
    const zip = join(dist, `drollery-clipper-${browser}-${base.version}.${browser === "firefox" ? "xpi" : "zip"}`);
    if (existsSync(zip)) rmSync(zip);
    zipFolder(dir, zip);
    const files = [zip];
    if (browser === "chrome") {
      const crx = join(dist, `drollery-clipper-chrome-${base.version}.crx`);
      const packed = packCrx(readFileSync(zip), loadOrMakeKey());
      writeFileSync(crx, packed.crx);
      files.unshift(crx);
      out.push({ browser, dir, zip, crx, id: packed.id, files });
    } else out.push({ browser, dir, zip, files });
  }
  return out;
}

function zipFolder(dir, zip) {
  try { execFileSync("zip", ["-q", "-r", "-X", zip, "."], { cwd: dir }); }
  catch {                                   // no zip program: Python writes the same archive, under exactly this name (.xpi too)
    execFileSync("python3", ["-c", [
      "import os, sys, zipfile",
      "out, src = sys.argv[1], sys.argv[2]",
      "with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:",
      "    for base, _, names in sorted(os.walk(src)):",
      "        for n in sorted(names):",
      "            p = os.path.join(base, n); z.write(p, os.path.relpath(p, src).replace(os.sep, '/'))",
    ].join("\n"), zip, dir]);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const r of build()) console.log(`${r.browser}: ${r.dir}\n${r.files.map((f) => "    " + f).join("\n")}${r.id ? "\n    extension id " + r.id : ""}`);
}
