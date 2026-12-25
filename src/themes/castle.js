// The castle: hewn stone, a pointed firebox, a coat of arms with crossed swords, a knight and a chest of gold.

import * as THREE from 'three';
import { opening, outset, hole, cut, brickRows, rubble, stone, block, loft, lathe, blob, needles, noise } from '../scene/kit.js';
import { firebox, logs } from './hearth.js';
import { arch, mortarWall, candle } from './props.js';

const DOOR = { width: 1.14, height: 0.93, rise: 0.36, top: 'point' };
const FLOOR = -0.10;
const SHELF = 1.235;          // top of the mantel
const STONES = ['#ffffff', '#efe9df', '#dfe3ea', '#e9dccb', '#d3d0cc', '#f4f0ea'];
const GOLD = '#c8952f';

export default {
  label: 'Castle',
  seed: 12,
  view: { eye: [0, 0.95, 3.6], center: [0, 0.66], half: 1.08, minWidth: 1.25 },
  light: { sky: [0.080, 0.094, 0.130], bounce: [0.090, 0.085, 0.080], window: [0.30, 0.45, 0.90], still: 1, exposure: 1.25 },

  build(kit) {
    const line = opening(DOOR);
    firebox(kit, DOOR);
    logs(kit);
    walls(kit, line);
    columns(kit);
    shelf(kit);
    flagstones(kit);
    furRug(kit);

    crossedSwords(kit, [0, 1.478, 0.02]);
    banner(kit, [-1.36, 0.74, -0.10], 0.40, 1.02, '#7d1218');
    banner(kit, [1.92, 0.74, -0.10], 0.40, 1.02, '#1d2f55');

    knight(kit, [1.26, FLOOR, 0.08]);
    chest(kit, [-1.37, FLOOR, 0.16]);
    candelabrum(kit, [-1.03, FLOOR, 0.36]);
    cauldron(kit, [0.86, 0, 0.27]);
    onShelf(kit);

    // moonlight from a window that is out of frame on the left
    kit.light([-3.6, 2.3, 2.6], [0.7, 0.7, 0.7], '#7ea2ea', 5.0);
  },
};

/** Masonry: the chimney breast is made of large blocks, the wall on the sides is slightly deeper. */
function walls(kit, line) {
  const r = kit.random, edge = hole(outset(line, 0.15));
  const lay = (poly, z) => kit.add(stone(poly, { depth: 0.12, round: 0.010, corner: 0.012, bulge: 0.004, rough: 0.0052, freq: 7, step: 0.045, seed: r.next() * 60 }), 'ashlar', { at: [0, 0, z + r.range(-0.004, 0.006)], tint: r.pick(STONES) });
  for (const row of brickRows({ x0: -1.0, x1: 1.0, y0: FLOOR, y1: 2.0, length: 0.37, height: 0.1815, gap: 0.009, random: r })) {
    const cell = row.map(([x, y]) => [Math.min(1.0, Math.max(-1.0, x)), y]);
    if (cell[1][0] - cell[0][0] < 0.03) continue;
    // next to the opening the block is divided into parts, otherwise trimming along the arc comes out rough
    const mid = (cell[0][0] + cell[1][0]) / 2, near = cell.some(([x, y]) => edge.inside(x, y)) || edge.inside(mid, cell[0][1]);
    const parts = near ? [[cell[0], [mid, cell[0][1]], [mid, cell[2][1]], cell[3]], [[mid, cell[1][1]], cell[1], cell[2], [mid, cell[2][1]]]] : [cell];
    for (const part of parts) { const poly = near ? edge.trim(part, 0.006) : part; if (poly) lay(poly, 0); }
  }
  for (const [x0, x1] of [[-3.2, -1.0], [1.0, 3.2]])
    for (const cell of brickRows({ x0, x1, y0: FLOOR, y1: 2.0, length: 0.46, height: 0.215, gap: 0.010, random: r })) lay(cell.map(([x, y]) => [Math.min(x1, Math.max(x0 - 0.02, x)), y]), -0.15);
  mortarWall(kit, { x0: -1.0, x1: 1.0, y0: FLOOR, y1: 2.0, z: -0.012, line: outset(line, 0.08), material: 'mortarDark' });
  for (const s of [-1, 1]) kit.add(new THREE.PlaneGeometry(2.4, 2.2), 'mortarDark', { at: [s * 2.2, 1.0, -0.165] });

  // the frame of the firebox: wedges inside and a round molding outside
  arch(kit, line, { thickness: 0.145, piece: 0.155, depth: 0.17, material: 'ashlar', tints: ['#fff3e2', '#f3e8d8', '#ece6dd'], out: 0.03, round: 0.012, rough: 0.0036 });
  const rim = outset(line, 0.165).filter(([, y]) => y > 0.50);
  kit.add(loft(rim.map(([x, y]) => [x, y, 0.040]), 0.021, { around: 18, step: 0.02, rough: 0.0025, seed: 4 }), 'ashlar', { tint: '#fff3e2' });
}

