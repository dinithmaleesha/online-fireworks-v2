// engine/chakra.js
// Authentic top-down Sri Lankan බඹර චක්කර (ground spinner):
// single blazing spark jet, aggressive erratic dashes across the floor,
// crisp wall ricochets, occasional hops, opposite spin directions,
// and chakra-to-chakra elastic collisions.

import { ParticlePool } from './particle.js';
import { createChakraAudio, playCrackerPop } from '../audio/sounds.js';
import { vibrate } from '../scripts/ui.js';

const MAX_OMEGA = 34; // rad/s — fast single-nozzle spiral

export const CHAKRA_COLORS = ['gold', 'emerald', 'crimson', 'rainbow'];
const COLOR_PALETTES = {
  gold: ['#ffffff', '#fff3b0', '#FFD700', '#FFB703', '#FF8C00', '#FF5400'],
  emerald: ['#ffffff', '#d8f3dc', '#74c69d', '#40916c', '#00f5d4', '#ffd166'],
  crimson: ['#ffffff', '#ffccd5', '#ff4d6d', '#e63946', '#ff8fa3', '#ffb703'],
  rainbow: ['#ffffff', '#FFD700', '#FF4D6D', '#00F5D4', '#72EFDD', '#C77DFF', '#FF8C00'],
};

export class ChakraWheel {
  constructor(
    canvas,
    viewport,
    { startX = null, startY = null, spinDir = 1, manageAudio = true, colorTheme = 'gold' } = {}
  ) {
    this.canvas = canvas;
    this.viewport = viewport || { width: canvas.width, height: canvas.height };
    this.startX = startX;
    this.startY = startY;
    this.spinDir = spinDir >= 0 ? 1 : -1;
    this.manageAudio = manageAudio;
    this.colorTheme = colorTheme;
    this.particles = new ParticlePool(1400);
    this.audio = null;
    this.onComplete = null;
    this.onStateChange = null;
    this.reset();
  }

  get palette() {
    return COLOR_PALETTES[this.colorTheme] || COLOR_PALETTES.gold;
  }

  kick(kx, ky) {
    if (!this.spinning) return;
    this.vx += kx;
    this.vy += ky;
    this.targetVx = this.vx;
    this.targetVy = this.vy;
    this.dartTimer = 0.25;
  }

  get speedRatio() {
    return this.spinning ? Math.min(1, this.omega / MAX_OMEGA) : 0;
  }

  setViewport(width, height) {
    this.viewport.width = width;
    this.viewport.height = height;
    if (!this.spinning && !this.finished) {
      this._layout();
    } else {
      const pad = this.radius + 14;
      this.cx = Math.max(pad, Math.min(width - pad, this.cx));
      this.cy = Math.max(pad, Math.min(height - pad, this.cy));
    }
  }

  _layout() {
    const w = this.viewport.width;
    const h = this.viewport.height;
    this.radius = Math.min(20, Math.max(15, Math.min(w, h) * 0.036));
    this.cx = this.startX ?? w / 2;
    this.cy = this.startY ?? h / 2;
    this.spinAngle = this.spinDir > 0 ? Math.PI * 0.2 : Math.PI * 0.8;

    const r = this.radius;
    const nx = this.cx + r * Math.cos(this.spinAngle);
    const ny = this.cy + r * Math.sin(this.spinAngle);
    const dirX = this.spinDir > 0 ? 1 : -1;
    this.fusePath = [
      { x: nx + dirX * 36, y: ny + 28 },
      { x: nx + dirX * 18, y: ny + 14 },
      { x: nx, y: ny },
    ];
  }

  get fuseTip() {
    return this.fusePath[0];
  }

  reset() {
    this.destroyAudio();
    this.particles.clear();
    this.spinning = false;
    this.decelerating = false;
    this.finished = false;
    this.active = false;
    this.spinTime = 0;
    this.burnDuration = 9 + Math.random() * 6;
    this.omega = 0;
    this.vx = 0;
    this.vy = 0;
    this.targetVx = 0;
    this.targetVy = 0;
    this.dartTimer = 0;
    this.jumpH = 0;
    this.jumpVz = 0;
    this.nextJumpIn = 0.8;
    this.surgePhase = Math.random() * Math.PI * 2;
    this._sparkCarry = 0;
    this._sputtered = false;
    this._layout();
    this.onStateChange?.('idle');
  }

