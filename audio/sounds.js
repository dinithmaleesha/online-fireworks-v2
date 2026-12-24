// audio/sounds.js
// Unified audio manager: MP3 playback + Web Audio synthesis for all fireworks.

const MUTE_KEY = 'fw_muted';
let muted = false;
try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
}

const _snd = new Audio('/assets/firework-sound.mp3');
_snd.preload = 'auto';
_snd.volume = 0.8;
const activeAudios = new Set();

let audioCtx = null;
let noiseBuffer = null;
let crackCurve = null;

function getCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    const length = ctx.sampleRate * 2;
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return noiseBuffer;
}

function getCrackShaperCurve() {
  if (!crackCurve) {
    const n = 256;
    crackCurve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      crackCurve[i] = Math.tanh(x * 3.2);
    }
  }
  return crackCurve;
}

export function unlockAudio() {
  if (muted) return;
  getCtx();
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = Boolean(value);
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  if (muted) {
    activeAudios.forEach((a) => {
      try {
        a.pause();
        a.currentTime = 0;
      } catch {}
    });
    activeAudios.clear();
  }
  return muted;
}

export function toggleMuted() {
  return setMuted(!muted);
}

function playMp3() {
  if (muted) return null;
  const s = _snd.cloneNode();
  s.volume = 0.8;
  activeAudios.add(s);
  s.addEventListener('ended', () => activeAudios.delete(s), { once: true });
  s.play().catch(() => activeAudios.delete(s));
  return s;
}

export function playWhoosh() { return playMp3(); }
export function playBoom()   { return playMp3(); }

// Fast synthesized sky rocket burst (great for Show mode / rapid multi-launches)
export function playShowLaunch() {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(500, now);
  filter.frequency.exponentialRampToValueAtTime(1900, now + 0.55);
  filter.Q.value = 1.8;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.01, now);
  gain.gain.linearRampToValueAtTime(0.18, now + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now, Math.random(), 0.7);
}

export function playShowBoom(intensity = 1) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const amp = Math.max(0.5, Math.min(1.2, intensity));

  // Sub thump
  const osc = ctx.createOscillator();
  const oGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(115, now);
  osc.frequency.exponentialRampToValueAtTime(34, now + 0.45);
  oGain.gain.setValueAtTime(0.55 * amp, now);
  oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
  osc.connect(oGain);
  oGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.5);

  // Airy burst noise
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1600, now);
  filter.frequency.exponentialRampToValueAtTime(180, now + 0.55);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.45 * amp, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

  src.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  src.start(now, Math.random(), 0.65);
}

// Web Audio fuse hiss
export function playFuseHiss(duration = 1.2) {
  if (muted) return { stop() {} };
  const ctx = getCtx();
  if (!ctx) return { stop() {} };

  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1500;
  filter.Q.value = 1.2;

  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.linearRampToValueAtTime(0.08, now + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(now);
  source.stop(now + duration);

  let stopped = false;
  return {
    stop() {
      if (stopped) return;
      stopped = true;
      try {
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        source.stop();
        source.disconnect();
      } catch {}
    },
  };
}

// --- Realistic firecracker pop (no synth oscillator tones) ---

export function playCrackerPop(intensity = 1) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const amp = Math.max(0.4, Math.min(1.25, intensity));
  const noise = getNoiseBuffer(ctx);

  const snapSrc = ctx.createBufferSource();
  snapSrc.buffer = noise;
  const shaper = ctx.createWaveShaper();
  shaper.curve = getCrackShaperCurve();

  const snapFilter = ctx.createBiquadFilter();
  snapFilter.type = 'bandpass';
  snapFilter.frequency.value = 1900 + Math.random() * 1400;
  snapFilter.Q.value = 0.65;

  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(0.9 * amp, now);
  snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

  snapSrc.connect(snapFilter);
  snapFilter.connect(shaper);
  shaper.connect(snapGain);
  snapGain.connect(ctx.destination);
  snapSrc.start(now, Math.random() * 1.1, 0.05);

  const bodySrc = ctx.createBufferSource();
  bodySrc.buffer = noise;
  const bodyFilter = ctx.createBiquadFilter();
  bodyFilter.type = 'bandpass';
  bodyFilter.frequency.setValueAtTime(220 + Math.random() * 110, now);
  bodyFilter.Q.value = 1.4;

  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.8 * amp, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

  bodySrc.connect(bodyFilter);
  bodyFilter.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  bodySrc.start(now, Math.random() * 1.1, 0.09);

  const tailSrc = ctx.createBufferSource();
  tailSrc.buffer = noise;
  const tailFilter = ctx.createBiquadFilter();
  tailFilter.type = 'lowpass';
  tailFilter.frequency.setValueAtTime(750 + Math.random() * 350, now + 0.02);
  tailFilter.frequency.exponentialRampToValueAtTime(160, now + 0.26);

  const tailGain = ctx.createGain();
  tailGain.gain.setValueAtTime(0.001, now);
  tailGain.gain.linearRampToValueAtTime(0.22 * amp, now + 0.025);
  tailGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

  tailSrc.connect(tailFilter);
  tailFilter.connect(tailGain);
  tailGain.connect(ctx.destination);
  tailSrc.start(now, Math.random() * 1.0, 0.3);
}

