// The scene builder: what the fireplaces are made of.
//
// There are two parts here:
//   1. "machine" functions that make shapes: stone (stone, brick), block (board, beam),
//      loft (log, candle, rod), lathe (turned things), blob (coal, ball), needles (pine needles), fur (fur),
//      leaves (leaves, petals);
//   2. SceneKit, a box where a theme puts the finished shapes and light sources.
//
// All sizes are in meters. Axes: x to the right, y up, z towards the viewer.
// The plane z = 0 is the face of the wall, y = 0 is the floor of the firebox.

import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const perlin = new ImprovedNoise();
/** Smooth noise: the same coordinates always give the same number from -1 to 1. */
export const noise = (x, y, z) => perlin.noise(x, y, z);

/** A seeded random number generator. The same seed gives the same masonry on every launch. */
export function makeRandom(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

// ---------------------------------------------------------------------------
// Flat outlines: they become stones later
// ---------------------------------------------------------------------------

/** Cut off everything of the polygon that lies beyond the line (point p, normal n pointing out). */
export function cut(poly, px, py, nx, ny) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = (a[0] - px) * nx + (a[1] - py) * ny;
    const db = (b[0] - px) * nx + (b[1] - py) * ny;
    if (da <= 0) out.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

function centroid(poly) {
  let x = 0, y = 0, s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const c = a[0] * b[1] - b[0] * a[1];
    x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; s += c;
  }
  return [x / (3 * s), y / (3 * s)];
}

/**
 * The firebox opening. top = 'arch' is a low arch, 'point' a pointed one, 'flat' a straight lintel.
 * Returns the points of the outline: from the bottom left, up, along the vault, down to the right.
 */
export function opening({ width, height, rise = 0, top = 'arch', steps = 40 }) {
  const w = width / 2, spring = height - rise, pts = [];
  for (let i = 0; i <= 8; i++) pts.push([-w, spring * i / 8]);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (top === 'point') {
      // two arcs that meet at the top
      const s = t < 0.5 ? t * 2 : (1 - t) * 2;
      const x = w * (1 - s), y = spring + rise * Math.pow(Math.sin(s * Math.PI / 2), 0.86);
      pts.push([t < 0.5 ? -x : x, y]);
    } else {
      const x = -w + width * t;
      if (rise <= 0) { pts.push([x, spring]); continue; }
      const r = (w * w + rise * rise) / (2 * rise);
      pts.push([x, spring + Math.sqrt(r * r - x * x) - (r - rise)]);
    }
  }
  for (let i = 8; i >= 0; i--) pts.push([w, spring * i / 8]);
  return pts;
}

/** Move the outline of the opening outwards by d: the outer edge of the stone frame around the firebox. */
export function outset(pts, d) {
  return pts.map((p, i) => {
    const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [p[0] - dy / l * d, p[1] + dx / l * d];
  });
}

/** A hole in the wall: can tell whether a point is inside, and trim a stone along its edge. */
export function hole(outline) {
  const inside = (x, y) => {
    let c = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [xi, yi] = outline[i], [xj, yj] = outline[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const nearest = (x, y) => {
    let best = Infinity, r = null;
    for (let i = 0; i + 1 < outline.length; i++) {
      const [ax, ay] = outline[i], [bx, by] = outline[i + 1];
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l2));
      const px = ax + dx * t, py = ay + dy * t, d = (x - px) ** 2 + (y - py) ** 2;
      if (d < best) { best = d; const l = Math.sqrt(l2); r = [px, py, -dy / l, dx / l]; }
    }
    return r;
  };
  const trim = (poly, gap = 0) => {
    const [cx, cy] = centroid(poly);
    if (inside(cx, cy)) return null;
    const [px, py, nx, ny] = nearest(cx, cy);
    const res = cut(poly, px + nx * gap, py + ny * gap, -nx, -ny);
    return res.length > 2 && Math.abs(area(res)) > 4e-4 ? res : null;
  };
  return { inside, nearest, trim, outline };
}

/** Brickwork with staggered joints: a list of rectangles. */
export function brickRows({ x0, x1, y0, y1, length, height, gap, random, bond = 0.5 }) {
  const out = [];
  let row = 0;
  for (let y = y0; y < y1; y += height + gap, row++) {
    const shift = (row % 2) * (length + gap) * bond;
    for (let x = x0 - shift; x < x1; x += length + gap) {
      const j = () => random.range(-1, 1) * gap * 0.12;
      out.push([[x + j(), y + j()], [x + length + j(), y + j()], [x + length + j(), y + height + j()], [x + j(), y + height + j()]]);
    }
  }
  return out;
}

