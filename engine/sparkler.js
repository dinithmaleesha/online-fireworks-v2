// engine/sparkler.js
// නිලා කූරු (Sparkler & Light Painting):
// Drag the sparkler stick through the dark to scatter crackling golden stars
// and optionally leave long-exposure light-painting trails.

import { ParticlePool } from './particle.js';
import { createSparklerAudio } from '../audio/sounds.js';

const SPARK_COLORS = ['#ffffff', '#fff8d6', '#FFE066', '#FFD700', '#FFA500'];
const BURN_DURATION = 22; // seconds before coating burns down

export class Sparkler {
  constructor(canvas, viewport) {
    this.canvas = canvas;
    this.viewport = viewport || { width: canvas.width, height: canvas.height };
    this.particles = new ParticlePool(900);
    this.trailPoints = []; // for light-painting mode
    this.audio = null;
    this.onIgnite = null;
    this.onBurnOut = null;
    this.reset();
  }

  setViewport(width, height) {
    this.viewport.width = width;
    this.viewport.height = height;
    this.x = Math.max(30, Math.min(width - 30, this.x));
    this.y = Math.max(90, Math.min(height - 30, this.y));
  }

  reset() {
    this.destroyAudio();
    this.particles.clear();
    this.trailPoints = [];
    this.x = this.viewport.width / 2;
    this.y = this.viewport.height * 0.62;
    this.lit = false;
    this.burnedOut = false;
    this.burnProgress = 0; // 0 (top tip) -> 1 (base of coating)
    this.paintMode = false;
    this._sparkCarry = 0;
    this._crackleTimer = 0;
  }

  clearPaint() {
    this.trailPoints = [];
  }

  getTipPosition() {
    // Stick base is (this.x, this.y); tip extends 95px upward; burn travels down 65px coating
    const coatingLen = 68;
    const tipY = this.y - 98 + this.burnProgress * coatingLen;
    return { x: this.x, y: tipY };
  }

  ignite() {
    if (this.lit || this.burnedOut) return;
    this.lit = true;
    this.audio = createSparklerAudio();
    this.audio.start();
    this.onIgnite?.();
  }

  moveTo(px, py) {
    const prevTip = this.getTipPosition();
    this.x = px;
    this.y = py;
    if (this.lit && this.paintMode) {
      const nextTip = this.getTipPosition();
      const dist = Math.hypot(nextTip.x - prevTip.x, nextTip.y - prevTip.y);
      if (dist > 1.5 && dist < 140) {
        this.trailPoints.push({
          x1: prevTip.x,
          y1: prevTip.y,
          x2: nextTip.x,
          y2: nextTip.y,
          life: 1,
        });
        if (this.trailPoints.length > 650) {
          this.trailPoints.shift();
        }
      }
    }
  }

  update(_timestamp, dt = 1 / 60, dtScale = 1) {
    this.particles.update(dtScale);

    // Fade light-painting strokes slowly
    for (let i = this.trailPoints.length - 1; i >= 0; i--) {
      this.trailPoints[i].life -= (this.paintMode ? 0.0022 : 0.025) * dtScale;
      if (this.trailPoints[i].life <= 0) {
        this.trailPoints.splice(i, 1);
      }
    }

    if (!this.lit || this.burnedOut) return;

    this.burnProgress += dt / BURN_DURATION;
    if (this.burnProgress >= 1) {
      this.burnProgress = 1;
      this.lit = false;
      this.burnedOut = true;
      this.destroyAudio();
      this.onBurnOut?.();
      return;
    }

    this._crackleTimer -= dt;
    if (this._crackleTimer <= 0) {
      this.audio?.crackle();
      this._crackleTimer = 0.04 + Math.random() * 0.09;
    }

    const tip = this.getTipPosition();
    this._sparkCarry += 14 * dtScale;
    const count = Math.floor(this._sparkCarry);
    this._sparkCarry -= count;

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 6.5;
      this.particles.spawn({
        x: tip.x + (Math.random() - 0.5) * 3,
        y: tip.y + (Math.random() - 0.5) * 3,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 0.12,
        friction: 0.94,
        alpha: 1,
        decay: 0.032 + Math.random() * 0.028,
        size: 1.0 + Math.random() * 1.4,
        color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
      });
    }
  }

  draw(ctx) {
    // Light-painting strokes
    if (this.trailPoints.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.trailPoints.length; i++) {
        const seg = this.trailPoints[i];
        ctx.globalAlpha = Math.max(0, seg.life * 0.9);
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        ctx.globalAlpha = Math.max(0, seg.life);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    const tip = this.getTipPosition();
    const coatingTop = this.y - 98;
    const coatingBottom = this.y - 30;

    ctx.save();
    // Wire handle
    ctx.strokeStyle = '#8d99ae';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x, coatingBottom);
    ctx.stroke();

    // Burned core wire above ember
    if (this.burnProgress > 0) {
      ctx.strokeStyle = '#3c3f47';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(this.x, coatingTop);
      ctx.lineTo(this.x, tip.y);
      ctx.stroke();
    }

    // Unburned sparkler coating
    if (this.burnProgress < 1) {
      ctx.strokeStyle = '#9b8f7e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(this.x, tip.y);
      ctx.lineTo(this.x, coatingBottom);
      ctx.stroke();
    }

    // Glowing ember tip when lit (or subtle prompt ring when unlit)
    if (this.lit) {
      const grad = ctx.createRadialGradient(tip.x, tip.y, 1, tip.x, tip.y, 26);
      grad.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
      grad.addColorStop(0.35, 'rgba(255, 210, 80, 0.55)');
      grad.addColorStop(1, 'rgba(255, 120, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 26, 0, Math.PI * 2);
      ctx.fill();
    } else if (!this.burnedOut) {
      ctx.fillStyle = 'rgba(255, 215, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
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
