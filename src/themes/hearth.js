// Shared by all three fireplaces: the firebox, the logs, the embers and the places the flames come from.
// The themes differ in what is around it.

import { block, blob, brickRows, loft, stone, noise } from '../scene/kit.js';
import * as THREE from 'three';

/** The area where the flames live: width and height in meters. */
export const FLAME_SIZE = [1.2, 1.2];

/** Depth of the three flame layers: behind the logs, between them, in front of them. */
export const PLANES = [-0.37, -0.215, -0.075];

/** The four light sources of the fire: left, middle, right and the embers. */
export const FIRE_LIGHTS = [
  { at: [-0.23, 0.27, -0.03], r: [0.13, 0.17, 0.13], power: 0.5 },
  { at: [0.0, 0.36, -0.03], r: [0.15, 0.23, 0.13], power: 0.75 },
  { at: [0.23, 0.27, -0.03], r: [0.13, 0.17, 0.13], power: 0.5 },
  { at: [0.0, 0.06, -0.08], r: [0.34, 0.03, 0.12], power: 0.4 },
];

/** Burners: layer is the flame layer, x and y the place, rx and ry the size, power the strength. */
export const BURNERS = [
  { layer: 0, x: -0.29, y: 0.20, rx: 0.08, ry: 0.05, power: 0.8 },
  { layer: 0, x: -0.11, y: 0.23, rx: 0.10, ry: 0.06, power: 1.05 },
  { layer: 0, x: 0.08, y: 0.24, rx: 0.10, ry: 0.06, power: 1.1 },
  { layer: 0, x: 0.27, y: 0.20, rx: 0.09, ry: 0.05, power: 0.85 },
  { layer: 1, x: -0.31, y: 0.14, rx: 0.06, ry: 0.05, power: 0.75 },
  { layer: 1, x: -0.17, y: 0.18, rx: 0.08, ry: 0.06, power: 1.0 },
  { layer: 1, x: 0.00, y: 0.20, rx: 0.09, ry: 0.06, power: 1.15 },
  { layer: 1, x: 0.16, y: 0.18, rx: 0.08, ry: 0.06, power: 1.0 },
  { layer: 1, x: 0.32, y: 0.14, rx: 0.06, ry: 0.05, power: 0.7 },
  { layer: 2, x: -0.24, y: 0.075, rx: 0.055, ry: 0.035, power: 0.55 },
  { layer: 2, x: -0.06, y: 0.085, rx: 0.06, ry: 0.04, power: 0.7 },
  { layer: 2, x: 0.13, y: 0.08, rx: 0.06, ry: 0.04, power: 0.65 },
  { layer: 2, x: 0.29, y: 0.07, rx: 0.045, ry: 0.035, power: 0.5 },
];

/** Soot: the higher and deeper in the firebox, the blacker. */
const soot = (v) => Math.min(0.97, 0.76 + 0.20 * Math.min(1, Math.max(0, v.y / 0.5)) + 0.16 * noise(v.x * 6, v.y * 6, v.z * 6));

/** A brick wall of the firebox: it goes from point a to point b (seen from above, x and z). */
function wall(kit, a, b, height) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const m = new THREE.Matrix4().makeRotationY(-Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition(a[0], 0, a[1]);
  const r = kit.random;
  for (const poly of brickRows({ x0: 0, x1: length, y0: 0, y1: height, length: 0.215, height: 0.064, gap: 0.009, random: r })) {
    const cut = poly.map(([x, y]) => [Math.min(length, Math.max(0, x)), y]);
    if (cut[1][0] - cut[0][0] < 0.02) continue;
    const g = stone(cut, { depth: 0.03, round: 0.005, corner: 0.006, bulge: 0.001, rough: 0.0022, freq: 22, step: 0.05, seed: r.next() * 60 });
    kit.add(g, 'firebrick', { matrix: m, heat: soot });
  }
  const back = new THREE.PlaneGeometry(length + 0.05, height); back.translate(length / 2, height / 2, -0.012);
  kit.add(back, 'mortarDark', { matrix: m, heat: soot });
}

