// The yard outside the window: the same clearing in four seasons. A lamp, a bench, a big
// tree, a fence, a cabin with lit windows, a forest. What changes is what all of it is covered and decorated with.
//
// It is a 3D scene just like the rooms, but it is computed only once, in advance (npm run bake),
// and stored as pictures in assets/yard/. The sky, snow and rain are added on the fly by
// src/yard/window.js.
//
// Sizes are in meters: y = 0 is the ground, the yard goes away from the window towards −z.

import * as THREE from 'three';
import { block, blob, join, lathe, leaves, loft, makeRandom, needles, noise, raw, SceneKit, smoothSeams } from '../scene/kit.js';

export const SEASONS = { winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn' };

/** The window glass in meters and how many panes it has across and down. The same in all rooms. */
export const GLASS = { width: 0.60, height: 0.98, columns: 2, rows: 3 };

/** Where we look at the yard from. The window is the plane z = 0. */
export const VIEW = { eye: [0, 1.75, 1.23], center: [0, 1.75], half: [GLASS.width / 2, GLASS.height / 2] };

const LAMP = [-0.70, -5.4], TREE = [1.72, -6.9], CABIN = [0.45, -16.5];
const MOON = [-0.42, 0.62, -0.66];       // where the moon shines from (a direction)

/** The light of the yard. Layer 0 is warm (the lamp, the windows of the cabin), 1 is the moon, 4 is the sky. */
export const LIGHT = {
  planes: [-3, -9, -22], planeSoft: 14, glowLayer: 0,
  sky: [0.55, 0.72, 1.0], bounce: [0, 0, 0], window: [0, 0, 0],
};

export function buildYard(season) {
  const kit = new SceneKit(11), snowy = season === 'winter';
  const s = { season, snowy, r: kit.random, top: (x, z) => ground(x, z) + (snowy ? snowDepth(x, z) : 0) };
  land(kit, s);
  hills(kit, s);
  forest(kit, s);
  cabin(kit, s);
  fence(kit, s);
  bigTree(kit, s);
  lamp(kit, s);
  bench(kit, s);
  ({ winter: snowman, spring: springThings, summer: summerThings, autumn: autumnThings })[season](kit, s);
  sill(kit, s);

  const [lx, lz] = LAMP, [cx, cz] = CABIN;
  const fire = [
    { at: [lx, ground(lx, lz) + 2.14, lz], r: [0.05, 0.07, 0.05], power: 16, layer: 0 },
    { at: [cx - 0.5, 1.7, cz + 2.4], r: [0.9, 0.3, 0.2], power: 7, layer: 0 },
    { at: MOON.map((v) => v * 260), r: [5, 5, 5], power: 130000, layer: 1 },
    { at: [0.1, 2.0, 0.55], r: [0.2, 0.2, 0.1], power: 0.16, layer: 0 },     // a glint of the room on the window sill
  ];
  const colors = ['#ffb163', '#ffa552', '#bcd2ff', '#ff9a4a'];
  fire.forEach((f, i) => { f.color = colors[i]; });
  return { kit, fire };
}

/** A lump of snow: crumpled but smooth. */
const lump = (r, squash, seed, rough = 0.22, detail = 2) => smoothSeams(blob(r, { detail, rough, freq: 1.8, squash, seed }));

// ---------------------------------------------------------------- the ground

const lane = (z) => 0.10 + 0.34 * Math.sin(z * 0.50 + 1.1) + 0.035 * (-z - 3);   // the middle of the path
const onLane = (x, z, wide = 0.40) => Math.exp(-(((x - lane(z)) / wide) ** 2));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function ground(x, z) {
  const soft = 0.09 * noise(x * 0.5, 0.3, z * 0.5) + 0.30 * noise(x * 0.12 + 3.1, 0.7, z * 0.12) * smooth(4, 14, -z);
  return soft - 0.05 * onLane(x, z) + smooth(14, 40, -z) * 1.3;
}
/** Thickness of the snow: trodden down on the path, soft drifts around it. */
function snowDepth(x, z) {
  const drift = 0.14 + 0.05 * noise(x * 1.1, 2.2, z * 0.8) + 0.05 * noise(x * 0.45, 5.1, z * 0.45);
  const steps = 0.022 * noise(x * 7, 1.7, z * 5) + 0.012 * noise(x * 16, 4.7, z * 12);
  const k = onLane(x, z, 0.34);
  return drift * (1 - k) + (0.035 + steps) * k;
}

/** The mesh of the ground: fine near the window, coarse far away, so in the picture the cells come out equal. */
function land(kit, s) {
  const rows = 260, columns = 190, pos = [], idx = [];
  for (let j = 0; j <= rows; j++) {
    const z = -1.6 * (62 / 1.6) ** (j / rows), wide = 0.32 * (1.15 - z) + 0.6;
    for (let i = 0; i <= columns; i++) { const x = (i / columns * 2 - 1) * wide; pos.push(x, s.top(x, z), z); }
  }
  const w = columns + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) { const a = j * w + i; idx.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  kit.add(g, s.snowy ? 'snow' : 'soil', { tint: s.snowy ? null : { spring: '#a3ad7c', summer: '#8fa06a', autumn: '#a8906a' }[s.season] });
  if (s.snowy) return;
  grass(kit, s);
  // stone slabs of the path
  for (let z = -2.6; z > -15; z -= 0.46 + 0.012 * -z) {
    const x = lane(z) + s.r.range(-0.07, 0.07), g2 = blob(0.21, { detail: 3, rough: 0.35, freq: 1.4, squash: [1.15, 0.16, 0.86], seed: z });
    kit.add(g2, 'ashlar', { at: [x, ground(x, z) + 0.012, z], rot: [0, s.r.next() * 6, 0], tint: s.r.pick(['#ffffff', '#e9e2d8', '#dfe5ea']) });
  }
}

/** A random point of the ground seen from the window: sparser per meter up close, but even in the picture. */
function seen(r, [near, away] = [2.6, 26], wide = 0.30) {
  // even over the height of the picture, not over the meters
  const d = 1 / (1 / near + (1 / away - 1 / near) * r.next()), z = -d;
  return [r.range(-1, 1) * (wide * (1.15 + d) + 0.2), z];
}

/** Grass: a blade is a bent triangle. Far blades are thicker, otherwise they get smaller than a pixel. */
function grass(kit, s) {
  const { r } = s, colors = { spring: ['#a8cf6a', '#8fbf57', '#c2dc83'], summer: ['#7fa84c', '#6b9640', '#98b85e'], autumn: ['#b3a358', '#9c9450', '#c4aa5c'] }[s.season];
  for (const tint of colors) {
    const pos = [], nor = [], loc = [], idx = [];
    for (let i = 0; i < 42000; i++) {
      const [x, z] = seen(r, [2.6, 30]), tall = r.range(0.05, 0.13) * (s.season === 'summer' ? 1.25 : 1) * (0.7 + 0.8 * Math.max(0, noise(x * 1.3, 8, z * 1.3)));
      if (onLane(x, z, 0.30) > r.range(0.25, 0.75)) continue;
      const y = ground(x, z), a = r.next() * 6.28, w = Math.max(0.0032, -z * 0.00085), bend = r.range(0.2, 0.9) * tall, b = r.next() * 6.28, base = pos.length / 3, shade = r.next();
      const px = Math.cos(a) * w, pz = Math.sin(a) * w * 0.4, bx = Math.cos(b) * bend, bz = Math.sin(b) * bend;
      for (const [dx, dy, dz, k] of [[-px, -0.01, -pz, 0], [px, -0.01, pz, 0], [bx * 0.35 + px * 0.6, tall * 0.6, bz * 0.35, 0.6], [bx, tall, bz, 1]]) {
        pos.push(x + dx, y + dy, z + dz); nor.push(bx * 1.2, 0.35, bz * 1.2 + 0.05); loc.push(0, 1 - k, shade);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    kit.add(raw(pos, nor, loc, idx), 'blade', { tint, sway: 0.25 });
  }
}

// ---------------------------------------------------------------- the background

/** Hills behind the forest: silhouettes that get lighter with distance. */
function hills(kit, s) {
  for (const [z, h, f, tint] of [[-95, 11, 0.045, s.snowy ? '#b9c6dc' : '#5c6b62'], [-190, 27, 0.021, s.snowy ? '#c3cfe4' : '#66747a']]) {
    const pos = [], idx = [], n = 160, wide = -z * 0.42;
    for (let i = 0; i <= n; i++) {
      const x = (i / n * 2 - 1) * wide, y = h * (0.55 + 0.55 * noise(x * f + 7, z, 0.5) + 0.16 * noise(x * f * 4, z, 1.5) + 0.05 * noise(x * f * 14, z, 2.5));
      pos.push(x, y, z, x, y * 0.45, z + h * 0.8, x, -3, z + h * 1.6);
    }
    for (let i = 0; i < n; i++) for (const k of [0, 1]) { const a = i * 3 + k; idx.push(a, a + 1, a + 4, a, a + 4, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    kit.add(g, 'matte', { tint });
  }
}

/** A spruce of height 1: tiers of branches with needled twigs on them, and pillows of snow in winter. */
function spruceParts(random, { tiers = 22, dense = 1, snowy }) {
  const twigs = [], pads = [];
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers, y = 0.05 + 0.93 * k ** 0.95, reach = 0.25 * (1 - k) ** 0.82 + 0.010, n = Math.round(9 - 4 * k), turn = random.next() * 6.28;
    for (let j = 0; j < n; j++) {
      const a = turn + j / n * 6.28 + random.range(-0.28, 0.28), long = reach * random.range(0.78, 1.12), droop = 0.62 - 0.30 * k, c = Math.cos(a), d = Math.sin(a);
      // a branch goes slightly up, sags and rises again at the tip
      const at = (t) => [c * long * t, y + long * (0.10 * t - droop * t * t + 0.26 * t ** 4), d * long * t];
      const m = Math.max(3, Math.round(long / 0.030 * Math.sqrt(dense)));
      for (let q = 1; q <= m; q++) {
        const t = q / m, p = at(t), l = long * 0.36 * (1.12 - t) + 0.008;
        twigs.push({ from: at(t - 1 / m), to: p });
        for (const side of [-1, 1]) twigs.push({ from: p, to: [p[0] + (c * 0.75 - d * side) * l, p[1] - l * 0.22, p[2] + (d * 0.75 + c * side) * l] });
      }
      // the snow lies in lumps: there are several on a branch, smaller towards the tip
      if (snowy) for (let t = 0.16 + 0.1 * random.next(); t < 1.0; t += random.range(0.13, 0.24)) {
        if (random.next() < 0.12) continue;
        const p = at(t), size = long * random.range(0.075, 0.150) * (1.15 - 0.55 * t) + 0.0035, off = random.range(-0.10, 0.10) * long * (1 - t * 0.5);
        pads.push(lump(size, [1.35, 0.52, 1.0], random.next() * 50, 0.4, dense < 0.5 ? 1 : 2).rotateY(-a).translate(p[0] - d * off, p[1] + size * 0.30, p[2] + c * off));
      }
    }
  }
  return {
    green: needles(twigs, { perMeter: 330 * dense, length: 0.018 / Math.sqrt(dense), width: 0.0027 / dense, lean: 0.9, random }),
    wood: loft([[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], (t) => 0.017 * (1 - t) + 0.0015, { around: 8, step: 0.1 }),
    snow: pads.length ? join(pads) : null,
  };
}

function forest(kit, s) {
  const r = makeRandom(31), near = [0, 1].map(() => spruceParts(r, { tiers: 24, snowy: s.snowy })), rough = [0, 1, 2].map(() => spruceParts(r, { tiers: 13, dense: 0.22, snowy: s.snowy }));
  const plant = (parts, x, z, h) => {
    const at = [x, ground(x, z) - 0.02, z], rot = [0, r.next() * 6.28, 0], scale = [h * r.range(0.92, 1.12), h, h * r.range(0.92, 1.12)];
    kit.add(parts.green, 'needle', { at, rot, scale, tint: r.pick(['#ffffff', '#dfeadb', '#cfdcd6']), sway: 0.5 });
    kit.add(parts.wood, 'bark', { at, rot, scale });
    if (parts.snow) kit.add(parts.snow, 'snow', { at, rot, scale, sway: 0.5 });
  };
  plant(near[0], -2.55, -9.6, 5.4); plant(near[1], -2.05, -12.8, 4.0); plant(near[0], 3.35, -12.5, 5.6); plant(near[1], 2.75, -16.5, 4.6); plant(near[1], -4.3, -15.5, 6.2);
  // the wall of the forest: the trees are lower near the middle to leave room for the cabin and the sky
  for (let i = 0; i < 74; i++) {
    const z = r.range(-23, -48), x = r.range(-1, 1) * (0.33 * -z + 1), mid = Math.exp(-(((x / -z) - 0.03) ** 2) / 0.022);
    plant(rough[i % 3], x, z, r.range(3.6, 6.4) * (1 - 0.42 * mid) * (0.8 + -z / 110));
  }
}

/** A log cabin: walls, a roof, a chimney, glowing windows and a door. */
function cabin(kit, s) {
  const [cx, cz] = CABIN, base = ground(cx, cz) - 0.05;
  const home = new THREE.Matrix4().makeRotationY(-0.42).setPosition(cx, base, cz);
  const put = (g, material, { at = [0, 0, 0], rot = [0, 0, 0], ...rest } = {}) => kit.add(g, material, {
    matrix: home.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1))), ...rest });
  const W = 3.7, D = 2.8, H = 1.95, peak = 1.35;
  for (let i = 0; i < 11; i++) {
    const y = 0.10 + i * 0.178, log = (x, z, along, len) => put(loft(along === 'x' ? [[-len / 2, 0, 0], [0, 0, 0], [len / 2, 0, 0]] : [[0, 0, -len / 2], [0, 0, 0], [0, 0, len / 2]], 0.098, { around: 12, step: 0.3 }), 'plank', { at: [x, y, z], tint: '#d9b48c' });
    log(0, D / 2, 'x', W + 0.35); log(0, -D / 2, 'x', W + 0.35); log(-W / 2, 0, 'z', D + 0.35); log(W / 2, 0, 'z', D + 0.35);
  }
  // the gables and the roof
  for (const x of [-W / 2, W / 2]) {
    const gable = new THREE.Shape([[-D / 2, 0], [D / 2, 0], [0, peak]].map((p) => new THREE.Vector2(...p)));
    put(new THREE.ShapeGeometry(gable), 'plank', { at: [x, H, 0], rot: [0, Math.PI / 2, 0], tint: '#cfa880' });
  }
  const slope = Math.atan2(peak, D / 2), long = Math.hypot(peak, D / 2) + 0.38;
  for (const side of [-1, 1]) {
    const at = [0, H + peak / 2 - 0.10 * Math.cos(slope) + 0.02, side * (D / 4 + 0.10)], rot = [side * slope, 0, 0];
    put(block(W + 0.7, 0.07, long, { round: 0.02 }), 'plank', { at, rot, tint: s.snowy ? '#8a7a68' : '#7a6554' });
    if (s.snowy) put(block(W + 0.78, 0.24, long + 0.10, { round: 0.11, rough: 0.05, freq: 1.4, step: 0.12, seed: side }), 'snow', { at: [at[0], at[1] + 0.13, at[2] + side * 0.02], rot });
    else for (let i = 0; i < 9; i++) put(block(W + 0.72, 0.026, long / 8.4, { round: 0.008 }), 'plank', { at: [0, H + peak + 0.02 - Math.sin(slope) * (i + 0.45) * long / 9, side * (Math.cos(slope) * (i + 0.45) * long / 9)], rot: [side * (slope - 0.05), 0, 0], tint: ['#6d5647', '#7b6351', '#64503f'][i % 3] });
  }
  if (s.snowy) for (let x = -W / 2 - 0.25; x < W / 2 + 0.3; x += s.r.range(0.05, 0.16)) put(lathe([[0, -s.r.range(0.05, 0.22)], [0.012, -0.02], [0.016, 0.02], [0, 0.02]], 7), 'glaze', { at: [x, H - 0.17, D / 2 + 0.47], tint: '#cfe0f5' });
  put(block(0.46, 1.25, 0.46, { round: 0.02, rough: 0.02, freq: 5, step: 0.1 }), 'fieldstone', { at: [-1.05, H + peak + 0.05, -0.25] });
  if (s.snowy) put(lump(0.32, [1, 0.45, 1], 3, 0.1, 3), 'snow', { at: [-1.05, H + peak + 0.70, -0.25] });
  // the windows glow by themselves, muntins and a frame on top
  const pane = (x, y, z, w, h, turn = 0) => {
    const place = (dx, dy, dz) => turn ? [x + dz, y + dy, z - dx] : [x + dx, y + dy, z + dz], rot = [0, turn, 0];
    put(new THREE.PlaneGeometry(w, h), 'light', { at: place(0, 0, 0.115), rot, tint: '#ffa64d', glow: 2.6 });
    put(new THREE.PlaneGeometry(w * 0.24, h), 'light', { at: place(-w * 0.36, 0, 0.118), rot, tint: '#e8863a', glow: 1.5 });
    put(new THREE.PlaneGeometry(w * 0.24, h), 'light', { at: place(w * 0.36, 0, 0.118), rot, tint: '#e8863a', glow: 1.5 });
    for (const [bw, bh, dx, dy] of [[w + 0.14, 0.07, 0, h / 2 + 0.02], [w + 0.18, 0.08, 0, -h / 2 - 0.03], [0.07, h, -w / 2 - 0.02, 0], [0.07, h, w / 2 + 0.02, 0], [0.035, h, 0, 0], [w, 0.035, 0, 0.02]])
      put(block(bw, bh, 0.05, { round: 0.01 }), 'paintWood', { at: place(dx, dy, 0.13), rot });
    if (s.snowy) put(blob(1, { detail: 3, rough: 0.08, squash: [w * 0.55, 0.055, 0.07] }), 'snow', { at: place(0, -h / 2 + 0.03, 0.17), rot });
  };
  pane(-1.12, 1.18, D / 2, 0.78, 0.74); pane(1.16, 1.18, D / 2, 0.70, 0.74); pane(-W / 2 - 0.0, 1.18, 0.1, 0.70, 0.70, -Math.PI / 2);
  put(block(0.80, 1.62, 0.06, { round: 0.02 }), 'oak', { at: [0.06, 0.86, D / 2 + 0.10], tint: '#b06a45' });
  put(new THREE.PlaneGeometry(0.30, 0.30), 'light', { at: [0.06, 1.32, D / 2 + 0.14], tint: '#ffa64d', glow: 1.8 });
  put(block(1.1, 0.10, 0.6, { round: 0.03 }), 'greyWood', { at: [0.06, 0.05, D / 2 + 0.40] });
}

/** A picket fence across the yard, with a gap for the path in the middle. */
function fence(kit, s) {
  const r = makeRandom(77), z = -8.7, gate = lane(z), caps = [];
  const board = new THREE.Shape([[-0.036, 0], [0.036, 0], [0.036, 0.80], [0, 0.87], [-0.036, 0.80]].map((p) => new THREE.Vector2(...p)));
  const slat = new THREE.ExtrudeGeometry(board, { depth: 0.018, bevelEnabled: false });
  for (let x = -5.2; x < 5.2; x += 0.135) {
    if (Math.abs(x - gate) < 0.52) continue;
    const zz = z + 0.12 * Math.sin(x * 0.7), y = ground(x, zz) - 0.03 + r.range(-0.015, 0.015);
    kit.add(slat, 'greyWood', { at: [x, y, zz], rot: [0, 0, r.range(-0.035, 0.035)], tint: r.pick(['#ffffff', '#f1ebe2', '#dcd5ca']) });
    if (s.snowy) caps.push(blob(0.046, { detail: 2, rough: 0.12, squash: [1.0, 0.75, 0.8], seed: x }).translate(x, y + 0.875, zz + 0.01));
  }
  for (const [a, b] of [[-5.3, gate - 0.55], [gate + 0.55, 5.3]]) for (const h of [0.24, 0.62]) {
    const path = Array.from({ length: 9 }, (_, i) => { const x = a + (b - a) * i / 8, zz = z + 0.12 * Math.sin(x * 0.7) - 0.02; return [x, ground(x, zz) + h - 0.03, zz]; });
    kit.add(loft(path, 0.022, { around: 8, step: 0.2 }), 'greyWood', { tint: '#d5cdc0' });
    if (s.snowy) caps.push(loft(path.map(([x, y, zz]) => [x, y + 0.026, zz]), 0.020, { around: 7, step: 0.12, flat: 0.8, rough: 0.012 }));
  }
  for (const x of [gate - 0.56, gate + 0.56]) {
    const y = ground(x, z);
    kit.add(block(0.10, 1.12, 0.10, { round: 0.012 }), 'greyWood', { at: [x, y + 0.52, z + 0.03] });
    kit.add(blob(0.075, { detail: 3 }), 'greyWood', { at: [x, y + 1.12, z + 0.03] });
    if (s.snowy) caps.push(blob(0.085, { detail: 3, rough: 0.1, squash: [1, 0.62, 1], seed: x }).translate(x, y + 1.185, z + 0.03));
  }
  if (caps.length) kit.add(join(caps), 'snow');
}

// ---------------------------------------------------------------- the foreground

/** The big tree on the right: bare and snowy in winter, blooming in spring, green in summer, orange in autumn. */
function bigTree(kit, s) {
  const r = makeRandom(9), [tx, tz] = TREE, wood = [], snow = [], tips = [], up = new THREE.Vector3(0, 1, 0);
  const grow = (from, dir, long, rad, level) => {
    const d = dir.clone(), p = from.clone(), path = [p.clone()];
    for (let i = 0; i < 4; i++) {
      d.x += r.range(-0.20, 0.20); d.z += r.range(-0.20, 0.20); d.y += level > 2 ? r.range(-0.10, 0.16) : 0.05; d.normalize();
      p.addScaledVector(d, long / 4); path.push(p.clone());
    }
    if (level === 0) s.trunk = path;
    wood.push(loft(path.map((v) => v.toArray()), (t) => rad * (1 - 0.36 * t), { around: level < 2 ? 18 : level < 4 ? 8 : 5, step: long / (level < 2 ? 14 : 6), bark: level < 2 ? rad * 0.10 : 0, caps: false, seed: level * 3.1 + rad }));
    if (s.snowy && level > 0 && Math.abs(d.y) < 0.86) snow.push(loft(path.map((v) => [v.x, v.y + rad * 0.80 + 0.004, v.z]), (t) => (rad * 0.66 + 0.011) * (1 - 0.35 * t), { around: 6, step: long / 7, flat: 0.8, rough: 0.008, seed: rad * 90 }));
    if (level >= 6) { tips.push(path); return; }
    const n = level === 0 ? 5 : r.next() < 0.55 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const axis = new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).cross(d).normalize(), lean = level === 0 ? r.range(0.55, 1.05) : r.range(0.30, 0.85);
      const c = d.clone().applyAxisAngle(axis, lean);
      if (level === 0) { c.set(Math.cos(i / n * 6.28 + 0.5) * Math.sin(lean), Math.cos(lean), Math.sin(i / n * 6.28 + 0.5) * Math.sin(lean) * 0.8); if (i === 0) c.set(-0.80, 0.70, 0.05); }
      c.addScaledVector(up, 0.12).normalize();
      grow(i === 0 || level === 0 ? path[4] : path[3].clone().lerp(path[4], r.next()), c, long * (level === 0 ? 0.50 : r.range(0.60, 0.80)), rad * (level === 0 ? 0.54 : 0.60), level + 1);
    }
  };
  const y0 = ground(tx, tz);
  grow(new THREE.Vector3(tx, y0 - 0.1, tz), new THREE.Vector3(-0.10, 1, 0), 2.05, 0.150, 0);
  kit.add(join(wood), 'bark', { tint: '#e8dccf', sway: 0.12 });
  if (snow.length) kit.add(join(snow), 'snow', { sway: 0.12 });
  // the roots
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; kit.add(loft([[tx, y0 + 0.16, tz], [tx + Math.cos(a) * 0.17, y0 + 0.06, tz + Math.sin(a) * 0.17], [tx + Math.cos(a) * 0.36, y0 - 0.05, tz + Math.sin(a) * 0.36]], (t) => 0.085 * (1 - 0.7 * t), { around: 12, step: 0.03, bark: 0.012, seed: i }), 'bark', { tint: '#e8dccf' }); }

  const crown = { spring: { size: 0.040, slim: 0.95, each: 150, colors: ['#ffe3ea', '#ffd0dc', '#fff4f6', '#f6b8ca', '#b9d487'] }, summer: { size: 0.085, slim: 0.6, each: 70, colors: ['#6f9f42', '#5b8a38', '#86b152', '#4c7a34'] }, autumn: { size: 0.080, slim: 0.7, each: 48, colors: ['#e08a2c', '#c9541f', '#ecb03f', '#b23c1d', '#d86f22'] } }[s.season];
  if (!crown) return;
  crown.colors.forEach((tint, k) => {
    const list = [];
    for (const path of tips) for (let i = k; i < crown.each; i += crown.colors.length) {
      const j = Math.min(3, Math.floor(r.next() * 4)), p = path[j].clone().lerp(path[j + 1], r.next()), out = r.range(0.01, 0.13);
      list.push([p.x + r.range(-1, 1) * out, p.y + r.range(-1, 1) * out, p.z + r.range(-1, 1) * out]);
    }
    kit.add(leaves(r, list, crown.size, { slim: crown.slim }), 'leaf', { tint, sway: 0.7 });
  });
  // what has already fallen under the tree
  fallen(kit, s, crown, s.season === 'autumn' ? 5200 : s.season === 'spring' ? 2600 : 0);
}

