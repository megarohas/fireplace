// The cottage: the default fireplace.
// Rough stone, an oak beam for a mantel, plank walls, a winter evening outside the window.

import * as THREE from 'three';
import { opening, outset, hole, rubble, stone, block, loft, lathe, blob, needles, fibres, fur, join } from '../scene/kit.js';
import { firebox, logs } from './hearth.js';
import { arch, mortarWall, planks, shelfBooks, candle, picture, floorBoards, yardWindow, curtain, curtainRod, geranium } from './props.js';

const DOOR = { width: 1.12, height: 0.80, rise: 0.13, top: 'arch' };
const FLOOR = -0.09;   // the floor is lower than the floor of the firebox: the hearth stands on a stone slab
const SHELF = 1.27;    // top of the mantel

const WINDOW = [-1.47, 1.12, -0.16];   // center of the glass

export default {
  label: 'Cottage',
  window: true,            // this room has a window: the menu will show the weather and the season
  view: { eye: [0, 0.95, 3.6], center: [0, 0.66], half: 1.08, minWidth: 1.25 },
  light: { sky: [0.050, 0.060, 0.085], bounce: [0.085, 0.080, 0.075], window: [0.35, 0.55, 0.95], still: 1, exposure: 1.2 },

  build(kit) {
    const r = kit.random, line = opening(DOOR);
    firebox(kit, DOOR);
    logs(kit);

    // --- the stone chimney: irregular cells trimmed along the edge of the arch
    const edge = hole(outset(line, 0.165));
    for (const cell of rubble({ x0: -1.05, x1: 1.05, y0: FLOOR, y1: 2.0, count: 232, gap: 0.013, random: r, keepOut: edge })) {
      const poly = edge.trim(cell, 0.006);
      if (!poly) continue;
      const g = stone(poly, { depth: 0.09, round: 0.022, corner: 0.034, bulge: r.range(0.008, 0.022), rough: 0.0045, freq: 9, step: 0.028, seed: r.next() * 60 });
      kit.add(g, 'fieldstone', { at: [0, 0, r.range(-0.006, 0.010)], tint: r.pick(['#ffffff', '#f1e3d0', '#d5dbe4', '#e9cfb2', '#cfc7bd', '#f7efe6', '#c9b8a6']) });
    }
    arch(kit, line, { thickness: 0.17, piece: 0.135, depth: 0.16, material: 'fieldstone', tints: ['#efe0cb', '#e3d3bd', '#dcd6cf', '#ead9c4'], out: 0.035 });
    mortarWall(kit, { x0: -1.045, x1: 1.045, y0: FLOOR, y1: 2.0, z: -0.022, line: outset(line, 0.08) });

    // --- the mantel beam on two brackets
    kit.add(block(2.14, 0.145, 0.27, { round: 0.016, rough: 0.010, freq: 5, step: 0.035, seed: 3 }), 'oak', { at: [0, SHELF - 0.0725, 0.115], seed: 11 });
    for (const x of [-0.93, 0.93]) {
      kit.add(block(0.11, 0.17, 0.15, { round: 0.02, rough: 0.006, step: 0.03, seed: x }), 'oak', { at: [x, SHELF - 0.145 - 0.085, 0.07], tint: '#d8c4ae' });
    }

    // --- a hearth of slabs, the floor, a mat
    let x = -1.30;
    for (const w of [0.46, 0.55, 0.62, 0.52, 0.45]) {
      kit.add(block(w - 0.012, 0.085, 0.47, { round: 0.012, rough: 0.005, freq: 7, step: 0.035, seed: x }), 'slab', { at: [x + w / 2, -0.0425, 0.185], tint: r.pick(['#ffffff', '#eee6dc', '#dfe2e6']) });
      x += w;
    }
    kit.add(block(2.5, 0.075, 0.44, { round: 0.004 }), 'mortarDark', { at: [0, -0.046, 0.185] });   // mortar between the slabs
    floorBoards(kit, FLOOR);
    rug(kit, FLOOR);

    // --- the walls on the sides: horizontal boards
    planks(kit, { x0: -3.2, x1: -1.02, y0: FLOOR, y1: 2.0, z: -0.16, height: 0.165, hole: [WINDOW[0] - 0.30, WINDOW[0] + 0.30, WINDOW[1] - 0.49, WINDOW[1] + 0.49] });
    planks(kit, { x0: 1.02, x1: 3.2, y0: FLOOR, y1: 2.0, z: -0.16, height: 0.165 });
    windowCorner(kit, WINDOW);

    // --- things on the mantel
    shelfBooks(kit, [-1.01, SHELF, 0.08]);
    picture(kit, [-0.02, SHELF, 0.055], 0.52, 0.35);
    lantern(kit, [-0.50, SHELF, 0.12]);
    vase(kit, [0.50, SHELF, 0.10]);
    candle(kit, [0.80, SHELF, 0.13], 0.030, 0.105);
    candle(kit, [0.90, SHELF, 0.10], 0.034, 0.160);
    candle(kit, [0.99, SHELF, 0.15], 0.028, 0.070);

    // --- by the hearth
    firewood(kit, [-1.62, FLOOR, 0.0]);
    tools(kit, [1.36, FLOOR, 0.10]);
    kettle(kit, [0.86, 0, 0.22]);
    basket(kit, [1.66, FLOOR, 0.20]);
    wallShelf(kit, [1.50, 1.02, -0.16]);
    clock(kit, [1.47, 1.46, -0.15]);
    garlic(kit, [-0.745, 1.115, 0.055]);
    herbs(kit, [0.745, 1.105, 0.075]);
    cat(kit, [-0.735, 0, 0.255]);
  },
};

