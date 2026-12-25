// What is seen in the window, in two layers:
//   backdropFragment — the yard, the sky and the smoke: everything slow, recomputed ten times a second;
//   glassFragment    — on top of it snow, rain, leaves and the glass itself with drops: every frame.
// Coordinates p: 0..1 over the width and height of the glass, (0, 0) is the bottom left corner.

export const FLIES = 11;       // how many fireflies

const head = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;
uniform float uTime, uRain, uSnow, uShape;   // uShape: width of the glass divided by its height
uniform vec4 uLife;                          // what flies in clear weather: petals, fireflies, leaves, smoke from the chimney
uniform sampler3D uNoise;
float n(vec3 p) { return textureLod(uNoise, p / 64.0, 0.0).r; }
float cloud(vec3 p) { return n(p) * 0.55 + n(p * 2.1 + 7.0) * 0.28 + n(p * 4.3 + 3.0) * 0.17; }
vec3 hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
const vec2 LAMP = vec2(0.285, 0.585);
// How much light the lamp gives here: it lights up snowflakes, drops and fog
float lampGlow(vec2 p) { vec2 d = (p - LAMP) * vec2(uShape, 1.0); return 1.0 / (1.0 + dot(d, d) * 90.0); }
`;

/** The yard, the sky and the smoke. rgb is the color, a is the depth: with it the snow hides behind the trees. */
export const backdropFragment = head + /* glsl */ `
uniform sampler2D uNow, uNext;       // the pictures: the current season and the one that is fading in
uniform vec3 uGainNow, uGainNext;    // brightness of the lamp, the moon and the sky
uniform float uBlend;                // 0: uNow is visible, 1: uNext
uniform vec3 uRange;

const vec2 TILE = vec2(480.0, 784.0);
const vec2 MOON = vec2(0.17, 0.885), CHIMNEY = vec2(0.445, 0.665);

vec3 tile(sampler2D t, vec2 at, vec2 p) {
  return textureLod(t, (at + clamp(p, 0.75 / TILE, 1.0 - 0.75 / TILE)) / vec2(3.0, 2.0), 0.0).rgb;
}
vec3 light(vec3 c, float range) { return pow(c, vec3(2.2)) * range; }

// The yard without the sky. rgb is the color, a is where the sky is; depth is the depth
vec4 yard(sampler2D t, vec3 gain, vec2 p, out float depth) {
  // branches and grass sway: we shift the picture where the sway tile allows it
  float sway = tile(t, vec2(1.0, 0.0), p).r, wind = 0.6 + 1.6 * uRain + 0.3 * uSnow;
  vec3 w = vec3(p.x * 9.0, p.y * 7.0, uTime * 0.9);
  p += sway * wind * vec2(n(w) - 0.5 + 0.35 * sin(uTime * 0.7 + p.y * 5.0) * 0.5, (n(w + 21.0) - 0.5) * 0.5) * vec2(0.0075 / uShape, 0.0075);
  float cover = max(uRain, uSnow);                  // clouds: no moon, but the sky itself is brighter
  vec3 c = light(tile(t, vec2(0.0, 1.0), p), uRange.x) * gain.x
         + light(tile(t, vec2(1.0, 1.0), p), uRange.y) * gain.y * (1.0 - 0.94 * cover)
         + light(tile(t, vec2(2.0, 1.0), p), uRange.z) * gain.z * (1.0 + 1.5 * uSnow + 0.3 * uRain);
  depth = tile(t, vec2(0.0, 0.0), p).r;
  return vec4(c, tile(t, vec2(2.0, 0.0), p).r);
}

