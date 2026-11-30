import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { icon, ICONS } from "../src/lib/icons.js";

const doc = { createElementNS: (namespace, tag) => ({ namespace, tag, attributes: {}, children: [], setAttribute(k, v) { this.attributes[k] = v; }, append(c) { this.children.push(c); } }) };

test("every icon is an SVG drawing with its shapes, all in the SVG namespace", () => {
  for (const name of Object.keys(ICONS)) {
    const svg = icon(name, doc);
    assert.deepEqual([svg.tag, svg.attributes], ["svg", { viewBox: "0 0 24 24" }], name);
    assert.deepEqual(svg.children.map((c) => c.tag), ICONS[name].map(([tag]) => tag), name);
    for (const el of [svg, ...svg.children]) assert.equal(el.namespace, "http://www.w3.org/2000/svg", name);
  }
});

test("the popup has every icon it asks for, and builds nothing from a string of markup", () => {
  const popup = readFileSync(new URL("../src/popup/popup.js", import.meta.url), "utf8");
  for (const [, name] of popup.matchAll(/\bicon\("([a-z]+)"\)/g)) assert.ok(ICONS[name], name);
  for (const kind of ["image", "video", "audio"]) assert.ok(ICONS[kind], kind);          // asked for as icon(m.kind)
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML/.test(popup));
});
