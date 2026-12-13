import { ext } from "./ext.js";
import { normalizeServer, parseTags } from "./clip.js";

// What the person agreed to on the options page before anything may be sent. Raise it when what is sent changes: everyone is then
// asked again.
export const CONSENT_VERSION = 1;

export const DEFAULTS = { server: "", key: "", includeSource: true, defaultTags: "", consent: 0 };

export async function load() {
  const stored = await ext.storage.local.get("settings");
  return { ...DEFAULTS, ...(stored.settings ?? {}) };
}

export async function save(patch) {
  const next = { ...(await load()), ...patch };
  await ext.storage.local.set({ settings: next });
  return next;
}

/** True when there is an address that may be used, a key, and the person's agreement. Nothing is sent without all three. */
export function configured(s) {
  return Boolean(s.consent === CONSENT_VERSION && s.server && s.key && normalizeServer(s.server).ok);
}

/** True while the stored settings still allow sending to the server and with the key that `s` was read with. */
export async function stillAllowed(s) {
  const now = await load();
  return configured(now) && now.server === s.server && now.key === s.key;
}

export function defaultTagList(s) {
  return parseTags(s.defaultTags);
}