/** Round columns on the sides of the firebox. */
function columns(kit) {
  for (const s of [-1, 1]) {
    const x = s * 0.845, z = 0.060, put = (profile) => kit.add(lathe(profile, 48), 'ashlar', { at: [x, 0, z], tint: '#fff3e2' });
    put([[0.052, 0.10], [0.049, 0.55], [0.050, 0.98]]);
    put([[0, 0], [0.080, 0], [0.080, 0.040], [0.074, 0.052], [0.080, 0.066], [0.070, 0.082], [0.056, 0.090], [0.054, 0.110]]);
    put([[0.050, 0.955], [0.060, 0.965], [0.060, 0.978], [0.052, 0.986], [0.058, 1.010], [0.078, 1.055], [0.090, 1.068], [0.090, 1.092], [0, 1.092]]);
    // leaves on the capitals
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * Math.PI * 1.1, dx = Math.sin(a), dz = Math.cos(a);
      kit.add(loft([[x + dx * 0.052, 0.985, z + dz * 0.052], [x + dx * 0.064, 1.022, z + dz * 0.064], [x + dx * 0.088, 1.048, z + dz * 0.088], [x + dx * 0.090, 1.034, z + dz * 0.090]], [0.007, 0.012, 0.009, 0.004], { around: 10, step: 0.008 }), 'ashlar', { tint: '#fff3e2' });
    }
  }
}

function shelf(kit) {
  const slab = (w, h, d, y, z, round = 0.010) => kit.add(block(w, h, d, { round, rough: 0.003, freq: 6, step: 0.05, seed: y * 9 }), 'ashlar', { at: [0, y, z], tint: '#fbf3e8' });
  slab(2.16, 0.055, 0.30, SHELF - 0.0275, 0.13, 0.014); slab(2.08, 0.036, 0.25, SHELF - 0.073, 0.11); slab(2.00, 0.026, 0.19, SHELF - 0.104, 0.085);
  for (let i = 0; i < 17; i++) kit.add(block(0.046, 0.040, 0.075, { round: 0.008 }), 'ashlar', { at: [-0.94 + i * 0.1175, SHELF - 0.106, 0.200], tint: '#f3e8d8' });
}

/** Flagstones on the floor and two steps of the hearth. */
function flagstones(kit) {
  const r = kit.random, lie = [-Math.PI / 2, 0, 0];
  for (const poly of rubble({ x0: -2.9, x1: 2.9, y0: -3.0, y1: 0.25, count: 105, gap: 0.012, random: r, stretch: 1.25 }))
    kit.add(stone(poly, { depth: 0.03, round: 0.008, corner: 0.02, bulge: 0.003, rough: 0.0022, freq: 7, step: 0.05, seed: r.next() * 60 }), 'slab', { at: [0, FLOOR, 0], rot: lie, tint: r.pick(['#ffffff', '#e9e4dc', '#dfe3ea', '#f3e6d4']) });
  kit.add(new THREE.PlaneGeometry(6, 4), 'mortarDark', { at: [0, FLOOR - 0.008, 1.4], rot: lie });
  let x = -1.12;
  for (const w of [0.70, 0.84, 0.70]) { kit.add(block(w - 0.010, 0.098, 0.48, { round: 0.012, rough: 0.004, freq: 6, step: 0.04, seed: x }), 'slab', { at: [x + w / 2, -0.049, 0.19], tint: r.pick(['#ffffff', '#eee6dc', '#e2e6ec']) }); x += w; }
}

/** A fur in front of the hearth: thousands of hairs smoothed from the middle to the edges. */
function furRug(kit) {
  const r = kit.random, pos = [], nor = [], loc = [], idx = [], y = FLOOR;
  const edge = (a) => 1 + 0.10 * Math.sin(a * 5 + 1) + 0.16 * noise(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 4);
  for (let i = 0; i < 46000; i++) {
    const a = r.next() * Math.PI * 2, q = Math.sqrt(r.next()) * edge(a), x = Math.cos(a) * q * 0.78, z = 1.02 + Math.sin(a) * q * 0.46;
    if (z > 1.15) continue;                                             // closer to the viewer it is out of sight
    const len = r.range(0.022, 0.048), swirl = noise(x * 3, z * 3, 1) * 1.6, dx = Math.cos(a + swirl), dz = Math.sin(a + swirl) * 0.9, w = r.range(0.0010, 0.0019);
    const tip = [x + dx * len, y + 0.012 + len * r.range(0.25, 0.62), z + dz * len], mid = [x + dx * len * 0.45, y + 0.012 + len * 0.40, z + dz * len * 0.45], b = pos.length / 3;
    for (const [p, s] of [[[x, y, z], 1], [[x, y, z], -1], [mid, 0.8], [mid, -0.8], [tip, 0]]) { pos.push(p[0] - dz * w * s, p[1], p[2] + dx * w * s); nor.push(dx * 0.5, 0.75, dz * 0.5 + 0.2); loc.push(0, p === tip ? 1 : p === mid ? 0.5 : 0, r.next()); }
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('local', new THREE.Float32BufferAttribute(loc, 3)); g.setIndex(idx);
  kit.add(g, 'fur');
}

/** Bend a finished shape: z is shifted by f(x, y). This makes a shield bulge and cloth wavy. */
function bend(g, f) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + f(p.getX(i), p.getY(i)));
  g.computeVertexNormals();
  return g;
}