/** Fallen leaves or petals: denser under the tree. */
function fallen(kit, s, crown, count) {
  const r = makeRandom(41);
  crown.colors.forEach((tint) => {
    const list = [];
    for (let i = 0; i < count / crown.colors.length; i++) {
      const [x, z] = r.next() < 0.55 ? [TREE[0] - 0.3 + (r.next() + r.next() - 1) * 2.4, TREE[1] + 0.6 + (r.next() + r.next() - 1) * 2.6] : seen(r, [2.7, 14]);
      if (z > -2.4) continue;
      list.push([x, ground(x, z) + r.range(0.02, 0.075), z]);
    }
    if (list.length) kit.add(leaves(r, list, crown.size * 1.05, { flat: 0.78, slim: crown.slim }), 'leaf', { tint });
  });
}

/** An old street lamp. */
function lamp(kit, s) {
  const [x, z] = LAMP, y = ground(x, z), iron = (g, opt) => kit.add(g, 'iron', { tint: '#e9f0f2', ...opt });
  iron(lathe([[0, 0], [0.115, 0], [0.115, 0.05], [0.085, 0.07], [0.075, 0.24], [0.050, 0.30], [0.036, 0.36], [0.030, 0.95], [0.040, 0.98], [0.030, 1.02], [0.024, 1.82], [0.040, 1.86], [0.024, 1.90], [0.030, 1.95], [0.075, 1.98], [0, 1.99]], 28), { at: [x, y, z] });
  iron(loft([[x - 0.17, y + 1.74, z], [x, y + 1.76, z], [x + 0.17, y + 1.74, z]], 0.010, { around: 10 }));
  for (const a of [-1, 1]) iron(blob(0.020, { detail: 3 }), { at: [x + a * 0.18, y + 1.735, z] });
  // the glass part widens towards the top, with a lid and a small ball above it
  const low = y + 1.99, high = y + 2.27, r0 = 0.070, r1 = 0.115;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.283 + 0.3, b = a + 6.283 / 6, p = (t, rad, h) => [x + Math.cos(t) * rad, h, z + Math.sin(t) * rad];
    iron(loft([p(a, r0, low), p(a, r1, high)], 0.0065, { around: 6, step: 0.1 }));
    iron(loft([p(a, r1, high), p(b, r1, high)], 0.0075, { around: 6, step: 0.1 }));
  }
  kit.add(lathe([[0, 0], [0.020, 0.004], [0.034, 0.045], [0.040, 0.095], [0.030, 0.140], [0.012, 0.165], [0, 0.168]], 20), 'light', { at: [x, low + 0.045, z], tint: '#ffbd6e', glow: 9 });
  iron(lathe([[0, 0], [0.060, 0], [0.052, 0.020], [0.020, 0.030], [0.016, 0.048], [0, 0.048]], 20), { at: [x, low, z] });
  iron(lathe([[0.135, 0], [0.130, 0.018], [0.070, 0.085], [0.030, 0.110], [0.018, 0.125], [0, 0.126]], 24), { at: [x, high, z] });
  iron(blob(0.021, { detail: 3 }), { at: [x, high + 0.145, z] });
  if (s.snowy) {
    kit.add(lathe([[0.142, 0.006], [0.146, 0.030], [0.118, 0.085], [0.062, 0.140], [0.020, 0.168], [0, 0.170]], 28), 'snow', { at: [x, high + 0.004, z] });
    kit.add(blob(0.15, { detail: 3, rough: 0.12, squash: [1.2, 0.5, 1.2] }), 'snow', { at: [x, y + 0.12, z] });
  }
}

