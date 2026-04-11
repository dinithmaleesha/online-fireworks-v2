// engine/loop.js
// requestAnimationFrame game loop factory
// Usage: import { createLoop } from './loop.js'
// const loop = createLoop(ctx, canvas, update, draw);
// loop.start();

export function createLoop(ctx, _canvas, update, draw) {
  let running = false;
  let rafId = null;

  function tick(timestamp) {
    if (!running) return;

    // Do NOT clearRect here — let the draw callback own the background.
    // This allows motion blur (rgba fill) or full clear, per page's choice.
    update(timestamp);
    draw(ctx);

    rafId = requestAnimationFrame(tick);
  }

  return {
    start() {
      if (running) return;
      running = true;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    },
    get isRunning() {
      return running;
    },
  };
}

// Utility: screen shake
export function triggerShake(element, intensity = 6, frames = 5) {
  let count = 0;
  const shakeLoop = () => {
    if (count >= frames) {
      element.style.transform = 'translate(0, 0)';
      return;
    }
    const dx = (Math.random() - 0.5) * intensity;
    const dy = (Math.random() - 0.5) * intensity;
    element.style.transform = `translate(${dx}px, ${dy}px)`;
    count++;
    requestAnimationFrame(shakeLoop);
  };
  shakeLoop();
}