/** The window to the garden: checked curtains; a geranium, apples and a mug on the sill. */
function windowCorner(kit, [x, y, z]) {
  yardWindow(kit, WINDOW, { frame: 'plank', tint: '#e8d2b8', deep: 0.17 });
  const low = y - 0.49 + 0.006, top = y + 0.49 + 0.135;
  curtainRod(kit, [x, top, z + 0.085], 1.00);
  for (const side of [-1, 1]) curtain(kit, [x + side * 0.355, top + 0.012, z + 0.085], top - low - 0.012, { side });
  geranium(kit, [x - 0.105, low, z + 0.070], 0.92);
  for (const [dx, dz, tint] of [[0.075, 0.085, '#b3261e'], [0.128, 0.060, '#c98a2c']]) {
    kit.add(lathe([[0, 0.006], [0.012, 0], [0.024, 0.008], [0.030, 0.026], [0.026, 0.045], [0.014, 0.053], [0, 0.046]], 32), 'glaze', { at: [x + dx, low, z + dz], rot: [0, dx * 30, 0.08], tint });
    kit.add(loft([[x + dx, low + 0.045, z + dz], [x + dx + 0.004, low + 0.064, z + dz]], 0.0016, { around: 6 }), 'bark');
  }
}

/** A striped rug in front of the hearth: we only see its edge. */
function rug(kit, y) {
  const colors = ['#5a1716', '#a8916c', '#5a1716', '#27343c', '#5a1716', '#a8916c', '#5a1716'];
  colors.forEach((tint, i) => kit.add(block(0.254, 0.012, 1.1, { round: 0.004 }), 'cloth', { at: [-0.75 + i * 0.25, y + 0.006, 1.03], rot: [0, 0, 0], tint }));
}

