// Сборка кадра: порядок проходов и их настройки. Сами формулы — в compose.glsl.js.
//
//   probe → scene → (искры и огоньки поверх) → down×N → up×N → final → экран

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { fullscreenVertex } from '../scene/bake.glsl.js';
import { pass, slot, target } from './passes.js';
import * as glsl from './compose.glsl.js';

const HALOS = 6; // сколько ступенек у свечения: больше — шире ореол

export class View {
  constructor(renderer, noise) {
    this.renderer = renderer;
    this.quad = new FullScreenQuad();
    this.light = target(3, 1);
    this.probe = pass(glsl.probeFragment, { uHeat: slot() }, fullscreenVertex, {
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor,
      blendAlpha: 0.22, // доля нового значения за кадр: меньше — свет плавнее, больше — нервнее
    });
    this.scene = pass(glsl.sceneFragment, {
      uProbe: slot(this.light.texture), uGain: slot(1), uHeat: slot(), uNoise: slot(noise),
      uLayer: slot([]), uDraft: slot([]), uSoft: slot(1),
      uRect: slot([new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]),
      uTime: slot(0), uAspect: slot(1), uFlame: slot(1.15), uEmbers: slot(1), uFlash: slot(0), uStill: slot(1),
      uYard: slot(), uGlass: slot(new THREE.Vector4()),
      uFireTint: slot(new THREE.Color(1, 0.56, 0.235)), uEmberTint: slot(new THREE.Color(1, 0.27, 0.055)),
    }, glsl.sceneVertex);
    this.down = pass(glsl.downFragment, { uSource: slot(), uTexel: slot(new THREE.Vector2()), uFirst: slot(0) });
    this.up = pass(glsl.upFragment, { uSource: slot(), uBase: slot(), uTexel: slot(new THREE.Vector2()), uMix: slot(0.62) });
    this.final = pass(glsl.finalFragment, {
      uScene: slot(), uBloom: slot(), uExposure: slot(1), uBloomAmount: slot(0.085), uTime: slot(0), uAspect: slot(1), uFade: slot(1),
    });
  }

  /** Размер картинки в пикселях; view — что видно (см. themes); glass — где стекло окна, если оно есть. */
  resize(width, height, view, flameSize, glass) {
    [this.frame, ...(this.halos || []), ...(this.back || [])].forEach((t) => t?.dispose());
    this.frame = target(width, height);
    this.halos = []; this.back = [];
    for (let i = 0, w = width, h = height; i < HALOS; i++) {
      w = Math.round(w / 2); h = Math.round(h / 2);
      this.halos.push(target(w, h));
      if (i < HALOS - 1) this.back.push(target(w, h));
    }
    const u = this.scene.uniforms;
    u.uAspect.value = this.final.uniforms.uAspect.value = width / height;
    view.planes.forEach((z, i) => {
      const a = project([-flameSize[0] / 2, 0, z], view), b = project([flameSize[0] / 2, flameSize[1], z], view);
      u.uRect.value[i].set(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    });
    this.glass = new THREE.Vector4();
    if (glass) {
      const { at: [x, y, z], size: [w, h] } = glass, a = project([x - w / 2, y - h / 2, z], view), b = project([x + w / 2, y + h / 2, z], view);
      this.glass.set(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    }
  }

  #draw(material, to) {
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.quad.render(this.renderer);
  }

  /**
   * Нарисовать кадр. room — просчитанная комната из bake.js, flames — симуляция, yard — вид за окном,
   * extras — объекты поверх сцены (искры, огоньки), look — яркости (см. stage.js).
   */
  render({ room, flames, yard, extras = [], time, look }) {
    const { renderer, scene, down, up, final, halos, back, frame } = this;
    this.probe.uniforms.uHeat.value = flames.texture;
    this.#draw(this.probe, this.light);

    const u = scene.uniforms;
    u.uLayer.value = room.target.textures; u.uDraft.value = room.draft.textures; u.uSoft.value = room.soft;
    u.uHeat.value = flames.texture;
    u.uYard.value = yard ?? null; u.uGlass.value.copy(this.glass); if (!yard) u.uGlass.value.z = 0;
    u.uTime.value = time; u.uGain.value = look.fire; u.uEmbers.value = look.embers; u.uFlash.value = look.flash; u.uStill.value = look.still;
    this.#draw(scene, frame);
    for (const e of extras) e.render(renderer, frame);

    let source = frame;
    halos.forEach((t, i) => {
      down.uniforms.uSource.value = source.texture;
      down.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
      down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.#draw(down, t);
      source = t;
    });
    for (let i = HALOS - 2; i >= 0; i--) {
      up.uniforms.uSource.value = source.texture; up.uniforms.uBase.value = halos[i].texture;
      up.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
      this.#draw(up, back[i]);
      source = back[i];
    }

    const f = final.uniforms;
    f.uScene.value = frame.texture; f.uBloom.value = source.texture;
    f.uExposure.value = look.exposure; f.uFade.value = look.fade; f.uTime.value = time;
    this.#draw(final, null);
  }
}

/** Точка сцены → место на экране (0..1). Третье число — во сколько раз ближе стены. */
export function project([x, y, z], { eye, center, half }) {
  const k = eye[2] / (eye[2] - z);
  return [(eye[0] + (x - eye[0]) * k - center[0]) / half[0] * 0.5 + 0.5, (eye[1] + (y - eye[1]) * k - center[1]) / half[1] * 0.5 + 0.5, k];
}
