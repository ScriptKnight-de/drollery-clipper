import { ext } from "../lib/ext.js";
import * as settings from "../lib/settings.js";
import { Drollery } from "../lib/api.js";
import { normalizeServer } from "../lib/clip.js";

const $ = (id) => document.getElementById(id);
const ALL_SITES = { origins: ["http://*/*", "https://*/*"] };

(async function init() {
  const s = await settings.load();
  $("server").value = s.server; $("key").value = s.key;
  $("includeSource").checked = s.includeSource; $("defaultTags").value = s.defaultTags;
  $("download").checked = await ext.permissions.contains(ALL_SITES);

  $("show-key").addEventListener("click", () => {
    const show = $("key").type === "password";
    $("key").type = show ? "text" : "password"; $("show-key").textContent = show ? "Hide" : "Show"; $("show-key").setAttribute("aria-pressed", String(show));
  });
  $("test").addEventListener("click", () => connect(false));
  $("form").addEventListener("submit", (e) => { e.preventDefault(); connect(true); });
  $("includeSource").addEventListener("change", () => settings.save({ includeSource: $("includeSource").checked }));
  $("defaultTags").addEventListener("change", () => settings.save({ defaultTags: $("defaultTags").value }));
  $("download").addEventListener("change", async () => {
    if ($("download").checked) $("download").checked = await ext.permissions.request(ALL_SITES);
    else await ext.permissions.remove(ALL_SITES);
  });
})();

function say(text, kind = "") { const el = $("status"); el.textContent = text; el.className = `status ${kind}`; }

async function connect(keep) {
  const server = normalizeServer($("server").value), key = $("key").value.trim();
  if (!server.ok) return say(server.error, "bad");
  if (!key) return say("Paste an API key", "bad");
  say("Connecting…");
  // the browser asks the person once for access to this address; it has to be asked for in response to this click
  const granted = await ext.permissions.request({ origins: [server.origin + "/*"] });
  if (!granted) return say("The browser needs your permission to talk to this address", "bad");
  try {
    const me = await new Drollery(server.url, key).me();
    if (keep) { await settings.save({ server: server.url, key }); $("server").value = server.url; }
    say(`${keep ? "Saved. " : ""}Connected to Drollery${me.version ? " " + me.version : ""} as ${me.username}`, "ok");
  } catch (e) { say(e.message, "bad"); }
}
