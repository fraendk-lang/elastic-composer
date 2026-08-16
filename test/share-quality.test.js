"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeShareQualityId } = require("../js/share-quality.js");

test("Universe handoff aliases normalize to Composer ids", () => {
  assert.equal(normalizeShareQualityId("min"), "m");
  assert.equal(normalizeShareQualityId("minor"), "m");
  assert.equal(normalizeShareQualityId("major"), "maj");
  assert.equal(normalizeShareQualityId("m"), "m");
  assert.equal(normalizeShareQualityId("maj7"), "maj7");
});