function bench(kit, s) {
  const x = LAMP[0] + 0.80, z = LAMP[1] - 0.55, y = ground(x, z), turn = 0.20;
  const home = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
  const put = (g, material, at, rot = [0, 0, 0], opt = {}) => kit.add(g, material, { matrix: home.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1))), ...opt });
  for (let i = 0; i < 4; i++) put(block(1.12, 0.026, 0.085, { round: 0.008 }), 'oak', [0, 0.43, 0.19 - i * 0.10], [0, 0, 0], { tint: '#c79a72' });
  for (let i = 0; i < 3; i++) put(block(1.12, 0.090, 0.024, { round: 0.008 }), 'oak', [0, 0.57 + i * 0.115, -0.185 - i * 0.022], [-0.20, 0, 0], { tint: '#c79a72' });
  for (const a of [-0.46, 0.46]) {
    put(loft([[a, 0, 0.21], [a, 0.42, 0.20], [a, 0.64, 0.17], [a, 0.63, -0.10]], 0.014, { around: 10, step: 0.03 }), 'iron', [0, 0, 0]);
    put(loft([[a, 0, -0.20], [a, 0.42, -0.17], [a, 0.88, -0.27]], 0.014, { around: 10, step: 0.03 }), 'iron', [0, 0, 0]);
  }
  if (s.snowy) {
    put(block(1.13, 0.085, 0.37, { round: 0.040, rough: 0.022, freq: 3, step: 0.05 }), 'snow', [0, 0.485, 0.045]);
    put(block(1.13, 0.050, 0.055, { round: 0.022, rough: 0.012, freq: 4, step: 0.05 }), 'snow', [0, 0.875, -0.235]);
  } else if (s.season === 'autumn') {
    const list = []; for (let i = 0; i < 26; i++) list.push([s.r.range(-0.5, 0.5), 0.462, s.r.range(-0.12, 0.2)]);
    put(leaves(s.r, list, 0.075, { flat: 0.9, slim: 0.7 }), 'leaf', [0, 0, 0], [0, 0, 0], { tint: '#d9742a' });
  } else if (s.season === 'spring') {
    const list = []; for (let i = 0; i < 40; i++) list.push([s.r.range(-0.5, 0.5), 0.455, s.r.range(-0.12, 0.2)]);
    put(leaves(s.r, list, 0.032, { flat: 0.9, slim: 0.95 }), 'leaf', [0, 0, 0], [0, 0, 0], { tint: '#ffdbe4' });
  } else {
    put(block(0.34, 0.075, 0.30, { round: 0.034, rough: 0.006, step: 0.04 }), 'cloth', [-0.30, 0.485, 0.03], [0, 0.2, 0], { tint: '#c9583e' });
    put(block(0.24, 0.032, 0.17, { round: 0.006 }), 'matte', [0.28, 0.460, 0.05], [0, -0.3, 0], { tint: '#3f6a7d' });
  }
}

