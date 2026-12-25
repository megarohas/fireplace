// Невидимая страница, которая считает картинки (её открывает tools/bake.js).

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Room, noiseVolume } from '../src/scene/bake.js';
import { fullscreenVertex } from '../src/scene/bake.glsl.js';
import { buildYard, LIGHT, SEASONS, VIEW } from '../src/yard/scene.js';
import { TILE, TILES, RANGE } from '../src/yard/picture.js';
import { SceneKit } from '../src/scene/kit.js';
import { Flames, LAYERS } from '../src/fire/flames.js';
import { THEMES } from '../src/themes/index.js';
import { BURNERS, FIRE_LIGHTS, FLAME_SIZE, PLANES } from '../src/themes/hearth.js';
import { FILM, MASTER } from '../src/recorded/format.js';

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

  /** Комнаты для режима Recorded: свет разложен по картинкам, какие — см. src/recorded/format.js. */
  async rooms() {
    const { x, bottom, top, scale } = MASTER, w = Math.round(x * 2 * scale), h = Math.round((top - bottom) * scale);
    for (const [name, theme] of Object.entries(THEMES)) {
      const kit = new SceneKit(theme.seed ?? 7), room = new Room(renderer, noise);
      theme.build(kit);
      room.setScene(kit, { planes: PLANES, fire: FIRE_LIGHTS, ...theme.light });
      await trace(room, w, h, { eye: theme.view.eye, center: [0, (top + bottom) / 2], half: [x, (top - bottom) / 2], planes: PLANES }, 220);

      const head = 'uniform sampler2D t[5]; uniform vec2 uRange;', t = { t: { value: room.target.textures }, uRange: { value: new THREE.Vector2(1, 1) } };
      const all = 'vec3 a = texture(t[0], vUv).rgb, b = texture(t[1], vUv).rgb, c = texture(t[2], vUv).rgb, d = texture(t[3], vUv).rgb, sum = a + b + c + d;';
      // за белый цвет берём яркость, которую превышает одна точка из пяти тысяч
      const peak = (code) => {
        const { data } = read(1024, 512, `${head} void main() { ${all} vec3 v = ${code}; outColor = vec4(vec3(log2(max(v.r, max(v.g, v.b)) + 1e-4) / 28.0 + 0.5), 1.0); }`, t);
        const values = data.filter((v, i) => i % 4 === 0).sort();
        return 2 ** ((values[Math.floor(values.length * 0.9998)] / 255 - 0.5) * 28);
      };
      const range = [peak('sum'), peak('texture(t[4], vUv).rgb')].map((v) => +v.toPrecision(3));
      t.uRange.value.fromArray(range);
      // ещё более яркое приглушаем целиком, а не по каналам: иначе белая свеча стала бы зеленоватой
      const root = (v) => `vec3 v = ${v}; outColor = vec4(pow(max(v, 0.0) / max(1.0, max(v.r, max(v.g, v.b))), vec3(1.0 / 3.0)), 1.0);`;
      await save(`rooms/${name}/light.webp`, w, h, [[read(w, h, `${head} void main() { ${all} ${root('sum / uRange.x')} }`, t), 0, 0]], 0.9);
      await save(`rooms/${name}/still.webp`, w, h, [[read(w, h, `${head} void main() { ${root('texture(t[4], vUv).rgb / uRange.y')} }`, t), 0, 0]], 0.9);
      const [w2, h2] = [w / 2, h / 2].map(Math.round);
      await save(`rooms/${name}/share.webp`, w2, h2, [[read(w2, h2, `${head} void main() { ${all}
        vec3 k = vec3(0.3, 0.6, 0.1); outColor = vec4(vec3(dot(a, k), dot(c, k), dot(d, k)) / max(dot(sum, k), 1e-6), 1.0); }`, t), 0, 0]], 0.92);
      // качество 1 — без потерь: у масок важен каждый край
      await save(`rooms/${name}/mask.webp`, w, h, [[read(w, h, `${head} void main() {
        outColor = vec4((texture(t[0], vUv).a + texture(t[1], vUv).a + texture(t[2], vUv).a) / 3.0, texture(t[3], vUv).a, texture(t[4], vUv).a, 1.0); }`, t), 0, 0]], 1);
      const info = { range, glass: kit.glass, sprites: kit.sprites.map((s) => ({ ...s, at: s.at.map((v) => +v.toFixed(4)) })) };
      await ipcRenderer.invoke('save', `rooms/${name}/room.json`, new TextEncoder().encode(JSON.stringify(info)).buffer);
      console.log(`  ${name}: белый свет огня ${range[0]}, неподвижный ${range[1]}`);
      room.dispose();
    }
  },

  /** Минута огня для режима Recorded: кадры симуляции → чёрно-белое видео, см. src/recorded/format.js. */
  async fire() {
    const { cells, soot, fps, heat } = FILM, seconds = Math.max(6, FILM.seconds * quick), count = Math.round(seconds * fps), blend = Math.round(FILM.blend * fps);
    const w = cells * LAYERS, h = cells + soot, flames = new Flames(renderer, noise, FLAME_SIZE);
    flames.setBurners(BURNERS); flames.time = 137;
    flames.passes.shutter.uniforms.uShutter.value = 1.5;          // кадров вдвое меньше, чем шагов: выдержка длиннее
    for (let i = 0; i < 240; i++) flames.update(1 / 60, 1);

    // в каждой точке — четыре соседних серых точки видео: так данных вчетверо меньше
    const target = new THREE.WebGLRenderTarget(w / 4, h, { depthBuffer: false }), pixels = new Uint8Array(w * h);
    const material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: fullscreenVertex, depthTest: false, uniforms: { uHeat: { value: null } },
      fragmentShader: `precision highp float; out vec4 outColor; uniform sampler2D uHeat;
        const float W = ${w}.0, CELLS = ${cells}.0, SOOT = ${soot}.0;
        float at(float x) {
          float y = floor(gl_FragCoord.y);                          // видео идёт сверху вниз
          if (y < CELLS) return sqrt(clamp(texture(uHeat, vec2((x + 0.5) / W, 1.0 - (y + 0.5) / CELLS)).r / ${heat.toFixed(2)}, 0.0, 1.0)) * 0.98 + 0.02;
          float small = W * SOOT / CELLS; y -= CELLS;
          if (x < small) {                                           // возраст газа, где он есть
            vec2 g = texture(uHeat, vec2((x + 0.5) / small, 1.0 - (y + 0.5) / SOOT)).rb;
            return clamp(g.y / 0.085, 0.0, 1.0);
          }
          return floor((x - small) / (W - small) * 16.0) / 15.0;     // серая лесенка: по ней проверяем, не исказило ли видео яркость
        }
        void main() { float x = floor(gl_FragCoord.x) * 4.0; outColor = vec4(at(x), at(x + 1.0), at(x + 2.0), at(x + 3.0)); }`,
    });
    const shoot = () => {
      flames.update(1 / fps, 1);
      material.uniforms.uHeat.value = flames.texture; quad.material = material;
      renderer.setRenderTarget(target); quad.render(renderer);
      renderer.readRenderTargetPixels(target, 0, 0, w / 4, h, pixels);
      return pixels;
    };
    // начало придерживаем: в конце фильма последние кадры переливаются в эти первые, и петли не видно
    const start = Array.from({ length: blend }, () => shoot().slice());
    await ipcRenderer.invoke('video-start', 'fire.mp4', { width: w, height: h, fps });
    for (let i = blend; i < count; i++) await ipcRenderer.invoke('video-frame', shoot());
    for (let i = 0; i < blend; i++) {
      const frame = shoot().slice(), k = (i + 0.5) / blend, out = Math.sqrt(1 - k), come = Math.sqrt(k);
      for (let p = 0; p < frame.length; p++) frame[p] = p < w * cells ? Math.max(frame[p] * out, start[i][p] * come) : frame[p] * (1 - k) + start[i][p] * k;
      await ipcRenderer.invoke('video-frame', frame);
    }
    await ipcRenderer.invoke('video-end');
  },
};

for (const [name, job] of Object.entries(jobs)) if (!wanted.length || wanted.includes(name)) {
  const t = performance.now();
  console.log(name + '…');
  try { await job(); } catch (error) { console.error(error.stack); }
  console.log(`  готово за ${((performance.now() - t) / 1000).toFixed(0)} с`);
}
ipcRenderer.send('done');
