// Reads the videos of a playlist from a YouTube page that shows it (the playlist's own page, or a video with the list beside it).
// Handed to scripting.executeScript like scan.js, so it must stay self-contained. It follows the links, not YouTube's class
// names, which change often. YouTube loads long lists in steps: only what the page has loaded is found.
export function scanPlaylist(listId) {
  const found = new Map();                                              // video id -> title ("" until a link that has one)
  for (const a of document.querySelectorAll('a[href*="list="]')) {
    let u;
    try { u = new URL(a.getAttribute("href"), location.href); } catch { continue; }
    const id = u.searchParams.get("v") ?? "";
    if (u.pathname !== "/watch" || u.searchParams.get("list") !== listId || !/^[\w-]{11}$/.test(id)) continue;
    const named = a.id === "video-title" ? a : a.querySelector("#video-title, h3");
    const title = (named?.getAttribute("title") || named?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!found.get(id)) found.set(id, title);
  }
  return Array.from(found, ([id, title]) => ({ url: `https://www.youtube.com/watch?v=${id}`, title })).slice(0, 200);
}
