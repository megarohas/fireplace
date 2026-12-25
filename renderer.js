// Страница: настройки, меню и главный цикл.
// Картинку рисует src/stage.js, звук делает src/audio.js, сами камины — в src/themes/.

import { Stage } from './src/stage.js';
import { FireSound } from './src/audio.js';
import { THEMES } from './src/themes/index.js';

const { ipcRenderer } = require('electron');
const $ = (id) => document.getElementById(id);

// ---------- настройки: живут в localStorage, ключ прежний ----------
const STATE_KEY = 'fireplace-state-v2';
const state = { theme: 'cottage', season: 'winter', weather: 'snow', volume: 0.6, intensity: 1.0 };
try { Object.assign(state, JSON.parse(localStorage.getItem(STATE_KEY) || '{}')); } catch { /* испорчены — берём обычные */ }
if (!THEMES[state.theme]) state.theme = 'cottage';
const save = () => localStorage.setItem(STATE_KEY, JSON.stringify(state));

// ---------- картинка и звук ----------
let stage = null;
try {
  stage = new Stage($('c'));
} catch (error) {
  console.error(error);
  $('loading').textContent = 'This fireplace needs WebGL 2, and it is not available here';
}
const sound = new FireSound(state, (power) => stage?.crackle(power));

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (now - last < 10) return;             // на экранах 120 Гц и быстрее рисуем через кадр
  stage.frame((now - last) / 1000, state.intensity);
  last = now;
}
if (stage) {
  stage.onReady = () => $('loading').classList.add('gone');
  stage.setTheme(state.theme);
  stage.setYard(state.season, state.weather);
  // видеокарта сбросилась (сон, обновление драйвера) и всё забыла: проще начать заново
  $('c').addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 1000));
  // сборка сцены занимает около секунды: сначала даём странице показать надпись
  requestAnimationFrame(() => requestAnimationFrame(loop));
}

// ---------- меню ----------
const panel = $('panel');

for (const [key, theme] of Object.entries(THEMES)) {
  const card = document.createElement('button');
  card.className = 'theme';
  card.dataset.theme = key;
  card.style.backgroundImage = `url("assets/${key}.jpg")`;
  card.innerHTML = `<span>${theme.label}</span>`;
  card.addEventListener('click', () => {
    if (state.theme === key) return;
    state.theme = key;
    save();
    stage?.setTheme(key);
    markTheme();
  });
  $('themes').appendChild(card);
}
function markTheme() {
  for (const card of $('themes').children) card.classList.toggle('active', card.dataset.theme === state.theme);
}
markTheme();

/** Ползунок в процентах: закрашивает пройденную часть и показывает число. */
function slider(id, key) {
  const input = $(id), show = () => {
    input.style.setProperty('--fill', `${(input.value - input.min) / (input.max - input.min) * 100}%`);
    $(`${id}Value`).textContent = `${input.value}%`;
  };
  input.value = Math.round(state[key] * 100);
  input.addEventListener('input', () => { state[key] = input.value / 100; save(); sound.update(); show(); });
  show();
}
slider('vol', 'volume');
slider('intensity', 'intensity');

const fullscreen = () => ipcRenderer.send('toggle-fullscreen');
$('gear').addEventListener('click', () => panel.classList.toggle('open'));
$('full').addEventListener('click', fullscreen);
window.addEventListener('keydown', (e) => {
  // на Маке F11 по умолчанию забирает система, поэтому есть ещё F
  if (e.key === 'F11' || (e.code === 'KeyF' && !e.metaKey && !e.ctrlKey && !e.altKey)) { e.preventDefault(); fullscreen(); }
  if (e.key === 'Escape') panel.classList.remove('open');
});
window.addEventListener('resize', () => stage?.resize());

// звук включается по первому клику или клавише
for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, () => { sound.start(); $('soundhint').classList.add('gone'); });

// мышь не двигают — прячем курсор и шестерёнку, остаётся только огонь
let idle = 0;
function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = setTimeout(() => { if (!panel.classList.contains('open')) document.body.classList.add('idle'); }, 3500);
}
for (const event of ['pointermove', 'pointerdown', 'keydown']) window.addEventListener(event, wake);
wake();