/** A sword: a diamond-shaped blade, a crossguard, a grip, a pommel. It lies along y, point up. */
function sword(kit, matrix, length) {
  const w = 0.021, t = 0.0052, put = (g, material, tint) => kit.add(g, material, { matrix, tint });
  const pos = [], tip = length, shoulder = length - 0.075;
  for (const s of [1, -1]) for (const k of [-1, 1]) {                   // the four faces of the blade
    const a = [k * w, 0, 0], b = [0, 0, s * t], c = [k * w * 0.72, shoulder, 0], d = [0, shoulder, s * t * 0.8], e = [0, tip, 0];
    for (const tri of [[a, b, d], [a, d, c], [c, d, e]]) pos.push(...(k * s > 0 ? tri.slice().reverse() : tri).flat());
  }
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.computeVertexNormals();
  put(blade, 'steel');
  put(loft([[-0.082, 0.012, 0], [-0.045, -0.002, 0], [0, -0.004, 0], [0.045, -0.002, 0], [0.082, 0.012, 0]], [0.0075, 0.0058, 0.0085, 0.0058, 0.0075], { around: 14, step: 0.008 }), 'brass');
  put(loft([[0, -0.008, 0], [0, -0.105, 0]], (k) => 0.0088 + 0.0022 * Math.sin(k * Math.PI), { around: 16, step: 0.005 }), 'matte', '#3a1d14');
  for (let i = 0; i < 6; i++) put(new THREE.TorusGeometry(0.0100, 0.0011, 6, 20).rotateX(Math.PI / 2).translate(0, -0.020 - i * 0.015, 0), 'brass');
  put(blob(0.0165, { detail: 3, squash: [1, 1, 0.65] }).translate(0, -0.120, 0), 'brass');
  put(blob(0.0065, { detail: 2 }).translate(0, -0.120, 0.009), 'glaze', '#9c0f18');
}

/** The coat of arms: a shield of four quarters and two swords behind it. */
function crossedSwords(kit, [x, y, z]) {
  for (const s of [-1, 1]) sword(kit, new THREE.Matrix4().makeRotationZ(s * 1.08).setPosition(x - s * -0.265, y - 0.140, z + 0.028 + s * 0.006), 0.62);
  const w = 0.122, top = 0.128, shape = [];
  for (let i = 0; i <= 10; i++) { const u = i / 10 * 2 - 1; shape.push([u * w, top + 0.010 * (1 - Math.abs(u)) + 0.006 * Math.abs(u) ** 6]); }
  for (let i = 1; i <= 14; i++) { const k = i / 14; shape.push([w * (k < 0.35 ? 1 : Math.sqrt(Math.max(0, 1 - ((k - 0.35) / 0.65) ** 2.1))), top - k * 0.275]); }
  for (let i = 13; i >= 1; i--) { const k = i / 14; shape.push([-w * (k < 0.35 ? 1 : Math.sqrt(Math.max(0, 1 - ((k - 0.35) / 0.65) ** 2.1))), top - k * 0.275]); }
  shape.reverse();
  const round = (a) => -a * a * 1.9, put = (poly, depth, dz, material, tint) => kit.add(bend(stone(poly, { depth, round: 0.003, corner: 0.002, bulge: 0, rough: 0, step: 0.012 }), round), material, { at: [x, y, z + dz], tint });
  put(shape, 0.018, 0.062, 'brass');
  const inner = shape.map(([a, b]) => [a * 0.905, (b - 0) * 0.915 - 0.001]);
  for (const [sx, sy, tint] of [[-1, 1, '#8d141b'], [1, 1, '#e6dcc4'], [-1, -1, '#e6dcc4'], [1, -1, '#8d141b']]) put(cut(cut(inner, sx * 0.0028, 0, -sx, 0), 0, 0.012 + sy * 0.0028, 0, -sy), 0.010, 0.066, 'glaze', tint);
  // lilies on the white quarters
  for (const [fx, fy, k] of [[0.054, 0.064, 0.030], [-0.045, -0.040, 0.026]]) lily(kit, new THREE.Matrix4().makeScale(k, k, k).setPosition(x + fx, y + fy, z + 0.070 + round(fx)), '#8d141b', 'glaze');
  for (const [fx, fy, k] of [[-0.054, 0.064, 0.030], [0.045, -0.040, 0.026]]) lily(kit, new THREE.Matrix4().makeScale(k, k, k).setPosition(x + fx, y + fy, z + 0.070 + round(fx)), null, 'brass');
}

/** A heraldic lily about two units tall; the matrix sets the scale. */
function lily(kit, matrix, tint, material = 'matte') {
  const put = (path, radius) => kit.add(loft(path, radius, { around: 16, step: 0.06, flat: 0.14, up: [0, 0, 1] }), material, { matrix, tint });
  put([[0, -0.95, 0], [0, -0.2, 0], [0, 0.45, 0], [0, 1.05, 0]], [0.10, 0.17, 0.30, 0.02]);
  for (const s of [-1, 1]) {
    put([[s * 0.10, -0.22, 0], [s * 0.42, 0.35, 0], [s * 0.78, 0.42, 0], [s * 0.86, 0.06, 0], [s * 0.66, -0.06, 0]], [0.13, 0.20, 0.19, 0.12, 0.05]);
    put([[s * 0.08, -0.34, 0], [s * 0.26, -0.66, 0], [s * 0.50, -0.78, 0]], [0.11, 0.12, 0.03]);
  }
  put([[-0.42, -0.24, 0.05], [0, -0.24, 0.08], [0.42, -0.24, 0.05]], 0.085);
}

