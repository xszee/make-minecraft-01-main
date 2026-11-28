// The interface layer: it owns the DOM and nothing else. It builds the hotbar once, shows the right
// screen for the mode, and writes the HUD's numbers only when they change, so the block world keeps the
// frame budget. Crystals light up as they are taken; the gravity badge rolls over when G is pressed.
import { BLOCKS, CRYSTALS, HOTBAR, LIVES } from './config.js';
import { MODE } from './game.js';

const SWATCHES = ['linear-gradient(#7ac74f 30%, #8a5a36 31%)', '#7f5636', '#8d94a1', '#6f4a2c'];

const formatTime = (seconds) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export function createHud(handlers) {
  const el = (id) => document.getElementById(id);

  const dom = {
    hud: el('hud'),
    count: el('crystal-count'),
    pips: el('crystal-pips'),
    lives: el('lives'),
    clock: el('clock'),
    gravity: el('gravity'),
    gravityName: el('gravity-name'),
    toast: el('toast'),
    nearest: el('nearest'),
    hotbar: el('hotbar'),
    screens: {
      [MODE.TITLE]: el('title-screen'),
      [MODE.WIN]: el('win-screen'),
      [MODE.OVER]: el('over-screen'),
      [MODE.PAUSED]: el('pause-screen'),
    },
    win: { score: el('win-score'), time: el('win-time'), lives: el('win-lives') },
    over: { crystals: el('over-crystals'), time: el('over-time') },
  };

  const pips = [];
  for (let i = 0; i < CRYSTALS; i += 1) {
    const pip = document.createElement('div');
    pip.className = i % 2 === 1 ? 'pip high' : 'pip';
    dom.pips.append(pip);
    pips.push(pip);
  }

  const slots = HOTBAR.map((id, index) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    const swatch = document.createElement('div');
    swatch.className = 'swatch';
    swatch.style.background = SWATCHES[index % SWATCHES.length];
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = BLOCKS[id].name;
    const key = document.createElement('div');
    key.className = 'key';
    key.textContent = String(index + 1);
    slot.append(swatch, name, key);
    slot.addEventListener('click', () => handlers.onSlot(index));
    dom.hotbar.append(slot);
    return slot;
  });

  el('start-button').addEventListener('click', handlers.onStart);
  el('again-button').addEventListener('click', handlers.onRestart);
  el('retry-button').addEventListener('click', handlers.onRestart);
  el('resume-button').addEventListener('click', handlers.onResume);

  const cache = {};
  let lastGravity = '';
  let lastMessage = '';
  let messageAge = 0;

  function show(snapshot) {
    const mode = snapshot.mode;
    dom.hud.classList.toggle('hidden', !(mode === MODE.PLAY || mode === MODE.PAUSED));
    for (const [name, node] of Object.entries(dom.screens)) node.classList.toggle('hidden', name !== mode);
    if (mode === MODE.WIN) {
      dom.win.score.textContent = String(snapshot.score);
      dom.win.time.textContent = formatTime(snapshot.time);
      dom.win.lives.textContent = String(snapshot.lives);
    }
    if (mode === MODE.OVER) {
      dom.over.crystals.textContent = `${snapshot.collected} / ${CRYSTALS}`;
      dom.over.time.textContent = formatTime(snapshot.time);
    }
    if (mode === MODE.PLAY) sync(snapshot);
  }

  function sync(snapshot) {
    if (cache.count !== snapshot.collected) {
      cache.count = snapshot.collected;
      dom.count.textContent = String(snapshot.collected);
      pips.forEach((pip, index) => pip.classList.toggle('on', index < snapshot.collected));
    }
    if (cache.lives !== snapshot.lives) {
      cache.lives = snapshot.lives;
      let hearts = '';
      for (let i = 0; i < LIVES; i += 1) hearts += i < snapshot.lives ? '♥' : '<span class="lost">♥</span>';
      dom.lives.innerHTML = hearts;
    }
    if (cache.time !== Math.floor(snapshot.time)) {
      cache.time = Math.floor(snapshot.time);
      dom.clock.textContent = formatTime(snapshot.time);
    }
    if (cache.gravity !== snapshot.gravity) {
      cache.gravity = snapshot.gravity;
      const up = snapshot.gravity === 'UP';
      dom.gravityName.textContent = snapshot.gravity;
      dom.gravity.classList.toggle('up', up);
      if (lastGravity && lastGravity !== snapshot.gravity) {
        dom.gravity.classList.remove('pulse');
        void dom.gravity.offsetWidth;
        dom.gravity.classList.add('pulse');
      }
      lastGravity = snapshot.gravity;
    }
    if (cache.slot !== snapshot.slot) {
      cache.slot = snapshot.slot;
      slots.forEach((slot, index) => slot.classList.toggle('selected', index === snapshot.slot));
    }
    if (cache.nearest !== snapshot.nearest) {
      cache.nearest = snapshot.nearest;
      dom.nearest.textContent = snapshot.nearest > 0 ? `nearest crystal ${snapshot.nearest.toFixed(1)}m` : 'crystal hunt complete';
    }
    if (cache.message !== snapshot.message) {
      cache.message = snapshot.message;
      dom.toast.textContent = snapshot.message;
      dom.toast.classList.toggle('show', Boolean(snapshot.message));
    }
  }

  return { show, sync };
}
