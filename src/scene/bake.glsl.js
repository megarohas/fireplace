// The shader that computes the lighting of the room.
//
// For every pixel we send a ray from the camera into the scene and look how much light from the fire
// reaches that point: directly and bounced off the things around it. The rays are slightly
// random, so a single pass is noisy; bake.js runs about a hundred of them and takes the average.
//
// The light does NOT go into one picture, it goes into five layers:
//   0, 1, 2 — what the left, middle and right third of the flames add
//   3       — what the embers add
//   4       — light that does not depend on the fire (window, candles, garland)
// Every frame compose.glsl.js adds up the layers with the brightness of the living flames, so the shadows
// and the glow on the bricks move together with the fire, although the scene itself is computed only once.

export const bakeFragment = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;

layout(location = 0) out vec4 out0; // rgb: layer 0, a: is the far flame layer visible
layout(location = 1) out vec4 out1; // rgb: layer 1, a: is the middle flame layer visible
layout(location = 2) out vec4 out2; // rgb: layer 2, a: is the near flame layer visible
layout(location = 3) out vec4 out3; // rgb: layer 3, a: how glowing-hot the surface itself is
layout(location = 4) out vec4 out4; // rgb: layer 4, a: the ray flew outside, the yard behind the window is visible here

uniform sampler2D uNodes;     // a tree of boxes: speeds up the search for hits
uniform sampler2D uTriangles; // triangle vertices
uniform sampler2D uNormals;   // vertex normals
uniform sampler2D uLocal;     // coordinates for the pattern + soot/heat
uniform sampler2D uParts;     // parts of the scene: material, tint
uniform sampler2D uMaterials; // the table from materials.js
uniform sampler2D uLights;    // light sources
uniform sampler3D uNoise;
uniform int uLightCount;      // the first four are the fire and the embers, the rest stay still
uniform uint uSample;
uniform vec2 uResolution;
uniform vec3 uEye;            // the camera
uniform vec4 uView;           // center (xy) and half-size (zw) of the visible piece of the wall z = 0
uniform vec3 uPlanes;         // depth of the three flame layers
uniform float uPlaneSoft;     // how blurry the crossing of that depth is (for the yard: in meters)
uniform int uGlowLayer;       // which layer gets the glow of the lamps themselves
uniform vec3 uSky;            // faint overall light of the room
uniform vec3 uBounce;         // firelight coming back from the unseen part of the room
uniform vec3 uWindow;         // color of the window behind the viewer (seen in shiny things)

const float PI = 3.14159265;
const int BOUNCES = 2;

// ------------------------------------------------------------------ random numbers
// A Sobol sequence with Owen scrambling: the points spread more evenly than plain
// random ones, and the noise goes away several times faster (Burley, 2020).
uint gSeed, gDim;

uint hash(uint x) {
  x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16;
  return x;
}
uint reverseBits(uint x) {
  x = (x << 16) | (x >> 16);
  x = ((x & 0x00ff00ffu) << 8) | ((x & 0xff00ff00u) >> 8);
  x = ((x & 0x0f0f0f0fu) << 4) | ((x & 0xf0f0f0f0u) >> 4);
  x = ((x & 0x33333333u) << 2) | ((x & 0xccccccccu) >> 2);
  return ((x & 0x55555555u) << 1) | ((x & 0xaaaaaaaau) >> 1);
}
uint scramble(uint x, uint seed) {
  x = reverseBits(x);
  x += seed; x ^= x * 0x6c50b47cu; x ^= x * 0xb82f1e52u; x ^= x * 0xc7afe638u; x ^= x * 0x8d22f6e6u;
  return reverseBits(x);
}
vec2 random2() {
  uint seed = hash(gSeed + gDim * 0x9e3779b9u);
  gDim++;
  uint i = scramble(uSample, seed);
  uint x = reverseBits(i), y = 0u, v = 0x80000000u;
  for (int k = 0; k < 32 && i != 0u; k++) { if ((i & 1u) != 0u) y ^= v; i >>= 1; v ^= v >> 1; }
  return vec2(scramble(x, hash(seed ^ 0x51633e2du)) >> 8, scramble(y, hash(seed ^ 0x68bc21ebu)) >> 8) / 16777216.0;
}

// ------------------------------------------------------------------ finding hits
struct Hit { float t; int tri; vec2 uv; };