/**
 * Fieldstone: divide the wall into irregular cells (a Voronoi diagram).
 * Each cell is a polygon around its own point, with a joint of width gap between them.
 */
export function rubble({ x0, x1, y0, y1, count, gap, random, stretch = 1.5, relax = 2, keepOut = null }) {
  const sites = [];
  for (let i = 0; i < count * 20 && sites.length < count; i++) {
    const p = [random.range(x0, x1), random.range(y0, y1)];
    if (keepOut && keepOut.inside(p[0], p[1])) continue;
    sites.push(p);
  }
  const span = Math.sqrt((x1 - x0) * (y1 - y0) / sites.length) * 4.5;
  const cellOf = (s, g) => {
    let poly = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    for (const o of sites) {
      if (o === s) continue;
      // horizontal distances are "shorter": the stones come out stretched along the wall
      const dx = (o[0] - s[0]) / stretch, dy = o[1] - s[1];
      if (dx * dx + dy * dy > span * span) continue;
      let nx = dx / stretch, ny = dy;
      const l = Math.hypot(nx, ny); nx /= l; ny /= l;
      poly = cut(poly, (o[0] + s[0]) / 2 - nx * g / 2, (o[1] + s[1]) / 2 - ny * g / 2, nx, ny);
      if (poly.length < 3) break;
    }
    return poly;
  };
  for (let k = 0; k < relax; k++) {
    const moved = sites.map((s) => { const c = cellOf(s, 0); return c.length > 2 ? centroid(c) : s; });
    moved.forEach((m, i) => { if (!keepOut || !keepOut.inside(m[0], m[1])) sites[i] = m; });
  }
  return sites.map((s) => cellOf(s, gap)).filter((p) => p.length > 2);
}

// ---------------------------------------------------------------------------
// Machines: turn sizes and outlines into solid shapes
// ---------------------------------------------------------------------------

function geometryFrom(position, index, local) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (local) g.setAttribute('local', new THREE.Float32BufferAttribute(local, 3));
  return g;
}

/** Throw out sides shorter than min: tiny facets make a stone look ragged. */
function dropShortSides(poly, min) {
  const out = poly.slice();
  for (let i = 0; i < out.length && out.length > 3;) {
    const a = out[i], j = (i + 1) % out.length, b = out[j];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < min) { out[i] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; out.splice(j, 1); i = 0; } else i++;
  }
  return out;
}

/** Round the corners of the outline and split long sides into pieces no longer than step. */
function smoothOutline(poly, corner, step) {
  const pts = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], a = poly[(i + n - 1) % n], b = poly[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(corner, la * 0.45) / la, rb = Math.min(corner, lb * 0.45) / lb;
    const s = [p[0] + (a[0] - p[0]) * ra, p[1] + (a[1] - p[1]) * ra];
    const e = [p[0] + (b[0] - p[0]) * rb, p[1] + (b[1] - p[1]) * rb];
    for (const t of [0, 0.33, 0.67, 1]) {
      const u = 1 - t;
      pts.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-5) continue;
    const k = Math.max(1, Math.round(l / step));
    for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  return out;
}

/**
 * A stone from a flat outline: its face to the viewer, a rounded edge, a slightly bulging middle.
 *   depth: thickness, round: radius of the edge, corner: rounding of the outline corners,
 *   bulge: how far it bulges, rough: unevenness.
 */
