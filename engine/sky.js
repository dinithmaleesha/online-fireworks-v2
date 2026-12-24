// engine/sky.js
// Lightweight twinkling night sky stars cached to logical canvas dimensions.

export class NightSky {
  constructor(width, height, density = 0.00018) {
    this.stars = [];
    this.resize(width, height, density);
  }

  resize(width, height, density = 0.00018) {
    const count = Math.max(24, Math.min(90, Math.round(width * height * density)));
    this.stars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.78,
      r: 0.6 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      speed: 0.0012 + Math.random() * 0.0022,
      baseAlpha: 0.22 + Math.random() * 0.45,
    }));
  }

  draw(ctx, timestamp) {
    if (this.stars.length === 0) return;
    const prevAlpha = ctx.globalAlpha;
    ctx.fillStyle = '#e8f0ff';
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const twinkle = 0.65 + 0.35 * Math.sin(timestamp * s.speed + s.phase);
      ctx.globalAlpha = s.baseAlpha * twinkle;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = prevAlpha;
  }
}
