// Christmas: a white surround with brick, a pine garland, stockings, a wreath, a tree and presents.

import * as THREE from 'three';
import { opening, outset, hole, brickRows, stone, block, loft, lathe, blob, needles } from '../scene/kit.js';
import { firebox, logs } from './hearth.js';
import { arch, mortarWall, candle, floorBoards, yardWindow, twigsAlong, bow, bauble } from './props.js';

const DOOR = { width: 1.10, height: 0.80, rise: 0.10, top: 'arch' };
const FLOOR = -0.075;
const SHELF = 1.235;      // top of the mantel
const WARM = '#ffc67e';   // colors of the bulbs
const TOYS = ['#b3101c', '#d8a02f', '#b3101c', '#1f6b3a', '#d8a02f', '#c9ccd4'];

const WINDOW = [-1.49, 1.12, -0.10];   // center of the glass

export default {
  label: 'Christmas',
  seed: 24,
  window: true,
  view: { eye: [0, 0.95, 3.6], center: [0, 0.66], half: 1.08, minWidth: 1.25 },
  light: { sky: [0.110, 0.105, 0.110], bounce: [0.095, 0.090, 0.085], window: [0.35, 0.55, 0.95], still: 1, exposure: 1.2 },

  build(kit) {
    const line = opening(DOOR);
    firebox(kit, DOOR);
    logs(kit);
    bricks(kit, line);
    portal(kit);
    walls(kit);
    windowCorner(kit, WINDOW);

    // a polished hearth slab, parquet and a rug
    kit.add(block(2.30, 0.07, 0.46, { round: 0.008 }), 'slab', { at: [0, -0.035, 0.19], tint: '#8c8f8b' });
    floorBoards(kit, FLOOR);
    rug(kit, FLOOR);

    garland(kit);
    stockings(kit);
    wreath(kit, [0, 1.480, 0.0], 0.125);
    onShelf(kit);
    tree(kit, [1.25, FLOOR, 0.38], 1.53, 0.43);
    presents(kit);
    nutcracker(kit, [-1.02, 0, 0.24]);
    sled(kit, [-1.58, FLOOR, 0.02]);
    treat(kit, [0.66, 0, 0.285]);
  },
};

/** The window: a pine garland with little lights on top, a paper star in the glass, small trees on the sill. */
function windowCorner(kit, [x, y, z]) {
  const r = kit.random, top = y + 0.49 + 0.115, low = y - 0.49 + 0.006;
  yardWindow(kit, WINDOW, { frame: 'paintWood', tint: '#ffffff', deep: 0.16 });
  const { list, curve, total } = twigsAlong(r, [[x - 0.41, y + 0.16, z + 0.075], [x - 0.405, y + 0.40, z + 0.085], [x - 0.36, top - 0.01, z + 0.09], [x - 0.16, top - 0.030, z + 0.10], [x, top + 0.010, z + 0.10], [x + 0.16, top - 0.030, z + 0.10], [x + 0.36, top - 0.01, z + 0.09], [x + 0.405, y + 0.40, z + 0.085], [x + 0.41, y + 0.26, z + 0.075]], { perMeter: 230, length: 0.062 });
  kit.add(needles(list, { perMeter: 430, length: 0.024, width: 0.0021, random: r }), 'needle');
  const count = Math.round(total / 0.07);
  for (let i = 0; i < count; i++) {
    const p = curve.getPointAt((i + 0.5) / count), a = i * 2.1, at = [p.x + Math.cos(a) * 0.016, p.y + Math.sin(a) * 0.022, p.z + 0.036];
    kit.sprite('bulb', at, 0.014, WARM, 1.0);
    if (i % 6 === 3) kit.light([at[0], at[1], at[2] + 0.03], [0.10, 0.03, 0.02], WARM, 0.016);
  }
  for (let i = 0; i < 12; i++) { const p = curve.getPointAt(0.04 + 0.92 * (i + 0.5) / 12); bauble(kit, [p.x, p.y - 0.022, p.z + 0.046], r.range(0.014, 0.022), TOYS[i % TOYS.length], i % 4 ? 'gloss' : 'glaze'); }
  bow(kit, [x, top + 0.005, z + 0.155], 0.075, '#a50f19');

  // a star of paper rays, lit from the inside
  const star = [x, y + 0.300, z + 0.030], ball = new THREE.IcosahedronGeometry(1, 1).attributes.position, seen = new Set(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < ball.count; i++) {
    const d = new THREE.Vector3().fromBufferAttribute(ball, i), key = d.toArray().map((v) => v.toFixed(2)).join();
    if (seen.has(key)) continue;
    seen.add(key);
    const long = 0.062, ray = new THREE.ConeGeometry(0.0165, long, 4, 1).toNonIndexed(); ray.computeVertexNormals();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...star).addScaledVector(d, 0.018 + long / 2), new THREE.Quaternion().setFromUnitVectors(up, d), new THREE.Vector3(1, 1, 1));
    kit.add(ray, 'light', { matrix: m, tint: ['#ffb950', '#ff9a38', '#ffc970'][seen.size % 3], glow: 0.62 + 0.55 * Math.max(0, d.z) });
  }
  kit.add(loft([[star[0], star[1] + 0.07, star[2]], [star[0], y + 0.485, star[2]]], 0.0012, { around: 5 }), 'matte', { tint: '#e8dcc0' });
  kit.light([star[0], star[1], star[2] + 0.03], 0.05, '#ffae4e', 0.030);

  // small wooden trees and a candle
  for (const [dx, h, tint] of [[-0.20, 0.150, '#4f7d56'], [-0.105, 0.105, '#e9e1d2'], [0.21, 0.125, '#b3222a']]) {
    const profile = [[0, 0], [0.020, 0], [0.020, 0.006], [0.005, 0.008], [0.005, 0.020]];
    for (let k = 0; k < 4; k++) { const b = 0.020 + (h - 0.020) * k / 4, w = 0.034 * (1 - k * 0.22) * h / 0.13; profile.push([w, b], [w * 0.42, b + (h - 0.020) / 4 * 0.98]); }
    profile.push([0, h]);
    kit.add(lathe(profile, 40), 'matte', { at: [x + dx, low, z + 0.075], tint });
  }
  candle(kit, [x + 0.095, low, z + 0.080], 0.021, 0.060);
}

