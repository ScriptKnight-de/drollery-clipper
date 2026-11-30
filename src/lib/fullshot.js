// A screenshot of the whole page: scroll down a screen at a time, take a picture of each and draw them under each other.
import { preparePage, scrollPage, wasStopped, settlePage, restorePage } from "../content/fullpage.js";
import { t } from "./i18n.js";

export const MAX_HEIGHT = 20000;              // picture pixels: a canvas has a limit, and a page that loads more as you scroll never ends
export const MAX_AREA = 60_000_000;           // picture pixels: keeps a wide, sharp screen from making a picture of hundreds of megabytes
const LOAD = 550;                             // after scrolling, for late pictures; with REPAINT this also keeps Chrome's two captures a second
const REPAINT = 100;                          // after hiding bars

/**
 * Returns { dataUrl, cut, still }: cut when the page is longer than the picture may be, still when the page as a whole does not
 * scroll (some apps scroll a box inside the page), so that only the visible part is in the picture.
 * Returns { stopped: true } when the person pressed Esc on the page.
 * The height is the one the page has at the start, so that a page that keeps loading does not go on for ever.
 */
export async function captureFullPage(ext, tabId, { sleep = (ms) => new Promise((r) => setTimeout(r, ms)), progress = () => {} } = {}) {
  const run = async (func, ...args) => (await ext.scripting.executeScript({ target: { tabId }, func, args }))[0]?.result;
  // the browser pictures whatever tab is in front of the window: never let that be another one
  const inFront = async () => {
    const tab = await ext.tabs.get(tabId);
    if (!tab.active) throw new Error(t("shotTabChanged"));
    return tab;
  };
  try {
    const page = await run(preparePage);
    if (!page || !(page.view > 0) || !(page.width > 0)) throw new Error(t("shotFailed"));
    const widest = Math.round(page.width * page.dpr);
    const longest = Math.floor(Math.min(MAX_HEIGHT, MAX_AREA / widest) / page.dpr);          // in CSS pixels
    const still = page.height <= page.view + 1;
    const cut = !still && page.height > longest;
    let total = still ? page.view : Math.max(page.view, Math.min(page.height, longest));
    let canvas, scale;
    for (let i = 0; ; i++) {
      const target = Math.max(0, Math.min(i * page.view, total - page.view));
      let last = target + page.view >= total;
      await inFront();
      await run(scrollPage, target);
      await sleep(LOAD);
      if (await run(wasStopped)) return { stopped: true };
      let at = await run(settlePage, i === 0, last);
      if (at && !last && at.y < target - 1) {                              // the page became shorter: this is its end
        last = true;
        total = at.y + page.view;
        at = await run(settlePage, i === 0, true);
      }
      if (!at) throw new Error(t("shotPageChanged"));
      await sleep(REPAINT);
      const { windowId } = await inFront();
      const shot = await ext.tabs.captureVisibleTab(windowId, { format: "png" });
      await inFront();
      const bitmap = await createImageBitmap(await (await fetch(shot)).blob());
      if (!canvas) {
        scale = bitmap.width / page.width;
        canvas = new OffscreenCanvas(bitmap.width, Math.round(total * scale));
      }
      const height = Math.min(bitmap.height, Math.round(page.view * scale));          // without a sideways scrollbar
      canvas.getContext("2d").drawImage(bitmap, 0, 0, bitmap.width, height, 0, Math.round(at.y * scale), bitmap.width, height);
      bitmap.close?.();
      progress(Math.min(1, (target + page.view) / total));
      if (last) break;
    }
    if (await run(wasStopped)) return { stopped: true };                 // pressed during the last picture
    const wanted = Math.round(total * scale);
    if (wanted < canvas.height) {
      const shorter = new OffscreenCanvas(canvas.width, wanted);
      shorter.getContext("2d").drawImage(canvas, 0, 0);
      canvas = shorter;
    }
    return { dataUrl: await toDataUrl(await canvas.convertToBlob({ type: "image/png" })), cut, still };
  } finally {
    await run(restorePage).catch(() => { /* the tab is gone, or shows another page by now */ });
  }
}

export function toDataUrl(blob) {
  return new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });
}
