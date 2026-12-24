// scripts/ui.js
// Shared page bootstrap: Vercel analytics, PWA SW, haptics, custom ?msg= wish links, Share & Sound toggle.

import { isMuted, setMuted, toggleMuted, unlockAudio } from '../audio/sounds.js';

let currentWishMessage = '';
let wishRevealed = false;
const SOUND_WARN_KEY = 'fw_sound_warned';
const STATS_KEY = 'fw_local_stats';

const DEFAULT_STATS = () => ({
  total: 0,
  crackersPopped: 0,
  byType: {
    rocket: 0,
    'rocket-v2': 0,
    crackers: 0,
    chakra: 0,
    sparkler: 0,
    fountain: 0,
    'big-cracker': 0,
    show: 0,
  },
});

export function getLocalStats() {
  const base = DEFAULT_STATS();
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      total: Number(parsed.total) || 0,
      crackersPopped: Number(parsed.crackersPopped) || 0,
      byType: { ...base.byType, ...(parsed.byType || {}) },
    };
  } catch {
    return base;
  }
}

function saveLocalStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

export function resetLocalStats() {
  const fresh = DEFAULT_STATS();
  saveLocalStats(fresh);
  window.dispatchEvent(new CustomEvent('fw-stats-updated'));
  return fresh;
}

export function recordLocalStat(name, props = {}) {
  const stats = getLocalStats();
  if (name === 'firework_launched' && props.type) {
    stats.total += 1;
    stats.byType[props.type] = (stats.byType[props.type] || 0) + 1;
    saveLocalStats(stats);
    window.dispatchEvent(new CustomEvent('fw-stats-updated'));
  } else if (name === 'cracker_chain_complete' && props.crackerCount) {
    stats.crackersPopped += Number(props.crackerCount) || 0;
    saveLocalStats(stats);
    window.dispatchEvent(new CustomEvent('fw-stats-updated'));
  }
}

try {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('msg');
  if (raw) {
    currentWishMessage = raw.trim().slice(0, 80);
  }
} catch {
  currentWishMessage = '';
}

export function vibrate(pattern = 25) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported browsers
  }
}

const sentEventKeys = new Set();

export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.1.0';

export function initAnalytics() {
  document.querySelectorAll('[data-app-version]').forEach((el) => {
    el.textContent = `v${APP_VERSION}`;
  });
  const isDev =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isDev) {
    import('@vercel/analytics').then(({ inject }) => inject()).catch(() => {});
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }
  initSoundWarning();
}