/** Brick around the opening: a lock of wedges and rows with staggered joints. */
function bricks(kit, line) {
  const r = kit.random, edge = hole(outset(line, 0.105));
  for (const row of brickRows({ x0: -0.90, x1: 0.90, y0: 0, y1: 1.06, length: 0.205, height: 0.062, gap: 0.010, random: r })) {
    const cell = row.map(([x, y]) => [Math.min(0.90, Math.max(-0.90, x)), y]);   // the excess hides under the pilasters
    if (cell[1][0] - cell[0][0] < 0.02) continue;
    // next to the opening the brick is halved, so that it is trimmed exactly along the arch
    const near = cell.some(([x, y]) => edge.inside(x, y)), mid = (cell[0][0] + cell[1][0]) / 2;
    const parts = near ? [[cell[0], [mid, cell[0][1]], [mid, cell[2][1]], cell[3]], [[mid, cell[1][1]], cell[1], cell[2], [mid, cell[2][1]]]] : [cell];
    for (const part of parts) {
      const poly = near ? edge.trim(part, 0.006) : part;
      if (!poly) continue;
      kit.add(stone(poly, { depth: 0.05, round: 0.004, corner: 0.005, bulge: 0.001, rough: 0.0024, freq: 20, step: 0.04, seed: r.next() * 60 }), 'brick',
        { at: [0, 0, r.range(-0.002, 0.003)], tint: r.pick(['#ffffff', '#f4d9cc', '#ffe3d2', '#d9b8ab', '#e8c4b4']) });
    }
  }
  arch(kit, line, { thickness: 0.105, piece: 0.072, depth: 0.15, material: 'brick', tints: ['#ffffff', '#f1d3c5', '#e6c0b0'], out: 0.012, round: 0.004, rough: 0.0022 });
  mortarWall(kit, { x0: -0.95, x1: 0.95, y0: 0, y1: 1.06, z: -0.008, line: outset(line, 0.05) });
}

/** The white wooden surround: pilasters, a frieze with dentils, a mantel with a cornice. */
function portal(kit) {
  const wood = (w, h, d, x, y, z, round = 0.004) => kit.add(block(w, h, d, { round }), 'paintWood', { at: [x, y, z] });
  for (const s of [-1, 1]) {
    const x = s * 0.885;
    wood(0.175, 1.02, 0.075, x, 0.51, 0.030);
    for (const k of [-1, 0, 1]) kit.add(loft([[x + k * 0.042, 0.20, 0.069], [x + k * 0.042, 0.92, 0.069]], 0.0135, { around: 18, step: 0.2 }), 'paintWood');
    wood(0.200, 0.150, 0.105, x, 0.075, 0.036); wood(0.215, 0.022, 0.118, x, 0.158, 0.036, 0.008);
    wood(0.195, 0.030, 0.100, x, 0.965, 0.036, 0.010); wood(0.210, 0.020, 0.112, x, 0.990, 0.036, 0.006);
  }
  wood(1.95, 0.155, 0.070, 0, 1.075, 0.028);
  wood(0.62, 0.090, 0.018, 0, 1.070, 0.070, 0.008);
  for (const s of [-1, 1]) wood(0.40, 0.090, 0.012, s * 0.575, 1.070, 0.068, 0.006);
  for (let x = -0.955; x < 0.96; x += 0.0382) wood(0.022, 0.024, 0.024, x + 0.0095, 1.139, 0.076, 0.002);
  wood(2.02, 0.022, 0.125, 0, 1.163, 0.055, 0.008); wood(2.10, 0.022, 0.170, 0, 1.184, 0.072, 0.010);
  wood(2.22, 0.040, 0.235, 0, SHELF - 0.020, 0.095, 0.010);
}

