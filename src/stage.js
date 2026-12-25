// Сцена целиком: связывает комнату, пламя, искры и сборку кадра.
// renderer.js зовёт отсюда только setTheme(), setYard(), resize(), frame() и crackle().

import * as THREE from 'three';
import { SceneKit } from './scene/kit.js';
import { Room, noiseVolume } from './scene/bake.js';
import { Flames } from './fire/flames.js';
import { Sparks } from './fire/sparks.js';
import { View } from './view/compose.js';
import { Lights } from './view/lights.js';
import { YardWindow } from './yard/window.js';
import { THEMES } from './themes/index.js';
import { FLAME_SIZE, PLANES, FIRE_LIGHTS, BURNERS } from './themes/hearth.js';

const MAX_PIXELS = 3.2e6;     // больше этого не рисуем: на 4K и 5K картинку растянет сам экран
const FIRELIGHT = 60;         // во сколько раз усиливать свет пламени на стенах
const WALL = { x: 3.05, y: 1.95 };   // до каких пор в темах построены стены, м

export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(1);
    const noise = noiseVolume();
    this.room = new Room(this.renderer, noise);
    this.flames = new Flames(this.renderer, noise, FLAME_SIZE);
    this.flames.setBurners(BURNERS);
    for (let i = 0; i < 90; i++) this.flames.update(1 / 60, 1);   // к первому кадру огонь уже горит
    this.sparks = new Sparks();
    this.lights = new Lights(noise);
    this.view = new View(this.renderer, noise);
    this.yard = new YardWindow(this.renderer, noise);
    this.time = 0; this.flash = 0;
    this.fade = 0;              // 0 — темно, 1 — видно
    this.wanted = null;         // тема, которую попросили; соберём, когда картинка погаснет
    this.resizeAt = 0;          // когда пересчитать картинку под новый размер окна
    this.tiles = 2;             // сколько плиток комнаты считаем за кадр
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

  #build(name) {
    const theme = THEMES[name], kit = new SceneKit(theme.seed ?? 7);
    theme.build(kit);
    this.theme = theme;
    this.room.setScene(kit, { planes: PLANES, fire: FIRE_LIGHTS, ...theme.light });
    this.lights.set(kit.sprites);
    this.glass = kit.glass;      // в замке окна нет
    this.#order();
  }

  /** Заказать комнату под текущий размер окна. */
  #order() {
    const { innerWidth: w, innerHeight: h, devicePixelRatio: dpr } = window;
    if (!w || !h || !this.theme) return;
    const scale = Math.min(dpr, Math.sqrt(MAX_PIXELS / (w * h))), v = this.theme.view;
    // на широком экране открываются боковые стены, на узком отъезжаем назад — но не дальше, чем есть стены
    const tall = h / w;
    const hx = Math.min(Math.max(v.half / tall, v.minWidth), (WALL.y - v.center[1]) / tall, WALL.x), hy = hx * tall;
    this.room.start(Math.round(w * scale), Math.round(h * scale), { eye: v.eye, center: v.center, half: [hx, hy], planes: PLANES });
  }

  /** Новая картинка готова: подгоняем под неё холст, пламя и огоньки. */
  #show() {
    const { target: { width, height }, view } = this.room;
    this.renderer.setSize(width, height, false);
    this.view.resize(width, height, view, FLAME_SIZE, this.glass);
    if (this.glass) this.yard.resize(this.view.glass.z * width, this.view.glass.w * height);
    this.sparks.setView(view); this.lights.setView(view);
    this.dark = false;
    this.onReady();
  }

  /** Сколько плиток посчитать: кадр затянулся — берём меньше, есть запас — больше. */
  #pace(seconds) {
    this.tiles = seconds > 1 / 42 ? Math.max(1, this.tiles * 0.7) : Math.min(80, this.tiles * 1.05);
    return Math.round(this.tiles);
  }

  /** Один кадр. seconds — сколько прошло с прошлого, intensity — ползунок силы огня. */
  frame(seconds, intensity) {
    const dt = Math.min(seconds, 0.05);
    if (this.wanted) {
      this.fade = this.room.target ? Math.max(0, this.fade - dt / 0.35) : 0;
      if (this.fade === 0) { this.dark = true; this.resizeAt = 0; this.#build(this.wanted); this.wanted = null; }
    } else if (this.resizeAt && performance.now() > this.resizeAt) { this.resizeAt = 0; this.#order(); }

    if (this.room.work(this.#pace(seconds))) this.#show();
    if (!this.room.target) return;

    this.time += dt;
    this.flash *= Math.exp(-dt * 7);
    this.flames.update(dt, intensity);
    this.sparks.update(dt, intensity);
    if (!this.wanted && !this.dark) this.fade = Math.min(1, this.fade + dt / 1.6);

    if (this.glass) this.yard.render(dt, this.time);

    // искры видны только там, где перед ними нет камня; пока нет чистовика — маска из черновика
    const mask = (this.room.samples ? this.room.target : this.room.draft).textures[1];
    this.sparks.material.uniforms.uMask.value = mask;
    this.lights.material.uniforms.uTime.value = this.time;
    this.view.render({
      room: this.room, flames: this.flames, yard: this.glass && this.yard.ready ? this.yard.texture : null, extras: [this.lights, this.sparks], time: this.time,
      look: {
        fire: FIRELIGHT, embers: 0.75 + 0.35 * Math.min(1.4, intensity), flash: this.flash,
        still: this.theme.light.still, exposure: this.theme.light.exposure, fade: this.fade * this.fade * (3 - 2 * this.fade),
      },
    });
  }
}
