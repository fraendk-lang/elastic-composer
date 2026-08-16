"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const V = require("../js/voicing.js");

const PC = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function pcs(notes) {
  return V.pitchClasses(notes);
}

function voiceChain(chords) {
  return V.voiceProgression(chords);
}

test("Cm → G → G# → Fm keeps correct pitch classes", () => {
  const voiced = voiceChain([
    { rootPc: 0, intervals: [0, 3, 7], bassPc: 0 },
    { rootPc: 7, intervals: [0, 4, 7], bassPc: 7 },
    { rootPc: 8, intervals: [0, 4, 7], bassPc: 8 },
    { rootPc: 5, intervals: [0, 3, 7], bassPc: 5 },
  ]);

  assert.deepEqual(pcs(voiced[0]), [0, 3, 7]);
  assert.deepEqual(pcs(voiced[1]), [2, 7, 11]);
  assert.deepEqual(pcs(voiced[2]), [0, 3, 8]);
  assert.deepEqual(pcs(voiced[3]), [0, 5, 8]);
});

test("first inversion C/E keeps E in the bass pitch class", () => {
  const notes = V.voiceChord(0, [0, 4, 7], null, 4);
  assert.equal(notes[0] % 12, 4);
  assert.deepEqual(pcs(notes), [0, 4, 7]);
});

test("register normalization avoids runaway downward drift", () => {
  const chords = [];
  for (var i = 0; i < 8; i++) {
    chords.push({ rootPc: i % 12, intervals: [0, 3, 7], bassPc: i % 12 });
  }
  const voiced = voiceChain(chords);
  const lastAvg = voiced[voiced.length - 1].reduce((a, b) => a + b, 0) / voiced[voiced.length - 1].length;
  assert.ok(lastAvg >= 54, "average MIDI should stay in a playable register, got " + lastAvg);
});

test("spacing never shifts pitch class by semitone", () => {
  const prev = [48, 63, 67];
  const next = V.voiceChord(7, [0, 4, 7], prev, 7);
  const expected = new Set([2, 7, 11]);
  next.forEach(function (n) {
    assert.ok(expected.has(n % 12), PC[n % 12] + " unexpected in G major voicing");
  });
});
