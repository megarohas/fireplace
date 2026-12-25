// Things that appear in more than one theme: candles, books, a picture, an arch, floors and walls.

import * as THREE from 'three';
import { stone, block, loft, lathe, leaves, blob, noise, outset } from '../scene/kit.js';
import { GLASS } from '../yard/scene.js';

/** A stone frame around the opening: wedges along the vault and blocks on the sides. */
export function arch(kit, line, { thickness, piece, depth, material, tints, out = 0.03, round = 0.014, rough = 0.0035, gap = 0.007 }) {
  const r = kit.random, outer = outset(line, thickness), pieces = [];
  let from = 0, run = 0, want = piece;
  for (let i = 1; i < line.length; i++) {
    run += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (run >= want || i === line.length - 1) { pieces.push([from, i]); from = i; run = 0; want = piece * r.range(0.85, 1.2); }
  }
  for (const [a, b] of pieces) {
    const poly = [];
    for (let i = a; i <= b; i++) poly.push(line[i]);
    for (let i = b; i >= a; i--) poly.push(outer[i]);
    kit.add(stone(poly.reverse(), { depth, round, corner: round * 1.7, bulge: 0.004, rough, freq: 9, step: 0.024, seed: r.next() * 60 }), material,
      { at: [0, 0, out + r.range(-0.004, 0.006)], scale: [1 - gap * 0.2, 1, 1], tint: r.pick(tints), heat: (v) => (v.z < -0.02 ? 0.62 : 0.35 * Math.max(0, 1 - Math.abs(v.z - out) * 20) * smoky(v, line)) });
  }
}

/** Masonry joints: an even wall of mortar behind the stones, with a cutout for the firebox. */
export function mortarWall(kit, { x0, x1, y0, y1, z, line, material = 'mortar' }) {
  const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => new THREE.Vector2(...p)));
  if (line) s.holes.push(new THREE.Path([...line, [line.at(-1)[0], y0 + 0.001], [line[0][0], y0 + 0.001]].map((p) => new THREE.Vector2(...p))));
  kit.add(new THREE.ShapeGeometry(s), material, { at: [0, 0, z] });
}

/** Above the opening the stone is darkened by smoke. */
function smoky(v, line) {
  const top = Math.max(...line.map((p) => p[1])), d = v.y - top;
  return d > -0.12 && d < 0.2 ? Math.exp(-(v.x * v.x) / 0.10) * (1 - Math.abs(d - 0.02) / 0.2) : 0;
}

/** A wall of horizontal boards; hole is the cutout for the window [x0, x1, y0, y1]. */
export function planks(kit, { x0, x1, y0, y1, z, height, hole = null, material = 'plank', gap = 0.004 }) {
  const r = kit.random, put = (a, b, y, h) => {
    if (b - a < 0.02 || h < 0.01) return;
    kit.add(block(b - a, h - gap, 0.02, { round: 0.005, rough: 0.0016, freq: 3, step: 0.09, seed: r.next() * 40 }), material,
      { at: [(a + b) / 2, y + h / 2, z - 0.01 + r.range(-0.0015, 0.0015)], tint: r.pick(['#ffffff', '#f3e6d8', '#e6d3bf', '#ddc7b0']) });
  };
  for (let y = y0; y < y1; y += height) {
    if (!hole || y + height <= hole[2] || y >= hole[3]) { put(x0, x1, y, height); continue; }
    // the board runs into the window: keep the pieces to the left and right of it and the strips above and below it
    put(x0, hole[0], y, height); put(hole[1], x1, y, height);
    if (y < hole[2]) put(hole[0], hole[1], y, hole[2] - y);
    if (y + height > hole[3]) put(hole[0], hole[1], hole[3], y + height - hole[3]);
  }
  // a dark backing, so that nothing shows through the gaps between the boards
  const back = (a, b, c, d) => kit.add(new THREE.PlaneGeometry(b - a, d - c), 'mortarDark', { at: [(a + b) / 2, (c + d) / 2, z - 0.022] });
  if (!hole) back(x0, x1, y0, y1);
  else { back(x0, hole[0], y0, y1); back(hole[1], x1, y0, y1); back(hole[0], hole[1], y0, hole[2]); back(hole[0], hole[1], hole[3], y1); }
}

