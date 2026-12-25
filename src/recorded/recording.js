// Recorded mode: the room and the fire were recorded in advance (npm run bake), here they are only shown.
// From outside it looks the same as live.js, so stage.js does not care which of them is at work.
//
//   load(theme) — download the pictures of the room;
//   order(…)    — cut out the piece that fits the screen and pack it into three textures;
//   update(…)   — the fire.

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { fullscreenVertex } from '../scene/bake.glsl.js';
import { pass, slot } from '../view/passes.js';
import { packFragment } from './recording.glsl.js';
import { Film } from './film.js';
import { MASTER, PICTURES } from './format.js';

const PICTURE = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeQuality: 'high' };

export class Recording {
  constructor(renderer) {
    this.renderer = renderer;
    this.wall = { x: MASTER.x, y: MASTER.top };        // never show beyond what was recorded
    this.film = new Film('assets/fire.mp4');
    this.quad = new FullScreenQuad(pass(packFragment, { uPicture: slot([]) }, fullscreenVertex));
    this.fresh = false;                                 // is there a finished picture that has not been shown yet
  }

  /** Download a room. Returns the little lights and the window: they are drawn on top. */
  async load(name) {
    const get = async (file) => { const r = await fetch(`assets/rooms/${name}/${file}`); if (!r.ok) throw new Error(`missing file ${file}`); return r; };
    const [info, ...files] = await Promise.all([get('room.json').then((r) => r.json()), ...PICTURES.map((p) => get(`${p}.webp`).then((r) => r.blob()))]);
    this.info = info; this.files = files;
    this.film.play();
    return info;
  }

  /** Cut out the piece that fits the screen. The pictures are large, so they are decoded one at a time. */
  async order(width, height, view) {
    const ticket = this.ticket = {}, { info, files } = this, textures = [];
    const { center: [cx, cy], half: [hx, hy] } = view;
    for (const file of files) {
      const small = file === files[1] ? 0.5 : 1;        // share is recorded at half the size
      const k = MASTER.scale * small, box = [(cx - hx + MASTER.x) * k, (MASTER.top - cy - hy) * k, hx * 2 * k, hy * 2 * k].map(Math.round);
      const t = new THREE.Texture(await createImageBitmap(file, ...box, { ...PICTURE, resizeWidth: Math.round(width * small), resizeHeight: Math.round(height * small) }));
      t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
      textures.push(t);
      if (this.ticket !== ticket) { textures.forEach(drop); return; }    // another size was requested while decoding
    }
    const next = new THREE.WebGLRenderTarget(width, height, { count: 3, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.quad.material.uniforms.uPicture.value = textures;
    this.renderer.setRenderTarget(next);
    this.quad.render(this.renderer);
    this.renderer.setRenderTarget(null);
    textures.forEach(drop);
    if (this.fresh) this.target.dispose();               // this one was never shown
    else this.old = this.target;                         // and this one is still on the screen: drop it after the switch
    this.target = next; this.view = view; this.range = info.range; this.fresh = true;
  }

  /** Returns true once, when a new picture is ready. */
  work() {
    if (!this.fresh || !this.film.ready) return false;
    this.fresh = false;
    this.old?.dispose(); this.old = null;
    return true;
  }

  update(seconds, intensity) { this.film.intensity = intensity; }

  get ready() { return !!this.target && !this.fresh; }
  get heat() { return this.film.texture; }
  /** The texture whose alpha says whether the flame is visible. */
  get mask() { return this.target.textures[2]; }

  /** Hand the pictures to the shaders that put the frame together. */
  feed(probe, scene) {
    scene.uPicture.value = this.target.textures;
    scene.uRange.value.fromArray(this.range);
    probe.uTune.value.copy(this.film.tune); scene.uTune.value.copy(this.film.tune);
  }
}

function drop(texture) { texture.image?.close?.(); texture.dispose(); }
