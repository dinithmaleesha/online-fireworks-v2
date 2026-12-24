// scripts/rocket-controller.js
// Shared Rocket interaction controller with burst styles & multi-launch support.

import { createLoop, fitCanvas } from '../engine/loop.js';
import { Rocket, BURST_STYLES } from '../engine/rocket.js';
import { FuseBurn } from '../interactions/fuse.js';
import { DragFlame } from '../interactions/dragflame.js';
import { HoldRocket } from '../interactions/holdrocket.js';
import { trackEvent, revealGreeting, resetGreetingState } from './ui.js';

const HINTS = {
  click: 'Click "Light Fuse" or tap the fuse tip (multi-launch ready!)',
  torch: 'Drag the torch to the fuse tip on the rocket',
  hold: 'Grab the rocket and bring its exhaust to the flame',
};

const STYLE_LABELS = {
  random: 'Random',
  chrysanthemum: 'Chrysanthemum',
  willow: 'Willow',
  ring: 'Ring',
  double: 'Double',
};

export function createRocketPage({
  canvas,
  wrapper,
  fireworkType = 'rocket',
  onResize = null,
  onUpdate = null,
  onDraw = null,
}) {
  let viewport = fitCanvas(canvas, wrapper);
  let ctx = viewport.ctx;

  let currentMode = null;
  let styleIdx = 0;
  let rocket = null;
  let flyingRockets = [];
  let fuse = null;
  let dragFlame = null;
  let holdRocket = null;
  let reloadTimer = null;

  const rocketCX = () => viewport.width / 2;
  const exhaustY = () => viewport.height - 48;

  function activeStyle() {
    return BURST_STYLES[styleIdx];
  }

  function createReadyRocket(startX, startY) {
    const r = new Rocket(canvas, ctx, { width: viewport.width, height: viewport.height });
    r.burstStyle = activeStyle();
    r.onExplode = () => revealGreeting();
    r.reset(startX, startY);
    return r;
  }

  function spawnNextReady(delayMs = 450) {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      if (!currentMode) return;
      setupReadyInstance(currentMode);
    }, delayMs);
  }

  function launchReadyRocket(modeLabel) {
    if (!rocket || rocket.launched) return;
    rocket.burstStyle = activeStyle();
    rocket.launch();
    flyingRockets.push(rocket);
    rocket = null;
    clearInteractions();
    setHint('');
    trackEvent('firework_launched', {
      type: fireworkType,
      interactionMode: modeLabel,
      burstStyle: activeStyle(),
    });
    spawnNextReady(450);
  }

  function buildFuse(modeLabel) {
    const bx = rocketCX();
    const ey = exhaustY();
    fuse = new FuseBurn({
      path: [
        { x: bx + 32, y: viewport.height - 18 },
        { x: bx + 18, y: ey + 16 },
        { x: bx + 6, y: ey },
      ],
      duration: 1100,
      onComplete: () => launchReadyRocket(modeLabel),
    });
  }

  function buildDragFlame() {
    const bx = rocketCX();
    buildFuse('torch');
    dragFlame = new DragFlame(canvas, {
      torchX: Math.min(80, viewport.width * 0.2),
      torchY: viewport.height - 80,
      fuseTarget: { x: bx + 32, y: viewport.height - 18 },
      snapRadius: 28,
      onIgnite: () => {
        fuse.light();
        setHint('');
      },
    });
  }

  function buildHoldRocket() {
    const startX = viewport.width * 0.68;
    const startY = viewport.height * 0.4;
    rocket = createReadyRocket(startX, startY);
    rocket.padVisible = false;

    const origLaunch = rocket.launch.bind(rocket);
    rocket.launch = (opts) => {
      origLaunch(opts);
      if (rocket) {
        flyingRockets.push(rocket);
        rocket = null;
        clearInteractions();
        setHint('');
        trackEvent('firework_launched', {
          type: fireworkType,
          interactionMode: 'hold',
          burstStyle: activeStyle(),
        });
        spawnNextReady(600);
      }
    };

    holdRocket = new HoldRocket(canvas, rocket, { width: viewport.width, height: viewport.height });
  }

  function clearInteractions() {
    clearTimeout(reloadTimer);
    fuse?.destroy();
    dragFlame?.destroy();
    holdRocket?.destroy();
    fuse = null;
    dragFlame = null;
    holdRocket = null;
  }

  function setHint(text) {
    document.getElementById('mode-hint').textContent = text;
  }

  function setupReadyInstance(mode) {
    clearInteractions();
    const fireBtn = document.getElementById('fire-btn');

    if (mode === 'click') {
      rocket = createReadyRocket();
      buildFuse('click');
      fireBtn.textContent = 'Light Fuse';
      fireBtn.style.display = '';
    } else if (mode === 'torch') {
      rocket = createReadyRocket();
      buildDragFlame();
      fireBtn.style.display = 'none';
    } else if (mode === 'hold') {
      buildHoldRocket();
      fireBtn.style.display = 'none';
    }
  }

  function setMode(mode, clearSky = false) {
    currentMode = mode;
    if (clearSky) {
      flyingRockets = [];
      resetGreetingState();
    }
    document.querySelectorAll('.mode-tab').forEach((btn) =>
      btn.classList.toggle('active', btn.dataset.mode === mode)
    );
    setHint(HINTS[mode] ?? '');
    setupReadyInstance(mode);
  }

  const styleBtn = document.getElementById('style-btn');
  if (styleBtn) {
    const renderStyle = () => {
      styleBtn.textContent = `Style: ${STYLE_LABELS[activeStyle()]}`;
      if (rocket) rocket.burstStyle = activeStyle();
    };
    renderStyle();
    styleBtn.addEventListener('click', () => {
      styleIdx = (styleIdx + 1) % BURST_STYLES.length;
      renderStyle();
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

    onResize?.(viewport);
    rocket?.setViewport(viewport.width, viewport.height);
    holdRocket?.setViewport(viewport.width, viewport.height);
    for (let i = 0; i < flyingRockets.length; i++) {
      flyingRockets[i].setViewport(viewport.width, viewport.height);
    }

    if (rocket && !rocket.launched && !fuse?.active) {
      setupReadyInstance(currentMode);
    }
  });

  const loop = createLoop(
    ctx,
    canvas,
    (timestamp, dt, dtScale) => {
      onUpdate?.(timestamp, dt, dtScale);
      fuse?.update(timestamp);
      dragFlame?.update(timestamp);
      holdRocket?.update(timestamp, dt, dtScale);
      rocket?.update(dt, dtScale);

      for (let i = flyingRockets.length - 1; i >= 0; i--) {
        const fr = flyingRockets[i];
        fr.update(dt, dtScale);
        if (fr.exploded && !fr.active) {
          flyingRockets.splice(i, 1);
        }
      }

      if (rocket?.droppedDone) {
        rocket = null;
        spawnNextReady(250);
      }
    },
    (drawCtx, timestamp) => {
      onDraw?.(drawCtx, timestamp, viewport);

      for (let i = 0; i < flyingRockets.length; i++) {
        flyingRockets[i].draw(drawCtx);
      }

      if (rocket && !rocket.launched) fuse?.draw(drawCtx);
      dragFlame?.draw(drawCtx);
      holdRocket?.draw(drawCtx);
      rocket?.draw(drawCtx);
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

  document.getElementById('reset-btn').addEventListener('click', () => setMode(currentMode, true));

  document.querySelectorAll('.mode-tab').forEach((btn) =>
    btn.addEventListener('click', () => setMode(btn.dataset.mode, false))
  );

  setMode('click', false);
  loop.start();

  return { getViewport: () => viewport };
}
