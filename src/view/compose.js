// Putting the frame together: the order of the passes and their settings. The formulas are in compose.glsl.js.
//
//   probe → scene → (sparks and little lights on top) → down×N → up×N → final → screen

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { fullscreenVertex } from '../scene/bake.glsl.js';
import { pass, slot, target } from './passes.js';
import * as glsl from './compose.glsl.js';
import { toneTable } from './tone.js';

const HALOS = 6; // how many steps the glow has: more steps, wider halo

export class View {
  /** recorded: the room and the fire come from the recording, otherwise they are live. */
  constructor(renderer, noise, recorded) {
    this.renderer = renderer;
    this.quad = new FullScreenQuad();
    this.light = target(3, 1);
    this.recorded = recorded; this.turn = false;
    const mode = recorded ? glsl.RECORDED : glsl.LIVE, tune = () => slot(new THREE.Vector3(1, 1, 0));
    this.first = recorded ? 4 : 2;        // how many times to shrink the picture for the first step of the glow
    this.steps = recorded ? HALOS - 1 : HALOS;
    this.probe = pass(mode.probe, { uHeat: slot(), uTune: tune() }, fullscreenVertex, {
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor,
      // share of the new value per frame: less means smoother light, more means more nervous; the recording has half the frames
      blendAlpha: recorded ? 0.39 : 0.22,
    });
    this.scene = pass(mode.scene, {
      uProbe: slot(this.light.texture), uGain: slot(1), uHeat: slot(), uNoise: slot(noise),
      uLayer: slot([]), uDraft: slot([]), uSoft: slot(1),                        // light of the room: Live mode
      uPicture: slot([]), uRange: slot(new THREE.Vector2()), uTune: tune(),       // and Recorded mode
      uRect: slot([new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]),
      uTime: slot(0), uAspect: slot(1), uFlame: slot(1.15), uEmbers: slot(1), uFlash: slot(0), uStill: slot(1),
      uYard: slot(), uGlass: slot(new THREE.Vector4()),
      uFireTint: slot(new THREE.Color(1, 0.56, 0.235)), uEmberTint: slot(new THREE.Color(1, 0.27, 0.055)),
    }, glsl.sceneVertex);
    this.down = pass(glsl.downFragment, { uSource: slot(), uTexel: slot(new THREE.Vector2()), uFirst: slot(0) });
    this.up = pass(glsl.upFragment, { uSource: slot(), uBase: slot(), uTexel: slot(new THREE.Vector2()), uMix: slot(0.62) });
    this.final = pass(glsl.finalFragment, {
      uScene: slot(), uBloom: slot(), uTone: slot(toneTable()), uExposure: slot(1), uBloomAmount: slot(0.085), uTime: slot(0), uAspect: slot(1), uFade: slot(1),
    });
  }

  /** Picture size in pixels; view: what is visible (see themes); glass: where the window glass is, if there is any. */
  resize(width, height, view, flameSize, glass) {
    [this.frame, ...(this.halos || []), ...(this.back || [])].forEach((t) => t?.dispose());
    this.frame = target(width, height);
    this.halos = []; this.back = [];
    for (let i = 0, w = width, h = height; i < this.steps; i++) {
      const k = i ? 2 : this.first;
      w = Math.round(w / k); h = Math.round(h / k);
      this.halos.push(target(w, h));
      if (i < this.steps - 1) this.back.push(target(w, h));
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
   * Draw a frame. source: where the room and the fire come from (live.js or recording.js), yard: the view outside,
   * extras: objects on top of the scene (sparks, little lights), look: brightness values (see stage.js).
   */
  render({ source, yard, extras = [], time, look }) {
    const { renderer, scene, down, up, final, halos, back, frame } = this;
    const u = scene.uniforms;
    source.feed(this.probe.uniforms, u);
    this.probe.uniforms.uHeat.value = u.uHeat.value = source.heat;
    this.#draw(this.probe, this.light);

    u.uYard.value = yard ?? null; u.uGlass.value.copy(this.glass); if (!yard) u.uGlass.value.z = 0;
    u.uTime.value = time; u.uGain.value = look.fire; u.uEmbers.value = look.embers; u.uFlash.value = look.flash; u.uStill.value = look.still;
    this.#draw(scene, frame);
    for (const e of extras) e.render(renderer, frame);

    // the glow is soft and changes smoothly, so in the recording it takes two turns: one frame down, the next one back up
    this.turn = !this.turn;
    if (!this.recorded || this.turn) halos.forEach((t, i) => {
      const from = i ? halos[i - 1] : frame, step = i ? 1 : this.first / 2;
      down.uniforms.uSource.value = from.texture;
      down.uniforms.uTexel.value.set(step / from.width, step / from.height);
      down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.#draw(down, t);
    });
    if (!this.recorded || !this.turn) for (let i = this.steps - 2; i >= 0; i--) {
      const from = back[i + 1] ?? halos[i + 1];
      up.uniforms.uSource.value = from.texture; up.uniforms.uBase.value = halos[i].texture;
      up.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
      this.#draw(up, back[i]);
    }

    const f = final.uniforms;
    f.uScene.value = frame.texture; f.uBloom.value = back[0].texture;
    f.uExposure.value = look.exposure; f.uFade.value = look.fade; f.uTime.value = time;
    this.#draw(final, null);
  }
}

/** A point of the scene → a place on the screen (0..1). The third number: how many times closer than the wall. */
export function project([x, y, z], { eye, center, half }) {
  const k = eye[2] / (eye[2] - z);
  return [(eye[0] + (x - eye[0]) * k - center[0]) / half[0] * 0.5 + 0.5, (eye[1] + (y - eye[1]) * k - center[1]) / half[1] * 0.5 + 0.5, k];
}
