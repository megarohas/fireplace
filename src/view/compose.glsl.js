// Сборка кадра: просчитанная комната + живое пламя + угли, потом свечение и цветокоррекция.

import { filmGas, recordedScene } from '../recorded/recording.glsl.js';

const head = /* glsl */ `
precision highp float;
precision highp sampler3D;
`;

/** Цвет пламени по жару. Снизу вверх: тёмно-красный → оранжевый → жёлтый → почти белый. */
const flameColor = /* glsl */ `
vec3 flameColor(vec4 gas) {
  float h = max(gas.r, 1e-5);                            // не ровно ноль: pow(0, 1.5) на видеочипах Mali даёт «не число»
  vec3 c = vec3(1.00, 0.20, 0.022) * pow(h, 1.5) * 2.4;
  c += vec3(1.00, 0.48, 0.085) * pow(max(h - 0.22, 0.0), 1.8) * 7.5;
  c += vec3(1.00, 0.76, 0.34) * pow(max(h - 0.62, 0.0), 2.0) * 15.0;
  float soot = smoothstep(0.0, 0.085, gas.b);            // у полена газ ещё прозрачный, чуть синеватый
  return c * mix(0.22, 1.0, soot) + vec3(0.015, 0.035, 0.12) * h * (1.0 - soot) * 0.5;
}
`;

/** Пламя из симуляции: p — место в слое, 0..1. (Из видео его читает filmGas.) */
const liveGas = /* glsl */ `
uniform sampler2D uHeat;
vec4 gas(int layer, vec2 p) { return textureLod(uHeat, vec2((p.x + float(layer)) / 3.0, p.y), 0.0); }
`;

/**
 * Сколько света даёт каждая треть пламени прямо сейчас. Результат — три пикселя:
 * левый, средний, правый. Плавно догоняет настоящее значение, чтобы свет не дёргался.
 */