vec3 skyAt(vec2 p) {
  float high = smoothstep(0.55, 1.0, p.y), cover = max(uRain, uSnow);
  vec3 c = mix(vec3(0.034, 0.052, 0.105), vec3(0.007, 0.013, 0.038), high);
  // stars: one per cell, each with its own brightness and twinkle
  vec2 q = p * vec2(uShape, 1.0) * 52.0, cell = floor(q);
  vec3 h = hash(cell + 3.0);
  float star = smoothstep(0.125, 0.0, length(fract(q) - 0.2 - 0.6 * h.xy)) * pow(h.z, 9.0);
  c += vec3(0.85, 0.92, 1.0) * star * (0.75 + 0.25 * sin(uTime * (1.0 + 3.0 * h.x) + h.y * 40.0)) * 1.7;
  // the moon with its dark seas and a halo around it
  vec2 m = (p - MOON) * vec2(uShape, 1.0);
  float r = length(m), disc = smoothstep(0.0225, 0.0205, r);
  c += vec3(0.62, 0.74, 1.0) * (0.022 / (1.0 + r * r * 700.0) + 0.05 * exp(-r * 13.0));
  c = mix(c, vec3(1.25, 1.22, 1.10) * (0.60 + 0.62 * smoothstep(0.25, 0.75, cloud(vec3(m * 120.0, 4.0)))), disc);
  // light clouds on a clear night, solid clouds in bad weather
  vec3 drift = vec3(p.x * uShape * 7.0 + uTime * 0.045, p.y * 15.0, uTime * 0.012);
  float wisp = smoothstep(0.50, 0.85, cloud(drift));
  c = mix(c, vec3(0.050, 0.064, 0.105) + vec3(0.30, 0.34, 0.42) * exp(-r * 11.0), wisp * 0.55 * (1.0 - cover));
  float thick = cloud(drift * vec3(0.8, 0.7, 2.0) + 40.0);
  vec3 grey = mix(vec3(0.030, 0.036, 0.052), vec3(0.082, 0.090, 0.118), uSnow / max(cover, 1e-3));
  return mix(c, grey * (0.55 + 0.95 * thick) * (1.25 - 0.45 * high), cover);
}

void main() {
  vec2 p = vUv;
  float depth, cover = max(uRain, uSnow);
  vec4 c = yard(uNow, uGainNow, p, depth);
  if (uBlend > 0.0) { float d2; vec4 c2 = yard(uNext, uGainNext, p, d2); c = mix(c, c2, uBlend); depth = mix(depth, d2, uBlend); }

  // the distance drowns in haze: a tiny bit at night, noticeably in snow and rain
  vec3 haze = mix(vec3(0.026, 0.038, 0.072), mix(vec3(0.040, 0.047, 0.064), vec3(0.088, 0.096, 0.122), uSnow / max(cover, 1e-3)), cover);
  float far = depth * depth * (3.0 - 2.0 * depth);
  vec3 color = mix(c.rgb, haze, far * mix(0.14, 0.62, cover));

  // smoke from the chimney
  vec2 s = (p - CHIMNEY) * vec2(uShape, 1.0);
  if (uLife.w > 0.0 && s.y > -0.005) {
    float bend = s.x - s.y * 0.35 - 0.03 * sin(s.y * 14.0 - uTime * 0.35) * smoothstep(0.0, 0.2, s.y), wide = 0.010 + s.y * 0.16;
    float puff = smoothstep(1.0, 0.1, abs(bend) / wide) * smoothstep(0.32, 0.03, s.y) * smoothstep(0.32, 0.72, cloud(vec3(s.x * 34.0, s.y * 26.0 - uTime * 0.9, uTime * 0.15)));
    // the smoke is visible only against the sky and the far forest
    color = mix(color, haze * 1.7 + vec3(0.035, 0.036, 0.042), puff * 0.75 * uLife.w * smoothstep(0.55, 0.75, depth));
  }
  color = mix(color, skyAt(p), c.a);
  if (uLife.w > 0.0 && s.y > -0.005 && c.a > 0.0) {
    float bend = s.x - s.y * 0.35 - 0.03 * sin(s.y * 14.0 - uTime * 0.35) * smoothstep(0.0, 0.2, s.y), wide = 0.010 + s.y * 0.16;
    float puff = smoothstep(1.0, 0.1, abs(bend) / wide) * smoothstep(0.32, 0.03, s.y) * smoothstep(0.32, 0.72, cloud(vec3(s.x * 34.0, s.y * 26.0 - uTime * 0.9, uTime * 0.15)));
    color = mix(color, haze * 1.7 + vec3(0.035, 0.036, 0.042), puff * 0.75 * uLife.w * c.a);
  }

  // the halo of the lamp in damp air
  float glow = lampGlow(p);
  color += vec3(1.0, 0.60, 0.26) * (0.018 + 0.085 * cover) * glow * glow * 1.6;

  outColor = vec4(max(color, 0.0), depth);
}
`;

/** The weather and the glass: in the rain drops run down it and the yard is seen upside down in each of them, in winter there is frost in the corners. */
export const glassFragment = head + /* glsl */ `
uniform sampler2D uOutside;
uniform float uFrost;
uniform vec3 uFly[${FLIES}];                   // fireflies: the place and brightness of each one