// ---------------------------------------------------------------- signs of the season

function snowman(yard, s) {
  // build it at full size, then scale it down and put it in place
  const px = 0.92, pz = -4.25, k = 0.86, home = new THREE.Matrix4().makeScale(k, k, k).setPosition(px, s.top(px, pz) - 0.03, pz);
  const kit = { add: (g, material, { at = [0, 0, 0], rot = [0, 0, 0], ...rest } = {}) => yard.add(g, material, { matrix: home.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1))), ...rest }) };
  const x = 0, z = 0, y = 0, ball = (r, h, seed) => kit.add(lump(r, [1, 0.95, 1], seed, 0.07, 5), 'snow', { at: [x, y + h, z] });
  ball(0.235, 0.17, 1); ball(0.170, 0.50, 2); ball(0.120, 0.745, 3);
  kit.add(lathe([[0.012, 0], [0.008, 0.05], [0, 0.10]], 14), 'matte', { at: [x - 0.02, y + 0.745, z + 0.115], rot: [Math.PI / 2, 0, 0.1], tint: '#f07a22' });
  for (const [dx, dy, r] of [[-0.045, 0.785, 0.0135], [0.035, 0.787, 0.0135], [-0.005, 0.555, 0.015], [0, 0.49, 0.015], [0.003, 0.425, 0.015]])
    kit.add(blob(r, { detail: 2 }), 'iron', { at: [x + dx, y + dy, z + (dy > 0.7 ? 0.108 : 0.166)] });
  kit.add(new THREE.TorusGeometry(0.105, 0.030, 12, 36).rotateX(Math.PI / 2), 'cloth', { at: [x, y + 0.635, z], tint: '#c4202a' });
  kit.add(block(0.062, 0.21, 0.026, { round: 0.010 }), 'cloth', { at: [x + 0.075, y + 0.535, z + 0.150], rot: [-0.12, 0.2, -0.16], tint: '#c4202a' });
  kit.add(lathe([[0, 0], [0.150, 0], [0.150, 0.014], [0.098, 0.016], [0.092, 0.135], [0, 0.138]], 32), 'matte', { at: [x, y + 0.845, z], rot: [0.05, 0, -0.10], tint: '#23262c' });
  kit.add(lathe([[0.100, 0.016], [0.100, 0.044]], 32), 'matte', { at: [x, y + 0.845, z], rot: [0.05, 0, -0.10], tint: '#b3202a' });
  kit.add(blob(1, { detail: 3, rough: 0.1, squash: [0.085, 0.022, 0.085] }), 'snow', { at: [x + 0.012, y + 0.985, z] });
  for (const a of [-1, 1]) {
    const hand = [x + a * 0.40, y + 0.70, z + 0.05];
    kit.add(loft([[x + a * 0.14, y + 0.54, z + 0.02], [x + a * 0.28, y + 0.60, z + 0.05], hand], 0.0085, { around: 7, step: 0.03 }), 'bark');
    for (const t of [-0.5, 0.1, 0.7]) kit.add(loft([hand, [hand[0] + a * 0.055 * Math.cos(t), hand[1] + 0.055 * Math.sin(t) + 0.02, hand[2]]], 0.0050, { around: 5 }), 'bark');
  }
}