export function stone(poly, { depth = 0.1, round = 0.01, corner = round, bulge = 0.004, rough = 0.002, freq = 14, step = 0.04, seed = 0 } = {}) {
  if (area(poly) < 0) poly = poly.slice().reverse();
  const line = smoothOutline(dropShortSides(poly, 0.02), corner, step), n = line.length, c = centroid(line);
  // The rings of points converge to the middle of the stone, so they never overlap.
  // rho is the distance from the middle to a side: with it a shift by d comes out as exactly d.
  const spoke = line.map((p, i) => {
    const a = line[(i + n - 1) % n], b = line[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const rx = p[0] - c[0], ry = p[1] - c[1];
    return { rx, ry, r: Math.hypot(rx, ry), rho: Math.max(0.004, (rx * dy - ry * dx) / l) };
  });
  // smooth the corners towards the middle, otherwise a bulging stone looks like a small pyramid
  const win = Math.max(1, Math.round(n / 7));
  const soft = spoke.map((s, i) => {
    let m = 0;
    for (let k = -win; k <= win; k++) m += spoke[(i + k + n * 2) % n].r;
    return m / (2 * win + 1) / (s.r || 1);
  });
  const rings = [{ d: 0, z: -depth }, { d: 0, z: -round }];
  for (const a of [0.35, 0.7, 1.1, 1.57]) rings.push({ d: round * (1 - Math.cos(a)), z: round * (Math.sin(a) - 1) });
  for (const t of [0.2, 0.42, 0.68]) rings.push({ d: round, t, z: bulge * (1 - (1 - t) ** 2.4) });

  const pos = [], idx = [];
  const wobble = (x, y, z) => noise(x * freq + seed * 7.13, y * freq - seed * 3.7, z * freq + seed) * rough;
  rings.forEach((r, k) => {
    for (let i = 0; i < n; i++) {
      const s = spoke[i];
      let f = 1 - Math.min(r.d, s.rho * 0.6) / s.rho;
      if (r.t) f *= (1 - r.t) * (1 + (soft[i] - 1) * Math.min(1, r.t * 1.6));
      f *= 1 + wobble(s.rx, s.ry, 3.1) / s.r * (k < 6 ? 1.3 : 0);   // the edge wanders in the plane of the wall
      const x = c[0] + s.rx * f, y = c[1] + s.ry * f;
      pos.push(x, y, k === 0 ? r.z : r.z + wobble(x, y, 0) * 1.6);  // the face wanders in depth
    }
  });
  pos.push(c[0], c[1], bulge + wobble(c[0], c[1], 0) * 1.6);
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < n; i++) {
      const a = k * n + i, b = k * n + (i + 1) % n;
      idx.push(a, b, b + n, a, b + n, a + n);
    }
  }
  const last = (rings.length - 1) * n, mid = rings.length * n;
  for (let i = 0; i < n; i++) idx.push(last + i, last + (i + 1) % n, mid);
  return geometryFrom(pos, idx);
}

/** A bar with soft edges: a board, a beam, a book, a gift. rough > 0 means hewn, uneven. */
export function block(w, h, d, { round = 0.006, rough = 0, freq = 6, step = 0.08, seed = 0 } = {}) {
  const r = Math.min(round, w * 0.45, h * 0.45, d * 0.45);
  // marks along a side: dense near the edges, sparse in the middle
  const marks = (size) => {
    const a = size / 2, m = [-a, -a + r * 0.4, -a + r * 1.2];
    const inner = size - r * 2.4, k = rough ? Math.max(1, Math.round(inner / step)) : 1;
    for (let i = 1; i < k; i++) m.push(-a + r * 1.2 + inner * i / k);
    m.push(a - r * 1.2, a - r * 0.4, a);
    return m;
  };
  const size = [w, h, d], half = [w / 2, h / 2, d / 2], pos = [], idx = [];
  const face = (u, v, n, sign) => {
    const mu = marks(size[u]), mv = marks(size[v]), base = pos.length / 3;
    for (const b of mv) {
      for (const a of mu) {
        const p = [0, 0, 0]; p[u] = a; p[v] = b; p[n] = half[n] * sign;
        // pull the points near the edges onto a rounding of radius r
        const q = p.map((x, i) => Math.min(half[i] - r, Math.max(-half[i] + r, x)));
        const e = p.map((x, i) => x - q[i]), l = Math.hypot(...e) || 1;
        const o = q.map((x, i) => x + e[i] / l * r);
        if (rough) {
          const k = noise(o[0] * freq + seed * 5.1, o[1] * freq * 1.7 + seed, o[2] * freq * 1.7 - seed * 2.3) * rough;
          for (let i = 0; i < 3; i++) o[i] += e[i] / l * k;
        }
        pos.push(...o);
      }
    }
    const nu = mu.length;
    for (let j = 0; j + 1 < mv.length; j++) {
      for (let i = 0; i + 1 < nu; i++) {
        const a = base + j * nu + i, b = a + 1, c = a + nu, e = c + 1;
        if (sign > 0) idx.push(a, b, e, a, e, c); else idx.push(a, e, b, a, c, e);
      }
    }
  };
  face(0, 1, 2, 1); face(0, 1, 2, -1);
  face(1, 2, 0, 1); face(1, 2, 0, -1);
  face(2, 0, 1, 1); face(2, 0, 1, -1);
  const g = geometryFrom(pos, idx);
  smoothSeams(g);
  return g;
}