  startSpin() {
    if (this.spinning || this.finished) return;
    this.spinning = true;
    this.decelerating = false;
    this.active = true;
    this.spinTime = 0;
    this.burnDuration = 9 + Math.random() * 6;
    this.omega = 3.0;
    this.jumpH = 0;
    this.jumpVz = 0;
    this.nextJumpIn = 0.6 + Math.random() * 0.9;
    this._pickNewDart(0.45);
    this._sputtered = false;
    if (this.manageAudio) {
      this.audio = createChakraAudio();
      this.audio.start();
    }
    this.onStateChange?.('spinning');
  }

  stopSpin() {
    if (!this.spinning || this.decelerating) return;
    this.decelerating = true;
    this.onStateChange?.('stopping');
  }

  _pickNewDart(speedRatio) {
    const a = Math.random() * Math.PI * 2;
    const spd = (180 + Math.random() * 400) * Math.max(0.25, speedRatio);
    this.targetVx = Math.cos(a) * spd;
    this.targetVy = Math.sin(a) * spd;
    this.vx = this.vx * 0.45 + this.targetVx * 0.55;
    this.vy = this.vy * 0.45 + this.targetVy * 0.55;
    this.dartTimer = 0.16 + Math.random() * 0.38;
  }

  emitSparksBurst(x, y, normalX, normalY, count = 10) {
    const baseAngle = Math.atan2(normalY, normalX);
    const pal = this.palette;
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (Math.random() - 0.5) * 1.6;
      const spd = 2.5 + Math.random() * 6.0;
      this.particles.spawn({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 0,
        friction: 0.93,
        alpha: 0.95,
        decay: 0.028 + Math.random() * 0.024,
        size: 1.2 + Math.random() * 1.3,
        color: pal[Math.floor(Math.random() * pal.length)],
      });
    }
  }

  update(_timestamp, dt = 1 / 60, dtScale = 1) {
    this.particles.update(dtScale);

    // Idle chakra still settles if bumped by another spinning chakra
    if (!this.spinning) {
      if (Math.abs(this.vx) > 1 || Math.abs(this.vy) > 1) {
        this.cx += this.vx * dt;
        this.cy += this.vy * dt;
        const damp = Math.pow(0.9, dtScale);
        this.vx *= damp;
        this.vy *= damp;

        const pad = this.radius + 14;
        this.cx = Math.max(pad, Math.min(this.viewport.width - pad, this.cx));
        this.cy = Math.max(pad, Math.min(this.viewport.height - pad, this.cy));

        // Keep unlit fuse path anchored to current position
        const r = this.radius;
        const nx = this.cx + r * Math.cos(this.spinAngle);
        const ny = this.cy + r * Math.sin(this.spinAngle);
        const dirX = this.spinDir > 0 ? 1 : -1;
        this.fusePath[0].x = nx + dirX * 36;
        this.fusePath[0].y = ny + 28;
        this.fusePath[1].x = nx + dirX * 18;
        this.fusePath[1].y = ny + 14;
        this.fusePath[2].x = nx;
        this.fusePath[2].y = ny;
      }

      if (this.decelerating && this.particles.count === 0) {
        this.finished = true;
        this.active = false;
      }
      return;
    }

    this.spinTime += dt;

    if (!this.decelerating && this.spinTime >= this.burnDuration) {
      this.decelerating = true;
      this.onStateChange?.('stopping');
    }

    let targetOmega = 0;
    if (!this.decelerating) {
      const rampUp = Math.min(1, this.spinTime / 0.85);
      const surge =
        0.86 +
        0.16 * Math.sin(this.spinTime * 3.5 + this.surgePhase) +
        0.08 * Math.sin(this.spinTime * 8.2);
      targetOmega = MAX_OMEGA * (rampUp * rampUp) * Math.min(1.1, Math.max(0.65, surge));
    } else {
      targetOmega = 0;
    }

    const blendRate = this.decelerating ? 2.4 : 6.0;
    this.omega += (targetOmega - this.omega) * (1 - Math.exp(-blendRate * dt));
    const prevAngle = this.spinAngle;
    const prevCx = this.cx;
    const prevDrawY = this.cy - this.jumpH * 0.45;
    this.spinAngle += this.spinDir * this.omega * dt;

    const speedRatio = Math.min(1, this.omega / MAX_OMEGA);
    if (this.manageAudio) this.audio?.update(speedRatio);

    this.dartTimer -= dt;
    if (this.dartTimer <= 0 && speedRatio > 0.12) {
      this._pickNewDart(speedRatio);
    }

    if (this.decelerating) {
      this.targetVx *= Math.pow(0.92, dtScale);
      this.targetVy *= Math.pow(0.92, dtScale);
    }

    const moveBlend = 1 - Math.exp(-7.5 * dt);
    this.vx += (this.targetVx - this.vx) * moveBlend + (Math.random() - 0.5) * 45 * speedRatio * dtScale;
    this.vy += (this.targetVy - this.vy) * moveBlend + (Math.random() - 0.5) * 45 * speedRatio * dtScale;

    this.cx += this.vx * dt;
    this.cy += this.vy * dt;

    const pad = this.radius + 14;
    const w = this.viewport.width;
    const h = this.viewport.height;
    let bounced = false;

    if (this.cx < pad) {
      this.cx = pad;
      this.vx = Math.abs(this.vx) * 0.96 + 60 * speedRatio;
      this.targetVx = Math.abs(this.targetVx);
      this.emitSparksBurst(pad, this.cy - this.jumpH * 0.45, 1, 0, 8);
      bounced = true;
    } else if (this.cx > w - pad) {
      this.cx = w - pad;
      this.vx = -Math.abs(this.vx) * 0.96 - 60 * speedRatio;
      this.targetVx = -Math.abs(this.targetVx);
      this.emitSparksBurst(w - pad, this.cy - this.jumpH * 0.45, -1, 0, 8);
      bounced = true;
    }

    if (this.cy < pad) {
      this.cy = pad;
      this.vy = Math.abs(this.vy) * 0.96 + 60 * speedRatio;
      this.targetVy = Math.abs(this.targetVy);
      this.emitSparksBurst(this.cx, pad - this.jumpH * 0.45, 0, 1, 8);
      bounced = true;
    } else if (this.cy > h - pad) {
      this.cy = h - pad;
      this.vy = -Math.abs(this.vy) * 0.96 - 60 * speedRatio;
      this.targetVy = -Math.abs(this.targetVy);
      this.emitSparksBurst(this.cx, h - pad - this.jumpH * 0.45, 0, -1, 8);
      bounced = true;
    }

    if (bounced && this.jumpH === 0 && speedRatio > 0.35 && Math.random() < 0.45) {
      this.jumpVz = 140 + Math.random() * 110;
    }

    this.nextJumpIn -= dt;
    if (this.nextJumpIn <= 0 && this.jumpH === 0 && !this.decelerating && speedRatio > 0.35) {
      this.jumpVz = 165 + Math.random() * 130;
      this.nextJumpIn = 0.7 + Math.random() * 1.6;
    }

    if (this.jumpH > 0 || this.jumpVz > 0) {
      this.jumpH += this.jumpVz * dt;
      this.jumpVz -= 980 * dt;
      if (this.jumpH <= 0) {
        this.jumpH = 0;
        this.jumpVz = 0;
        if (speedRatio > 0.25) {
          this._pickNewDart(speedRatio);
        }
      }
    }

    // SINGLE dense, sub-stepped spark line interpolated smoothly across the frame's sweep
    const rate = (10 + speedRatio * 36) * dtScale;
    this._sparkCarry += rate;
    const emitCount = Math.floor(this._sparkCarry);
    this._sparkCarry -= emitCount;

    const drawY = this.cy - this.jumpH * 0.45;
    const pal = this.palette;

    for (let i = 0; i < emitCount; i++) {
      const subT = emitCount > 1 ? i / emitCount : 1;
      const subAngle = prevAngle + (this.spinAngle - prevAngle) * subT;
      const subCx = prevCx + (this.cx - prevCx) * subT;
      const subCy = prevDrawY + (drawY - prevDrawY) * subT;

      const nx = subCx + this.radius * Math.cos(subAngle);
      const ny = subCy + this.radius * Math.sin(subAngle);
      const tangent = subAngle + this.spinDir * Math.PI * 0.46;
      const spread = (Math.random() - 0.5) * 0.16;
      const speed = (3.8 + speedRatio * 12.5) * (0.72 + Math.random() * 0.48);
      const a = tangent + spread;

      this.particles.spawn({
        x: nx,
        y: ny,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        gravity: 0,
        friction: 0.962,
        alpha: 0.98,
        decay: 0.015 + Math.random() * 0.018,
        size: 1.1 + Math.random() * 1.4,
        color: pal[Math.floor(Math.random() * pal.length)],
      });
    }

    if (this.decelerating && !this._sputtered && speedRatio < 0.14) {
      this._sputtered = true;
      if (this.manageAudio) this.audio?.sputter();
      else playCrackerPop(0.5);
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.8 + Math.random() * 4.5;
        this.particles.spawn({
          x: this.cx,
          y: drawY,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          gravity: 0,
          friction: 0.95,
          alpha: 0.95,
          decay: 0.025 + Math.random() * 0.02,
          size: 1.2 + Math.random() * 1.1,
          color: pal[Math.floor(Math.random() * pal.length)],
        });
      }
    }

    if (this.decelerating && this.omega < 0.35) {
      this.spinning = false;
      this.omega = 0;
      this.jumpH = 0;
      this.jumpVz = 0;
      this.destroyAudio();
      this.onStateChange?.('stopped');
      this.onComplete?.();
    }
  }

  draw(ctx) {
    const speedRatio = Math.min(1, this.omega / MAX_OMEGA);
    const drawY = this.cy - this.jumpH * 0.45;
    const hopScale = 1 + this.jumpH * 0.007;

    if (this.jumpH > 1) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(this.cx, this.cy + 4, this.radius * 0.9, this.radius * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.spinning && speedRatio > 0.05) {
      ctx.save();
      const glowR = 55 + speedRatio * 90;
      const grad = ctx.createRadialGradient(this.cx, drawY, 2, this.cx, drawY, glowR);
      grad.addColorStop(0, `rgba(255, 220, 120, ${0.32 * speedRatio})`);
      grad.addColorStop(0.45, `rgba(255, 130, 20, ${0.14 * speedRatio})`);
      grad.addColorStop(1, 'rgba(255, 80, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.cx, drawY, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    this.particles.draw(ctx);

    const r = this.radius;
    ctx.save();
    ctx.translate(this.cx, drawY);
    ctx.scale(hopScale, hopScale);
    ctx.rotate(this.spinAngle);

    if (this.spinning && speedRatio > 0.25) {
      ctx.strokeStyle = `rgba(255, 195, 50, ${0.35 * speedRatio})`;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#c1121f';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f4a261';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const dir = this.spinDir;
    for (let t = 0; t <= Math.PI * 6; t += 0.35) {
      const sr = (t / (Math.PI * 6)) * (r - 2.5);
      const px = Math.cos(t * dir) * sr;
      const py = Math.sin(t * dir) * sr;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#e5dcc5';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();

    if (this.spinning) {
      ctx.fillStyle = '#fff8d6';
      ctx.beginPath();
      ctx.arc(r, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  destroyAudio() {
    this.audio?.stop();
    this.audio = null;
  }

  destroy() {
    this.destroyAudio();
  }
}

/**
 * Elastic circle-circle collision resolution between chakras on the floor.
 * Colliding chakras rebound away from each other, emit sparks, and occasionally hop.
 */
export function resolveChakraCollisions(chakras) {
  for (let i = 0; i < chakras.length; i++) {
    for (let j = i + 1; j < chakras.length; j++) {
      const a = chakras[i];
      const b = chakras[j];

      // Skip if either is high in mid-jump
      if (a.jumpH > 22 || b.jumpH > 22) continue;

      const dx = b.cx - a.cx;
      const dy = b.cy - a.cy;
      const dist = Math.hypot(dx, dy);
      const minDist = a.radius + b.radius + 3;

      if (dist >= minDist) continue;

      const nx = dist > 0.001 ? dx / dist : Math.cos(i + j);
      const ny = dist > 0.001 ? dy / dist : Math.sin(i + j);
      const overlap = minDist - dist;

      // Separate overlap equally
      a.cx -= nx * overlap * 0.52;
      a.cy -= ny * overlap * 0.52;
      b.cx += nx * overlap * 0.52;
      b.cy += ny * overlap * 0.52;

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const vn = rvx * nx + rvy * ny;

      if (vn < 0 || a.spinning || b.spinning) {
        const minBounce = a.spinning || b.spinning ? 210 : 60;
        const bounceSpeed = Math.max(-vn * 1.12, minBounce);
        const half = bounceSpeed * 0.55;

        a.vx -= nx * half;
        a.vy -= ny * half;
        b.vx += nx * half;
        b.vy += ny * half;

        // Direct their aggressive dart targets away from each other
        a.targetVx = a.vx;
        a.targetVy = a.vy;
        b.targetVx = b.vx;
        b.targetVy = b.vy;
        a.dartTimer = 0.25 + Math.random() * 0.2;
        b.dartTimer = 0.25 + Math.random() * 0.2;

        const midX = (a.cx + b.cx) * 0.5;
        const midY = (a.cy + b.cy) * 0.5;
        a.emitSparksBurst(midX, midY, -nx, -ny, 10);
        b.emitSparksBurst(midX, midY, nx, ny, 10);

        if (a.spinning || b.spinning) {
          playCrackerPop(0.45);
          vibrate(22);
          if (a.jumpH === 0 && Math.random() < 0.45) a.jumpVz = 110 + Math.random() * 90;
          if (b.jumpH === 0 && Math.random() < 0.45) b.jumpVz = 110 + Math.random() * 90;
        }
      }
    }
  }
}
