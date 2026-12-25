// Вещи, которые встречаются не в одной теме: свечи, книги, картина, арка, полы и стены.

import * as THREE from 'three';
import { stone, block, loft, lathe, blob, outset } from '../scene/kit.js';

/** Каменная рамка вокруг проёма: клинья по своду и блоки по бокам. */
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

/** Швы кладки: ровная стена раствора за камнями, с вырезом под топку. */
export function mortarWall(kit, { x0, x1, y0, y1, z, line, material = 'mortar' }) {
  const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => new THREE.Vector2(...p)));
  if (line) s.holes.push(new THREE.Path([...line, [line.at(-1)[0], y0 + 0.001], [line[0][0], y0 + 0.001]].map((p) => new THREE.Vector2(...p))));
  kit.add(new THREE.ShapeGeometry(s), material, { at: [0, 0, z] });
}

/** Над проёмом камень подкопчён дымом. */
function smoky(v, line) {
  const top = Math.max(...line.map((p) => p[1])), d = v.y - top;
  return d > -0.12 && d < 0.2 ? Math.exp(-(v.x * v.x) / 0.10) * (1 - Math.abs(d - 0.02) / 0.2) : 0;
}

/** Стена из горизонтальных досок; hole — вырез под окно [x0, x1, y0, y1]. */
export function planks(kit, { x0, x1, y0, y1, z, height, hole = null, material = 'plank', gap = 0.004 }) {
  const r = kit.random, put = (a, b, y, h) => {
    if (b - a < 0.02 || h < 0.01) return;
    kit.add(block(b - a, h - gap, 0.02, { round: 0.005, rough: 0.0016, freq: 3, step: 0.09, seed: r.next() * 40 }), material,
      { at: [(a + b) / 2, y + h / 2, z - 0.01 + r.range(-0.0015, 0.0015)], tint: r.pick(['#ffffff', '#f3e6d8', '#e6d3bf', '#ddc7b0']) });
  };
  for (let y = y0; y < y1; y += height) {
    if (!hole || y + height <= hole[2] || y >= hole[3]) { put(x0, x1, y, height); continue; }
    // доска попала на окно: оставляем куски слева и справа и полоски над и под ним
    put(x0, hole[0], y, height); put(hole[1], x1, y, height);
    if (y < hole[2]) put(hole[0], hole[1], y, hole[2] - y);
    if (y + height > hole[3]) put(hole[0], hole[1], hole[3], y + height - hole[3]);
  }
  // тёмная подложка, чтобы в щели между досками не просвечивало
  const back = (a, b, c, d) => kit.add(new THREE.PlaneGeometry(b - a, d - c), 'mortarDark', { at: [(a + b) / 2, (c + d) / 2, z - 0.022] });
  if (!hole) back(x0, x1, y0, y1);
  else { back(x0, hole[0], y0, y1); back(hole[1], x1, y0, y1); back(hole[0], hole[1], y0, hole[2]); back(hole[0], hole[1], hole[3], y1); }
}

/** Дощатый пол, доски идут к зрителю. Лакированный: в нём отражается огонь. */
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

/** Свеча с живым язычком пламени: свет от неё считается вместе с комнатой. */
export function candle(kit, [x, y, z], radius, height, { tint = '#ffffff', power = 0.010 } = {}) {
  kit.add(lathe([[0, 0], [radius, 0], [radius, height - 0.006], [radius * 0.93, height], [radius * 0.70, height - 0.003], [radius * 0.4, height - 0.007], [0, height - 0.008]], 36), 'wax', { at: [x, y, z], tint, glow: 0 });
  // натёкший воск
  const r = kit.random;
  for (let i = 0; i < 3; i++) {
    const a = r.range(-2.6, 2.6), len = r.range(0.25, 0.6) * height, sx = x + Math.sin(a) * radius, sz = z + Math.cos(a) * radius;
    kit.add(loft([[sx, y + height - 0.004, sz], [sx, y + height - len * 0.5, sz], [sx, y + height - len, sz]], (t) => 0.0028 + 0.0022 * t, { around: 8, step: 0.008 }), 'wax', { tint });
  }
  kit.add(loft([[x, y + height - 0.008, z], [x + 0.001, y + height + 0.010, z]], 0.0011, { around: 6, step: 0.004 }), 'charred');
  kit.light([x, y + height + 0.030, z], [0.006, 0.014, 0.006], '#ffa552', power);
  kit.sprite('candle', [x, y + height + 0.006, z], 0.040, '#ffb264');
}

/** Ряд книг: пара лежит, остальные стоят, последняя привалилась. */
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

/** Картина в раме: горы, лес и озеро, сложенные из плоских слоёв, как аппликация. */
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

