// Страница: настройки и главный цикл.
// Картинку рисует src/stage.js, звук делает src/audio.js, меню и клавиши — src/menu.js,
// сами камины — в src/themes/.

import { Stage } from './src/stage.js';
import { FireSound } from './src/audio.js';
import { Menu, hint } from './src/menu.js';
import { THEMES } from './src/themes/index.js';
import { SEASONS } from './src/yard/scene.js';
import { WEATHER } from './src/yard/window.js';

const $ = (id) => document.getElementById(id);
// на Android та же страница открыта в WebView, и electron там нет
const electron = typeof require === 'function' ? require('electron') : null;
// что это телевизор, сообщает обёртка (android/): она открывает index.html?tv
const android = /Android/.test(navigator.userAgent), tv = new URLSearchParams(location.search).has('tv');
document.body.classList.toggle('android', android); document.body.classList.toggle('tv', tv);

// ---------- настройки: живут в localStorage, ключ прежний ----------
const STATE_KEY = 'fireplace-state-v2';
const state = { theme: 'cottage', season: 'winter', weather: 'snow', mode: android ? 'recorded' : 'live', volume: 0.6, intensity: 1.0 };
try { Object.assign(state, JSON.parse(localStorage.getItem(STATE_KEY) || '{}')); } catch { /* испорчены — берём обычные */ }
if (!THEMES[state.theme]) state.theme = 'cottage';
if (!SEASONS[state.season]) state.season = 'winter';
if (!WEATHER[state.weather]) state.weather = 'snow';
const save = () => localStorage.setItem(STATE_KEY, JSON.stringify(state));

// ---------- предохранитель: живой режим на слабом устройстве может уронить видеокарту ----------
// Пока живой режим разгоняется, в localStorage лежит метка. Если страница погибла, не сняв её,
// следующий запуск включит запись.
const TRIAL = 'fireplace-live-trial';
if (state.mode === 'live' && localStorage.getItem(TRIAL)) { state.mode = 'recorded'; save(); hint('Live picture crashed last time, so Recorded is on'); }
localStorage.removeItem(TRIAL);
const live = state.mode === 'live', passed = () => localStorage.removeItem(TRIAL);
if (live) { localStorage.setItem(TRIAL, '1'); setTimeout(passed, 20000); window.addEventListener('pagehide', passed); }

// ---------- картинка и звук ----------
let stage = null;
try {
  stage = new Stage($('c'), { recorded: !live, pixels: android ? (tv ? 0.92e6 : 1.4e6) : 3.2e6 });
} catch (error) {
  console.error(error);
  if (live) { state.mode = 'recorded'; save(); location.reload(); }      // на запись видеокарты, может быть, хватит
  else $('loading').textContent = 'This fireplace needs WebGL 2, and it is not available here';
}
const sound = new FireSound(state, (power) => stage?.crackle(power));

// живой огонь — до 60 кадров в секунду, запись снята на 30: чаще рисовать незачем
const step = live ? 10 : 30;
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (now - last < step) return;
  stage.frame((now - last) / 1000, state.intensity);
  last = now;
}
if (stage) {
  stage.onReady = () => $('loading').classList.add('gone');
  stage.setTheme(state.theme);
  stage.setYard(state.season, state.weather);
  // видеокарта сбросилась (сон, обновление драйвера) и всё забыла: проще начать заново.
  // Если это случилось сразу после запуска живого режима, метка TRIAL ещё на месте
  $('c').addEventListener('webglcontextlost', () => { window.removeEventListener('pagehide', passed); setTimeout(() => location.reload(), 1000); });
  window.addEventListener('resize', () => stage.resize());
  // сборка сцены занимает около секунды: сначала даём странице показать надпись
  requestAnimationFrame(() => requestAnimationFrame(loop));
}

// ---------- меню ----------
const menu = new Menu(state, {
  tv, noLive: !!stage && !stage.canLive,
  fullscreen: electron ? () => electron.ipcRenderer.send('toggle-fullscreen') : null,
  /** Настройку поменяли: key — какую. */
  change(key) {
    save();
    if (key === 'theme') stage?.setTheme(state.theme);
    if (key === 'season' || key === 'weather') stage?.setYard(state.season, state.weather);
    if (key === 'volume' || key === 'intensity') sound.update();
    if (key === 'mode') { sessionStorage.setItem('menu', 'open'); location.reload(); }   // другой режим — другой набор шейдеров: начинаем с чистого листа
  },
});
if (sessionStorage.getItem('menu')) { sessionStorage.removeItem('menu'); menu.open(); }
window.goBack = () => menu.close();      // кнопка «Назад» на Android: true — было что закрыть

// ---------- звук включается сам, а если система не разрешила — по первому клику или клавише ----------
sound.start().then((on) => {
  if (on) return;
  hint('Click anywhere to enable sound');
  for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, () => { sound.start(); hint(''); }, { once: true });
});
// свёрнутый камин на телефоне и телевизоре молчит, на компьютере продолжает трещать
if (android) document.addEventListener('visibilitychange', () => sound.pause(document.hidden));
if (tv && !localStorage.getItem('fireplace-hello')) { localStorage.setItem('fireplace-hello', '1'); hint('Press OK for settings'); }
