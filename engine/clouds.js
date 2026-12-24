// engine/clouds.js
// Layered night sky clouds for 3-canvas atmospheric depth.

function drawCloudBlob(ctx, cloud) {
  const { x, y, w, h, fill, highlight, opacity } = cloud;
  ctx.save();
  ctx.globalAlpha = opacity;

  // Soft multi-lobe cloud silhouette
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.45, y + h * 0.25);
  ctx.bezierCurveTo(x - w * 0.52, y - h * 0.1, x - w * 0.25, y - h * 0.45, x - w * 0.05, y - h * 0.32);
  ctx.bezierCurveTo(x + w * 0.06, y - h * 0.62, x + w * 0.36, y - h * 0.48, x + w * 0.34, y - h * 0.18);
  ctx.bezierCurveTo(x + w * 0.54, y - h * 0.15, x + w * 0.54, y + h * 0.25, x + w * 0.35, y + h * 0.28);
  ctx.bezierCurveTo(x + w * 0.12, y + h * 0.34, x - w * 0.22, y + h * 0.34, x - w * 0.45, y + h * 0.25);
  ctx.closePath();
  ctx.fill();

  // Subtle moonlight top rim
  ctx.fillStyle = highlight;
  ctx.globalAlpha = opacity * 0.45;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.05, y - h * 0.22, w * 0.24, h * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export class CloudLayer {
  /**
   * @param {Object} opts
   * @param {'far'|'near'} opts.depth
   * @param {number} opts.width
   * @param {number} opts.height
   */
  constructor({ depth, width, height }) {
    this.depth = depth;
    this.width = width;
    this.height = height;
    this.clouds = [];
    this._generate();
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this._generate();
  }

  _generate() {
    const isFar = this.depth === 'far';
    const count = isFar ? 5 : 4;
    const minY = isFar ? 0.12 : 0.28;
    const maxY = isFar ? 0.44 : 0.62;

    this.clouds = Array.from({ length: count }, (_, i) => {
      const w = (isFar ? 130 : 190) + Math.random() * (isFar ? 80 : 110);
      const h = w * (0.36 + Math.random() * 0.1);
      const spacing = (this.width + 260) / count;
      return {
        x: -100 + i * spacing + (Math.random() - 0.5) * 45,
        y: this.height * (minY + Math.random() * (maxY - minY)),
        w,
        h,
        speed: (isFar ? 7 : 15) + Math.random() * (isFar ? 4 : 7),
        opacity: isFar ? 0.62 : 0.94,
        fill: isFar ? '#162338' : '#25354d',
        highlight: isFar ? '#2c4263' : '#415a7d',
      };
    });
  }

  update(dt) {
    const wrapRight = this.width + 180;
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.x += c.speed * dt;
      if (c.x - c.w * 0.6 > wrapRight) {
        c.x = -c.w * 0.6;
      }
    }
  }

  draw(ctx) {
    for (let i = 0; i < this.clouds.length; i++) {
      drawCloudBlob(ctx, this.clouds[i]);
    }
  }
}

export function drawMoon(ctx, width, height) {
  const mx = width * 0.82;
  const my = Math.max(64, height * 0.14);

  ctx.save();
  const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 76);
  halo.addColorStop(0, 'rgba(255, 246, 210, 0.28)');
  halo.addColorStop(0.5, 'rgba(200, 220, 255, 0.08)');
  halo.addColorStop(1, 'rgba(10, 14, 26, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(mx, my, 76, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fdf6d8';
  ctx.beginPath();
  ctx.arc(mx, my, 20, 0, Math.PI * 2);
  ctx.fill();

  // Subtle craters
  ctx.fillStyle = 'rgba(180, 175, 150, 0.25)';
  ctx.beginPath();
  ctx.arc(mx - 6, my - 4, 4, 0, Math.PI * 2);
  ctx.arc(mx + 7, my + 5, 3, 0, Math.PI * 2);
  ctx.arc(mx + 2, my - 8, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
