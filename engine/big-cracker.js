// engine/big-cracker.js
// අලි පටස් / ඩෝං (Big Thunder Cracker):
// Hanging centered in the viewport from a top cord with gentle sway,
// blinding nuke-like thermal flash, multi-ring shockwave,
// rising mushroom fireball/smoke cloud, seismic camera shake, and haptics.

import { triggerShake } from './loop.js';
import { ParticlePool } from './particle.js';
import { playBigCrackerBoom } from '../audio/sounds.js';
import { vibrate } from '../scripts/ui.js';

const BLAST_COLORS = ['#ffffff', '#fffbe6', '#fff0a8', '#FFD700', '#FF8C00', '#FF4500', '#FF1A00'];
const FIREBALL_COLORS = ['#ffffff', '#fff3b0', '#FFD700', '#FF7B00', '#FF3D00'];
const SMOKE_COLORS = ['rgba(205, 210, 220, 0.55)', 'rgba(135, 142, 156, 0.45)', 'rgba(85, 92, 108, 0.4)'];

export class BigCracker {
  constructor(canvas, viewport) {
    this.canvas = canvas;
    this.viewport = viewport || { width: canvas.width, height: canvas.height };
    this.particles = new ParticlePool(900);
    this.onExplode = null;
    this._flashEl = this._ensureFlashOverlay();
    this.reset();
  }

  _ensureFlashOverlay() {
    let el = document.getElementById('nuke-flash-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'nuke-flash-overlay';
      el.className = 'nuke-flash-overlay';
      document.body.appendChild(el);
    }
    return el;
  }

  _syncFlashOverlay() {
    if (!this._flashEl) return;
    this._flashEl.style.opacity = this.whiteoutAlpha > 0 ? String(Math.min(1, this.whiteoutAlpha)) : '0';
  }

  setViewport(width, height) {
    this.viewport.width = width;
    this.viewport.height = height;
    this._layout();
  }

  _layout() {
    const w = this.viewport.width;
    const h = this.viewport.height;
    this.anchor = { x: w / 2, y: 0 };
    this.baseCy = h * 0.48;
    this.ropeLen = Math.max(40, this.baseCy - 14);
    this.cx = w / 2;
    this.cy = this.baseCy;
    this.angle = 0;

    const fuseReach = Math.min(76, Math.max(48, w * 0.16));
    this.fuseOffsets = [
      { dx: fuseReach, dy: 24 },
      { dx: fuseReach * 0.74, dy: -16 },
      { dx: fuseReach * 0.5, dy: -2 },
      { dx: 28, dy: -4 },
    ];
    this.fusePath = this.fuseOffsets.map((o) => ({ x: this.cx + o.dx, y: this.cy + o.dy }));
    this._updateSway();
  }

  _updateSway() {
    if (this.exploded) return;
    const sway = Math.sin(this.swayTime * 1.35) * 0.022 + Math.sin(this.swayTime * 2.3) * 0.008;
    this.angle = sway;
    this.cx = this.anchor.x + Math.sin(sway) * this.ropeLen;
    this.cy = this.anchor.y + Math.cos(sway) * this.ropeLen + 14;

    const cos = Math.cos(sway);
    const sin = Math.sin(sway);
    for (let i = 0; i < this.fuseOffsets.length; i++) {
      const o = this.fuseOffsets[i];
      this.fusePath[i].x = this.cx + o.dx * cos - o.dy * sin;
      this.fusePath[i].y = this.cy + o.dx * sin + o.dy * cos;
    }
  }

  get fuseTip() {
    return this.fusePath[0];
  }

  reset() {
    this.particles.clear();
    this.exploded = false;
    this.finished = false;
    this.active = false;
    this.blastElapsed = 0;
    this.flashAlpha = 0;
    this.whiteoutAlpha = 0;
    this.swayTime = Math.random() * Math.PI * 2;
    this.shockwaves = [];
    this.mushroomPuffs = [];
    this._syncFlashOverlay();
    this._layout();
  }

