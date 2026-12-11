// "Open in Drollery" uses the Drollery tab that is already there instead of opening one more every time.

const plain = (address) => address.replace(/#.*$/, "").replace(/\/+$/, "");

/**
 * Show `url` (a page of the Drollery at `base`). The browser only tells the addresses of tabs the clipper has permission for,
 * which includes the Drollery server. Public share pages (/s/…) are left alone: someone may be showing them.
 */
export async function openInDrollery(ext, base, url) {
  let tabs = [];
  try { tabs = await ext.tabs.query({}); } catch { /* then a new tab */ }
  const ours = tabs.filter((tab) => !tab.incognito && (plain(tab.url ?? "") === base || tab.url?.startsWith(base + "/")) && !tab.url.startsWith(base + "/s/"));
  const tab = ours.find((x) => plain(x.url) === plain(url)) ?? ours.find((x) => x.active) ?? ours[0];
  if (!tab) return ext.tabs.create({ url });
  // both asked for at once: switching tabs closes the toolbar popup, and nothing after that would run
  await Promise.all([
    ext.tabs.update(tab.id, plain(tab.url) === plain(url) ? { active: true } : { active: true, url }),
    ext.windows?.update(tab.windowId, { focused: true }),
  ]);
}
