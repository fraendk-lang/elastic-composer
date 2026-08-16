(function (global) {
  "use strict";

  var ALIASES = {
    min: "m",
    minor: "m",
    maj: "maj",
    major: "maj",
    min7: "m7",
    min9: "m9",
    min11: "m11",
    min13: "m13",
    min6: "m6",
    min7b5: "m7b5",
    "7": "dom7",
    dom: "dom7",
    alt: "dom7alt",
  };

  function normalizeShareQualityId(q) {
    if (q == null || q === "") return q;
    if (ALIASES[q]) return ALIASES[q];
    var lower = String(q).toLowerCase();
    return ALIASES[lower] || q;
  }

  var api = { normalizeShareQualityId: normalizeShareQualityId, ALIASES: ALIASES };
  global.ElasticShareQuality = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
