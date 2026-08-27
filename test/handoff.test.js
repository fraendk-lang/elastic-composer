"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  serializeChord,
  buildGroovePayload,
  buildGrooveUrl,
  buildPhraseUrl,
  parseGrooveHash,
  parsePhraseHash,
} = require("../js/handoff.js");

test("serializeChord omits default beats", () => {
  assert.deepEqual(
    serializeChord({ rootPc: 0, qualityId: "m", bassPc: 0, beats: 4 }),
    { r: 0, q: "m", b: 0 }
  );
  assert.deepEqual(
    serializeChord({ rootPc: 7, qualityId: "maj", bassPc: 7, beats: 2, register: 1 }),
    { r: 7, q: "maj", b: 7, g: 1, t: 2 }
  );
});

test("buildGroovePayload includes key and clamps bpm", () => {
  const payload = buildGroovePayload(
    [{ rootPc: 0, qualityId: "m", bassPc: 0 }],
    999,
    { tonicPc: 0, mode: "minor" }
  );
  assert.equal(payload.b, 240);
  assert.equal(payload.k.t, 0);
  assert.equal(payload.k.m, "minor");
  assert.equal(payload.p.length, 1);
});

test("buildGrooveUrl encodes hash and query", () => {
  const url = buildGrooveUrl(
    [
      { rootPc: 0, qualityId: "m", bassPc: 0 },
      { rootPc: 7, qualityId: "maj", bassPc: 7 },
    ],
    90,
    { tonicPc: 0, mode: "minor" }
  );
  assert.match(url, /^https:\/\/elasticgroove\.app\/\?from=composer&bpm=90#c=/);
  const hash = url.split("#c=")[1];
  const parsed = parseGrooveHash("#c=" + hash);
  assert.equal(parsed.b, 90);
  assert.equal(parsed.p.length, 2);
});

test("parseGrooveHash rejects invalid payloads", () => {
  assert.equal(parseGrooveHash("#c=not-json"), null);
  assert.equal(parseGrooveHash("#c=" + encodeURIComponent(JSON.stringify({ b: 100 }))), null);
});

test("buildPhraseUrl targets elastic phrase app", () => {
  const url = buildPhraseUrl(
    [{ rootPc: 0, qualityId: "m", bassPc: 0 }],
    100,
    { tonicPc: 0, mode: "minor" }
  );
  assert.match(url, /^https:\/\/elastic-phrase\.vercel\.app\/\?from=composer&bpm=100#c=/);
});

test("parsePhraseHash reads elastic context", () => {
  const ctx = {
    v: 1,
    app: "elastic-phrase",
    bpm: 100,
    phrase: [{ m: 60, s: 0, d: 1, v: 90 }],
  };
  const parsed = parsePhraseHash("#p=" + encodeURIComponent(JSON.stringify(ctx)));
  assert.equal(parsed.bpm, 100);
  assert.equal(parsed.phrase.length, 1);
});
