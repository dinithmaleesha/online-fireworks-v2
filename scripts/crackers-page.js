// scripts/crackers-page.js

import { createLoop, fitCanvas } from '../engine/loop.js';
import { NightSky } from '../engine/sky.js';
import { CrackerChain, CRACKER_SIZES } from '../engine/crackers.js';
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
let sizeIdx = 0;
let chain = null;
let fuse = null;
let dragFlame = null;
let resetting = false;
let resetTimer = null;

// Interactive flick/swing pointer tracking
let swiping = false;
let swipePointerId = null;
let lastSwipeX = 0;

const HINTS = {
  click: 'Swipe the chain to swing it • Click "Light Thread" or tap the fuse tip',
  torch: 'Swipe the chain to swing it • Drag the torch to the fuse tip',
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
    path: chain.fusePath,
    duration: 1100,
    onComplete: () => {
      chain.startChain(performance.now());
      setHint('');
      trackEvent('firework_launched', {
        type: 'crackers',
        interactionMode: modeLabel,
        crackerCount: CRACKER_SIZES[sizeIdx],
      });
    },
  });
}

function lightFuse() {
  if (!fuse || fuse.active || fuse.done) return;
  fuse.light();
  maybeShowBackgroundShout(0.28);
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

  const count = CRACKER_SIZES[sizeIdx];
  chain = new CrackerChain(canvas, { width: viewport.width, height: viewport.height }, { count });
  chain.onFirstPop = () => {
    revealGreeting();
    maybeShowBackgroundShout(0.35, ['බුදු අම්මෝ..', 'බුදු අම්මෝ..!'], 1, 2);
  };
  chain.onComplete = () => {
    trackEvent('cracker_chain_complete', { crackerCount: count });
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
      fuseTarget: chain.fuseTip,
      snapRadius: 28,
      onIgnite: () => {
        lightFuse();
        setHint('');
      },
    });
    fireBtn.style.display = 'none';
  }
}

const sizeBtn = document.getElementById('size-btn');
if (sizeBtn) {
  const renderSize = () => {
    sizeBtn.textContent = `Pack: ${CRACKER_SIZES[sizeIdx]}`;
  };
  renderSize();
  sizeBtn.addEventListener('click', () => {
    sizeIdx = (sizeIdx + 1) % CRACKER_SIZES.length;
    renderSize();
    setMode(currentMode);
  });
}

window.addEventListener('resize', () => {
  const prevW = viewport.width;
  const prevH = viewport.height;
  viewport = fitCanvas(canvas, wrapper);
  ctx = viewport.ctx;

  if (Math.abs(viewport.width - prevW) < 2 && Math.abs(viewport.height - prevH) < 2) {
    return;
  }

  sky.resize(viewport.width, viewport.height);
  chain?.setViewport(viewport.width, viewport.height);

  if (!chain?.lighting && !fuse?.active) {
    setMode(currentMode);
  }
});

const loop = createLoop(
  ctx,
  canvas,
  (timestamp, dt, dtScale) => {
    fuse?.update(timestamp);
    dragFlame?.update(timestamp);
    chain?.update(timestamp, dt, dtScale);

    if (!resetting && chain?.finished) {
      resetting = true;
      resetTimer = setTimeout(() => setMode(currentMode), 900);
    }
  },
  (drawCtx, timestamp) => {
    drawCtx.fillStyle = 'rgba(10, 14, 26, 0.24)';
    drawCtx.fillRect(0, 0, viewport.width, viewport.height);
    sky.draw(drawCtx, timestamp);

    if (!chain?.lighting) fuse?.draw(drawCtx);
    dragFlame?.draw(drawCtx);
    chain?.draw(drawCtx);
  }
);

document.getElementById('fire-btn').addEventListener('click', () => {
  if (currentMode === 'click') {
    lightFuse();
  }
});

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;

  if (currentMode === 'click' && fuse && !fuse.active && !fuse.done) {
    const tip = fuse.path[0];
    if (Math.hypot(px - tip.x, py - tip.y) <= 28) {
      lightFuse();
      return;
    }
  }

  if (!dragFlame?.dragging && chain?.hitBundle(px, py)) {
    swiping = true;
    swipePointerId = e.pointerId;
    lastSwipeX = px;
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!swiping || e.pointerId !== swipePointerId || dragFlame?.dragging) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const dx = px - lastSwipeX;
  lastSwipeX = px;
  chain?.nudge(-dx);
});

const endSwipe = (e) => {
  if (e.pointerId === swipePointerId) {
    swiping = false;
    swipePointerId = null;
  }
};
canvas.addEventListener('pointerup', endSwipe);
canvas.addEventListener('pointercancel', endSwipe);

document.getElementById('reset-btn').addEventListener('click', () => setMode(currentMode));

document.querySelectorAll('.mode-tab').forEach((btn) =>
  btn.addEventListener('click', () => setMode(btn.dataset.mode))
);

setMode('click');
loop.start();
