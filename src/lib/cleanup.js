// What can be left in the extension's storage: a clip whose window never opened it, and uploads remembered for longer than needed.
// Run when the browser starts and when the extension is installed or updated: no clip window is waiting for anything then.
import { createUnfinished } from "./unfinished.js";

export async function cleanUp(area) {
  const left = Object.keys(await area.get(null)).filter((key) => key.startsWith("draft:"));
  if (left.length) await area.remove(left);
  await createUnfinished(area).prune();
}
