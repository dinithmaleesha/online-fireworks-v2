// scripts/chakra-page.js

import { createLoop, fitCanvas } from '../engine/loop.js';
import { ChakraWheel, CHAKRA_COLORS, resolveChakraCollisions } from '../engine/chakra.js';
import { FuseBurn } from '../interactions/fuse.js';
import { DragFlame } from '../interactions/dragflame.js';
import { createChakraAudio } from '../audio/sounds.js';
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

const MAX_CHAKRAS = 5;
const COLOR_LABELS = {
  gold: 'Gold',
  emerald: 'Emerald',
  crimson: 'Crimson',
  rainbow: 'Rainbow',
};

const canvas = document.getElementById('main-canvas');
const wrapper = document.getElementById('canvas-wrapper');
let viewport = fitCanvas(canvas, wrapper);
let ctx = viewport.ctx;

let currentMode = 'click';
let colorIdx = 0;
let items = []; // [{ chakra, fuse }]
let dragFlame = null;
let masterAudio = null;
let resetting = false;
let resetTimer = null;

initSoundToggle('sound-btn', (muted) => {
  if (muted) stopMasterAudio();
});

const HINTS = {
  click: 'Click "Light Fuse" or tap any fuse tip • Tap spinning chakras to flick them',
  torch: 'Drag the torch to any fuse tip on the ground',
};

function setHint(text) {
  document.getElementById('mode-hint').textContent = text;
}

function stopMasterAudio() {
  masterAudio?.stop();
  masterAudio = null;
}

function syncMasterAudio() {
  const anySpinning = items.some((it) => it.chakra.spinning);
  if (anySpinning) {
    if (!masterAudio) {
      masterAudio = createChakraAudio();
      masterAudio.start();
    }
    let maxRatio = 0;
    for (let i = 0; i < items.length; i++) {
      const r = items[i].chakra.speedRatio;
      if (r > maxRatio) maxRatio = r;
    }
    masterAudio.update(maxRatio);
  } else if (masterAudio) {
    stopMasterAudio();
  }
}

function updateControlsUI() {
  const fireBtn = document.getElementById('fire-btn');
  const addBtn = document.getElementById('add-chakra-btn');

  const hasUnlit = items.some(
    (it) => !it.fuse.active && !it.fuse.done && !it.chakra.spinning && !it.chakra.finished
  );
  const hasSpinning = items.some((it) => it.chakra.spinning && !it.chakra.decelerating);

  if (currentMode === 'click' && hasUnlit) {
    fireBtn.textContent = items.length > 1 ? 'Light All' : 'Light Fuse';
    fireBtn.style.display = '';
  } else if (hasSpinning) {
    fireBtn.textContent = 'Stop';
    fireBtn.style.display = '';
  } else {
    fireBtn.style.display = 'none';
  }

  addBtn.disabled = items.length >= MAX_CHAKRAS;
  addBtn.textContent =
    items.length >= MAX_CHAKRAS ? `Max (${MAX_CHAKRAS})` : `+ Add Chakra (${items.length}/${MAX_CHAKRAS})`;
}

function findSpawnPoint() {
  const w = viewport.width;
  const h = viewport.height;
  if (items.length === 0) {
    return { x: w / 2, y: h / 2 };
  }

  const padX = Math.min(90, w * 0.22);
  const padY = Math.min(90, h * 0.22);
  let best = { x: w / 2, y: h / 2 };
  let bestMinDist = -1;

  for (let attempt = 0; attempt < 24; attempt++) {
    const cx = padX + Math.random() * Math.max(40, w - padX * 2);
    const cy = padY + Math.random() * Math.max(40, h - padY * 2);
    let minDist = Infinity;
    for (let i = 0; i < items.length; i++) {
      const d = Math.hypot(cx - items[i].chakra.cx, cy - items[i].chakra.cy);
      if (d < minDist) minDist = d;
    }
    if (minDist >= 72) return { x: cx, y: cy };
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      best = { x: cx, y: cy };
    }
  }
  return best;
}

function addChakra(centered = false) {
  if (items.length >= MAX_CHAKRAS) return;

  const pos = centered ? { x: viewport.width / 2, y: viewport.height / 2 } : findSpawnPoint();
  const spinDir = items.length % 2 === 0 ? 1 : -1;
  const colorTheme = CHAKRA_COLORS[colorIdx];

  const chakra = new ChakraWheel(
    canvas,
    { width: viewport.width, height: viewport.height },
    { startX: pos.x, startY: pos.y, spinDir, manageAudio: false, colorTheme }
  );

  const fuse = new FuseBurn({
    path: chakra.fusePath,
    duration: 950,
    onComplete: () => {
      chakra.startSpin();
      revealGreeting();
      if (items.every((it) => it.fuse.done || it.chakra.spinning)) {
        setHint('');
      }
      updateControlsUI();
      trackEvent('firework_launched', {
        type: 'chakra',
        interactionMode: currentMode,
        count: items.length,
        colorTheme,
      });
    },
  });

  chakra.onStateChange = () => updateControlsUI();
  items.push({ chakra, fuse });
  resetting = false;
  clearTimeout(resetTimer);
  updateControlsUI();
}