/** A plank floor, the boards run towards the viewer. Varnished: the fire is reflected in it. */
export function floorBoards(kit, y, material = 'floor') {
  const r = kit.random;
  for (let x = -3.3; x < 3.3; x += 0.142) {
    let z = -0.2 - r.next() * 0.5;
    while (z < 3.4) {
      const len = r.range(0.9, 1.7);
      kit.add(block(len, 0.02, 0.138, { round: 0.003 }), material, { at: [x, y - 0.01, z + len / 2], rot: [0, Math.PI / 2, 0], tint: r.pick(['#ffffff', '#ecdcc9', '#d9c2aa']) });
      z += len + 0.002;
    }
  }
}

/** A candle with a living flame: its light is computed together with the room. */
export function candle(kit, [x, y, z], radius, height, { tint = '#ffffff', power = 0.010 } = {}) {
  kit.add(lathe([[0, 0], [radius, 0], [radius, height - 0.006], [radius * 0.93, height], [radius * 0.70, height - 0.003], [radius * 0.4, height - 0.007], [0, height - 0.008]], 36), 'wax', { at: [x, y, z], tint, glow: 0 });
  // wax that has run down
  const r = kit.random;
  for (let i = 0; i < 3; i++) {
    const a = r.range(-2.6, 2.6), len = r.range(0.25, 0.6) * height, sx = x + Math.sin(a) * radius, sz = z + Math.cos(a) * radius;
    kit.add(loft([[sx, y + height - 0.004, sz], [sx, y + height - len * 0.5, sz], [sx, y + height - len, sz]], (t) => 0.0028 + 0.0022 * t, { around: 8, step: 0.008 }), 'wax', { tint });
  }
  kit.add(loft([[x, y + height - 0.008, z], [x + 0.001, y + height + 0.010, z]], 0.0011, { around: 6, step: 0.004 }), 'charred');
  kit.light([x, y + height + 0.030, z], [0.006, 0.014, 0.006], '#ffa552', power);
  kit.sprite('candle', [x, y + height + 0.006, z], 0.040, '#ffb264');
}

/** A row of books: a couple of them lie flat, the rest stand, the last one leans. */
export function shelfBooks(kit, [x, y, z]) {
  const r = kit.random, colors = ['#6b2a22', '#2f4a45', '#8a6a35', '#33405c', '#5a3a28', '#7a4a3a', '#28352c'];
  const book = (cx, cy, thick, tall, deep, tint, rot = [0, 0, 0]) => {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(cx, cy, z);
    kit.add(block(thick, tall, deep, { round: 0.005 }), 'matte', { matrix: m, tint });
    for (const k of [-0.33, 0.30]) kit.add(block(thick + 0.0012, 0.004, deep + 0.0012, { round: 0.001 }), 'brass', { matrix: m.clone().multiply(new THREE.Matrix4().makeTranslation(0, tall * k, 0)) });
  };
  let cx = x;
  for (let i = 0; i < 7; i++) {
    const thick = r.range(0.022, 0.042), tall = r.range(0.165, 0.235);
    book(cx + thick / 2, y + tall / 2, thick, tall, 0.14, colors[i % colors.length]);
    cx += thick + 0.0015;
  }
  book(cx + 0.040, y + 0.100, 0.030, 0.205, 0.14, '#7b2d26', [0, 0, 0.27]);
}

