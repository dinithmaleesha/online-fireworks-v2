# Sri Lankan Fireworks App — Full Project Plan

## Project Overview

An interactive online fireworks experience that digitalizes Sri Lankan fireworks culture.
Users visit a landing page, pick a firework type, and interact with it through fuse burns,
drag flame, or click-and-hold mechanics. Built with Vanilla JS + HTML5 Canvas, hosted on Vercel.

---

## Goals

- Deliver a public-facing, shareable web app within 20 days
- Simulate 4 authentic Sri Lankan firework experiences with real interaction feel
- Support both desktop and mobile (touch) users
- Integrate analytics from day 1 to track usage
- Target 60fps performance on mid-range Android phones

---

## Target Audience

- General public — viral/shareable potential
- Sri Lankan diaspora and locals celebrating occasions (New Year, Vesak, National Day)
- Primary share channels: WhatsApp, Instagram, Twitter/X

---

## Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Rendering | HTML5 Canvas + Vanilla JS | Full particle control, 60fps, zero framework overhead |
| Audio | Web Audio API | No audio files needed, generate all sounds in browser |
| Hosting | Vercel | Push-to-deploy from GitHub, free tier sufficient |
| Analytics | Vercel Analytics | One script tag, zero config, privacy-friendly, free |
| Custom events | Vercel custom events API | Track per-firework usage and interaction mode |
| Styling | Plain CSS | No framework needed for a canvas-first app |

---

## App Structure

### Pages

- `/` — Landing page with firework selector (4 cards)
- `/rocket` — Rocket Firework v1
- `/rocket-v2` — Rocket Firework v2 (cloud depth)
- `/crackers` — Cracker Chain
- `/chakra` — Chakra Ground Wheel

### Navigation

Landing page shows 4 large visual cards, one per firework. Each card has:
- A preview thumbnail / animation loop
- Firework name and short description
- A "Launch" button

---

## File Structure

```
/
├── index.html               ← landing page
├── rocket.html
├── rocket-v2.html
├── crackers.html
├── chakra.html
├── style.css                ← shared styles
├── engine/
│   ├── loop.js              ← requestAnimationFrame game loop
│   ├── particle.js          ← base Particle class
│   ├── rocket.js            ← Rocket firework logic
│   ├── rocket-v2.js         ← Rocket v2 with cloud layers
│   ├── crackers.js          ← Cracker chain logic
│   └── chakra.js            ← Chakra ground wheel logic
├── interactions/
│   ├── fuse.js              ← fuse burn spark animation
│   ├── holdfire.js          ← click & hold charge mechanic
│   └── dragflame.js         ← drag flame to fuse interaction
├── audio/
│   └── sounds.js            ← Web Audio API sound manager
└── analytics/
    └── events.js            ← custom event helpers for Vercel Analytics
```

---

## Firework Specifications

### 1. Rocket Firework (v1)

**Concept:** User lights a fuse on a rocket sitting at the bottom of the screen.
The rocket launches upward with a glowing tail, reaches its peak, then explodes
into a large colorful burst.

**Interaction modes (all three available):**
- **Fuse burn** — click the fuse tip or a button; a spark crawls along an SVG path to the rocket base
- **Click & hold** — hold mouse/touch to charge a power ring; release to fire; longer hold = higher rocket
- **Drag flame** — a draggable torch icon on screen; drag it to the fuse tip to light it

**Animation sequence:**
1. Fuse spark travels from tip to rocket base (~1.2s)
2. Rocket lifts off — moves upward with slight arc
3. Glowing tail particles stream downward behind rocket (warm amber/orange, fast fade)
4. Smoke trail — semi-transparent gray particles, slower fade, linger after rocket passes
5. Rocket reaches peak (configurable height, affected by hold charge)
6. Explosion — 80–120 particles fan outward in all directions
7. Particles follow gravity, fade out over ~1.5s
8. Smoke cloud lingers briefly at burst point

**Particle details:**
- Trail particles: 4–6px, amber/orange/yellow, lifespan ~0.3s
- Smoke particles: 6–10px, gray with low opacity, lifespan ~1.2s
- Burst particles: 3–5px, randomized from a Sri Lankan color palette (gold, red, green, white), lifespan ~1.5s
- All particles affected by gravity constant (suggest `gy = 0.08`)