/** The woodpile: ends towards us, some of the logs are split. */
function firewood(kit, [x, y, z]) {
  const r = kit.random, rows = [[0, 0.062, 4], [0.055, 0.170, 3], [0, 0.275, 4], [0.05, 0.38, 3], [0.03, 0.48, 3]];
  for (const [shift, h, n] of rows) {
    for (let i = 0; i < n; i++) {
      const rad = r.range(0.046, 0.058), cx = x + shift + i * 0.112 + r.range(-0.006, 0.006), cy = y + h + r.range(-0.004, 0.004);
      const front = z + 0.30 + r.range(-0.03, 0.03), split = r.next() < 0.5;
      const a0 = r.next() * 6.28, sweep = split ? r.range(2.6, 3.6) : 6.283, poly = [];
      const steps = 16;
      for (let k = 0; k < steps; k++) { const a = a0 + sweep * k / (split ? steps - 1 : steps), q = rad * (1 + 0.06 * Math.sin(a * 3 + i)); poly.push([Math.cos(a) * q, Math.sin(a) * q]); }
      if (split) { const c = [Math.cos(a0 + sweep / 2) * rad * 0.35, Math.sin(a0 + sweep / 2) * rad * 0.35]; poly.forEach((p) => { p[0] -= c[0]; p[1] -= c[1]; }); }
      const g = stone(poly, { depth: 0.012, round: 0.002, corner: 0.004, bulge: 0.002, rough: 0.0015, freq: 40, step: 0.014, seed: r.next() * 50 });
      kit.add(fibres(g, 'z'), 'cutWood', { at: [cx, cy, front], tint: r.pick(['#ffffff', '#f2dfc6', '#e2c7a4', '#d3b38f']) });
      kit.add(loft([[cx, cy, front - 0.3], [cx, cy, front - 0.006]], split ? rad * 0.80 : rad * 1.03, { around: 22, step: 0.02, bark: 0.004, caps: false, seed: r.next() * 50 }), 'bark');
    }
  }
  for (const k of [-0.075, 0.405]) kit.add(loft([[x + k, y, z + 0.27], [x + k, y + 0.60, z + 0.27]], 0.008, { around: 12 }), 'iron');
  kit.add(block(0.50, 0.012, 0.02, { round: 0.004 }), 'iron', { at: [x + 0.165, y + 0.008, z + 0.27] });
}

/** A stand with a poker, a shovel and a brush. */
function tools(kit, [x, y, z]) {
  kit.add(lathe([[0, 0], [0.095, 0], [0.095, 0.010], [0.07, 0.018], [0.012, 0.024], [0, 0.024]]), 'iron', { at: [x, y, z] });
  kit.add(loft([[x, y + 0.02, z], [x, y + 0.66, z]], 0.007, { around: 14 }), 'iron');
  kit.add(blob(0.020, { detail: 4 }), 'brass', { at: [x, y + 0.68, z] });
  kit.add(loft([[x - 0.085, y + 0.585, z], [x, y + 0.60, z], [x + 0.085, y + 0.585, z]], 0.006, { around: 12, step: 0.008 }), 'iron');
  const rod = (dx, low, dz) => {
    kit.add(loft([[x + dx, y + low, z + dz], [x + dx * 0.98, y + 0.60, z + 0.018]], 0.0055, { around: 12 }), 'iron');
    kit.add(loft([[x + dx * 0.98, y + 0.595, z + 0.018], [x + dx * 0.97, y + 0.665, z + 0.018]], (t) => 0.0085 + 0.003 * Math.sin(t * 9), { around: 16, step: 0.005 }), 'brass');
  };
  rod(-0.080, 0.17, 0.035); rod(0.0, 0.08, 0.055); rod(0.080, 0.20, 0.035);
  kit.add(block(0.085, 0.115, 0.010, { round: 0.004 }), 'iron', { at: [x - 0.080, y + 0.125, z + 0.040], rot: [0.12, 0, 0] });
  kit.add(loft([[x, y + 0.09, z + 0.055], [x + 0.012, y + 0.055, z + 0.060], [x + 0.045, y + 0.050, z + 0.062]], 0.006, { around: 12, step: 0.005 }), 'iron');
  kit.add(block(0.030, 0.045, 0.026, { round: 0.006 }), 'darkOak', { at: [x + 0.080, y + 0.195, z + 0.036] });
  const bristles = [];
  for (let i = 0; i < 9; i++) bristles.push({ from: [x + 0.068 + i * 0.003, y + 0.175, z + 0.036], to: [x + 0.066 + i * 0.0035, y + 0.150, z + 0.036] });
  kit.add(needles(bristles, { perMeter: 2600, length: 0.075, width: 0.0014, lean: 3.4, random: kit.random }), 'needle', { tint: '#ffb27a' });
}

