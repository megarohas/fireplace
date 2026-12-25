// Невидимая страница, которая считает картинки (её открывает tools/bake.js).

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Room, noiseVolume } from '../src/scene/bake.js';
import { fullscreenVertex } from '../src/scene/bake.glsl.js';
import { buildYard, LIGHT, SEASONS, VIEW } from '../src/yard/scene.js';
import { TILE, TILES, RANGE } from '../src/yard/picture.js';

const { ipcRenderer } = require('electron');
const query = new URLSearchParams(location.search), wanted = (query.get('jobs') || '').split(',').filter(Boolean);
const quick = process.env.QUICK ? +process.env.QUICK : 1;       // QUICK=0.1 — в десять раз быстрее, но с шумом

const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false });
renderer.setPixelRatio(1); renderer.autoClear = false;
const noise = noiseVolume(), quad = new FullScreenQuad();
const pause = () => new Promise((r) => setTimeout(r, 0));

/** Посчитать картинку целиком: passes проходов по width×height. */
async function trace(room, width, height, view, passes) {
  room.enough = Math.max(4, Math.round(passes * quick));
  room.start(width, height, view);
  while (!room.compiled) await pause();
  while (!room.work(0)) await pause();
  while (!room.done) { room.work(12); renderer.getContext().finish(); await pause(); }
}

/** Прогнать картинку через маленький шейдер и забрать точки: четыре байта на точку, строки сверху вниз. */
function read(width, height, code, uniforms) {
  const target = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: fullscreenVertex, depthTest: false, uniforms,
    fragmentShader: `precision highp float; in vec2 vUv; out vec4 outColor; ${code}`,
  });
  quad.material = material;
  renderer.setRenderTarget(target); quad.render(renderer);
  const raw = new Uint8Array(width * height * 4), data = new Uint8ClampedArray(raw.length);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, raw);
  for (let y = 0; y < height; y++) data.set(raw.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
  renderer.setRenderTarget(null); target.dispose(); material.dispose();
  return new ImageData(data, width, height);
}

async function save(name, width, height, pieces, quality) {
  const canvas = new OffscreenCanvas(width, height), c = canvas.getContext('2d');
  for (const [image, x, y] of pieces) c.putImageData(image, x, y);
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
  await ipcRenderer.invoke('save', name, await blob.arrayBuffer());
}

const jobs = {
  /** Двор: шесть плиток в одной картинке (какие — см. src/yard/picture.js). */
  async yard() {
    for (const season of Object.keys(SEASONS)) {
      const room = new Room(renderer, noise), { kit, fire } = buildYard(season), [w, h] = TILE;
      room.setScene(kit, { ...LIGHT, fire });
      await trace(room, w, h, { ...VIEW, planes: LIGHT.planes }, 900);
      const uniforms = { t: { value: room.target.textures }, uKind: { value: 0 }, uRange: { value: 1 } }, code = `
        uniform sampler2D t[5]; uniform int uKind; uniform float uRange;
        void main() {
          vec4 a = texture(t[0], vUv), b = texture(t[1], vUv), c = texture(t[2], vUv), e = texture(t[4], vUv);
          vec3 v = uKind == 0 ? a.rgb : uKind == 1 ? b.rgb : e.rgb;
          v = pow(clamp(v / uRange, 0.0, 1.0), vec3(1.0 / 2.2));
          if (uKind == 3) v = vec3((a.a + b.a + c.a) / 3.0);
          if (uKind == 5) v = vec3(e.a);
          if (uKind == 4) {             // качание размываем: листья сдвигаются вместе с небом вокруг них
            float sum = 0.0, all = 0.0;
            for (int y = -8; y <= 8; y++) for (int x = -8; x <= 8; x++) { float k = exp(-float(x * x + y * y) / 26.0); sum += k * texture(t[3], vUv + vec2(x, y) / vec2(textureSize(t[3], 0))).a; all += k; }
            v = vec3(sum / all);
          }
          outColor = vec4(v, 1.0);
        }`;
      const pieces = TILES.map((name, i) => {
        uniforms.uKind.value = i; uniforms.uRange.value = RANGE[name] ?? 1;
        return [read(w, h, code, uniforms), (i % 3) * w, Math.floor(i / 3) * h];
      });
      await save(`yard/${season}.webp`, w * 3, h * 2, pieces, 0.9);
      room.dispose();
    }
  },
};

for (const [name, job] of Object.entries(jobs)) if (!wanted.length || wanted.includes(name)) {
  const t = performance.now();
  console.log(name + '…');
  try { await job(); } catch (error) { console.error(error.stack); }
  console.log(`  готово за ${((performance.now() - t) / 1000).toFixed(0)} с`);
}
ipcRenderer.send('done');