vec4 texel(sampler2D tex, int i) { return texelFetch(tex, ivec2(i & 2047, i >> 11), 0); }

// Distance to a box, or 1e9 if the ray misses
float boxDistance(vec3 lo, vec3 hi, vec3 ro, vec3 inv, float best) {
  vec3 a = (lo - ro) * inv, b = (hi - ro) * inv;
  vec3 n = min(a, b), f = max(a, b);
  float t0 = max(max(n.x, n.y), max(n.z, 0.0)), t1 = min(min(f.x, f.y), min(f.z, best));
  return t0 <= t1 ? t0 : 1e9;
}

// The nearest hit. anyHit: any hit will do (for shadows), glowing parts cast no shadow.
bool trace(vec3 ro, vec3 rd, float maxT, bool anyHit, out Hit hit) {
  vec3 inv = 1.0 / (rd + vec3(equal(rd, vec3(0.0))) * 1e-7);
  int stack[32];
  int top = 0, node = 0;
  hit.t = maxT; hit.tri = -1; hit.uv = vec2(0.0);
  for (int guard = 0; guard < 2000; guard++) {
    // a node holds the boxes of both children; w is the number of the child, and for a leaf minus the number of its first triangle
    vec4 a0 = texel(uNodes, node), a1 = texel(uNodes, node + 1);
    vec4 b0 = texel(uNodes, node + 2), b1 = texel(uNodes, node + 3);
    float ta = boxDistance(a0.xyz, a1.xyz, ro, inv, hit.t), tb = boxDistance(b0.xyz, b1.xyz, ro, inv, hit.t);
    vec2 near = vec2(a0.w, a1.w), far = vec2(b0.w, b1.w);
    if (tb < ta) { vec2 s = near; near = far; far = s; float x = ta; ta = tb; tb = x; }
    int next = -1;
    for (int side = 0; side < 2; side++) {
      float t = side == 0 ? ta : tb;
      vec2 child = side == 0 ? near : far;
      if (t > hit.t) continue;
      if (child.x >= 0.0) {
        if (next < 0) next = int(child.x); else if (top < 32) stack[top++] = int(child.x);
        continue;
      }
      int first = int(-child.x) - 1, count = int(child.y);
      for (int i = first; i < first + count; i++) {
        vec4 v0 = texel(uTriangles, i * 3);
        vec3 e1 = texel(uTriangles, i * 3 + 1).xyz, e2 = texel(uTriangles, i * 3 + 2).xyz;
        vec3 p = cross(rd, e2);
        float det = dot(e1, p);
        if (abs(det) < 1e-14) continue;
        vec3 s = ro - v0.xyz;
        float u = dot(s, p) / det;
        vec3 q = cross(s, e1);
        float v = dot(rd, q) / det, d = dot(e2, q) / det;
        if (u < 0.0 || v < 0.0 || u + v > 1.0 || d <= 0.0 || d >= hit.t) continue;
        if (anyHit && v0.w < 0.0) continue;
        hit.t = d; hit.tri = i; hit.uv = vec2(u, v);
        if (anyHit) return true;
      }
    }
    if (next >= 0) { node = next; continue; }
    if (top == 0) break;
    node = stack[--top];
  }
  return hit.tri >= 0;
}

// ------------------------------------------------------------------ material patterns
float noise(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return textureLod(uNoise, (i + f + 0.5) / 64.0, 0.0).r;
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s / 0.9375;
}
float ridge(float n) { return 1.0 - abs(2.0 * n - 1.0); }