/** A copper kettle: it warms by the fire and reflects it well. */
function kettle(kit, [x, y, z]) {
  kit.add(lathe([[0, 0], [0.074, 0], [0.090, 0.012], [0.098, 0.040], [0.094, 0.070], [0.076, 0.098], [0.050, 0.112], [0.046, 0.116], [0.046, 0.121], [0.030, 0.131], [0.008, 0.135], [0, 0.135]], 56), 'copper', { at: [x, y, z] });
  kit.add(blob(0.011, { detail: 3 }), 'brass', { at: [x, y + 0.146, z] });
  kit.add(loft([[x - 0.082, y + 0.045, z], [x - 0.125, y + 0.070, z], [x - 0.142, y + 0.112, z], [x - 0.165, y + 0.124, z]], (t) => 0.019 - 0.011 * t, { around: 18, step: 0.008 }), 'copper');
  kit.add(loft([[x + 0.078, y + 0.085, z], [x + 0.080, y + 0.17, z], [x + 0.035, y + 0.222, z], [x - 0.035, y + 0.222, z], [x - 0.080, y + 0.17, z], [x - 0.068, y + 0.095, z]], 0.006, { around: 14, step: 0.008 }), 'brass');
  kit.add(loft([[x + 0.040, y + 0.221, z], [x, y + 0.229, z], [x - 0.040, y + 0.221, z]], 0.012, { around: 16, step: 0.008 }), 'darkOak');
}

/** A lantern with a candle inside. */
function lantern(kit, [x, y, z]) {
  const w = 0.075, h = 0.185;
  kit.add(block(w * 2 + 0.03, 0.014, w * 2 + 0.03, { round: 0.004 }), 'iron', { at: [x, y + 0.007, z] });
  kit.add(block(w * 2 + 0.02, 0.012, w * 2 + 0.02, { round: 0.004 }), 'iron', { at: [x, y + h, z] });
  for (const a of [-1, 1]) for (const b of [-1, 1]) kit.add(block(0.010, h, 0.010, { round: 0.002 }), 'iron', { at: [x + a * w, y + h / 2, z + b * w] });
  const roof = new THREE.ConeGeometry(0.115, 0.065, 4, 1); roof.rotateY(Math.PI / 4);
  kit.add(roof.toNonIndexed(), 'iron', { at: [x, y + h + 0.038, z] });
  kit.add(new THREE.TorusGeometry(0.026, 0.0035, 10, 30), 'iron', { at: [x, y + h + 0.092, z] });
  candle(kit, [x, y + 0.014, z], 0.030, 0.070);
}

/** A clay vase with dry branches and berries. */
function vase(kit, [x, y, z]) {
  const r = kit.random;
  kit.add(lathe([[0, 0], [0.040, 0], [0.058, 0.030], [0.066, 0.070], [0.056, 0.112], [0.032, 0.142], [0.028, 0.158], [0.036, 0.172], [0.030, 0.172], [0.022, 0.158]], 48), 'glaze', { at: [x, y, z], tint: '#3f5d63' });
  for (let i = 0; i < 9; i++) {
    const a = r.range(-0.95, 0.95), len = r.range(0.14, 0.27), dz = r.range(-0.04, 0.05);
    const tip = [x + Math.sin(a) * len, y + 0.165 + Math.cos(a) * len * 0.95, z + dz], mid = [x + Math.sin(a) * len * 0.40, y + 0.165 + len * 0.55, z + dz * 0.5];
    kit.add(loft([[x, y + 0.12, z], mid, tip], (t) => 0.0026 - 0.0012 * t, { around: 6, step: 0.02 }), 'bark');
    for (let k = 0; k < 7; k++) {
      const t = 0.40 + k * 0.10, p = mid.map((m, j) => m + (tip[j] - m) * Math.min(1, (t - 0.3) / 0.7));
      kit.add(blob(r.range(0.0055, 0.0085), { detail: 2 }), 'glaze', { at: [p[0] + r.range(-0.012, 0.012), p[1] + r.range(-0.008, 0.012), p[2] + r.range(-0.01, 0.01)], tint: r.pick(['#a3201c', '#8c1a17', '#c0392b']) });
    }
  }
}