/** A framed picture: mountains, a forest and a lake put together from flat layers, like a paper collage. */
export function picture(kit, [x, y, z], w, h) {
  const tilt = new THREE.Matrix4().makeRotationX(-0.10).setPosition(x, y, z), at = (dx, dy, dz) => tilt.clone().multiply(new THREE.Matrix4().makeTranslation(dx, dy, dz));
  const f = 0.032;
  for (const [bw, bh, bx, by] of [[w, f, 0, f / 2], [w, f, 0, h - f / 2], [f, h - f * 2 + 0.004, -w / 2 + f / 2, h / 2], [f, h - f * 2 + 0.004, w / 2 - f / 2, h / 2]])
    kit.add(block(bw, bh, 0.024, { round: 0.007 }), 'darkOak', { matrix: at(bx, by, 0) });
  const iw = w - f * 2, ih = h - f * 2;
  const flat = (points, tint, d) => {
    const s = new THREE.Shape(points.map((p) => new THREE.Vector2((p[0] - 0.5) * iw, f + p[1] * ih)));
    kit.add(new THREE.ShapeGeometry(s), 'matte', { matrix: at(0, 0, -0.008 + d * 0.0012), tint });
  };
  flat([[0, 0], [1, 0], [1, 1], [0, 1]], '#e2b07a', 0);
  flat([[0, 0.62], [1, 0.62], [1, 1], [0, 1]], '#b98a86', 1);
  flat([[0, 0.80], [1, 0.84], [1, 1], [0, 1]], '#6f7391', 2);
  flat([[0, 0.3], [1, 0.3], [1, 0.60], [0.86, 0.72], [0.74, 0.62], [0.60, 0.86], [0.50, 0.74], [0.42, 0.80], [0.26, 0.60], [0.12, 0.70], [0, 0.56]], '#5e6a86', 3);
  flat([[0.52, 0.76], [0.60, 0.86], [0.66, 0.76], [0.62, 0.79], [0.59, 0.75], [0.56, 0.79]], '#efe6dc', 4);
  flat([[0, 0.2], [1, 0.2], [1, 0.46], [0.8, 0.52], [0.55, 0.40], [0.3, 0.50], [0.12, 0.44], [0, 0.50]], '#37475a', 5);
  const trees = [[0, 0.16], [0, 0.40]];
  for (let i = 0; i <= 30; i++) { const t = i / 30, hgt = 0.30 + 0.10 * Math.abs(Math.sin(t * 7)) + 0.05 * Math.sin(t * 23); trees.push([t, hgt + 0.055], [Math.min(1, t + 0.016), hgt - 0.02]); }
  trees.push([1, 0.16]);
  flat(trees.reverse(), '#1c2b26', 6);
  flat([[0, 0], [1, 0], [1, 0.20], [0, 0.22]], '#8d8a92', 7);
  flat([[0.30, 0], [0.74, 0], [0.62, 0.20], [0.52, 0.20]], '#d9a878', 8);
  flat([[0, 0], [0.34, 0], [0.16, 0.12], [0, 0.17]], '#24302a', 9);
}

/**
 * The window to the outside: frame, muntins and sill. The yard itself is not in the room: the rays fly out through
 * the opening, and compose.js puts the living view from src/yard/window.js there.
 * [x, y, z] is the center of the glass; the size of the glass is the same for all windows (GLASS).
 */
export function yardWindow(kit, [x, y, z], { frame = 'plank', tint = '#e8d2b8', deep = 0.12 } = {}) {
  const { width: w, height: h, columns, rows } = GLASS, low = y - h / 2;
  const bar = (bw, bh, bx, by, d, dz = 0) => kit.add(block(bw, bh, d, { round: 0.005 }), frame, { at: [x + bx, y + by, z + dz], tint });
  // the casing: a flat board with a molding on top of it, a cornice above
  for (const s of [-1, 1]) { bar(0.075, h + 0.09, s * (w / 2 + 0.034), 0, 0.034, 0.018); bar(0.020, h + 0.09, s * (w / 2 + 0.066), 0, 0.050, 0.022); }
  bar(w + 0.15, 0.075, 0, h / 2 + 0.034, 0.034, 0.018); bar(w + 0.19, 0.024, 0, h / 2 + 0.080, 0.070, 0.030); bar(w + 0.23, 0.016, 0, h / 2 + 0.099, 0.086, 0.036);
  // the sash and the muntins
  for (const s of [-1, 1]) { bar(0.026, h, s * (w / 2 - 0.010), 0, 0.034, -0.022); bar(w, 0.026, 0, s * (h / 2 - 0.010), 0.034, -0.022); }
  for (let i = 1; i < columns; i++) bar(0.020, h, (i / columns - 0.5) * w, 0, 0.026, -0.022);
  for (let i = 1; i < rows; i++) bar(w, 0.016, 0, (i / rows - 0.5) * h, 0.026, -0.022);
  // the sill with a small ledge under it
  kit.add(block(w + 0.26, 0.030, deep, { round: 0.010 }), frame, { at: [x, low - 0.010, z + deep / 2 - 0.02], tint });
  bar(w + 0.16, 0.045, 0, -h / 2 - 0.046, 0.024, 0.014);
  // a cold glint of the outdoors on the frame
  kit.light([x, y + 0.05, z + 0.05], [w * 0.35, h * 0.36, 0.02], '#7fa2e6', 0.045);
  kit.glass = { at: [x, y, z - 0.022], size: [w, h] };
}