  explode() {
    if (this.exploded) return;
    this.exploded = true;
    this.active = true;
    this.blastElapsed = 0;
    this.flashAlpha = 1.0;
    this.whiteoutAlpha = 1.0;
    this._syncFlashOverlay();

    this.shockwaves = [
      { r: 10, speed: 22, alpha: 1.0, width: 5, color: '#ffffff' },
      { r: 4, speed: 15, alpha: 0.9, width: 3.5, color: '#ffe58f' },
      { r: 2, speed: 10, alpha: 0.75, width: 2.5, color: '#ff7a1a' },
    ];

    playBigCrackerBoom();
    triggerShake(
      this.canvas.closest('.fw-page') || this.canvas.parentElement || this.canvas,
      30,
      32
    );
    vibrate([120, 30, 180, 40, 240]);

    const h = this.viewport.height;

    // 1. Massive 360-degree radial blast sparks
    for (let i = 0; i < 250; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4.5 + Math.random() * 17;
      this.particles.spawn({
        x: this.cx,
        y: this.cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 0.08,
        friction: 0.945,
        alpha: 1,
        decay: 0.015 + Math.random() * 0.018,
        size: 1.6 + Math.random() * 2.4,
        color: BLAST_COLORS[Math.floor(Math.random() * BLAST_COLORS.length)],
      });
    }

    // 2. Horizontal shock-ring dust burst around the mid-air blast
    for (let i = 0; i < 50; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const spd = 4 + Math.random() * 12;
      this.particles.spawn({
        x: this.cx + dir * (4 + Math.random() * 16),
        y: this.cy + (Math.random() - 0.5) * 12,
        vx: dir * spd,
        vy: (Math.random() - 0.5) * 2.4,
        gravity: 0.02,
        friction: 0.955,
        alpha: 0.72,
        decay: 0.014 + Math.random() * 0.012,
        size: 3 + Math.random() * 4,
        color: SMOKE_COLORS[i % SMOKE_COLORS.length],
      });
    }

    // 3. Rising nuke mushroom stem + billowing glowing cap
    const capRise = Math.min(200, h * 0.34);
    for (let i = 0; i < 36; i++) {
      this.mushroomPuffs.push({
        x: this.cx + (Math.random() - 0.5) * 18,
        y: this.cy - (i / 36) * capRise * 0.45,
        vx: (Math.random() - 0.5) * 18,
        vy: -(80 + Math.random() * 90),
        r: 12 + Math.random() * 16,
        grow: 18,
        alpha: 0.88,
        decay: 0.36 + Math.random() * 0.14,
        hot: i > 18 ? 1 : 0.7,
      });
    }

    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2;
      const rx = Math.cos(angle) * (35 + Math.random() * 45);
      const ry = Math.sin(angle) * (14 + Math.random() * 18);
      this.mushroomPuffs.push({
        x: this.cx + rx * 0.3,
        y: this.cy - capRise * 0.45 + ry * 0.3,
        vx: rx * 1.4,
        vy: -(110 + Math.random() * 65) + ry * 0.8,
        r: 18 + Math.random() * 22,
        grow: 24,
        alpha: 0.95,
        decay: 0.32 + Math.random() * 0.14,
        hot: 1.0,
      });
    }

