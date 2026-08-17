import Soundfont from 'https://esm.sh/soundfont-player@0.12.0';

const GM_BY_PRESET = {
  grand: { name: 'acoustic_grand_piano', program: 0, duration: 3.4 },
  upright: { name: 'bright_acoustic_piano', program: 1, duration: 3.0 },
  rhodes: { name: 'electric_piano_1', program: 4, duration: 3.2 },
  harpsichord: { name: 'harpsichord', program: 6, duration: 1.6 },
  honkytonk: { name: 'honkytonk_piano', program: 3, duration: 2.4 },
  pad: { name: 'pad_2_warm', program: 89, duration: 4.2 },
};

const GM_AUX = {
  bass: { name: 'electric_bass_finger', program: 33, duration: 0.45 },
  melody: { name: 'flute', program: 73, duration: 2.8 },
};

let currentPreset = 'grand';
let currentCtx = null;
let instrument = null;
let instrumentSource = null;
let loadingPromise = null;
let usingFallback = false;
const auxInstruments = Object.create(null);
const auxSources = Object.create(null);
const auxLoading = Object.create(null);

function specFor(preset) {
  return GM_BY_PRESET[preset] || GM_BY_PRESET.grand;
}

function getConfig() {
  return typeof window !== 'undefined' && window.ElasticSoundfontConfig
    ? window.ElasticSoundfontConfig
    : null;
}

function fallbackWaveform(preset) {
  if (preset === 'pad' || preset === 'rhodes') return 'triangle';
  if (preset === 'harpsichord') return 'square';
  return 'sawtooth';
}

function createFallbackInstrument(ctx, preset, role) {
  const spec = role ? (GM_AUX[role] || GM_AUX.bass) : specFor(preset);
  const wave = role === 'melody' ? 'sine' : role === 'bass' ? 'triangle' : fallbackWaveform(preset);
  const cutoff = role === 'bass' ? 420 : role === 'melody' ? 2800 : preset === 'harpsichord' ? 4200 : 2400;

  return {
    play: function (midiNote, startTime, opts) {
      opts = opts || {};
      const dest = opts.destination || ctx.destination;
      const dur = Math.max(0.08, opts.duration || (role ? (spec.duration || 0.35) : spec.duration));
      const gainVal = Math.max(0.04, opts.gain || 0.5);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      osc.type = wave;
      osc.frequency.value = 440 * Math.pow(2, (midiNote - 69) / 12);
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(gainVal, startTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.04);
    },
  };
}

function setStatus(text) {
  const el = document.getElementById('soundLoadStatus');
  if (el) el.textContent = text || '';
}

function statusForSource(source) {
  if (!source) return '';
  if (source.indexOf('local') === 0) return '';
  if (source === 'MusyngKite') return 'MusyngKite (CDN) — volle Qualität nach erstem Laden';
  if (source === 'FluidR3_GM') return 'FluidR3 Fallback (CDN)';
  return '';
}

async function loadSoundfontInstrument(ctx, instrumentName) {
  const cfg = getConfig();
  const attempts = cfg
    ? cfg.instrumentLoadAttempts(instrumentName)
    : [{ url: instrumentName, label: 'direct' }];

  let lastErr = null;
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    try {
      const inst = await Soundfont.instrument(ctx, attempt.url);
      return { inst: inst, source: attempt.label };
    } catch (err) {
      lastErr = err;
      console.warn('Soundfont load failed (' + attempt.label + '):', instrumentName, err);
    }
  }
  throw lastErr || new Error('All soundfont load attempts failed for ' + instrumentName);
}

export function gmProgramForPreset(preset) {
  return specFor(preset).program;
}

export function gmProgramForAux(role) {
  return (GM_AUX[role] || GM_AUX.bass).program;
}

export function getSoundSource() {
  return usingFallback ? 'synth-fallback' : (instrumentSource || 'unknown');
}

export function invalidateInstrument() {
  instrument = null;
  instrumentSource = null;
  loadingPromise = null;
  currentCtx = null;
  Object.keys(auxInstruments).forEach(function (k) { delete auxInstruments[k]; });
  Object.keys(auxSources).forEach(function (k) { delete auxSources[k]; });
  Object.keys(auxLoading).forEach(function (k) { delete auxLoading[k]; });
}