/** A curtain gathered into folds and tied back with a ribbon. side: −1 left, 1 right. */
export function curtain(kit, [x, y, z], h, { side = 1, wide = 0.17, folds = 5, tint = '#ffffff', material = 'check', tie = 0.60 } = {}) {
  const across = folds * 14, down = 70, pos = [], loc = [], idx = [], seed = side * 7.3;
  for (let j = 0; j <= down; j++) {
    const v = j / down, near = Math.exp(-(((v - tie) / 0.085) ** 2)), below = v > tie ? 1 : 0;
    // at the ribbon the fabric is pulled to the edge of the window, below it spreads out again
    const width = wide * (1 - 0.62 * near) * (below ? 0.80 + 0.12 * (v - tie) : 1), shift = side * wide * (0.42 * near + below * 0.10);
    for (let i = 0; i <= across; i++) {
      const u = i / across, wave = Math.sin(u * folds * 6.283 + 0.7 * noise(v * 2.2, seed, u * 3)), deep = 0.016 * (0.55 + 0.45 * Math.min(1, v * 4)) * (1 + 0.5 * near);
      pos.push(x + shift + (u - 0.5) * width, y - v * h, z + wave * deep + 0.010 * noise(u * 4, v * 3, seed) + 0.012 * near);
      loc.push(u * wide * 1.9, v * h, 0);
    }
  }
  const n = across + 1;
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('local', new THREE.Float32BufferAttribute(loc, 3));
  g.setIndex(idx); g.computeVertexNormals();
  kit.add(g, material, { tint });
  // the ribbon
  const at = y - tie * h, cx = x + side * wide * 0.42, band = [];
  for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.283; band.push([cx + Math.cos(a) * wide * 0.215, at + side * 0.012 * Math.cos(a), z + 0.010 + Math.sin(a) * 0.036]); }
  kit.add(loft(band, 0.009, { around: 10, step: 0.008, flat: 0.5, caps: false }), 'matte', { tint: '#efe6d2' });
}

/** A geranium in a clay pot. */
export function geranium(kit, [x, y, z], size = 1) {
  const r = kit.random, s = size, green = [];
  kit.add(lathe([[0, 0], [0.040, 0], [0.052, 0.078], [0.058, 0.079], [0.058, 0.096], [0.049, 0.096], [0.046, 0.082], [0, 0.080]], 40), 'matte', { at: [x, y, z], scale: s, tint: '#b0663f' });
  for (let i = 0; i < 150; i++) { const a = r.next() * 6.283, d = Math.sqrt(r.next()) * 0.085; green.push([x + Math.cos(a) * d * s, y + (0.095 + r.range(0, 0.085) * (1.15 - d / 0.1)) * s, z + Math.sin(a) * d * 0.7 * s]); }
  kit.add(leaves(r, green, 0.036 * s, { round: true }), 'leaf', { tint: '#6f9a45' });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, d = 0.018 + 0.008 * i, tip = [x + Math.cos(a) * d * s, y + (0.215 + r.range(-0.02, 0.035)) * s, z + Math.sin(a) * d * 0.7 * s], list = [];
    kit.add(loft([[x, y + 0.09 * s, z], [(x + tip[0]) / 2, y + 0.16 * s, (z + tip[2]) / 2], tip], 0.0014 * s, { around: 5, step: 0.02 }), 'leaf', { tint: '#7fa64f' });
    for (let k = 0; k < 34; k++) { const b = r.next() * 6.283, c = Math.sqrt(r.next()) * 0.020 * s; list.push([tip[0] + Math.cos(b) * c, tip[1] + r.range(-0.006, 0.010) * s, tip[2] + Math.sin(b) * c]); }
    kit.add(leaves(r, list, 0.015 * s, { slim: 0.95 }), 'leaf', { tint: r.pick(['#d8222c', '#e33a3a', '#c71b28']) });
  }
}

