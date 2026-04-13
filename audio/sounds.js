// audio/sounds.js

// MP3 for launch + explosion (same approach as v1)
const _snd = new Audio('/assets/firework-sound.mp3');
_snd.volume = 0.8;

function playMp3() {
  // Clone so overlapping plays work
  const s = _snd.cloneNode();
  s.volume = 0.8;
  s.play().catch(() => {});
}

export function playWhoosh() { playMp3(); }
export function playBoom()   { playMp3(); }

// Web Audio kept only for fuse hiss (generated noise, no mp3 needed)
let audioCtx = null;

function getCtx() {
  if (!audioCtx) audioCtx = new AudioContext();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

export function playFuseHiss(duration = 1.2) {
  const ctx = getCtx();
  const bufferSize = Math.ceil(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  filter.type = 'bandpass';
  filter.frequency.value = 1200;

  gain.gain.setValueAtTime(0.15, ctx.currentTime);

  source.buffer = buffer;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

// --- Cracker sounds ---

export function playCrackerPop(pitchVariation = 0) {
  const ctx = getCtx();

  // White noise burst
  const bufferSize = Math.ceil(ctx.sampleRate * 0.05);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.6, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

  source.buffer = buffer;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();

  // Oscillator pop with pitch variation
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.frequency.setValueAtTime(300 + pitchVariation, ctx.currentTime);
  oscGain.gain.setValueAtTime(0.4, ctx.currentTime);
  oscGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
  osc.start();
  osc.stop(ctx.currentTime + 0.08);
}

// --- Chakra sounds ---

export function playChakraSpin(startFreq, endFreq, duration) {
  const ctx = getCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
  osc.frequency.linearRampToValueAtTime(endFreq, ctx.currentTime + duration);
  gain.gain.setValueAtTime(0.3, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}