const probe = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
void main() {
  float third = floor(vUv.x * 3.0), sum = 0.0;
  for (int layer = 0; layer < 3; layer++)
    for (int y = 0; y < 14; y++)
      for (int x = 0; x < 6; x++) {
        // пламя занимает середину области, от 0.2 до 0.8 её ширины
        vec2 p = vec2(0.2 + (third + (float(x) + 0.5) / 6.0) * 0.2, (float(y) + 0.5) / 14.0 * 0.75);
        vec3 c = flameColor(gas(layer, p));
        sum += min(dot(c, vec3(0.35, 0.55, 0.1)), 4.0);
      }
  outColor = vec4(sum / 252.0, 0.0, 0.0, 1.0);
}
`;

/** Полноэкранный треугольник, который заодно читает яркость пламени для всего кадра. */
export const sceneVertex = /* glsl */ `
in vec3 position;
uniform sampler2D uProbe;
uniform float uGain;
out vec2 vUv;
flat out vec3 vFire;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  vec3 fire = vec3(texelFetch(uProbe, ivec2(0, 0), 0).r, texelFetch(uProbe, ivec2(1, 0), 0).r, texelFetch(uProbe, ivec2(2, 0), 0).r);
  // часть света общая: языки освещают друг друга и стенки топки, резких провалов не бывает
  float mean = dot(fire, vec3(0.3333));
  vFire = mix(fire, vec3(mean), 0.45) * uGain;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const liveScene = /* glsl */ `
in vec2 vUv;
flat in vec3 vFire;                 // яркость трёх третей пламени
uniform sampler2D uLayer[5];        // слои света, см. начало bake.glsl.js
uniform sampler2D uDraft[5];        // они же, но быстрый размытый черновик
uniform float uSoft;                // сколько черновика подмешать
uniform sampler2D uHeat;
uniform sampler3D uNoise;
uniform vec4 uRect[3];              // где на экране лежит каждый слой пламени: угол и размер
uniform float uTime, uAspect, uFlame, uEmbers, uFlash, uStill;
uniform vec3 uFireTint, uEmberTint;
uniform sampler2D uYard;            // живой вид за окном
uniform vec4 uGlass;                // где на экране стекло: угол и размер; ширина 0 — окна нет
out vec4 outColor;

// Сглаженное чтение (кубический сплайн за четыре выборки): с обычным видны квадратики сетки
vec4 smoothRead(sampler2D tex, vec2 uv) {
  vec2 size = vec2(textureSize(tex, 0));
  vec2 p = uv * size - 0.5, i = floor(p), f = p - i, r = 1.0 - f;
  vec2 w0 = r * r * r / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0;
  vec2 g0 = w0 + w1, g1 = 1.0 - g0;
  vec2 a = (i - 0.5 + w1 / g0) / size, b = (i + 1.5 + w3 / g1) / size;
  return (textureLod(tex, a, 0.0) * g0.x + textureLod(tex, vec2(b.x, a.y), 0.0) * g1.x) * g0.y
       + (textureLod(tex, vec2(a.x, b.y), 0.0) * g0.x + textureLod(tex, b, 0.0) * g1.x) * g1.y;
}

// Слой света: чистовик, а пока он шумит — пополам с черновиком
#define LAYER(i) (uSoft > 0.0 ? mix(textureLod(uLayer[i], uv, 0.0), smoothRead(uDraft[i], uv), uSoft) : textureLod(uLayer[i], uv, 0.0))

vec4 gasAt(int layer, vec2 uv) {
  vec2 p = (uv - uRect[layer].xy) / uRect[layer].zw;
  if (p.x <= 0.004 || p.x >= 0.996 || p.y <= 0.0 || p.y >= 1.0) return vec4(0.0);
  float edge = smoothstep(0.0, 0.06, p.x) * smoothstep(1.0, 0.94, p.x) * smoothstep(1.0, 0.85, p.y);
  vec4 g = smoothRead(uHeat, vec2((p.x + float(layer)) / 3.0, p.y));
  g.r *= edge;
  return g;
}

float n(vec3 p) { return textureLod(uNoise, p, 0.0).r; }

void main() {
  vec2 uv = vUv;

  // дрожание воздуха: над огнём картинка за ним чуть плывёт
  vec2 q = (uv - uRect[1].xy) / uRect[1].zw;
  float hot = smoothstep(0.02, 0.2, q.x) * smoothstep(0.98, 0.8, q.x) * smoothstep(0.1, 0.35, q.y) * smoothstep(1.0, 0.6, q.y);
  float behind = LAYER(0).a;
  if (hot * behind > 0.0) {
    vec3 w = vec3(uv.x * 0.45 * uAspect, uv.y * 0.32 - uTime * 0.034, uTime * 0.012);
    uv += (vec2(n(w), n(w + 0.37)) - 0.5) * 0.0075 * hot * behind * min(1.5, dot(vFire, vec3(0.05)));
  }

  vec4 a = LAYER(0), b = LAYER(1), c = LAYER(2), d = LAYER(3), e = LAYER(4);

  // угли дышат: жар медленно перетекает с места на место
  float breath = 0.55 + 0.9 * n(vec3(vUv.x * uAspect * 0.30, vUv.y * 0.30, uTime * 0.010)) * n(vec3(vUv.x * uAspect * 1.1, vUv.y * 1.1, uTime * 0.026)) * 2.0;
  float glow = uEmbers * breath;

  vec3 color = (a.rgb * vFire.x + b.rgb * vFire.y + c.rgb * vFire.z) * uFireTint
             + d.rgb * uEmberTint * glow * 2.6
             + e.rgb * uStill;

  // сами раскалённые места: чем жарче, тем желтее
  float hotSpot = d.a * glow * (1.0 + uFlash);
  color += vec3(1.0, 0.17, 0.018) * hotSpot * 1.9 + vec3(1.0, 0.50, 0.11) * hotSpot * hotSpot * 1.5;

  // в окно луч улетел наружу: там двор
  vec2 g = (vUv - uGlass.xy) / max(uGlass.zw, vec2(1e-5));
  if (e.a > 0.0 && uGlass.z > 0.0 && max(abs(g.x - 0.5), abs(g.y - 0.5)) < 0.53)
    color += textureLod(uYard, clamp(g, 0.002, 0.998), 0.0).rgb * e.a;

  // три слоя пламени; маски в альфе прячут огонь за поленьями и за краем топки
  color += (flameColor(gasAt(0, vUv)) * a.a + flameColor(gasAt(1, vUv)) * b.a + flameColor(gasAt(2, vUv)) * c.a) * uFlame;
  outColor = vec4(color, 1.0);
}
`;

