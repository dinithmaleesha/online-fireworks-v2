// engine/crackers.js
// Braided cracker chain (රතිඤ්ඤා) supporting 15, 50, or 100 crackers:
// Natural pendulum breeze sway, interactive finger flick/push,
// fire climbing the cord, crackers detaching to fall with varied delays,
// and realistic multi-layer gunpowder crack audio.

import { triggerShake } from './loop.js';
import { ParticlePool } from './particle.js';
import { playCrackerPop } from '../audio/sounds.js';
import { vibrate } from '../scripts/ui.js';

const SPARK_COLORS = ['#FFD700', '#FF4500', '#FF6347', '#ffffff', '#FFA500'];
const SMOKE_COLORS = ['rgba(180, 185, 195, 0.5)', 'rgba(130, 138, 150, 0.38)'];

export const CRACKER_SIZES = [15, 50, 100];

export class CrackerChain {
  constructor(canvas, viewport, { count = 15 } = {}) {
    this.canvas = canvas;
    this.viewport = viewport || { width: canvas.width, height: canvas.height };
    this.count = count;
    this.particles = new ParticlePool(1200);
    this.onComplete = null;
    this.onFirstPop = null;
    this._lastVibeAt = 0;
    this.reset();
  }

  setCount(count) {
    this.count = count;
    this.reset();
  }

  setViewport(width, height) {
    this.viewport.width = width;
    this.viewport.height = height;
    this.groundY = height - 30;
    if (!this.lighting && !this.finished) {
      this._layoutBundle();
    }
  }

  nudge(impulseX) {
    this.swingVel += impulseX * 0.014;
    this.swingVel = Math.max(-2.6, Math.min(2.6, this.swingVel));
  }

  hitBundle(px, py) {
    const top = this.anchor.y;
    const bottom = this.bottomY + 18;
    return Math.abs(px - this.anchor.x) < 58 && py >= top && py <= bottom;
  }

  reset() {
    this.particles.clear();
    this.lighting = false;
    this.finished = false;
    this.active = false;
    this.currentIdx = 0;
    this.nextIgniteTime = 0;
    this.allIgnited = false;
    this.poppedCount = 0;
    this.flashes = [];
    this.swayTime = Math.random() * Math.PI * 2;
    this.swingAngle = 0;
    this.swingVel = 0;
    this._firstPopFired = false;
    this._layoutBundle();
  }

  _layoutBundle() {
    const cx = this.viewport.width / 2;
    const h = this.viewport.height;
    this.groundY = h - 30;

    const total = this.count;
    const isDense = total > 25;
    this.crackerScale = total >= 100 ? 0.68 : total >= 50 ? 0.78 : 1;

    const topY = Math.max(32, h * 0.07);
    const maxSpan = isDense ? Math.min(270, h * 0.44) : Math.min(210, Math.max(130, h * 0.35));
    const stepY = maxSpan / Math.max(1, total - 1);

    this.anchor = { x: cx, y: topY - 18 };
    this.topY = topY;
    this.bottomY = topY + maxSpan;

    const delayedSet = new Set();
    const delayedTarget = total >= 100 ? 11 : total >= 50 ? 7 : 3 + Math.floor(Math.random() * 2);
    while (delayedSet.size < delayedTarget) {
      delayedSet.add(Math.floor(Math.random() * total));
    }

    this.crackers = [];
    for (let i = 0; i < total; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const y = this.bottomY - i * stepY;
      const jitterX = (Math.random() - 0.5) * 4;
      const spreadX = (isDense ? 14 : 16) + (isDense && i % 4 >= 2 ? 4 : 0);
      const baseAngle = -side * (0.48 + (Math.random() - 0.5) * 0.22);
      const isDelayed = delayedSet.has(i);
      const fuseBurnSec = isDelayed
        ? 1.4 + Math.random() * 1.9
        : 0.12 + Math.random() * (isDense ? 0.58 : 0.72);

      const relDepth = (y - this.anchor.y) / Math.max(1, this.bottomY - this.anchor.y);

      this.crackers.push({
        index: i,
        side,
        localCordY: y - this.anchor.y,
        localX: side * spreadX + jitterX,
        localY: y - this.anchor.y,
        relDepth,
        baseAngle,
        x: cx + side * spreadX + jitterX,
        y,
        cordX: cx,
        cordY: y,
        angle: baseAngle,
        vx: 0,
        vy: 0,
        omega: 0,
        state: 'attached',
        fuseBurnSec,
        fuseElapsed: 0,
        isDelayed,
        resting: false,
      });
    }

    const bottomSpan = this.bottomY - this.anchor.y;
    this.fuseBaseOffsets = [
      { dx: 18, dy: Math.min(this.groundY - 12 - this.anchor.y, bottomSpan + 60) },
      { dx: 4, dy: Math.min(this.groundY - 26 - this.anchor.y, bottomSpan + 30) },
      { dx: 0, dy: bottomSpan + 4 },
    ];

    this.fusePath = this.fuseBaseOffsets.map((o) => ({
      x: this.anchor.x + o.dx,
      y: this.anchor.y + o.dy,
    }));

    this._updateSwayPositions();
  }

