// Сцена целиком: связывает комнату, пламя, искры, вид за окном и сборку кадра.
// renderer.js зовёт отсюда только setTheme(), setYard(), resize(), frame() и crackle().
//
// Комната и огонь берутся из «источника». Их два, и снаружи они одинаковые:
//   live.js                — всё считается прямо сейчас;
//   recorded/recording.js  — всё снято заранее, для слабых устройств.

import * as THREE from 'three';
import { noiseVolume } from './scene/bake.js';
import { Live } from './live.js';
import { Recording } from './recorded/recording.js';
import { Sparks } from './fire/sparks.js';
import { View } from './view/compose.js';
import { Lights } from './view/lights.js';
import { YardWindow } from './yard/window.js';
import { THEMES } from './themes/index.js';
import { FLAME_SIZE, PLANES } from './themes/hearth.js';

const FIRELIGHT = 60;         // во сколько раз усиливать свет пламени на стенах

export class Stage {
  /** recorded — показывать запись вместо живого огня; pixels — сколько точек рисовать, не больше. */
  constructor(canvas, { recorded = false, pixels = 3.2e6 } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(1);
    const noise = noiseVolume();
    this.canLive = Live.fits(this.renderer);      // если нет, меню не даст выбрать Live
    this.source = recorded ? new Recording(this.renderer) : new Live(this.renderer, noise);
    this.view = new View(this.renderer, noise, recorded);
    this.sparks = new Sparks();
    this.lights = new Lights(noise);
    this.yard = new YardWindow(this.renderer, noise);
    this.pixels = pixels;       // на 4K и 5K картинку до размера экрана растянет сам экран
    this.recorded = recorded;
    this.pace = { frames: 0, time: 0, slow: 0 };
    this.time = 0; this.flash = 0;
    this.fade = 0;              // 0 — темно, 1 — видно
    this.wanted = null;         // тема, которую попросили; соберём, когда картинка погаснет
    this.resizeAt = 0;          // когда пересчитать картинку под новый размер окна
    this.onReady = () => {};    // картинка впервые готова
  }

  /** Сменить тему: огонь гаснет, в темноте собираем новую комнату, потом он разгорается. */
  setTheme(name) { this.wanted = name; }

  /** Что за окном: время года и погода. */
  setYard(season, weather) { this.yard.setWeather(weather); this.yard.setSeason(season).catch((error) => console.error('Двор не загрузился:', error)); }

  /** Окно изменило размер. Пока его тянут мышью, показываем старую картинку. */
  resize() { this.resizeAt = performance.now() + 160; }

  /** Треснуло полено: сноп искр и короткая вспышка углей. power 0..1 */
  crackle(power) { this.sparks.burst(power); this.flash = Math.max(this.flash, 0.35 + power * 0.6); }

  async #build(name) {
    this.building = name;
    const { sprites, glass } = await this.source.load(name);
    if (this.building !== name) return;      // пока собирали, выбрали другую
    this.theme = THEMES[name];
    this.lights.set(sprites);
    this.glass = glass;                      // в замке окна нет
    this.#order();
  }

  /** Заказать комнату под текущий размер окна. */
  #order() {
    const { innerWidth: w, innerHeight: h, devicePixelRatio: dpr } = window;
    if (!w || !h || !this.theme) return;
    const scale = Math.min(dpr, Math.sqrt(this.pixels / (w * h))), v = this.theme.view, wall = this.source.wall;
    // на широком экране открываются боковые стены, на узком отъезжаем назад — но не дальше, чем есть стены
    const tall = h / w;
    const hx = Math.min(Math.max(v.half / tall, v.minWidth), (wall.y - v.center[1]) / tall, wall.x), hy = hx * tall;
    Promise.resolve(this.source.order(Math.round(w * scale), Math.round(h * scale), { eye: v.eye, center: v.center, half: [hx, hy], planes: PLANES }))
      .catch((error) => console.error('Картинка не собралась:', error));
  }

  /** Новая картинка готова: подгоняем под неё холст, пламя и огоньки. */
  #show() {
    const { target: { width, height }, view } = this.source;
    this.renderer.setSize(width, height, false);
    this.view.resize(width, height, view, FLAME_SIZE, this.glass);
    if (this.glass) this.yard.resize(this.view.glass.z * width, this.view.glass.w * height);
    this.sparks.setView(view); this.lights.setView(view);
    this.dark = false;
    this.onReady();
  }

  /**
   * Запись должна идти ровно даже на слабом телевизоре. Раз в три секунды смотрим, сколько кадров
   * успели; два раза подряд меньше 23 в секунду — рисуем меньше точек.
   */
  #keepUp(seconds) {
    const p = this.pace;
    if (document.hidden || seconds > 2 || this.fade < 1) { p.frames = p.time = p.slow = 0; return; }     // свёрнуты или меняем тему: не считается
    p.frames++; p.time += seconds;
    if (p.time < 3) return;
    const rate = p.frames / p.time;
    p.frames = p.time = 0;
    p.slow = rate > 23 ? 0 : p.slow + 1;           // один раз мог помешать кто-то другой
    if (p.slow < 2 || this.pixels < 3e5) return;
    p.slow = 0;
    this.pixels = Math.min(this.pixels, this.source.target.width * this.source.target.height) * 0.62;
    console.log(`Успеваем ${rate.toFixed(0)} кадров в секунду, рисуем мельче: ${(this.pixels / 1e6).toFixed(2)} млн точек`);
    this.#order();
  }

  /** Один кадр. seconds — сколько прошло с прошлого, intensity — ползунок силы огня. */
  frame(seconds, intensity) {
    const dt = Math.min(seconds, 0.05);
    if (this.wanted) {
      this.fade = this.source.ready ? Math.max(0, this.fade - dt / 0.35) : 0;
      if (this.fade === 0) {
        this.dark = true; this.resizeAt = 0;
        this.#build(this.wanted).catch((error) => console.error('Комната не собралась:', error));
        this.wanted = null;
      }
    } else if (this.resizeAt && performance.now() > this.resizeAt) { this.resizeAt = 0; this.#order(); }

    if (this.source.work(seconds)) this.#show();
    if (!this.source.ready) return;

    this.time += dt;
    this.flash *= Math.exp(-dt * 7);
    this.source.update(dt, intensity);
    this.sparks.update(dt, intensity);
    if (!this.wanted && !this.dark) this.fade = Math.min(1, this.fade + dt / 1.6);
    if (this.recorded) this.#keepUp(seconds);
    // на экране телефона, поставленного стоймя, окно за краем: погоду не считаем
    const pane = this.view.glass, yard = this.glass && pane.x + pane.z > 0;
    if (yard) this.yard.render(dt, this.time);

    this.sparks.material.uniforms.uMask.value = this.source.mask;      // искры видны там, где перед ними нет камня
    this.lights.material.uniforms.uTime.value = this.time;
    this.view.render({
      source: this.source, yard: yard && this.yard.ready ? this.yard.texture : null, extras: [this.lights, this.sparks], time: this.time,
      look: {
        fire: FIRELIGHT, embers: 0.75 + 0.35 * Math.min(1.4, intensity), flash: this.flash,
        still: this.theme.light.still, exposure: this.theme.light.exposure, fade: this.fade * this.fade * (3 - 2 * this.fade),
      },
    });
  }
}
