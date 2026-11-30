// Sending one clip to Drollery. Used by the popup and by the one-click menu, so both behave the same.
import { ApiError } from "./api.js";
import { t } from "./i18n.js";
import { filenameFor, guessTitle, describe, parseTags } from "./clip.js";
import { renderTextCard } from "./textcard.js";
import { draftKey } from "./unfinished.js";

const BIG = 300 * 1024 * 1024;         // above this the browser does not download the file itself, Drollery does

/**
 * draft:  { kind: "media" | "link" | "image" | "text", url, dataUrl, text, pageUrl, pageTitle }
 * fields: { title, description, tags: [], people: [id] }   (what the person typed; the description may be left empty)
 * options: { includeSource, unfinished }   (unfinished: see unfinished.js)
 * Returns { status: "saved" | "duplicate" | "queued", id?, jobId? }.
 */
export async function sendClip(api, draft, fields, options = {}) {
  const clip = clean(draft, fields, options);
  if (draft.kind === "link") return queued(await api.ingest(draft.url, clip));

  const { unfinished } = options;
  const key = unfinished ? await draftKey(api.base, draft) : "";
  const earlier = unfinished ? await unfinished.get(key) : null;
  if (earlier != null) {                                                  // uploaded before, but the details did not arrive: send only those
    try {
      await addDetails(api, earlier, clip);
      await unfinished.delete(key);
      return { status: "saved", id: earlier };
    } catch (e) {
      if (e.status !== 404) throw detailsError(e);
      await unfinished.delete(key);                                       // deleted in Drollery meanwhile: upload it again
    }
  }

  let blob = null, name = "clip.png";
  if (draft.kind === "text") {
    blob = await renderTextCard({ text: draft.text, pageTitle: draft.pageTitle, pageUrl: draft.pageUrl });
    name = "text-clip.png";
  } else if (draft.kind === "image") {
    blob = await (await fetch(draft.dataUrl)).blob();
    name = "screenshot.png";
  } else if (draft.kind === "media") {
    const got = await fetchFile(draft.url);
    if (!got) return queued(await api.ingest(draft.url, { ...clip, referer: draft.pageUrl || undefined }));          // the browser could not get it: Drollery downloads it itself, and is told which page it was on (image hosts often want that)
    blob = got.blob; name = got.name;
  } else throw new ApiError(t("errNothing"));

  const made = await api.upload(blob, name);
  if (made.created) {
    await unfinished?.set(key, made.id);                                  // noted first: the popup may close before the answer comes
    try { await addDetails(api, made.id, clip); }
    catch (e) { throw detailsError(e); }
    await unfinished?.delete(key);
    return { status: "saved", id: made.id };
  }
  if (clip.tags?.length) {                                                // already there: keep its title and people, add the tags
    const have = (await api.get(made.id)).tags ?? [];
    await api.patch(made.id, { tags: parseTags([...have, ...clip.tags].join(" ")) });
  }
  return { status: "duplicate", id: made.id };
}

async function addDetails(api, id, clip) {
  const patch = {};
  if (clip.title) patch.title = clip.title;
  if (clip.description) patch.description = clip.description;
  if (clip.tags?.length) patch.tags = clip.tags;
  if (clip.people?.length) patch.people = clip.people;
  if (Object.keys(patch).length) await api.patch(id, patch);
}

function detailsError(e) { return new ApiError(t("errDetails", e.message), e.status); }

function queued(res) { return { status: "queued", jobId: res.job_id }; }

function clean(draft, fields, options) {
  const title = guessTitle({ title: fields.title, pageTitle: draft.pageTitle, url: draft.url ?? draft.pageUrl, text: draft.kind === "text" ? draft.text : "" });
  const description = fields.description?.trim() ? fields.description.trim()
    : describe({ text: draft.kind === "text" ? draft.text : "", pageUrl: draft.pageUrl || (draft.kind === "link" ? draft.url : ""), pageTitle: draft.pageTitle, includeSource: options.includeSource !== false });
  return { title: fields.title?.trim() ? fields.title.trim() : (draft.kind === "media" || draft.kind === "link" ? "" : title), description, tags: parseTags((fields.tags ?? []).join(" ")), people: fields.people ?? [] };
}

/** Download a file in the browser (with the page's cookies, which Drollery would not have). Null when that does not work. */
async function fetchFile(url) {
  try {
    const res = await fetch(url, { credentials: "include", cache: "no-store" });
    if (!res.ok) return null;
    if (Number(res.headers.get("content-length")) > BIG) return null;
    const blob = await res.blob();
    if (!/^(image|video|audio)\//.test(blob.type)) return null;          // a login page or an error page, not the file
    return { blob, name: filenameFor(url, blob.type) };
  } catch { return null; }
}