/** Окно с переплётом: синие сумерки, ели, снег на карнизе; снаружи падает снег (см. view/lights.js). */
export function winterWindow(kit, [x, y, z], w, h, { frame = 'plank', tint = '#e8d2b8' } = {}) {
  const r = kit.random, far = z - 0.15, low = y - h / 2;
  // небо от тёмного верха к светлому горизонту — полосами, стекло их размоет
  for (let i = 0; i < 12; i++) {
    const t = i / 11, c = new THREE.Color('#0d1e42').lerp(new THREE.Color('#5d82b8'), Math.pow(1 - t, 2.2));
    kit.add(new THREE.PlaneGeometry(w + 0.3, (h + 0.3) / 12 + 0.002), 'light', { at: [x, low - 0.05 + (h + 0.2) * (i + 0.5) / 12, far], tint: '#' + c.getHexString(), glow: 0.42 });
  }
  const hill = new THREE.Shape(); hill.moveTo(-w, -0.2); hill.lineTo(w, -0.2); hill.lineTo(w, 0.11);
  hill.bezierCurveTo(w * 0.4, 0.17, w * 0.1, 0.07, -w * 0.3, 0.12); hill.lineTo(-w, 0.15);
  kit.add(new THREE.ShapeGeometry(hill, 20), 'light', { at: [x, low, far + 0.01], tint: '#7f9fce', glow: 0.36 });
  for (let i = 0; i < 9; i++) {
    const cx = x + r.range(-w * 0.62, w * 0.62), th = r.range(0.16, 0.40) * h / 0.7, dark = r.range(0.05, 0.10);
    for (let k = 0; k < 5; k++) {
      const s = 1 - k * 0.19;
      kit.add(new THREE.ConeGeometry(th * 0.20 * s, th * 0.36, 9, 1, true), 'light', { at: [cx, low + 0.09 + th * (0.10 + k * 0.17), far + 0.02 + i * 0.003], tint: '#1c3553', glow: dark });
    }
  }
  const bar = (bw, bh, bx, by, d) => kit.add(block(bw, bh, d, { round: 0.004 }), frame, { at: [x + bx, y + by, z + 0.004], tint });
  bar(w + 0.10, 0.050, 0, h / 2 + 0.02, 0.07); bar(0.046, h + 0.02, -w / 2 - 0.022, 0, 0.07); bar(0.046, h + 0.02, w / 2 + 0.022, 0, 0.07);
  bar(0.018, h, 0, 0, 0.03); bar(w, 0.018, 0, 0, 0.03);
  kit.add(block(w + 0.16, 0.032, 0.13, { round: 0.008 }), frame, { at: [x, low - 0.018, z + 0.045], tint });
  // снег снаружи по низу каждого стекла
  for (const [sy, high] of [[low + 0.008, 0.030], [y + 0.012, 0.016]]) for (const s of [-1, 1])
    kit.add(blob(1, { detail: 3, rough: 0.12, freq: 3, squash: [w * 0.24, high, 0.03], seed: s * 3 + sy * 9 }), 'light', { at: [x + s * w * 0.25, sy, z - 0.022], tint: '#a9c4ea', glow: 0.40 });
  kit.light([x + 0.04, y, z + 0.06], [w * 0.3, h * 0.33, 0.02], '#6f9be0', 0.05);
  kit.snow = { at: [x, y, z - 0.085], size: [w, h] };
}

/** Веточки вдоль пути — основа гирлянды и венка: их потом обрастает хвоя. */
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

/** Бант: четыре петли, два хвоста и узел. Лежит в плоскости стены. */
export function bow(kit, [x, y, z], size, tint, { rot = [0, 0, 0], material = 'glaze' } = {}) {
  const base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(size, size, size));
  const ribbon = (pts, wide) => kit.add(loft(pts, (t) => wide * (0.72 + 0.28 * Math.sin(t * Math.PI)), { around: 14, step: 0.05, flat: 0.10, up: [0, 0, 1] }), material, { matrix: base, tint });
  for (const s of [-1, 1]) {
    ribbon([[0, 0, 0.05], [s * 0.45, 0.30, 0.16], [s * 0.92, 0.26, 0.10], [s * 0.90, -0.02, 0.02], [s * 0.45, -0.04, 0.05], [0, 0, 0.05]], 0.15);
    ribbon([[0, -0.02, 0.04], [s * 0.22, -0.40, 0.09], [s * 0.34, -0.80, 0.03], [s * 0.52, -1.12, 0.06]], 0.13);
  }
  kit.add(blob(0.15, { detail: 3, squash: [1, 0.95, 0.7] }), material, { matrix: base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.09)), tint });
}

/** Ёлочный шар с колпачком и петелькой. */
export function bauble(kit, [x, y, z], radius, tint, material = 'gloss') {
  kit.add(blob(radius, { detail: 4 }), material, { at: [x, y, z], tint });
  kit.add(lathe([[0, 0], [radius * 0.24, 0], [radius * 0.24, radius * 0.22], [0, radius * 0.24]], 16), 'brass', { at: [x, y + radius * 0.96, z] });
}
