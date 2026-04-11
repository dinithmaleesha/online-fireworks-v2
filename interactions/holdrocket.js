// interactions/holdrocket.js
//
// Behaviour:
//  1. User drags rocket near the torch.
//  2. After ~2s of staying near → sparks start from exhaust (ignition confirmed).
//  3. Sparks burn for ~1.5s then rocket auto-launches.
//  Drop BEFORE sparks → rocket falls, cancelled.
//  Drop AFTER sparks start → rocket falls gently but still launches.

const PROXIMITY_MS = 2000;  // hold near flame before ignition
const SPARK_MS     = 1500;  // sparks burn before launch
const SNAP_R       = 56;    // px radius around flame tip
const SPARK_COLS   = ['#FFD700', '#FFA500', '#FF6600', '#ffffff'];

class FuseSpark {
  constructor(x, y) {
    this.x     = x + (Math.random() - 0.5) * 6;
    this.y     = y;
    this.vx    = (Math.random() - 0.5) * 2.5;
    this.vy    = 1.5 + Math.random() * 2.5;   // downward
    this.alpha = 1;
    this.decay = 0.025 + Math.random() * 0.03;
    this.size  = 1 + Math.random() * 1.5;
    this.color = SPARK_COLS[Math.floor(Math.random() * SPARK_COLS.length)];
  }
  get isDead() { return this.alpha <= 0; }
  update() {
    this.vy   += 0.25;
    this.x    += this.vx;
    this.y    += this.vy;
    this.alpha -= this.decay;
  }
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle   = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class HoldRocket {
  constructor(canvas, rocket) {
    this.canvas  = canvas;
    this.rocket  = rocket;

    this.torchX = canvas.width  / 2;
    this.torchY = canvas.height - 44;

    this.dragging   = false;
    this._ignited   = false;
    this._nearStart = null;  // timestamp when exhaust first entered flame zone
    this._dropVy    = 0;     // gentle gravity after ignited-drop
    this._fuseTimer = null;
    this._flameT    = 0;
    this._ox = 0;
    this._oy = 0;
    this.sparks = [];

    this._down = this._down.bind(this);
    this._move = this._move.bind(this);
    this._up   = this._up.bind(this);

    canvas.addEventListener('mousedown',  this._down);
    canvas.addEventListener('mousemove',  this._move);
    canvas.addEventListener('mouseup',    this._up);
    canvas.addEventListener('touchstart', this._down, { passive: false });
    canvas.addEventListener('touchmove',  this._move, { passive: false });
    canvas.addEventListener('touchend',   this._up);
  }

  _ptr(e) {
    const r = this.canvas.getBoundingClientRect();
    const s = e.touches ? e.touches[0] : e;
    return { x: s.clientX - r.left, y: s.clientY - r.top };
  }

  _hitRocket(px, py) {
    return Math.abs(px - this.rocket.x) < 24 &&
           (py - this.rocket.y) > -36 &&
           (py - this.rocket.y) <  18;
  }

  _down(e) {
    if (this._ignited || this.rocket.launched) return;
    e.preventDefault?.();
    const p = this._ptr(e);
    if (this._hitRocket(p.x, p.y)) {
      this.dragging = true;
      this._ox = this.rocket.x - p.x;
      this._oy = this.rocket.y - p.y;
    }
  }

  _move(e) {
    if (!this.dragging || this.rocket.launched) return;
    e.preventDefault?.();
    const p = this._ptr(e);
    this.rocket.x = p.x + this._ox;
    this.rocket.y = p.y + this._oy;
  }

  _up() {
    if (!this.dragging) return;
    this.dragging = false;

    if (!this._ignited) {
      // Dropped before ignition — cancel
      this._nearStart = null;
      this.rocket.dropFall();
    }
    // Dropped after ignition — gentle fall handled in update(), launch still fires
  }

  update(timestamp) {
    this._flameT = timestamp * 0.005;

    this.sparks = this.sparks.filter(s => !s.isDead);
    this.sparks.forEach(s => s.update());

    if (this.rocket.launched) return;

    const ex = this.rocket.x;
    const ey = this.rocket.y + 12;  // exhaust position

    // ── After ignition ─────────────────────────────────────────
    if (this._ignited) {
      // Sparks always fall from exhaust until launch
      for (let i = 0; i < 4; i++) this.sparks.push(new FuseSpark(ex, ey));

      // If user dropped, apply gentle gravity so rocket drifts down
      if (!this.dragging) {
        this._dropVy    += 0.12;
        this.rocket.y   += this._dropVy;
      }
      return;
    }

    // ── Proximity check while dragging ─────────────────────────
    if (!this.dragging) return;

    const nearFlame = Math.hypot(ex - this.torchX, ey - this.torchY) < SNAP_R;

    if (nearFlame) {
      if (!this._nearStart) this._nearStart = timestamp;

      const progress = Math.min((timestamp - this._nearStart) / PROXIMITY_MS, 1);

      if (progress >= 1) {
        this._ignite();
      }
    } else {
      // Moved away — reset timer
      this._nearStart = null;
    }
  }

  _ignite() {
    this._ignited     = true;
    this.rocket.fused = true;  // exhaust dot turns yellow
    this._dropVy      = 0;

    this._fuseTimer = setTimeout(() => {
      if (!this.rocket.launched) this.rocket.launch();
    }, SPARK_MS);
  }

  draw(ctx) {
    // Sparks drawn behind everything else
    this.sparks.forEach(s => s.draw(ctx));

    // Progress arc around exhaust (only while dragging, not yet ignited)
    if (this.dragging && this._nearStart && !this._ignited) {
      const elapsed  = performance.now() - this._nearStart;
      const progress = Math.min(elapsed / PROXIMITY_MS, 1);
      const ex = this.rocket.x;
      const ey = this.rocket.y + 12;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 200, 0, 0.8)`;
      ctx.lineWidth   = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
      ctx.restore();
    }

    // Torch
    const tx = this.torchX;
    const ty = this.torchY;
    const w  = this._flameT;

    ctx.save();
    ctx.fillStyle = '#6B3A10';
    ctx.fillRect(tx - 4, ty + 12, 8, 36);
    ctx.fillStyle = '#A0522D';
    ctx.fillRect(tx - 8, ty + 4, 16, 12);

    ctx.shadowBlur  = 24;
    ctx.shadowColor = '#FF6600';
    ctx.fillStyle   = 'rgba(255, 110, 0, 0.9)';
    ctx.beginPath();
    ctx.ellipse(tx + Math.sin(w) * 2, ty - 8, 8, 14, Math.sin(w) * 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur  = 12;
    ctx.shadowColor = '#FFD700';
    ctx.fillStyle   = 'rgba(255, 230, 60, 0.95)';
    ctx.beginPath();
    ctx.ellipse(tx + Math.sin(w) * 1.5, ty - 10, 4, 9, Math.sin(w) * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hints
    if (!this._ignited && !this.dragging) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle   = '#ffffff';
      ctx.font        = '13px system-ui, sans-serif';
      ctx.textAlign   = 'center';
      ctx.fillText('Grab the rocket and hold its exhaust near the flame', tx, ty - 40);
      ctx.restore();
    }

    if (this._ignited && !this.rocket.launched) {
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.fillStyle   = '#FFD700';
      ctx.font        = 'bold 13px system-ui, sans-serif';
      ctx.textAlign   = 'center';
      ctx.fillText('Launching...', tx, ty - 40);
      ctx.restore();
    }
  }

  destroy() {
    clearTimeout(this._fuseTimer);
    this.canvas.removeEventListener('mousedown',  this._down);
    this.canvas.removeEventListener('mousemove',  this._move);
    this.canvas.removeEventListener('mouseup',    this._up);
    this.canvas.removeEventListener('touchstart', this._down);
    this.canvas.removeEventListener('touchmove',  this._move);
    this.canvas.removeEventListener('touchend',   this._up);
  }
}
