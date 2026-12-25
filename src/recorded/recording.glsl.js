// Шейдеры режима Recorded. Их задача — почти ничего не считать: только прочитать готовое
// и смешать. Поэтому здесь три картинки и видео вместо пяти слоёв света и симуляции.

import { FILM } from './format.js';

/** Картинки с диска → три текстуры, чтобы на каждую точку экрана приходилось три чтения. */
export const packFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform sampler2D uPicture[4];      // light, share, still, mask — см. format.js
layout(location = 0) out vec4 out0; // rgb — свет огня,          a — доля левой трети
layout(location = 1) out vec4 out1; // rgb — неподвижный свет,   a — доля правой трети
layout(location = 2) out vec4 out2; // r — доля углей, g — раскалённые места, b — окно, a — видно ли пламя
void main() {
  vec3 share = texture(uPicture[1], vUv).rgb, mask = texture(uPicture[3], vUv).rgb;
  out0 = vec4(texture(uPicture[0], vUv).rgb, share.r);
  out1 = vec4(texture(uPicture[2], vUv).rgb, share.g);
  out2 = vec4(share.b, mask.g, mask.b, mask.r);
}
`;

/** Прочитать пламя из кадра видео: p — место в слое, 0..1. Ответ такой же, как у симуляции: r — жар, b — возраст. */
export const filmGas = /* glsl */ `
uniform sampler2D uHeat;
uniform vec3 uTune;                 // сила огня: высота языков, жар и сколько его отнять у верхушек (см. film.js)
vec4 gas(int layer, highp vec2 p) {
  p.y /= uTune.x;
  if (p.y >= 0.995) return vec4(0.0);
  const float SOOT = ${(FILM.soot / (FILM.cells + FILM.soot)).toFixed(5)}, SMALL = ${(FILM.soot / FILM.cells).toFixed(5)};
  highp float x = (clamp(p.x, 0.004, 0.996) + float(layer)) / 3.0;
  float heat = textureLod(uHeat, vec2(x, SOOT + (1.0 - SOOT) * max(p.y, 0.002)), 0.0).r;
  heat = max(heat - 0.02, 0.0) / 0.98;                // чёрный в видео не совсем чёрный
  if (heat <= 0.0) return vec4(0.0);
  float soot = textureLod(uHeat, vec2(x * SMALL, SOOT * clamp(p.y, 0.006, 0.985)), 0.0).r;
  // слабый огонь кверху остывает быстрее: языки сужаются и гаснут сами, а не обрываются там, где кончилась запись
  heat = max(heat * heat * ${FILM.heat.toFixed(2)} - uTune.z * p.y * p.y, 0.0);
  return vec4(heat * uTune.y, 0.0, soot * 0.085, 1.0);
}
`;

/** Сборка кадра: свет комнаты дышит вместе с огнём из видео. */
export const recordedScene = /* glsl */ `
in highp vec2 vUv;
flat in vec3 vFire;                 // яркость трёх третей пламени
uniform sampler2D uPicture[3];      // см. packFragment
uniform sampler3D uNoise;
uniform highp vec4 uRect[3];        // где на экране лежит каждый слой пламени
uniform vec2 uRange;                // чему равен белый в свете огня и в неподвижном
uniform highp float uTime;
uniform float uAspect, uFlame, uEmbers, uFlash, uStill;
uniform vec3 uFireTint, uEmberTint;
uniform sampler2D uYard;            // живой вид за окном
uniform highp vec4 uGlass;
out vec4 outColor;

float n(highp vec3 p) { return textureLod(uNoise, p, 0.0).r; }

vec3 flame(int layer) {
  highp vec2 p = (vUv - uRect[layer].xy) / uRect[layer].zw;
  if (p.x <= 0.004 || p.x >= 0.996 || p.y <= 0.0 || p.y >= 1.0) return vec3(0.0);
  vec4 g = gas(layer, p);
  g.r *= smoothstep(0.0, 0.06, p.x) * smoothstep(1.0, 0.94, p.x) * smoothstep(1.0, 0.85, p.y / min(uTune.x, 1.0));
  return g.r > 0.0 ? flameColor(g) : vec3(0.0);
}

void main() {
  vec4 a = textureLod(uPicture[0], vUv, 0.0), b = textureLod(uPicture[1], vUv, 0.0), m = textureLod(uPicture[2], vUv, 0.0);

  float glow = uEmbers * 0.9;
  if (m.r + m.g > 0.03)             // угли дышат: жар медленно перетекает с места на место
    glow = uEmbers * (0.55 + 0.9 * n(vec3(vUv.x * uAspect * 0.30, vUv.y * 0.30, uTime * 0.010)) * n(vec3(vUv.x * uAspect * 1.1, vUv.y * 1.1, uTime * 0.026)) * 2.0);

  float middle = max(1.0 - a.a - b.a - m.r, 0.0);
  // яркость на картинках записана кубическим корнем; порядок умножения важен: очень маленькие числа половинная точность теряет
  vec3 fire = (a.a * vFire.x + middle * vFire.y + b.a * vFire.z) * uFireTint + m.r * glow * 2.6 * uEmberTint;
  vec3 color = a.rgb * a.rgb * (a.rgb * fire * uRange.x) + b.rgb * b.rgb * (b.rgb * uStill * uRange.y);

  float hotSpot = m.g * glow * (1.0 + uFlash);
  color += vec3(1.0, 0.17, 0.018) * hotSpot * 1.9 + vec3(1.0, 0.50, 0.11) * hotSpot * hotSpot * 1.5;

  highp vec2 g = (vUv - uGlass.xy) / max(uGlass.zw, vec2(1e-5));
  if (m.b > 0.0 && uGlass.z > 0.0 && max(abs(g.x - 0.5), abs(g.y - 0.5)) < 0.53)
    color += textureLod(uYard, clamp(g, 0.002, 0.998), 0.0).rgb * m.b;

  if (m.a > 0.0) {
    vec3 seen = clamp(vec3(m.a * 3.0) - vec3(2.0, 1.0, 0.0), 0.0, 1.0);
    color += (flame(0) * seen.x + flame(1) * seen.y + flame(2) * seen.z) * uFlame;
  }
  outColor = vec4(color, 1.0);
}
`;
