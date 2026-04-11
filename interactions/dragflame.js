// interactions/dragflame.js
// Drag flame to fuse tip interaction

export class DragFlame {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Object} options
   * @param {number}   options.torchX       - initial torch x position
   * @param {number}   options.torchY       - initial torch y position
   * @param {{x:number,y:number}} options.fuseTarget - fuse tip coordinates
   * @param {number}   options.snapRadius   - pixel radius to trigger ignition
   * @param {Function} options.onIgnite     - called when flame reaches fuse
   */
  constructor(canvas, { torchX, torchY, fuseTarget, snapRadius = 20, onIgnite }) {
    this.canvas = canvas;
    this.torchX = torchX;
    this.torchY = torchY;
    this.fuseTarget = fuseTarget;
    this.snapRadius = snapRadius;
    this.onIgnite = onIgnite;

    this.dragging = false;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.ignited = false;

    this.torchRadius = 18;
    this.flameAngle = 0;

    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp   = this._onUp.bind(this);

    canvas.addEventListener('mousedown',  this._onDown);
    canvas.addEventListener('mousemove',  this._onMove);
    canvas.addEventListener('mouseup',    this._onUp);
    canvas.addEventListener('touchstart', this._onDown, { passive: false });
    canvas.addEventListener('touchmove',  this._onMove, { passive: false });
    canvas.addEventListener('touchend',   this._onUp);
  }

  _getPointer(e) {
    const rect = this.canvas.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return {
      x: src.clientX - rect.left,
      y: src.clientY - rect.top,
    };
  }

  _onDown(e) {
    if (this.ignited) return;
    const { x, y } = this._getPointer(e);
    const dx = x - this.torchX;
    const dy = y - this.torchY;
    if (Math.sqrt(dx * dx + dy * dy) <= this.torchRadius + 10) {
      e.preventDefault?.();
      this.dragging = true;
      this.dragOffsetX = dx;
      this.dragOffsetY = dy;
    }
  }

  _onMove(e) {
    if (!this.dragging) return;
    e.preventDefault?.();
    const { x, y } = this._getPointer(e);
    this.torchX = x - this.dragOffsetX;
    this.torchY = y - this.dragOffsetY;
    this._checkSnap();
  }

  _onUp() {
    this.dragging = false;
  }

  _checkSnap() {
    if (this.ignited) return;
    const dx = this.torchX - this.fuseTarget.x;
    const dy = this.torchY - this.fuseTarget.y;
    if (Math.sqrt(dx * dx + dy * dy) <= this.snapRadius) {
      this.ignited = true;
      this.dragging = false;
      if (this.onIgnite) this.onIgnite();
    }
  }

  update(timestamp) {
    this.flameAngle = timestamp * 0.005; // wobble
  }

  draw(ctx) {
    if (this.ignited) return;

    ctx.save();
    ctx.translate(this.torchX, this.torchY);

    // Torch handle
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(-5, 0, 10, 30);

    // Flame (teardrop wobble)
    const wobble = Math.sin(this.flameAngle) * 3;
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#FFA500';

    // Outer flame
    ctx.fillStyle = 'rgba(255,140,0,0.9)';
    ctx.beginPath();
    ctx.ellipse(wobble * 0.5, -18, 8, 16, wobble * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Inner flame
    ctx.fillStyle = 'rgba(255,255,100,0.95)';
    ctx.beginPath();
    ctx.ellipse(wobble * 0.3, -20, 4, 10, wobble * 0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Hint label (only while not dragging)
    if (!this.dragging) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('drag to fuse', this.torchX, this.torchY + 48);
      ctx.restore();
    }
  }

  destroy() {
    this.canvas.removeEventListener('mousedown',  this._onDown);
    this.canvas.removeEventListener('mousemove',  this._onMove);
    this.canvas.removeEventListener('mouseup',    this._onUp);
    this.canvas.removeEventListener('touchstart', this._onDown);
    this.canvas.removeEventListener('touchmove',  this._onMove);
    this.canvas.removeEventListener('touchend',   this._onUp);
  }
}