**Audio (Web Audio API):**
- Fuse hiss: white noise through bandpass filter, low volume, plays during fuse travel
- Whoosh: sine wave sweep from 200Hz → 800Hz over 1s, plays on launch
- Boom: oscillator at 60Hz through gain decay (0.8 → 0 over 0.6s), plays at burst

**Screen shake:** Yes — `transform: translate(Xpx, Ypx)` on canvas wrapper, random offset, 3 frames, on explosion

---

### 2. Rocket Firework v2 (Cloud Depth)

**Concept:** Same as v1 but the rocket passes through a layered night sky with 2D clouds,
creating a realistic depth illusion using 3 stacked canvas layers.

**Everything from v1 applies, plus:**

**Canvas layer stack (CSS `position: absolute`, stacked by z-index):**

| Layer | z-index | Contents | Style |
|---|---|---|---|
| `canvas#bg-clouds` | 0 | Far clouds | 60% opacity, move slowly on parallax |
| `canvas#rocket` | 1 | Rocket, trail, explosion | Full opacity |
| `canvas#fg-clouds` | 2 | Near clouds | 100% opacity, move faster on parallax |

**Cloud rendering:**
- Draw clouds as bezier blob shapes using `ctx.bezierCurveTo()`
- Far layer: darker gray-blue tones (`#1a2a3a`), smaller, higher on canvas
- Near layer: lighter gray (`#2e3e50`), larger, lower on canvas
- Slight horizontal drift animation on both layers (different speeds)

**Depth behavior:**
- Rocket launches through bg clouds layer first (rocket canvas is above bg clouds)
- When rocket passes y-position of a near cloud, near cloud redraws on top → rocket appears behind it
- Achieved by: near cloud canvas has higher z-index than rocket canvas, always

**This creates the illusion:** rocket disappears behind a near cloud, reappears above it,
then disappears behind a far cloud, reappears — realistic atmospheric depth.

---

### 3. Cracker Chain (15 Crackers)

**Concept:** 15 individual crackers bundled together, hanging from the top-center of the screen.
A spark thread dangles below the bundle. User lights the thread — fire travels up, hits the
first cracker, which explodes, then fire jumps to the next cracker via connecting threads,
creating a rapid sequential chain of pops.

**Layout:**
- Crackers arranged as a bundled cluster (overlapping, slight random offsets — like a real tied bunch)
- Bundle hangs from a fixed point at top-center of canvas
- Each cracker is a small red/gold cylinder shape (~12px wide, ~30px tall)
- Connecting spark threads visible between crackers as thin lines

**Interaction:**
- Single interaction: click the spark thread tip at the bottom, or click a "Light" button
- No drag/hold needed for crackers — keep it simple

**Animation sequence:**
1. User clicks thread tip → fire spark appears and crawls upward along the thread (~1.5s)
2. Fire reaches cracker #1 (the lowest / first in path) → **POP**
3. Cracker #1: shakes briefly, emits tight burst of 20–30 small particles + smoke puff, fades out
4. Fire immediately jumps to cracker #2's thread → crawls (~80–120ms) → **POP**
5. Repeat for all 15 crackers — each with slight random delay variation (70–130ms) for realism
6. As chain progresses, popping rate slightly accelerates (feels like real crackers)
7. After all 15 pop, a final larger burst at the bundle position

**Individual cracker pop effect:**
- Tight particle burst: 20–30 particles, radius ~40px, fast fade (~0.5s)
- Colors: red, gold, white sparks
- Smoke puff: 3–5 gray particles drifting upward
- Cracker element itself: shakes (2px random offset, 3 frames) then opacity → 0

**Timing system — important:**
- Do NOT use `setTimeout` in a loop
- Store `nextPopTime` on each cracker object
- Check inside the game loop: `if (Date.now() >= cracker.nextPopTime) triggerPop(cracker)`
- This keeps pops perfectly synced with audio and animation frame

**Audio:**
- Each cracker pop: short noise burst (white noise, 0.05s, high gain → instant decay)
- Slight pitch variation per cracker: randomize oscillator frequency ±20Hz each pop
- Overlap multiple AudioContext nodes — they should stack, not replace each other
- Final burst: same as rocket boom but slightly smaller

