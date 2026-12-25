// Computing the light in the room: prepares the data for the shader and runs it pass after pass.
//
// How it goes:
//   setScene(kit)   — put all the parts of the theme into one list of triangles and build
//                     a search tree (BVH), so that a ray does not have to check every triangle;
//   start(size)     — order a new picture: five layers (what is in them: see the top of bake.glsl.js);
//   work(tiles)     — compute a little every frame. First a draft at a third of the size: it is ready
//                     in a fraction of a second, slightly blurry but free of noise. Then the final picture, tile
//                     by tile, so that the flames do not stutter. While the final one is noisy, compose.js
//                     mixes the draft into it (how much: see soft).

import * as THREE from 'three';
import { MeshBVH, SAH } from 'three-mesh-bvh';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { bakeFragment, fullscreenVertex } from './bake.glsl.js';
import { materialIndex, materialTexels } from './materials.js';
import { makeRandom } from './kit.js';

const LAYERS = 5;
const TILE = 192;            // side of a tile in pixels
const ENOUGH = 80;           // passes for the final picture: beyond this the eye sees no difference
const DRAFT = { shrink: 3, passes: 24, perFrame: 4 };
const WIDTH = 2048;          // width of the table textures; texel() in the shader relies on it

const TABLES = ['uNodes', 'uTriangles', 'uNormals', 'uLocal', 'uParts', 'uLights'];

