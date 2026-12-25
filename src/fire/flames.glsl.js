// Flame shaders: a small simulation of hot gas.
//
// Fire is not a bunch of circles and not a picture, it is a flow: hot gas rises, swirls
// and cools down. We compute it on a grid: every cell holds velocity, pressure and heat.
//
// The flames have three layers (behind the logs, between them and in front of them). All the layers sit
// side by side in one texture, left to right, so a single pass computes all three.

const common = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
const float LAYERS = 3.0;
uniform vec2 uTexel;    // cell size in texture coordinates
uniform vec2 uSize;     // width and height of the area in meters
uniform float uDt;
uniform float uTime;

// Read a neighboring point without straying into another layer
vec4 at(sampler2D tex, vec2 uv, vec2 shift) {
  float layer = floor(vUv.x * LAYERS), edge = uTexel.x * 0.5;
  vec2 p = uv + shift;
  p.x = clamp(p.x, layer / LAYERS + edge, (layer + 1.0) / LAYERS - edge);
  p.y = clamp(p.y, uTexel.y * 0.5, 1.0 - uTexel.y * 0.5);
  return textureLod(tex, p, 0.0);
}
// Place of the cell in meters: x from the middle of the firebox, y from its floor
vec2 place() { return vec2((fract(vUv.x * LAYERS) - 0.5) * uSize.x, vUv.y * uSize.y); }
// Meters per second → shift in texture coordinates per step
vec2 travel(vec2 v) { return v * uDt / vec2(uSize.x * LAYERS, uSize.y); }
`;

/** Step 1. The gas carries itself, the heat pulls it up, turbulence tears it into tongues. */
export const moveFragment = common + /* glsl */ `
uniform sampler2D uVelocity, uHeat, uCurl;
uniform sampler3D uNoise;
uniform float uLift, uSwirl, uGust, uDraft, uStretch, uDrag;
out vec4 outColor;

float n(vec3 p) { return textureLod(uNoise, p, 0.0).r; }
// A swirling field: curls that have no source anywhere
vec2 gust(vec3 p) {
  const float e = 0.006;
  float c = n(p);
  return vec2(n(p + vec3(0.0, e, 0.0)) - c, c - n(p + vec3(e, 0.0, 0.0))) / e;
}

void main() {
  vec2 v = at(uVelocity, vUv, -travel(at(uVelocity, vUv, vec2(0.0)).xy)).xy;
  float heat = at(uHeat, vUv, vec2(0.0)).r;
  vec2 p = place();
  float layer = floor(vUv.x * LAYERS);

  v.y += uLift * heat * uDt;
  vec3 q = vec3(p.x * 0.07, p.y * 0.045 - uTime * 0.05, layer * 0.31 + uTime * 0.017);
  v += (gust(q) * 0.5 + gust(q * 2.6 + 0.4) * 0.4) * uGust * (0.1 + heat) * uDt;

  // spin up the swirls that the grid has already smeared
  float l = abs(at(uCurl, vUv, vec2(-uTexel.x, 0.0)).r), r = abs(at(uCurl, vUv, vec2(uTexel.x, 0.0)).r);
  float b = abs(at(uCurl, vUv, vec2(0.0, -uTexel.y)).r), t = abs(at(uCurl, vUv, vec2(0.0, uTexel.y)).r);
  vec2 g = vec2(r - l, t - b);
  g /= length(g) + 1e-4;
  v += vec2(g.y, -g.x) * at(uCurl, vUv, vec2(0.0)).r * uSwirl * uDt;

  // draft: the higher, the faster the gas and the more it is squeezed towards the middle, and this
  // stretches the flames into tongues; without a draft they would roll around the firebox like mushrooms
  vec2 draft = vec2(-p.x * uStretch * 0.8, uDraft + p.y * uStretch);
  v += (draft - v) * (1.0 - exp(-uDt * vec2(uDrag * 1.3, uDrag)));
  if (vUv.y < uTexel.y * 1.5) v.y = max(v.y, 0.0);                // the floor of the firebox
  outColor = vec4(clamp(v, vec2(-6.0), vec2(6.0)), 0.0, 1.0);
}
`;

/** How much the gas swirls in a cell. */
export const curlFragment = common + /* glsl */ `
uniform sampler2D uVelocity;
out vec4 outColor;
void main() {
  float l = at(uVelocity, vUv, vec2(-uTexel.x, 0.0)).y, r = at(uVelocity, vUv, vec2(uTexel.x, 0.0)).y;
  float b = at(uVelocity, vUv, vec2(0.0, -uTexel.y)).x, t = at(uVelocity, vUv, vec2(0.0, uTexel.y)).x;
  outColor = vec4((r - l - t + b) * 0.5, 0.0, 0.0, 1.0);
}
`;

/** Step 2. Gas does not compress: find the pressure that removes the places where too much of it has "poured in". */
export const divergenceFragment = common + /* glsl */ `
uniform sampler2D uVelocity, uHeat;
uniform float uExpand;
out vec4 outColor;
void main() {
  float l = at(uVelocity, vUv, vec2(-uTexel.x, 0.0)).x, r = at(uVelocity, vUv, vec2(uTexel.x, 0.0)).x;
  float b = at(uVelocity, vUv, vec2(0.0, -uTexel.y)).y, t = at(uVelocity, vUv, vec2(0.0, uTexel.y)).y;
  // gas that has just caught fire expands
  outColor = vec4((r - l + t - b) * 0.5 - uExpand * at(uHeat, vUv, vec2(0.0)).g, 0.0, 0.0, 1.0);
}
`;

export const pressureFragment = common + /* glsl */ `
uniform sampler2D uPressure, uDivergence;
out vec4 outColor;
void main() {
  // the sides and the top are open: the pressure there is that of the room, which is zero; at the bottom is the floor of the firebox
  float x = fract(vUv.x * LAYERS), dx = uTexel.x * LAYERS;
  float s = at(uPressure, vUv, vec2(0.0, -uTexel.y)).r;
  s += x < dx ? 0.0 : at(uPressure, vUv, vec2(-uTexel.x, 0.0)).r;
  s += x > 1.0 - dx ? 0.0 : at(uPressure, vUv, vec2(uTexel.x, 0.0)).r;
  s += vUv.y > 1.0 - uTexel.y ? 0.0 : at(uPressure, vUv, vec2(0.0, uTexel.y)).r;
  outColor = vec4((s - at(uDivergence, vUv, vec2(0.0)).r) * 0.25, 0.0, 0.0, 1.0);
}
`;

export const projectFragment = common + /* glsl */ `
uniform sampler2D uPressure, uVelocity;
out vec4 outColor;
void main() {
  float l = at(uPressure, vUv, vec2(-uTexel.x, 0.0)).r, r = at(uPressure, vUv, vec2(uTexel.x, 0.0)).r;
  float b = at(uPressure, vUv, vec2(0.0, -uTexel.y)).r, t = at(uPressure, vUv, vec2(0.0, uTexel.y)).r;
  outColor = vec4(at(uVelocity, vUv, vec2(0.0)).xy - 0.5 * vec2(r - l, t - b), 0.0, 1.0);
}
`;

/**
 * Step 3. The flow carries the heat away, the heat cools down, the logs add more.
 * r: heat (0 is no fire, 1 is the very core), g: how much has flared up right now,
 * b: age of the gas in seconds: right at the log the flame is still transparent, it starts to glow a bit higher.
 */
export const heatFragment = common + /* glsl */ `
#define BURNERS 24
uniform sampler2D uVelocity, uHeat;
uniform sampler3D uNoise;
uniform vec4 uBurners[BURNERS];      // place of a burner (xy) and its size (zw), meters
uniform vec2 uBurnerInfo[BURNERS];   // layer and power
uniform float uPower, uCooling;
out vec4 outColor;

