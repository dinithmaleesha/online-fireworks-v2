// interactions/fuse.js
// Fuse burn — spark crawls along a path from tip to firework base

import { playFuseHiss } from '../audio/sounds.js';

export class FuseBurn {
  /**
   * @param {Object} options
   * @param {Array<{x:number,y:number}>} options.path  - waypoints from tip to firework base
   * @param {number} options.duration                  - total fuse travel time in ms
   * @param {Function} options.onComplete              - called when fuse reaches firework
   */
  constructor({ path, duration = 1200, onComplete }) {
    this.path = path;         // array of {x, y} waypoints
    this.duration = duration;
    this.onComplete = onComplete;
    this.progress = 0;        // 0 → 1
    this.active = false;
    this.startTime = null;
    this.done = false;

    // Build cumulative distance lookup for smooth travel
    this._buildDistances();
  }

  _buildDistances() {
    this.segmentLengths = [];
    this.totalLength = 0;
    for (let i = 1; i < this.path.length; i++) {
      const dx = this.path[i].x - this.path[i - 1].x;
      const dy = this.path[i].y - this.path[i - 1].y;
      const len = Math.sqrt(dx * dx + dy * dy);
      this.segmentLengths.push(len);
      this.totalLength += len;
    }
  }

  light() {
    if (this.active || this.done) return;
    this.active = true;
    this.startTime = performance.now();
    playFuseHiss(this.duration / 1000);
  }

  update(timestamp) {
    if (!this.active || this.done) return;

    this.progress = Math.min((timestamp - this.startTime) / this.duration, 1);

    if (this.progress >= 1) {
      this.done = true;
      this.active = false;
      if (this.onComplete) this.onComplete();
    }
  }

  // Returns {x, y} of spark at current progress
  getSparkPosition() {
    const targetDist = this.progress * this.totalLength;
    let accumulated = 0;

    for (let i = 0; i < this.segmentLengths.length; i++) {
      const segLen = this.segmentLengths[i];
      if (accumulated + segLen >= targetDist) {
        const t = (targetDist - accumulated) / segLen;
        return {
          x: this.path[i].x + t * (this.path[i + 1].x - this.path[i].x),
          y: this.path[i].y + t * (this.path[i + 1].y - this.path[i].y),
        };
      }
      accumulated += segLen;
    }

    return this.path[this.path.length - 1];
  }

  draw(ctx) {
    if (!this.active && !this.done) {
      // Draw full fuse in idle state
      this._drawFusePath(ctx, 0, 1, '#8B4513');
      return;
    }

    // Burned portion (dark)
    this._drawFusePath(ctx, 0, this.progress, '#333');
    // Unburned portion
    this._drawFusePath(ctx, this.progress, 1, '#8B4513');

    if (this.active) {
      // Spark glow
      const pos = this.getSparkPosition();
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#FFA500';
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawFusePath(ctx, fromT, toT, color) {
    if (fromT >= toT) return;
    const start = this._posAt(fromT);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);

    // Sample points along the segment
    const steps = 20;
    for (let s = 1; s <= steps; s++) {
      const t = fromT + (toT - fromT) * (s / steps);
      const p = this._posAt(t);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  _posAt(t) {
    const targetDist = t * this.totalLength;
    let accumulated = 0;

    for (let i = 0; i < this.segmentLengths.length; i++) {
      const segLen = this.segmentLengths[i];
      if (accumulated + segLen >= targetDist) {
        const localT = (targetDist - accumulated) / segLen;
        return {
          x: this.path[i].x + localT * (this.path[i + 1].x - this.path[i].x),
          y: this.path[i].y + localT * (this.path[i + 1].y - this.path[i].y),
        };
      }
      accumulated += segLen;
    }
    return this.path[this.path.length - 1];
  }
}