// A layer of snowflakes: scale is how many cells fit in the height of the window, size is the size as a share of a cell
float flakes(vec2 p, float scale, float speed, float size, float seed) {
  vec2 q = vec2(p.x * uShape, p.y) * scale;
  q.y += uTime * speed;
  q.x += 0.35 * sin(uTime * 0.31 + p.y * 3.0 + seed) + uTime * speed * 0.16;
  vec2 cell = floor(q);
  vec3 h = hash(cell + seed * 17.0);
  vec2 at = 0.5 + (h.xy - 0.5) * 0.62 + 0.10 * vec2(sin(uTime * (0.7 + h.x) + h.y * 6.28), 0.0);
  float r = size * (0.55 + 0.45 * h.z);
  return smoothstep(r, r * 0.25, length(fract(q) - at)) * step(0.22, h.z);
}

// A layer of rain: thin slanted dashes
float streaks(vec2 p, float scale, float speed, float seed) {
  p.x = p.x * uShape + p.y * 0.055;
  float column = floor(p.x * scale), h = hash(vec2(column, seed)).x;
  float y = p.y * scale * 0.085 + uTime * speed * (0.85 + 0.3 * h) + h * 31.0;
  vec3 k = hash(vec2(column + seed * 9.0, floor(y)));
  float x = fract(p.x * scale) - 0.25 - 0.5 * k.x, t = fract(y);
  return smoothstep(0.09, 0.0, abs(x)) * smoothstep(0.0, 0.25, t) * smoothstep(0.62, 0.30, t) * step(0.45, k.y);
}

// A leaf or a petal whirling in the air
float falling(vec2 p, float scale, float speed, float size, float seed) {
  vec2 q = vec2(p.x * uShape, p.y) * scale;
  q.y += uTime * speed; q.x += 0.55 * sin(uTime * 0.45 + p.y * 4.0 + seed) + uTime * speed * 0.35;
  vec3 h = hash(floor(q) + seed * 23.0);
  if (h.z < 0.80) return 0.0;
  vec2 d = fract(q) - 0.5 - (h.xy - 0.5) * 0.5;
  float a = uTime * (0.8 + h.x) + h.y * 6.28, flip = 0.25 + 0.75 * abs(cos(uTime * (1.3 + h.y) + h.x * 9.0));
  d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
  return smoothstep(1.0, 0.7, length(d / (size * vec2(1.0, 0.55 * flip))));
}