/** Smooth out: average the normals of coinciding points, so that no facets are visible. */
export function smoothSeams(g) {
  const p = g.attributes.position, n = g.attributes.normal, map = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i), s = map.get(k) || [0, 0, 0];
    s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i);
    map.set(k, s);
  }
  for (let i = 0; i < p.count; i++) {
    const s = map.get(key(i)), l = Math.hypot(...s) || 1;
    n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
  }
  return g;
}

/**
 * Sweep a round section along a path: a log, a candle, a rod, a stocking.
 *   path: points [x, y, z]; radius: a number, a list along the points or a function (0..1) → radius;
 *   flat: how flattened it is along z; bark: depth of the bark; caps: close the ends.
 * Writes "unrolled" coordinates into the local attribute: x along, y and z across, so the grain follows the log.
 */
export function loft(path, radius, { around = 24, step = 0.02, flat = 1, bark = 0, rough = 0, caps = true, seed = 0, up = [0, 1, 0] } = {}) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const length = curve.getLength(), rows = Math.max(2, Math.round(length / step));
  const radiusAt = (t) => {
    if (typeof radius === 'function') return radius(t);
    if (typeof radius === 'number') return radius;
    const f = t * (radius.length - 1), i = Math.min(radius.length - 2, Math.floor(f));
    return radius[i] + (radius[i + 1] - radius[i]) * (f - i);
  };
  const pos = [], loc = [], idx = [];
  const side = new THREE.Vector3(), top = new THREE.Vector3(...up), v = new THREE.Vector3();
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, p = curve.getPointAt(t), tan = curve.getTangentAt(t), r0 = radiusAt(t);
    side.crossVectors(tan, top); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    top.crossVectors(side, tan).normalize();
    for (let i = 0; i <= around; i++) {
      const a = i / around * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      let r = r0;
      if (bark) {
        // lengthwise furrows of the bark and large bumps
        const x = t * length;
        r += bark * (Math.abs(noise(ca * 5.5 + seed, sa * 5.5, x * 7 + seed)) * 1.5 - 0.35);
        r += bark * 1.6 * noise(ca * 1.4 + seed * 3, sa * 1.4, x * 4.5);
      }
      if (rough) r += rough * noise(ca * 2 + seed, sa * 2, t * length * 12 + seed);
      v.copy(p).addScaledVector(side, ca * r).addScaledVector(top, sa * r * flat);
      pos.push(v.x, v.y, v.z);
      loc.push(t * length, ca * r, sa * r);
    }
  }
  const w = around + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) {
    const a = j * w + i; idx.push(a, a + w, a + w + 1, a, a + w + 1, a + 1);
  }
  const g = geometryFrom(pos, idx, loc);
  if (!caps) return g;
  // the ends: separate points, so that the cut is flat instead of "inflated"
  const parts = [g];
  for (const end of [0, 1]) {
    const row = end * rows * w, cp = [], cl = [], ci = [], c = curve.getPointAt(end), tan = curve.getTangentAt(end);
    const s = end ? 1 : -1, bulge = radiusAt(end) * 0.06;
    for (const k of [1, 0.55]) for (let i = 0; i <= around; i++) {
      const q = (row + i) * 3;
      const h = (1 - k) * bulge * s;
      cp.push(c.x + (pos[q] - c.x) * k + tan.x * h, c.y + (pos[q + 1] - c.y) * k + tan.y * h, c.z + (pos[q + 2] - c.z) * k + tan.z * h);
      cl.push(loc[q] + h, loc[q + 1] * k, loc[q + 2] * k);
    }
    cp.push(c.x + tan.x * bulge * s, c.y + tan.y * bulge * s, c.z + tan.z * bulge * s);
    cl.push(end * length + bulge * s, 0, 0);
    for (let i = 0; i < around; i++) {
      const a = i, b = i + 1, m = 2 * w;
      if (end) ci.push(a, b, b + w, a, b + w, a + w, a + w, b + w, m);
      else ci.push(a, b + w, b, a, a + w, b + w, a + w, m, b + w);
    }
    parts.push(geometryFrom(cp, ci, cl));
  }
  return join(parts);
}

