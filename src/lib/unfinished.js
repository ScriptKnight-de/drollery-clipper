// Uploads whose title, description, tags or people did not arrive. Saving the same thing again must send those to the item that is
// already there: a second upload is answered with "already in the library", and then only the tags are added. Kept in the extension's
// storage, because the popup closes and the background script is stopped between two tries.
const NAME = "unfinished";
const KEEP = 60 * 60 * 1000;            // an hour: later, the item may have been edited in Drollery, or the address may hold another file
const MOST = 20;

/** What makes two tries the same clip on the same server. Hashed, because a screenshot is megabytes of text. */
export async function draftKey(server, draft) {
  const what = draft.kind === "text" ? [draft.text, draft.pageUrl] : [draft.kind === "image" ? draft.dataUrl : draft.url];
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([server, draft.kind, ...what])));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** `area` is ext.storage.local. A storage that fails only costs the memory: it never stops a save or hides the real error. */
export function createUnfinished(area, now = Date.now) {
  const read = async () => Object.entries((await area.get(NAME))[NAME] ?? {}).filter(([, e]) => now() - e.at < KEEP);
  const change = async (key, entry) => {
    try {
      const rest = (await read()).filter(([k]) => k !== key);
      if (entry) rest.push([key, entry]);
      await area.set({ [NAME]: Object.fromEntries(rest.slice(-MOST)) });
    } catch { /* see above */ }
  };
  return {
    async get(key) { try { return (await read()).find(([k]) => k === key)?.[1].id ?? null; } catch { return null; } },
    set: (key, id) => change(key, { id, at: now() }),
    prune: () => change(null, null),                                     // writes back only what has not expired
    delete: (key) => change(key, null),
  };
}