// tone: where between colors a and b, height: the relief, ember: where the heat glows
void pattern(int kind, vec3 p, float seed, float scale, float heat, out float tone, out float height, out float ember) {
  ember = 0.0; tone = 0.0; height = 0.0;
  vec3 s = vec3(seed * 1.31, seed * 2.17, seed * 0.73);
  if (kind == 1) {                      // stone, brick, plaster
    float big = fbm(p * scale * 0.35 + s), fine = fbm(p * scale + s.zxy);
    tone = smoothstep(0.25, 0.75, big * 0.6 + fine * 0.4);
    height = fine + 0.35 * noise(p * scale * 5.0) + 0.25 * noise(p * scale * 11.0 + s);
  } else if (kind == 2 || kind == 7) {  // wood: growth rings + fibers along x
    // in a board the heart of the tree is off to the side, in the end of a log (rings) it is in the middle
    vec3 q = p + (kind == 2 ? vec3(0.0, sin(seed) * 0.11, 0.09 + cos(seed) * 0.05) : vec3(0.0));
    float warp = noise(vec3(p.x * 2.6, p.yz * 11.0) + s) * 0.018 + noise(vec3(p.x * 0.8, p.yz * 3.0) + s) * 0.05;
    float dist = (length(q.yz) + warp) * scale;
    float ring = fract(dist * 95.0), strong = noise(vec3(floor(dist * 95.0) * 0.37, seed, 0.5));
    float line = smoothstep(0.0, 0.8, ring) * (1.0 - smoothstep(0.90, 1.0, ring)) * (0.25 + 0.75 * strong);
    float fibre = noise(vec3(p.x * 12.0, p.yz * 420.0) + s) * 0.6 + noise(vec3(p.x * 34.0, p.yz * 900.0) + s) * 0.4;
    float cloud = fbm(vec3(p.x * 1.6, p.yz * 11.0) + s.yzx);
    tone = clamp(line * 0.45 + (fibre - 0.5) * 0.75 + (cloud - 0.30) * 0.95, 0.0, 1.0);
    height = fibre * 0.8 - line * 0.35 - 1.6 * smoothstep(0.74, 0.86, noise(vec3(p.x * 3.0, p.yz * 160.0) + s.zxy)); // and a few thin cracks
  } else if (kind == 3) {               // a charred log: scales with cracks between them
    vec3 q = p;
    float wob = noise(q * 38.0 + s) * 0.5;
    float along = ridge(noise(vec3(q.x * 7.0, q.yz * 70.0) + s + wob)), along2 = ridge(noise(vec3(q.x * 13.0, q.yz * 150.0) + s.zxy + wob));
    float across = ridge(noise(vec3(q.x * 46.0 + noise(q * 60.0) * 1.2, q.yz * 22.0) + s.yzx));
    float crack = max(smoothstep(0.86, 0.99, along), 0.8 * smoothstep(0.90, 1.0, across) * smoothstep(0.35, 0.6, noise(q * 21.0 + s.zyx)));
    float hair = smoothstep(0.88, 1.0, along2) * 0.5, grit = fbm(p * 170.0 + s);
    float grey = smoothstep(0.52, 0.72, fbm(p * 24.0 + s.yxz)) * 0.55;   // a coat of ash on the ridges
    tone = clamp(0.62 + crack * 0.6 + hair * 0.4 + (grit - 0.5) * 0.9 - grey, 0.0, 1.0);
    height = -1.6 * crack - hair + grit * 0.55;
    float patchy = smoothstep(0.38, 0.72, fbm(p * vec3(11.0, 17.0, 17.0) + s));
    ember = heat * (crack * (0.35 + 1.5 * patchy) + patchy * patchy * (0.25 + 0.5 * grit) * smoothstep(0.35, 0.9, heat));
  } else if (kind == 4) {               // coal and ash
    float ashy = fbm(p * scale + s), grit = noise(p * scale * 6.0 + s);
    tone = smoothstep(0.72, 0.38, ashy + (grit - 0.5) * 0.25);
    height = ashy + grit * 0.4;
    ember = heat * smoothstep(0.62, 0.30, ashy) * (0.7 + 0.6 * grit);
  } else if (kind == 5) {               // cable knitting
    vec2 q = p.xy * scale;
    float side = abs(fract(q.x) - 0.5) * 2.0;
    float loop = abs(fract(q.y * 0.8 + side * 0.55) - 0.5) * 2.0;
    height = sqrt(max(0.0, 1.0 - loop * loop)) * (1.0 - 0.6 * smoothstep(0.7, 1.0, side) - 0.4 * smoothstep(0.25, 0.0, side));
    tone = 1.0 - height * 0.85;
  } else if (kind == 8) {               // slanted stripes
    float turn = abs(p.z) > 1e-4 && length(p.yz) < 0.012 ? atan(p.z, p.y) / 6.28318 : p.y * scale;
    float w = fract(p.x * scale + turn);
    tone = smoothstep(0.46, 0.5, w) * smoothstep(1.0, 0.96, w);
  } else if (kind == 9) {               // checks: stripes along and across, denser where they cross
    vec2 w = smoothstep(vec2(0.45), vec2(0.55), abs(fract(p.xy * scale) - 0.5) * 2.0);
    tone = (w.x + w.y) * 0.5;
    height = noise(vec3(p.xy * 1400.0, seed));
  } else if (kind == 6) {               // pine needles: lighter towards the tip, no two needles alike
    tone = clamp(0.75 - p.y * 0.35 + (p.z - 0.5) * 0.7, 0.0, 1.0);
  }
}

