// engine/show.js
// Avurudu / Celebration Show orchestrator:
// Tap anywhere in the sky to launch rockets, or toggle Auto Finale Show.

import { Rocket, BURST_STYLES } from './rocket.js';

export class FireworksShow {
  constructor(canvas, ctx, viewport) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.viewport = viewport || { width: canvas.width, height: canvas.height };
    this.rockets = [];
    this.autoPlaying = false;
    this.nextShotTimer = 0;
    this.salvoStep = 0;
    this.onBurst = null;
  }

  setViewport(width, height) {
    this.viewport.width = width;
    this.viewport.height = height;
    for (let i = 0; i < this.rockets.length; i++) {
      this.rockets[i].setViewport(width, height);
    }
  }

  launchTo(tx, ty, style = 'random') {
    // Cap concurrent rockets for steady 60fps on mobile
    if (this.rockets.length >= 14) return;

    const w = this.viewport.width;
    const h = this.viewport.height;
    const startX = Math.max(30, Math.min(w - 30, tx + (Math.random() - 0.5) * 140));
    const startY = h - 24;

    const r = new Rocket(this.canvas, this.ctx, { width: w, height: h });
    r.reset(startX, startY);
    r.padVisible = false;
    r.onExplode = () => this.onBurst?.();

    const dist = Math.hypot(tx - startX, ty - startY);
    const flightTime = Math.max(0.75, Math.min(1.65, dist / Math.max(260, h * 0.55)));
    r.launch({
      tx,
      ty: Math.max(40, Math.min(h * 0.72, ty)),
      flightTime,
      burstStyle: style,
      useSynthAudio: true,
    });

    this.rockets.push(r);
  }

  toggleAuto() {
    this.autoPlaying = !this.autoPlaying;
    if (this.autoPlaying) {
      this.nextShotTimer = 0.05;
      this.salvoStep = 0;
    }
    return this.autoPlaying;
  }

  clear() {
    this.rockets = [];
    this.autoPlaying = false;
  }

  update(_timestamp, dt = 1 / 60, dtScale = 1) {
    if (this.autoPlaying) {
      this.nextShotTimer -= dt;
      if (this.nextShotTimer <= 0) {
        const w = this.viewport.width;
        const h = this.viewport.height;
        const style = BURST_STYLES[1 + (this.salvoStep % (BURST_STYLES.length - 1))];

        // Alternate single high shots with twin fan salvos
        if (this.salvoStep % 5 === 4) {
          this.launchTo(w * 0.28, h * (0.2 + Math.random() * 0.16), style);
          this.launchTo(w * 0.72, h * (0.2 + Math.random() * 0.16), style);
          this.nextShotTimer = 1.15;
        } else {
          const tx = w * (0.16 + Math.random() * 0.68);
          const ty = h * (0.16 + Math.random() * 0.28);
          this.launchTo(tx, ty, style);
          this.nextShotTimer = 0.45 + Math.random() * 0.5;
        }
        this.salvoStep++;
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.update(dt, dtScale);
      if (r.exploded && !r.active) {
        this.rockets.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    for (let i = 0; i < this.rockets.length; i++) {
      this.rockets[i].draw(ctx);
    }
  }
}