/** A wicker basket with balls of yarn. */
function basket(kit, [x, y, z]) {
  for (let i = 0; i < 9; i++) {
    const h = 0.018 + i * 0.024, rad = 0.135 + 0.028 * Math.sin(i / 9 * 2.2), pts = [];
    for (let k = 0; k <= 44; k++) { const a = k / 44 * Math.PI * 2; pts.push([x + Math.cos(a) * (rad + 0.005 * Math.sin(k * Math.PI / 2 + i * Math.PI)), y + h, z + Math.sin(a) * (rad + 0.005 * Math.sin(k * Math.PI / 2 + i * Math.PI))]); }
    kit.add(loft(pts, 0.0125, { around: 8, step: 0.012, caps: false }), 'cutWood', { tint: '#b98d5c' });
  }
  for (const [dx, dy, dz, rad, tint] of [[-0.05, 0.22, 0.03, 0.062, '#9c3b2e'], [0.06, 0.225, 0.0, 0.058, '#d9c9a8'], [0.0, 0.25, -0.05, 0.055, '#4b6472']])
    kit.add(blob(rad, { detail: 4 }), 'cloth', { at: [x + dx, y + dy, z + dz], tint, rot: [0.5, 0.4, dx * 9] });
}

/** A small shelf on the right wall: mugs, a pot of ivy, below it hooks with mugs and a potholder. */
function wallShelf(kit, [x, y, z]) {
  const r = kit.random;
  kit.add(block(0.50, 0.024, 0.13, { round: 0.005, rough: 0.002, step: 0.05 }), 'oak', { at: [x, y, z + 0.065] });
  for (const s of [-0.19, 0.19]) kit.add(loft([[x + s, y - 0.012, z + 0.11], [x + s, y - 0.05, z + 0.055], [x + s, y - 0.10, z + 0.008]], 0.007, { around: 12, step: 0.01 }), 'iron');
  const mug = (cx, cy, tint, turn = 0) => {
    kit.add(lathe([[0, 0], [0.032, 0], [0.036, 0.006], [0.036, 0.078], [0.033, 0.080], [0.031, 0.076], [0.031, 0.012], [0, 0.010]], 36), 'glaze', { at: [cx, cy, z + 0.066], tint });
    kit.add(loft([[0.034, 0.064, 0], [0.056, 0.060, 0], [0.060, 0.038, 0], [0.034, 0.018, 0]], 0.0048, { around: 12, step: 0.006 }), 'glaze', { at: [cx, cy, z + 0.066], rot: [0, turn, 0], tint });
  };
  mug(x - 0.18, y + 0.012, '#d9d2c4', 0.4); mug(x - 0.085, y + 0.012, '#8c2f26', -0.5);
  kit.add(lathe([[0, 0], [0.036, 0], [0.047, 0.075], [0.052, 0.076], [0.052, 0.090], [0.044, 0.090], [0.042, 0.078], [0, 0.076]], 36), 'matte', { at: [x + 0.10, y + 0.012, z + 0.066], tint: '#a4623f' });
  // ivy: vines with leaves hang down from the shelf
  for (let i = 0; i < 13; i++) {
    const a = r.range(-1.5, 1.5), out = r.range(0.05, 0.10), drop = r.range(0.02, 0.30), sx = x + 0.10;
    const path = [[sx, y + 0.09, z + 0.066], [sx + Math.sin(a) * out * 0.7, y + 0.135, z + 0.075 + out * 0.2], [sx + Math.sin(a) * out * 1.3, y + 0.10 - drop * 0.4, z + 0.10 + out * 0.4], [sx + Math.sin(a) * out * 1.45 + r.range(-0.02, 0.02), y + 0.08 - drop, z + 0.125]];
    kit.add(loft(path, 0.0014, { around: 5, step: 0.02 }), 'needle');
    const n = 5 + Math.round(drop * 28);
    for (let k = 1; k <= n; k++) {
      const t = k / n * 2.99, j = Math.floor(t), f = t - j, p = path[j].map((v, q) => v + (path[Math.min(3, j + 1)][q] - v) * f);
      const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(0.016, 0.006, 0.013, 0.020); leaf.quadraticCurveTo(0.006, 0.030, 0, 0.036); leaf.quadraticCurveTo(-0.006, 0.030, -0.013, 0.020); leaf.quadraticCurveTo(-0.016, 0.006, 0, 0);
      kit.add(new THREE.ShapeGeometry(leaf, 5), 'matte', { at: [p[0], p[1], p[2] + 0.004], rot: [r.range(-0.9, 0.5), r.range(-0.8, 0.8), r.range(1.6, 4.7)], scale: r.range(0.7, 1.15), tint: r.pick(['#5d7f3e', '#48692f', '#76934f']) });
    }
  }
  // the hooks
  for (let i = 0; i < 4; i++) {
    const hx = x - 0.20 + i * 0.12;
    kit.add(loft([[hx, y - 0.05, z + 0.002], [hx, y - 0.075, z + 0.030], [hx, y - 0.060, z + 0.045]], 0.0035, { around: 8, step: 0.005 }), 'brass');
  }
  kit.add(block(0.52, 0.03, 0.014, { round: 0.004 }), 'oak', { at: [x, y - 0.052, z + 0.004] });
}