    // 4. Flying wrapper shreds
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 9;
      this.particles.spawn({
        x: this.cx + (Math.random() - 0.5) * 20,
        y: this.cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 0.15,
        friction: 0.97,
        alpha: 0.95,
        decay: 0.01 + Math.random() * 0.01,
        size: 3.0,
        color: i % 2 === 0 ? '#2b9348' : '#d62828',
      });
    }

    this.onExplode?.();
  }

  update(_timestamp, dt = 1 / 60, dtScale = 1) {
    this.particles.update(dtScale);

    if (!this.exploded) {
      this.swayTime += dt;
      this._updateSway();
    } else {
      this.blastElapsed += dt;
    }

    // Super bright initial whiteout holds briefly, then decays across the entire web app
    if (this.whiteoutAlpha > 0) {
      const rate = this.blastElapsed < 0.2 ? 0.45 : 2.3;
      this.whiteoutAlpha = Math.max(0, this.whiteoutAlpha - rate * dt);
      this._syncFlashOverlay();
    }

    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - 0.85 * dt);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.r += sw.speed * dtScale;
      sw.alpha -= 0.024 * dtScale;
      if (sw.alpha <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.mushroomPuffs.length - 1; i >= 0; i--) {
      const p = this.mushroomPuffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.95, dtScale);
      p.vy *= Math.pow(0.96, dtScale);
      p.r += p.grow * dt;
      p.hot = Math.max(0, p.hot - 0.55 * dt);
      p.alpha -= p.decay * dt;
      if (p.alpha <= 0) {
        this.mushroomPuffs.splice(i, 1);
      }
    }

    if (
      this.exploded &&
      this.particles.count === 0 &&
      this.whiteoutAlpha <= 0 &&
      this.flashAlpha <= 0 &&
      this.shockwaves.length === 0 &&
      this.mushroomPuffs.length === 0
    ) {
      this.finished = true;
      this.active = false;
    }
  }

  draw(ctx) {
    const w = this.viewport.width;
    const h = this.viewport.height;

    // Mushroom fireball / smoke cloud
    if (this.mushroomPuffs.length > 0) {
      ctx.save();
      for (let i = 0; i < this.mushroomPuffs.length; i++) {
        const p = this.mushroomPuffs[i];
        ctx.globalAlpha = Math.max(0, p.alpha);
        if (p.hot > 0.25) {
          const idx = Math.min(FIREBALL_COLORS.length - 1, Math.floor((1 - p.hot) * FIREBALL_COLORS.length));
          ctx.fillStyle = FIREBALL_COLORS[idx];
        } else {
          ctx.fillStyle = '#5a6275';
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Expanding shockwaves
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.width;
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Hanging cord + cracker body before boom
    if (!this.exploded) {
      ctx.save();

      // Hanging rope from top center down to the cracker's center knot
      const knotX = this.cx + Math.sin(this.angle) * 14;
      const knotY = this.cy - Math.cos(this.angle) * 14;
      ctx.strokeStyle = '#a88c66';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.anchor.x, this.anchor.y);
      ctx.lineTo(knotX, knotY);
      ctx.stroke();

      ctx.translate(this.cx, this.cy);
      ctx.rotate(this.angle);

      // Small knot loop on top
      ctx.strokeStyle = '#e5dcc5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -14, 3.5, 0, Math.PI * 2);
      ctx.stroke();

      // Chunky cylinder wrapped in green/red/gold foil
      ctx.fillStyle = '#2b9348';
      ctx.fillRect(-28, -14, 56, 28);

      ctx.fillStyle = '#d62828';
      ctx.fillRect(-14, -14, 28, 28);

      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-28, -14, 5, 28);
      ctx.fillRect(23, -14, 5, 28);

      // Twine wrap bands
      ctx.strokeStyle = '#e5dcc5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -14);
      ctx.lineTo(-18, 14);
      ctx.moveTo(18, -14);
      ctx.lineTo(18, 14);
      ctx.stroke();

      ctx.restore();
    }

    this.particles.draw(ctx);

    // Super bright thermal bloom + blinding screen whiteout
    if (this.flashAlpha > 0) {
      const bloomR = Math.max(240, Math.min(w, h) * 0.6);
      ctx.save();
      const grad = ctx.createRadialGradient(this.cx, this.cy, 6, this.cx, this.cy, bloomR);
      grad.addColorStop(0, `rgba(255, 255, 255, ${this.flashAlpha})`);
      grad.addColorStop(0.28, `rgba(255, 240, 170, ${this.flashAlpha * 0.85})`);
      grad.addColorStop(0.65, `rgba(255, 130, 20, ${this.flashAlpha * 0.4})`);
      grad.addColorStop(1, 'rgba(255, 60, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, bloomR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