/** Walls: dark green panels with frames, a smooth wall above the mantel. */
function walls(kit) {
  const paint = '#7fa991', z = -0.10, [x0, x1, y0, y1] = [WINDOW[0] - 0.30, WINDOW[0] + 0.30, WINDOW[1] - 0.49, WINDOW[1] + 0.49]; // a cutout for the window
  const slab = (a, b, c, d) => kit.add(new THREE.PlaneGeometry(b - a, d - c), 'plaster', { at: [(a + b) / 2, (c + d) / 2, z], tint: paint });
  slab(-3.4, x0, FLOOR, 2.1); slab(x1, -0.94, FLOOR, 2.1); slab(x0, x1, FLOOR, y0); slab(x0, x1, y1, 2.1); slab(0.94, 3.4, FLOOR, 2.1);
  kit.add(new THREE.PlaneGeometry(1.94, 1.0), 'plaster', { at: [0, 1.60, -0.02], tint: paint });
  kit.add(block(0.10, 2.3, 0.10, { round: 0.004 }), 'plaster', { at: [-0.95, 1.05, -0.07], tint: paint });
  kit.add(block(0.10, 2.3, 0.10, { round: 0.004 }), 'plaster', { at: [0.95, 1.05, -0.07], tint: paint });
  const frame = (cx, cy, w, h, zz = z) => {
    for (const [bw, bh, dx, dy] of [[w, 0.022, 0, h / 2], [w, 0.022, 0, -h / 2], [0.022, h, w / 2, 0], [0.022, h, -w / 2, 0]])
      kit.add(block(bw, bh, 0.018, { round: 0.006 }), 'plaster', { at: [cx + dx, cy + dy, zz + 0.006], tint: '#8fb9a1' });
  };
  frame(-1.46, 0.32, 0.50, 0.46); frame(-2.16, 0.32, 0.62, 0.46); frame(-2.16, 1.25, 0.62, 1.10);
  frame(1.46, 0.32, 0.62, 0.46); frame(1.46, 1.30, 0.62, 1.05); frame(2.26, 0.32, 0.62, 0.46); frame(2.26, 1.30, 0.62, 1.05);
  frame(0, 1.56, 1.50, 0.44, -0.02);
  for (const s of [-1, 1]) {
    kit.add(block(2.4, 0.10, 0.026, { round: 0.006 }), 'paintWood', { at: [s * 2.20, FLOOR + 0.05, z + 0.010] });
    kit.add(block(2.4, 0.036, 0.034, { round: 0.010 }), 'paintWood', { at: [s * 2.20, 0.635, z + 0.014] });
  }
}

function rug(kit, y) {
  kit.add(block(1.75, 0.014, 1.3, { round: 0.006 }), 'cloth', { at: [0, y + 0.007, 1.16], tint: '#6d1319' });
  for (const [w, dz, tint] of [[1.62, 0.055, '#b08a4a'], [1.55, 0.080, '#6d1319'], [1.55, 0.125, '#23402f'], [1.55, 0.170, '#b08a4a']])
    kit.add(block(w, 0.002, 0.018, { round: 0.0008 }), 'cloth', { at: [0, y + 0.0145, 0.51 + dz], tint });
}

/** A pine garland along the edge of the mantel, its ends hang on the sides. Bulbs, balls, cones, bows. */
function garland(kit) {
  const r = kit.random, y = SHELF + 0.022, z = 0.180;
  const path = [[-1.140, 0.90, 0.140], [-1.140, 1.03, 0.158], [-1.130, 1.17, 0.185], [-1.05, y, z], [-0.7, y + 0.010, z], [-0.35, y - 0.004, z + 0.01], [0, y + 0.008, z], [0.35, y - 0.004, z + 0.01], [0.7, y + 0.010, z], [1.05, y, z], [1.130, 1.17, 0.185], [1.140, 1.03, 0.158], [1.140, 0.90, 0.140]];
  const { list, curve, total } = twigsAlong(r, path, { perMeter: 250, length: 0.088 });
  kit.add(needles(list, { perMeter: 430, length: 0.028, width: 0.0023, random: r }), 'needle');

  // the bulbs go in a spiral around the branch
  const count = Math.round(total / 0.062), cluster = 6;
  let sum = null;
  for (let i = 0; i < count; i++) {
    const p = curve.getPointAt((i + 0.5) / count), a = i * 2.1;
    const at = [p.x + Math.sin(i * 7.3) * 0.012, p.y + Math.sin(a) * 0.030 + 0.012, p.z + 0.030 + Math.cos(a) * 0.022];
    kit.sprite('bulb', at, 0.016, WARM, 1.1);
    sum = sum || [0, 0, 0]; at.forEach((v, k) => { sum[k] += v / cluster; });
    // the light comes not from every single bulb but from one shared spot per six of them: this is faster to compute
    if (i % cluster === cluster - 1) { kit.light([sum[0], sum[1], sum[2] + 0.03], [0.14, 0.02, 0.02], WARM, 0.024); sum = null; }
  }
  for (let i = 0; i < 26; i++) {
    const t = 0.03 + 0.94 * (i + r.range(0.2, 0.8)) / 26, p = curve.getPointAt(t);
    bauble(kit, [p.x, p.y + r.range(-0.030, 0.012), p.z + r.range(0.035, 0.060)], r.range(0.017, 0.029), r.pick(TOYS), r.next() < 0.75 ? 'gloss' : 'glaze');
  }
  for (let i = 0; i < 9; i++) { const p = curve.getPointAt(0.12 + 0.76 * (i + 0.5) / 9); cone(kit, [p.x + 0.03, p.y - 0.006, p.z + 0.052], 0.030); }
  for (let i = 0; i < 60; i++) { const p = curve.getPointAt(r.next()); kit.add(blob(0.0062, { detail: 2 }), 'glaze', { at: [p.x + r.range(-0.03, 0.03), p.y + r.range(-0.03, 0.03), p.z + r.range(0.03, 0.055)], tint: '#b0121c' }); }
  for (const s of [-1, 1]) bow(kit, [s * 1.120, SHELF + 0.010, 0.245], 0.085, '#a50f19');
}

