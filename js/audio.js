/**
 * BLADEBOUND — Synthesized WebAudio Engine (zero external assets)
 */
let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

function ensureCtx() {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.45;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    try { ctx.resume().catch(() => {}); } catch { /* ignore */ }
  }
  return ctx;
}

export function unlockAudio() {
  ensureCtx();
}

export function setMuted(val) {
  muted = !!val;
  if (master && ctx) {
    master.gain.setTargetAtTime(muted ? 0 : 0.45, ctx.currentTime, 0.03);
  }
  if (muted) stopMusic();
}

export function isMuted() {
  return muted;
}

function tone({ freq = 440, to = null, dur = 0.12, type = 'sine', vol = 0.18 }) {
  const c = ensureCtx();
  if (!c || !master) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(40, freq), t);
  if (to != null) o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.onended = () => {
    try { o.disconnect(); g.disconnect(); } catch { /* ignore */ }
  };
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noiseBurst({ dur = 0.1, freq = 1400, vol = 0.12, type = 'bandpass' }) {
  const c = ensureCtx();
  if (!c || !master) return;
  const len = Math.max(128, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.onended = () => {
    try { src.disconnect(); filter.disconnect(); g.disconnect(); } catch { /* ignore */ }
  };
  src.start(t);
}

export function sfxJump(isDouble = false) {
  tone({ freq: isDouble ? 340 : 240, to: isDouble ? 620 : 420, dur: 0.14, type: 'triangle', vol: 0.14 });
}
export function sfxLand() {
  noiseBurst({ dur: 0.06, freq: 260, vol: 0.09, type: 'lowpass' });
}
export function sfxSlash(step = 0) {
  noiseBurst({ dur: 0.11, freq: 1800 + step * 350, vol: 0.16, type: 'bandpass' });
  tone({ freq: 520 + step * 110, to: 170, dur: 0.09, type: 'sawtooth', vol: 0.08 });
}
export function sfxHit() {
  tone({ freq: 165, to: 58, dur: 0.12, type: 'square', vol: 0.18 });
  noiseBurst({ dur: 0.08, freq: 900, vol: 0.12 });
}
export function sfxHurt() {
  tone({ freq: 210, to: 85, dur: 0.22, type: 'sawtooth', vol: 0.2 });
}
export function sfxSpell() {
  tone({ freq: 620, to: 980, dur: 0.16, type: 'sine', vol: 0.15 });
  tone({ freq: 310, to: 520, dur: 0.2, type: 'triangle', vol: 0.09 });
}
export function sfxDash() {
  noiseBurst({ dur: 0.14, freq: 1100, vol: 0.14, type: 'highpass' });
}
export function sfxCoin() {
  tone({ freq: 880, to: 1320, dur: 0.12, type: 'sine', vol: 0.14 });
}
export function sfxHeal() {
  tone({ freq: 523.25, to: 659.25, dur: 0.16, type: 'triangle', vol: 0.15 });
  setTimeout(() => tone({ freq: 783.99, to: 1046.5, dur: 0.26, type: 'triangle', vol: 0.16 }), 110);
}
export function sfxBossRoar() {
  tone({ freq: 115, to: 52, dur: 0.45, type: 'sawtooth', vol: 0.22 });
  noiseBurst({ dur: 0.35, freq: 320, vol: 0.14, type: 'lowpass' });
}
export function sfxVictory() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    setTimeout(() => tone({ freq: f, dur: 0.28, type: 'triangle', vol: 0.16 }), i * 110);
  });
}

// Gentle Dorian fantasy harp arpeggio
const HARP_NOTES = [
  293.66, 349.23, 440.0, 523.25, 440.0, 349.23,
  261.63, 329.63, 392.0, 493.88, 392.0, 329.63,
  220.0, 261.63, 329.63, 440.0, 329.63, 261.63,
  233.08, 293.66, 349.23, 440.0, 349.23, 293.66,
];

export function startMusic() {
  if (muted || musicTimer) return;
  musicStep = 0;
  musicTimer = setInterval(() => {
    if (muted || !ctx || ctx.state !== 'running') return;
    const f = HARP_NOTES[musicStep % HARP_NOTES.length];
    tone({ freq: f, dur: 0.48, type: 'triangle', vol: 0.042 });
    if (musicStep % 6 === 0) {
      tone({ freq: f * 0.5, dur: 1.2, type: 'sine', vol: 0.048 });
    }
    musicStep = (musicStep + 1) % HARP_NOTES.length;
  }, 340);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
