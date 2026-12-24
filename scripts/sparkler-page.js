// scripts/sparkler-page.js

import { createLoop, fitCanvas } from '../engine/loop.js';
import { NightSky } from '../engine/sky.js';
import { Sparkler } from '../engine/sparkler.js';
import {
  initAnalytics,
  initShareButton,
  initSoundToggle,
  trackEvent,
  revealGreeting,
  resetGreetingState,
} from './ui.js';

initAnalytics();
initShareButton();

const canvas = document.getElementById('main-canvas');
const wrapper = document.getElementById('canvas-wrapper');
let viewport = fitCanvas(canvas, wrapper);
let ctx = viewport.ctx;
const sky = new NightSky(viewport.width, viewport.height);

const sparkler = new Sparkler(canvas, { width: viewport.width, height: viewport.height });
let currentMode = 'sparkle';
let activePointerId = null;

initSoundToggle('sound-btn', (muted) => {
  if (muted) sparkler.destroyAudio();
});

const HINTS = {
  sparkle: 'Click "Light Sparkler" or tap tip, then move it around the night sky',
  paint: 'Light the sparkler and draw glowing shapes in the air!',
};

function setHint(text) {
  document.getElementById('mode-hint').textContent = text;
}

function updateUI() {
  const fireBtn = document.getElementById('fire-btn');
  const clearBtn = document.getElementById('clear-btn');
  clearBtn.style.display = currentMode === 'paint' ? '' : 'none';

  if (sparkler.burnedOut) {
    fireBtn.textContent = 'New Sparkler';
    fireBtn.style.display = '';
  } else if (sparkler.lit) {
    fireBtn.style.display = 'none';
  } else {
    fireBtn.textContent = 'Light Sparkler';
    fireBtn.style.display = '';
  }
}

sparkler.onIgnite = () => {
  revealGreeting();
  updateUI();
  trackEvent('firework_launched', { type: 'sparkler', interactionMode: currentMode });
};

sparkler.onBurnOut = () => {
  updateUI();
};

function setMode(mode) {
  currentMode = mode;
  sparkler.paintMode = mode === 'paint';
  document.querySelectorAll('.mode-tab').forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.mode === mode)
  );
  setHint(sparkler.lit ? '' : HINTS[mode]);
  updateUI();
}

function resetSparkler() {
  sparkler.reset();
  sparkler.paintMode = currentMode === 'paint';
  resetGreetingState();
  setHint(HINTS[currentMode]);
  updateUI();
}

window.addEventListener('resize', () => {
  const prevW = viewport.width;
  const prevH = viewport.height;
  viewport = fitCanvas(canvas, wrapper);
  ctx = viewport.ctx;
  if (Math.abs(viewport.width - prevW) < 2 && Math.abs(viewport.height - prevH) < 2) return;
  sky.resize(viewport.width, viewport.height);
  sparkler.setViewport(viewport.width, viewport.height);
});

const loop = createLoop(
  ctx,
  canvas,
  (timestamp, dt, dtScale) => {
    sparkler.update(timestamp, dt, dtScale);
  },
  (drawCtx, timestamp) => {
    drawCtx.fillStyle = currentMode === 'paint' ? 'rgba(10, 14, 26, 0.35)' : 'rgba(10, 14, 26, 0.22)';
    drawCtx.fillRect(0, 0, viewport.width, viewport.height);
    sky.draw(drawCtx, timestamp);
    sparkler.draw(drawCtx);
  }
);

document.getElementById('fire-btn').addEventListener('click', () => {
  if (sparkler.burnedOut) {
    resetSparkler();
    sparkler.ignite();
    setHint('');
  } else if (!sparkler.lit) {
    sparkler.ignite();
    setHint('');
  }
});

document.getElementById('clear-btn').addEventListener('click', () => {
  sparkler.clearPaint();
});

document.getElementById('reset-btn').addEventListener('click', resetSparkler);

document.querySelectorAll('.mode-tab').forEach((btn) =>
  btn.addEventListener('click', () => setMode(btn.dataset.mode))
);

// Move sparkler smoothly with mouse/touch anywhere on canvas
canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;

  if (!sparkler.lit && !sparkler.burnedOut) {
    const tip = sparkler.getTipPosition();
    if (Math.hypot(px - tip.x, py - tip.y) <= 32) {
      sparkler.ignite();
      setHint('');
    }
  }

  activePointerId = e.pointerId;
  canvas.setPointerCapture?.(e.pointerId);
  sparkler.moveTo(px, py + 55);
});

canvas.addEventListener('pointermove', (e) => {
  // Desktop hover moves stick smoothly when lit; drag moves anytime
  if (e.pointerType === 'mouse' || e.pointerId === activePointerId) {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    sparkler.moveTo(px, py + 55);
  }
});

const endPtr = (e) => {
  if (e.pointerId === activePointerId) {
    activePointerId = null;
    canvas.releasePointerCapture?.(e.pointerId);
  }
};
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);

setMode('sparkle');
loop.start();