function table(data, itemsPerTexel = 4) {
  const texels = data.length / itemsPerTexel, height = Math.max(1, Math.ceil(texels / WIDTH));
  const full = new Float32Array(WIDTH * height * 4);
  if (itemsPerTexel === 4) full.set(data);
  else for (let i = 0; i < texels; i++) { full[i * 4] = data[i * 3]; full[i * 4 + 1] = data[i * 3 + 1]; full[i * 4 + 2] = data[i * 3 + 2]; }
  const t = new THREE.DataTexture(full, WIDTH, height, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

/** A cube of random numbers: the shader makes all its patterns out of it: stone, wood, cracks. */
export function noiseVolume() {
  const n = 64, r = makeRandom(12345), data = new Uint16Array(n * n * n);
  for (let i = 0; i < data.length; i++) data[i] = THREE.DataUtils.toHalfFloat(r.next());
  const t = new THREE.Data3DTexture(data, n, n, n);
  t.format = THREE.RedFormat; t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Repack the three-mesh-bvh tree our way: a node knows the boxes of both children at once. */
function packTree(bvh) {
  const flat = [];
  bvh.traverse((depth, leaf, box, offset, count) => { flat.push({ leaf, box: Array.from(box), offset, count }); });
  const out = [];
  let read = 0;
  const visit = () => {
    const node = flat[read++];
    if (node.leaf) return { box: node.box, code: -(node.offset + 1), count: node.count };
    const at = out.length / 4;
    for (let i = 0; i < 16; i++) out.push(0);
    [visit(), visit()].forEach((child, side) => {
      const o = (at + side * 2) * 4;
      for (let i = 0; i < 3; i++) { out[o + i] = child.box[i]; out[o + 4 + i] = child.box[i + 3]; }
      out[o + 3] = child.code; out[o + 7] = child.count;
    });
    return { box: node.box, code: at, count: 0 };
  };
  visit();
  return new Float32Array(out);
}

export class Room {
  constructor(renderer, noise) {
    this.renderer = renderer;
    const m = materialTexels();
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: fullscreenVertex, fragmentShader: bakeFragment,
      depthTest: false, depthWrite: false, transparent: true,
      // a new pass is mixed into what has been collected: a weight of 1/pass number gives an even average
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor,
      uniforms: {
        uNodes: { value: null }, uTriangles: { value: null }, uNormals: { value: null }, uLocal: { value: null },
        uParts: { value: null }, uMaterials: { value: table(m.data) }, uLights: { value: null }, uNoise: { value: noise },
        uLightCount: { value: 0 }, uSample: { value: 0 }, uResolution: { value: new THREE.Vector2() },
        uEye: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector4() }, uPlanes: { value: new THREE.Vector3() }, uPlaneSoft: { value: 1e-4 }, uGlowLayer: { value: 4 },
        uSky: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() }, uWindow: { value: new THREE.Color() },
      },
    });
    this.quad = new FullScreenQuad(this.material);
    // the shader is large and may take long to compile on Windows: wait in the background so that the page does not freeze
    this.compiled = false;
    renderer.compileAsync(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material), new THREE.Camera())
      .then(() => { this.compiled = true; });
    this.target = this.draft = this.next = null;   // the final picture, the draft and the ordered picture
    this.samples = 0;
    this.enough = ENOUGH;
  }

  /** kit: a SceneKit with the parts; mood: the light of the theme { planes, fire, sky, bounce, window }, plus planeSoft and glowLayer for the yard. */
  setScene(kit, mood) {
    const u = this.material.uniforms, m = kit.merge(materialIndex);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
    g.setIndex(new THREE.BufferAttribute(m.index.slice(), 1));
    // indirect: the tree does not reorder our index, it gives a list of triangle numbers
    const bvh = new MeshBVH(g, { strategy: SAH, targetLeafSize: 3, maxDepth: 40, indirect: true });
    const order = i => bvh.resolveTriangleIndex(i), n = m.triangles;

    const tri = new Float32Array(n * 12), nor = new Float32Array(n * 12), loc = new Float32Array(n * 12);
    for (let i = 0; i < n; i++) {
      const t = order(i), id = m.part[t], a = m.index[t * 3];
      const glow = m.parts[id * 8 + 2] > 0;
      for (let k = 0; k < 3; k++) {
        const v = m.index[t * 3 + k], o = i * 12 + k * 4;
        for (let c = 0; c < 3; c++) {
          tri[o + c] = m.position[v * 3 + c] - (k ? m.position[a * 3 + c] : 0); // a vertex and two edges
          nor[o + c] = m.normal[v * 3 + c];
        }
        for (let c = 0; c < 4; c++) loc[o + c] = m.local[v * 4 + c];
      }
      tri[i * 12 + 3] = (id + 1) * (glow ? -1 : 1);
    }

    const lights = [...mood.fire.map((f, i) => ({ layer: i, ...f })), ...kit.lights.map((l) => ({ layer: 4, ...l }))];
    const c = new THREE.Color(), lt = new Float32Array(lights.length * 12);
    lights.forEach((l, i) => {
      const r = Array.isArray(l.r) ? l.r : [l.r, l.r, l.r];
      if (l.color) c.set(l.color); else c.setRGB(1, 1, 1);
      lt.set([...l.at, l.power, ...r, l.layer, c.r, c.g, c.b, 0], i * 12);
    });

    for (const k of TABLES) u[k].value?.dispose();
    u.uNodes.value = table(packTree(bvh)); u.uTriangles.value = table(tri); u.uNormals.value = table(nor);
    u.uLocal.value = table(loc); u.uParts.value = table(m.parts); u.uLights.value = table(lt);
    u.uLightCount.value = lights.length;
    u.uPlanes.value.fromArray(mood.planes); u.uPlaneSoft.value = mood.planeSoft ?? 1e-4; u.uGlowLayer.value = mood.glowLayer ?? 4;
    u.uSky.value.setRGB(...mood.sky); u.uBounce.value.setRGB(...mood.bounce); u.uWindow.value.setRGB(...mood.window);
    this.triangles = n;
  }

  /** Order a picture: another theme or another window size. The old one stays visible until the new draft is ready. */
  start(width, height, view) {
    this.next?.draft.dispose();
    this.next = { width, height, view, passes: 0, draft: layers(Math.ceil(width / DRAFT.shrink), Math.ceil(height / DRAFT.shrink)) };
  }

  /** Compute a portion: tiles is how many tiles of the final picture. Returns true when it is time to show a new picture. */
  work(tiles) {
    if (!this.compiled) return false;
    const { next } = this;
    if (next) {
      this.#aim(next.draft, next.view);
      for (let i = 0; i < DRAFT.perFrame && next.passes < DRAFT.passes; i++) this.#pass(next.draft, next.passes++, 0, 0, next.width);
      if (next.passes < DRAFT.passes) return false;
      this.draft?.dispose(); this.target?.dispose();
      this.draft = next.draft; this.target = layers(next.width, next.height); this.view = next.view;
      this.next = null; this.tile = 0; this.samples = 0;
      return true;
    }
    if (!this.target || this.samples >= this.enough) return false;
    this.#aim(this.target, this.view);
    const columns = Math.ceil(this.target.width / TILE), rows = Math.ceil(this.target.height / TILE);
    for (let i = 0; i < tiles && this.samples < this.enough; i++) {
      this.#pass(this.target, this.samples, (this.tile % columns) * TILE, Math.floor(this.tile / columns) * TILE, TILE);
      if (++this.tile === columns * rows) { this.tile = 0; this.samples++; }
    }
    // done: the scene tables take up to a hundred megabytes of graphics memory and will only be needed
    // for a new window size, then three.js uploads them again by itself
    if (this.samples >= this.enough) for (const k of TABLES) this.material.uniforms[k].value.dispose();
    return false;
  }

  #aim(target, view) {
    const u = this.material.uniforms;
    u.uResolution.value.set(target.width, target.height);
    u.uEye.value.fromArray(view.eye);
    u.uView.value.set(...view.center, ...view.half);
  }

  /** One pass over a size×size square with its corner at x, y. number: which pass this is. */
  #pass(target, number, x, y, size) {
    this.material.uniforms.uSample.value = number;
    this.material.blendAlpha = 1 / (number + 1);
    target.scissorTest = true;
    target.scissor.set(x, y, size, size);
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
    this.renderer.setRenderTarget(null);
  }

  /** Is the picture completely finished. */
  get done() { return !this.next && this.samples >= this.enough; }

  /** Give the graphics memory back. */
  dispose() {
    this.target?.dispose(); this.draft?.dispose(); this.next?.draft.dispose(); this.material.dispose();
    for (const k of TABLES) this.material.uniforms[k].value?.dispose();
  }

  /** How much of the draft to mix in: 1 means there is no final picture yet, 0 means it is good on its own. */
  get soft() {
    const n = this.samples;
    return n < 1 ? 1 : 8 / (8 + n) * Math.max(0, Math.min(1, 2 - 2 * n / this.enough));
  }
}

/** Five layers of light in one go: the shader writes into all of them at once. */
function layers(width, height) {
  return new THREE.WebGLRenderTarget(width, height, {
    count: LAYERS, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
}