/** A banner with a forked tail. y is where the tails end, the top goes beyond the edge of the frame. */
function banner(kit, [x, y, z], w, h, tint) {
  const wave = (a, b) => 0.016 * Math.sin(a * 21 + b * 1.7) * (0.35 + 0.65 * Math.min(1, (h - b) / 0.6)) + 0.010 * Math.sin(a * 9 - b * 3.1);
  const cloth = (poly, dz, color, material = 'velvet') => kit.add(bend(stone(poly, { depth: 0.003, round: 0.001, corner: 0.002, bulge: 0, rough: 0, step: 0.016 }), wave), material, { at: [x, y, z + 0.035 + dz], tint: color });
  const v = 0.15;
  cloth([[-w / 2, 0], [0, v], [0, h], [-w / 2, h]], 0, tint); cloth([[0, v], [w / 2, 0], [w / 2, h], [0, h]], 0, tint);
  // golden trim: strips bent by the same wave
  const strip = (cx, cy, bw, bh, turn = 0) => kit.add(bend(block(bw, bh, 0.003, { round: 0.001, step: 0.016 }).rotateZ(turn).translate(cx, cy, 0), wave), 'matte', { at: [x, y, z + 0.039], tint: GOLD });
  for (const s of [-1, 1]) {
    const slope = Math.atan2(v, w / 2), len = Math.hypot(v, w / 2);
    strip(s * (w / 2 - 0.018), h / 2 + 0.028, 0.013, h - 0.05);
    strip(s * w / 4, v / 2 + 0.028, len - 0.020, 0.013, -s * slope);
    // a tassel on the tail
    const tx = x + s * (w / 2 - 0.012), tz = z + 0.035 + wave(s * w / 2, 0);
    kit.add(blob(0.010, { detail: 2 }), 'matte', { at: [tx, y - 0.004, tz], tint: GOLD });
    kit.add(loft([[tx, y - 0.010, tz], [tx, y - 0.055, tz]], [0.007, 0.013], { around: 14, step: 0.01, rough: 0.002 }), 'matte', { tint: GOLD });
  }
  const m = new THREE.Matrix4().makeScale(0.105, 0.135, 0.105).setPosition(x, y + h * 0.52, z + 0.052);
  lily(kit, m, GOLD);
}

