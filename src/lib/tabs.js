// The keyboard for a row of tabs, the way people expect tabs to work: the Tab key enters the row at the selected tab and leaves it
// again, the arrow keys, Home and End move inside it, and the tab they land on is selected.
// (HTML's "focusgroup" would do this, but Firefox and the older Chrome versions the clipper runs on do not have it.)

/** The tab a key leads to from `current`, going round at the ends and over tabs that cannot be used; null for any other key. */
export function tabForKey(tabs, current, key) {
  const usable = tabs.filter((tab) => !tab.disabled);
  const at = usable.indexOf(current), n = usable.length;
  if (at < 0) return null;
  const to = key === "ArrowRight" ? (at + 1) % n : key === "ArrowLeft" ? (at + n - 1) % n : key === "Home" ? 0 : key === "End" ? n - 1 : -1;
  return to < 0 ? null : usable[to];
}

/** Listen on the row. `select(tab)` shows the tab's panel. */
export function wireTabKeys(list, tabs, select) {
  list.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;          // Alt+Left is "back", not a move in the row
    const next = tabForKey(tabs, e.target, e.key);
    if (!next) return;
    e.preventDefault();
    select(next);
    next.focus();
  });
}

/** Mark the selected tab; only that one is a stop for the Tab key. */
export function markSelected(tabs, selected) {
  for (const tab of tabs) {
    tab.setAttribute("aria-selected", String(tab === selected));
    tab.tabIndex = tab === selected ? 0 : -1;
  }
}
