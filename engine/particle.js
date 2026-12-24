// engine/particle.js
// Object-pooled, frame-rate independent particle system with batched drawing.

const MAX_POOL_SIZE = 700;

export class Particle {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.gravity = 0.08;
    this.friction = 1;
    this.alpha = 1;
    this.decay = 0.02;
    this.size = 2;
    this.color = '#FFD700';
    this.bounceY = null; // optional ground Y for bounce/scatter
    this.bounceDamp = 0.45;
  }

  init({
    x,
    y,
    vx = 0,
    vy = 0,
    gravity = 0.08,
    friction = 1,
    alpha = 1,
    decay = 0.02,
    size = 2,
    color = '#FFD700',
    bounceY = null,
    bounceDamp = 0.45,
  }) {
    this.active = true;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.gravity = gravity;
    this.friction = friction;
    this.alpha = alpha;
    this.decay = decay;
    this.size = size;
    this.color = color;
    this.bounceY = bounceY;
    this.bounceDamp = bounceDamp;
  }

  update(dtScale) {
    if (!this.active) return;

    if (this.friction !== 1) {
      const f = Math.pow(this.friction, dtScale);
      this.vx *= f;
      this.vy *= f;
    }

    this.vy += this.gravity * dtScale;
    this.x += this.vx * dtScale;
    this.y += this.vy * dtScale;

    if (this.bounceY !== null && this.y >= this.bounceY && this.vy > 0) {
      this.y = this.bounceY;
      this.vy = -this.vy * this.bounceDamp;
      this.vx *= 0.72;
      if (Math.abs(this.vy) < 0.4) {
        this.vy = 0;
      }
    }

    this.alpha -= this.decay * dtScale;
    if (this.alpha <= 0) {
      this.active = false;
    }
  }
}

export class ParticlePool {
  constructor(capacity = MAX_POOL_SIZE) {
    this.capacity = capacity;
    this.pool = Array.from({ length: capacity }, () => new Particle());
    this.activeList = [];
  }

  get count() {
    return this.activeList.length;
  }

  spawn(opts) {
    let p = null;
    for (let i = 0; i < this.capacity; i++) {
      if (!this.pool[i].active) {
        p = this.pool[i];
        break;
      }
    }
    // If pool is saturated, recycle oldest active particle
    if (!p) {
      p = this.activeList.shift();
    }
    p.init(opts);
    this.activeList.push(p);
    return p;
  }

  update(dtScale) {
    let write = 0;
    const list = this.activeList;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.update(dtScale);
      if (p.active) {
        list[write++] = p;
      }
    }
    list.length = write;
  }

  draw(ctx) {
    const list = this.activeList;
    if (list.length === 0) return;

    // Avoid save()/restore() per particle for minimal Canvas2D overhead
    const prevAlpha = ctx.globalAlpha;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      ctx.globalAlpha = p.alpha > 0 ? p.alpha : 0;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = prevAlpha;
  }

  clear() {
    for (let i = 0; i < this.activeList.length; i++) {
      this.activeList[i].active = false;
    }
    this.activeList.length = 0;
  }
}
