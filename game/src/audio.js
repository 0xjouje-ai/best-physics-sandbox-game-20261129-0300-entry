// Synthesised sound effects — Web Audio oscillators and filtered noise, no audio files.
// The context is created on the first user gesture; screenshot mode never touches it.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, duration, type, volume, slideTo = null) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + duration);
  gain.gain.setValueAtTime(volume, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration);
}

function noiseBurst(duration, volume, lowFreq) {
  const ac = audio();
  if (!ac) return;
  const length = Math.floor(ac.sampleRate * duration);
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(volume, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start();
}

export function playThud(power) {
  const v = Math.min(0.35, 0.05 + power * 0.012);
  tone(90 + Math.random() * 40, 0.12, 'sine', v, 45);
  noiseBurst(0.08, v * 0.5, 500);
}

export function playSnap() {
  noiseBurst(0.07, 0.25, 2400);
  tone(320, 0.08, 'triangle', 0.12, 140);
}

export function playBoom() {
  noiseBurst(0.5, 0.5, 300);
  tone(70, 0.45, 'sine', 0.4, 30);
}

export function playClick() {
  tone(660, 0.05, 'square', 0.06);
}

export function playPlace() {
  tone(220, 0.07, 'triangle', 0.12, 330);
}

export function playWin() {
  [523, 659, 784, 1047].forEach((freq, i) => {
    setTimeout(() => tone(freq, 0.22, 'triangle', 0.16), i * 110);
  });
}
