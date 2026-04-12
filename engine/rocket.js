// engine/rocket.js

import { triggerShake } from './loop.js';
import { playWhoosh } from '../audio/sounds.js';

const TRAIL_LEN    = 10;
const FLIGHT_TIME  = 2.8;  // seconds — all paths boom at this time (matches MP3)
const BURST_COLORS = ['#fff7e6', '#fff0b3', '#FFD700', '#FFA500', '#FF6B00', '#FF3D00', '#FF1A00', '#CC1400', '#ff9933', '#ffcc44'];

class BurstParticle {
  constructor(x, y, color) {
    this.x        = x;
    this.y        = y;
    this.speed    = 2 + Math.random() * 10;
    this.angle    = Math.random() * Math.PI * 2;
    this.gravity  = 2;
    this.friction = 0.95;
    this.alpha    = 1;
    this.decay    = 0.02 + Math.random() * 0.03;
    this.size     = 1.6;
    this.color    = color;
  }
  get isDead() { return this.alpha <= 0; }
  update() {
    this.speed *= this.friction;
    this.x += Math.cos(this.angle) * this.speed * 0.9;
    this.y += Math.sin(this.angle) * this.speed * 0.9 + this.gravity;
    this.alpha -= this.decay;
  }
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.restore();
  }
}

