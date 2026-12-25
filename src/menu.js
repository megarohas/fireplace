// Меню: карточки тем, переключатели, ползунки. Управляется мышью, пальцем, клавишами и пультом
// от телевизора. Здесь же всё лишнее прячется с экрана, когда никто ничего не трогает.

import { THEMES } from './themes/index.js';
import { SEASONS } from './yard/scene.js';
import { WEATHER } from './yard/window.js';

const $ = (id) => document.getElementById(id);
const HIDE = 3000, FORGET = 20000;     // через сколько мс прятать кнопку и закрывать забытое меню

const MODES = { live: 'Live', recorded: 'Recorded' };
const MODE_HINTS = {
  live: 'Fire and light are computed on the fly. Needs a decent graphics card.',
  recorded: 'Plays a minute of fire recorded in advance. Easy on any hardware.',
  only: 'Plays a minute of fire recorded in advance. The graphics chip here cannot do Live.',
};

/** Надпись внизу экрана: сама гаснет через несколько секунд. */
export function hint(text) {
  const h = $('hint');
  h.textContent = text; h.className = '';
  void h.offsetWidth;                  // заставляет анимацию начаться заново
  if (text) h.className = 'show';
}

export class Menu {
  /** state — настройки, их меню меняет само; on — { change(какая), fullscreen, tv, noLive }. */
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
    $('c').addEventListener('pointerdown', () => this.close());      // щелчок мимо меню закрывает его
    if (on.fullscreen) $('full').addEventListener('click', on.fullscreen); else document.querySelector('.foot').remove();
    window.addEventListener('keydown', (e) => this.#key(e));
    window.addEventListener('pointerdown', () => this.#wake());
    window.addEventListener('pointermove', (e) => {
      // браузер присылает это событие и сам, когда под неподвижной мышью что-то перерисовалось,
      // а мышь на столе иногда дрожит на точку: считаем движением только настоящее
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
  /** Вернёт true, если было что закрывать. */
  close() {
    const was = this.isOpen;
    this.panel.classList.remove('open');
    if (this.panel.contains(document.activeElement)) document.activeElement.blur();
    if (was) this.#wake();
    return was;
  }

  /** Кнопка, которая ставит настройке key значение value. */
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

  /** Переключатель: несколько кнопок в ряд, нажата одна. */
  #choice(key, options) { for (const [value, label] of Object.entries(options)) this.#button($(key), key, value, label); }

  /** Подсветить выбранное. */
  #mark() {
    for (const b of this.panel.querySelectorAll('[data-key]')) {
      const chosen = this.state[b.dataset.key] === b.dataset.value;
      b.classList.toggle('active', chosen); b.setAttribute('aria-pressed', chosen);
    }
    $('outside').hidden = !THEMES[this.state.theme].window;          // в замке окна нет
    $('modeHint').textContent = MODE_HINTS[this.on.noLive ? 'only' : this.state.mode];
  }

  /** Ползунок в процентах: закрашивает пройденную часть и показывает число. */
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
    // на Маке F11 по умолчанию забирает система, поэтому есть ещё F
    if (this.on.fullscreen && (e.key === 'F11' || (e.code === 'KeyF' && !e.metaKey && !e.ctrlKey && !e.altKey))) { e.preventDefault(); this.on.fullscreen(); }
    if (e.key === 'Escape') this.close();
    if (!this.isOpen) { if (e.key === 'Enter') { e.preventDefault(); this.open(true); } return; }

    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], here = document.activeElement;
    // Enter нажимаем сами: с пульта он иначе срабатывает не на каждом телевизоре
    if (e.key === 'Enter' && here.tagName === 'BUTTON') { e.preventDefault(); if (!e.repeat) here.click(); return; }
    if (!way) return;
    e.preventDefault();
    if (here.type === 'range' && way[0]) { here.value = +here.value + way[0] * 5; here.dispatchEvent(new Event('input')); return; }
    this.#move(here, way);
  }

  /** Стрелка: перейти на ближайшую кнопку в эту сторону. */
  #move(here, [dx, dy]) {
    const all = [...this.panel.querySelectorAll('button, input')].filter((b) => b.offsetParent && !b.disabled), from = here.getBoundingClientRect();
    if (!all.includes(here)) { this.open(true); return; }
    let best = null, least = Infinity;
    for (const b of all) {
      const to = b.getBoundingClientRect();
      // расстояние между краями по ходу стрелки; вбок считаем строже, чтобы не прыгать наискосок
      const ahead = dx ? (dx > 0 ? to.left - from.right : from.left - to.right) : (dy > 0 ? to.top - from.bottom : from.top - to.bottom);
      const aside = dx ? Math.max(0, to.top - from.bottom, from.top - to.bottom) : Math.max(0, to.left - from.right, from.left - to.right);
      const off = dx ? Math.abs(to.top + to.bottom - from.top - from.bottom) : Math.abs(to.left + to.right - from.left - from.right);
      const far = ahead + aside * 4 + off * 0.05;
      if (b !== here && ahead > -4 && far < least) { least = far; best = b; }
    }
    best?.focus();
    best?.scrollIntoView({ block: 'nearest' });
  }

  /** Что-то тронули: показать кнопку и курсор. Тишина — спрятать, остаётся только огонь. */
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