/** A solid of revolution around the vertical: the profile is points [radius, height] from the bottom up. */
export function lathe(profile, around = 40) {
  return new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), around);
}

/** A ball or a lump: a coal, a pebble, a Christmas ball. rough: how crumpled it is. */
export function blob(r, { detail = 2, rough = 0, freq = 2, squash = [1, 1, 1], seed = 0 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = r * (1 + rough * noise(x * freq + seed * 9.7, y * freq - seed * 4.1, z * freq + seed));
    p.setXYZ(i, x * k * squash[0], y * k * squash[1], z * k * squash[2]);
  }
  if (rough) g.computeVertexNormals(); // a crumpled one has flat facets, like split coal
  return g;
}

/**
 * Direct the wood grain: axis is the axis of the shape along which the wood grows, origin is its heart.
 * Needed so that the ends of the logs show rings, not stripes.
 */
export function fibres(g, axis, origin = [0, 0, 0]) {
  const p = g.attributes.position, order = { x: [0, 1, 2], y: [1, 2, 0], z: [2, 0, 1] }[axis], l = [];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i) - origin[0], p.getY(i) - origin[1], p.getZ(i) - origin[2]];
    l.push(v[order[0]], v[order[1]], v[order[2]]);
  }
  g.setAttribute('local', new THREE.Float32BufferAttribute(l, 3));
  return g;
}