  get fuseTip() {
    return this.fusePath[0];
  }

  _swayAngleAt(depth, time) {
    const flex = 0.45 + 0.65 * depth;
    const ripple = Math.sin(time * 2.4 - depth * 1.6) * 0.014 * depth;
    return this.swingAngle * flex + ripple;
  }

  _rotateAroundAnchor(dx, dy, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return {
      x: this.anchor.x + dx * cos - dy * sin,
      y: this.anchor.y + dx * sin + dy * cos,
    };
  }

  _updateSwayPositions() {
    for (let i = 0; i < this.crackers.length; i++) {
      const c = this.crackers[i];
      if (c.state !== 'attached') continue;

      const a = this._swayAngleAt(c.relDepth, this.swayTime);
      const cordPos = this._rotateAroundAnchor(0, c.localCordY, a);
      const bodyPos = this._rotateAroundAnchor(c.localX, c.localY, a);

      c.cordX = cordPos.x;
      c.cordY = cordPos.y;
      c.x = bodyPos.x;
      c.y = bodyPos.y;
      c.angle = c.baseAngle + a;
    }

    const bottomAngle = this._swayAngleAt(1.05, this.swayTime);
    for (let i = 0; i < this.fuseBaseOffsets.length; i++) {
      const o = this.fuseBaseOffsets[i];
      const p = this._rotateAroundAnchor(o.dx, o.dy, bottomAngle);
      this.fusePath[i].x = p.x;
      this.fusePath[i].y = p.y;
    }
  }

  startChain(timestamp = performance.now()) {
    if (this.lighting || this.finished) return;
    this.lighting = true;
    this.active = true;
    this.currentIdx = 0;
    this.allIgnited = false;
    this.poppedCount = 0;
    this.nextIgniteTime = timestamp + 70;
    this.swingVel += (Math.random() - 0.5) * 0.28;
  }