struct Surface { vec3 normal, color, glow; float rough, metal, ember; };

Surface surfaceAt(Hit h, vec3 rd, bool detail) {
  int k = h.tri * 3;
  vec4 v0 = texel(uTriangles, k);
  vec3 e1 = texel(uTriangles, k + 1).xyz, e2 = texel(uTriangles, k + 2).xyz;
  vec3 bary = vec3(1.0 - h.uv.x - h.uv.y, h.uv);
  vec3 flatN = normalize(cross(e1, e2));
  vec3 n = normalize(texel(uNormals, k).xyz * bary.x + texel(uNormals, k + 1).xyz * bary.y + texel(uNormals, k + 2).xyz * bary.z);
  vec4 l0 = texel(uLocal, k), l1 = texel(uLocal, k + 1), l2 = texel(uLocal, k + 2);
  vec4 local = l0 * bary.x + l1 * bary.y + l2 * bary.z;

  int part = int(abs(v0.w)) - 1;
  vec4 p0 = texel(uParts, part * 2), p1 = texel(uParts, part * 2 + 1);
  int m = int(p0.x) * 3;
  vec4 m0 = texel(uMaterials, m), m1 = texel(uMaterials, m + 1), m2 = texel(uMaterials, m + 2);

  // relief: look at the height of the pattern next to the point and tilt the normal
  float tone, height, ember, eps = 0.0008;
  pattern(int(m2.x), local.xyz, p0.y, m2.y, local.w, tone, height, ember);
  if (detail && m2.z > 0.0) {
    vec3 T = normalize(e1), B = cross(flatN, T);
    vec3 du = (l1 - l0).xyz / length(e1);
    vec3 dv = ((l2 - l0).xyz - du * dot(e2, T)) / dot(e2, B);
    float t2, hu, hv, e3;
    pattern(int(m2.x), local.xyz + du * eps, p0.y, m2.y, local.w, t2, hu, e3);
    pattern(int(m2.x), local.xyz + dv * eps, p0.y, m2.y, local.w, t2, hv, e3);
    n = normalize(n - (T * (hu - height) + B * (hv - height)) * m2.z / eps);
  }

  Surface s;
  s.normal = dot(flatN, rd) > 0.0 ? -n : n;
  // the relief must not turn the surface away from the viewer
  float facing = dot(s.normal, -rd);
  if (facing < 0.02) s.normal = normalize(s.normal - rd * (0.02 - facing));
  float vary = 1.0 + m2.w * (fract(sin(p0.y * 12.9898) * 43758.5) - 0.5);
  s.color = mix(m0.rgb, m1.rgb, tone) * p1.rgb * vary;
  // in the "hot" patterns local.w is heat, in the others it is soot
  bool hot = int(m2.x) == 3 || int(m2.x) == 4;
  if (!hot) s.color *= mix(1.0, 0.06, clamp(local.w, 0.0, 1.0));
  s.rough = m0.w; s.metal = m1.w;
  s.glow = p1.rgb * p0.z;
  s.ember = hot ? ember : p1.w;   // for the yard p1.w holds how much the part sways in the wind
  return s;
}

// ------------------------------------------------------------------ light
void basis(vec3 n, out vec3 t, out vec3 b) {
  float s = n.z >= 0.0 ? 1.0 : -1.0, a = -1.0 / (s + n.z), c = n.x * n.y * a;
  t = vec3(1.0 + s * n.x * n.x * a, s * c, -s * n.x);
  b = vec3(c, s + n.y * n.y * a, -n.y);
}

// The room behind the viewer: dark, a window on the left, a warm glow from below
vec3 roomLight(vec3 d) {
  vec3 c = uSky * (0.55 + 0.45 * d.y);
  vec2 w = vec2(atan(d.x, d.z) + 0.95, d.y - 0.32);
  float pane = step(abs(w.x), 0.26) * step(abs(w.y), 0.24) * step(0.018, abs(w.x)) * step(0.015, abs(w.y + 0.02));
  return c + uWindow * pane;
}