---

### 4. Chakra (Spinning Ground Wheel)

**Concept:** A traditional Sri Lankan spinning ground firework. The Chakra sits on the ground,
spins rapidly when lit, shooting sparks outward tangentially. Spin accelerates, peaks,
then decelerates naturally as it burns out.

**Interaction:**
- Fuse burn (same as rocket — spark crawls to center of Chakra)
- Click button as fallback

**Layout:**
- Chakra sits at bottom-center of canvas on a "ground" line
- Drawn as a circular wheel shape with 6–8 spokes
- Small nozzle/tube on the rim that emits sparks (the propulsion point)

**Animation sequence:**
1. Fuse spark travels to Chakra center (~1s)
2. Chakra begins spinning — slow start, accelerates over ~1s
3. Sparks shoot tangentially from the nozzle point on the rim
4. Spin speed peaks at ~800ms rotation period
5. Sparks at peak: bright, long trails, wide fan angle
6. After ~4s, spin decelerates
7. Final sputter — a few last sparks, then Chakra stops
8. Optional: small final pop as it burns out

**Spark rendering:**
- Sparks emit from a single point on the rim (the nozzle)
- Nozzle position rotates with the wheel: `x = cx + r * cos(angle)`, `y = cy + r * sin(angle)`
- Spark velocity = tangential direction + small random spread
- Spark particles: 2–4px, bright white/yellow/orange, short lifespan (0.3–0.5s)
- Spark count scales with spin speed — more sparks at peak rotation
- Sparks affected by gravity, slight arc downward

**Spin physics:**
```
// Pseudo-code
spinAngle += spinSpeed
spinSpeed = lerp(spinSpeed, targetSpeed, 0.05)  // smooth acceleration
targetSpeed transitions: 0 → maxSpeed (acceleration phase) → 0 (deceleration phase)
```

**Ground interaction:**
- Some sparks hit the "ground" line and scatter horizontally
- Ground scatter: on `particle.y >= groundY`, reverse `vy`, reduce `vx` by 0.7

**Audio:**
- Spin-up: rising pitch tone (oscillator frequency ramps from 100Hz → 600Hz over 1s)
- Peak spin: continuous high-frequency buzz (~600Hz, low volume)
- Spin-down: frequency ramps back down
- Final pop: short noise burst

---

## Shared Systems

### Particle Class (engine/particle.js)

```javascript
class Particle {
  constructor({ x, y, vx, vy, color, size, lifespan, gravity = 0.08 }) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.size = size;
    this.lifespan = lifespan;   // total frames alive
    this.age = 0;
    this.gravity = gravity;
  }

  update() {
    this.vy += this.gravity;
    this.x += this.vx;
    this.y += this.vy;
    this.age++;
  }

  get opacity() {
    return 1 - this.age / this.lifespan;
  }

  get isDead() {
    return this.age >= this.lifespan;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
```

### Game Loop (engine/loop.js)

```javascript
// Pattern to follow for every firework page
function gameLoop(timestamp) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Update all active objects
  particles = particles.filter(p => !p.isDead);
  particles.forEach(p => p.update());

  // Draw all active objects
  particles.forEach(p => p.draw(ctx));

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
```

### Sound Manager (audio/sounds.js)

```javascript
const audioCtx = new AudioContext();

function playBoom() {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.frequency.setValueAtTime(60, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.8, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.6);
}

function playFuseHiss(duration) {
  const bufferSize = audioCtx.sampleRate * duration;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const source = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1200;
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(audioCtx.destination);
  source.start();
}

function playCrackerPop(pitchVariation = 0) {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.frequency.setValueAtTime(300 + pitchVariation, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.6, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.08);
}

function playChakraSpin(startFreq, endFreq, duration) {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.frequency.setValueAtTime(startFreq, audioCtx.currentTime);
  osc.frequency.linearRampToValueAtTime(endFreq, audioCtx.currentTime + duration);
  gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}
```

### Analytics Events (analytics/events.js)

