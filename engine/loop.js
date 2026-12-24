// engine/loop.js
// Frame-rate independent requestAnimationFrame loop + HiDPI canvas sizing helper.

export function createLoop(ctx, _canvas, update, draw) {
  let running = false;
  let rafId = null;
  let lastTime = null;

  function tick(timestamp) {
    if (!running) return;

    if (lastTime === null) lastTime = timestamp;
    // Clamp delta to avoid huge jumps when tab resumes from background
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    const dtScale = dt * 60; // normalized to 60fps = 1.0

    update(timestamp, dt, dtScale);
    draw(ctx, timestamp);

    rafId = requestAnimationFrame(tick);
  }

  return {
    start() {
      if (running) return;
      running = true;
      lastTime = null;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      lastTime = null;
    },
    get isRunning() {
      return running;
    },
  };
}

/**
 * Resize a canvas cleanly for HiDPI displays (capped at 2x for 60fps mobile perf).
 * Returns logical { width, height, dpr } and sets transform so callers draw in CSS pixels.
 */
export function fitCanvas(canvas, wrapper) {
  const width = Math.max(1, wrapper.clientWidth);
  const height = Math.max(1, wrapper.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const targetW = Math.round(width * dpr);
  const targetH = Math.round(height * dpr);

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  return { width, height, dpr, ctx };
}

// Utility: screen shake with optional decaying intensity
export function triggerShake(element, intensity = 6, frames = 5) {
  let count = 0;
  const shakeLoop = () => {
    if (count >= frames) {
      element.style.transform = 'translate(0, 0)';
      return;
    }
    const falloff = 1 - (count / frames) * 0.65;
    const amp = intensity * falloff;
    const dx = (Math.random() - 0.5) * amp;
    const dy = (Math.random() - 0.5) * amp;
    element.style.transform = `translate(${dx}px, ${dy}px)`;
    count++;
    requestAnimationFrame(shakeLoop);
  };
  shakeLoop();
}