/** A suit of armor on a stand: the hands rest on the grip of the sword. */
function knight(kit, [x, y, z]) {
  const base = new THREE.Matrix4().makeRotationY(-0.24).setPosition(x, y + 0.055, z);
  const put = (g, material = 'steel', tint = null, at = [0, 0, 0], squash = [1, 1, 1]) => kit.add(g, material, { matrix: base.clone().multiply(new THREE.Matrix4().makeTranslation(...at)).multiply(new THREE.Matrix4().makeScale(...squash)), tint });
  const tube = (path, radius, opt) => put(loft(path, radius, { around: 28, step: 0.012, ...opt }));
  const deep = [1, 1, 0.74];                                            // the body is narrower in depth than in width
  kit.add(block(0.50, 0.055, 0.40, { round: 0.008 }), 'darkOak', { at: [x, y + 0.0275, z + 0.02], rot: [0, -0.24, 0] });

  for (const s of [-1, 1]) {
    tube([[s * 0.088, 0.036, -0.030], [s * 0.094, 0.034, 0.040], [s * 0.102, 0.020, 0.125]], [0.038, 0.036, 0.010], { flat: 0.85 });
    tube([[s * 0.086, 0.035, 0], [s * 0.088, 0.16, 0.002], [s * 0.090, 0.29, -0.006], [s * 0.090, 0.42, 0.004]], [0.034, 0.040, 0.055, 0.042]);
    put(blob(0.052, { detail: 4, squash: [1, 1.05, 1.05] }), 'steel', null, [s * 0.090, 0.445, 0.012]);
    put(blob(0.030, { detail: 3, squash: [0.35, 1.25, 1.25] }), 'steel', null, [s * 0.142, 0.445, 0.004]);
    put(new THREE.TorusGeometry(0.047, 0.004, 8, 36).rotateX(Math.PI / 2), 'brass', null, [s * 0.090, 0.405, 0.004]);
    tube([[s * 0.090, 0.47, 0.004], [s * 0.093, 0.60, 0.006], [s * 0.086, 0.76, 0]], [0.047, 0.062, 0.070]);
    // tassets
    put(loft([[s * 0.080, 0.80, 0.090], [s * 0.088, 0.72, 0.104], [s * 0.094, 0.635, 0.100]], [0.050, 0.056, 0.030], { around: 24, step: 0.01, flat: 0.28, up: [0, 0, 1] }));
    // a pauldron of three plates, the arm, the elbow, the forearm
    put(blob(0.078, { detail: 4, squash: [1, 0.86, 1.02] }), 'steel', null, [s * 0.186, 1.150, 0]);
    for (let i = 0; i < 3; i++) put(new THREE.TorusGeometry(0.066 - i * 0.004, 0.010, 10, 40).rotateX(Math.PI / 2), 'steel', null, [s * (0.200 + i * 0.006), 1.110 - i * 0.022, 0], [1, 1.15, 1]);
    put(new THREE.TorusGeometry(0.0735, 0.0036, 8, 48).rotateY(Math.PI / 2 - s * 0.35), 'brass', null, [s * 0.150, 1.158, 0], [1, 0.92, 1]);
    tube([[s * 0.205, 1.10, 0], [s * 0.226, 1.00, 0.004], [s * 0.236, 0.915, 0.012]], [0.050, 0.047, 0.040]);
    put(blob(0.047, { detail: 4 }), 'steel', null, [s * 0.238, 0.905, 0.012]);
    put(blob(0.034, { detail: 3, squash: [0.35, 1.1, 1.1] }), 'steel', null, [s * 0.282, 0.905, 0.006]);
    tube([[s * 0.232, 0.898, 0.022], [s * 0.160, 0.866, 0.100], [s * 0.078, 0.832, 0.158]], [0.040, 0.043, 0.034]);
    put(loft([[s * 0.100, 0.841, 0.144], [s * 0.076, 0.831, 0.159], [s * 0.058, 0.824, 0.170]], [0.050, 0.043, 0.034], { around: 26, step: 0.008 }));
    const hand = s > 0 ? 0.826 : 0.784;                                 // one hand above the other
    put(blob(0.034, { detail: 3, squash: [1.15, 0.86, 0.95] }), 'steel', null, [s * 0.034, hand, 0.182]);
    for (let i = 0; i < 4; i++) tube([[s * 0.040, hand + 0.016 - i * 0.0115, 0.200], [s * 0.010, hand + 0.014 - i * 0.0115, 0.216], [s * -0.016, hand + 0.012 - i * 0.0115, 0.206]], 0.0068, { around: 12, step: 0.005 });
  }

  // the body: a skirt of plates, a belt, a breastplate, a collar
  for (let i = 0; i < 4; i++) put(lathe([[0.112 + i * 0.011, 0.862 - i * 0.030], [0.121 + i * 0.012, 0.838 - i * 0.030], [0.125 + i * 0.012, 0.824 - i * 0.030], [0.119 + i * 0.012, 0.826 - i * 0.030]], 64), 'steel', null, [0, 0, 0], deep);
  put(lathe([[0.106, 0.855], [0.112, 0.880], [0.134, 0.950], [0.153, 1.030], [0.157, 1.080], [0.146, 1.140], [0.112, 1.185], [0.078, 1.202]], 72), 'steel', null, [0, 0, 0], deep);
  put(loft([[0, 0.885, 0.080], [0, 0.98, 0.108], [0, 1.08, 0.117], [0, 1.165, 0.098]], 0.0060, { around: 10, step: 0.01 }), 'steel');       // a ridge down the middle
  put(new THREE.TorusGeometry(0.110, 0.0095, 10, 64).rotateX(Math.PI / 2), 'matte', '#4a2616', [0, 0.866, 0], [1, 1.5, 0.76]);
  put(block(0.030, 0.026, 0.008, { round: 0.004 }), 'brass', null, [0, 0.866, 0.091]);
  put(new THREE.TorusGeometry(0.100, 0.0042, 8, 56).rotateX(Math.PI / 2), 'brass', null, [0, 1.190, 0], deep);
  put(lathe([[0.090, 1.195], [0.076, 1.215], [0.069, 1.245], [0.074, 1.262]], 48), 'steel', null, [0, 0, 0], [1, 1, 0.92]);

  // a helmet with a visor, a slit for the eyes, breathing holes, a plume
  put(lathe([[0.066, 1.248], [0.082, 1.272], [0.094, 1.320], [0.098, 1.372], [0.092, 1.420], [0.072, 1.458], [0.040, 1.480], [0, 1.487]], 64), 'steel', null, [0, 0, 0], [0.94, 1, 1.12]);
  put(loft([[0, 1.480, 0.045], [0, 1.496, 0], [0, 1.480, -0.050], [0, 1.430, -0.100]], 0.0068, { around: 10, step: 0.008 }), 'steel');
  put(blob(1, { detail: 4 }), 'steel', null, [0, 1.330, 0.052], [0.076, 0.052, 0.094]);
  put(blob(1, { detail: 4 }), 'steel', null, [0, 1.402, 0.030], [0.090, 0.024, 0.086]);
  put(block(0.150, 0.0095, 0.050, { round: 0.002 }), 'matte', '#050505', [0, 1.378, 0.094]);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { const a = (i - 4) * 0.20; put(blob(0.0030, { detail: 1 }), 'matte', '#050505', [Math.sin(a) * 0.072, 1.336 - j * 0.016, 0.052 + Math.cos(a) * (0.092 - j * 0.003)]); }
  for (const s of [-1, 1]) put(blob(0.012, { detail: 3, squash: [0.5, 1, 1] }), 'brass', null, [s * 0.092, 1.385, 0.012]);
  // the plume: three feathers arch upwards and sideways
  for (const [lift, out, tint] of [[1, 1, '#a5141d'], [0.86, 0.72, '#c01c26'], [0.70, 1.22, '#8a0f18']]) {
    const spine = new THREE.CatmullRomCurve3([[0.0, 1.478, -0.030], [0.008, 1.478 + 0.060 * lift, -0.040], [0.050 * out, 1.478 + 0.105 * lift, -0.055], [0.110 * out, 1.478 + 0.085 * lift, -0.075], [0.150 * out, 1.478 + 0.020 * lift, -0.090], [0.158 * out, 1.478 - 0.050 * lift, -0.095]].map((p) => new THREE.Vector3(...p)));
    const parts = []; for (let i = 0; i < 22; i++) parts.push({ from: spine.getPoint(i / 22).toArray(), to: spine.getPoint((i + 1) / 22).toArray() });
    put(needles(parts, { perMeter: 4200, length: 0.036, width: 0.0024, lean: 0.55, random: kit.random }), 'matte', tint);
    put(loft(spine.getPoints(10).map((p) => p.toArray()), [0.0026, 0.0008], { around: 6, step: 0.01 }), 'matte', '#e9d9c4');
  }

  sword(kit, base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.735, 0.205)).multiply(new THREE.Matrix4().makeRotationX(Math.PI)), 0.725);
}