/** Join several shapes into one. */
export function join(list) {
  const pos = [], nor = [], loc = [], idx = [];
  for (const g of list) {
    const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, l = g.attributes.local || p;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      loc.push(l.getX(i), l.getY(i), l.getZ(i));
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('local', new THREE.Float32BufferAttribute(loc, 3));
  g.setIndex(idx);
  return g;
}

/**
 * Pine needles: thin needles around twigs.
 *   twigs: a list of twigs { from, to }, perMeter: needles per meter, length: length of a needle.
 */
export function needles(twigs, { perMeter = 420, length = 0.026, width = 0.0016, lean = 0.75, random }) {
  const pos = [], nor = [], loc = [], idx = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3();
  const o = new THREE.Vector3(), t = new THREE.Vector3(), w = new THREE.Vector3(), out = new THREE.Vector3();
  for (const twig of twigs) {
    a.set(...twig.from); b.set(...twig.to); d.subVectors(b, a);
    const len = d.length(); d.divideScalar(len || 1);
    s.set(0.31, 0.87, 0.38).cross(d).normalize(); u.crossVectors(d, s);
    const count = Math.max(6, Math.round(len * perMeter));
    for (let i = 0; i < count; i++) {
      const k = (i + random.next()) / count, ang = random.next() * Math.PI * 2;
      out.copy(s).multiplyScalar(Math.cos(ang)).addScaledVector(u, Math.sin(ang));
      const l = length * random.range(0.7, 1.15) * (1 - 0.35 * k);
      o.lerpVectors(a, b, k);
      t.copy(out).addScaledVector(d, lean * random.range(0.7, 1.4)).normalize().multiplyScalar(l).add(o);
      w.crossVectors(t.clone().sub(o), out).normalize().multiplyScalar(width / 2);
      const base = pos.length / 3, m = o.clone().lerp(t, 0.45);
      const shade = i / count + twig.from[0] * 3;
      for (const [q, side] of [[o, 0], [m, 1], [m, -1], [t, 0]]) {
        pos.push(q.x + w.x * side, q.y + w.y * side, q.z + w.z * side);
        nor.push(out.x, out.y, out.z);
        loc.push(shade * 0.7, k, random.next());
      }
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('local', new THREE.Float32BufferAttribute(loc, 3));
  g.setIndex(idx);
  return g;
}

/**
 * Fur on a finished shape: the hairs grow from random points of the surface.
 *   flow(p): which way they are smoothed at point p; lift: how much they stand on end;
 *   only(p): where to grow (this is how stripes and white patches are made).
 */
export function fur(shape, { count, length = 0.016, width = 0.0011, lift = 0.35, flow, only = () => true, random }) {
  const g = shape.index ? shape.toNonIndexed() : shape, p = g.attributes.position, n = g.attributes.normal, total = p.count / 3;
  const pos = [], nor = [], loc = [], idx = [], corner = [0, 1, 2].map(() => new THREE.Vector3());
  // larger triangles get more hairs
  const sums = new Float32Array(total); let sum = 0;
  for (let i = 0; i < total; i++) {
    corner.forEach((c, k) => c.fromBufferAttribute(p, i * 3 + k));
    sums[i] = sum += corner[1].clone().sub(corner[0]).cross(corner[2].clone().sub(corner[0])).length();
  }
  const o = new THREE.Vector3(), up = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const want = random.next() * sum; let lo = 0, hi = total - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sums[m] < want) lo = m + 1; else hi = m; }
    let a = random.next(), b = random.next(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    o.set(0, 0, 0); up.set(0, 0, 0);
    [1 - a - b, a, b].forEach((w, k) => { o.addScaledVector(v.fromBufferAttribute(p, lo * 3 + k), w); up.addScaledVector(v.fromBufferAttribute(n, lo * 3 + k), w); });
    if (!only(o)) continue;
    up.normalize();
    d.fromArray(flow(o)); d.addScaledVector(up, -d.dot(up)).normalize();
    d.x += random.range(-0.3, 0.3); d.y += random.range(-0.3, 0.3); d.z += random.range(-0.3, 0.3);
    d.addScaledVector(up, lift * random.range(0.6, 1.5)).normalize();
    side.crossVectors(d, up).normalize();
    const l = length * random.range(0.7, 1.2), w = width * random.range(0.7, 1.2) / 2, base = pos.length / 3, shade = random.next();
    for (const [k, s] of [[0, 1], [0, -1], [0.55, 0.8], [0.55, -0.8], [1, 0]]) {
      v.copy(o).addScaledVector(d, l * k).addScaledVector(up, -l * 0.18 * k * k).addScaledVector(side, w * s);
      pos.push(v.x, v.y, v.z); nor.push(up.x, up.y, up.z); loc.push(0, k, shade);
    }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('local', new THREE.Float32BufferAttribute(loc, 3));
  out.setIndex(idx);
  return out;
}

/** A shape from ready lists: points, normals, pattern coordinates, triangles. */
export function raw(pos, nor, loc, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('local', new THREE.Float32BufferAttribute(loc, 3));
  g.setIndex(idx);
  return g;
}

/** Many leaves (or petals) as one shape: list: [x, y, z], size: length. flat: they lie on the ground. */
export function leaves(r, list, size, { flat = 0, slim = 0.62, round = false } = {}) {
  const pos = [], nor = [], loc = [], idx = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [x, y, z, k = 1] of list) {
    const t = Math.PI * (1 - flat) + 0.5 * flat, l = size * k * r.range(0.7, 1.25), w = l * slim / 2, base = pos.length / 3;
    e.set(r.range(-t, t) + flat * Math.PI / 2, r.range(-t, t), r.next() * 6.28); if (flat) e.order = 'YXZ';
    m.compose(v.set(x, y, z), q.setFromEuler(e), n.set(1, 1, 1));
    const curl = l * r.range(0.05, 0.22);
    if (round) {   // a small circle with a wavy edge, slightly cupped
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, k2 = l / 2 * (0.92 + 0.08 * Math.cos(a * 6)); v.set(Math.cos(a) * k2, Math.sin(a) * k2 * 0.9, curl).applyMatrix4(m); pos.push(v.x, v.y, v.z); loc.push(0, 0, 0); n.set(-Math.cos(a) * 0.5, -Math.sin(a) * 0.5, 0.86).applyQuaternion(q); nor.push(n.x, n.y, n.z); idx.push(base + i, base + (i + 1) % 12, base + 12); }
      v.set(0, 0, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); loc.push(0, 0, 0); n.set(0, 0, 1).applyQuaternion(q); nor.push(n.x, n.y, n.z);
      continue;
    }
    for (const [a, b, c] of [[0, -l / 2, 0], [w, 0, curl], [0, l / 2, 0], [-w, 0, curl], [0, 0, 0]]) { v.set(a, b, c).applyMatrix4(m); pos.push(v.x, v.y, v.z); loc.push(0, 0, 0); }
    for (const [a, b, c] of [[0, 0, 1], [-0.45, 0, 0.9], [0, 0, 1], [0.45, 0, 0.9], [0, 0, 1]]) { n.set(a, b, c).applyQuaternion(q); nor.push(n.x, n.y, n.z); }
    idx.push(base, base + 1, base + 4, base + 1, base + 2, base + 4, base + 2, base + 3, base + 4, base + 3, base, base + 4);
  }
  return raw(pos, nor, loc, idx);
}

