// scripts/rocket-v2-page.js
// Rocket v2: 3-canvas layered cloud depth (far clouds -> rocket -> near clouds).

import { fitCanvas } from '../engine/loop.js';
import { NightSky } from '../engine/sky.js';
import { CloudLayer, drawMoon } from '../engine/clouds.js';
import { createRocketPage } from './rocket-controller.js';
import { initAnalytics, initShareButton, initSoundToggle } from './ui.js';

initAnalytics();
initShareButton();
initSoundToggle();

const wrapper = document.getElementById('canvas-wrapper');
const bgCanvas = document.getElementById('bg-clouds');
const mainCanvas = document.getElementById('main-canvas');
const fgCanvas = document.getElementById('fg-clouds');

let bgVp = fitCanvas(bgCanvas, wrapper);
let fgVp = fitCanvas(fgCanvas, wrapper);

const sky = new NightSky(bgVp.width, bgVp.height);
const bgClouds = new CloudLayer({ depth: 'far', width: bgVp.width, height: bgVp.height });
const fgClouds = new CloudLayer({ depth: 'near', width: fgVp.width, height: fgVp.height });

createRocketPage({
  canvas: mainCanvas,
  wrapper,
  fireworkType: 'rocket-v2',
  onResize: (vp) => {
    bgVp = fitCanvas(bgCanvas, wrapper);
    fgVp = fitCanvas(fgCanvas, wrapper);
    sky.resize(vp.width, vp.height);
    bgClouds.resize(vp.width, vp.height);
    fgClouds.resize(vp.width, vp.height);
  },
  onUpdate: (_timestamp, dt) => {
    bgClouds.update(dt);
    fgClouds.update(dt);
  },
  onDraw: (ctx, timestamp, vp) => {
    // 1. Background layer: night sky, moon, far clouds
    const bgCtx = bgVp.ctx;
    bgCtx.fillStyle = '#0a0e1a';
    bgCtx.fillRect(0, 0, vp.width, vp.height);
    sky.draw(bgCtx, timestamp);
    drawMoon(bgCtx, vp.width, vp.height);
    bgClouds.draw(bgCtx);

    // 2. Middle layer (rocket): fade trails while keeping background transparent
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(0, 0, vp.width, vp.height);
    ctx.restore();

    // 3. Foreground layer: near clouds that rocket passes behind
    const fgCtx = fgVp.ctx;
    fgCtx.clearRect(0, 0, vp.width, vp.height);
    fgClouds.draw(fgCtx);
  },
});