function flower(kit, r, x, z, tall, head, tint, stem = '#8dbb58') {
  const y = ground(x, z), lean = r.range(-0.03, 0.03);
  kit.add(loft([[x, y, z], [x + lean * 0.4, y + tall * 0.6, z], [x + lean, y + tall, z]], 0.0042, { around: 5, step: 0.06 }), 'leaf', { tint: stem, sway: 0.4 });
  kit.add(head, 'leaf', { at: [x + lean, y + tall, z], rot: [r.range(-0.2, 0.3), r.next() * 6, r.range(-0.15, 0.15)], tint, sway: 0.4 });
}

function springThings(kit, s) {
  const r = makeRandom(4), tulip = lathe([[0, -0.010], [0.022, 0.002], [0.032, 0.026], [0.027, 0.052], [0.019, 0.068], [0.012, 0.050], [0, 0.030]], 12);
  const colors = ['#e8323c', '#ffd23f', '#f48fb1', '#ff7f3f', '#fff2f5', '#b3479c'];
  for (const [cx, cz, n, wide] of [[0.62, -5.2, 46, 0.62], [-1.25, -5.0, 30, 0.45], [1.05, -7.6, 26, 0.6], [-0.35, -3.9, 14, 0.30]]) for (let i = 0; i < n; i++) {
    const x = cx + (r.next() + r.next() - 1) * wide, z = cz + (r.next() + r.next() - 1) * wide * 0.7;
    if (onLane(x, z, 0.26) > 0.4) continue;
    flower(kit, r, x, z, r.range(0.20, 0.31), tulip, r.pick(colors));
    for (const a of [-1, 1]) kit.add(leaves(r, [[0, 0, 0]], 0.17, { slim: 0.22 }), 'leaf', { at: [x + a * 0.02, ground(x, z) + 0.08, z], rot: [0, 0, 0], scale: [0.8, 1, 0.8], tint: '#7fb04e', sway: 0.3 });
  }
  // a birdhouse on the trunk
  const spot = s.trunk[2].clone().lerp(s.trunk[3], 0.45), tx = spot.x + 0.05, y = spot.y, front = spot.z + 0.185, home = '#e9d2ad';
  kit.add(block(0.17, 0.22, 0.13, { round: 0.006 }), 'cutWood', { at: [tx - 0.05, y, front], tint: home });
  kit.add(block(0.22, 0.020, 0.21, { round: 0.004 }), 'plank', { at: [tx - 0.05, y + 0.122, front + 0.02], rot: [0.18, 0, 0], tint: '#c75b3d' });
  kit.add(new THREE.CircleGeometry(0.030, 24), 'iron', { at: [tx - 0.05, y + 0.030, front + 0.067] });
  kit.add(loft([[tx - 0.05, y - 0.032, front + 0.06], [tx - 0.05, y - 0.032, front + 0.115]], 0.006, { around: 7 }), 'cutWood');
}

