"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("../js/harmony.js");

const Q = {
  maj: { base: "maj", display: "" },
  m: { base: "m", display: "m" },
  dom7: { base: "maj", display: "7" },
};

function chord(rootPc, qualityId) {
  return { rootPc: rootPc, qualityId: qualityId, quality: Q[qualityId] || Q.maj };
}

test("Cm → G → G# → Fm in C minor gets V and bVI", () => {
  var key = H.detectKey([
    chord(0, "m"),
    chord(7, "maj"),
    chord(8, "maj"),
    chord(5, "m"),
  ]);
  assert.equal(key.tonicPc, 0);
  assert.equal(key.mode, "minor");

  var labels = [
    H.romanForChord(chord(0, "m"), key),
    H.romanForChord(chord(7, "maj"), key),
    H.romanForChord(chord(8, "maj"), key),
    H.romanForChord(chord(5, "m"), key),
  ];
  assert.deepEqual(labels, ["i", "V", "VI", "iv"]);
});

test("chromatic major chord uses uppercase chromatic degree", () => {
  var key = { tonicPc: 0, mode: "major" };
  assert.equal(H.romanForChord(chord(8, "maj"), key), "bVI");
  assert.equal(H.romanForChord(chord(10, "maj"), key), "bVII");
});

test("chromatic minor chord lowers roman numeral", () => {
  var key = { tonicPc: 0, mode: "major" };
  assert.equal(H.romanForChord(chord(8, "m"), key), "bvi");
});

test("analyzeProgression appends quality display when provided", () => {
  var result = H.analyzeProgression(
    [chord(2, "m"), chord(9, "dom7"), chord(0, "maj")],
    {
      qualityDisplay: function (c) { return Q[c.qualityId].display; },
    }
  );
  assert.ok(result.romanSeq[1].includes("7"));
});
