import Soundfont from 'https://esm.sh/soundfont-player@0.12.0';

const GM_BY_PRESET = {
  grand: { name: 'acoustic_grand_piano', program: 0, duration: 2.8 },
  upright: { name: 'bright_acoustic_piano', program: 1, duration: 2.4 },
  rhodes: { name: 'electric_piano_1', program: 4, duration: 3.0 },
  harpsichord: { name: 'harpsichord', program: 6, duration: 1.4 },
  honkytonk: { name: 'honky_tonk_piano', program: 3, duration: 2.0 },
  pad: { name: 'pad_2_warm', program: 89, duration: 3.8 },
};

const GM_AUX = {
  bass: { name: 'electric_bass_finger', program: 33 },
  melody: { name: 'flute', program: 73 },
};

let currentPreset = 'grand';
let currentCtx = null;
let instrument = null;
let loadingPromise = null;
let usingFallback = false;
const auxInstruments = Object.create(null);
const auxLoading = Object.create(null);

function specFor(preset) {
  return GM_BY_PRESET[preset] || GM_BY_PRESET.grand;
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
      const dur = Math.max(0.08, opts.duration || (role ? 0.35 : spec.duration));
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

export function gmProgramForPreset(preset) {
  return specFor(preset).program;
}

export function gmProgramForAux(role) {
  return (GM_AUX[role] || GM_AUX.bass).program;
}

export function invalidateInstrument() {
  instrument = null;
  loadingPromise = null;
  currentCtx = null;
  Object.keys(auxInstruments).forEach(function (k) { delete auxInstruments[k]; });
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
  setStatus('GM-Sound wird geladen …');

  loadingPromise = Soundfont.instrument(ctx, spec.name, {
    soundfont: 'FluidR3_GM',
    format: 'mp3',
  }).then(function (inst) {
    instrument = inst;
    usingFallback = false;
    loadingPromise = null;
    setStatus('');
    return inst;
  }).catch(function (err) {
    loadingPromise = null;
    usingFallback = true;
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
  setStatus('GM-' + role + ' wird geladen …');

  auxLoading[role] = Soundfont.instrument(ctx, spec.name, {
    soundfont: 'FluidR3_GM',
    format: 'mp3',
  }).then(function (inst) {
    auxInstruments[role] = inst;
    delete auxLoading[role];
    if (!usingFallback) setStatus('');
    return inst;
  }).catch(function (err) {
    delete auxLoading[role];
    usingFallback = true;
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
  ensureInstrument,
  ensureAux,
  ensurePlayback,
  playNote,
  playAuxNote,
  onPresetChange,
  invalidateInstrument,
};