/** An iron-bound chest: the lid is thrown open, there is gold inside. */
function chest(kit, [x, y, z]) {
  const r = kit.random, w = 0.46, h = 0.215, d = 0.29, m = new THREE.Matrix4().makeRotationY(0.20).setPosition(x, y, z);
  const put = (g, material, at = [0, 0, 0], tint = null, turn = null) => { const q = m.clone().multiply(new THREE.Matrix4().makeTranslation(...at)); if (turn) q.multiply(turn); kit.add(g, material, { matrix: q, tint }); };
  for (let i = 0; i < 3; i++) {
    const cy = 0.036 + i * 0.0715;
    put(block(w, 0.068, 0.020, { round: 0.004 }), 'oak', [0, cy, d / 2], '#b58d68'); put(block(w, 0.068, 0.020, { round: 0.004 }), 'oak', [0, cy, -d / 2], '#b58d68');
    for (const s of [-1, 1]) put(block(d, 0.068, 0.020, { round: 0.004 }), 'oak', [s * (w / 2 - 0.01), cy, 0], '#a98260', new THREE.Matrix4().makeRotationY(Math.PI / 2));
  }
  for (const k of [-0.185, 0, 0.185]) {
    put(block(0.030, h + 0.004, 0.008, { round: 0.002 }), 'iron', [k, h / 2, d / 2 + 0.013]);
    for (let i = 0; i < 4; i++) put(blob(0.0052, { detail: 2 }), 'iron', [k, 0.026 + i * 0.054, d / 2 + 0.018]);
  }
  for (const cy of [0.010, h - 0.010]) put(block(w + 0.012, 0.020, 0.008, { round: 0.002 }), 'iron', [0, cy, d / 2 + 0.013]);
  put(block(0.062, 0.070, 0.012, { round: 0.004 }), 'brass', [0, h - 0.050, d / 2 + 0.019]); put(blob(0.0062, { detail: 2, squash: [1, 1.5, 0.4] }), 'matte', [0, h - 0.050, d / 2 + 0.0255], '#0c0a09');
  // the open lid: half-round, turned around the back hinge, seen from the inside
  const hinge = new THREE.Matrix4().makeTranslation(0, h, -d / 2).multiply(new THREE.Matrix4().makeRotationX(-1.78)).multiply(new THREE.Matrix4().makeTranslation(0, 0, d / 2));
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * Math.PI, rad = d / 2 - 0.008, turn = hinge.clone().multiply(new THREE.Matrix4().makeTranslation(0, Math.sin(a) * rad, Math.cos(a) * rad)).multiply(new THREE.Matrix4().makeRotationX(-a));
    put(block(w, rad * 0.41, 0.014, { round: 0.003 }), 'oak', [0, 0, 0], '#b58d68', turn);
    for (const k of [-0.185, 0, 0.185]) for (const side of [-1, 1]) put(block(0.028, rad * 0.41, 0.005, { round: 0.0015 }), 'iron', [0, 0, 0], null, turn.clone().multiply(new THREE.Matrix4().makeTranslation(k, 0, side * 0.0095)));
  }
  for (const s of [-1, 1]) {
    const cap = new THREE.CircleGeometry(d / 2 - 0.004, 28, 0, Math.PI).rotateY(Math.PI / 2);
    put(cap, 'oak', [0, 0, 0], '#a98260', hinge.clone().multiply(new THREE.Matrix4().makeTranslation(s * (w / 2 - 0.004), 0, 0)));
  }
  // a heap of coins, a goblet and pearls
  const hill = (a, b) => 0.170 + 0.105 * Math.exp(-(a * a) / 0.018 - (b * b) / 0.010) + 0.012 * noise(a * 20, b * 20, 3);
  const heap = new THREE.PlaneGeometry(w - 0.03, d - 0.02, 40, 26).rotateX(-Math.PI / 2), p = heap.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i)) - 0.006);
  heap.computeVertexNormals(); put(heap, 'brass', [0, 0, 0], '#9a7230');
  for (let i = 0; i < 430; i++) {
    const a = r.range(-0.205, 0.205), b = r.range(-0.125, 0.128), t = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r.range(-0.6, 0.9), r.range(0, 3), r.range(-0.6, 0.6)));
    put(new THREE.CylinderGeometry(0.0135, 0.0135, 0.0026, 16), 'brass', [a, hill(a, b) + r.range(-0.002, 0.004), b], r.pick(['#ffffff', '#ffe6b0', '#fff2d8']), t);
  }
  // a string of pearls hangs over the edge and droops in front
  for (let i = 0; i < 24; i++) { const u = i / 23 * 2 - 1; put(blob(0.0066, { detail: 3 }), 'glaze', [-0.125 + u * 0.040, h + 0.012 - 0.105 * (1 - u * u), d / 2 + 0.028 - 0.018 * u ** 8], '#efe6da'); }
  for (const [a, b, c, size] of [[0.090, 0.060, '#b30f1c', 0.013], [-0.030, 0.085, '#0f7a45', 0.011], [0.140, 0.020, '#1b4fb0', 0.012], [0.030, 0.105, '#b30f1c', 0.009]]) put(blob(size, { detail: 1 }), 'glaze', [a, hill(a, b) + 0.010, b], c);
  goblet(kit, m.clone().multiply(new THREE.Matrix4().makeTranslation(0.085, hill(0.085, -0.02) - 0.010, -0.020)).multiply(new THREE.Matrix4().makeRotationZ(-0.42)), 0.95);
}

