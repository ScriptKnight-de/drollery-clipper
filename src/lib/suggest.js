/**
 * A search that follows typing. Calling the returned function (again) waits `delay` ms, then asks `ask()` and gives the answer to
 * `show`. Only the answer to the latest call is shown: an older, slower search never replaces a newer one. A failed search shows
 * an empty list.
 */
export function latestOnly(ask, show, delay = 120) {
  let timer, newest = 0;
  return () => {
    const mine = ++newest;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      let found = [];
      try { found = await ask(); } catch { /* suggestions are a convenience */ }
      if (mine === newest) show(found);
    }, delay);
  };
}