  update(timestamp, dt = 1 / 60, dtScale = 1) {
    this.particles.update(dtScale);

    this.swayTime += dt;
    const breeze =
      Math.sin(this.swayTime * 1.15) * 0.14 +
      Math.sin(this.swayTime * 2.05) * 0.06;
    const acc = -6.2 * this.swingAngle + breeze;
    this.swingVel = (this.swingVel + acc * dt) * Math.exp(-1.4 * dt);
    this.swingAngle += this.swingVel * dt;

    this._updateSwayPositions();

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].alpha -= 0.085 * dtScale;
      this.flashes[i].r += 2.3 * dtScale;
      if (this.flashes[i].alpha <= 0) {
        this.flashes.splice(i, 1);
      }
    }

    if (this.lighting && !this.allIgnited && timestamp >= this.nextIgniteTime) {
      const c = this.crackers[this.currentIdx];
      this._detachCracker(c);
      this.currentIdx++;

      if (this.currentIdx < this.crackers.length) {
        const minStep = this.count >= 100 ? 48 : this.count >= 50 ? 78 : 175;
        const spread = this.count >= 100 ? 48 : this.count >= 50 ? 75 : 140;
        this.nextIgniteTime = timestamp + minStep + Math.random() * spread;
      } else {
        this.allIgnited = true;
      }
    }

    for (let i = 0; i < this.crackers.length; i++) {
      const c = this.crackers[i];
      if (c.state !== 'falling') continue;

      c.fuseElapsed += dt;

      if (!c.resting) {
        c.vy += 0.22 * dtScale;
        c.x += c.vx * dtScale;
        c.y += c.vy * dtScale;
        c.angle += c.omega * dtScale;

        if (c.x < 24) {
          c.x = 24;
          c.vx = Math.abs(c.vx) * 0.6;
        } else if (c.x > this.viewport.width - 24) {
          c.x = this.viewport.width - 24;
          c.vx = -Math.abs(c.vx) * 0.6;
        }

        const floorY = this.groundY - 7;
        if (c.y >= floorY) {
          c.y = floorY;
          if (Math.abs(c.vy) > 1.8) {
            c.vy = -c.vy * 0.28;
            c.vx *= 0.65;
            c.omega *= 0.5;
          } else {
            c.vy = 0;
            c.vx *= 0.85;
            c.omega = 0;
            if (Math.abs(c.vx) < 0.08) {
              c.vx = 0;
              c.resting = true;
            }
          }
        }
      }

      if (Math.random() < (this.count >= 50 ? 0.42 : 0.65) * dtScale) {
        const fuseDist = 18 * this.crackerScale;
        const fx = c.x + Math.sin(c.angle) * fuseDist;
        const fy = c.y - Math.cos(c.angle) * fuseDist;
        this.particles.spawn({
          x: fx,
          y: fy,
          vx: (Math.random() - 0.5) * 1.4,
          vy: -0.6 - Math.random() * 1.0,
          gravity: 0.06,
          alpha: 0.9,
          decay: 0.06 + Math.random() * 0.04,
          size: 1.0 + Math.random() * 0.9,
          color: Math.random() < 0.5 ? '#FFD700' : '#FF8C00',
        });
      }

      if (c.fuseElapsed >= c.fuseBurnSec) {
        this._popCracker(c);
      }
    }

    if (
      this.allIgnited &&
      this.poppedCount >= this.crackers.length &&
      this.particles.count === 0 &&
      this.flashes.length === 0
    ) {
      this.finished = true;
      this.active = false;
      this.onComplete?.();
    }
  }

  _detachCracker(c) {
    c.state = 'falling';
    c.fuseElapsed = 0;
    c.vx = c.side * (0.4 + Math.random() * 1.1) + this.swingVel * 2.5 + (Math.random() - 0.5) * 0.6;
    c.vy = 0.5 + Math.random() * 1.1;
    c.omega = c.side * (0.06 + Math.random() * 0.14);
    this.swingVel += -c.side * (this.count >= 50 ? 0.035 : 0.08 + Math.random() * 0.08);
  }

  _popCracker(c) {
    c.state = 'popped';
    this.poppedCount++;

    if (!this._firstPopFired) {
      this._firstPopFired = true;
      this.onFirstPop?.();
    }

    const now = performance.now();
    if (c.isDelayed || now - this._lastVibeAt > 95) {
      this._lastVibeAt = now;
      vibrate(c.isDelayed ? 35 : 16);
    }

    const distToAnchor = Math.hypot(c.x - this.anchor.x, c.y - this.anchor.y);
    if (distToAnchor < 280) {
      const pushDir = c.x >= this.anchor.x ? -1 : 1;
      this.swingVel += pushDir * (this.count >= 50 ? 0.04 : 0.1 + Math.random() * 0.12);
    }

    const intensity = c.isDelayed ? 1.15 : 0.78 + Math.random() * 0.28;
    playCrackerPop(intensity);
    triggerShake(this.canvas.parentElement || this.canvas, c.isDelayed ? 6.5 : 3.8, c.isDelayed ? 4 : 3);

    this.flashes.push({
      x: c.x,
      y: c.y,
      r: c.isDelayed ? 10 : 6.5,
      alpha: 0.95,
      color: '#fff3c4',
    });

    const denseScale = this.count >= 100 ? 0.6 : this.count >= 50 ? 0.78 : 1;
    const burstCount = Math.round((c.isDelayed ? 34 : 24) * denseScale);
    for (let i = 0; i < burstCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * (c.isDelayed ? 6.6 : 5.0);
      this.particles.spawn({
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 0.15,
        friction: 0.92,
        alpha: 1,
        decay: 0.032 + Math.random() * 0.025,
        size: 1.3 + Math.random() * 1.4,
        color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
      });
    }

    const shredCount = this.count >= 50 ? 2 : 4;
    for (let i = 0; i < shredCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.particles.spawn({
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.2,
        gravity: 0.07,
        friction: 0.96,
        alpha: 0.9,
        decay: 0.015 + Math.random() * 0.012,
        size: 2.0,
        color: '#d62828',
        bounceY: this.groundY - 2,
        bounceDamp: 0.25,
      });
    }

    const smokeCount = this.count >= 50 ? 2 : 4;
    for (let i = 0; i < smokeCount; i++) {
      this.particles.spawn({
        x: c.x + (Math.random() - 0.5) * 10,
        y: c.y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.8,
        vy: -0.6 - Math.random() * 0.9,
        gravity: -0.015,
        friction: 0.98,
        alpha: 0.52,
        decay: 0.014 + Math.random() * 0.01,
        size: 4.5 + Math.random() * 3.5,
        color: SMOKE_COLORS[i % SMOKE_COLORS.length],
      });
    }
  }

  draw(ctx) {
    const w = this.viewport.width;
    const sc = this.crackerScale;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, this.groundY);
    ctx.lineTo(w, this.groundY);
    ctx.stroke();

    ctx.strokeStyle = '#6c778d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.anchor.x, 0);
    ctx.lineTo(this.anchor.x, this.anchor.y);
    ctx.stroke();

    ctx.fillStyle = '#9aa5ba';
    ctx.beginPath();
    ctx.arc(this.anchor.x, this.anchor.y, 4, 0, Math.PI * 2);
    ctx.fill();

    const attached = this.crackers.filter((c) => c.state === 'attached');
    if (attached.length > 0) {
      ctx.strokeStyle = '#c89d66';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(this.anchor.x, this.anchor.y);
      for (let i = attached.length - 1; i >= 0; i--) {
        ctx.lineTo(attached[i].cordX, attached[i].cordY);
      }
      ctx.stroke();
    }
    ctx.restore();

    for (let i = 0; i < this.crackers.length; i++) {
      const c = this.crackers[i];
      if (c.state === 'popped') continue;

      ctx.save();

      if (c.state === 'attached') {
        ctx.strokeStyle = '#b48a5a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(c.cordX, c.cordY);
        ctx.lineTo(c.x + Math.sin(c.angle) * 18 * sc, c.y - Math.cos(c.angle) * 18 * sc);
        ctx.stroke();
      }

      ctx.translate(c.x, c.y);
      ctx.scale(sc, sc);
      ctx.rotate(c.angle);

      ctx.strokeStyle = c.state === 'falling' ? '#555' : '#b48a5a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(0, -18);
      ctx.stroke();

      if (c.state === 'falling') {
        ctx.fillStyle = 'rgba(255, 140, 0, 0.45)';
        ctx.beginPath();
        ctx.arc(0, -18, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.arc(0, -18, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#d62828';
      ctx.fillRect(-5.5, -13, 11, 26);

      ctx.fillStyle = '#f7b801';
      ctx.fillRect(-5.5, -13, 11, 4);
      ctx.fillRect(-5.5, 9, 11, 4);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(-3.5, -9, 2, 18);

      ctx.restore();
    }

    const lowestAttached = attached[0];
    if (this.lighting && !this.allIgnited && lowestAttached) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 140, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(lowestAttached.cordX, lowestAttached.cordY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.arc(lowestAttached.cordX, lowestAttached.cordY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.alpha);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    this.particles.draw(ctx);
  }
}