/** A goblet with gems. */
function goblet(kit, matrix, k = 1, material = 'brass') {
  const m = matrix.clone().multiply(new THREE.Matrix4().makeScale(k, k, k));
  kit.add(lathe([[0, 0], [0.033, 0], [0.034, 0.005], [0.020, 0.011], [0.008, 0.022], [0.007, 0.040], [0.012, 0.048], [0.008, 0.056], [0.020, 0.066], [0.034, 0.086], [0.037, 0.112], [0.035, 0.135], [0.033, 0.134], [0.034, 0.112], [0.030, 0.088], [0, 0.072]], 52), material, { matrix: m });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; kit.add(blob(0.0052, { detail: 2 }), 'glaze', { matrix: m.clone().multiply(new THREE.Matrix4().makeTranslation(Math.sin(a) * 0.0365, 0.106, Math.cos(a) * 0.0365)), tint: i % 2 ? '#a80f1a' : '#12603a' }); }
}

/** A wrought-iron floor candelabrum for five candles. */
function candelabrum(kit, [x, y, z]) {
  const rod = (path, radius, opt) => kit.add(loft(path, radius, { around: 14, step: 0.01, ...opt }), 'iron');
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.5, dx = Math.sin(a), dz = Math.cos(a);
    rod([[x, y + 0.15, z], [x + dx * 0.05, y + 0.10, z + dz * 0.05], [x + dx * 0.10, y + 0.02, z + dz * 0.10], [x + dx * 0.135, y + 0.008, z + dz * 0.135], [x + dx * 0.150, y + 0.024, z + dz * 0.150]], 0.0075);
  }
  rod([[x, y + 0.10, z], [x, y + 0.50, z], [x, y + 0.98, z]], (t) => 0.0085 + 0.0022 * Math.cos(t * 90));
  for (const h of [0.20, 0.55, 0.80]) kit.add(blob(0.018, { detail: 3, squash: [1, 0.75, 1] }), 'iron', { at: [x, y + h, z] });
  const cup = (cx, cy, cz, tall) => {
    kit.add(lathe([[0, 0], [0.006, 0], [0.012, 0.012], [0.028, 0.022], [0.031, 0.028], [0.012, 0.027], [0.013, 0.040], [0, 0.040]], 30), 'iron', { at: [cx, cy, cz] });
    candle(kit, [cx, cy + 0.030, cz], 0.0115, tall, { tint: '#f6ead2', power: 0.012 });
  };
  cup(x, y + 0.980, z, 0.105);
  for (const [out, h, tall] of [[0.100, 0.900, 0.085], [0.195, 0.830, 0.100]]) for (const s of [-1, 1]) {
    rod([[x, y + h - 0.16, z], [x + s * out * 0.45, y + h - 0.175, z + 0.01], [x + s * out * 0.95, y + h - 0.10, z + 0.02], [x + s * out, y + h + 0.004, z + 0.02]], 0.0060);
    cup(x + s * out, y + h, z + 0.02, tall);
  }
}

/** A cast-iron pot on three legs. */
function cauldron(kit, [x, y, z]) {
  kit.add(lathe([[0, 0.030], [0.060, 0.036], [0.098, 0.070], [0.108, 0.112], [0.098, 0.150], [0.084, 0.166], [0.092, 0.176], [0.094, 0.184], [0.080, 0.182], [0.076, 0.166], [0.090, 0.140], [0, 0.130]], 56), 'iron', { at: [x, y, z] });
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.6; kit.add(loft([[x + Math.sin(a) * 0.060, y + 0.055, z + Math.cos(a) * 0.060], [x + Math.sin(a) * 0.080, y + 0.004, z + Math.cos(a) * 0.080]], [0.013, 0.009], { around: 12, step: 0.01 }), 'iron'); }
  kit.add(loft([[x - 0.092, y + 0.166, z], [x - 0.104, y + 0.215, z + 0.03], [x - 0.050, y + 0.262, z + 0.06], [x + 0.050, y + 0.262, z + 0.06], [x + 0.104, y + 0.215, z + 0.03], [x + 0.092, y + 0.166, z]], 0.0052, { around: 12, step: 0.01 }), 'iron');
  for (const s of [-1, 1]) kit.add(new THREE.TorusGeometry(0.011, 0.0040, 8, 20), 'iron', { at: [x + s * 0.094, y + 0.166, z], rot: [0, 0, 0] });
}

