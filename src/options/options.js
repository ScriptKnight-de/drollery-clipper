import { ext } from "../lib/ext.js";
import * as settings from "../lib/settings.js";
import { Drollery } from "../lib/api.js";
import { normalizeServer } from "../lib/clip.js";
import { t, translatePage } from "../lib/i18n.js";

const $ = (id) => document.getElementById(id);
const ALL_SITES = { origins: ["http://*/*", "https://*/*"] };

(async function init() {
  translatePage();
  const s = await settings.load();
  $("server").value = s.server; $("key").value = s.key;
  $("includeSource").checked = s.includeSource; $("defaultTags").value = s.defaultTags;
  $("download").checked = await ext.permissions.contains(ALL_SITES);
  $("consent").checked = s.consent === settings.CONSENT_VERSION;
  // taking the agreement back counts at once; giving it counts with "Save"
  $("consent").addEventListener("change", async () => {
    if ($("consent").checked) return say("");
    await settings.save({ consent: 0 });
    say(t("consentWithdrawn"));
  });

  showShortcut();
  warn();
  let typing;
  $("server").addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(warn, 600); });          // not at every letter
  $("server").addEventListener("change", warn);

  $("show-key").addEventListener("click", () => {
    const show = $("key").type === "password";
    $("key").type = show ? "text" : "password"; $("show-key").textContent = show ? t("hide") : t("show"); $("show-key").setAttribute("aria-pressed", String(show));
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

/** The key the browser really gave the toolbar button: it assigns none when another extension has the suggested one. */
async function showShortcut() {
  const command = (await ext.commands?.getAll?.())?.find((c) => c.name === "_execute_action");
  $("shortcut").textContent = command?.shortcut ? t("shortcutIs", command.shortcut) : t("shortcutNone");
}

/** The region stays on the page and only its content changes, so that screen readers announce it. */
function warn() {
  const server = normalizeServer($("server").value);
  const box = $("server-warning"), text = server.needsHttps ? server.error : "";
  if (box.textContent === text) return;
  box.textContent = text;
  box.className = text ? "note bad" : "";
}

function say(text, kind = "") { const el = $("status"); el.textContent = text; el.className = `status ${kind}`; }

async function connect(keep) {
  const server = normalizeServer($("server").value), key = $("key").value.trim();
  if (!server.ok) return say(server.error, "bad");
  if (!key) return say(t("pasteKey"), "bad");
  if (!$("consent").checked) { $("consent").focus(); return say(t("needConsent"), "bad"); }
  say(t("connecting"));
  // the browser asks the person once for access to this address; it has to be asked for in response to this click
  const granted = await ext.permissions.request({ origins: [server.origin + "/*"] });
  if (!granted) return say(t("needPermission"), "bad");
  try {
    const me = await new Drollery(server.url, key).me();
    if (keep && $("consent").checked) { await settings.save({ server: server.url, key, consent: settings.CONSENT_VERSION }); $("server").value = server.url; }
    say((keep ? t("savedDot") + " " : "") + (me.version ? t("connectedAsV", me.version, me.username) : t("connectedAs", me.username)), "ok");
  } catch (e) { say(e.message, "bad"); }
}