```javascript
// Call these at the right moments in each firework

function trackFireworkLaunched(type, interactionMode) {
  // type: 'rocket' | 'rocket-v2' | 'crackers' | 'chakra'
  // interactionMode: 'fuse' | 'hold' | 'drag' | 'button'
  window.va?.track('firework_launched', { type, interactionMode });
}

function trackChainComplete(crackerCount) {
  window.va?.track('cracker_chain_complete', { crackerCount });
}

function trackPageView(firework) {
  window.va?.track('firework_page_view', { firework });
}
```

---

## 20-Day Build Schedule

| Days | Phase | Goal |
|---|---|---|
| 1–4 | Foundation | Repo, Vercel deploy, Canvas game loop, Particle class, Landing page |
| 5–10 | Rocket v1 | Rocket launch, explosion, all 3 interaction modes, audio |
| 11–13 | Rocket v2 | 3-layer canvas, cloud rendering, depth logic |
| 14–16 | Cracker chain | Bundle layout, spark thread, sequential pop timing, audio |
| 17–18 | Chakra | Spin physics, tangential sparks, ground scatter, audio |
| 19–20 | Polish & launch | Screen shake, mobile touch, OG tags, share button, QA, deploy |

---

## Performance Guidelines

- Use **object pooling** for particles — pre-allocate an array, reuse dead particles instead of creating new ones
- Cap total live particles at **500** across all emitters — drop oldest if exceeded
- Use `ctx.globalAlpha` sparingly — batch particles of the same opacity into one `ctx.save/restore` block
- Target **60fps** — if frame time exceeds 16ms, reduce max particle count dynamically
- Test on a **real mid-range Android device** (not just Chrome DevTools mobile emulation)

---

## Screen Shake Implementation

```javascript
function triggerShake(canvas, intensity = 6, frames = 5) {
  let count = 0;
  const shakeLoop = () => {
    if (count >= frames) {
      canvas.style.transform = 'translate(0, 0)';
      return;
    }
    const dx = (Math.random() - 0.5) * intensity;
    const dy = (Math.random() - 0.5) * intensity;
    canvas.style.transform = `translate(${dx}px, ${dy}px)`;
    count++;
    requestAnimationFrame(shakeLoop);
  };
  shakeLoop();
}
```

---

## Launch Checklist

- [ ] All 4 fireworks working on desktop Chrome, Firefox, Safari
- [ ] All 4 fireworks working on real iOS and Android device
- [ ] Touch events working for drag, hold, and fuse interactions
- [ ] Web Audio plays correctly after a user gesture (AudioContext resumed)
- [ ] Vercel Analytics script present on all pages
- [ ] Custom events firing correctly (check Vercel dashboard)
- [ ] OG image set (`og:image`, `og:title`, `og:description`) for WhatsApp/social previews
- [ ] Share button works (Web Share API on mobile, clipboard fallback on desktop)
- [ ] Page loads under 2s on a 4G connection
- [ ] No console errors on any page
- [ ] Tested on real device — not just DevTools emulation

---

## Sri Lankan Color Palette (for burst particles)

```javascript
const SRI_LANKA_COLORS = [
  '#FFD700', // gold
  '#FF4500', // fiery red-orange
  '#FF6347', // tomato red
  '#FFFFFF', // white
  '#00CED1', // dark turquoise (Vesak blue-green)
  '#FF8C00', // dark orange
  '#ADFF2F', // yellow-green spark
  '#FF69B4', // hot pink
];
```

---

## Notes for AI Assistants

- This is a **Vanilla JS + HTML5 Canvas** project. Do not suggest React, Vue, or any JS framework.
- Audio is generated entirely via the **Web Audio API**. Do not suggest audio files or libraries like Howler.js.
- The game loop uses **requestAnimationFrame** — do not use `setInterval` for animation.
- The cracker chain timing uses **game loop timestamp checks**, not `setTimeout` chains.
- Canvas layers for Rocket v2 are **separate `<canvas>` elements** stacked with CSS `position: absolute`.
- All code should be **ES6 modules** (`type="module"` on script tags).
- Target browser support: **Chrome, Firefox, Safari — latest 2 versions only**. No IE, no polyfills needed.
- Hosting is **Vercel** — static site, no server-side code, no API routes needed.
- Analytics is **Vercel Analytics** (`@vercel/analytics`) — not Google Analytics.