/** The wall clock: five minutes to twelve. */
function clock(kit, [x, y, z]) {
  kit.add(new THREE.TorusGeometry(0.118, 0.013, 18, 72), 'brass', { at: [x, y, z + 0.012] });
  kit.add(new THREE.CircleGeometry(0.118, 60), 'matte', { at: [x, y, z + 0.006], tint: '#e9dfc9' });
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, big = i % 3 === 0;
    kit.add(block(big ? 0.007 : 0.0035, big ? 0.020 : 0.013, 0.002, { round: 0.0008 }), 'matte', { at: [x + Math.sin(a) * 0.092, y + Math.cos(a) * 0.092, z + 0.008], rot: [0, 0, -a], tint: '#241b14' });
  }
  for (const [a, len, w] of [[-0.05, 0.050, 0.0065], [-0.52, 0.078, 0.0045]])
    kit.add(block(w, len, 0.002, { round: 0.0008 }), 'matte', { at: [x + Math.sin(a) * len / 2, y + Math.cos(a) * len / 2, z + 0.011], rot: [0, 0, -a], tint: '#15100c' });
  kit.add(blob(0.006, { detail: 2 }), 'brass', { at: [x, y, z + 0.012] });
}

/** A braid of garlic under the beam. */
function garlic(kit, [x, y, z]) {
  const r = kit.random, head = [[0, 0], [0.009, 0.001], [0.020, 0.008], [0.0235, 0.017], [0.020, 0.028], [0.010, 0.037], [0.0045, 0.046], [0.0035, 0.060], [0, 0.061]];
  for (const s of [-1, 0, 1]) kit.add(loft(Array.from({ length: 14 }, (_, i) => [x + Math.sin(i * 1.4 + s * 2.1) * 0.007, y + 0.03 - i * 0.021, z + Math.cos(i * 1.4 + s * 2.1) * 0.006]), 0.0042, { around: 8, step: 0.006 }), 'matte', { tint: '#c9b07c' });
  for (let i = 0; i < 12; i++) {
    const side = i % 3 - 1, h = y - 0.035 - i * 0.0195, k = r.range(0.88, 1.15);
    kit.add(lathe(head, 28), 'glaze', { at: [x + side * 0.027, h, z + 0.012 + (side === 0 ? 0.017 : 0)], rot: [Math.PI - 0.5 + r.range(-0.2, 0.2), 0, side * 0.75 + r.range(-0.2, 0.2)], scale: k, tint: r.pick(['#e6dac6', '#d8c4b8', '#ece3d3']) });
  }
}