/** A pine cone: scales in a spiral. */
function cone(kit, [x, y, z], size) {
  const r = kit.random, turn = [r.range(0.9, 2.2), r.range(-0.6, 0.6), r.range(-0.8, 0.8)];
  const base = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x, y, z);
  for (let i = 0; i < 46; i++) {
    const t = i / 46, a = i * 2.39996, rad = size * 0.52 * Math.sin(Math.PI * (0.16 + 0.80 * t)) + 0.001;
    const m = base.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * rad, (t - 0.5) * size * 1.9, Math.sin(a) * rad), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0.55)), new THREE.Vector3(1, 1, 1)));
    kit.add(blob(size * 0.20, { detail: 1, squash: [1.0, 0.34, 0.85] }), 'bark', { matrix: m, tint: '#d9a679' });
  }
}

/** Knitted stockings on brass hooks. */
function stockings(kit) {
  const r = kit.random, y = SHELF - 0.050, z = 0.150;
  const set = [[-0.70, '#a31621', '#f3ece0', 1], [-0.435, '#2c5a3f', '#f3ece0', 1], [0.435, '#efe5d2', '#a31621', -1], [0.70, '#a31621', '#f3ece0', -1]];
  for (const [x, body, cuff, s] of set) {
    const leg = [[0, -0.020, 0], [0, -0.085, 0], [0.001 * s, -0.150, 0.002], [0.004 * s, -0.200, 0.004], [0.026 * s, -0.245, 0.006], [0.066 * s, -0.266, 0.008], [0.104 * s, -0.268, 0.008], [0.122 * s, -0.262, 0.008]];
    const rad = [0.047, 0.046, 0.044, 0.049, 0.052, 0.043, 0.036, 0.012], tilt = [0, 0, r.range(-0.05, 0.05)];
    const put = (g, material, tint) => kit.add(g, material, { at: [x, y, z], rot: tilt, tint });
    put(loft(leg, rad, { around: 36, step: 0.007, flat: 0.44, up: [0, 0, 1], rough: 0.002, seed: x * 9 }), 'cloth', body);
    // the toe and the heel are of another color
    put(loft(leg.slice(5), [0.0445, 0.0375, 0.013], { around: 30, step: 0.006, flat: 0.46, up: [0, 0, 1] }), 'cloth', cuff);
    put(loft([[0, 0.012, 0], [0, -0.018, 0], [0, -0.048, 0]], [0.052, 0.056, 0.053], { around: 36, step: 0.006, flat: 0.52, up: [0, 0, 1], rough: 0.003 }), 'cloth', cuff);
    // a fluffy trim
    const fur = [];
    for (let k = 0; k < 7; k++) for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, b = (i + 1) / 22 * Math.PI * 2, h = 0.010 - k * 0.0095; fur.push({ from: [Math.cos(a) * 0.053, h, Math.sin(a) * 0.028], to: [Math.cos(b) * 0.053, h, Math.sin(b) * 0.028] }); }
    put(needles(fur, { perMeter: 1500, length: 0.011, width: 0.0011, lean: 0.15, random: r }), 'matte', cuff === '#f3ece0' ? '#fbf6ee' : cuff);
    kit.add(loft([[x - 0.030, y + 0.010, z], [x - 0.012, y + 0.044, z], [x + 0.010, y + 0.040, z], [x + 0.022, y + 0.008, z]], 0.0035, { around: 8, step: 0.006 }), 'cloth', { tint: body });
    kit.add(loft([[x, y + 0.050, z - 0.02], [x, y + 0.036, z + 0.004], [x, y + 0.026, z + 0.012], [x, y + 0.036, z + 0.020]], 0.0032, { around: 10, step: 0.004 }), 'brass');
  }
}

/** The wreath above the mantel. */
function wreath(kit, [x, y, z], radius) {
  const r = kit.random, ring = [];
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; ring.push([x + Math.cos(a) * radius, y + Math.sin(a) * radius, z + 0.035]); }
  const { list } = twigsAlong(r, ring, { perMeter: 360, length: 0.062, closed: true });
  kit.add(needles(list, { perMeter: 470, length: 0.022, width: 0.0021, random: r }), 'needle');
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + 0.1, p = [x + Math.cos(a) * radius * r.range(0.86, 1.16), y + Math.sin(a) * radius * r.range(0.86, 1.16), z + r.range(0.060, 0.078)];
    if (i % 3 === 0) bauble(kit, p, r.range(0.012, 0.018), r.pick(TOYS)); else kit.sprite('bulb', p, 0.012, WARM, 1.0);
  }
  for (let i = 0; i < 40; i++) { const a = r.next() * 6.28, q = radius * r.range(0.8, 1.2); kit.add(blob(0.0055, { detail: 2 }), 'glaze', { at: [x + Math.cos(a) * q, y + Math.sin(a) * q, z + r.range(0.05, 0.075)], tint: '#b0121c' }); }
  bow(kit, [x, y - radius + 0.004, z + 0.082], 0.070, '#a50f19');
  kit.light([x, y, z + 0.12], [0.10, 0.10, 0.02], WARM, 0.030);
}

