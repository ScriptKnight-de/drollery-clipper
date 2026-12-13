// The one batch the background script may be running. What it has done is kept in storage.session: the popup asks for it, and a
// background script that the browser stopped in the middle finds it there and says so instead of looking busy for ever.
import { emptySum, runBatch } from "./batch.js";
import { t } from "./i18n.js";

const NAME = "batch";
const ALIVE = 20_000;          // the browser stops an idle background script after 30 s: a call to its own API now and then counts as work

export function createBatchJob(ext, show) {
  let live = false, stop = false;
  const area = () => ext.storage.session;
  const read = async () => (await area().get(NAME))[NAME] ?? null;
  const write = async (record) => { await area().set({ [NAME]: record }); show(record); };

  /** The record, put right when it says "running" but nothing is: the script was restarted meanwhile. */
  async function status() {
    const record = await read();
    if (!record?.running || live) return record;
    const { sum } = record;
    sum.skipped = sum.total - sum.saved - sum.duplicate - sum.queued - sum.failed;
    const over = { running: false, sum };
    await write(over);
    return over;
  }

  /** Starts and returns at once; `done` of the answer resolves when the last one is through. */
  async function start(api, drafts, fields, options, goOn) {
    if (live) throw new Error(t("batchBusy"));
    live = true; stop = false;
    try { await write({ running: true, sum: emptySum(drafts.length) }); }
    catch (e) { live = false; throw e; }
    const alive = setInterval(() => { ext.runtime.getPlatformInfo?.(); }, ALIVE);
    const done = runBatch(api, drafts, fields, options, {
      goOn: async () => !stop && (await goOn()),
      progress: (sum) => write({ running: true, stopping: stop, sum: { ...sum } }),
    }).then((sum) => write({ running: false, sum }))
      .finally(() => { clearInterval(alive); live = false; });
    return { done };
  }

  return {
    start, status,
    async stop() { stop = true; const record = await status(); if (record?.running) await write({ ...record, stopping: true }); },
    /** The result has been shown: forget it. A running batch is left alone. */
    async seen() { if (live) return; await area().remove(NAME); show(null); },
  };
}