vec3 gLight[5]; // the five layers of light of this ray

// Pick one source from [from, to): the brighter it is here, the more likely, then check the shadow
void directLight(int from, int to, vec3 pos, vec3 n, vec3 view, Surface s, vec3 weight, float limit) {
  float sum = 0.0, chosen = 0.0, r = random2().x;
  int pick = -1;
  for (int i = from; i < to; i++) {
    vec4 a = texel(uLights, i * 3), b = texel(uLights, i * 3 + 1);
    vec3 d = a.xyz - pos;
    float size = max(b.x, max(b.y, b.z)), d2 = max(dot(d, d), size * size * 0.3 + 1e-4);
    float w = a.w / d2 * clamp(dot(n, d) / sqrt(d2) + size / sqrt(d2), 0.02, 1.0);
    sum += w;
    float p = w / sum;
    if (r < p) { pick = i; chosen = w; r /= p; } else r = (r - p) / (1.0 - p);
  }
  if (pick < 0) return;
  vec4 a = texel(uLights, pick * 3), b = texel(uLights, pick * 3 + 1), c = texel(uLights, pick * 3 + 2);
  // a random point inside the glowing ball: this is what makes the shadow edges soft
  vec2 u = random2(); float q = random2().x;
  float z = 1.0 - 2.0 * u.x, ring = sqrt(max(0.0, 1.0 - z * z));
  vec3 target = a.xyz + vec3(ring * cos(2.0 * PI * u.y), z, ring * sin(2.0 * PI * u.y)) * pow(q, 1.0 / 3.0) * b.xyz;
  vec3 d = target - pos;
  float dist = length(d); d /= dist;
  float cosine = dot(n, d);
  if (cosine <= 0.0) return;
  Hit h;
  if (trace(pos, d, dist - 0.003, true, h)) return;

  vec3 brdf = s.color * (1.0 - s.metal) / PI;
  if (s.rough >= 0.3) {               // the broad highlight of matte surfaces
    vec3 hv = normalize(d + view);
    float al = s.rough * s.rough, nh = max(dot(n, hv), 0.0), nv = max(dot(n, view), 0.05);
    float den = nh * nh * (al * al - 1.0) + 1.0, k = al * 0.5;
    float D = al * al / (PI * den * den), G = 1.0 / ((nv * (1.0 - k) + k) * (cosine * (1.0 - k) + k));
    vec3 F0 = mix(vec3(0.04), s.color, s.metal);
    brdf += D * G * 0.25 * (F0 + (1.0 - F0) * pow(1.0 - max(dot(hv, view), 0.0), 5.0));
  }
  float energy = a.w * cosine / (dist * dist + (pick < 4 ? 0.14 : 0.0004)) * sum / chosen; // 0.14: does not blind right next to the fire
  gLight[int(b.w)] += min(weight * brdf * c.rgb * energy, vec3(limit));
}

// Flames seen in shiny things: how much of the glowing volume the reflected ray went through
void mirroredFire(vec3 ro, vec3 rd, float maxT, vec3 weight) {
  for (int i = 0; i < 4; i++) {
    vec4 a = texel(uLights, i * 3), b = texel(uLights, i * 3 + 1);
    vec3 o = (ro - a.xyz) / b.xyz, d = rd / b.xyz;
    float A = dot(d, d), B = dot(o, d), C = dot(o, o) - 1.0, D = B * B - A * C;
    if (D <= 0.0) continue;
    D = sqrt(D);
    float t0 = max((-B - D) / A, 0.0), t1 = min((-B + D) / A, maxT);
    // ceiling of 0.6: a reflection of fire is overexposed anyway, and without it white dots stay on the metal
    if (t1 > t0) gLight[i] += min(weight * (t1 - t0) * a.w / (4.18879 * b.x * b.y * b.z), vec3(0.6));
  }
}

