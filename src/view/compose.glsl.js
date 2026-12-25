// Putting the frame together: the computed room + living flames + embers, then glow and color grading.

import { filmGas, recordedScene } from '../recorded/recording.glsl.js';
import { toneRead } from './tone.js';

const head = /* glsl */ `
precision highp float;
precision highp sampler3D;
`;

/** Half precision is enough for color, and the chips in phones and TV boxes compute it faster. Coordinates and time are marked highp. */
const soft = /* glsl */ `
precision mediump float;
precision mediump sampler3D;
`;

/** Flame color by heat. From the bottom up: dark red → orange → yellow → almost white. */
const flameColor = /* glsl */ `
vec3 flameColor(vec4 gas) {
  float h = max(gas.r, 1e-3), white = max(h - 0.62, 0.0);  // not exactly zero: 0 to the power of 1.5 gives "not a number" on Mali graphics chips
  vec3 c = vec3(1.00, 0.20, 0.022) * h * sqrt(h) * 2.4;
  c += vec3(1.00, 0.48, 0.085) * pow(max(h - 0.22, 1e-3), 1.8) * 7.5;
  c += vec3(1.00, 0.76, 0.34) * white * white * 15.0;
  float soot = smoothstep(0.0, 0.085, gas.b);            // right at the log the gas is still transparent, slightly bluish
  return c * mix(0.22, 1.0, soot) + vec3(0.015, 0.035, 0.12) * h * (1.0 - soot) * 0.5;
}
`;

/** Flames from the simulation: p is the place in the layer, 0..1. (From the video they are read by filmGas.) */
const liveGas = /* glsl */ `
uniform sampler2D uHeat;
vec4 gas(int layer, vec2 p) { return textureLod(uHeat, vec2((p.x + float(layer)) / 3.0, p.y), 0.0); }
`;

/**
 * How much light each third of the flames gives right now. The result is three pixels:
 * left, middle, right. It catches up with the real value smoothly, so that the light does not twitch.
 */
const probe = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
void main() {
  float third = floor(vUv.x * 3.0), sum = 0.0;
  for (int layer = 0; layer < 3; layer++)
    for (int y = 0; y < 14; y++)
      for (int x = 0; x < 6; x++) {
        // the flames take the middle of the area, from 0.2 to 0.8 of its width
        vec2 p = vec2(0.2 + (third + (float(x) + 0.5) / 6.0) * 0.2, (float(y) + 0.5) / 14.0 * 0.75);
        vec3 c = flameColor(gas(layer, p));
        sum += min(dot(c, vec3(0.35, 0.55, 0.1)), 4.0);
      }
  outColor = vec4(sum / 252.0, 0.0, 0.0, 1.0);
}
`;

/** A full-screen triangle that also reads the brightness of the flames for the whole frame. */
export const sceneVertex = /* glsl */ `
in vec3 position;
uniform sampler2D uProbe;
uniform float uGain;
out vec2 vUv;
flat out vec3 vFire;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  vec3 fire = vec3(texelFetch(uProbe, ivec2(0, 0), 0).r, texelFetch(uProbe, ivec2(1, 0), 0).r, texelFetch(uProbe, ivec2(2, 0), 0).r);
  // part of the light is shared: the flames light each other and the firebox walls, so there are no sharp dips
  float mean = dot(fire, vec3(0.3333));
  vFire = mix(fire, vec3(mean), 0.45) * uGain;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const liveScene = /* glsl */ `
in vec2 vUv;
flat in vec3 vFire;                 // brightness of the three thirds of the flames
uniform sampler2D uLayer[5];        // layers of light, see the top of bake.glsl.js
uniform sampler2D uDraft[5];        // the same ones, but a quick blurry draft
uniform float uSoft;                // how much of the draft to mix in
uniform sampler2D uHeat;
uniform sampler3D uNoise;
uniform vec4 uRect[3];              // where each flame layer is on the screen: corner and size
uniform float uTime, uAspect, uFlame, uEmbers, uFlash, uStill;
uniform vec3 uFireTint, uEmberTint;
uniform sampler2D uYard;            // the live view outside
uniform vec4 uGlass;                // where the glass is on the screen: corner and size; width 0 means no window
out vec4 outColor;

// Smooth reading (a cubic spline in four samples): the usual one shows the squares of the grid
vec4 smoothRead(sampler2D tex, vec2 uv) {
  vec2 size = vec2(textureSize(tex, 0));
  vec2 p = uv * size - 0.5, i = floor(p), f = p - i, r = 1.0 - f;
  vec2 w0 = r * r * r / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0;
  vec2 g0 = w0 + w1, g1 = 1.0 - g0;
  vec2 a = (i - 0.5 + w1 / g0) / size, b = (i + 1.5 + w3 / g1) / size;
  return (textureLod(tex, a, 0.0) * g0.x + textureLod(tex, vec2(b.x, a.y), 0.0) * g1.x) * g0.y
       + (textureLod(tex, vec2(a.x, b.y), 0.0) * g0.x + textureLod(tex, b, 0.0) * g1.x) * g1.y;
}

// A layer of light: the final picture, and while it is still noisy, half and half with the draft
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

  // heat haze: the picture behind the fire wavers a little above it
  vec2 q = (uv - uRect[1].xy) / uRect[1].zw;
  float hot = smoothstep(0.02, 0.2, q.x) * smoothstep(0.98, 0.8, q.x) * smoothstep(0.1, 0.35, q.y) * smoothstep(1.0, 0.6, q.y);
  float behind = LAYER(0).a;
  if (hot * behind > 0.0) {
    vec3 w = vec3(uv.x * 0.45 * uAspect, uv.y * 0.32 - uTime * 0.034, uTime * 0.012);
    uv += (vec2(n(w), n(w + 0.37)) - 0.5) * 0.0075 * hot * behind * min(1.5, dot(vFire, vec3(0.05)));
  }

  vec4 a = LAYER(0), b = LAYER(1), c = LAYER(2), d = LAYER(3), e = LAYER(4);

  // the embers breathe: the heat slowly flows from place to place
  float breath = 0.55 + 0.9 * n(vec3(vUv.x * uAspect * 0.30, vUv.y * 0.30, uTime * 0.010)) * n(vec3(vUv.x * uAspect * 1.1, vUv.y * 1.1, uTime * 0.026)) * 2.0;
  float glow = uEmbers * breath;

  vec3 color = (a.rgb * vFire.x + b.rgb * vFire.y + c.rgb * vFire.z) * uFireTint
             + d.rgb * uEmberTint * glow * 2.6
             + e.rgb * uStill;

  // the glowing-hot spots themselves: the hotter, the yellower
  float hotSpot = d.a * glow * (1.0 + uFlash);
  color += vec3(1.0, 0.17, 0.018) * hotSpot * 1.9 + vec3(1.0, 0.50, 0.11) * hotSpot * hotSpot * 1.5;

  // the ray flew out of the window: the yard is there
  vec2 g = (vUv - uGlass.xy) / max(uGlass.zw, vec2(1e-5));
  if (e.a > 0.0 && uGlass.z > 0.0 && max(abs(g.x - 0.5), abs(g.y - 0.5)) < 0.53)
    color += textureLod(uYard, clamp(g, 0.002, 0.998), 0.0).rgb * e.a;

  // three layers of flames; the masks in alpha hide the fire behind the logs and behind the edge of the firebox
  color += (flameColor(gasAt(0, vUv)) * a.a + flameColor(gasAt(1, vUv)) * b.a + flameColor(gasAt(2, vUv)) * c.a) * uFlame;
  outColor = vec4(color, 1.0);
}
`;

