// A playlist is sent video by video, so each becomes its own download and item in Drollery.
import { sendClip } from "./send.js";

/**
 * videos: [{ url, title }] from content/playlist.js. One that fails does not stop the rest.
 * Returns the same kind of sum as saving several files at once.
 */
export async function sendPlaylist(api, videos, fields, options = {}, progress = () => {}) {
  const sum = { status: "many", saved: 0, duplicate: 0, queued: 0, failed: 0, firstError: "", total: videos.length };
  for (const [n, video] of videos.entries()) {
    progress(n + 1, videos.length);
    try {
      const r = await sendClip(api, { kind: "link", url: video.url, pageUrl: video.url, pageTitle: video.title }, { ...fields, title: "" }, options);
      sum[r.status] += 1;
    } catch (e) { sum.failed += 1; sum.firstError ||= e.message || String(e); }
  }
  return sum;
}