function summerThings(kit, s) {
  const r = makeRandom(6), daisy = join([0, 1, 2, 3, 4, 5, 6].map((i) => new THREE.CircleGeometry(0.011, 6).scale(0.75, 1.6, 1).translate(0, 0.021, 0).rotateZ(i / 7 * 6.283).rotateX(-0.9))), poppy = lathe([[0, 0], [0.020, 0.004], [0.033, 0.022], [0.030, 0.026], [0.012, 0.010], [0, 0.009]], 12);
  for (const [cx, cz, n, wide] of [[0.66, -5.1, 60, 0.70], [-1.35, -5.0, 44, 0.5], [0.95, -7.7, 40, 0.8], [-0.40, -3.8, 24, 0.34], [0.55, -3.6, 18, 0.24]]) for (let i = 0; i < n; i++) {
    const x = cx + (r.next() + r.next() - 1) * wide, z = cz + (r.next() + r.next() - 1) * wide * 0.7;
    if (onLane(x, z, 0.26) > 0.4) continue;
    const kind = r.next();
    if (kind < 0.5) { const t = r.range(0.17, 0.27); flower(kit, r, x, z, t, daisy, '#ffffff'); kit.add(blob(0.0085, { detail: 1 }), 'leaf', { at: [x, ground(x, z) + t + 0.004, z], tint: '#ffc93c', sway: 0.4 }); }
    else if (kind < 0.8) flower(kit, r, x, z, r.range(0.22, 0.34), poppy, '#ef3a2d');
    else flower(kit, r, x, z, r.range(0.20, 0.30), join([0, 1, 2, 3, 4, 5].map((k) => blob(0.0085, { detail: 1, squash: [1, 1.2, 1] }).translate(0.004 * Math.sin(k * 2.4), k * 0.014 - 0.04, 0.004 * Math.cos(k * 2.4)))), '#9b83e0');
  }
  // a string of light bulbs from the lamp to the tree and beyond
  const [lx, lz] = LAMP, a = [lx, ground(lx, lz) + 1.92, lz], b = [TREE[0] - 0.12, ground(...TREE) + 2.35, TREE[1] + 0.12], pts = [];
  for (let i = 0; i <= 22; i++) { const t = i / 22; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.42 * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
  kit.add(loft(pts, 0.0055, { around: 5, step: 0.05 }), 'iron');
  for (let i = 2; i < 21; i += 2) {
    kit.add(lathe([[0.012, 0], [0.012, -0.022], [0, -0.022]], 10), 'iron', { at: pts[i] });
    kit.add(blob(0.034, { detail: 2, squash: [1, 1.2, 1] }), 'light', { at: [pts[i][0], pts[i][1] - 0.055, pts[i][2]], tint: '#ffb65c', glow: 4.5 });
    if (i % 4 === 2) kit.light([pts[i][0], pts[i][1] - 0.05, pts[i][2]], 0.03, '#ffae55', 0.40);
  }
  kit.lights.forEach((l) => { l.layer = 0; });
}

function autumnThings(kit, s) {
  const r = makeRandom(8);
  const pumpkin = (x, z, size, tint, face = false) => {
    const g = new THREE.SphereGeometry(1, 72, 36), p = g.attributes.position, y = ground(x, z);
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i), a = Math.atan2(v.z, v.x), rib = 1 - 0.10 * Math.pow(Math.abs(Math.cos(a * 5)), 6) * Math.sqrt(Math.max(0, 1 - v.y * v.y));
      const dip = 1 - 0.30 * Math.exp(-((1 - Math.abs(v.y)) / 0.10));
      p.setXYZ(i, v.x * rib * size, v.y * 0.76 * dip * size, v.z * rib * size);
    }
    g.computeVertexNormals();
    kit.add(g, 'glaze', { at: [x, y + size * 0.62, z], rot: [r.range(-0.1, 0.1), r.next() * 6, r.range(-0.12, 0.12)], tint });
    kit.add(loft([[x, y + size * 1.10, z], [x + size * 0.08, y + size * 1.34, z], [x + size * 0.26, y + size * 1.48, z]], (t) => size * (0.13 - 0.05 * t), { around: 8, step: 0.01 }), 'greyWood', { tint: '#a7a45e' });
    if (!face) return;
    // the eyes, the nose and the smile glow from the inside
    const cut = (list) => kit.add(new THREE.ShapeGeometry(new THREE.Shape(list.map((q) => new THREE.Vector2(q[0] * size, q[1] * size)))), 'light', { at: [x, y + size * 0.62, z + size * 1.012], tint: '#ffb03a', glow: 3.0 });
    cut([[-0.46, 0.14], [-0.16, 0.14], [-0.31, 0.40]]); cut([[0.16, 0.14], [0.46, 0.14], [0.31, 0.40]]); cut([[-0.07, 0.00], [0.07, 0.00], [0, 0.12]]);
    cut([[-0.52, -0.10], [-0.36, -0.16], [-0.26, -0.10], [-0.12, -0.20], [0.0, -0.13], [0.12, -0.20], [0.26, -0.10], [0.36, -0.16], [0.52, -0.10], [0.30, -0.34], [0, -0.40], [-0.30, -0.34]]);
    kit.lights.push({ at: [x, y + size * 0.5, z + size * 1.6], r: size * 0.3, color: '#ff9a35', power: 0.10, layer: 0 });
  };
  pumpkin(0.66, -4.9, 0.200, '#e8761f', true); pumpkin(0.98, -5.15, 0.145, '#f0953a'); pumpkin(0.42, -5.15, 0.115, '#d9641c'); pumpkin(0.86, -4.72, 0.080, '#f2b04a');
  pumpkin(-1.10, -5.5, 0.125, '#e07a26');
  // a pile of leaves and a rake
  const heap = [];
  for (let i = 0; i < 1500; i++) { const a = r.next() * 6.28, d = Math.sqrt(r.next()) * 0.50, x = 1.35 + Math.cos(a) * d, z = -5.75 + Math.sin(a) * d * 0.8; heap.push([x, ground(x, z) + 0.30 * (1 - (d / 0.52) ** 2) * r.range(0.75, 1.08), z]); }
  ['#d9742a', '#c04c1d', '#e8a93c'].forEach((tint, k) => kit.add(leaves(r, heap.filter((_, i) => i % 3 === k), 0.085, { flat: 0.5, slim: 0.7 }), 'leaf', { tint }));
  const x = TREE[0] - 0.24, z = TREE[1] + 0.34, y = ground(x, z);
  kit.add(loft([[x - 0.14, y + 0.02, z + 0.18], [x + 0.08, y + 1.45, z - 0.08]], 0.013, { around: 8, step: 0.1 }), 'cutWood');
  for (let i = 0; i < 9; i++) kit.add(loft([[x - 0.14, y + 0.09, z + 0.17], [x - 0.14 + (i - 4) * 0.032, y + 0.005, z + 0.24], [x - 0.14 + (i - 4) * 0.036, y - 0.005, z + 0.30]], 0.0032, { around: 5, step: 0.03 }), 'iron');
}

