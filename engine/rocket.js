// engine/rocket.js

import { triggerShake } from './loop.js';
import { ParticlePool } from './particle.js';
import { playWhoosh, playShowLaunch, playShowBoom } from '../audio/sounds.js';
import { vibrate } from '../scripts/ui.js';

const TRAIL_LEN = 12;
const FLIGHT_TIME = 2.8; // seconds — matches MP3 boom timing
const BURST_COLORS = [
  '#fff7e6', '#fff0b3', '#FFD700', '#FFA500',
  '#FF6B00', '#FF3D00', '#FF1A00', '#ff9933',
  '#ffcc44', '#FF69B4', '#00CED1',
];
const WILLOW_COLORS = ['#fff4c4', '#FFD700', '#FFB703', '#f4a261'];
const TRAIL_SPARK_COLORS = ['#FFD700', '#FFA500', '#FF6600', '#ffffff'];

export const BURST_STYLES = ['random', 'chrysanthemum', 'willow', 'ring', 'double'];

export class Rocket {
  constructor(canvas, ctx, viewport) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.viewport = viewport || { width: canvas.width, height: canvas.height };
    this.particles = new ParticlePool(520);
    this.flashAlpha = 0;
    this.burstStyle = 'random';
    this.useSynthAudio = false;
    this.onExplode = null;
    this.reset();
  }

  setViewport(width, height) {
    this.viewport.width = width;
    this.viewport.height = height;
  }

  reset(startX, startY) {
    this.x = startX ?? this.viewport.width / 2;
    this.y = startY ?? this.viewport.height - 60;
    this.tx = 0;
    this.ty = 0;
    this.speed = 0;
    this.angle = 0;
    this.currentAngle = -Math.PI / 2;
    this.elapsed = 0;
    this.flightTime = FLIGHT_TIME;
    this.motionType = 0;
    this.trail = [];
    this.particles.clear();
    this.flashAlpha = 0;
    this.launched = false;
    this.exploded = false;
    this.active = false;
    this.dropping = false;
    this.dropVy = 0;
    this.droppedDone = false;
    this.fused = false;
    this.padVisible = true;
    this._sparkCarry = 0;
  }

  dropFall() {
    this.dropping = true;
    this.active = true;
    this.dropVy = 1;
  }

  launch({ tx = null, ty = null, flightTime = FLIGHT_TIME, burstStyle = null, useSynthAudio = null } = {}) {
    if (this.launched) return;
    this.launched = true;
    this.active = true;
    this.dropping = false;
    this.fused = false;
    this.flightTime = flightTime;
    if (burstStyle) this.burstStyle = burstStyle;
    if (useSynthAudio !== null) this.useSynthAudio = useSynthAudio;

    const w = this.viewport.width;
    const h = this.viewport.height;

    this.tx = tx ?? w * (0.1 + Math.random() * 0.8);
    this.ty = ty ?? Math.max(40, this.y - h * (0.55 + Math.random() * 0.25));

    const dist = Math.hypot(this.tx - this.x, this.ty - this.y);
    this.totalDist = dist;
    this.speed = dist / this.flightTime;
    this.angle = Math.atan2(this.ty - this.y, this.tx - this.x);
    this.currentAngle = this.angle;
    this.elapsed = 0;
    this.motionType = tx !== null ? Math.floor(Math.random() * 2) : Math.floor(Math.random() * 6);
    this._loopAngle = this.angle;
    this._weirdVx = 0;
    this._weirdVy = 0;
    this._orbitR = 0;

    if (this.useSynthAudio) {
      playShowLaunch();
    } else {
      playWhoosh();
    }
  }

  update(dt = 1 / 60, dtScale = 1) {
    if (!this.active) return;

    const w = this.viewport.width;
    const h = this.viewport.height;

    if (this.dropping) {
      this.dropVy += 0.35 * dtScale;
      this.y += this.dropVy * dtScale;
      if (this.y > h + 80) {
        this.active = false;
        this.dropping = false;
        this.droppedDone = true;
      }
      return;
    }

    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - 0.08 * dtScale);
    }

    if (!this.exploded) {
      this.trail.push([this.x, this.y]);
      if (this.trail.length > TRAIL_LEN) this.trail.shift();

      this.elapsed += dt;
      const progress = Math.min(this.elapsed / this.flightTime, 1);

      let vx = 0;
      let vy = 0;
      switch (this.motionType) {
        case 0:
          vx = Math.cos(this.angle) * this.speed * dt;
          vy = Math.sin(this.angle) * this.speed * dt;
          break;
        case 1:
          vx = Math.cos(this.angle + Math.sin(this.elapsed * 2) * 0.3) * this.speed * dt;
          vy = Math.sin(this.angle + Math.sin(this.elapsed * 2) * 0.3) * this.speed * dt;
          break;
        case 2:
          vx = Math.cos(this.angle) * this.speed * dt + Math.sin(this.elapsed * 10) * 0.5 * dtScale;
          vy = Math.sin(this.angle) * this.speed * dt + Math.cos(this.elapsed * 10) * 0.5 * dtScale;
          break;
        case 3: {
          this._loopAngle += 2.2 * dt;
          const targetR = 80;
          if (this._orbitR < targetR) this._orbitR += 120 * dt;
          const orbitX = this.tx + Math.cos(this._loopAngle) * this._orbitR;
          const orbitY = this.ty + Math.sin(this._loopAngle) * this._orbitR * 0.45;
          vx = (orbitX - this.x) * 4.5 * dt;
          vy = (orbitY - this.y) * 4.5 * dt;
          break;
        }
        case 4: {
          this._weirdVx += (Math.random() - 0.5) * 4 * dtScale;
          this._weirdVy += (Math.random() - 0.5) * 4 * dtScale;
          this._weirdVx = Math.max(-5, Math.min(5, this._weirdVx));
          this._weirdVy = Math.max(-5, Math.min(5, this._weirdVy));
          if (this.y > h * 0.42) this._weirdVy -= 3 * dtScale;
          vx = Math.cos(this.angle) * this.speed * dt + this._weirdVx * dt;
          vy = Math.sin(this.angle) * this.speed * dt + this._weirdVy * dt;
          break;
        }
        case 5: {
          const dir = Math.cos(progress * Math.PI);
          vx = Math.cos(this.angle) * this.speed * dt * dir;
          vy = Math.sin(this.angle) * this.speed * dt * dir;
          break;
        }
      }

      this.x = Math.max(10, Math.min(w - 10, this.x + vx));
      this.y += vy;

      if (vx !== 0 || vy !== 0) {
        this.currentAngle = Math.atan2(vy, vx);
      }

      this._sparkCarry += 6 * dtScale;
      const sparkCount = Math.floor(this._sparkCarry);
      this._sparkCarry -= sparkCount;
      for (let i = 0; i < sparkCount; i++) {
        const spread = (Math.random() - 0.5) * 1.2;
        const spd = 1.5 + Math.random() * 2.5;
        const backAngle = this.currentAngle + Math.PI + spread;
        this.particles.spawn({
          x: this.x,
          y: this.y,
          vx: Math.cos(backAngle) * spd,
          vy: Math.sin(backAngle) * spd,
          gravity: 0.12,
          friction: 1,
          alpha: 0.9 + Math.random() * 0.1,
          decay: 0.06 + Math.random() * 0.06,
          size: 1.2 + Math.random() * 1.4,
          color: TRAIL_SPARK_COLORS[Math.floor(Math.random() * TRAIL_SPARK_COLORS.length)],
        });
      }

      if (this.elapsed >= this.flightTime) {
        this._explode();
      }
    }

    this.particles.update(dtScale);

    if (this.exploded && this.particles.count === 0 && this.flashAlpha <= 0) {
      this.active = false;
    }
  }

  _explode() {
    this.exploded = true;
    this.flashAlpha = 0.85;
    triggerShake(this.canvas.parentElement || this.canvas);
    vibrate(45);
    if (this.useSynthAudio) {
      playShowBoom(0.95);
    }

    const styles = ['chrysanthemum', 'willow', 'ring', 'double'];
    const style =
      this.burstStyle === 'random'
        ? styles[Math.floor(Math.random() * styles.length)]
        : this.burstStyle;

    const progress = Math.min(this.elapsed / this.flightTime, 1);
    const scale = Math.max(0.35, 1 - progress * 0.65);

    if (style === 'willow') {
      const count = Math.round(180 + 90 * scale);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.8 + Math.random() * 5.8;
        this.particles.spawn({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.8,
          gravity: 0.19,
          friction: 0.945,
          alpha: 1,
          decay: 0.009 + Math.random() * 0.008,
          size: 1.4 + Math.random() * 1.0,
          color: WILLOW_COLORS[Math.floor(Math.random() * WILLOW_COLORS.length)],
        });
      }
    } else if (style === 'ring') {
      const ringCount = 96;
      const ringColor = BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)];
      const coreColor = '#ffffff';
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.05;
        const spd = 6.8 + (Math.random() - 0.5) * 0.6;
        this.particles.spawn({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          gravity: 0.12,
          friction: 0.96,
          alpha: 1,
          decay: 0.018 + Math.random() * 0.012,
          size: 1.8,
          color: i % 2 === 0 ? ringColor : '#FFD700',
        });
      }
      for (let i = 0; i < 65; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.0 + Math.random() * 3.2;
        this.particles.spawn({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          gravity: 0.14,
          friction: 0.95,
          alpha: 1,
          decay: 0.025 + Math.random() * 0.02,
          size: 1.3,
          color: coreColor,
        });
      }
    } else if (style === 'double') {
      const outerColor = BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)];
      const innerColor = Math.random() < 0.5 ? '#00CED1' : '#FF69B4';
      for (let i = 0; i < 160; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 5.2 + Math.random() * 4.5;
        this.particles.spawn({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          gravity: 0.15,
          friction: 0.955,
          alpha: 1,
          decay: 0.017 + Math.random() * 0.018,
          size: 1.6 + Math.random() * 0.9,
          color: i % 3 === 0 ? '#ffffff' : outerColor,
        });
      }
      for (let i = 0; i < 110; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 2.8;
        this.particles.spawn({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          gravity: 0.14,
          friction: 0.95,
          alpha: 1,
          decay: 0.02 + Math.random() * 0.018,
          size: 1.5,
          color: innerColor,
        });
      }
    } else {
      // Chrysanthemum
      const count = Math.round(200 + 130 * scale);
      for (let i = 0; i < count; i++) {
        const color = BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)];
        const speed = (2 + Math.random() * 9.5) * 0.9;
        const angle = Math.random() * Math.PI * 2;
        this.particles.spawn({
          x: this.x,
          y: this.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 0.16,
          friction: 0.955,
          alpha: 1,
          decay: 0.018 + Math.random() * 0.024,
          size: 1.4 + Math.random() * 1.1,
          color,
        });
      }
    }

    this.onExplode?.(this);
  }

  draw(ctx) {
    this.particles.draw(ctx);

    if (this.flashAlpha > 0) {
      ctx.save();
      const grad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, 90);
      grad.addColorStop(0, `rgba(255, 240, 180, ${this.flashAlpha * 0.65})`);
      grad.addColorStop(0.5, `rgba(255, 140, 40, ${this.flashAlpha * 0.25})`);
      grad.addColorStop(1, 'rgba(255, 100, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.exploded) return;

    if (this.launched) {
      if (this.trail.length >= 2) {
        ctx.save();
        const trailColors = ['#FFD700', '#FFA500', '#ffffff'];
        ctx.strokeStyle = trailColors[Math.floor(Math.random() * trailColors.length)];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.trail[0][0], this.trail[0][1]);
        for (let i = 1; i < this.trail.length; i++) {
          ctx.lineTo(this.trail[i][0], this.trail[i][1]);
        }
        ctx.lineTo(this.x, this.y);
        ctx.stroke();
        ctx.restore();
      }

      const progress = Math.min(this.elapsed / this.flightTime, 1);
      const scale = 1 - progress * 0.75;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.currentAngle + Math.PI / 2);
      ctx.scale(scale, scale);

      ctx.fillStyle = '#c0392b';
      ctx.fillRect(-4, -12, 8, 24);

      ctx.fillStyle = '#FF6347';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(-4, -12);
      ctx.lineTo(4, -12);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e74c3c';
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.lineTo(-10, 12);
      ctx.lineTo(-4, 12);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, 4);
      ctx.lineTo(10, 12);
      ctx.lineTo(4, 12);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
      return;
    }

    const rx = this.x;
    const ry = this.y;

    ctx.save();

    if (this.padVisible && !this.dropping) {
      const padBaseY = ry + 28;
      ctx.fillStyle = '#3a3a4a';
      ctx.fillRect(rx - 24, padBaseY, 48, 8);
      ctx.fillRect(rx - 18, padBaseY - 12, 6, 12);
      ctx.fillRect(rx + 12, padBaseY - 12, 6, 12);
      ctx.fillStyle = '#555566';
      ctx.fillRect(rx - 3, ry + 8, 6, 20);
    }

    ctx.fillStyle = '#c0392b';
    ctx.fillRect(rx - 4, ry - 12, 8, 24);

    ctx.fillStyle = '#FF6347';
    ctx.beginPath();
    ctx.moveTo(rx, ry - 24);
    ctx.lineTo(rx - 4, ry - 12);
    ctx.lineTo(rx + 4, ry - 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.moveTo(rx - 4, ry + 4);
    ctx.lineTo(rx - 12, ry + 12);
    ctx.lineTo(rx - 4, ry + 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rx + 4, ry + 4);
    ctx.lineTo(rx + 12, ry + 12);
    ctx.lineTo(rx + 4, ry + 12);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(rx, ry + 12, 3, 0, Math.PI * 2);
    ctx.fillStyle = this.fused ? '#FFD700' : '#888';
    ctx.fill();

    ctx.restore();
  }
}
