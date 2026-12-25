// The whole scene: ties together the room, the flames, the sparks, the view outside and the final frame.
// renderer.js only calls setTheme(), setYard(), resize(), frame() and crackle() from here.
//
// The room and the fire come from a "source". There are two, and they look the same from outside:
//   recorded/recording.js  — everything was recorded in advance: this is what a new user sees, it runs on anything;
//   live.js                — everything is computed right now: an option in the menu, for a decent graphics card.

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

const FIRELIGHT = 60;         // how many times to amplify the light of the flames on the walls

export class Stage {
  /** recorded: show the recording instead of live fire; pixels: draw no more pixels than this. */
  constructor(canvas, { recorded = false, pixels = 3.2e6 } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(1);
    const noise = noiseVolume();
    this.canLive = Live.fits(this.renderer);      // if not, the menu will not let you choose Live
    this.source = recorded ? new Recording(this.renderer) : new Live(this.renderer, noise);
    this.view = new View(this.renderer, noise, recorded);
    this.sparks = new Sparks();
    this.lights = new Lights(noise);
    this.yard = new YardWindow(this.renderer, noise);
    this.pixels = pixels;       // on 4K and 5K the screen itself stretches the picture to its size
    this.recorded = recorded;
    this.pace = { frames: 0, time: 0, slow: 0 };
    this.time = 0; this.flash = 0;
    this.fade = 0;              // 0: dark, 1: visible
    this.wanted = null;         // the requested theme; it gets built once the picture has faded out
    this.resizeAt = 0;          // when to recompute the picture for the new window size
    this.onReady = () => {};    // the picture is ready for the first time
  }

  /** Change the theme: the fire dies down, the new room is built in the dark, then the fire flares up. */
  setTheme(name) { this.wanted = name; }

  /** What is outside the window: the season and the weather. */
  setYard(season, weather) { this.yard.setWeather(weather); this.yard.setSeason(season).catch((error) => console.error('The yard failed to load:', error)); }

  /** The window changed its size. While it is being dragged, the old picture stays. */
  resize() { this.resizeAt = performance.now() + 160; }

  /** A log cracked: a burst of sparks and a brief flash of the embers. power 0..1 */
  crackle(power) { this.sparks.burst(power); this.flash = Math.max(this.flash, 0.35 + power * 0.6); }

  async #build(name) {
    this.building = name;
    const { sprites, glass } = await this.source.load(name);
    if (this.building !== name) return;      // another one was chosen while this one was being built
    this.theme = THEMES[name];
    this.lights.set(sprites);
    this.glass = glass;                      // the castle has no window
    this.#order();
  }

  /** Order a room for the current window size. */
  #order() {
    const { innerWidth: w, innerHeight: h, devicePixelRatio: dpr } = window;
    if (!w || !h || !this.theme) return;
    const scale = Math.min(dpr, Math.sqrt(this.pixels / (w * h))), v = this.theme.view, wall = this.source.wall;
    // a wide screen reveals the side walls, on a narrow one we step back, but no further than the walls go
    const tall = h / w;
    const hx = Math.min(Math.max(v.half / tall, v.minWidth), (wall.y - v.center[1]) / tall, wall.x), hy = hx * tall;
    Promise.resolve(this.source.order(Math.round(w * scale), Math.round(h * scale), { eye: v.eye, center: v.center, half: [hx, hy], planes: PLANES }))
      .catch((error) => console.error('The picture failed to build:', error));
  }

  /** A new picture is ready: fit the canvas, the flames and the little lights to it. */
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
   * The recording must run smoothly even on a weak TV. Every three seconds we look at how many frames
   * were drawn; below 23 per second twice in a row means drawing fewer pixels.
   */
  #keepUp(seconds) {
    const p = this.pace;
    if (document.hidden || seconds > 2 || this.fade < 1) { p.frames = p.time = p.slow = 0; return; }     // minimized or changing the theme: does not count
    p.frames++; p.time += seconds;
    if (p.time < 3) return;
    const rate = p.frames / p.time;
    p.frames = p.time = 0;
    p.slow = rate > 23 ? 0 : p.slow + 1;           // once could have been somebody else's fault
    if (p.slow < 2 || this.pixels < 3e5) return;
    p.slow = 0;
    this.pixels = Math.min(this.pixels, this.source.target.width * this.source.target.height) * 0.62;
    console.log(`Managing ${rate.toFixed(0)} frames per second, drawing smaller: ${(this.pixels / 1e6).toFixed(2)} million pixels`);
    this.#order();
  }

  /** One frame. seconds: how long since the previous one, intensity: the flame intensity slider. */
  frame(seconds, intensity) {
    const dt = Math.min(seconds, 0.05);
    if (this.wanted) {
      this.fade = this.source.ready ? Math.max(0, this.fade - dt / 0.35) : 0;
      if (this.fade === 0) {
        this.dark = true; this.resizeAt = 0;
        this.#build(this.wanted).catch((error) => console.error('The room failed to build:', error));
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
    // on a phone held upright the window is off the screen: do not compute the weather
    const pane = this.view.glass, yard = this.glass && pane.x + pane.z > 0;
    if (yard) this.yard.render(dt, this.time);

    this.sparks.material.uniforms.uMask.value = this.source.mask;      // sparks are visible where no stone is in front of them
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