/** On the mantel: candles, books with an hourglass, a crown on a cushion, goblets. */
function onShelf(kit) {
  const y = SHELF;
  candle(kit, [-0.93, y, 0.15], 0.030, 0.080); candle(kit, [-0.84, y, 0.12], 0.034, 0.140); candle(kit, [-0.755, y, 0.17], 0.027, 0.055);

  // a stack of old books with an hourglass on top
  const book = (cy, w, h, d, turn, tint) => {
    const m = new THREE.Matrix4().makeRotationY(turn).setPosition(-0.475, y + cy, 0.13), put = (g, material, t, at = [0, 0, 0]) => kit.add(g, material, { matrix: m.clone().multiply(new THREE.Matrix4().makeTranslation(...at)), tint: t });
    put(block(w - 0.012, h - 0.012, d - 0.012, { round: 0.002 }), 'matte', '#d9c7a0');
    for (const s of [-1, 1]) put(block(w, 0.006, d, { round: 0.002 }), 'matte', tint, [0, s * (h / 2 - 0.003), 0]);
    put(block(w, h, 0.008, { round: 0.003 }), 'matte', tint, [0, 0, d / 2 - 0.004]);
    for (const k of [-0.30, 0, 0.30]) put(block(0.010, h + 0.003, 0.004, { round: 0.0015 }), 'brass', null, [w * k, 0, d / 2]);
  };
  book(0.019, 0.250, 0.038, 0.170, 0.10, '#5a1a18'); book(0.053, 0.225, 0.030, 0.155, -0.14, '#1f3a33'); book(0.082, 0.205, 0.028, 0.145, 0.05, '#4a3018');
  hourglass(kit, [-0.475, y + 0.096, 0.13]);

  // the crown
  const cx = 0.455, cz = 0.130;
  kit.add(blob(1, { detail: 4, rough: 0.05, freq: 2 }), 'velvet', { at: [cx, y + 0.028, cz], scale: [0.100, 0.030, 0.085], tint: '#7c0f1c' });
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) kit.add(blob(0.011, { detail: 2 }), 'matte', { at: [cx + sx * 0.088, y + 0.020, cz + sz * 0.070], tint: GOLD });
  const rad = 0.062, by = y + 0.052;
  kit.add(lathe([[rad, 0], [rad + 0.002, 0.003], [rad, 0.022], [rad - 0.003, 0.022], [rad - 0.003, 0]], 72), 'brass', { at: [cx, by, cz] });
  for (const h of [0.002, 0.021]) kit.add(new THREE.TorusGeometry(rad + 0.0005, 0.0026, 8, 72).rotateX(Math.PI / 2), 'brass', { at: [cx, by + h, cz] });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), high = i % 2 ? 0.045 : 0.060;
    kit.add(loft([[cx + dx * rad, by + 0.018, cz + dz * rad], [cx + dx * (rad + 0.002), by + high * 0.7, cz + dz * (rad + 0.002)], [cx + dx * (rad + 0.006), by + high, cz + dz * (rad + 0.006)]], [0.013, 0.0075, 0.0022], { around: 12, step: 0.004, flat: 0.35, up: [dx, 0, dz] }), 'brass');
    kit.add(blob(0.0052, { detail: 3 }), 'glaze', { at: [cx + dx * (rad + 0.006), by + high + 0.004, cz + dz * (rad + 0.006)], tint: '#efe6da' });
    kit.add(blob(0.0056, { detail: 2, squash: [1, 1, 0.8] }), 'glaze', { at: [cx + dx * (rad + 0.002), by + 0.0115, cz + dz * (rad + 0.002)], tint: i % 2 ? '#1b4fb0' : '#b30f1c' });
  }

  goblet(kit, new THREE.Matrix4().setPosition(0.695, y, 0.150)); goblet(kit, new THREE.Matrix4().setPosition(0.795, y, 0.110), 1.12, 'silver');
  // a pewter jug
  kit.add(lathe([[0, 0], [0.042, 0], [0.044, 0.006], [0.036, 0.016], [0.052, 0.052], [0.056, 0.084], [0.046, 0.122], [0.030, 0.150], [0.028, 0.172], [0.036, 0.188], [0.033, 0.188], [0.025, 0.172], [0, 0.168]], 56), 'silver', { at: [0.925, y, 0.120], tint: '#c9c6bf' });
  kit.add(loft([[0.955, y + 0.176, 0.12], [0.998, y + 0.176, 0.12], [1.006, y + 0.120, 0.12], [0.976, y + 0.076, 0.12]], [0.0050, 0.0064, 0.0060, 0.0046], { around: 12, step: 0.006 }), 'silver', { tint: '#c9c6bf' });
}

function hourglass(kit, [x, y, z]) {
  for (const h of [0.004, 0.104]) kit.add(lathe([[0, -0.004], [0.031, -0.004], [0.033, 0], [0.031, 0.004], [0, 0.004]], 36), 'darkOak', { at: [x, y + h, z] });
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.6; kit.add(loft([[x + Math.sin(a) * 0.026, y + 0.004, z + Math.cos(a) * 0.026], [x + Math.sin(a) * 0.026, y + 0.104, z + Math.cos(a) * 0.026]], 0.0030, { around: 10 }), 'brass'); }
  // the glass is not drawn: only the sand and the thin rims of the bulbs are visible
  kit.add(lathe([[0, 0.008], [0.019, 0.008], [0.012, 0.022], [0.002, 0.034], [0, 0.034]], 28), 'matte', { at: [x, y, z], tint: '#e8cf9a' });
  kit.add(lathe([[0, 0.054], [0.002, 0.056], [0.014, 0.070], [0.019, 0.082], [0, 0.080]], 28), 'matte', { at: [x, y, z], tint: '#e8cf9a' });
  kit.add(loft([[x, y + 0.030, z], [x, y + 0.056, z]], 0.0009, { around: 6 }), 'matte', { tint: '#e8cf9a' });
}