/** The firebox: width and height are the size of the opening, depth is how deep it is. */
export function firebox(kit, { width, height, depth = 0.52, front = -0.12 }) {
  const w = width / 2 + 0.015, b = w * 0.78, top = height + 0.35;
  wall(kit, [-b, -depth], [b, -depth], top);
  wall(kit, [-w, front], [-b, -depth], top);
  wall(kit, [b, -depth], [w, front], top);
  kit.add(block(width + 0.1, 0.02, depth + 0.02), 'mortarDark', { at: [0, top, -depth / 2 - 0.04], heat: 1 });

  // ash: an uneven mound, still hot in the middle
  const ash = new THREE.PlaneGeometry(width + 0.06, depth + 0.02, 90, 46);
  ash.rotateX(-Math.PI / 2); ash.translate(0, 0, -depth / 2);
  const p = ash.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), hill = Math.exp(-(x * x) / 0.11 - (z + 0.22) ** 2 / 0.03);
    p.setY(i, 0.004 + 0.035 * hill + 0.012 * noise(x * 9, z * 9, 2) + 0.006 * noise(x * 34, z * 34, 5));
  }
  ash.computeVertexNormals();
  kit.add(ash, 'ash', { heat: (v) => 0.75 * Math.exp(-(v.x * v.x) / 0.08 - (v.z + 0.22) ** 2 / 0.02) });
}

/** Logs on iron andirons and a scatter of embers under them. */
export function logs(kit) {
  const r = kit.random;
  // [from, to, thickness, heat, material]
  const list = [
    [[-0.41, 0.125, -0.335], [0.39, 0.140, -0.305], 0.076, 0.75, 'charred'],
    [[-0.38, 0.110, -0.125], [0.41, 0.100, -0.140], 0.060, 0.80, 'charred'],
    [[-0.31, 0.175, -0.085], [0.17, 0.285, -0.310], 0.048, 0.60, 'charred'],
    [[0.35, 0.165, -0.080], [-0.07, 0.300, -0.265], 0.042, 0.55, 'charred'],
    [[0.02, 0.055, -0.045], [0.30, 0.075, -0.250], 0.032, 0.95, 'charred'],
  ];
  list.forEach(([a, b, radius, heat, material], i) => {
    const mid = a.map((v, k) => (v + b[k]) / 2 + r.range(-0.012, 0.012));
    const g = loft([a, mid, b], (t) => radius * (1 + 0.10 * noise(t * 3, i * 5.3, 1)), { around: 36, step: 0.011, bark: radius * 0.10, seed: i * 3.7 + 1 });
    // it is hottest at the bottom and closer to the middle of the fire
    kit.add(g, material, { heat: (v) => heat * Math.exp(-(v.x * v.x) / 0.13) * (0.45 + 0.75 * Math.max(0, 1 - (v.y - 0.02) / 0.2)) });
  });

  for (let i = 0; i < 460; i++) {
    const x = r.range(-1, 1) * r.range(0.25, 0.46), z = -0.22 + r.range(-1, 1) * r.range(0.05, 0.17);
    const size = r.range(0.008, 0.026), near = Math.exp(-(x * x) / 0.10 - (z + 0.22) ** 2 / 0.022);
    kit.add(blob(size, { detail: 1, rough: 0.55, freq: 1.7, squash: [1.25, 0.8, 1], seed: i }), 'coal',
      { at: [x, 0.012 + 0.04 * near + size * r.range(0.1, 0.9), z], rot: [r.range(0, 3), r.range(0, 3), r.range(0, 3)], heat: near * r.range(0.35, 1.25) });
  }

  for (const s of [-1, 1]) {
    const x = s * 0.33;
    kit.add(block(0.022, 0.022, 0.40, { round: 0.004 }), 'iron', { at: [x, 0.062, -0.20] });
    kit.add(block(0.020, 0.075, 0.020, { round: 0.003 }), 'iron', { at: [x, 0.03, -0.37] });
    kit.add(loft([[x, 0.03, 0.0], [x, 0.10, 0.004], [x, 0.215, 0.0]], (t) => 0.011 + 0.004 * Math.cos(t * 14), { around: 18, step: 0.006 }), 'iron');
    for (const k of [-1, 1]) kit.add(loft([[x, 0.05, 0.0], [x + k * 0.028, 0.030, 0.012], [x + k * 0.045, 0.003, 0.02]], 0.008, { around: 12, step: 0.006 }), 'iron');
    kit.add(blob(0.024, { detail: 4 }), 'iron', { at: [x, 0.236, 0.0] });
  }
}