// Everything that flies between the yard and the glass
vec3 weather(vec2 p, vec3 color, float depth) {
  float glow = lampGlow(p);
  // drops break against the ground: short sparkles, brighter under the lamp
  if (uRain > 0.0 && p.y < 0.25) {
    vec2 q = p * vec2(uShape * 95.0, 150.0), cell = floor(q);
    float beat = uTime * 2.3 + hash(cell).x * 9.0;
    vec3 h = hash(cell + floor(beat) * 7.0);
    vec2 d = (p - vec2(LAMP.x, 0.17)) * vec2(uShape * 4.0, 7.0);
    color += (vec3(0.03, 0.035, 0.045) + vec3(0.75, 0.45, 0.19) / (1.0 + dot(d, d) * 5.0)) * uRain * (1.0 - depth * depth * (3.0 - 2.0 * depth)) * step(0.70, h.z)
           * smoothstep(0.30, 0.05, length(fract(q) - 0.3 - 0.4 * h.xy)) * smoothstep(0.25, 0.0, fract(beat)) * smoothstep(0.25, 0.20, p.y);
  }
  if (uSnow > 0.0) {
    vec3 lit = vec3(0.150, 0.170, 0.215) + vec3(1.0, 0.66, 0.34) * glow * 0.75;
    float snow = 0.0;
    if (depth > 0.45) snow += flakes(p, 60.0, 5.0, 0.17, 1.0) * 0.45 * smoothstep(0.45, 0.60, depth);    // the far ones are behind the trees
    if (depth > 0.22) snow += flakes(p, 38.0, 4.2, 0.17, 2.0) * 0.60 * smoothstep(0.22, 0.36, depth);
    if (depth > 0.05) snow += flakes(p, 25.0, 3.6, 0.17, 3.0) * 0.75 * smoothstep(0.05, 0.12, depth);
    snow += flakes(p, 16.0, 3.0, 0.16, 4.0) * 0.90;
    snow += flakes(p, 10.0, 2.5, 0.15, 5.0);
    snow += flakes(p, 6.0, 2.0, 0.13, 6.0) * 0.8;                                       // right at the glass
    color += lit * snow * uSnow;
  }
  if (uRain > 0.0) {
    vec3 lit = vec3(0.050, 0.060, 0.080) + vec3(1.0, 0.66, 0.34) * glow * 0.70;
    float rain = streaks(p, 150.0, 6.0, 1.0) * 0.5 * smoothstep(0.25, 0.4, depth) + streaks(p, 90.0, 5.2, 2.0) * 0.8 + streaks(p, 52.0, 4.6, 3.0);
    color += lit * rain * uRain;
  }

  float calm = 1.0 - max(uRain, uSnow);
  if (uLife.x * calm > 0.0) {
    vec3 lit = vec3(0.115, 0.095, 0.125) + vec3(1.0, 0.62, 0.42) * glow * 0.8;
    color = mix(color, lit, (falling(p, 11.0, 0.42, 0.10, 1.0) + falling(p, 17.0, 0.55, 0.10, 2.0)) * uLife.x * calm);
  }
  if (uLife.z * calm > 0.0) {
    vec3 lit = vec3(0.060, 0.026, 0.012) + vec3(1.0, 0.38, 0.08) * glow * 0.75;
    color = mix(color, lit, (falling(p, 8.0, 0.50, 0.13, 3.0) + falling(p, 13.0, 0.62, 0.13, 4.0)) * uLife.z * calm);
  }
  if (uLife.y * calm > 0.0 && p.y < 0.6) {                                               // fireflies: a dot and a faint halo
    float light = 0.0;
    for (int i = 0; i < ${FLIES}; i++) {
      vec2 d = (p - uFly[i].xy) * vec2(uShape, 1.0); float far = dot(d, d);
      light += uFly[i].z * (1.6 * smoothstep(1.0e-5, 0.6e-6, far) + 0.00004 / (far + 0.0002));
    }
    color += vec3(0.72, 1.0, 0.22) * light * uLife.y * calm;
  }
  return color;
}

// Drops in cells: some appear and dry out. xy is where the light bends, z is whether there is a drop
vec3 beads(vec2 q, float scale, float seed, float amount) {
  q *= scale; vec2 cell = floor(q);
  vec3 h = hash(cell + seed * 13.0);
  float life = fract(uTime * (0.035 + 0.05 * h.x) + h.y), r = (0.16 + 0.26 * h.z * h.z) * smoothstep(0.0, 0.10, life) * smoothstep(1.0, 0.75, life) * step(1.0 - amount, hash(cell + 71.0).x);
  vec2 d = fract(q) - 0.5 - (h.xy - 0.5) * 0.40;
  d.y *= 0.88;
  float k = length(d) / max(r, 1e-3);
  return k < 1.0 ? vec3(d / r, smoothstep(1.0, 0.86, k)) : vec3(0.0);
}

