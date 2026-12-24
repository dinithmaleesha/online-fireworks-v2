// engine/fountain.js
// මල් වෙඩි (Flower Pot Fountain):
// Conical ground fountain erupting through multi-stage shimmering spark plumes.

import { ParticlePool } from './particle.js';
import { createFountainAudio, playCrackerPop } from '../audio/sounds.js';
import { vibrate } from '../scripts/ui.js';

const TOTAL_BURN = 8.5; // seconds
const GOLD_SPARKS = ['#ffffff', '#fff3b0', '#FFD700', '#FFA500'];
const STAGE2_SPARKS = ['#ffffff', '#FFD700', '#00F5D4', '#FF4D6D', '#ADFF2F'];
const SILVER_SPARKS = ['#ffffff', '#e0f2fe', '#bae6fd', '#FFD700'];

export class FlowerPot {
  constructor(canvas, viewport) {
    this.canvas = canvas;
    this.viewport = viewport || { width: canvas.width, height: canvas.height };
    this.particles = new ParticlePool(950);
    this.audio = null;
    this.onStart = null;
    this.onComplete = null;
    this.reset();
  }

  setViewport(width, height) {
    this.viewport.width = width;
    this.viewport.height = height;
    this._layout();
  }

  _layout() {
    const w = this.viewport.width;
    const h = this.viewport.height;
    this.groundY = h - 42;
    this.cx = w / 2;
    this.coneW = 46;
    this.coneH = 62;
    this.tipY = this.groundY - this.coneH;

    this.fusePath = [
      { x: this.cx + 28, y: this.tipY + 14 },
      { x: this.cx + 12, y: this.tipY + 4 },
      { x: this.cx, y: this.tipY },
    ];
  }

  get fuseTip() {
    return this.fusePath[0];
  }

  reset() {
    this.destroyAudio();
    this.particles.clear();
    this.erupting = false;
    this.finished = false;
    this.active = false;
    this.elapsed = 0;
    this._sparkCarry = 0;
    this._crackleTimer = 0;
    this._layout();
  }

  start() {
    if (this.erupting || this.finished) return;
    this.erupting = true;
    this.active = true;
    this.elapsed = 0;
    this.audio = createFountainAudio();
    this.audio.start();
    vibrate(30);
    this.onStart?.();
  }

  update(_timestamp, dt = 1 / 60, dtScale = 1) {
    this.particles.update(dtScale);

    if (!this.erupting) {
      if (this.elapsed >= TOTAL_BURN && this.particles.count === 0) {
        this.finished = true;
        this.active = false;
        this.onComplete?.();
      }
      return;
    }

    this.elapsed += dt;
    const t = this.elapsed;

    if (t >= TOTAL_BURN) {
      this.erupting = false;
      this.destroyAudio();
      return;
    }

    // Multi-stage intensity curve
    let intensity = 0.4;
    let palette = GOLD_SPARKS;
    let jetSpeed = 9;
    let spread = 0.24;

    if (t < 1.4) {
      intensity = 0.3 + (t / 1.4) * 0.45;
      palette = GOLD_SPARKS;
      jetSpeed = 7 + (t / 1.4) * 4;
      spread = 0.2;
    } else if (t < 4.6) {
      intensity = 0.85;
      palette = STAGE2_SPARKS;
      jetSpeed = 11.5;
      spread = 0.3;
      this._crackleTimer -= dt;
      if (this._crackleTimer <= 0) {
        playCrackerPop(0.32);
        this._crackleTimer = 0.14 + Math.random() * 0.22;
      }
    } else if (t < 7.2) {
      intensity = 1.0;
      palette = SILVER_SPARKS;
      jetSpeed = 13.5;
      spread = 0.36;
      this._crackleTimer -= dt;
      if (this._crackleTimer <= 0) {
        playCrackerPop(0.4);
        this._crackleTimer = 0.08 + Math.random() * 0.14;
      }
    } else {
      const fade = 1 - (t - 7.2) / (TOTAL_BURN - 7.2);
      intensity = Math.max(0.1, fade * 0.65);
      palette = GOLD_SPARKS;
      jetSpeed = 4 + fade * 6;
      spread = 0.22;
    }

    this.audio?.update(intensity);

    const rate = (5 + intensity * 19) * dtScale;
    this._sparkCarry += rate;
    const count = Math.floor(this._sparkCarry);
    this._sparkCarry -= count;

    const scaleH = Math.min(1.3, Math.max(0.7, this.viewport.height / 640));

    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * spread * 2;
      const spd = jetSpeed * scaleH * (0.55 + Math.random() * 0.65);
      this.particles.spawn({
        x: this.cx + (Math.random() - 0.5) * 4,
        y: this.tipY,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        gravity: 0.17,
        friction: 0.985,
        alpha: 0.98,
        decay: 0.014 + Math.random() * 0.016,
        size: 1.3 + Math.random() * 1.5,
        color: palette[Math.floor(Math.random() * palette.length)],
        bounceY: this.groundY - 1,
        bounceDamp: 0.38,
      });
    }
  }

  draw(ctx) {
    const w = this.viewport.width;

    // Ground line
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, this.groundY);
    ctx.lineTo(w, this.groundY);
    ctx.stroke();

    // Warm plume glow while erupting
    if (this.erupting) {
      const grad = ctx.createRadialGradient(this.cx, this.tipY - 14, 4, this.cx, this.tipY - 14, 95);
      grad.addColorStop(0, 'rgba(255, 240, 180, 0.45)');
      grad.addColorStop(0.5, 'rgba(255, 140, 20, 0.16)');
      grad.addColorStop(1, 'rgba(255, 100, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.cx, this.tipY - 14, 95, 0, Math.PI * 2);
      ctx.fill();
    }

    // Conical Sri Lankan Flower Pot (මල් වෙඩි)
    const halfW = this.coneW / 2;
    ctx.fillStyle = '#c1121f';
    ctx.beginPath();
    ctx.moveTo(this.cx - 4, this.tipY);
    ctx.lineTo(this.cx + 4, this.tipY);
    ctx.lineTo(this.cx + halfW, this.groundY);
    ctx.lineTo(this.cx - halfW, this.groundY);
    ctx.closePath();
    ctx.fill();

    // Gold decorative stripes
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(this.cx - 10, this.tipY + 18);
    ctx.lineTo(this.cx + 10, this.tipY + 18);
    ctx.lineTo(this.cx + 13, this.tipY + 26);
    ctx.lineTo(this.cx - 13, this.tipY + 26);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(this.cx - 17, this.tipY + 40);
    ctx.lineTo(this.cx + 17, this.tipY + 40);
    ctx.lineTo(this.cx + 20, this.tipY + 48);
    ctx.lineTo(this.cx - 20, this.tipY + 48);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    this.particles.draw(ctx);
  }

  destroyAudio() {
    this.audio?.stop();
    this.audio = null;
  }

  destroy() {
    this.destroyAudio();
  }
}
