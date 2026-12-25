// The table of materials. If you want another brick color or darker wood, edit it here,
// there is no need to touch the shader.
//
//   pattern — which pattern to compute (the patterns are in the pattern() function in bake.glsl.js):
//       plain — even, grain — stone/brick/plaster, wood — wood with fibers,
//       rings — the end of a log, char — a charred log, coal — coal and ash,
//       knit — knitting, needle — pine needles, stripe — slanted stripes (candy cane, ribbon, wrapping),
//       check — checks (curtains)
//   a, b    — two colors between which the pattern wanders
//   rough   — how matte it is: 0 a mirror … 1 chalk
//   metal   — 1 for metal
//   scale   — how fine the pattern is (larger is finer)
//   bump    — depth of the relief in meters
//   vary    — how much neighboring parts differ in brightness

import * as THREE from 'three';

export const PATTERNS = { plain: 0, grain: 1, wood: 2, char: 3, coal: 4, knit: 5, needle: 6, rings: 7, stripe: 8, check: 9 };

export const MATERIALS = {
  // walls and masonry
  plaster:    { pattern: 'grain', a: '#b9a68c', b: '#a08c72', rough: 0.95, scale: 9,  bump: 0.0012, vary: 0.05 },
  mortar:     { pattern: 'grain', a: '#8d8272', b: '#665b4d', rough: 1.00, scale: 34, bump: 0.0022, vary: 0.0 },
  mortarDark: { pattern: 'grain', a: '#3f3b38', b: '#2a2725', rough: 1.00, scale: 30, bump: 0.0024, vary: 0.0 },
  brick:      { pattern: 'grain', a: '#a8745c', b: '#74503f', rough: 0.90, scale: 26, bump: 0.0013, vary: 0.45 },
  firebrick:  { pattern: 'grain', a: '#7a5a40', b: '#3f2c20', rough: 0.95, scale: 24, bump: 0.0014, vary: 0.35 },
  fieldstone: { pattern: 'grain', a: '#9a8b78', b: '#5d5246', rough: 0.85, scale: 13, bump: 0.0026, vary: 0.50 },
  ashlar:     { pattern: 'grain', a: '#8a8781', b: '#55534f', rough: 0.92, scale: 11, bump: 0.0030, vary: 0.35 },
  slab:       { pattern: 'grain', a: '#665f58', b: '#3f3a35', rough: 0.55, scale: 9,  bump: 0.0012, vary: 0.20 },

  // wood
  oak:        { pattern: 'wood', a: '#a57d50', b: '#59391f', rough: 0.55, scale: 1.0, bump: 0.0010, vary: 0.25 },
  darkOak:    { pattern: 'wood', a: '#5b3a22', b: '#2b1a0f', rough: 0.50, scale: 1.0, bump: 0.0012, vary: 0.25 },
  floor:      { pattern: 'wood', a: '#6b4426', b: '#3a2212', rough: 0.30, scale: 1.0, bump: 0.0004, vary: 0.35 },
  paintWood:  { pattern: 'grain', a: '#e6ded0', b: '#d6ccba', rough: 0.45, scale: 7, bump: 0.0003, vary: 0.04 },
  bark:       { pattern: 'char', a: '#6d5240', b: '#2c1f17', rough: 0.95, scale: 1.0, bump: 0.0020, vary: 0.25 },
  cutWood:    { pattern: 'rings', a: '#c79c66', b: '#8a5f34', rough: 0.80, scale: 1.0, bump: 0.0008, vary: 0.25 },
  plank:      { pattern: 'wood', a: '#8c6641', b: '#4b3019', rough: 0.62, scale: 0.9, bump: 0.0011, vary: 0.35 },

  // the bottom of the fire
  charred:    { pattern: 'char', a: '#2b211c', b: '#090706', rough: 0.95, scale: 1.0, bump: 0.0030, vary: 0.15 },
  coal:       { pattern: 'coal', a: '#8a8178', b: '#0d0a09', rough: 0.95, scale: 45, bump: 0.0010, vary: 0.35 },
  ash:        { pattern: 'coal', a: '#57504a', b: '#1e1a17', rough: 1.00, scale: 30, bump: 0.0020, vary: 0.0 },

  // metal
  iron:       { pattern: 'grain', a: '#2a2725', b: '#171514', rough: 0.50, metal: 0, scale: 40, bump: 0.0006, vary: 0.1 },
  brass:      { pattern: 'plain', a: '#d9a441', b: '#d9a441', rough: 0.22, metal: 1, scale: 1, bump: 0, vary: 0.0 },
  silver:     { pattern: 'plain', a: '#cfcfd2', b: '#cfcfd2', rough: 0.18, metal: 1, scale: 1, bump: 0, vary: 0.0 },
  steel:      { pattern: 'grain', a: '#b4b7bc', b: '#8f9298', rough: 0.27, metal: 1, scale: 14, bump: 0.0002, vary: 0.06 },
  copper:     { pattern: 'plain', a: '#c8744a', b: '#c8744a', rough: 0.25, metal: 1, scale: 1, bump: 0, vary: 0.0 },

  // decorations and small things (the color comes from tint)
  gloss:      { pattern: 'plain', a: '#ffffff', b: '#ffffff', rough: 0.10, metal: 1, scale: 1, bump: 0, vary: 0.0 },
  glaze:      { pattern: 'plain', a: '#ffffff', b: '#ffffff', rough: 0.20, scale: 1, bump: 0, vary: 0.0 },
  matte:      { pattern: 'grain', a: '#ffffff', b: '#d9d9d9', rough: 0.80, scale: 30, bump: 0.0003, vary: 0.05 },
  cloth:      { pattern: 'knit', a: '#ffffff', b: '#8a8a8a', rough: 1.00, scale: 150, bump: 0.0016, vary: 0.05 },
  check:      { pattern: 'check', a: '#f1e8da', b: '#a12a20', rough: 1.00, scale: 30, bump: 0.0002, vary: 0.0 },
  velvet:     { pattern: 'grain', a: '#ffffff', b: '#c4c4c4', rough: 1.00, scale: 22, bump: 0.0008, vary: 0.05 },
  fur:        { pattern: 'needle', a: '#e6cfae', b: '#8f6e4e', rough: 0.80, scale: 1, bump: 0, vary: 0.0 },
  stripe:     { pattern: 'stripe', a: '#ffffff', b: '#b5121b', rough: 0.35, scale: 30, bump: 0, vary: 0.0 },
  needle:     { pattern: 'needle', a: '#86ad68', b: '#3b6b45', rough: 0.60, scale: 1, bump: 0, vary: 0.25 },
  wax:        { pattern: 'plain', a: '#f3e6cc', b: '#f3e6cc', rough: 0.45, scale: 1, bump: 0, vary: 0.05 },
  // the yard outside
  snow:       { pattern: 'grain', a: '#f3f7ff', b: '#d9e4f4', rough: 0.85, scale: 5, bump: 0.0030, vary: 0.03 },
  soil:       { pattern: 'grain', a: '#4a4032', b: '#2b2419', rough: 1.00, scale: 3, bump: 0.0060, vary: 0.0 },
  blade:      { pattern: 'needle', a: '#ffffff', b: '#7d8a70', rough: 0.70, scale: 1, bump: 0, vary: 0.15 },
  leaf:       { pattern: 'plain', a: '#ffffff', b: '#ffffff', rough: 0.60, scale: 1, bump: 0, vary: 0.30 },
  greyWood:   { pattern: 'wood', a: '#a89a86', b: '#6b5f50', rough: 0.80, scale: 0.8, bump: 0.0012, vary: 0.30 },
  light:      { pattern: 'plain', a: '#ffffff', b: '#ffffff', rough: 1.00, scale: 1, bump: 0, vary: 0.0 },
};

export const materialIndex = Object.fromEntries(Object.keys(MATERIALS).map((name, i) => [name, i]));

/** The table as numbers for the shader: three pixels (12 numbers) per material. */
export function materialTexels() {
  const list = Object.values(MATERIALS), data = new Float32Array(list.length * 12);
  const a = new THREE.Color(), b = new THREE.Color();
  list.forEach((m, i) => {
    a.set(m.a); b.set(m.b);
    data.set([a.r, a.g, a.b, m.rough, b.r, b.g, b.b, m.metal || 0, PATTERNS[m.pattern], m.scale, m.bump, m.vary], i * 12);
  });
  return { data, count: list.length };
}
