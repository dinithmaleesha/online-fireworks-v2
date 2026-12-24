// scripts/show-page.js

import { createLoop, fitCanvas } from '../engine/loop.js';
import { NightSky } from '../engine/sky.js';
import { FireworksShow } from '../engine/show.js';
import { BURST_STYLES } from '../engine/rocket.js';
import {
  initAnalytics,
  initShareButton,
  initSoundToggle,
  trackEvent,
  recordLocalStat,
  revealGreeting,
  resetGreetingState,
} from './ui.js';

initAnalytics();
initShareButton();
initSoundToggle();

const canvas = document.getElementById('main-canvas');
const wrapper = document.getElementById('canvas-wrapper');
let viewport = fitCanvas(canvas, wrapper);
let ctx = viewport.ctx;
const sky = new NightSky(viewport.width, viewport.height);

const show = new FireworksShow(canvas, ctx, { width: viewport.width, height: viewport.height });
show.onBurst = () => {
  revealGreeting();
  recordLocalStat('firework_launched', { type: 'show' });
};

const autoBtn = document.getElementById('auto-btn');

window.addEventListener('resize', () => {
  const prevW = viewport.width;
  const prevH = viewport.height;
  viewport = fitCanvas(canvas, wrapper);
  ctx = viewport.ctx;
  if (Math.abs(viewport.width - prevW) < 2 && Math.abs(viewport.height - prevH) < 2) return;
  sky.resize(viewport.width, viewport.height);
  show.setViewport(viewport.width, viewport.height);
});

const loop = createLoop(
  ctx,
  canvas,
  (timestamp, dt, dtScale) => {
    show.update(timestamp, dt, dtScale);
  },
  (drawCtx, timestamp) => {
    drawCtx.fillStyle = 'rgba(10, 14, 26, 0.2)';
    drawCtx.fillRect(0, 0, viewport.width, viewport.height);
    sky.draw(drawCtx, timestamp);
    show.draw(drawCtx);
  }
);

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const tx = e.clientX - rect.left;
  const ty = e.clientY - rect.top;
  show.launchTo(tx, ty, 'random');
  trackEvent('show_interaction', { mode: 'tap' });
});

autoBtn.addEventListener('click', () => {
  const running = show.toggleAuto();
  autoBtn.textContent = running ? 'Stop Show' : 'Auto Show';
  if (running) {
    trackEvent('show_interaction', { mode: 'auto' });
  }
});

document.getElementById('salvo-btn').addEventListener('click', () => {
  const w = viewport.width;
  const h = viewport.height;
  const pts = [0.2, 0.38, 0.5, 0.62, 0.8];
  pts.forEach((px, i) => {
    const style = BURST_STYLES[1 + (i % (BURST_STYLES.length - 1))];
    show.launchTo(w * px, h * (0.18 + (i % 2) * 0.1), style);
  });
  trackEvent('show_interaction', { mode: 'salvo' });
});

document.getElementById('reset-btn').addEventListener('click', () => {
  show.clear();
  autoBtn.textContent = 'Auto Show';
  resetGreetingState();
});

loop.start();
