// Builds one folder and one zip per browser from src/: dist/chrome, dist/firefox, dist/drollery-clipper-<browser>-<version>.zip.
// The two differ only in the manifest (how the background script is declared, and Firefox's extension id).
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src"), dist = join(root, "dist");

export function manifestFor(browser, base) {
  const m = structuredClone(base);
  if (browser === "chrome") {
    m.background = { service_worker: "background.js", type: "module" };
    m.minimum_chrome_version = "120";
  } else {
    m.background = { scripts: ["background.js"], type: "module" };
    m.browser_specific_settings = { gecko: { id: "clipper@drollery.example", strict_min_version: "128.0", data_collection_permissions: { required: ["none"] } } };
  }
  return m;
}

export function build() {
  const base = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));
  rmSync(dist, { recursive: true, force: true });
  const out = [];
  for (const browser of ["chrome", "firefox"]) {
    const dir = join(dist, browser);
    mkdirSync(dir, { recursive: true });
    cpSync(src, dir, { recursive: true, filter: (p) => !p.endsWith("manifest.json") && !p.endsWith("icon.svg") });
    writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifestFor(browser, base), null, 2) + "\n");
    const zip = join(dist, `drollery-clipper-${browser}-${base.version}.zip`);
    if (existsSync(zip)) rmSync(zip);
    zipFolder(dir, zip);
    out.push({ browser, dir, zip });
  }
  return out;
}

function zipFolder(dir, zip) {
  try { execFileSync("zip", ["-q", "-r", "-X", zip, "."], { cwd: dir }); }
  catch { execFileSync("python3", ["-c", "import shutil,sys; shutil.make_archive(sys.argv[1][:-4], 'zip', sys.argv[2])", zip, dir]); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const r of build()) console.log(`${r.browser}: ${r.dir}  ->  ${r.zip}`);
}
