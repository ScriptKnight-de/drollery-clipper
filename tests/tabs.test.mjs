import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tabForKey, wireTabKeys, markSelected } from "../src/lib/tabs.js";

const row = (...disabled) => ["media", "link", "shot", "text"].map((name) => ({
  name, disabled: disabled.includes(name), attrs: {}, tabIndex: undefined, focused: false,
  setAttribute(k, v) { this.attrs[k] = v; }, focus() { this.focused = true; },
}));
const goes = (tabs, from, key) => tabForKey(tabs, tabs.find((t) => t.name === from), key)?.name ?? null;

test("the arrow keys move along the tabs and round at the ends, Home and End jump", () => {
  const tabs = row();
  assert.deepEqual([goes(tabs, "media", "ArrowRight"), goes(tabs, "text", "ArrowRight"), goes(tabs, "media", "ArrowLeft")], ["link", "media", "text"]);
  assert.deepEqual([goes(tabs, "shot", "Home"), goes(tabs, "link", "End")], ["media", "text"]);
  for (const key of ["Tab", "Enter", " ", "ArrowDown", "a"]) assert.equal(goes(tabs, "link", key), null, key);
});

test("tabs that cannot be used are passed over", () => {
  const tabs = row("media", "shot");
  assert.deepEqual([goes(tabs, "link", "ArrowRight"), goes(tabs, "text", "ArrowRight"), goes(tabs, "link", "ArrowLeft"), goes(tabs, "text", "Home")], ["text", "link", "text", "link"]);
  const only = row("media", "link", "shot");
  assert.equal(goes(only, "text", "ArrowRight"), "text");
});

test("a move selects the tab and focuses it; other keys, and keys with Alt or Ctrl, are left alone", () => {
  const tabs = row(), picked = [];
  let listener;
  wireTabKeys({ addEventListener: (type, f) => { listener = f; } }, tabs, (t) => picked.push(t.name));
  const press = (key, extra = {}) => { let prevented = false; listener({ key, target: tabs[0], preventDefault: () => { prevented = true; }, ...extra }); return prevented; };
  assert.equal(press("ArrowRight"), true);
  assert.deepEqual(picked, ["link"]); assert.equal(tabs[1].focused, true);
  for (const extra of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) assert.equal(press("ArrowLeft", extra), false);
  assert.equal(press("Tab"), false);
  assert.deepEqual(picked, ["link"]);
});

test("only the selected tab is a stop for the Tab key", () => {
  const tabs = row();
  markSelected(tabs, tabs[2]);
  assert.deepEqual(tabs.map((t) => [t.attrs["aria-selected"], t.tabIndex]), [["false", -1], ["false", -1], ["true", 0], ["false", -1]]);
});

test("every tab panel is named by its tab, and the suggestions are groups of buttons, not list boxes", () => {
  const html = readFileSync(new URL("../src/popup/popup.html", import.meta.url), "utf8");
  for (const mode of ["media", "link", "shot", "text"]) {
    assert.match(html, new RegExp(`<button class="tab" type="button" role="tab" id="tab-${mode}" data-mode="${mode}">`));
    assert.match(html, new RegExp(`id="panel-${mode}" role="tabpanel" aria-labelledby="tab-${mode}"`));
  }
  assert.ok(!html.includes('role="listbox"'));
  for (const id of ["tag-suggest", "person-suggest"]) assert.match(html, new RegExp(`id="${id}" role="group" aria-label=`));
});