// --- Massive Ali Patas / Big Thunder Cracker boom ---

export function playBigCrackerBoom() {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const noise = getNoiseBuffer(ctx);

  // Heavy shockwave crack
  const crackSrc = ctx.createBufferSource();
  crackSrc.buffer = noise;
  const shaper = ctx.createWaveShaper();
  shaper.curve = getCrackShaperCurve();
  const crackGain = ctx.createGain();
  crackGain.gain.setValueAtTime(1.0, now);
  crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  crackSrc.connect(shaper);
  shaper.connect(crackGain);
  crackGain.connect(ctx.destination);
  crackSrc.start(now, 0, 0.16);

  // Deep chest-thump sub bass
  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(95, now);
  sub.frequency.exponentialRampToValueAtTime(28, now + 0.75);
  subGain.gain.setValueAtTime(0.95, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
  sub.connect(subGain);
  subGain.connect(ctx.destination);
  sub.start(now);
  sub.stop(now + 0.88);

  // Long rolling neighborhood echo
  const echoSrc = ctx.createBufferSource();
  echoSrc.buffer = noise;
  const echoFilter = ctx.createBiquadFilter();
  echoFilter.type = 'lowpass';
  echoFilter.frequency.setValueAtTime(900, now + 0.04);
  echoFilter.frequency.exponentialRampToValueAtTime(95, now + 1.35);

  const echoGain = ctx.createGain();
  echoGain.gain.setValueAtTime(0.001, now);
  echoGain.gain.linearRampToValueAtTime(0.45, now + 0.05);
  echoGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

  echoSrc.connect(echoFilter);
  echoFilter.connect(echoGain);
  echoGain.connect(ctx.destination);
  echoSrc.start(now, 0.2, 1.45);
}

// --- Chakra continuous spinning jet audio ---

export function createChakraAudio() {
  if (muted) {
    return { start() {}, update() {}, sputter() {}, stop() {} };
  }
  const ctx = getCtx();
  if (!ctx) {
    return { start() {}, update() {}, sputter() {}, stop() {} };
  }

  let running = false;
  let noiseSrc = null;
  let jetFilter = null;
  let jetGain = null;
  let hissSrc = null;
  let hissFilter = null;
  let hissGain = null;
  let lfo = null;
  let lfoGain = null;

  return {
    start() {
      if (running || muted) return;
      running = true;
      const now = ctx.currentTime;
      const noise = getNoiseBuffer(ctx);

      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noise;
      noiseSrc.loop = true;

      jetFilter = ctx.createBiquadFilter();
      jetFilter.type = 'bandpass';
      jetFilter.frequency.setValueAtTime(520, now);
      jetFilter.Q.value = 1.4;

      jetGain = ctx.createGain();
      jetGain.gain.setValueAtTime(0.02, now);

      lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(3, now);
      lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(0.04, now);
      lfo.connect(lfoGain);
      lfoGain.connect(jetGain.gain);

      noiseSrc.connect(jetFilter);
      jetFilter.connect(jetGain);
      jetGain.connect(ctx.destination);
      noiseSrc.start(now);
      lfo.start(now);

      hissSrc = ctx.createBufferSource();
      hissSrc.buffer = noise;
      hissSrc.loop = true;

      hissFilter = ctx.createBiquadFilter();
      hissFilter.type = 'highpass';
      hissFilter.frequency.setValueAtTime(2800, now);

      hissGain = ctx.createGain();
      hissGain.gain.setValueAtTime(0.01, now);

      hissSrc.connect(hissFilter);
      hissFilter.connect(hissGain);
      hissGain.connect(ctx.destination);
      hissSrc.start(now, 0.5);
    },

    update(speedRatio) {
      if (!running) return;
      if (muted) {
        this.stop();
        return;
      }
      const r = Math.max(0, Math.min(1, speedRatio));
      const now = ctx.currentTime;
      jetFilter.frequency.setTargetAtTime(480 + r * 1450, now, 0.06);
      jetGain.gain.setTargetAtTime(0.04 + r * 0.22, now, 0.06);
      hissGain.gain.setTargetAtTime(0.02 + r * 0.12, now, 0.06);
      lfo.frequency.setTargetAtTime(2 + r * 16, now, 0.06);
      lfoGain.gain.setTargetAtTime(0.02 + r * 0.055, now, 0.06);
    },

    sputter() {
      playCrackerPop(0.55);
    },

    stop() {
      if (!running) return;
      running = false;
      const now = ctx.currentTime;
      try {
        jetGain?.gain.setTargetAtTime(0.0001, now, 0.04);
        hissGain?.gain.setTargetAtTime(0.0001, now, 0.04);
        setTimeout(() => {
          try { noiseSrc?.stop(); noiseSrc?.disconnect(); } catch {}
          try { hissSrc?.stop(); hissSrc?.disconnect(); } catch {}
          try { lfo?.stop(); lfo?.disconnect(); } catch {}
        }, 140);
      } catch {}
    },
  };
}

// --- Continuous Fountain (මල් වෙඩි) & Sparkler (නිලා කූරු) crackle audio ---

export function createFountainAudio() {
  if (muted) return { start() {}, update() {}, stop() {} };
  const ctx = getCtx();
  if (!ctx) return { start() {}, update() {}, stop() {} };

  let running = false;
  let src = null;
  let filter = null;
  let gain = null;

  return {
    start() {
      if (running || muted) return;
      running = true;
      const now = ctx.currentTime;
      src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      src.loop = true;

      filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.Q.value = 0.7;

      gain = ctx.createGain();
      gain.gain.setValueAtTime(0.02, now);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    },
    update(intensity) {
      if (!running) return;
      if (muted) { this.stop(); return; }
      const r = Math.max(0, Math.min(1, intensity));
      const now = ctx.currentTime;
      filter.frequency.setTargetAtTime(1100 + r * 2400, now, 0.06);
      gain.gain.setTargetAtTime(0.03 + r * 0.22, now, 0.06);
    },
    stop() {
      if (!running) return;
      running = false;
      try {
        gain?.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
        setTimeout(() => {
          try { src?.stop(); src?.disconnect(); } catch {}
        }, 130);
      } catch {}
    },
  };
}

export function createSparklerAudio() {
  if (muted) return { start() {}, crackle() {}, stop() {} };
  const ctx = getCtx();
  if (!ctx) return { start() {}, crackle() {}, stop() {} };

  let running = false;
  let src = null;
  let filter = null;
  let gain = null;

  return {
    start() {
      if (running || muted) return;
      running = true;
      const now = ctx.currentTime;
      src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      src.loop = true;

      filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(3200, now);

      gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08, now);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    },
    crackle() {
      if (!running || muted) return;
      const now = ctx.currentTime;
      const cSrc = ctx.createBufferSource();
      cSrc.buffer = getNoiseBuffer(ctx);
      const cf = ctx.createBiquadFilter();
      cf.type = 'bandpass';
      cf.frequency.value = 3500 + Math.random() * 2500;
      cf.Q.value = 2.0;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.14, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      cSrc.connect(cf);
      cf.connect(cg);
      cg.connect(ctx.destination);
      cSrc.start(now, Math.random() * 1.4, 0.032);
    },
    stop() {
      if (!running) return;
      running = false;
      try {
        gain?.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
        setTimeout(() => {
          try { src?.stop(); src?.disconnect(); } catch {}
        }, 110);
      } catch {}
    },
  };
}