/** A bunch of lavender hanging upside down. */
function herbs(kit, [x, y, z]) {
  const r = kit.random, stems = [], buds = [];
  for (let i = 0; i < 46; i++) {
    const a = r.next() * 6.283, out = r.range(0.010, 0.056), len = r.range(0.20, 0.27), dx = Math.cos(a) * out, dz = Math.abs(Math.sin(a)) * out * 0.7;
    const path = [[x + dx * 0.25, y + 0.045, z + dz * 0.25], [x + dx * 0.08, y, z + dz * 0.1], [x + dx * 0.6, y - len * 0.55, z + dz * 0.6], [x + dx, y - len, z + dz]];
    stems.push(loft(path, 0.0010, { around: 5, step: 0.03, caps: false }));
    for (let k = 0; k < 11; k++) { const t = k / 11 * 0.30; buds.push(blob(r.range(0.0030, 0.0044), { detail: 1, squash: [1, 1.4, 1] }).translate(x + dx * (1 - t * 0.7) + r.range(-0.002, 0.002), y - len * (1 - t * 0.8), z + dz * (1 - t * 0.7) + r.range(-0.002, 0.002))); }
  }
  kit.add(join(stems), 'needle', { tint: '#d8d3a8' }).add(join(buds), 'matte', { tint: '#9a86d0' });
  for (let i = 0; i < 4; i++) kit.add(new THREE.TorusGeometry(0.0085, 0.0016, 6, 22).rotateX(Math.PI / 2), 'matte', { at: [x, y - 0.004 + i * 0.0028, z + 0.003], tint: '#c9b48c' });
  kit.add(loft([[x, y, z], [x, y + 0.055, z - 0.02]], 0.0014, { around: 6 }), 'matte', { tint: '#c9b48c' });
}