/** On the mantel: candles in candlesticks, little houses with lit windows, a snowman. */
function onShelf(kit) {
  const stick = (x, z, h, c) => {
    kit.add(lathe([[0, 0], [0.034, 0], [0.036, 0.006], [0.014, 0.016], [0.009, 0.030], [0.013, 0.036 + h * 0.3], [0.008, 0.045 + h * 0.5], [0.010, h - 0.018], [0.022, h - 0.008], [0.022, h], [0, h]], 40), 'brass', { at: [x, SHELF, z] });
    candle(kit, [x, SHELF + h, z], 0.0105, c, { tint: '#fff4e2' });
  };
  stick(-0.92, 0.060, 0.115, 0.150); stick(-0.82, 0.085, 0.080, 0.130); stick(-0.73, 0.050, 0.055, 0.110);
  stick(0.60, 0.050, 0.055, 0.110); stick(0.69, 0.085, 0.085, 0.130); stick(0.79, 0.060, 0.120, 0.150);

  const house = (x, z, w, h, wall, roof) => {
    kit.add(block(w, h, 0.075, { round: 0.002 }), 'glaze', { at: [x, SHELF + h / 2, z], tint: wall });
    const top = new THREE.Shape([[-w / 2 - 0.008, 0], [w / 2 + 0.008, 0], [0, w * 0.62]].map((p) => new THREE.Vector2(...p)));
    kit.add(new THREE.ExtrudeGeometry(top, { depth: 0.074, bevelEnabled: false }), 'glaze', { at: [x, SHELF + h, z - 0.037], tint: wall });
    for (const s of [-1, 1]) kit.add(block(w * 0.80, 0.012, 0.094, { round: 0.005 }), 'matte', { at: [x + s * (w * 0.27), SHELF + h + w * 0.315, z], rot: [0, 0, -s * 0.892], tint: roof });
    kit.add(block(0.013, 0.036, 0.013, { round: 0.002 }), 'brick', { at: [x + w * 0.28, SHELF + h + w * 0.52, z] });
    for (const [dx, dy, ww, hh] of [[-w * 0.24, h * 0.62, 0.014, 0.018], [w * 0.24, h * 0.62, 0.014, 0.018], [0, h + w * 0.20, 0.011, 0.014], [w * 0.24, h * 0.24, 0.014, 0.018]]) {
      kit.add(new THREE.PlaneGeometry(ww, hh), 'light', { at: [x + dx, SHELF + dy, z + 0.0385], tint: '#ffb45a', glow: 2.6 });
      kit.add(block(ww + 0.004, 0.002, 0.003, { round: 0.0008 }), 'paintWood', { at: [x + dx, SHELF + dy, z + 0.039] });
    }
    kit.add(block(0.018, 0.034, 0.004, { round: 0.001 }), 'matte', { at: [x - w * 0.18, SHELF + 0.040, z + 0.038], tint: '#7a1f1c' });
    kit.light([x, SHELF + h * 0.6, z + 0.065], 0.012, '#ffb45a', 0.0022);
  };
  house(-0.50, 0.050, 0.088, 0.120, '#e9dcc4', '#f4f4f6'); house(-0.385, 0.030, 0.076, 0.094, '#b9585a', '#f4f4f6'); house(-0.285, 0.055, 0.070, 0.075, '#8aa7a0', '#f4f4f6');
  snowman(kit, [0.335, SHELF, 0.060]);
  house(0.455, 0.040, 0.080, 0.100, '#d9b98a', '#f4f4f6');
}

function snowman(kit, [x, y, z]) {
  const snow = (r, h) => kit.add(blob(r, { detail: 4, rough: 0.03, freq: 4 }), 'matte', { at: [x, y + h, z], tint: '#f6f7fb' });
  snow(0.040, 0.050); snow(0.030, 0.108); snow(0.022, 0.150);
  const dot = (dx, dy, dz, r = 0.0032, tint = '#15120f') => kit.add(blob(r, { detail: 2 }), 'glaze', { at: [x + dx, y + dy, z + dz], tint });
  dot(-0.0075, 0.156, 0.0205); dot(0.0075, 0.156, 0.0205); dot(0, 0.118, 0.0290); dot(0, 0.104, 0.0298); dot(0, 0.068, 0.0365);
  const nose = new THREE.ConeGeometry(0.0042, 0.024, 10); nose.rotateX(Math.PI / 2);
  kit.add(nose, 'matte', { at: [x, y + 0.149, z + 0.032], tint: '#d9691e' });
  kit.add(new THREE.TorusGeometry(0.0215, 0.0062, 12, 40).rotateX(Math.PI / 2), 'cloth', { at: [x, y + 0.131, z], tint: '#a31621' });
  kit.add(loft([[x + 0.014, y + 0.130, z + 0.018], [x + 0.018, y + 0.108, z + 0.030], [x + 0.017, y + 0.090, z + 0.034]], 0.0062, { around: 10, step: 0.005, flat: 0.4 }), 'cloth', { tint: '#a31621' });
  kit.add(lathe([[0, 0], [0.027, 0], [0.027, 0.004], [0.0175, 0.005], [0.0175, 0.030], [0, 0.031]], 30), 'matte', { at: [x, y + 0.166, z], rot: [0, 0, -0.10], tint: '#1d1a1c' });
  for (const s of [-1, 1]) kit.add(loft([[x + s * 0.026, y + 0.112, z + 0.006], [x + s * 0.052, y + 0.128, z + 0.014], [x + s * 0.066, y + 0.146, z + 0.014]], 0.0018, { around: 6, step: 0.008 }), 'bark');
}

