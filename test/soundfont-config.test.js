"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  INSTRUMENT_NAMES,
  instrumentLoadAttempts,
  localInstrumentUrl,
  cdnInstrumentUrl,
  PRIMARY_PACK,
} = require("../js/soundfont-config.js");

test("lists all composer instruments", () => {
  assert.ok(INSTRUMENT_NAMES.includes("acoustic_grand_piano"));
  assert.ok(INSTRUMENT_NAMES.includes("flute"));
  assert.equal(INSTRUMENT_NAMES.length, 8);
});

test("load attempts prefer local Musyng then CDN", () => {
  const attempts = instrumentLoadAttempts("acoustic_grand_piano");
  assert.equal(attempts.length, 3);
  assert.match(attempts[0].url, /^\/assets\/soundfonts\/MusyngKite\//);
  assert.match(attempts[1].url, /gleitz\.github\.io.*MusyngKite/);
  assert.match(attempts[2].url, /FluidR3_GM/);
});

test("local and CDN urls use mp3 instrument files", () => {
  assert.equal(localInstrumentUrl("electric_piano_1"), "/assets/soundfonts/MusyngKite/electric_piano_1-mp3.js");
  assert.equal(
    cdnInstrumentUrl("electric_piano_1", PRIMARY_PACK),
    "https://gleitz.github.io/midi-js-soundfonts/MusyngKite/electric_piano_1-mp3.js"
  );
});