/** A ginger cat sleeps curled up by the fire, its face to the warmth. */
function cat(kit, [x, y, z]) {
  const r = kit.random, spine = [];
  for (let i = 0; i <= 10; i++) { const a = -0.55 + i / 10 * 4.0; spine.push([-Math.cos(a) * 0.098, 0.064 + 0.010 * Math.sin(a), -Math.sin(a) * 0.060]); }
  spine.push([0.084, 0.056, 0.080]);                                     // the neck runs into the head
  const body = loft(spine, [0.060, 0.074, 0.082, 0.084, 0.080, 0.070, 0.056, 0.040], { around: 40, step: 0.008, flat: 0.92 });
  const thigh = blob(0.066, { detail: 4, squash: [1.15, 0.92, 0.95] }).translate(-0.088, 0.058, 0.042);
  const head = blob(0.047, { detail: 4, squash: [1.08, 0.90, 0.96] }).translate(0.080, 0.056, 0.085);
  const cheeks = join([-1, 1].map((s) => blob(0.0165, { detail: 3, squash: [1.05, 0.82, 0.9] }).translate(0.086 + s * 0.0115, 0.0415, 0.124)));
  const tail = loft([[-0.150, 0.034, 0.030], [-0.132, 0.024, 0.090], [-0.070, 0.022, 0.126], [0.000, 0.022, 0.140], [0.048, 0.021, 0.142]], [0.024, 0.021, 0.019, 0.018, 0.012], { around: 20, step: 0.008 });
  const paw = join([[0.020, 0.020, 0.118], [0.046, 0.017, 0.128]].map((p) => blob(0.0185, { detail: 3, squash: [1.5, 0.80, 1.0] }).translate(...p)));
  const ears = join([[0.049, -0.30], [0.107, 0.32]].map(([ex, turn]) => new THREE.ConeGeometry(0.0195, 0.040, 20).scale(1, 1, 0.42).rotateZ(-turn).rotateX(-0.12).translate(ex, 0.107, 0.078)));

  const at = [x, y, z], under = (g, tint) => kit.add(g, 'matte', { at, tint });
  under(body, '#b9793f'); under(thigh, '#b9793f'); under(head, '#c4884c'); under(tail, '#b9793f'); under(ears, '#c08c62'); under(paw, '#d9c5a8'); under(cheeks, '#e3d3ba');

  // the fur: ginger, dark stripes across the back, the muzzle and the paws are white
  const along = (p) => { const a = Math.atan2(-p.z, -p.x); return [-Math.sin(a) * -1, 0.05, Math.cos(a) * -1].map((v) => -v); };
  const band = (p) => Math.sin(Math.atan2(-p.z, -p.x) * 13 + p.y * 14 + Math.sin(p.y * 60) * 0.5) > 0.35;
  const hair = (shape, count, tint, opt) => kit.add(fur(shape, { count, random: r, flow: along, ...opt }), 'fur', { at, tint });
  const coat = '#ffdcaa', dark = '#d08a4a', white = '#ffffff';
  hair(body, 30000, coat, { only: (p) => !band(p) }); hair(body, 30000, dark, { only: band });
  hair(thigh, 11000, coat, { only: (p) => !band(p) }); hair(thigh, 11000, dark, { only: band });
  const ring = (p) => Math.sin(p.x * 95 + p.z * 40) > 0.3;
  hair(tail, 7000, coat, { flow: () => [1, 0, 0.2], only: (p) => !ring(p) }); hair(tail, 7000, dark, { flow: () => [1, 0, 0.2], only: ring });
  // on the head the fur is smooth, from the nose to the back of the head; on the forehead a letter "M", like all tabbies have
  const back = (p) => [p.x - 0.086, p.y - 0.045, p.z - 0.150], brow = (p) => p.y > 0.066 && Math.sin((p.x - 0.080) * 330) > 0.25;
  hair(head, 9000, coat, { length: 0.009, flow: back, only: (p) => !brow(p) }); hair(head, 9000, dark, { length: 0.009, flow: back, only: brow });
  hair(ears, 3200, coat, { length: 0.007, flow: () => [0, 1, 0], lift: 0.2 });
  hair(cheeks, 2600, white, { length: 0.007, flow: back, lift: 0.25 }); hair(paw, 3600, white, { length: 0.007, flow: () => [1, 0, 0.3], lift: 0.2 });

  const spot = (g, tint, material = 'glaze') => kit.add(g, material, { at, tint });
  spot(blob(0.0052, { detail: 3, squash: [1.25, 0.8, 0.8] }).translate(0.0865, 0.0515, 0.1385), '#d98a80');
  for (const s of [-1, 1]) spot(loft([[0.0865 + s * 0.0125, 0.0640, 0.1320], [0.0865 + s * 0.0200, 0.0605, 0.1315], [0.0865 + s * 0.0290, 0.0650, 0.1260]], 0.0017, { around: 8, step: 0.002 }), '#2a160c', 'matte');
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) spot(loft([[0.0865 + s * 0.017, 0.044 - i * 0.002, 0.131], [0.0865 + s * 0.045, 0.046 - i * 0.005, 0.140], [0.0865 + s * 0.070, 0.042 - i * 0.009, 0.136]], [0.0006, 0.0002], { around: 5, step: 0.008 }), '#f3e8d8', 'matte');
}
