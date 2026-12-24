// scripts/big-cracker-page.js

import { createLoop, fitCanvas } from '../engine/loop.js';
import { NightSky } from '../engine/sky.js';
import { BigCracker } from '../engine/big-cracker.js';
import { FuseBurn } from '../interactions/fuse.js';
import { DragFlame } from '../interactions/dragflame.js';
import {
  initAnalytics,
  initShareButton,
  initSoundToggle,
  trackEvent,
  revealGreeting,
  resetGreetingState,
  maybeShowBackgroundShout,
  clearBackgroundShouts,
} from './ui.js';

initAnalytics();
initShareButton();
initSoundToggle();

const canvas = document.getElementById('main-canvas');
const wrapper = document.getElementById('canvas-wrapper');
let viewport = fitCanvas(canvas, wrapper);
let ctx = viewport.ctx;
const sky = new NightSky(viewport.width, viewport.height);

let currentMode = 'click';
let cracker = null;
let fuse = null;
let dragFlame = null;
let resetting = false;
let resetTimer = null;

const HINTS = {
  click: 'Click "Light Fuse" or tap the fuse tip (brace yourself!)',
  torch: 'Drag the torch to the fuse tip',
};

function setHint(text) {
  document.getElementById('mode-hint').textContent = text;
}

function clearInteractions() {
  clearTimeout(resetTimer);
  fuse?.destroy();
  dragFlame?.destroy();
  fuse = null;
  dragFlame = null;
}

function buildFuse(modeLabel) {
  fuse = new FuseBurn({
    path: cracker.fusePath,
    duration: 1800,
    onComplete: () => {
      cracker.explode();
      setHint('');
      trackEvent('firework_launched', { type: 'big-cracker', interactionMode: modeLabel });
    },
  });
}

function lightFuse() {
  if (!fuse || fuse.active || fuse.done) return;
  fuse.light();
  maybeShowBackgroundShout(0.32);
}

function setMode(mode) {
  currentMode = mode;
  clearInteractions();
  clearBackgroundShouts();
  resetting = false;
  resetGreetingState();

  document.querySelectorAll('.mode-tab').forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.mode === mode)
  );

  cracker = new BigCracker(canvas, { width: viewport.width, height: viewport.height });
  cracker.onExplode = () => {
    revealGreeting();
    maybeShowBackgroundShout(0.35, ['බුදු අම්මෝ..', 'බුදු අම්මෝ..!'], 1, 2);
  };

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
      fuseTarget: cracker.fuseTip,
      snapRadius: 28,
      onIgnite: () => {
        lightFuse();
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
  cracker?.setViewport(viewport.width, viewport.height);
  if (!cracker?.exploded && !fuse?.active) setMode(currentMode);
});

const loop = createLoop(
  ctx,
  canvas,
  (timestamp, dt, dtScale) => {
    fuse?.update(timestamp);
    dragFlame?.update(timestamp);
    cracker?.update(timestamp, dt, dtScale);

    if (!resetting && cracker?.finished) {
      resetting = true;
      resetTimer = setTimeout(() => setMode(currentMode), 900);
    }
  },
  (drawCtx, timestamp) => {
    drawCtx.fillStyle = 'rgba(10, 14, 26, 0.22)';
    drawCtx.fillRect(0, 0, viewport.width, viewport.height);
    sky.draw(drawCtx, timestamp);

    if (!cracker?.exploded) fuse?.draw(drawCtx);
    dragFlame?.draw(drawCtx);
    cracker?.draw(drawCtx);
  }
);

document.getElementById('fire-btn').addEventListener('click', () => {
  if (currentMode === 'click') {
    lightFuse();
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (currentMode !== 'click' || !fuse || fuse.active || fuse.done) return;
  const rect = canvas.getBoundingClientRect();
  const tip = fuse.path[0];
  if (Math.hypot(e.clientX - rect.left - tip.x, e.clientY - rect.top - tip.y) <= 28) {
    lightFuse();
  }
});

document.getElementById('reset-btn').addEventListener('click', () => setMode(currentMode));
document.querySelectorAll('.mode-tab').forEach((btn) =>
  btn.addEventListener('click', () => setMode(btn.dataset.mode))
);

setMode('click');
loop.start();
