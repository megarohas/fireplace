// Режим Recorded: комната и огонь сняты заранее (npm run bake), здесь их только показывают.
// Снаружи устроен так же, как live.js, поэтому stage.js не различает, кто из них работает.
//
//   load(тема)  — скачать картинки комнаты;
//   order(…)    — вырезать из них кусок под экран и собрать в три текстуры;
//   update(…)   — огонь.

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
    this.wall = { x: MASTER.x, y: MASTER.top };        // дальше снятого не показываем
    this.film = new Film('assets/fire.mp4');
    this.quad = new FullScreenQuad(pass(packFragment, { uPicture: slot([]) }, fullscreenVertex));
    this.fresh = false;                                 // собрана ли картинка, которую ещё не показывали
  }

  /** Скачать комнату. Вернёт огоньки и окно: их рисуют поверх. */
  async load(name) {
    const get = async (file) => { const r = await fetch(`assets/rooms/${name}/${file}`); if (!r.ok) throw new Error(`нет файла ${file}`); return r; };
    const [info, ...files] = await Promise.all([get('room.json').then((r) => r.json()), ...PICTURES.map((p) => get(`${p}.webp`).then((r) => r.blob()))]);
    this.info = info; this.files = files;
    this.film.play();
    return info;
  }

  /** Вырезать кусок под экран. Картинки большие, поэтому распаковываем их по одной. */
  async order(width, height, view) {
    const ticket = this.ticket = {}, { info, files } = this, textures = [];
    const { center: [cx, cy], half: [hx, hy] } = view;
    for (const file of files) {
      const small = file === files[1] ? 0.5 : 1;        // share снята вдвое мельче
      const k = MASTER.scale * small, box = [(cx - hx + MASTER.x) * k, (MASTER.top - cy - hy) * k, hx * 2 * k, hy * 2 * k].map(Math.round);
      const t = new THREE.Texture(await createImageBitmap(file, ...box, { ...PICTURE, resizeWidth: Math.round(width * small), resizeHeight: Math.round(height * small) }));
      t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
      textures.push(t);
      if (this.ticket !== ticket) { textures.forEach(drop); return; }    // пока распаковывали, попросили другой размер
    }
    const next = new THREE.WebGLRenderTarget(width, height, { count: 3, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.quad.material.uniforms.uPicture.value = textures;
    this.renderer.setRenderTarget(next);
    this.quad.render(this.renderer);
    this.renderer.setRenderTarget(null);
    textures.forEach(drop);
    if (this.fresh) this.target.dispose();               // эту так и не показали
    else this.old = this.target;                         // а эта ещё на экране: выбросим, когда сменим
    this.target = next; this.view = view; this.range = info.range; this.fresh = true;
  }

  /** Вернёт true один раз, когда новая картинка готова. */
  work() {
    if (!this.fresh || !this.film.ready) return false;
    this.fresh = false;
    this.old?.dispose(); this.old = null;
    return true;
  }

  update(seconds, intensity) { this.film.intensity = intensity; }

  get ready() { return !!this.target && !this.fresh; }
  get heat() { return this.film.texture; }
  /** Текстура, в альфе которой записано, видно ли пламя. */
  get mask() { return this.target.textures[2]; }

  /** Отдать картинки шейдерам, которые собирают кадр. */
  feed(probe, scene) {
    scene.uPicture.value = this.target.textures;
    scene.uRange.value.fromArray(this.range);
    probe.uTune.value.copy(this.film.tune); scene.uTune.value.copy(this.film.tune);
  }
}

function drop(texture) { texture.image?.close?.(); texture.dispose(); }
