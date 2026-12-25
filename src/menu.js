// The menu: theme cards, switches, sliders. Works with a mouse, a finger, the keys and a TV remote.
// It also hides everything extra from the screen when nobody touches anything.

import { THEMES } from './themes/index.js';
import { SEASONS } from './yard/scene.js';
import { WEATHER } from './yard/window.js';

const $ = (id) => document.getElementById(id);
const HIDE = 3000, FORGET = 20000;     // after how many ms to hide the button and to close a forgotten menu

const MODES = { live: 'Live', recorded: 'Recorded' };
const MODE_HINTS = {
  live: 'Fire and light are computed on the fly. Needs a decent graphics card.',
  recorded: 'Plays a minute of fire recorded in advance. Easy on any hardware.',
  only: 'Plays a minute of fire recorded in advance. The graphics chip here cannot do Live.',
};

/** A line at the bottom of the screen: fades out by itself after a few seconds. */
export function hint(text) {
  const h = $('hint');
  h.textContent = text; h.className = '';
  void h.offsetWidth;                  // makes the animation start over
  if (text) h.className = 'show';
}

export class Menu {
  /** state: the settings, the menu changes them itself; on: { change(which), fullscreen, tv, noLive }. */
  constructor(state, on) {
    this.state = state; this.on = on;
    this.panel = $('panel');

    for (const [key, theme] of Object.entries(THEMES)) {
      const card = this.#button($('themes'), 'theme', key, `<span>${theme.label}</span>`);
      card.className = 'theme';
      card.style.backgroundImage = `url("assets/${key}.jpg")`;
    }
    this.#choice('season', SEASONS);
    this.#choice('weather', WEATHER);
    this.#choice('mode', MODES);
    if (on.noLive) $('mode').querySelector('[data-value=live]').disabled = true;
    this.#slider('vol', 'volume');
    this.#slider('intensity', 'intensity');
    this.#mark();

    $('gear').addEventListener('click', () => (this.isOpen ? this.close() : this.open()));
    $('c').addEventListener('pointerdown', () => this.close());      // a click outside the menu closes it
    if (on.fullscreen) $('full').addEventListener('click', on.fullscreen); else document.querySelector('.foot').remove();
    window.addEventListener('keydown', (e) => this.#key(e));
    window.addEventListener('pointerdown', () => this.#wake());
    window.addEventListener('pointermove', (e) => {
      // the browser also sends this event by itself when something is redrawn under a still mouse,
      // and a mouse on a desk sometimes jitters by a pixel: count only real movement
      if (this.mouse && Math.hypot(e.screenX - this.mouse[0], e.screenY - this.mouse[1]) < 4) return;
      this.mouse = [e.screenX, e.screenY];
      this.#wake();
    });
    this.#wake();
  }

  get isOpen() { return this.panel.classList.contains('open'); }
  open(focus = false) {
    this.panel.classList.add('open');
    hint('');
    if (focus) this.panel.querySelector('.theme.active').focus();
    this.#wake();
  }
  /** Returns true if there was something to close. */
  close() {
    const was = this.isOpen;
    this.panel.classList.remove('open');
    if (this.panel.contains(document.activeElement)) document.activeElement.blur();
    if (was) this.#wake();
    return was;
  }

  /** A button that sets the setting key to value. */
  #button(parent, key, value, html) {
    const b = document.createElement('button');
    b.innerHTML = html; b.dataset.key = key; b.dataset.value = value;
    b.addEventListener('click', () => {
      if (this.state[key] === value) return;
      this.state[key] = value;
      this.#mark();
      this.on.change(key);
    });
    parent.appendChild(b);
    return b;
  }

  /** A switch: several buttons in a row, one of them pressed. */
  #choice(key, options) { for (const [value, label] of Object.entries(options)) this.#button($(key), key, value, label); }

  /** Highlight what is chosen. */
  #mark() {
    for (const b of this.panel.querySelectorAll('[data-key]')) {
      const chosen = this.state[b.dataset.key] === b.dataset.value;
      b.classList.toggle('active', chosen); b.setAttribute('aria-pressed', chosen);
    }
    $('outside').hidden = !THEMES[this.state.theme].window;          // the castle has no window
    $('modeHint').textContent = MODE_HINTS[this.on.noLive ? 'only' : this.state.mode];
  }

  /** A slider in percent: fills the part already passed and shows the number. */
  #slider(id, key) {
    const input = $(id), show = () => {
      input.style.setProperty('--fill', `${(input.value - input.min) / (input.max - input.min) * 100}%`);
      $(`${id}Value`).textContent = `${input.value}%`;
    };
    input.value = Math.round(this.state[key] * 100);
    input.addEventListener('input', () => { this.state[key] = input.value / 100; show(); this.on.change(key); });
    show();
  }

  #key(e) {
    this.#wake();
    // on a Mac the system takes F11 by default, so there is F as well
    if (this.on.fullscreen && (e.key === 'F11' || (e.code === 'KeyF' && !e.metaKey && !e.ctrlKey && !e.altKey))) { e.preventDefault(); this.on.fullscreen(); }
    if (e.key === 'Escape') this.close();
    if (!this.isOpen) { if (e.key === 'Enter') { e.preventDefault(); this.open(true); } return; }

    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], here = document.activeElement;
    // we press Enter ourselves: from a remote it does not work on every TV otherwise
    if (e.key === 'Enter' && here.tagName === 'BUTTON') { e.preventDefault(); if (!e.repeat) here.click(); return; }
    if (!way) return;
    e.preventDefault();
    if (here.type === 'range' && way[0]) { here.value = +here.value + way[0] * 5; here.dispatchEvent(new Event('input')); return; }
    this.#move(here, way);
  }

  /** An arrow key: go to the nearest button in that direction. */
  #move(here, [dx, dy]) {
    const all = [...this.panel.querySelectorAll('button, input')].filter((b) => b.offsetParent && !b.disabled), from = here.getBoundingClientRect();
    if (!all.includes(here)) { this.open(true); return; }
    let best = null, least = Infinity;
    for (const b of all) {
      const to = b.getBoundingClientRect();
      // distance between the edges along the arrow; sideways counts more, so that it does not jump diagonally
      const ahead = dx ? (dx > 0 ? to.left - from.right : from.left - to.right) : (dy > 0 ? to.top - from.bottom : from.top - to.bottom);
      const aside = dx ? Math.max(0, to.top - from.bottom, from.top - to.bottom) : Math.max(0, to.left - from.right, from.left - to.right);
      const off = dx ? Math.abs(to.top + to.bottom - from.top - from.bottom) : Math.abs(to.left + to.right - from.left - from.right);
      const far = ahead + aside * 4 + off * 0.05;
      if (b !== here && ahead > -4 && far < least) { least = far; best = b; }
    }
    best?.focus();
    best?.scrollIntoView({ block: 'nearest' });
  }

  /** Something was touched: show the button and the cursor. Silence: hide them, only the fire remains. */
  #wake() {
    document.body.classList.remove('idle');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.panel.classList.remove('open');
      if (this.panel.contains(document.activeElement)) document.activeElement.blur();
      document.body.classList.add('idle');
    }, this.isOpen ? FORGET : HIDE);
  }
}