export async function ensureInstrument(ctx, preset) {
  preset = preset || currentPreset;
  const spec = specFor(preset);

  if (instrument && currentPreset === preset && currentCtx === ctx) {
    return instrument;
  }

  if (loadingPromise && currentPreset === preset && currentCtx === ctx) {
    return loadingPromise;
  }

  currentPreset = preset;
  currentCtx = ctx;
  setStatus('MusyngKite wird geladen …');

  loadingPromise = loadSoundfontInstrument(ctx, spec.name).then(function (result) {
    instrument = result.inst;
    instrumentSource = result.source;
    usingFallback = false;
    loadingPromise = null;
    setStatus(statusForSource(result.source));
    return instrument;
  }).catch(function (err) {
    loadingPromise = null;
    usingFallback = true;
    instrumentSource = 'synth-fallback';
    instrument = createFallbackInstrument(ctx, preset);
    setStatus('Offline-Synth — Soundfont nicht verfügbar');
    console.warn('Soundfont load failed, using synth fallback:', err);
    return instrument;
  });

  return loadingPromise;
}

export async function ensureAux(ctx, role) {
  const spec = GM_AUX[role];
  if (!spec) throw new Error('Unknown aux role: ' + role);

  if (auxInstruments[role] && currentCtx === ctx) {
    return auxInstruments[role];
  }

  if (auxLoading[role] && currentCtx === ctx) {
    return auxLoading[role];
  }

  currentCtx = ctx;
  setStatus('MusyngKite ' + role + ' wird geladen …');

  auxLoading[role] = loadSoundfontInstrument(ctx, spec.name).then(function (result) {
    auxInstruments[role] = result.inst;
    auxSources[role] = result.source;
    delete auxLoading[role];
    if (!usingFallback) setStatus(statusForSource(result.source));
    return result.inst;
  }).catch(function (err) {
    delete auxLoading[role];
    usingFallback = true;
    auxSources[role] = 'synth-fallback';
    auxInstruments[role] = createFallbackInstrument(ctx, currentPreset, role);
    setStatus('Offline-Synth — Soundfont nicht verfügbar');
    console.warn('Aux soundfont load failed, using synth fallback:', role, err);
    return auxInstruments[role];
  });

  return auxLoading[role];
}

function schedulePlay(inst, midiNote, startTime, duration, gain, destination) {
  inst.play(midiNote, startTime, {
    duration: Math.max(0.08, duration),
    gain: Math.max(0.04, gain),
    destination,
  });
}

export function playNote(ctx, destination, midiNote, startTime, velocityMul, preset, durationSec) {
  preset = preset || currentPreset;
  const spec = specFor(preset);
  const gain = Math.max(0.04, velocityMul || 0.5);
  const duration = durationSec || spec.duration;

  function schedule(inst) {
    schedulePlay(inst, midiNote, startTime, duration, gain, destination);
  }

  if (instrument && currentPreset === preset && currentCtx === ctx) {
    schedule(instrument);
    return;
  }

  ensureInstrument(ctx, preset).then(schedule).catch(function () {});
}

export function playAuxNote(ctx, destination, role, midiNote, startTime, durationSec, velocityMul) {
  const gain = Math.max(0.04, velocityMul || 0.5);

  function schedule(inst) {
    schedulePlay(inst, midiNote, startTime, durationSec, gain, destination);
  }

  if (auxInstruments[role] && currentCtx === ctx) {
    schedule(auxInstruments[role]);
    return;
  }

  ensureAux(ctx, role).then(schedule).catch(function () {});
}

export async function ensurePlayback(ctx, preset, opts) {
  opts = opts || {};
  await ensureInstrument(ctx, preset || currentPreset);
  if (opts.bass) await ensureAux(ctx, 'bass');
  if (opts.melody) await ensureAux(ctx, 'melody');
}

export async function onPresetChange(ctx, preset) {
  invalidateInstrument();
  if (ctx) await ensureInstrument(ctx, preset);
}

window.ElasticSound = {
  gmProgramForPreset,
  gmProgramForAux,
  getSoundSource,
  ensureInstrument,
  ensureAux,
  ensurePlayback,
  playNote,
  playAuxNote,
  onPresetChange,
  invalidateInstrument,
};