export function initSoundWarning() {
  if (isMuted()) return;
  try {
    if (sessionStorage.getItem(SOUND_WARN_KEY) === '1') return;
  } catch {
    // ignore storage errors
  }

  const show = () => {
    if (document.getElementById('sound-warning-modal')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'sound-warning-modal';
    backdrop.className = 'wish-modal-backdrop';

    const card = document.createElement('div');
    card.className = 'wish-modal sound-warning-card';

    const title = document.createElement('h3');
    title.textContent = '🔊 Volume Warning';

    const desc = document.createElement('p');
    desc.textContent =
      'Some fireworks (especially අලි පටස් and රතිඤ්ඤා) have loud punchy booms. Please check your volume before lighting!';

    const actions = document.createElement('div');
    actions.className = 'wish-modal-actions';

    const okBtn = document.createElement('button');
    okBtn.className = 'btn';
    okBtn.type = 'button';
    okBtn.textContent = 'Got it, Keep Sound On';

    const muteBtn = document.createElement('button');
    muteBtn.className = 'btn btn-secondary';
    muteBtn.type = 'button';
    muteBtn.textContent = '🔇 Start Muted';

    const dismiss = () => {
      try {
        sessionStorage.setItem(SOUND_WARN_KEY, '1');
      } catch {}
      backdrop.remove();
    };

    okBtn.addEventListener('click', () => {
      unlockAudio();
      dismiss();
    });

    muteBtn.addEventListener('click', () => {
      setMuted(true);
      window.dispatchEvent(new CustomEvent('fw-mute-sync'));
      dismiss();
    });

    actions.append(okBtn, muteBtn);
    card.append(title, desc, actions);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', show, { once: true });
  } else {
    show();
  }
}

export function trackEvent(name, props = {}) {
  recordLocalStat(name, props);

  try {
    const isDev =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (isDev) return;

    // Deduplicate repetitive per-session events to preserve Vercel Hobby analytics quota
    const key = `${name}:${props.type || props.page || ''}`;
    if (name === 'firework_launched' && sentEventKeys.has(key)) return;
    sentEventKeys.add(key);

    window.va?.('event', { name, data: props });
  } catch {
    // ignore analytics errors
  }
}

const STAT_ITEMS = [
  { key: 'rocket', icon: '🚀', label: 'Rockets' },
  { key: 'rocket-v2', icon: '🌙', label: 'Cloud' },
  { key: 'crackers', icon: '🧨', label: 'Crackers' },
  { key: 'chakra', icon: '🌀', label: 'Chakras' },
  { key: 'sparkler', icon: '✨', label: 'Sparklers' },
  { key: 'fountain', icon: '🌋', label: 'Fountains' },
  { key: 'big-cracker', icon: '💥', label: 'Ali Patas' },
  { key: 'show', icon: '🎆', label: 'Show' },
];

export function initLocalStatsDisplay(containerId = 'local-stats') {
  const container = document.getElementById(containerId);
  if (!container) return;

  const render = () => {
    const stats = getLocalStats();
    container.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'local-stats-head';

    const title = document.createElement('div');
    title.className = 'local-stats-title';
    title.textContent = `🎇 Your Fireworks Lit: ${stats.total}`;
    header.appendChild(title);

    if (stats.total > 0) {
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'local-stats-reset';
      resetBtn.textContent = 'Reset';
      resetBtn.addEventListener('click', () => {
        resetLocalStats();
      });
      header.appendChild(resetBtn);
    }

    container.appendChild(header);

    if (stats.total === 0) {
      const empty = document.createElement('p');
      empty.className = 'local-stats-empty';
      empty.textContent = 'No fireworks lit on this device yet — pick one below and light it up!';
      container.appendChild(empty);
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'local-stats-grid';

    for (let i = 0; i < STAT_ITEMS.length; i++) {
      const item = STAT_ITEMS[i];
      const count = stats.byType[item.key] || 0;
      const chip = document.createElement('div');
      chip.className = `local-stat-chip${count === 0 ? ' is-zero' : ''}`;

      const val = document.createElement('span');
      val.className = 'local-stat-val';
      val.textContent = `${item.icon} ${count}`;

      const lbl = document.createElement('span');
      lbl.className = 'local-stat-lbl';
      lbl.textContent = item.label;

      chip.append(val, lbl);
      grid.appendChild(chip);
    }

    container.appendChild(grid);
  };

  render();
  window.addEventListener('fw-stats-updated', render);
  window.addEventListener('storage', (e) => {
    if (e.key === STATS_KEY) render();
  });
}

let shoutTimers = [];

export function clearBackgroundShouts() {
  for (let i = 0; i < shoutTimers.length; i++) {
    clearTimeout(shoutTimers[i]);
  }
  shoutTimers = [];
  const wrapper = document.getElementById('canvas-wrapper');
  if (!wrapper) return;
  wrapper.querySelectorAll('.bg-shout').forEach((el) => el.remove());
}

const SHOUT_ZONES = [
  { top: [12, 28], side: 'left', x: [5, 18] },
  { top: [12, 28], side: 'right', x: [5, 18] },
  { top: [38, 56], side: 'left', x: [4, 15] },
  { top: [38, 56], side: 'right', x: [4, 15] },
  { top: [64, 80], side: 'left', x: [6, 20] },
  { top: [64, 80], side: 'right', x: [6, 20] },
];

/**
 * Low-probability ambient Sinhala shouts from the background around the screen.
 */
export function maybeShowBackgroundShout(
  probability = 0.3,
  texts = ['දුවපන්!', 'දුවපන්..!', 'දුවපන්.. දුවපන්..', 'දුවපන්!!'],
  minCount = 2,
  maxCount = 4
) {
  if (Math.random() > probability) return;
  const wrapper = document.getElementById('canvas-wrapper');
  if (!wrapper) return;

  clearBackgroundShouts();

  const total = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
  // Shuffle background zones so shouts appear in distinct spots around the screen
  const zones = [...SHOUT_ZONES].sort(() => Math.random() - 0.5).slice(0, total);

  zones.forEach((zone, idx) => {
    const delay = idx * (90 + Math.random() * 110);
    const t = setTimeout(() => {
      if (!document.body.contains(wrapper)) return;
      const el = document.createElement('div');
      el.className = 'bg-shout';
      el.textContent = texts[Math.floor(Math.random() * texts.length)];

      const topPct = zone.top[0] + Math.random() * (zone.top[1] - zone.top[0]);
      const sidePct = zone.x[0] + Math.random() * (zone.x[1] - zone.x[0]);
      const tilt = (Math.random() - 0.5) * 28; // -14deg to +14deg
      const scale = 0.88 + Math.random() * 0.28;

      el.style.top = `${topPct.toFixed(1)}%`;
      el.style[zone.side] = `${sidePct.toFixed(1)}%`;
      el.style.setProperty('--shout-tilt', `${tilt.toFixed(1)}deg`);
      el.style.setProperty('--shout-scale', scale.toFixed(2));

      wrapper.appendChild(el);
      const rmTimer = setTimeout(() => el.remove(), 1750);
      shoutTimers.push(rmTimer);
    }, delay);
    shoutTimers.push(t);
  });
}

export function getWishMessage() {
  return currentWishMessage;
}

export function revealGreeting(customMsg = null) {
  const msg = (customMsg ?? currentWishMessage).trim();
  if (!msg || wishRevealed) return;
  const wrapper = document.getElementById('canvas-wrapper');
  if (!wrapper) return;

  wishRevealed = true;
  const prompt = wrapper.querySelector('.wish-prompt');
  if (prompt) prompt.remove();

  let banner = wrapper.querySelector('.wish-reveal');
  if (!banner) {
    banner = document.createElement('div');
    banner.className = 'wish-reveal';
    wrapper.appendChild(banner);
  }
  banner.textContent = msg;
}

export function resetGreetingState() {
  wishRevealed = false;
  const wrapper = document.getElementById('canvas-wrapper');
  if (!wrapper) return;
  wrapper.querySelector('.wish-reveal')?.remove();
  if (currentWishMessage && !wrapper.querySelector('.wish-prompt')) {
    const prompt = document.createElement('div');
    prompt.className = 'wish-prompt';
    prompt.textContent = '🎁 Light the firework to reveal your wish ✨';
    wrapper.appendChild(prompt);
  }
}

export function initGreetingUI() {
  const wrapper = document.getElementById('canvas-wrapper');
  if (wrapper && currentWishMessage) {
    const prompt = document.createElement('div');
    prompt.className = 'wish-prompt';
    prompt.textContent = '🎁 Light the firework to reveal your wish ✨';
    wrapper.appendChild(prompt);
  }

  const topbar = document.querySelector('.topbar');
  const shareBtn = document.getElementById('share-btn');
  if (!topbar || !shareBtn || document.getElementById('wish-btn')) return;

  const wishBtn = document.createElement('button');
  wishBtn.id = 'wish-btn';
  wishBtn.className = 'icon-btn';
  wishBtn.type = 'button';
  wishBtn.textContent = '🎁';
  wishBtn.title = 'Add a festive wish to share';
  wishBtn.setAttribute('aria-label', 'Add a wish');
  topbar.insertBefore(wishBtn, shareBtn);

  wishBtn.addEventListener('click', () => {
    openWishModal();
  });
}

function openWishModal() {
  if (document.getElementById('wish-modal')) return;

  const overlay = document.createElement('div');
  overlay.id = 'wish-modal';
  overlay.className = 'wish-modal-backdrop';

  const card = document.createElement('div');
  card.className = 'wish-modal';

  const title = document.createElement('h3');
  title.textContent = 'Add a Festive Wish 🎁';

  const desc = document.createElement('p');
  desc.textContent = 'Share this link—your friend lights the firework to reveal your message in the sky.';

  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 80;
  input.placeholder = 'e.g. සුභ අලුත් අවුරුද්දක් වේවා! 🎇';
  input.value = currentWishMessage;

  const actions = document.createElement('div');
  actions.className = 'wish-modal-actions';

  const saveBtn = document.createElement('button');
  saveBtn.className = 'btn';
  saveBtn.type = 'button';
  saveBtn.textContent = 'Save & Preview';

  const clearBtn = document.createElement('button');
  clearBtn.className = 'btn btn-secondary';
  clearBtn.type = 'button';
  clearBtn.textContent = 'Clear';

  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn btn-secondary';
  closeBtn.type = 'button';
  closeBtn.textContent = 'Close';

  actions.append(saveBtn, clearBtn, closeBtn);
  card.append(title, desc, input, actions);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  input.focus();

  const close = () => overlay.remove();

  saveBtn.addEventListener('click', () => {
    currentWishMessage = input.value.trim().slice(0, 80);
    const url = new URL(window.location.href);
    if (currentWishMessage) {
      url.searchParams.set('msg', currentWishMessage);
    } else {
      url.searchParams.delete('msg');
    }
    window.history.replaceState({}, '', url.toString());
    resetGreetingState();
    close();
  });

  clearBtn.addEventListener('click', () => {
    currentWishMessage = '';
    const url = new URL(window.location.href);
    url.searchParams.delete('msg');
    window.history.replaceState({}, '', url.toString());
    document.getElementById('canvas-wrapper')?.querySelector('.wish-prompt')?.remove();
    document.getElementById('canvas-wrapper')?.querySelector('.wish-reveal')?.remove();
    close();
  });

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
}

export function initShareButton(btnId = 'share-btn', confirmId = 'share-confirm') {
  const btn = document.getElementById(btnId);
  const confirm = document.getElementById(confirmId);
  if (!btn || !confirm) return;

  initGreetingUI();

  let timer = null;
  btn.addEventListener('click', async () => {
    const shareUrl = currentWishMessage
      ? `${location.origin}${location.pathname}?msg=${encodeURIComponent(currentWishMessage)}`
      : location.origin + '/index.html';

    const shareData = {
      title: 'ඔන්ලයින් අහස්කූරු',
      text: currentWishMessage
        ? `🎇 ${currentWishMessage}\n\nමේ ලින්ක් එක Open කරලා අහස්කූර පත්තු කරන්න 👇`
        : 'පොඩි කාලේ අහස්කූරු පත්තු කළා මතකද? 🎇\n\nඒ සතුටම දැන් ඩිජිටල් විදිහට! අහස්කූරක් පත්තු කරලා යාළුවන්ටත් යවන්න ❤️👇',
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        confirm.textContent = 'Shared! You are a hero.';
      } else {
        await navigator.clipboard.writeText(shareData.url);
        confirm.textContent = currentWishMessage
          ? 'Wish link copied! Send it to someone ✨'
          : 'Link copied. Now paste it everywhere.';
      }
      trackEvent('app_shared', { page: location.pathname, hasWish: Boolean(currentWishMessage) });
    } catch {
      confirm.textContent = 'Cancelled. We are disappointed but we understand.';
    }

    clearTimeout(timer);
    timer = setTimeout(() => {
      confirm.textContent = '';
    }, 4000);
  });
}

export function initSoundToggle(btnId = 'sound-btn', onMuteChange = null) {
  const btn = document.getElementById(btnId);
  if (!btn) return;

  const render = () => {
    const muted = isMuted();
    btn.textContent = muted ? '🔇' : '🔊';
    btn.setAttribute('aria-pressed', String(muted));
    btn.title = muted ? 'Unmute sound' : 'Mute sound';
  };

  render();
  window.addEventListener('fw-mute-sync', render);
  btn.addEventListener('click', () => {
    const muted = toggleMuted();
    if (!muted) unlockAudio();
    render();
    onMuteChange?.(muted);
  });

  window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
}
