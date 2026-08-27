(function (global) {
  "use strict";

  var GROOVE_APP_URL = "https://elasticgroove.app";
  var PHRASE_APP_URL = "https://elastic-phrase.vercel.app";

  function serializeChord(chord) {
    var entry = { r: chord.rootPc, q: chord.qualityId, b: chord.bassPc };
    if (chord.register) entry.g = chord.register;
    if (chord.beats && chord.beats !== 4) entry.t = chord.beats;
    return entry;
  }

  function buildGroovePayload(progression, bpm, key) {
    var payload = {
      b: Math.min(240, Math.max(40, Math.round(bpm || 100))),
      p: (progression || []).map(serializeChord),
    };
    if (key && typeof key.tonicPc === "number") {
      payload.k = { t: key.tonicPc, m: key.mode || "major" };
    }
    return payload;
  }

  function buildGrooveUrl(progression, bpm, key) {
    var payload = buildGroovePayload(progression, bpm, key);
    if (!payload.p.length) return GROOVE_APP_URL;
    var url = GROOVE_APP_URL.replace(/\/$/, "") + "/?from=composer";
    url += "&bpm=" + payload.b;
    url += "#c=" + encodeURIComponent(JSON.stringify(payload));
    return url;
  }

  function buildPhraseUrl(progression, bpm, key) {
    var payload = buildGroovePayload(progression, bpm, key);
    if (!payload.p.length) return PHRASE_APP_URL;
    var url = PHRASE_APP_URL.replace(/\/$/, "") + "/?from=composer";
    url += "&bpm=" + payload.b;
    url += "#c=" + encodeURIComponent(JSON.stringify(payload));
    return url;
  }

  function parseGrooveHash(hash) {
    if (!hash || typeof hash !== "string") return null;
    var raw = hash.startsWith("#") ? hash.slice(1) : hash;
    if (!raw.startsWith("c=")) return null;
    try {
      var data = JSON.parse(decodeURIComponent(raw.slice(2)));
      if (!data || !Array.isArray(data.p) || !data.p.length) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function parsePhraseHash(hash) {
    if (!hash || typeof hash !== "string") return null;
    var raw = hash.startsWith("#") ? hash.slice(1) : hash;
    if (!raw.startsWith("p=")) return null;
    try {
      var data = JSON.parse(decodeURIComponent(raw.slice(2)));
      if (!data || !Array.isArray(data.phrase) || !data.phrase.length) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function importFromPhraseLocation(loc) {
    loc = loc || (typeof window !== "undefined" ? window.location : null);
    if (!loc) return null;
    var params = new URLSearchParams(loc.search || "");
    if (params.get("from") !== "phrase") return null;
    var data = parsePhraseHash(loc.hash || "");
    if (!data) return null;
    if (params.get("bpm")) data.bpm = Number(params.get("bpm")) || data.bpm;
    return data;
  }

  var api = {
    GROOVE_APP_URL: GROOVE_APP_URL,
    PHRASE_APP_URL: PHRASE_APP_URL,
    serializeChord: serializeChord,
    buildGroovePayload: buildGroovePayload,
    buildGrooveUrl: buildGrooveUrl,
    buildPhraseUrl: buildPhraseUrl,
    parseGrooveHash: parseGrooveHash,
    parsePhraseHash: parsePhraseHash,
    importFromPhraseLocation: importFromPhraseLocation,
  };

  global.ElasticHandoff = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
