// The part of the full-page screenshot that runs in the page, with just enough of a page.
import test from "node:test";
import assert from "node:assert/strict";
import { preparePage, wasStopped, restorePage } from "../src/content/fullpage.js";

test("Esc is taken while a capture runs, other keys are left to the page, and afterwards the page has Esc again", () => {
  const listeners = new Set();
  const element = () => ({ style: { getPropertyValue: () => "", getPropertyPriority: () => "", setProperty() {} } });
  Object.assign(globalThis, {
    addEventListener: (type, f) => listeners.add(f), removeEventListener: (type, f) => listeners.delete(f), scrollTo() {},
    scrollX: 0, scrollY: 0, innerWidth: 1000, devicePixelRatio: 1,
    document: { documentElement: { ...element(), clientHeight: 500 }, body: element(), scrollingElement: { scrollHeight: 900 } },
  });
  const press = (key) => {
    const seen = { prevented: false, kept: false };
    for (const f of listeners) f({ key, preventDefault: () => { seen.prevented = true; }, stopImmediatePropagation: () => { seen.kept = true; } });
    return seen;
  };
  preparePage();
  assert.deepEqual(press("a"), { prevented: false, kept: false });
  assert.equal(wasStopped(), false);
  assert.deepEqual(press("Escape"), { prevented: true, kept: true });
  assert.equal(wasStopped(), true);
  restorePage();
  assert.equal(listeners.size, 0);
  assert.equal(wasStopped(), false);
});