// ---------------------------------------------------------------------------
// The box where a theme puts its parts
// ---------------------------------------------------------------------------

export class SceneKit {
  constructor(seed = 1) {
    this.random = makeRandom(seed);
    this.items = [];     // shapes with a material
    this.lights = [];    // sources that stay still: candles, garland, window
    this.sprites = [];   // living little lights on top of the picture: bulbs and candle flames
  }

  /**
   * Put a part into the scene.
   *   material: a name from materials.js; at: the place; rot: the rotation (radians, x y z);
   *   tint: a shade on top of the material color; heat: how glowing-hot it is (0..1 or a function of the point);
   *   sway: how much it sways in the wind (only for the yard outside).
   */
  add(geometry, material, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, tint = null, glow = 0, heat = 0, sway = 0, seed = this.random.next() * 100, matrix = null } = {}) {
    const m = matrix || new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      Array.isArray(scale) ? new THREE.Vector3(...scale) : new THREE.Vector3(scale, scale, scale));
    this.items.push({ geometry, material, matrix: m, tint, glow, heat, sway, seed });
    return this;
  }

  /** A light source: a soft glowing ball of radius r. */
  light(at, r, color, power) { this.lights.push({ at, r, color, power }); return this; }

  /** A little light that is drawn every frame and flickers: kind is 'bulb' or 'candle'. */
  sprite(kind, at, size, color, power = 1) { this.sprites.push({ kind, at, size, color, power }); return this; }

  /** Gather everything into single large arrays for ray tracing. */
  merge(materialIndex) {
    let verts = 0, tris = 0;
    for (const it of this.items) {
      const g = it.geometry;
      verts += g.attributes.position.count;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
    const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), local = new Float32Array(verts * 4);
    const index = new Uint32Array(tris * 3), part = new Uint32Array(tris);
    const parts = new Float32Array(this.items.length * 8);
    const v = new THREE.Vector3(), nm = new THREE.Matrix3(), tint = new THREE.Color();
    let vo = 0, io = 0;
    this.items.forEach((it, id) => {
      const g = it.geometry, p = g.attributes.position, n = g.attributes.normal, l = g.attributes.local || p;
      nm.getNormalMatrix(it.matrix);
      const flip = it.matrix.determinant() < 0;
      for (let i = 0; i < p.count; i++) {
        const k = vo + i;
        v.fromBufferAttribute(p, i).applyMatrix4(it.matrix);
        position[k * 3] = v.x; position[k * 3 + 1] = v.y; position[k * 3 + 2] = v.z;
        local[k * 4 + 3] = typeof it.heat === 'function' ? it.heat(v) : it.heat;
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
        normal[k * 3] = v.x; normal[k * 3 + 1] = v.y; normal[k * 3 + 2] = v.z;
        local[k * 4] = l.getX(i); local[k * 4 + 1] = l.getY(i); local[k * 4 + 2] = l.getZ(i);
      }
      const count = g.index ? g.index.count : p.count;
      for (let i = 0; i < count; i += 3) {
        const a = g.index ? g.index.getX(i) : i, b = g.index ? g.index.getX(i + 1) : i + 1, c = g.index ? g.index.getX(i + 2) : i + 2;
        part[(io + i) / 3] = id;
        index[io + i] = vo + a; index[io + i + 1] = vo + (flip ? c : b); index[io + i + 2] = vo + (flip ? b : c);
      }
      if (!(it.material in materialIndex)) throw new Error('No such material: ' + it.material);
      tint.set(it.tint || '#ffffff');
      parts.set([materialIndex[it.material], it.seed, it.glow, 0, tint.r, tint.g, tint.b, it.sway], id * 8);
      vo += p.count; io += count;
    });
    return { position, normal, local, index, part, parts, triangles: tris };
  }
}