// ---------------------------------------------------------------- right behind the glass

/** The outer sill: snow lies on it in winter, a box of flowers stands on it the rest of the time. */
function sill(kit, s) {
  const r = makeRandom(15), low = VIEW.center[1] - GLASS.height / 2;
  if (s.snowy) {
    kit.add(block(1.0, 0.14, 0.17, { round: 0.045, rough: 0.026, freq: 4.2, step: 0.012, seed: 2 }), 'snow', { at: [0, low - 0.042, -0.105] });
    // little rolls of snow on the bars of the muntins
    for (let k = 1; k < GLASS.rows; k++) for (let c = 0; c < GLASS.columns; c++) {
      const y = low + GLASS.height * k / GLASS.rows + 0.010, x = -GLASS.width / 2 + GLASS.width * (c + 0.5) / GLASS.columns, w = GLASS.width / GLASS.columns / 2;
      kit.add(loft([[x - w, y - 0.004, -0.016], [x - w * 0.4, y + 0.004, -0.016], [x + w * 0.3, y + 0.001, -0.016], [x + w, y + 0.005, -0.016]], 0.0105, { around: 16, step: 0.006, flat: 1.0, rough: 0.004, seed: k * 3 + c }), 'snow');
    }
    return;
  }
  kit.add(block(0.80, 0.075, 0.13, { round: 0.006 }), 'plank', { at: [0, low - 0.050, -0.115], tint: '#a9764c' });
  const plants = { spring: { green: '#8fc05a', heads: ['#ffe14d', '#fff3b0', '#ffffff', '#c79be8'], tall: [0.05, 0.12] }, summer: { green: '#5f9440', heads: ['#ff4d5a', '#ff7a8a', '#e8283a', '#ffffff'], tall: [0.05, 0.13] }, autumn: { green: '#8a8f45', heads: ['#b25ac0', '#d98a2b', '#c04c2a', '#e6c04a'], tall: [0.04, 0.09] } }[s.season];
  const green = [];
  for (let i = 0; i < 900; i++) { const x = r.range(-0.36, 0.36); green.push([x, low - 0.012 + r.next() ** 1.5 * (0.050 + 0.030 * noise(x * 9, 1, 2)), -0.115 + r.range(-0.055, 0.055)]); }
  kit.add(leaves(r, green, 0.021, { round: true }), 'leaf', { tint: plants.green, sway: 0.1 });
  for (let i = 0; i < 26; i++) {
    const x = r.range(-0.34, 0.34), z = -0.115 + r.range(-0.05, 0.05), h = r.range(...plants.tall), tint = r.pick(plants.heads), lean = r.range(-0.012, 0.012);
    kit.add(loft([[x, low, z], [x + lean * 0.4, low + h * 0.6, z], [x + lean, low + h, z]], 0.0011, { around: 5, step: 0.02 }), 'leaf', { tint: plants.green, sway: 0.1 });
    // a flower head: a cap of petals
    const list = []; for (let k = 0; k < 16; k++) { const a = r.next() * 6.28, d = Math.sqrt(r.next()) * 0.013; list.push([x + lean + Math.cos(a) * d, low + 0.004 + h + r.range(-0.004, 0.007), z + Math.sin(a) * d]); }
    kit.add(leaves(r, list, 0.0125, { slim: 0.95 }), 'leaf', { tint, sway: 0.1 });
  }
}
