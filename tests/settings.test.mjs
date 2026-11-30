import "./english.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { configured, CONSENT_VERSION, DEFAULTS } from "../src/lib/settings.js";

const full = { ...DEFAULTS, server: "https://lib.example.org", key: "k", consent: CONSENT_VERSION };

test("nothing counts as set up without the person's agreement, also not settings from an earlier version", () => {
  assert.equal(DEFAULTS.consent, 0);
  assert.equal(configured(full), true);
  assert.equal(configured({ ...full, consent: 0 }), false);
  assert.equal(configured({ ...DEFAULTS, server: full.server, key: full.key }), false);
});

test("a saved public http address is not used any more", () => {
  assert.equal(configured({ ...full, server: "http://lib.example.org" }), false);
  assert.equal(configured({ ...full, server: "http://192.168.1.5:8000" }), true);
});
