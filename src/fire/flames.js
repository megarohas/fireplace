// Пламя: гоняет шейдеры из flames.glsl.js по кругу, один шаг на кадр.

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { fullscreenVertex } from '../scene/bake.glsl.js';
import * as glsl from './flames.glsl.js';

export const LAYERS = 3;
const FLOW = 160;       // клеток на слой для скорости: этого хватает, она плавная
const HEAT = 448;       // клеток на слой для жара: здесь важны тонкие языки
const BURNERS = 24;     // должно совпадать с BURNERS в flames.glsl.js
const STEP = 1 / 60;

/** Пара текстур: из одной читаем, в другую пишем, потом меняем местами. */
function pair(width, height) {
  const make = () => new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  return { read: make(), write: make(), swap() { [this.read, this.write] = [this.write, this.read]; } };
}

export class Flames {
  /** size — ширина и высота области огня в метрах; burners — откуда бьёт пламя (см. themes/hearth.js). */
  constructor(renderer, noiseTexture, size) {
    this.renderer = renderer;
    this.size = size;
    this.time = 40 + Math.random() * 500;     // чтобы огонь каждый раз разгорался по-новому
    this.rest = 0;
    this.velocity = pair(FLOW * LAYERS, FLOW);
    this.pressure = pair(FLOW * LAYERS, FLOW);
    this.heat = pair(HEAT * LAYERS, HEAT);
    this.curl = pair(FLOW * LAYERS, FLOW).read;
    this.divergence = pair(FLOW * LAYERS, FLOW).read;
    this.shown = pair(HEAT * LAYERS, HEAT).read;
    this.burners = Array.from({ length: BURNERS }, () => new THREE.Vector4());
    this.burnerInfo = Array.from({ length: BURNERS }, () => new THREE.Vector2(-1, 0));

    const pass = (fragmentShader, cells, uniforms) => new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: fullscreenVertex, fragmentShader, depthTest: false, depthWrite: false,
      uniforms: {
        uTexel: { value: new THREE.Vector2(1 / (cells * LAYERS), 1 / cells) }, uSize: { value: new THREE.Vector2(...size) },
        uDt: { value: STEP }, uTime: { value: 0 }, uNoise: { value: noiseTexture }, ...uniforms,
      },
    });
    const slot = () => ({ value: null });
    this.passes = {
      move: pass(glsl.moveFragment, FLOW, { uVelocity: slot(), uHeat: slot(), uCurl: slot(), uLift: { value: 4 }, uSwirl: { value: 3 }, uGust: { value: 1.2 }, uDraft: { value: 1 }, uStretch: { value: 1.7 }, uDrag: { value: 4 } }),
      curl: pass(glsl.curlFragment, FLOW, { uVelocity: slot() }),
      divergence: pass(glsl.divergenceFragment, FLOW, { uVelocity: slot(), uHeat: slot(), uExpand: { value: 0.08 } }),
      pressure: pass(glsl.pressureFragment, FLOW, { uPressure: slot(), uDivergence: slot() }),
      project: pass(glsl.projectFragment, FLOW, { uPressure: slot(), uVelocity: slot() }),
      heat: pass(glsl.heatFragment, HEAT, {
        uVelocity: slot(), uHeat: slot(), uPower: { value: 1 }, uCooling: { value: 1.6 },
        uBurners: { value: this.burners }, uBurnerInfo: { value: this.burnerInfo },
      }),
      shutter: pass(glsl.shutterFragment, HEAT, { uVelocity: slot(), uHeat: slot(), uShutter: { value: 0.7 } }),
    };
    this.quad = new FullScreenQuad();
  }

  /** Откуда бьёт пламя: список { x, y, rx, ry, layer, power }. */
  setBurners(list) {
    for (let i = 0; i < BURNERS; i++) {
      const b = list[i];
      this.burnerInfo[i].set(b ? b.layer : -1, b ? b.power ?? 1 : 0);
      if (b) this.burners[i].set(b.x, b.y, b.rx, b.ry);
    }
  }

  #run(pass, target, textures) {
    const m = this.passes[pass];
    for (const k in textures) m.uniforms[k].value = textures[k].texture;
    m.uniforms.uTime.value = this.time;
    this.quad.material = m;
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
  }

  /** Прожить seconds секунд. intensity — ползунок «Flame intensity»: 0.1 … 2. */
  update(seconds, intensity) {
    const u = this.passes.heat.uniforms;
    u.uPower.value = 1.3 * Math.pow(intensity, 0.4);
    u.uCooling.value = 2.5 / Math.pow(Math.max(intensity, 0.1), 0.35);
    this.rest = Math.min(this.rest + seconds, STEP * 3);
    while (this.rest >= STEP) { this.rest -= STEP; this.#step(); }
    this.#run('shutter', this.shown, { uVelocity: this.velocity.read, uHeat: this.heat.read });
    this.renderer.setRenderTarget(null);
  }

  #step() {
    const { velocity, pressure, heat, curl, divergence } = this;
    this.time += STEP;
    this.#run('curl', curl, { uVelocity: velocity.read });
    this.#run('move', velocity.write, { uVelocity: velocity.read, uHeat: heat.read, uCurl: curl }); velocity.swap();
    this.#run('divergence', divergence, { uVelocity: velocity.read, uHeat: heat.read });
    for (let i = 0; i < 18; i++) { this.#run('pressure', pressure.write, { uPressure: pressure.read, uDivergence: divergence }); pressure.swap(); }
    this.#run('project', velocity.write, { uPressure: pressure.read, uVelocity: velocity.read }); velocity.swap();
    this.#run('heat', heat.write, { uVelocity: velocity.read, uHeat: heat.read }); heat.swap();
  }

  /** Готовое пламя для кадра: r — жар, b — возраст газа. Три слоя лежат рядом. */
  get texture() { return this.shown.texture; }
}
