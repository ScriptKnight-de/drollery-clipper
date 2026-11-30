import test from "node:test";
import assert from "node:assert/strict";
import { latestOnly } from "../src/lib/suggest.js";

const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));
function searches() {
  const open = [], shown = [];
  const run = latestOnly(() => new Promise((resolve, reject) => open.push({ resolve, reject })), (found) => shown.push(found), 0);
  return { open, shown, run };
}

test("a slow older search does not replace the newer one", async () => {
  const { open, shown, run } = searches();
  run(); await wait();
  run(); await wait();
  open[1].resolve(["new"]); await wait();
  open[0].resolve(["old"]); await wait();
  assert.deepEqual(shown, [["new"]]);
});

test("an older answer that comes while the next search is still waiting is dropped, and so is an older failure", async () => {
  const { open, shown, run } = searches();
  run(); await wait();
  run(); open[0].resolve(["old"]); await wait();
  run(); await wait();
  open[1].reject(new Error("offline")); await wait();
  assert.deepEqual(shown, []);
  open[2].resolve(["newest"]); await wait();
  assert.deepEqual(shown, [["newest"]]);
});

test("quick calls make one search, and a failed one shows nothing", async () => {
  const { open, shown, run } = searches();
  run(); run(); run(); await wait();
  assert.equal(open.length, 1);
  open[0].reject(new Error("offline")); await wait();
  assert.deepEqual(shown, [[]]);
});