float n(vec3 p) { return textureLod(uNoise, p, 0.0).r; }

void main() {
  vec2 v = at(uVelocity, vUv, vec2(0.0)).xy;
  // one step back in two halves: more precise in the swirls than in one go
  vec2 mid = at(uVelocity, vUv, -travel(v) * 0.5).xy;
  vec4 old = at(uHeat, vUv, -travel(mid));
  float heat = old.r, age = old.b + uDt;
  vec2 p = place();
  float layer = floor(vUv.x * LAYERS);

  // cooling: uneven, so the tips tear into separate shreds
  float patchy = n(vec3(p.x * 0.11, p.y * 0.07 - uTime * 0.055, layer * 0.37 + uTime * 0.03));
  float fine = n(vec3(p.x * 0.42, p.y * 0.2 - uTime * 0.21, layer * 0.19 + uTime * 0.05));
  heat -= uDt * uCooling * (0.35 + 1.5 * patchy * patchy + 0.7 * fine) * (0.45 + heat);
  heat = max(heat, 0.0);

  float fresh = 0.0, base = 0.0;   // base: we are inside a burner, the gas here is newborn
  for (int i = 0; i < BURNERS && p.y < 0.45; i++) {
    if (uBurnerInfo[i].x != layer) continue;
    vec4 b = uBurners[i];
    float id = float(i) * 0.137;
    // every burner lives its own life: it flares up, then calms down
    float life = smoothstep(0.18, 0.72, n(vec3(id, uTime * 0.012, 0.3)) * 0.65 + n(vec3(id, 0.7, uTime * 0.045)) * 0.35);
    float grow = uPower * uBurnerInfo[i].y * (0.35 + 0.9 * life);
    // in one step the gas flies more than a centimeter, so we measure not a point but its whole path
    // through the burner: otherwise stripes show up on the flames
    vec2 size = b.zw * vec2(1.0, sqrt(max(grow, 0.05)));
    vec2 to = (p - b.xy) / size, from = (p - mid * uDt - b.xy) / size, way = from - to;
    vec2 d = to + way * clamp(-dot(to, way) / max(dot(way, way), 1e-6), 0.0, 1.0);
    float body = 1.0 - smoothstep(0.35, 1.0, length(d));
    base = max(base, 1.0 - smoothstep(0.55, 1.15, length(d)));
    // thin jets: they make the flames fibrous rather than cottony
    float jets = n(vec3(p.x * 0.5 + id, uTime * 0.05, id * 3.0)) * 0.6 + n(vec3(p.x * 1.3, uTime * 0.11 + id, 0.5)) * 0.4;
    fresh = max(fresh, body * smoothstep(0.24, 0.62, jets) * clamp(grow, 0.0, 1.25));
  }
  float next = max(heat, fresh);
  age *= 1.0 - base;
  outColor = vec4(min(next, 1.3), clamp(next - heat, 0.0, 1.0), min(age, 4.0), 1.0);
}
`;

/**
 * What goes to the screen: the heat smeared along the motion, like a camera exposure.
 * This also removes the stripes that appear because the gas flies over several cells in one step.
 */
export const shutterFragment = common + /* glsl */ `
uniform sampler2D uVelocity, uHeat;
uniform float uShutter;       // exposure in simulation steps
out vec4 outColor;
void main() {
  vec2 way = travel(at(uVelocity, vUv, vec2(0.0)).xy) * uShutter;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 6; i++) sum += at(uHeat, vUv, way * ((float(i) + 0.5) / 6.0 - 0.5));
  outColor = sum / 6.0;
}
`;