/** The Christmas tree: a trunk, boughs in a spiral from bottom to top, on each bough a fan of twigs with needles. */
function tree(kit, [x, y, z], height, radius) {
  const r = kit.random, foot = y + 0.12, span = height - 0.12, twigs = [], tips = [];
  kit.add(loft([[x, y + 0.02, z], [x, y + height * 0.95, z]], (t) => 0.024 - 0.018 * t, { around: 14, step: 0.05, bark: 0.003 }), 'bark');
  kit.add(lathe([[0, 0], [0.13, 0], [0.145, 0.06], [0.135, 0.10], [0.12, 0.10], [0, 0.09]], 44), 'brass', { at: [x, y, z] });
  // a dark core, so that the wall does not show through between the boughs
  kit.add(new THREE.ConeGeometry(radius * 0.58, span * 0.90, 28, 1, true), 'matte', { at: [x, foot + span * 0.47, z], tint: '#1c3a22' });
  const reach = (t) => radius * Math.pow(1 - t, 0.90) * (0.90 + 0.10 * Math.sin(t * 58)) + 0.030;   // the sine makes the tiers
  const branches = 300;
  for (let i = 0; i < branches; i++) {
    // the boughs are longer at the bottom, so they also stand closer together there
    const t = 1 - Math.pow(1 - (i + 0.5) / branches * 0.995, 0.64), a = i * 2.39996 + r.range(-0.2, 0.2), dir = [Math.cos(a), Math.sin(a)];
    if (dir[1] < -0.45) continue;                                       // the viewer does not see the far side
    const h = foot + 0.04 + t * (span - 0.08), len = reach(t) * r.range(0.86, 1.08), sag = 0.30 - 0.62 * t;
    const at = (k) => [x + dir[0] * len * k, h - sag * len * k * (1.3 - 0.6 * k), z + dir[1] * len * k];
    for (let k = 0.35; k < 0.93; k += 0.22) twigs.push({ from: at(k), to: at(Math.min(1.03, k + 0.24)) });
    const fan = Math.max(3, Math.round(len / 0.042));
    for (let j = 0; j < fan; j++) for (const side of [-1, 1]) {
      const k = 0.36 + 0.58 * (j + r.range(0.1, 0.9)) / fan, o = at(k), w = (0.040 + 0.085 * (1 - k)) * r.range(0.8, 1.2), lift = r.range(-0.30, 0.30);
      twigs.push({ from: o, to: [o[0] + (dir[0] * 0.8 - dir[1] * side * 0.75) * w, o[1] + lift * w, o[2] + (dir[1] * 0.8 + dir[0] * side * 0.75) * w] });
    }
    tips.push({ p: at(0.97), a, t });
  }
  twigs.push({ from: [x, foot + span - 0.14, z], to: [x, foot + span - 0.01, z] });
  kit.add(needles(twigs, { perMeter: 380, length: 0.027, width: 0.0025, random: r }), 'needle');

  // the balls hang at the tips of the boughs
  const front = tips.filter((q) => Math.sin(q.a) > -0.25);
  for (let i = 0; i < 64; i++) {
    const q = front[Math.floor((i + r.next()) / 64 * front.length)], rad = r.range(0.017, 0.031) * (1 - q.t * 0.3);
    bauble(kit, [q.p[0], q.p[1] - rad * 1.5, q.p[2] + 0.012], rad, r.pick(TOYS), r.next() < 0.8 ? 'gloss' : 'glaze');
  }
  // beads and lights wind around the tree in a spiral
  const spiral = (t, turns, shift, out) => {
    const a = t * turns * Math.PI * 2 + shift, h = foot + 0.03 + t * (span - 0.13), rad = reach(t) * out;
    return [x + Math.cos(a) * rad, h - (0.30 - 0.62 * t) * rad * 0.7 - 0.015 * Math.cos(a * 6), z + Math.sin(a) * rad, Math.sin(a)];
  };
  for (let i = 0; i < 520; i++) { const p = spiral(0.05 + 0.93 * i / 520, 6.5, 0.6, 1.02); if (p[3] > -0.4) kit.add(blob(0.0056, { detail: 2 }), 'brass', { at: p.slice(0, 3) }); }
  let sum = [0, 0, 0], n = 0;
  for (let i = 0; i < 230; i++) {
    const p = spiral(0.05 + 0.93 * (1 - Math.pow(1 - i / 231, 0.6)), 10.5, 2.2, 1.02);
    if (p[3] < -0.3) continue;
    const at = [p[0], p[1] + r.range(-0.02, 0.02), p[2] + 0.012];
    kit.sprite('bulb', at, 0.0165, i % 9 === 4 ? '#ff4a30' : i % 9 === 8 ? '#6fb0ff' : WARM, 1.15);
    at.forEach((v, k) => { sum[k] += v; });
    if (++n === 9) { kit.light([sum[0] / n, sum[1] / n, sum[2] / n + 0.06], [0.10, 0.04, 0.06], WARM, 0.034); sum = [0, 0, 0]; n = 0; }
  }
  // candy canes
  for (let i = 0; i < 9; i++) {
    const q = front[Math.floor((i + 0.4) / 9 * front.length)], [cx, cy, cz] = q.p, s = i % 2 ? 1 : -1;
    kit.add(loft([[0, -0.085, 0], [0, -0.030, 0], [0, 0.004, 0], [s * 0.010, 0.021, 0], [s * 0.026, 0.021, 0], [s * 0.034, 0.004, 0]], 0.0046, { around: 14, step: 0.0035 }), 'stripe', { at: [cx, cy + 0.004, cz + 0.030], rot: [0, 0, s * 0.10] });
  }
  star(kit, [x, foot + span + 0.040, z], 0.062);
}

