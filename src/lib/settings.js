import { ext } from "./ext.js";
import { normalizeServer, parseTags } from "./clip.js";

export const DEFAULTS = { server: "", key: "", includeSource: true, defaultTags: "", openAfter: false };

export async function load() {
  const stored = await ext.storage.local.get("settings");
  return { ...DEFAULTS, ...(stored.settings ?? {}) };
}

export async function save(patch) {
  const next = { ...(await load()), ...patch };
  await ext.storage.local.set({ settings: next });
  return next;
}

/** True when there is an address and a key. */
export function configured(s) {
  return Boolean(s.server && s.key && normalizeServer(s.server).ok);
}

export function defaultTagList(s) {
  return parseTags(s.defaultTags);
}
