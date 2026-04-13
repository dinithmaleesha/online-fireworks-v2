// scripts/rocket-page.js

// Only load analytics in production
const isDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
if (!isDev) {
  import('@vercel/analytics').then(({ inject }) => inject());
}

import { createLoop }   from '../engine/loop.js';
import { Rocket }       from '../engine/rocket.js';
import { FuseBurn }     from '../interactions/fuse.js';
import { DragFlame }    from '../interactions/dragflame.js';
import { HoldRocket }   from '../interactions/holdrocket.js';

const canvas  = document.getElementById('main-canvas');
const wrapper = document.getElementById('canvas-wrapper');
const ctx     = canvas.getContext('2d');

canvas.width  = wrapper.clientWidth;
canvas.height = wrapper.clientHeight;

window.addEventListener('resize', () => {
  canvas.width  = wrapper.clientWidth;
  canvas.height = wrapper.clientHeight;
  setMode(currentMode);
});

// ── State ──
let currentMode = null;
let rocket      = null;
let fuse        = null;
let dragFlame   = null;
let holdRocket  = null;
let resetting   = false;

// Rocket center Y is canvas.height - 60; exhaust is 12px below that = canvas.height - 48
function rocketCX() { return canvas.width  / 2; }
function exhaustY() { return canvas.height - 48; }

function buildRocket(startX, startY) {
  rocket = new Rocket(canvas, ctx);
  rocket.reset(startX, startY);
}

function buildFuse() {
  const bx = rocketCX();
  const ey = exhaustY();
  fuse = new FuseBurn({
    path: [
      { x: bx + 32, y: canvas.height - 18 }, // fuse tip (dangling, easy to tap)
      { x: bx + 18, y: ey + 16 },
      { x: bx + 6,  y: ey },                 // rocket exhaust
    ],
    duration: 1200,
    onComplete: () => { rocket.launch(); setHint(''); },
  });
}

function buildDragFlame() {
  const bx = rocketCX();
  dragFlame = new DragFlame(canvas, {
    torchX:     80,
    torchY:     canvas.height - 80,
    fuseTarget: { x: bx + 32, y: canvas.height - 18 },
    snapRadius: 28,
    onIgnite: () => {
      buildFuse();
      fuse.light();
      setHint('');
    },
  });
}

function buildHoldRocket() {
  // Rocket starts top-right area so user clearly needs to drag it to the torch
  const startX = canvas.width  * 0.68;
  const startY = canvas.height * 0.40;
  buildRocket(startX, startY);
  rocket.padVisible = false;

  holdRocket = new HoldRocket(canvas, rocket);
}

function clearInteractions() {
  fuse?.destroy?.();
  dragFlame?.destroy();
  holdRocket?.destroy();
  fuse       = null;
  dragFlame  = null;
  holdRocket = null;
}

function setHint(text) {
  document.getElementById('mode-hint').textContent = text;
}

const HINTS = {
  click: 'Click "Light Fuse" or tap the fuse tip',
  torch: 'Drag the torch to the fuse tip on the rocket',
  hold:  'Grab the rocket and bring its exhaust to the flame',
};

function setMode(mode) {
  currentMode = mode;
  clearInteractions();
  resetting = false;

  document.querySelectorAll('.mode-tab').forEach(btn =>
    btn.classList.toggle('active', btn.dataset.mode === mode)
  );

  const fireBtn = document.getElementById('fire-btn');
  setHint(HINTS[mode] ?? '');

  if (mode === 'click') {
    buildRocket();
    buildFuse();
    fireBtn.textContent = 'Light Fuse';
    fireBtn.style.display = '';

  } else if (mode === 'torch') {
    buildRocket();
    buildDragFlame();
    fireBtn.style.display = 'none';

  } else if (mode === 'hold') {
    buildHoldRocket();
    fireBtn.style.display = 'none';
  }
}

// ── Game loop ──
const loop = createLoop(ctx, canvas,
  (timestamp) => {
    fuse?.update(timestamp);
    dragFlame?.update(timestamp);
    holdRocket?.update(timestamp);
    rocket?.update();

    // Auto-reset after explosion finishes
    if (!resetting && rocket?.exploded && !rocket.active) {
      resetting = true;
      setTimeout(() => { setMode(currentMode); }, 800);
    }

    // Auto-reset if rocket was dropped before fuse and fell off screen
    if (!resetting && rocket?.droppedDone) {
      resetting = true;
      setTimeout(() => { setMode(currentMode); }, 400);
    }
  },
  (ctx) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!rocket?.launched) fuse?.draw(ctx);
    dragFlame?.draw(ctx);
    holdRocket?.draw(ctx);
    rocket?.draw(ctx);
  }
);

// ── UI events ──
document.getElementById('fire-btn').addEventListener('click', () => {
  if (currentMode === 'click' && fuse && !fuse.active && !fuse.done) {
    fuse.light();
  }
});

canvas.addEventListener('click', (e) => {
  if (currentMode !== 'click' || !fuse || fuse.active || fuse.done) return;
  const rect = canvas.getBoundingClientRect();
  const tip  = fuse.path[0];
  if (Math.hypot(e.clientX - rect.left - tip.x, e.clientY - rect.top - tip.y) <= 24) {
    fuse.light();
  }
});

document.getElementById('reset-btn').addEventListener('click', () => setMode(currentMode));

document.querySelectorAll('.mode-tab').forEach(btn =>
  btn.addEventListener('click', () => setMode(btn.dataset.mode))
);

document.getElementById('share-btn').addEventListener('click', async () => {
  const confirm = document.getElementById('share-confirm');
  const shareData = {
    title: 'ඔන්ලයින් අහස්කූරු',
    text: 'පොඩි කාලේ අහස්කූරු පත්තු කළා මතකද? 🎇\n\nඒ සතුටම දැන් ඩිජිටල් විදිහට! අහස්කූරක් පත්තු කරලා යාළුවන්ටත් යවන්න ❤️👇',
    url: location.origin + '/index.html',
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
      confirm.textContent = 'Shared! You are a hero.';
    } else {
      await navigator.clipboard.writeText(shareData.url);
      confirm.textContent = 'Link copied. Now paste it everywhere.';
    }
  } catch {
    confirm.textContent = 'Cancelled. We are disappointed but we understand.';
  }

  setTimeout(() => { confirm.textContent = ''; }, 4000);
});

// Init
setMode('click');
loop.start();