function star(kit, [x, y, z], size) {
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? size * 0.44 : size; pts.push([Math.cos(a) * k, Math.sin(a) * k]); }
  // the star is faceted: an edge runs from every tip to the raised middle
  const pos = [], idx = [];
  for (const s of [1, -1]) { const base = pos.length / 3; pts.forEach((p) => pos.push(p[0], p[1], 0)); pos.push(0, 0, s * size * 0.30); for (let i = 0; i < 10; i++) idx.push(...(s > 0 ? [base + i, base + (i + 1) % 10, base + 10] : [base + (i + 1) % 10, base + i, base + 10])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  kit.add(flat, 'brass', { at: [x, y, z] });
  kit.light([x, y, z + 0.09], 0.02, WARM, 0.006);
  kit.sprite('bulb', [x, y, z + 0.03], 0.030, WARM, 0.55);
}

/** A box with a ribbon tied crosswise and a bow. */
function present(kit, [x, y, z], [w, h, d], turn, paper, ribbon, material = 'matte') {
  const base = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z), put = (g, m, tint, dx = 0, dy = 0, dz = 0) => kit.add(g, m, { matrix: base.clone().multiply(new THREE.Matrix4().makeTranslation(dx, dy, dz)), tint });
  put(block(w, h, d, { round: 0.004 }), material, paper, 0, h / 2);
  const rb = Math.min(0.030, w * 0.16);
  put(block(rb, h + 0.003, d + 0.003, { round: 0.002 }), 'glaze', ribbon, 0, h / 2 + 0.0005);
  put(block(w + 0.003, h + 0.003, rb, { round: 0.002 }), 'glaze', ribbon, 0, h / 2 + 0.0005);
  const top = new THREE.Vector3(0, h + 0.012, 0.004).applyMatrix4(base);
  bow(kit, top.toArray(), Math.min(0.075, w * 0.34), ribbon, { rot: [-0.75, turn, 0] });
}

function presents(kit) {
  // under the tree
  present(kit, [0.98, FLOOR, 0.50], [0.20, 0.13, 0.16], 0.25, '#e9dfcb', '#a50f19');
  present(kit, [1.20, FLOOR, 0.62], [0.17, 0.17, 0.15], -0.30, '#234a37', '#d8a02f');
  present(kit, [1.44, FLOOR, 0.60], [0.22, 0.11, 0.15], 0.12, '#ffffff', '#1f6b3a', 'stripe');
  present(kit, [1.02, FLOOR + 0.13, 0.50], [0.12, 0.08, 0.11], -0.2, '#7a1520', '#e3c078');
  // to the left of the hearth
  present(kit, [-1.36, FLOOR, 0.36], [0.27, 0.19, 0.20], 0.18, '#7a1520', '#e3c078');
  present(kit, [-1.38, FLOOR + 0.19, 0.35], [0.19, 0.11, 0.15], -0.22, '#e9dfcb', '#1f6b3a');
  present(kit, [-1.17, FLOOR, 0.55], [0.15, 0.10, 0.13], -0.35, '#294d6b', '#e6e6ea');
  present(kit, [-1.58, FLOOR, 0.52], [0.16, 0.24, 0.14], 0.30, '#ffffff', '#b3101c', 'stripe');
}

/** A nutcracker by the hearth. */
function nutcracker(kit, [x, y, z]) {
  const tube = (r0, r1, h, dx, dy, material, tint, dz = 0) => kit.add(lathe([[0, 0], [r0, 0], [r1, h], [0, h]], 32), material, { at: [x + dx, y + dy, z + dz], tint });
  kit.add(block(0.125, 0.022, 0.095, { round: 0.004 }), 'glaze', { at: [x, y + 0.011, z], tint: '#1d4a33' });
  for (const s of [-1, 1]) {
    tube(0.0185, 0.0170, 0.062, s * 0.024, 0.022, 'glaze', '#15120f'); kit.add(blob(0.017, { detail: 3, squash: [1, 0.62, 1.5] }), 'glaze', { at: [x + s * 0.024, y + 0.032, z + 0.013], tint: '#15120f' });
    tube(0.0165, 0.0185, 0.075, s * 0.022, 0.084, 'glaze', '#e9e2d2');
    kit.add(loft([[x + s * 0.054, y + 0.268, z], [x + s * 0.066, y + 0.220, z + 0.004], [x + s * 0.062, y + 0.172, z + 0.010]], [0.0155, 0.0140, 0.0125], { around: 18, step: 0.01 }), 'glaze', { tint: '#a31621' });
    kit.add(blob(0.0125, { detail: 3 }), 'glaze', { at: [x + s * 0.062, y + 0.160, z + 0.012], tint: '#e2b48f' });
    kit.add(lathe([[0, 0], [0.024, 0], [0.020, 0.010], [0, 0.013]], 24), 'brass', { at: [x + s * 0.050, y + 0.271, z] });
  }
  tube(0.041, 0.047, 0.115, 0, 0.158, 'glaze', '#a31621'); tube(0.0428, 0.0428, 0.014, 0, 0.158, 'glaze', '#15120f');
  kit.add(block(0.018, 0.013, 0.004, { round: 0.001 }), 'brass', { at: [x, y + 0.165, z + 0.0435] });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) kit.add(blob(0.0036, { detail: 2 }), 'brass', { at: [x + s * 0.013, y + 0.196 + i * 0.024, z + 0.0425 + i * 0.0010] });
  tube(0.031, 0.034, 0.062, 0, 0.274, 'glaze', '#e2b48f');
  // the beard and the hair
  const beard = [];
  for (let i = 0; i < 26; i++) { const a = i / 25 * 2.4 - 1.2; beard.push({ from: [x + Math.sin(a) * 0.033, y + 0.297, z + Math.cos(a) * 0.032], to: [x + Math.sin(a) * 0.034, y + 0.277, z + Math.cos(a) * 0.036] }); }
  kit.add(needles(beard, { perMeter: 1900, length: 0.030, width: 0.0013, lean: 3.2, random: kit.random }), 'matte', { tint: '#f4f1ea' });
  kit.add(block(0.030, 0.011, 0.006, { round: 0.002 }), 'glaze', { at: [x, y + 0.300, z + 0.0345], tint: '#f8f4ea' });
  kit.add(blob(0.0065, { detail: 3 }), 'glaze', { at: [x, y + 0.316, z + 0.036], tint: '#d9966f' });
  for (const s of [-1, 1]) { kit.add(blob(0.0052, { detail: 3 }), 'glaze', { at: [x + s * 0.0125, y + 0.323, z + 0.031], tint: '#f8f4ea' }); kit.add(blob(0.0028, { detail: 2 }), 'glaze', { at: [x + s * 0.0125, y + 0.323, z + 0.0355], tint: '#14202c' }); }
  // the shako
  tube(0.037, 0.043, 0.074, 0, 0.334, 'glaze', '#17171b'); tube(0.0385, 0.0385, 0.007, 0, 0.334, 'brass', null); tube(0.0438, 0.0438, 0.006, 0, 0.402, 'brass', null);
  kit.add(blob(0.0105, { detail: 3, squash: [1, 1.2, 0.5] }), 'brass', { at: [x, y + 0.372, z + 0.040] });
  kit.add(blob(0.011, { detail: 3, squash: [1, 1.6, 1] }), 'glaze', { at: [x, y + 0.420, z], tint: '#a31621' });
}