/** Two modes: each has its own way to read the flames and the light of the room, the rest is shared. */
export const LIVE = { probe: head + flameColor + liveGas + probe, scene: head + flameColor + liveScene };
export const RECORDED = { probe: head + flameColor + filmGas + probe, scene: soft + flameColor + filmGas + recordedScene };

/** The glow: shrink the picture step by step… */
export const downFragment = soft + /* glsl */ `
in highp vec2 vUv;
uniform sampler2D uSource;
uniform highp vec2 uTexel;
uniform float uFirst;
out vec4 outColor;
vec3 s(float x, float y) {
  vec3 c = textureLod(uSource, vUv + vec2(x, y) * uTexel, 0.0).rgb;
  // on the first step hold down single bright pixels, otherwise they flicker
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

/** …and build it back up: every step gives a halo of its own size. */
export const upFragment = soft + /* glsl */ `
in highp vec2 vUv;
uniform sampler2D uSource, uBase;
uniform highp vec2 uTexel;
uniform float uMix;
out vec4 outColor;
vec3 s(float x, float y) { return textureLod(uSource, vUv + vec2(x, y) * uTexel, 0.0).rgb; }
void main() {
  vec3 c = s(0.0, 0.0) * 4.0 + (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) * 2.0
         + s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0);
  outColor = vec4(mix(textureLod(uBase, vUv, 0.0).rgb, c / 16.0, uMix), 1.0);
}
`;

/** The last step: glow, brightness, film curve, vignette and a light grain. */
export const finalFragment = soft + toneRead + /* glsl */ `
in highp vec2 vUv;
uniform sampler2D uScene, uBloom;
uniform highp float uTime;
uniform float uExposure, uBloomAmount, uAspect, uFade;
out vec4 outColor;
void main() {
  vec3 c = mix(textureLod(uScene, vUv, 0.0).rgb, textureLod(uBloom, vUv, 0.0).rgb, uBloomAmount);
  vec2 v = (vUv - vec2(0.5, 0.46)) * vec2(min(uAspect, 1.9) / 1.6, 1.0);
  c *= 1.0 - 0.62 * smoothstep(0.32, 0.98, length(v));
  // grain of half a brightness step removes the bands on smooth shadows
  float g = fract(dot(gl_FragCoord.xy, vec2(0.75487767, 0.56984029)) + uTime * 7.31) - 0.5;
  outColor = vec4(develop(c * uExposure * uFade) + g / 255.0, 1.0);
}
`;
