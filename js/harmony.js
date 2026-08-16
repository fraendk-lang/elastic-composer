(function (global) {
  "use strict";

  var MODE_DEFS = {
    major: {
      label: "Dur",
      labelEn: "Major",
      intervals: [0, 2, 4, 5, 7, 9, 11],
      qualities: ["maj", "m", "m", "maj", "maj", "m", "dim"],
    },
    minor: {
      label: "Moll",
      labelEn: "Minor",
      intervals: [0, 2, 3, 5, 7, 8, 10],
      qualities: ["m", "dim", "maj", "m", "maj", "maj", "maj"],
    },
    dorian: {
      label: "Dorisch",
      labelEn: "Dorian",
      intervals: [0, 2, 3, 5, 7, 9, 10],
      qualities: ["m", "m", "maj", "maj", "m", "dim", "maj"],
    },
    phrygian: {
      label: "Phrygisch",
      labelEn: "Phrygian",
      intervals: [0, 1, 3, 5, 7, 8, 10],
      qualities: ["m", "maj", "maj", "m", "dim", "maj", "m"],
    },
    lydian: {
      label: "Lydisch",
      labelEn: "Lydian",
      intervals: [0, 2, 4, 6, 7, 9, 11],
      qualities: ["maj", "maj", "m", "dim", "maj", "m", "m"],
    },
    mixolydian: {
      label: "Mixolydisch",
      labelEn: "Mixolydian",
      intervals: [0, 2, 4, 5, 7, 9, 10],
      qualities: ["maj", "m", "dim", "maj", "m", "m", "maj"],
    },
    locrian: {
      label: "Lokrisch",
      labelEn: "Locrian",
      intervals: [0, 1, 3, 5, 6, 8, 10],
      qualities: ["dim", "maj", "m", "m", "maj", "maj", "m"],
    },
  };

  var DEGREE_NAMES = ["I", "II", "III", "IV", "V", "VI", "VII"];
  var CHROMATIC_FROM_MAJOR = ["I", "bII", "II", "bIII", "III", "IV", "bV", "V", "bVI", "VI", "bVII", "VII"];

  function scalePcs(tonicPc, modeId) {
    var mode = MODE_DEFS[modeId] || MODE_DEFS.major;
    return mode.intervals.map(function (iv) { return (tonicPc + iv) % 12; });
  }

  function scoreProgression(chordList, tonicPc, modeId) {
    var mode = MODE_DEFS[modeId];
    if (!mode) return 0;
    var scale = scalePcs(tonicPc, modeId);
    var score = 0;
    chordList.forEach(function (chord) {
      var deg = scale.indexOf(chord.rootPc);
      if (deg === -1) return;
      score += 1;
      var expected = mode.qualities[deg];
      var actual = chord.quality && chord.quality.base ? chord.quality.base : "maj";
      if (actual === expected) score += 1;
      else if (modeId === "minor" && deg === 4 && actual === "maj" && expected === "maj") score += 1;
      else if (modeId === "minor" && deg === 4 && actual === "maj") score += 0.85;
    });
    if (chordList.length && chordList[0].rootPc === tonicPc) score += 1.5;
    return score;
  }

  function detectKey(chordList) {
    if (!chordList.length) return { tonicPc: 0, mode: "major" };
    var best = null;
    for (var tonic = 0; tonic < 12; tonic++) {
      Object.keys(MODE_DEFS).forEach(function (modeId) {
        var score = scoreProgression(chordList, tonic, modeId);
        if (!best || score > best.score + 1e-9) {
          best = { tonicPc: tonic, mode: modeId, score: score };
        }
      });
    }
    return { tonicPc: best.tonicPc, mode: best.mode };
  }

  function applyCase(roman, base) {
    if (base === "m") return roman.toLowerCase();
    if (base === "dim") return roman.toLowerCase().replace(/[^\u00b0]+$/, "") + "\u00b0";
    return roman;
  }

  function diatonicRoman(degreeIndex, base) {
    var roman = DEGREE_NAMES[degreeIndex];
    if (base === "m") roman = roman.toLowerCase();
    if (base === "dim") roman = roman.toLowerCase() + "\u00b0";
    if (base === "aug") roman += "+";
    return roman;
  }

  function chromaticRoman(rootPc, tonicPc, base) {
    var interval = ((rootPc - tonicPc) % 12 + 12) % 12;
    var roman = CHROMATIC_FROM_MAJOR[interval];
    if (base === "m" || base === "dim") {
      roman = roman.replace(/([IV]+)/g, function (m) { return m.toLowerCase(); });
    }
    if (base === "dim") roman += "\u00b0";
    if (base === "aug") roman += "+";
    return roman;
  }

  function romanForChord(chordEntry, key) {
    if (!chordEntry || !key) return "?";
    var scale = scalePcs(key.tonicPc, key.mode);
    var deg = scale.indexOf(chordEntry.rootPc);
    var base = chordEntry.quality && chordEntry.quality.base ? chordEntry.quality.base : "maj";
    if (deg !== -1) return diatonicRoman(deg, base);
    return chromaticRoman(chordEntry.rootPc, key.tonicPc, base);
  }

  function chordContextLabel(chordEntry, key, opts) {
    opts = opts || {};
    var lang = opts.lang || "de";
    var noteLabel = opts.noteLabel;
    if (!chordEntry || !key || !noteLabel) return "";
    var mode = MODE_DEFS[key.mode] || MODE_DEFS.major;
    var tonicName = noteLabel(key.tonicPc);
    var modeLabel = lang === "de" ? mode.label : mode.labelEn;
    var scale = scalePcs(key.tonicPc, key.mode);
    var tag = scale.indexOf(chordEntry.rootPc) !== -1
      ? (lang === "de" ? "diatonisch" : "diatonic")
      : (lang === "de" ? "chromatisch" : "chromatic");
    return tonicName + " " + modeLabel + " \u00b7 " + tag;
  }

  function analyzeProgression(chordList, opts) {
    opts = opts || {};
    if (!chordList.length) return { key: null, romanSeq: [], cadences: [] };
    var key = detectKey(chordList);
    var scale = scalePcs(key.tonicPc, key.mode);
    var qualityDisplay = opts.qualityDisplay || function () { return ""; };

    var romanSeq = chordList.map(function (chordEntry) {
      var label = romanForChord(chordEntry, key);
      var extra = qualityDisplay(chordEntry);
      if (extra) label += extra;
      return label;
    });

    var cadences = [];
    for (var idx = 1; idx < chordList.length; idx++) {
      var prevDeg = scale.indexOf(chordList[idx - 1].rootPc);
      var curDeg = scale.indexOf(chordList[idx].rootPc);
      if (prevDeg === 4 && curDeg === 0) cadences.push({ pos: idx, type: "Authentische Kadenz (V\u2192I)" });
      else if (prevDeg === 3 && curDeg === 0) cadences.push({ pos: idx, type: "Plagale Kadenz (IV\u2192I)" });
      else if (prevDeg === 4 && curDeg === 5) cadences.push({ pos: idx, type: "Trugschluss (V\u2192vi)" });
      else if (prevDeg === 1 && curDeg === 4) cadences.push({ pos: idx, type: "ii\u2013V Verbindung" });
    }

    return { key: key, romanSeq: romanSeq, cadences: cadences };
  }

  var api = {
    MODE_DEFS: MODE_DEFS,
    scalePcs: scalePcs,
    detectKey: detectKey,
    romanForChord: romanForChord,
    chordContextLabel: chordContextLabel,
    analyzeProgression: analyzeProgression,
  };

  global.ElasticHarmony = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
