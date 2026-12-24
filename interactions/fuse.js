// interactions/fuse.js
// Fuse burn — spark crawls along a path from tip to firework base

import { playFuseHiss } from '../audio/sounds.js';

export class FuseBurn {
  /**
   * @param {Object} options
   * @param {Array<{x:number,y:number}>} options.path - waypoints from tip to firework base
   * @param {number} options.duration - total fuse travel time in ms
   * @param {Function} options.onComplete - called when fuse reaches firework
   */
  constructor({ path, duration = 1200, onComplete }) {
    this.path = path;
    this.duration = duration;
    this.onComplete = onComplete;
    this.progress = 0;
    this.active = false;
    this.startTime = null;
    this.done = false;
    this._hissHandle = null;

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
    this.startTime = null;
    this._hissHandle = playFuseHiss(this.duration / 1000);
  }

  update(timestamp) {
    if (!this.active || this.done) return;
    if (this.startTime === null) this.startTime = timestamp;

    this.progress = Math.min((timestamp - this.startTime) / this.duration, 1);

    if (this.progress >= 1) {
      this.done = true;
      this.active = false;
      this._hissHandle?.stop();
      this._hissHandle = null;
      if (this.onComplete) this.onComplete();
    }
  }

  getSparkPosition() {
    return this._posAt(this.progress);
  }

  draw(ctx) {
    if (!this.active && !this.done) {
      this._drawFusePath(ctx, 0, 1, '#8B4513');
      // Subtle tip indicator so users know where to tap
      const tip = this.path[0];
      ctx.save();
      ctx.fillStyle = 'rgba(255, 215, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    this._drawFusePath(ctx, 0, this.progress, '#333');
    this._drawFusePath(ctx, this.progress, 1, '#8B4513');

    if (this.active) {
      const pos = this.getSparkPosition();
      ctx.save();
      // Fast concentric glow (avoids expensive Canvas shadowBlur)
      ctx.fillStyle = 'rgba(255, 140, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawFusePath(ctx, fromT, toT, color) {
    if (fromT >= toT) return;
    const start = this._posAt(fromT);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);

    const steps = 16;
    for (let s = 1; s <= steps; s++) {
      const t = fromT + (toT - fromT) * (s / steps);
      const p = this._posAt(t);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  _posAt(t) {
    if (this.totalLength <= 0) return this.path[0] || { x: 0, y: 0 };
    const targetDist = t * this.totalLength;
    let accumulated = 0;

    for (let i = 0; i < this.segmentLengths.length; i++) {
      const segLen = this.segmentLengths[i];
      if (accumulated + segLen >= targetDist) {
        const localT = segLen > 0 ? (targetDist - accumulated) / segLen : 0;
        return {
          x: this.path[i].x + localT * (this.path[i + 1].x - this.path[i].x),
          y: this.path[i].y + localT * (this.path[i + 1].y - this.path[i].y),
        };
      }
      accumulated += segLen;
    }
    return this.path[this.path.length - 1];
  }

  destroy() {
    this._hissHandle?.stop();
    this._hissHandle = null;
  }
}
