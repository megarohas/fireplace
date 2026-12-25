// Живой вид за окном: берёт готовую картинку двора и рисует на ней погоду.
// Результат — небольшая картинка texture, которую compose.js вставляет в оконное стекло.
//
//   setSeason('winter')   — сменить время года: картинка плавно проявится
//   setWeather('snow')    — ясно (clear), дождь (rain) или снег (snow): начинается постепенно

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { pass, slot } from '../view/passes.js';
import { GLASS } from './scene.js';
import { RANGE } from './picture.js';
import { glassFragment, outsideFragment } from './window.glsl.js';

export const WEATHER = { clear: 'Clear', rain: 'Rain', snow: 'Snow' };

/** Для каждого времени года: яркость фонаря, луны и неба; что летает в ясную погоду; изморозь. */
const LOOK = {
  winter: { gain: [1.00, 1.00, 0.055], life: [0, 0, 0, 1], frost: 1 },
  spring: { gain: [1.75, 2.10, 0.170], life: [1, 0, 0, 0.7], frost: 0 },
  summer: { gain: [1.75, 2.10, 0.170], life: [0, 1, 0, 0], frost: 0 },
  autumn: { gain: [1.75, 2.10, 0.170], life: [0, 0, 1, 1], frost: 0 },
};

async function loadPicture(season) {
  const blob = await (await fetch(`assets/yard/${season}.webp`)).blob();
  const texture = new THREE.Texture(await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  texture.flipY = false; texture.generateMipmaps = false; texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export class YardWindow {
  constructor(renderer, noise) {
    this.renderer = renderer;
    this.quad = new FullScreenQuad();
    const shared = { uTime: slot(0), uRain: slot(0), uSnow: slot(0), uShape: slot(GLASS.width / GLASS.height), uNoise: slot(noise) };
    this.outside = pass(outsideFragment, {
      ...shared, uNow: slot(), uNext: slot(), uGainNow: slot(new THREE.Vector3()), uGainNext: slot(new THREE.Vector3()),
      uBlend: slot(0), uLife: slot(new THREE.Vector4()), uRange: slot(new THREE.Vector3(RANGE.warm, RANGE.moon, RANGE.sky)),
    });
    this.glass = pass(glassFragment, { ...shared, uOutside: slot(), uFrost: slot(0) });
    this.want = { rain: 0, snow: 0 };
    this.season = null;         // какое время года попросили
    this.next = null;           // картинка, которая сейчас проявляется
    this.frost = 0;
  }

  get texture() { return this.view?.texture; }
  /** Есть ли уже что показывать. */
  get ready() { return !!(this.view && this.outside.uniforms.uNow.value); }

  async setSeason(season) {
    if (season === this.season) return;
    this.season = season;
    const texture = await loadPicture(season);
    if (this.season !== season) { texture.dispose(); return; }      // пока грузили, выбрали другое
    const u = this.outside.uniforms, first = !u.uNow.value;
    if (this.next) this.#settle();                                  // прошлая ещё проявлялась: сразу ставим её
    this.next = { texture, season };
    u.uNext.value = texture; u.uGainNext.value.fromArray(LOOK[season].gain); u.uBlend.value = 0;
    if (first) this.#settle();
  }

  setWeather(weather) { this.want = { rain: weather === 'rain' ? 1 : 0, snow: weather === 'snow' ? 1 : 0 }; }

  /** Проявилась: теперь это основная картинка. */
  #settle() {
    const u = this.outside.uniforms, first = !u.uNow.value;
    u.uNow.value?.dispose();
    u.uNow.value = this.next.texture; u.uGainNow.value.copy(u.uGainNext.value); u.uBlend.value = 0;
    this.shown = this.next.season; this.next = null;
    if (first) { u.uLife.value.fromArray(LOOK[this.shown].life); this.frost = LOOK[this.shown].frost; u.uRain.value = this.want.rain; u.uSnow.value = this.want.snow; }
  }

  /** Сколько точек экрана занимает стекло. */
  resize(width, height) {
    this.raw?.dispose(); this.view?.dispose();
    const w = Math.max(8, Math.round(width)), h = Math.max(8, Math.round(height)), format = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter };
    this.raw = new THREE.WebGLRenderTarget(w, h, { ...format, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.view = new THREE.WebGLRenderTarget(w, h, { ...format, minFilter: THREE.LinearFilter });
  }

  render(seconds, time) {
    if (!this.ready) return;
    const u = this.outside.uniforms, look = LOOK[this.next?.season ?? this.shown], ease = 1 - Math.exp(-seconds / 0.9);
    u.uTime.value = time;
    // шейдеры делят эти значения, поэтому меняем их один раз
    for (const [name, value] of [['uRain', this.want.rain], ['uSnow', this.want.snow]]) {
      const slotValue = u[name];
      slotValue.value += (value - slotValue.value) * ease;
      if (Math.abs(value - slotValue.value) < 0.004) slotValue.value = value;
    }
    look.life.forEach((v, i) => { const k = 'xyzw'[i]; u.uLife.value[k] += (v - u.uLife.value[k]) * ease; });
    this.frost += (look.frost - this.frost) * ease;
    if (this.next) { u.uBlend.value += seconds / 1.4; if (u.uBlend.value >= 1) this.#settle(); }

    this.glass.uniforms.uOutside.value = this.raw.texture;
    this.glass.uniforms.uFrost.value = this.frost * (1 - u.uRain.value);
    for (const [material, target] of [[this.outside, this.raw], [this.glass, this.view]]) {
      this.quad.material = material;
      this.renderer.setRenderTarget(target);
      this.quad.render(this.renderer);
    }
  }
}
