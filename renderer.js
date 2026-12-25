// The page: settings and the main loop.
// src/stage.js draws the picture, src/audio.js makes the sound, src/menu.js runs the menu and the keys,
// the fireplaces themselves are in src/themes/.

import { Stage } from './src/stage.js';
import { FireSound } from './src/audio.js';
import { Menu, hint } from './src/menu.js';
import { THEMES } from './src/themes/index.js';
import { SEASONS } from './src/yard/scene.js';
import { WEATHER } from './src/yard/window.js';

const $ = (id) => document.getElementById(id);
// on Android the same page is opened in a WebView, and there is no electron there
const electron = typeof require === 'function' ? require('electron') : null;
// the wrapper (android/) tells us this is a TV: it opens index.html?tv
const android = /Android/.test(navigator.userAgent), tv = new URLSearchParams(location.search).has('tv');
document.body.classList.toggle('android', android); document.body.classList.toggle('tv', tv);

// ---------- settings: they live in localStorage, the key is unchanged ----------
const STATE_KEY = 'fireplace-state-v2';
const state = { theme: 'cottage', season: 'winter', weather: 'snow', mode: 'recorded', volume: 0.6, intensity: 1.0 };
try { Object.assign(state, JSON.parse(localStorage.getItem(STATE_KEY) || '{}')); } catch { /* corrupted: use the defaults */ }
if (!THEMES[state.theme]) state.theme = 'cottage';
if (!SEASONS[state.season]) state.season = 'winter';
if (!WEATHER[state.weather]) state.weather = 'snow';
// up to 1.0.4 a computer started in Live and saved that along with the other settings: only a mode chosen in the menu counts
if (!state.modeChosen) state.mode = 'recorded';
const save = () => localStorage.setItem(STATE_KEY, JSON.stringify(state));

// ---------- safety catch: Live mode can be too much for the graphics driver ----------
// Until the live picture has been on the screen for ten seconds, localStorage holds a mark. If the page starts and
// finds it there (the driver crashed, or there was no picture for a minute), it switches to the recording.
const TRIAL = 'fireplace-live-trial', PATIENCE = 60;
if (state.mode === 'live' && localStorage.getItem(TRIAL)) { state.mode = 'recorded'; save(); hint('Live did not work here, so Recorded is on'); }
localStorage.removeItem(TRIAL);
const live = state.mode === 'live';
let broken = false;
const passed = () => { if (!broken) localStorage.removeItem(TRIAL); };
if (live) { localStorage.setItem(TRIAL, '1'); window.addEventListener('pagehide', passed); }
/** Start over because something went wrong: the mark, if it is still there, stays. */
function restart(delay) { broken = true; setTimeout(() => location.reload(), delay); }

// ---------- picture and sound ----------
let stage = null;
try {
  stage = new Stage($('c'), { recorded: !live, pixels: android ? (tv ? 0.92e6 : 1.4e6) : 3.2e6 });
} catch (error) {
  console.error(error);
  if (live) { state.mode = 'recorded'; save(); location.reload(); }      // the graphics card may still manage the recording
  else $('loading').textContent = 'This fireplace needs WebGL 2, and it is not available here';
}
const sound = new FireSound(state, (power) => stage?.crackle(power));

// live fire runs at up to 60 frames per second, the recording was made at 30: no point in drawing more often
const step = live ? 10 : 30;
let last = performance.now(), patience = live ? PATIENCE : Infinity;
function loop(now) {
  requestAnimationFrame(loop);
  if (now - last < step) return;
  stage.frame((now - last) / 1000, state.intensity);
  // we count frames, not the clock: a minimized window draws nothing, and that is not a failure
  patience -= Math.min(1, (now - last) / 1000);
  if (patience < 0) { patience = Infinity; restart(0); }
  last = now;
}
if (stage) {
  stage.onReady = () => { $('loading').classList.add('gone'); patience = Infinity; setTimeout(passed, 10000); };
  stage.setTheme(state.theme);
  stage.setYard(state.season, state.weather);
  // the graphics card was reset (sleep, driver update) and forgot everything: starting over is simpler
  $('c').addEventListener('webglcontextlost', () => { patience = Infinity; restart(1000); });
  window.addEventListener('resize', () => stage.resize());
  // building the scene takes about a second: let the page show its message first
  requestAnimationFrame(() => requestAnimationFrame(loop));
}

// ---------- menu ----------
const menu = new Menu(state, {
  tv, noLive: !!stage && !stage.canLive,
  fullscreen: electron ? () => electron.ipcRenderer.send('toggle-fullscreen') : null,
  /** A setting was changed: key says which one. */
  change(key) {
    if (key === 'mode') state.modeChosen = true;
    save();
    if (key === 'theme') stage?.setTheme(state.theme);
    if (key === 'season' || key === 'weather') stage?.setYard(state.season, state.weather);
    if (key === 'volume' || key === 'intensity') sound.update();
    if (key === 'mode') { sessionStorage.setItem('menu', 'open'); location.reload(); }   // another mode means another set of shaders: start from a clean slate
  },
});
if (sessionStorage.getItem('menu')) { sessionStorage.removeItem('menu'); menu.open(); }
window.goBack = () => menu.close();      // the Back button on Android: true means there was something to close

// ---------- the sound starts by itself, or on the first click or key if the system does not allow that ----------
sound.start().then((on) => {
  if (on) return;
  hint('Click anywhere to enable sound');
  for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, () => { sound.start(); hint(''); }, { once: true });
});
// a minimized fireplace is silent on a phone and a TV, and keeps crackling on a computer
if (android) document.addEventListener('visibilitychange', () => sound.pause(document.hidden));
// the screen does not turn off while the fireplace is in sight. On Android the wrapper takes care of that; on a computer the
// lock goes away by itself when the window is minimized, so it is taken again every time the window comes back
if (electron) {
  const keepScreenOn = () => { if (!document.hidden) navigator.wakeLock.request('screen').catch(() => { /* hidden again already */ }); };
  document.addEventListener('visibilitychange', keepScreenOn);
  keepScreenOn();
}
if (tv && !localStorage.getItem('fireplace-hello')) { localStorage.setItem('fireplace-hello', '1'); hint('Press OK for settings'); }