// Small sparks emitted from exhaust during flight
class TrailSpark {
  constructor(x, y, angle) {
    // emit backward (opposite to travel direction)
    const spread = (Math.random() - 0.5) * 1.2;
    const spd    = 1.5 + Math.random() * 2.5;
    this.x     = x;
    this.y     = y;
    this.vx    = Math.cos(angle + Math.PI + spread) * spd;
    this.vy    = Math.sin(angle + Math.PI + spread) * spd;
    this.alpha = 0.9 + Math.random() * 0.1;
    this.decay = 0.06 + Math.random() * 0.06;
    this.size  = 1.2 + Math.random() * 1.4;
    this.color = ['#FFD700', '#FFA500', '#FF6600', 'white'][Math.floor(Math.random() * 4)];
  }
  get isDead() { return this.alpha <= 0; }
  update() {
    this.vy   += 0.12;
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

export class Rocket {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx    = ctx;
    this.reset();
  }

  // startX / startY let callers place the rocket anywhere (e.g. mode 3)
  reset(startX, startY) {
    this.x          = startX ?? this.canvas.width / 2;
    this.y          = startY ?? this.canvas.height - 60;
    this.tx         = 0;
    this.ty         = 0;
    this.speed      = 0;
    this.angle      = 0;
    this.elapsed    = 0;
    this.motionType = 0;
    this.trail      = [];
    this.particles  = [];
    this.launched   = false;
    this.exploded   = false;
    this.active     = false;
    this.dropping    = false;   // true when falling after pre-fuse drop
    this.dropVy      = 0;
    this.droppedDone = false;  // set true when drop-fall exits canvas
    this.fused       = false;  // true while waiting to auto-launch (mode 3)
    this.padVisible  = true;   // false in mode 3 (no launch pad)
  }

  // Called when rocket is dropped before ignition — falls off screen, no launch
  dropFall() {
    this.dropping = true;
    this.active   = true;
    this.dropVy   = 1;
  }

  launch() {
    if (this.launched) return;
    this.launched = true;
    this.active   = true;
    this.dropping = false;
    this.fused    = false;

    // Totally random target — full width, always clearly above rocket
    this.tx = this.canvas.width  * (0.1 + Math.random() * 0.8);
    this.ty = Math.max(40, this.y - this.canvas.height * (0.55 + Math.random() * 0.25));

    const dist        = Math.hypot(this.tx - this.x, this.ty - this.y);
    this.totalDist    = dist;
    this.speed        = dist / FLIGHT_TIME;
    this.angle        = Math.atan2(this.ty - this.y, this.tx - this.x);
    this.currentAngle = this.angle;   // updated live each frame for body rotation
    this.elapsed      = 0;
    this.motionType   = Math.floor(Math.random() * 6);
    this._loopAngle   = this.angle;
    this._weirdVx     = 0;
    this._weirdVy     = 0;
    this._orbitR      = 0;    // for circle orbit path

    playWhoosh();
  }

  update() {
    if (!this.active) return;

    // Falling without launch (dropped before fuse)
    if (this.dropping) {
      this.dropVy += 0.35;
      this.y      += this.dropVy;
      if (this.y > this.canvas.height + 80) {
        this.active      = false;
        this.dropping    = false;
        this.droppedDone = true;
      }
      return;
    }

    if (!this.exploded) {
      this.trail.push([this.x, this.y]);
      if (this.trail.length > TRAIL_LEN) this.trail.shift();

      const delta = 1 / 60;
      this.elapsed += delta;
      const progress = Math.min(this.elapsed / FLIGHT_TIME, 1);

      let vx = 0, vy = 0;
      switch (this.motionType) {
        case 0: // straight
          vx = Math.cos(this.angle) * this.speed * delta;
          vy = Math.sin(this.angle) * this.speed * delta;
          break;
        case 1: // gentle arc
          vx = Math.cos(this.angle + Math.sin(this.elapsed * 2) * 0.3) * this.speed * delta;
          vy = Math.sin(this.angle + Math.sin(this.elapsed * 2) * 0.3) * this.speed * delta;
          break;
        case 2: // wiggle
          vx = Math.cos(this.angle) * this.speed * delta + Math.sin(this.elapsed * 10) * 0.5;
          vy = Math.sin(this.angle) * this.speed * delta + Math.cos(this.elapsed * 10) * 0.5;
          break;
        case 3: { // orbit loop — spirals up then orbits near the top
          // Pull toward orbit center (tx, ty) while spinning
          this._loopAngle += 2.2 * delta;
          const targetR = 80;
          if (this._orbitR < targetR) this._orbitR += 120 * delta;
          const orbitX = this.tx + Math.cos(this._loopAngle) * this._orbitR;
          const orbitY = this.ty + Math.sin(this._loopAngle) * this._orbitR * 0.45;
          const pullX  = (orbitX - this.x) * 4.5 * delta;
          const pullY  = (orbitY - this.y) * 4.5 * delta;
          vx = pullX;
          vy = pullY;
          break;
        }
        case 4: { // chaotic — jitter upper screen only
          this._weirdVx += (Math.random() - 0.5) * 4;
          this._weirdVy += (Math.random() - 0.5) * 4;
          this._weirdVx  = Math.max(-5, Math.min(5, this._weirdVx));
          this._weirdVy  = Math.max(-5, Math.min(5, this._weirdVy));
          // keep it in upper 40% of screen
          if (this.y > this.canvas.height * 0.42) this._weirdVy -= 3;
          vx = Math.cos(this.angle) * this.speed * delta + this._weirdVx * delta;
          vy = Math.sin(this.angle) * this.speed * delta + this._weirdVy * delta;
          break;
        }
        case 5: { // U-turn — goes up then reverses back down
          const dir = Math.cos(progress * Math.PI); // +1 → 0 → -1 → ...
          vx = Math.cos(this.angle) * this.speed * delta * dir;
          vy = Math.sin(this.angle) * this.speed * delta * dir;
          break;
        }
      }

      this.x = Math.max(10, Math.min(this.canvas.width - 10, this.x + vx));
      this.y += vy;

      // Track live direction for body rotation
      if (vx !== 0 || vy !== 0) this.currentAngle = Math.atan2(vy, vx);

      // Trail sparks
      for (let i = 0; i < 7; i++) {
        this.particles.push(new TrailSpark(this.x, this.y, this.currentAngle));
      }

      // All paths explode at exactly FLIGHT_TIME (matches MP3)
      if (this.elapsed >= FLIGHT_TIME) {
        this._explode();
      }
    }

    this.particles = this.particles.filter(p => !p.isDead);
    this.particles.forEach(p => p.update());

    if (this.exploded && this.particles.length === 0) {
      this.active = false;
    }
  }

  _explode() {
    this.exploded = true;
    triggerShake(this.canvas.parentElement || this.canvas);

    // Scale matches rocket body — fewer particles at boom (end of flight)
    const progress = Math.min(this.elapsed / FLIGHT_TIME, 1);
    const scale    = Math.max(0.25, 1 - progress * 0.75);
    const count    = Math.round(200 + 150 * scale); // ~237 – 350

    for (let i = 0; i < count; i++) {
      const color = BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)];
      this.particles.push(new BurstParticle(this.x, this.y, color));
    }
  }

  draw(ctx) {
    this.particles.forEach(p => p.draw(ctx));
    if (this.exploded) return;

    // In flight — streak trail + rocket body rotated toward target
    if (this.launched) {
      // Trail
      if (this.trail.length >= 2) {
        ctx.save();
        const trailColors = ['yellow', 'orange', 'white'];
        ctx.strokeStyle = trailColors[Math.floor(Math.random() * trailColors.length)];
        ctx.lineWidth   = 2;
        ctx.beginPath();
        ctx.moveTo(this.trail[0][0], this.trail[0][1]);
        for (let i = 1; i < this.trail.length; i++) {
          ctx.lineTo(this.trail[i][0], this.trail[i][1]);
        }
        ctx.lineTo(this.x, this.y);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.restore();
      }

      // Rocket body — rotated, shrinks gradually from launch to boom
      const progress  = Math.min(this.elapsed / FLIGHT_TIME, 1);
      const scale     = 1 - progress * 0.75; // 100% at launch → 25% at boom
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.currentAngle + Math.PI / 2);
      ctx.scale(scale, scale);

      ctx.fillStyle = '#c0392b';
      ctx.fillRect(-4, -12, 8, 24);

      ctx.fillStyle = '#FF6347';
      ctx.beginPath();
      ctx.moveTo(0, -24); ctx.lineTo(-4, -12); ctx.lineTo(4, -12);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#e74c3c';
      ctx.beginPath();
      ctx.moveTo(-4, 4); ctx.lineTo(-10, 12); ctx.lineTo(-4, 12);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, 4); ctx.lineTo(10, 12); ctx.lineTo(4, 12);
      ctx.closePath(); ctx.fill();

      ctx.restore();
      return;
    }

    // Idle / being dragged / fused-waiting
    const rx = this.x;
    const ry = this.y;

    ctx.save();

    // Launch pad (modes 1 & 2 only)
    if (this.padVisible && !this.dropping) {
      const padBaseY = ry + 28;
      ctx.fillStyle = '#3a3a4a';
      ctx.fillRect(rx - 24, padBaseY,      48, 8);
      ctx.fillRect(rx - 18, padBaseY - 12,  6, 12);
      ctx.fillRect(rx + 12, padBaseY - 12,  6, 12);
      ctx.fillStyle = '#555566';
      ctx.fillRect(rx - 3,  ry + 8,         6, 20);
    }

    // Rocket body — plain, no glow
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(rx - 4, ry - 12, 8, 24);

    // Nose
    ctx.fillStyle = '#FF6347';
    ctx.beginPath();
    ctx.moveTo(rx,     ry - 24);
    ctx.lineTo(rx - 4, ry - 12);
    ctx.lineTo(rx + 4, ry - 12);
    ctx.closePath();
    ctx.fill();

    // Fins
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.moveTo(rx - 4, ry + 4); ctx.lineTo(rx - 12, ry + 12); ctx.lineTo(rx - 4, ry + 12);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rx + 4, ry + 4); ctx.lineTo(rx + 12, ry + 12); ctx.lineTo(rx + 4, ry + 12);
    ctx.closePath(); ctx.fill();

    // Exhaust — small dot, bright yellow only when fused
    ctx.beginPath();
    ctx.arc(rx, ry + 12, 3, 0, Math.PI * 2);
    ctx.fillStyle = this.fused ? '#FFD700' : '#888';
    ctx.fill();

    ctx.restore();
  }
}
