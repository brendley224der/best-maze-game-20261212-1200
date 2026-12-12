// Synthesised sound: soft footsteps, brass keys, a gate that lands.
// No audio files; everything is WebAudio oscillators and noise.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slide = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function soundStep() { tone(140 + Math.random() * 40, 0.07, 'triangle', 0.025); }
export function soundBump() { tone(82, 0.12, 'square', 0.05, 0, -30); }
export function soundKey() { tone(880, 0.16, 'sine', 0.09); tone(1318, 0.24, 'sine', 0.09, 0.09); }
export function soundGem() { tone(1568, 0.14, 'sine', 0.07); tone(2093, 0.2, 'sine', 0.05, 0.06); }
export function soundOil() { tone(392, 0.18, 'triangle', 0.08, 0, 180); }
export function soundChalk() { tone(2400, 0.05, 'sawtooth', 0.015); }
export function soundHint() { tone(659, 0.3, 'sine', 0.07); tone(988, 0.4, 'sine', 0.06, 0.12); }
export function soundShade() { tone(196, 0.5, 'sawtooth', 0.07, 0, -90); }
export function soundLocked() { tone(220, 0.14, 'square', 0.06); tone(185, 0.2, 'square', 0.06, 0.12); }
export function soundGate() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.1, i * 0.13));
  tone(261, 1.1, 'sine', 0.08, 0.1);
}
export function soundDark() { tone(330, 0.8, 'sine', 0.09, 0, -220); }
export function unlockAudio() { ensureContext(); }
