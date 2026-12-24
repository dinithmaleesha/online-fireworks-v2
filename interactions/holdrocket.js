// interactions/holdrocket.js
//
// Behaviour:
//  1. User drags rocket near the torch.
//  2. After ~2s of staying near → sparks start from exhaust (ignition confirmed).
//  3. Sparks burn for ~1.5s then rocket auto-launches.
//  Drop BEFORE sparks → rocket falls, cancelled.
//  Drop AFTER sparks start → rocket falls gently but still launches.

import { ParticlePool } from '../engine/particle.js';
import { playFuseHiss } from '../audio/sounds.js';

const PROXIMITY_MS = 2000;
const SPARK_MS = 1500;
const SNAP_R = 56;
const SPARK_COLS = ['#FFD700', '#FFA500', '#FF6600', '#ffffff'];

export class HoldRocket {
  constructor(canvas, rocket, viewport) {
    this.canvas = canvas;
    this.rocket = rocket;
    this.viewport = viewport || { width: canvas.width, height: canvas.height };

    this.torchX = this.viewport.width / 2;
    this.torchY = this.viewport.height - 44;

    this.dragging = false;
    this.activePointerId = null;
    this._ignited = false;
    this._nearStart = null;
    this._nearProgress = 0;
    this._dropVy = 0;
    this._fuseTimer = null;
    this._hissHandle = null;
    this._flameT = 0;
    this._ox = 0;
    this._oy = 0;
    this._sparkCarry = 0;
    this.sparks = new ParticlePool(180);

    this._down = this._down.bind(this);
    this._move = this._move.bind(this);
    this._up = this._up.bind(this);

    canvas.addEventListener('pointerdown', this._down);
    canvas.addEventListener('pointermove', this._move);
    canvas.addEventListener('pointerup', this._up);
    canvas.addEventListener('pointercancel', this._up);
  }

  setViewport(width, height) {
    this.viewport.width = width;
    this.viewport.height = height;
    this.torchX = width / 2;
    this.torchY = height - 44;
  }

  _ptr(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  _hitRocket(px, py) {
    return (
      Math.abs(px - this.rocket.x) < 28 &&
      py - this.rocket.y > -40 &&
      py - this.rocket.y < 22
    );
  }

  _down(e) {
    if (this._ignited || this.rocket.launched || this.dragging) return;
    const p = this._ptr(e);
    if (this._hitRocket(p.x, p.y)) {
      e.preventDefault();
      this.dragging = true;
      this.activePointerId = e.pointerId;
      this._ox = this.rocket.x - p.x;
      this._oy = this.rocket.y - p.y;
      this.canvas.setPointerCapture?.(e.pointerId);
    }
  }

  _move(e) {
    if (!this.dragging || e.pointerId !== this.activePointerId || this.rocket.launched) return;
    e.preventDefault();
    const p = this._ptr(e);
    this.rocket.x = p.x + this._ox;
    this.rocket.y = p.y + this._oy;
  }

  _up(e) {
    if (!this.dragging || e.pointerId !== this.activePointerId) return;
    this.dragging = false;
    this.activePointerId = null;
    this.canvas.releasePointerCapture?.(e.pointerId);

    if (!this._ignited) {
      this._nearStart = null;
      this._nearProgress = 0;
      this.rocket.dropFall();
    }
  }

  update(timestamp, _dt = 1 / 60, dtScale = 1) {
    this._flameT = timestamp * 0.005;
    this.sparks.update(dtScale);

    if (this.rocket.launched) return;

    const ex = this.rocket.x;
    const ey = this.rocket.y + 12;

    if (this._ignited) {
      this._sparkCarry += 4 * dtScale;
      const count = Math.floor(this._sparkCarry);
      this._sparkCarry -= count;
      for (let i = 0; i < count; i++) {
        this.sparks.spawn({
          x: ex + (Math.random() - 0.5) * 6,
          y: ey,
          vx: (Math.random() - 0.5) * 2.5,
          vy: 1.5 + Math.random() * 2.5,
          gravity: 0.25,
          alpha: 1,
          decay: 0.025 + Math.random() * 0.03,
          size: 1 + Math.random() * 1.5,
          color: SPARK_COLS[Math.floor(Math.random() * SPARK_COLS.length)],
        });
      }

      if (!this.dragging) {
        this._dropVy += 0.12 * dtScale;
        this.rocket.y += this._dropVy * dtScale;
      }
      return;
    }

    if (!this.dragging) return;

    const nearFlame = Math.hypot(ex - this.torchX, ey - this.torchY) < SNAP_R;

    if (nearFlame) {
      if (this._nearStart === null) this._nearStart = timestamp;
      this._nearProgress = Math.min((timestamp - this._nearStart) / PROXIMITY_MS, 1);
      if (this._nearProgress >= 1) {
        this._ignite();
      }
    } else {
      this._nearStart = null;
      this._nearProgress = 0;
    }
  }

  _ignite() {
    this._ignited = true;
    this._nearProgress = 1;
    this.rocket.fused = true;
    this._dropVy = 0;
    this._hissHandle = playFuseHiss(SPARK_MS / 1000);

    this._fuseTimer = setTimeout(() => {
      this._hissHandle?.stop();
      this._hissHandle = null;
      if (!this.rocket.launched) this.rocket.launch();
    }, SPARK_MS);
  }

  draw(ctx) {
    this.sparks.draw(ctx);

    if (this.dragging && this._nearStart !== null && !this._ignited) {
      const ex = this.rocket.x;
      const ey = this.rocket.y + 12;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 200, 0, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this._nearProgress);
      ctx.stroke();
      ctx.restore();
    }

    const tx = this.torchX;
    const ty = this.torchY;
    const w = this._flameT;

    ctx.save();
    ctx.fillStyle = '#6B3A10';
    ctx.fillRect(tx - 4, ty + 12, 8, 36);
    ctx.fillStyle = '#A0522D';
    ctx.fillRect(tx - 8, ty + 4, 16, 12);

    // Fast radial aura
    ctx.fillStyle = 'rgba(255, 110, 0, 0.22)';
    ctx.beginPath();
    ctx.arc(tx + Math.sin(w) * 2, ty - 8, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 110, 0, 0.92)';
    ctx.beginPath();
    ctx.ellipse(tx + Math.sin(w) * 2, ty - 8, 8, 14, Math.sin(w) * 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 230, 60, 0.96)';
    ctx.beginPath();
    ctx.ellipse(tx + Math.sin(w) * 1.5, ty - 10, 4, 9, Math.sin(w) * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (!this._ignited && !this.dragging) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.font = '13px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Grab the rocket and hold its exhaust near the flame', tx, ty - 40);
      ctx.restore();
    }

    if (this._ignited && !this.rocket.launched) {
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 13px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Launching...', tx, ty - 40);
      ctx.restore();
    }
  }

  destroy() {
    clearTimeout(this._fuseTimer);
    this._hissHandle?.stop();
    this._hissHandle = null;
    this.canvas.removeEventListener('pointerdown', this._down);
    this.canvas.removeEventListener('pointermove', this._move);
    this.canvas.removeEventListener('pointerup', this._up);
    this.canvas.removeEventListener('pointercancel', this._up);
  }
}