/** A wooden sled leaning against the wall. */
function sled(kit, [x, y, z]) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.16, 0.10, 0.07)).setPosition(x, y + 0.02, z), put = (g, material, tint) => kit.add(g, material, { matrix: m, tint });
  for (const s of [-1, 1]) {
    put(loft([[s * 0.105, 0.0, 0.028], [s * 0.105, 0.40, 0.028], [s * 0.104, 0.52, 0.016], [s * 0.098, 0.585, -0.025], [s * 0.088, 0.590, -0.060]], 0.0085, { around: 12, step: 0.01 }), 'glaze', '#8f1a1c');
    for (const h of [0.10, 0.36]) put(block(0.014, 0.022, 0.050, { round: 0.003 }).translate(s * 0.105, h, 0.002), 'oak');
  }
  for (let i = 0; i < 4; i++) put(block(0.50, 0.050, 0.012, { round: 0.004 }).rotateZ(Math.PI / 2).translate(-0.090 + i * 0.060, 0.265, -0.022), 'oak');
  for (const h of [0.10, 0.36]) put(block(0.25, 0.026, 0.012, { round: 0.003 }).translate(0, h, -0.034), 'oak');
}

/** A treat for Santa: a plate of cookies and a glass of milk. */
function treat(kit, [x, y, z]) {
  const r = kit.random;
  kit.add(lathe([[0, 0], [0.045, 0], [0.048, 0.004], [0.078, 0.012], [0.080, 0.015], [0.076, 0.0155], [0.047, 0.008], [0, 0.007]], 56), 'glaze', { at: [x, y, z], tint: '#f2ede2' });
  kit.add(new THREE.TorusGeometry(0.0785, 0.0018, 8, 64).rotateX(Math.PI / 2), 'glaze', { at: [x, y + 0.0145, z], tint: '#a31621' });
  for (const [dx, dy, dz, tilt] of [[-0.030, 0.014, 0.004, 0.05], [0.030, 0.014, 0.010, -0.06], [0.002, 0.014, -0.032, 0.04], [0.004, 0.027, 0.004, 0.22], [-0.018, 0.038, -0.010, -0.16]]) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, r.next() * 6, tilt * 0.7)).setPosition(x + dx, y + dy, z + dz);
    kit.add(blob(0.031, { detail: 4, rough: 0.07, freq: 5, squash: [1, 0.24, 1], seed: dx * 90 }), 'matte', { matrix: m, tint: '#c98f4e' });
    for (let i = 0; i < 9; i++) { const a = r.next() * 6.28, q = r.range(0.004, 0.024); kit.add(blob(0.0040, { detail: 1, rough: 0.3 }), 'glaze', { matrix: m.clone().multiply(new THREE.Matrix4().makeTranslation(Math.cos(a) * q, 0.0070 - q * 0.06, Math.sin(a) * q)), tint: '#3a1d10' }); }
  }
  // the milk: the glass is barely visible, so we draw the milk itself and the rim of the glass
  const gx = x + 0.125, gz = z - 0.020;
  kit.add(lathe([[0, 0.004], [0.0235, 0.004], [0.0275, 0.072], [0, 0.072]], 44), 'glaze', { at: [gx, y, gz], tint: '#fbf6ec' });
  kit.add(new THREE.TorusGeometry(0.0290, 0.0010, 8, 48).rotateX(Math.PI / 2), 'silver', { at: [gx, y + 0.094, gz] });
  kit.add(loft([[gx + 0.008, y + 0.070, gz], [gx + 0.022, y + 0.135, gz + 0.004]], 0.0028, { around: 12 }), 'stripe');
}
