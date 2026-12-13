// Several clips in one go: the files picked in the popup, or the videos of a playlist. The loop runs in the background script, so
// that it goes on when the popup closes.
import { sendClip } from "./send.js";
import { t } from "./i18n.js";

/** A playlist is sent video by video, so each becomes its own download and item in Drollery. videos: [{ url, title }]. */
export const playlistDrafts = (videos) => videos.map((v) => ({ kind: "link", url: v.url, pageUrl: v.url, pageTitle: v.title }));

export const emptySum = (total) => ({ status: "many", saved: 0, duplicate: 0, queued: 0, failed: 0, skipped: 0, firstError: "", total });

/**
 * One after the other (the server and the page are not hit all at once); one that fails does not stop the rest, and each keeps
 * its own title. `goOn()` is asked before each: false leaves the rest out, and they are counted as skipped.
 * `progress(sum)` hears the counts before the first and after each one.
 */
export async function runBatch(api, drafts, fields, options = {}, { goOn = () => true, progress = () => {} } = {}) {
  const sum = emptySum(drafts.length);
  await progress(sum);
  for (const [n, draft] of drafts.entries()) {
    if (!(await goOn())) { sum.skipped = drafts.length - n; break; }
    try {
      const r = await sendClip(api, draft, { ...fields, title: "" }, options);
      sum[r.status] += 1;
    } catch (e) { sum.failed += 1; sum.firstError ||= e.message || t("somethingWrong"); }
    await progress(sum);
  }
  return sum;
}