void main() {
  gSeed = hash(uint(gl_FragCoord.x) + hash(uint(gl_FragCoord.y)));
  gDim = 0u;
  for (int i = 0; i < 5; i++) gLight[i] = vec3(0.0);

  // a ray from the camera through a random point of the pixel: this makes the edges smooth
  vec2 j = random2();
  j = vec2(j.x < 0.5 ? sqrt(2.0 * j.x) - 1.0 : 1.0 - sqrt(2.0 - 2.0 * j.x), j.y < 0.5 ? sqrt(2.0 * j.y) - 1.0 : 1.0 - sqrt(2.0 - 2.0 * j.y));
  vec2 ndc = (gl_FragCoord.xy + j) / uResolution * 2.0 - 1.0;
  vec3 ro = uEye, rd = normalize(vec3(uView.xy + ndc * uView.zw, 0.0) - uEye);

  vec3 weight = vec3(1.0), visible = vec3(1.0);
  float ember = 0.0, outside = 0.0;
  bool mirror = false, sharp = true; // sharp: only mirror bounces so far, so we see the flames themselves

  for (int bounce = 0; bounce < BOUNCES; bounce++) {
    Hit h;
    bool found = trace(ro, rd, 600.0, false, h);
    if (mirror && sharp) mirroredFire(ro, rd, h.t, weight);
    if (!found) {
      if (bounce == 0) outside = 1.0;
      else {
        gLight[4] += weight * roomLight(rd);
        vec3 glow = weight * uBounce * (0.65 - 0.35 * rd.y) / 3.0;
        gLight[0] += glow; gLight[1] += glow; gLight[2] += glow;
      }
      break;
    }
    Surface s = surfaceAt(h, rd, bounce == 0);
    vec3 pos = ro + rd * h.t, view = -rd;
    if (bounce == 0) { visible = clamp((uPlanes - pos.z) / uPlaneSoft, 0.0, 1.0); ember = s.ember; }
    if (sharp) gLight[uGlowLayer] += weight * s.glow;
    if (s.glow.r + s.glow.g + s.glow.b > 0.0) break;
    pos += s.normal * 0.0006;

    // at the first point the fire and the other lamps are counted separately, further on it is one of the two at random
    // limit the reflected light: rare bright hits leave white dots on the metal
    float coin = bounce == 0 || uLightCount == 4 ? -1.0 : random2().x, limit = bounce == 0 ? 30.0 : 1.5;
    if (coin < 0.65) directLight(0, 4, pos, s.normal, view, s, coin < 0.0 ? weight : weight / 0.65, limit);
    if (uLightCount > 4 && (coin < 0.0 || coin >= 0.65)) directLight(4, uLightCount, pos, s.normal, view, s, coin < 0.0 ? weight : weight / 0.35, limit);
    if (bounce == BOUNCES - 1) break;

    // where to fly next: a mirror bounce or a random direction
    vec2 u = random2();
    vec3 T, B, F0 = mix(vec3(0.04), s.color, s.metal);
    float fresnel = pow(1.0 - max(dot(s.normal, view), 0.0), 5.0);
    vec3 F = F0 + (1.0 - F0) * fresnel;
    float chance = s.rough < 0.3 ? clamp(max(F.r, max(F.g, F.b)), 0.15 * (1.0 - s.metal) + s.metal, 1.0) : 0.0;
    mirror = random2().x < chance;
    sharp = sharp && mirror;
    if (mirror) {
      float al = s.rough * s.rough, ct = sqrt((1.0 - u.x) / (1.0 + (al * al - 1.0) * u.x)), st = sqrt(max(0.0, 1.0 - ct * ct));
      basis(s.normal, T, B);
      vec3 hv = normalize(T * st * cos(2.0 * PI * u.y) + B * st * sin(2.0 * PI * u.y) + s.normal * ct);
      rd = reflect(rd, hv);
      if (dot(rd, s.normal) <= 0.0) break;
      weight *= F / chance;
    } else {
      basis(s.normal, T, B);
      float r = sqrt(u.x);
      rd = normalize(T * r * cos(2.0 * PI * u.y) + B * r * sin(2.0 * PI * u.y) + s.normal * sqrt(max(0.0, 1.0 - u.x)));
      weight *= s.color * (1.0 - s.metal) / (1.0 - chance);
    }
    ro = pos;
  }

  for (int i = 0; i < 5; i++) if (!(dot(gLight[i], vec3(1.0)) < 1e4)) gLight[i] = vec3(0.0); // protection from NaN
  out0 = vec4(gLight[0], visible.x);
  out1 = vec4(gLight[1], visible.y);
  out2 = vec4(gLight[2], visible.z);
  out3 = vec4(gLight[3], ember);
  out4 = vec4(gLight[4], outside);
}
`;

export const fullscreenVertex = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
