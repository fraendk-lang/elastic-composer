(function (global) {
  "use strict";

  function nearestMidiForPc(pc, refMidi) {
    return pc + 12 * Math.round((refMidi - pc) / 12);
  }

  function normalizeVoicingRegister(notes, prevVoicing) {
    if (!notes.length) return notes;
    var avg = notes.reduce(function (a, b) { return a + b; }, 0) / notes.length;
    var prevAvg = prevVoicing && prevVoicing.length
      ? prevVoicing.reduce(function (a, b) { return a + b; }, 0) / prevVoicing.length
      : 62;
    var target = Math.max(56, Math.min(74, prevAvg));

    while (avg < target - 4 && notes.every(function (n) { return n <= 84; })) {
      notes = notes.map(function (n) { return n + 12; });
      avg += 12;
    }
    while (avg > target + 8 && notes.every(function (n) { return n >= 40; })) {
      notes = notes.map(function (n) { return n - 12; });
      avg -= 12;
    }
    while (notes[0] < 40 && notes.every(function (n) { return n <= 84; })) {
      notes = notes.map(function (n) { return n + 12; });
      avg += 12;
    }
    while (avg < 54 && notes.every(function (n) { return n <= 84; })) {
      notes = notes.map(function (n) { return n + 12; });
      avg += 12;
    }
    return notes;
  }

  function mapUpperVoices(upperIvs, rootPc, prevUpper) {
    if (!upperIvs.length) return [];
    var refs = null;
    if (prevUpper && prevUpper.length) {
      refs = prevUpper.slice().sort(function (a, b) { return a - b; });
      while (refs.length < upperIvs.length) refs.push(refs[refs.length - 1] + 12);
      if (refs.length > upperIvs.length) refs = refs.slice(0, upperIvs.length);
    }
    var notes = upperIvs.map(function (iv, idx) {
      var pc = (rootPc + iv) % 12;
      var note = nearestMidiForPc(pc, refs ? refs[idx] : 64);
      while (note < 55 && note <= 84) note += 12;
      return note;
    });
    for (var i = 1; i < notes.length; i++) {
      while (notes[i] <= notes[i - 1]) notes[i] += 12;
    }
    return notes;
  }

  function spaceUpperVoices(bass, upper) {
    upper = upper.slice().sort(function (a, b) { return a - b; });
    for (var ui = 0; ui < upper.length; ui++) {
      if (ui > 0) {
        while (upper[ui] <= upper[ui - 1]) upper[ui] += 12;
      }
      while (upper[ui] <= bass) upper[ui] += 12;
    }
    return upper;
  }

  function voiceChord(rootPc, intervals, prevVoicing, bassPc) {
    if (bassPc == null) bassPc = rootPc;
    var bassRef = 52;
    if (prevVoicing && prevVoicing.length) {
      bassRef = prevVoicing[0];
      for (var bi = 0; bi < prevVoicing.length; bi++) {
        if (((prevVoicing[bi] % 12) + 12) % 12 === bassPc) { bassRef = prevVoicing[bi]; break; }
      }
    }
    var bass = nearestMidiForPc(bassPc, bassRef);
    while (bass < 40 && bass <= 84) bass += 12;

    var bassIv = ((bassPc - rootPc) % 12 + 12) % 12;
    var ivCopy = intervals.slice();
    var bassIdx = ivCopy.indexOf(bassIv);
    if (bassIdx !== -1) ivCopy.splice(bassIdx, 1);
    var upperIvs = ivCopy.filter(function (iv) { return iv >= 0 && iv < 12; }).sort(function (a, b) { return a - b; });
    var extIvs = intervals.filter(function (iv) { return iv >= 12; });

    var prevUpper = prevVoicing && prevVoicing.length > 1
      ? prevVoicing.slice(1).sort(function (a, b) { return a - b; })
      : (prevVoicing && prevVoicing.length === 1 ? prevVoicing : null);
    var upper = mapUpperVoices(upperIvs, rootPc, prevUpper);

    extIvs.forEach(function (iv) {
      var pc = (rootPc + iv) % 12;
      var note = nearestMidiForPc(pc, (upper.length ? upper[upper.length - 1] : bass) + 4);
      while (note <= (upper.length ? upper[upper.length - 1] : bass)) note += 12;
      upper.push(note);
    });

    upper = spaceUpperVoices(bass, upper);
    var out = normalizeVoicingRegister([bass].concat(upper), prevVoicing);
    return out.map(function (n) { return Math.min(96, Math.max(28, n)); });
  }

  function pitchClasses(notes) {
    return notes.map(function (n) { return ((n % 12) + 12) % 12; }).sort(function (a, b) { return a - b; });
  }

  function voiceProgression(chords) {
    var prev = null;
    return chords.map(function (c) {
      var notes = voiceChord(c.rootPc, c.intervals, prev, c.bassPc);
      if (c.register) {
        notes = notes.map(function (n) {
          return Math.min(96, Math.max(28, n + 12 * c.register));
        });
      }
      prev = notes;
      return notes;
    });
  }

  var api = {
    nearestMidiForPc: nearestMidiForPc,
    normalizeVoicingRegister: normalizeVoicingRegister,
    mapUpperVoices: mapUpperVoices,
    spaceUpperVoices: spaceUpperVoices,
    voiceChord: voiceChord,
    voiceProgression: voiceProgression,
    pitchClasses: pitchClasses,
  };

  global.ElasticVoicing = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