/** A curtain rod with balls at the ends. */
export function curtainRod(kit, [x, y, z], w, material = 'iron') {
  kit.add(loft([[x - w / 2, y, z], [x, y, z], [x + w / 2, y, z]], 0.0085, { around: 14, step: 0.1 }), material);
  for (const s of [-1, 1]) {
    kit.add(blob(0.018, { detail: 4 }), material, { at: [x + s * w / 2, y, z] });
    kit.add(loft([[x + s * (w / 2 - 0.05), y, z], [x + s * (w / 2 - 0.05), y, z - 0.05]], 0.006, { around: 10 }), material);
  }
}

/** Twigs along a path: the base of a garland and a wreath; pine needles grow on them later. */
export function twigsAlong(random, path, { perMeter = 210, length = 0.085, spread = 1, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), closed), total = curve.getLength(), list = [];
  const side = new THREE.Vector3(), up = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < total * perMeter; i++) {
    const t = random.next(), p = curve.getPointAt(t), tan = curve.getTangentAt(t), a = random.next() * Math.PI * 2, l = length * random.range(0.6, 1.1);
    side.crossVectors(tan, up.set(0.1, 0.2, 1)).normalize(); up.crossVectors(side, tan).normalize();
    d.copy(tan).multiplyScalar(random.next() < 0.5 ? 0.9 : -0.9).addScaledVector(side, Math.cos(a) * spread).addScaledVector(up, Math.sin(a) * spread).normalize();
    list.push({ from: p.toArray(), to: p.addScaledVector(d, l).toArray() });
  }
  return { list, curve, total };
}

/** A bow: four loops, two tails and a knot. It lies in the plane of the wall. */
export function bow(kit, [x, y, z], size, tint, { rot = [0, 0, 0], material = 'glaze' } = {}) {
  const base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(size, size, size));
  const ribbon = (pts, wide) => kit.add(loft(pts, (t) => wide * (0.72 + 0.28 * Math.sin(t * Math.PI)), { around: 14, step: 0.05, flat: 0.10, up: [0, 0, 1] }), material, { matrix: base, tint });
  for (const s of [-1, 1]) {
    ribbon([[0, 0, 0.05], [s * 0.45, 0.30, 0.16], [s * 0.92, 0.26, 0.10], [s * 0.90, -0.02, 0.02], [s * 0.45, -0.04, 0.05], [0, 0, 0.05]], 0.15);
    ribbon([[0, -0.02, 0.04], [s * 0.22, -0.40, 0.09], [s * 0.34, -0.80, 0.03], [s * 0.52, -1.12, 0.06]], 0.13);
  }
  kit.add(blob(0.15, { detail: 3, squash: [1, 0.95, 0.7] }), material, { matrix: base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.09)), tint });
}

/** A Christmas ball with a cap and a small loop. */
export function bauble(kit, [x, y, z], radius, tint, material = 'gloss') {
  kit.add(blob(radius, { detail: 4 }), material, { at: [x, y, z], tint });
  kit.add(lathe([[0, 0], [radius * 0.24, 0], [radius * 0.24, radius * 0.22], [0, radius * 0.24]], 16), 'brass', { at: [x, y + radius * 0.96, z] });
}