function clearAll() {
  clearTimeout(resetTimer);
  stopMasterAudio();
  for (let i = 0; i < items.length; i++) {
    items[i].fuse.destroy();
    items[i].chakra.destroy();
  }
  items = [];
  dragFlame?.destroy();
  dragFlame = null;
}

function setMode(mode) {
  currentMode = mode;
  clearAll();
  resetting = false;
  resetGreetingState();

  document.querySelectorAll('.mode-tab').forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.mode === mode)
  );

  addChakra(true);
  setHint(HINTS[mode] ?? '');

  if (mode === 'torch') {
    dragFlame = new DragFlame(canvas, {
      torchX: Math.min(84, viewport.width * 0.22),
      torchY: viewport.height - 84,
      getTargets: () =>
        items
          .filter((it) => !it.fuse.active && !it.fuse.done && !it.chakra.spinning)
          .map((it) => ({ x: it.chakra.fuseTip.x, y: it.chakra.fuseTip.y, item: it })),
      snapRadius: 28,
      onIgnite: (target) => {
        target.item.fuse.light();
        updateControlsUI();
        if (items.every((it) => it.fuse.active || it.fuse.done)) {
          setHint('');
        }
      },
    });
  }

  updateControlsUI();
}

const colorBtn = document.getElementById('color-btn');
if (colorBtn) {
  const renderColor = () => {
    const theme = CHAKRA_COLORS[colorIdx];
    colorBtn.textContent = `Color: ${COLOR_LABELS[theme]}`;
    // Update unlit chakras to preview the chosen color
    for (let i = 0; i < items.length; i++) {
      if (!items[i].chakra.spinning && !items[i].fuse.active) {
        items[i].chakra.colorTheme = theme;
      }
    }
  };
  renderColor();
  colorBtn.addEventListener('click', () => {
    colorIdx = (colorIdx + 1) % CHAKRA_COLORS.length;
    renderColor();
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

  const anyActive = items.some((it) => it.chakra.spinning || it.fuse.active);
  if (!anyActive && items.length === 1) {
    setMode(currentMode);
  } else {
    for (let i = 0; i < items.length; i++) {
      items[i].chakra.setViewport(viewport.width, viewport.height);
    }
  }
});

const loop = createLoop(
  ctx,
  canvas,
  (timestamp, dt, dtScale) => {
    dragFlame?.update(timestamp);

    const chakras = [];
    for (let i = 0; i < items.length; i++) {
      items[i].fuse.update(timestamp);
      items[i].chakra.update(timestamp, dt, dtScale);
      chakras.push(items[i].chakra);
    }

    if (chakras.length > 1) {
      resolveChakraCollisions(chakras);
    }

    syncMasterAudio();

    if (!resetting && items.length > 0 && items.every((it) => it.chakra.finished)) {
      resetting = true;
      resetTimer = setTimeout(() => setMode(currentMode), 1100);
    }
  },
  (drawCtx) => {
    drawCtx.fillStyle = 'rgba(8, 10, 18, 0.18)';
    drawCtx.fillRect(0, 0, viewport.width, viewport.height);

    for (let i = 0; i < items.length; i++) {
      const { chakra, fuse } = items[i];
      if (!chakra.spinning && !chakra.decelerating && !chakra.finished) {
        fuse.draw(drawCtx);
      }
      chakra.draw(drawCtx);
    }

    dragFlame?.draw(drawCtx);
  }
);

document.getElementById('fire-btn').addEventListener('click', () => {
  const unlit = items.filter(
    (it) => !it.fuse.active && !it.fuse.done && !it.chakra.spinning && !it.chakra.finished
  );
  if (currentMode === 'click' && unlit.length > 0) {
    unlit.forEach((it) => it.fuse.light());
    updateControlsUI();
    return;
  }

  for (let i = 0; i < items.length; i++) {
    if (items[i].chakra.spinning && !items[i].chakra.decelerating) {
      items[i].chakra.stopSpin();
    }
  }
  updateControlsUI();
});

document.getElementById('add-chakra-btn').addEventListener('click', () => {
  addChakra(false);
});

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;

  if (currentMode === 'click') {
    for (let i = 0; i < items.length; i++) {
      const { fuse, chakra } = items[i];
      if (fuse.active || fuse.done || chakra.spinning) continue;
      const tip = fuse.path[0];
      if (Math.hypot(px - tip.x, py - tip.y) <= 28) {
        fuse.light();
        updateControlsUI();
        return;
      }
    }
  }

  // Flick / nudge nearby spinning chakra
  if (!dragFlame?.dragging) {
    for (let i = 0; i < items.length; i++) {
      const c = items[i].chakra;
      if (!c.spinning) continue;
      const dx = c.cx - px;
      const dy = c.cy - py;
      const d = Math.hypot(dx, dy);
      if (d < 70) {
        const nx = d > 1 ? dx / d : Math.cos(Math.random() * Math.PI * 2);
        const ny = d > 1 ? dy / d : Math.sin(Math.random() * Math.PI * 2);
        c.kick(nx * 280, ny * 280);
        c.emitSparksBurst(c.cx, c.cy, nx, ny, 8);
      }
    }
  }
});

document.getElementById('reset-btn').addEventListener('click', () => setMode(currentMode));

document.querySelectorAll('.mode-tab').forEach((btn) =>
  btn.addEventListener('click', () => setMode(btn.dataset.mode))
);

setMode('click');
loop.start();
