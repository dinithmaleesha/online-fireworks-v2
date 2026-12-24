// scripts/fountain-page.js

import { createLoop, fitCanvas } from '../engine/loop.js';
import { NightSky } from '../engine/sky.js';
import { FlowerPot } from '../engine/fountain.js';
import { FuseBurn } from '../interactions/fuse.js';
import { DragFlame } from '../interactions/dragflame.js';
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

let currentMode = 'click';
let fountain = null;
let fuse = null;
let dragFlame = null;
let resetting = false;
let resetTimer = null;

initSoundToggle('sound-btn', (muted) => {
  if (muted) fountain?.destroyAudio();
});

const HINTS = {
  click: 'Click "Light Fuse" or tap the fuse tip on the cone',
  torch: 'Drag the torch to the fuse tip on the cone',
};

function setHint(text) {
  document.getElementById('mode-hint').textContent = text;
}

function clearInteractions() {
  clearTimeout(resetTimer);
  fuse?.destroy();
  dragFlame?.destroy();
  fountain?.destroy();
  fuse = null;
  dragFlame = null;
}

function buildFuse(modeLabel) {
  fuse = new FuseBurn({
    path: fountain.fusePath,
    duration: 1000,
    onComplete: () => {
      fountain.start();
      setHint('');
      trackEvent('firework_launched', { type: 'fountain', interactionMode: modeLabel });
    },
  });
}

function setMode(mode) {
  currentMode = mode;
  clearInteractions();
  resetting = false;
  resetGreetingState();

  document.querySelectorAll('.mode-tab').forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.mode === mode)
  );

  fountain = new FlowerPot(canvas, { width: viewport.width, height: viewport.height });
  fountain.onStart = () => revealGreeting();

  const fireBtn = document.getElementById('fire-btn');
  setHint(HINTS[mode] ?? '');

  if (mode === 'click') {
    buildFuse('click');
    fireBtn.style.display = '';
  } else if (mode === 'torch') {
    buildFuse('torch');
    dragFlame = new DragFlame(canvas, {
      torchX: Math.min(84, viewport.width * 0.22),
      torchY: viewport.height - 84,
      fuseTarget: fountain.fuseTip,
      snapRadius: 28,
      onIgnite: () => {
        fuse.light();
        setHint('');
      },
    });
    fireBtn.style.display = 'none';
  }
}

window.addEventListener('resize', () => {
  const prevW = viewport.width;
  const prevH = viewport.height;
  viewport = fitCanvas(canvas, wrapper);
  ctx = viewport.ctx;
  if (Math.abs(viewport.width - prevW) < 2 && Math.abs(viewport.height - prevH) < 2) return;
  sky.resize(viewport.width, viewport.height);
  fountain?.setViewport(viewport.width, viewport.height);
  if (!fountain?.erupting && !fuse?.active) setMode(currentMode);
});

const loop = createLoop(
  ctx,
  canvas,
  (timestamp, dt, dtScale) => {
    fuse?.update(timestamp);
    dragFlame?.update(timestamp);
    fountain?.update(timestamp, dt, dtScale);

    if (!resetting && fountain?.finished) {
      resetting = true;
      resetTimer = setTimeout(() => setMode(currentMode), 900);
    }
  },
  (drawCtx, timestamp) => {
    drawCtx.fillStyle = 'rgba(10, 14, 26, 0.22)';
    drawCtx.fillRect(0, 0, viewport.width, viewport.height);
    sky.draw(drawCtx, timestamp);

    if (!fountain?.erupting && !fountain?.finished) fuse?.draw(drawCtx);
    dragFlame?.draw(drawCtx);
    fountain?.draw(drawCtx);
  }
);

document.getElementById('fire-btn').addEventListener('click', () => {
  if (currentMode === 'click' && fuse && !fuse.active && !fuse.done) {
    fuse.light();
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (currentMode !== 'click' || !fuse || fuse.active || fuse.done) return;
  const rect = canvas.getBoundingClientRect();
  const tip = fuse.path[0];
  if (Math.hypot(e.clientX - rect.left - tip.x, e.clientY - rect.top - tip.y) <= 28) {
    fuse.light();
  }
});

document.getElementById('reset-btn').addEventListener('click', () => setMode(currentMode));
document.querySelectorAll('.mode-tab').forEach((btn) =>
  btn.addEventListener('click', () => setMode(btn.dataset.mode))
);

setMode('click');
loop.start();
