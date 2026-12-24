// interactions/dragflame.js
// Drag flame to fuse tip interaction using unified Pointer Events.
// Supports single `fuseTarget` or dynamic `getTargets()` for multi-firework pages.

export class DragFlame {
  constructor(canvas, { torchX, torchY, fuseTarget = null, getTargets = null, snapRadius = 24, onIgnite }) {
    this.canvas = canvas;
    this.torchX = torchX;
    this.torchY = torchY;
    this.fuseTarget = fuseTarget;
    this.getTargets = getTargets;
    this.snapRadius = snapRadius;
    this.onIgnite = onIgnite;

    this.dragging = false;
    this.activePointerId = null;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.ignited = false;

    this.torchRadius = 22;
    this.flameAngle = 0;

    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);

    canvas.addEventListener('pointerdown', this._onDown);
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerup', this._onUp);
    canvas.addEventListener('pointercancel', this._onUp);
  }

  _hasAvailableTargets() {
    if (this.getTargets) {
      return this.getTargets().length > 0;
    }
    return !this.ignited && Boolean(this.fuseTarget);
  }

  _getPointer(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  _onDown(e) {
    if (!this._hasAvailableTargets() || this.dragging) return;
    const { x, y } = this._getPointer(e);
    const dx = x - this.torchX;
    const dy = y - this.torchY;
    if (Math.hypot(dx, dy) <= this.torchRadius + 14) {
      e.preventDefault();
      this.dragging = true;
      this.activePointerId = e.pointerId;
      this.dragOffsetX = dx;
      this.dragOffsetY = dy;
      this.canvas.setPointerCapture?.(e.pointerId);
    }
  }

  _onMove(e) {
    if (!this.dragging || e.pointerId !== this.activePointerId) return;
    e.preventDefault();
    const { x, y } = this._getPointer(e);
    this.torchX = x - this.dragOffsetX;
    this.torchY = y - this.dragOffsetY;
    this._checkSnap();
  }

  _onUp(e) {
    if (e.pointerId !== this.activePointerId) return;
    this.dragging = false;
    this.activePointerId = null;
    this.canvas.releasePointerCapture?.(e.pointerId);
  }

  _distToTarget(target) {
    const distCenter = Math.hypot(this.torchX - target.x, this.torchY - target.y);
    const distTip = Math.hypot(this.torchX - target.x, this.torchY - 18 - target.y);
    return Math.min(distCenter, distTip);
  }

  _checkSnap() {
    if (this.getTargets) {
      const targets = this.getTargets();
      for (let i = 0; i < targets.length; i++) {
        if (this._distToTarget(targets[i]) <= this.snapRadius) {
          this.onIgnite?.(targets[i]);
          if (this.getTargets().length === 0) {
            this.dragging = false;
            this.activePointerId = null;
          }
          break;
        }
      }
      return;
    }

    if (this.ignited || !this.fuseTarget) return;
    if (this._distToTarget(this.fuseTarget) <= this.snapRadius) {
      this.ignited = true;
      this.dragging = false;
      this.activePointerId = null;
      this.onIgnite?.(this.fuseTarget);
    }
  }

  update(timestamp) {
    this.flameAngle = timestamp * 0.006;
  }

  draw(ctx) {
    if (!this._hasAvailableTargets()) return;

    ctx.save();
    ctx.translate(this.torchX, this.torchY);

    ctx.fillStyle = '#8B4513';
    ctx.fillRect(-5, 0, 10, 30);
    ctx.fillStyle = '#A0522D';
    ctx.fillRect(-7, -2, 14, 6);

    const wobble = Math.sin(this.flameAngle) * 3;

    ctx.fillStyle = 'rgba(255, 140, 0, 0.22)';
    ctx.beginPath();
    ctx.arc(wobble * 0.4, -18, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 140, 0, 0.92)';
    ctx.beginPath();
    ctx.ellipse(wobble * 0.5, -18, 8, 16, wobble * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 120, 0.96)';
    ctx.beginPath();
    ctx.ellipse(wobble * 0.3, -20, 4, 10, wobble * 0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (!this.dragging) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('drag to fuse', this.torchX, this.torchY + 48);
      ctx.restore();
    }
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this._onDown);
    this.canvas.removeEventListener('pointermove', this._onMove);
    this.canvas.removeEventListener('pointerup', this._onUp);
    this.canvas.removeEventListener('pointercancel', this._onUp);
  }
}
