// scripts/rocket-page.js

import { NightSky } from '../engine/sky.js';
import { createRocketPage } from './rocket-controller.js';
import { initAnalytics, initShareButton, initSoundToggle } from './ui.js';

initAnalytics();
initShareButton();
initSoundToggle();

const canvas = document.getElementById('main-canvas');
const wrapper = document.getElementById('canvas-wrapper');
const sky = new NightSky(wrapper.clientWidth, wrapper.clientHeight);

createRocketPage({
  canvas,
  wrapper,
  fireworkType: 'rocket',
  onResize: (vp) => sky.resize(vp.width, vp.height),
  onDraw: (ctx, timestamp, vp) => {
    ctx.fillStyle = 'rgba(10, 14, 26, 0.22)';
    ctx.fillRect(0, 0, vp.width, vp.height);
    sky.draw(ctx, timestamp);
  },
});