// Drops that slide down in jerks and leave a trail of tiny ones behind
vec3 runners(vec2 q, float columns, float seed) {
  float x = q.x * columns, column = floor(x);
  vec3 h = hash(vec2(column, seed));
  float t = uTime * (0.055 + 0.075 * h.x) + h.y * 9.0, k = floor(t), f = fract(t);
  vec3 g = hash(vec2(column + k * 3.0, seed + 5.0));
  if (g.x > 0.55) return vec3(0.0);
  float drop = 1.08 - 1.25 * (f + 0.055 * sin(f * 25.0 + g.y * 6.0));     // jerks: now it crawls, now it stands still
  float path = 0.5 + 0.22 * (g.y - 0.5) + 0.10 * sin(q.y * 19.0 + g.z * 20.0) + 0.05 * sin(q.y * 47.0);
  vec2 d = vec2((x - column - path) / columns, q.y - drop), size = vec2(0.0075, 0.0100) * (0.75 + 0.5 * g.z);
  d.y *= d.y > 0.0 ? 0.62 : 1.0;                                           // the tail points up
  float r = length(d / size);
  if (r < 1.0) return vec3(d / size, smoothstep(1.0, 0.85, r));
  // the trail
  if (q.y > drop && abs(x - column - path) < 0.16) {
    vec2 c = vec2((x - column - path) / columns, (fract(q.y * 62.0) - 0.5) / 62.0);
    float left = smoothstep(0.45, 0.05, q.y - drop), rr = 0.0036 * left * (0.5 + 0.8 * hash(vec2(floor(q.y * 62.0), column)).x), kk = length(c) / max(rr, 1e-5);
    if (kk < 1.0) return vec3(c / rr, smoothstep(1.0, 0.8, kk));
  }
  return vec3(0.0);
}

void main() {
  vec2 q = vUv * vec2(uShape, 1.0);
  vec4 back = textureLod(uOutside, vUv, 0.0);
  vec3 color = weather(vUv, back.rgb, back.a);
  if (uRain > 0.0) {
    vec3 d = runners(q, 11.0, 1.0);
    if (d.z == 0.0) d = runners(q + vec2(0.041, 0.0), 14.0, 2.0);
    if (d.z == 0.0) d = beads(q, 30.0, 1.0, 0.42);
    if (d.z == 0.0) d = beads(q + 0.37, 62.0, 2.0, 0.40);
    if (d.z > 0.0) {
      // a drop is a small lens: it shows the yard upside down
      vec2 at = clamp(vUv - d.xy * vec2(0.26, 0.20) * (0.6 + 0.6 * dot(d.xy, d.xy)), 0.01, 0.99);
      vec3 inside = textureLod(uOutside, at, 2.0).rgb * 1.12;
      inside *= 1.0 - 0.55 * smoothstep(0.55, 1.0, length(d.xy)) * smoothstep(-0.3, 0.7, d.y);   // the dark upper edge
      inside += vec3(0.10, 0.12, 0.16) * smoothstep(0.30, 0.10, length(d.xy - vec2(-0.25, 0.42)));
      color = mix(color, inside, d.z * uRain);
    }
  }
  if (uFrost > 0.0) {
    // frost grows from the corners of every pane
    vec2 pane = fract(vUv * vec2(2.0, 3.0)), edge = min(pane, 1.0 - pane) * vec2(0.5 * uShape, 0.3333);
    float corner = 1.0 - smoothstep(0.0, 0.085, length(edge) * 0.62 + min(edge.x, edge.y) * 0.75);
    if (corner > 0.0) {
      vec3 a = vec3(q * 120.0, 1.0);
      float crystals = abs(n(a) - n(a.yxz * vec3(0.9, 1.1, 1.0) + 9.0)), fine = n(vec3(q * 420.0, 3.0));
      float ice = smoothstep(0.25, 1.0, corner + 0.55 * (n(vec3(q * 34.0, 6.0)) - 0.5)) * (0.30 + 0.9 * smoothstep(0.30, 0.0, crystals) * (0.4 + 0.6 * fine));
      color = mix(color, textureLod(uOutside, vUv, 3.0).rgb * 0.65 + vec3(0.085, 0.098, 0.125), clamp(ice, 0.0, 0.85) * uFrost);
    }
  }
  outColor = vec4(color, 1.0);
}
`;