/** Два режима: у каждого свой способ читать пламя и свет комнаты, всё остальное общее. */
export const LIVE = { probe: head + flameColor + liveGas + probe, scene: head + flameColor + liveScene };
export const RECORDED = { probe: head + flameColor + filmGas + probe, scene: head + flameColor + filmGas + recordedScene };

/** Свечение: уменьшаем картинку по ступенькам… */
export const downFragment = head + /* glsl */ `
in vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uFirst;
out vec4 outColor;
vec3 s(float x, float y) {
  vec3 c = textureLod(uSource, vUv + vec2(x, y) * uTexel, 0.0).rgb;
  // на первой ступеньке придавливаем отдельные яркие точки, иначе они мигают
  return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.08) : c;
}
void main() {
  vec3 c = (s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0)) * 0.125;
  c += (s(-2.0, -2.0) + s(2.0, -2.0) + s(-2.0, 2.0) + s(2.0, 2.0)) * 0.03125;
  c += (s(0.0, -2.0) + s(-2.0, 0.0) + s(2.0, 0.0) + s(0.0, 2.0)) * 0.0625;
  c += s(0.0, 0.0) * 0.125;
  outColor = vec4(c, 1.0);
}
`;

/** …и собираем обратно: каждая ступенька даёт ореол своего размера. */
export const upFragment = head + /* glsl */ `
in vec2 vUv;
uniform sampler2D uSource, uBase;
uniform vec2 uTexel;
uniform float uMix;
out vec4 outColor;
vec3 s(float x, float y) { return textureLod(uSource, vUv + vec2(x, y) * uTexel, 0.0).rgb; }
void main() {
  vec3 c = s(0.0, 0.0) * 4.0 + (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) * 2.0
         + s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0);
  outColor = vec4(mix(textureLod(uBase, vUv, 0.0).rgb, c / 16.0, uMix), 1.0);
}
`;

/** Последний шаг: свечение, яркость, плёночная кривая, виньетка и лёгкое зерно. */
export const finalFragment = head + /* glsl */ `
in vec2 vUv;
uniform sampler2D uScene, uBloom;
uniform float uExposure, uBloomAmount, uTime, uAspect, uFade;
out vec4 outColor;

// Плёночная кривая ACES (приближение Стивена Хилла): яркий огонь уходит в жёлтый и белый,
// а не обрезается плоским пятном
vec3 film(vec3 c) {
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
}
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  vec3 c = mix(textureLod(uScene, vUv, 0.0).rgb, textureLod(uBloom, vUv, 0.0).rgb, uBloomAmount);
  vec2 v = (vUv - vec2(0.5, 0.46)) * vec2(min(uAspect, 1.9) / 1.6, 1.0);
  c *= 1.0 - 0.62 * smoothstep(0.32, 0.98, length(v));
  c = film(c * uExposure * uFade);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  // зерно в полступеньки яркости убирает полосы на плавных тенях
  float g = grain(gl_FragCoord.xy + fract(uTime * 7.31) * 61.0) + grain(gl_FragCoord.yx + 17.0 + fract(uTime * 3.17) * 47.0) - 1.0;
  outColor = vec4(c + g / 255.0, 1.0);
}
`;
