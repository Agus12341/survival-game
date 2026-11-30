// audio.js - WebAudio synth: fire crackle, wolf howl, gather thunk,
// craft chime, dawn chord. No audio files, no network. Everything is
// generated; audio starts only after the first user gesture.

export function createAudio() {
  return {
    ctx: null,
    muted: false,
    crackleTimer: 0,
    master: null,
  };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio(audio) {
  if (ensure(audio) && audio.ctx.state === 'suspended') audio.ctx.resume();
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.35;
}

function tone(audio, freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + delay;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g); g.connect(audio.master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(audio, dur, vol, filterFreq, delay = 0) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + delay;
  const len = Math.floor(audio.ctx.sampleRate * dur);
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const g = audio.ctx.createGain();
  g.gain.value = vol;
  src.connect(filter); filter.connect(g); g.connect(audio.master);
  src.start(t0);
}

export function playGather(audio) {
  if (!ensure(audio)) return;
  tone(audio, 180, 0.09, 'triangle', 0.25, 90);
  noiseBurst(audio, 0.06, 0.15, 900);
}

export function playCraft(audio) {
  if (!ensure(audio)) return;
  tone(audio, 523, 0.12, 'sine', 0.2);
  tone(audio, 784, 0.18, 'sine', 0.2, null, 0.09);
  tone(audio, 1046, 0.22, 'sine', 0.15, null, 0.18);
}

export function playHowl(audio) {
  if (!ensure(audio)) return;
  tone(audio, 420, 1.4, 'sawtooth', 0.07, 620);
  tone(audio, 630, 1.1, 'sine', 0.08, 840, 0.15);
}

export function playBite(audio) {
  if (!ensure(audio)) return;
  noiseBurst(audio, 0.18, 0.3, 500);
  tone(audio, 110, 0.2, 'square', 0.18, 60);
}

export function playEat(audio) {
  if (!ensure(audio)) return;
  tone(audio, 300, 0.08, 'sine', 0.18, 420);
}

export function playDawn(audio) {
  if (!ensure(audio)) return;
  tone(audio, 261, 1.2, 'sine', 0.16);
  tone(audio, 329, 1.2, 'sine', 0.16, null, 0.1);
  tone(audio, 392, 1.4, 'sine', 0.16, null, 0.2);
  tone(audio, 523, 1.6, 'sine', 0.12, null, 0.35);
}

export function playWin(audio) {
  if (!ensure(audio)) return;
  [523, 659, 784, 1046].forEach((f, i) => tone(audio, f, 0.5, 'sine', 0.18, null, i * 0.16));
}

export function playLose(audio) {
  if (!ensure(audio)) return;
  tone(audio, 220, 1.2, 'sine', 0.2, 110);
  tone(audio, 165, 1.4, 'sine', 0.15, 82, 0.3);
}

// Fire crackle: called every frame; fires random tiny pops while a
// campfire is lit and Mara is near one.
export function updateCrackle(audio, nearFire, dt) {
  if (!audio.ctx || audio.muted) return;
  audio.crackleTimer -= dt;
  if (nearFire && audio.crackleTimer <= 0) {
    audio.crackleTimer = 0.08 + Math.random() * 0.35;
    noiseBurst(audio, 0.03 + Math.random() * 0.04, 0.05 + Math.random() * 0.08, 1200 + Math.random() * 1500);
  }
}
