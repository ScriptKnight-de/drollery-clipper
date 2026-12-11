// Telling YouTube addresses apart. Pure functions: nothing in here touches the browser.
const ID = /^[\w-]{11}$/;

function parts(address) {
  try {
    const u = new URL(address);
    if (!/^https?:$/.test(u.protocol)) return null;
    const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
    return ["youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host) ? { u, host } : null;
  } catch { return null; }
}

/** The id of the one video an address stands for (watch, short link, Shorts, live or embedded player), else "". */
export function videoId(address) {
  const p = parts(address);
  if (!p) return "";
  const path = p.u.pathname.split("/").filter(Boolean);
  const id = p.host === "youtu.be" ? path[0]
    : path[0] === "watch" ? p.u.searchParams.get("v")
    : ["shorts", "live", "embed"].includes(path[0]) ? path[1] : "";
  return ID.test(id ?? "") && id !== "videoseries" ? id : "";
}

/** The plain address of that video, without playlist, start time and tracking, else "". */
export function videoUrl(address) {
  const id = videoId(address);
  return id ? `https://www.youtube.com/watch?v=${id}` : "";
}

/** The id of the playlist an address belongs to, else "". */
export function playlistId(address) {
  const id = parts(address)?.u.searchParams.get("list") ?? "";
  return /^[\w-]{2,64}$/.test(id) ? id : "";
}
