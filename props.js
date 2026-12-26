// Buildings and farm things. Every still piece goes into a kit(), which bends the whole prop a little (nothing on a cartoon farm is ruler straight),
// paints soft shade into the corners and joins it into one mesh per surface. Moving parts are small kits of their own, driven by update(t).
import { T, PAL, TAU, clamp, mix, ease, rng, shade, quality, mat, painted, tex, clad, ball, cyl, cone, ring, spin, tube, slab, sculpt, uvBox } from './toon.js';

const LOW = quality() === 'low', PI = Math.PI, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let R = rng(1); // reseeded for every prop, so a prop looks the same every time
const pick = a => a[Math.floor(R() * a.length)], near = (v, k = 0.08) => v + (R() - 0.5) * 2 * k, few = (hi, lo) => (LOW ? lo : hi);

/* ---------- the kit ---------- */
const W = { vertex: true }, skins = {
  wood: () => clad('planks', '#ffffff', W), side: () => clad('siding', '#ffffff', W), tin: () => clad('tin', '#ffffff', { ...W, metal: 0.08, rough: 0.46 }), hay: () => clad('hay', '#ffffff', W),
  paint: () => painted(), shiny: () => painted({ rough: 0.26, metal: 0.35 }), glow: () => mat('#ffffff', { ...W, glow: '#ff9430', power: 0.62, rough: 0.35, rim: 0.2 }), leaf: () => mat('#ffffff', { ...W, rough: 0.8, map: FOLIAGE }),
};
const FOLIAGE = tex(256, 256, g => { // brushed-on leaves, light grey like the kit's own surfaces
  const r = rng(11); g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) { const x = r() * 256, y = r() * 256, a = r() * TAU, l = 11 + r() * 9, v = Math.round(mix(150, 255, i / 420) + (r() - 0.5) * 30); for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { if (x + ox < -30 || x + ox > 286 || y + oy < -30 || y + oy > 286) continue; g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.fillStyle = `rgb(${v},${v},${v - 8})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.75, l, 0); g.quadraticCurveTo(0, l * 0.75, -l, 0); g.fill(); g.strokeStyle = 'rgba(70,80,60,.28)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * 0.8, 0); g.stroke(); g.restore(); } }
}, { repeat: 1 });
const lins = new Map(), lin = c => { if (typeof c !== 'string') return c; if (!lins.has(c)) { const k = new T.Color(c); lins.set(c, [k.r, k.g, k.b]); } return lins.get(c); };
const place = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => x.isMatrix4 ? x : new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : V(...s));
function kit() {
  const sets = {}, at = [new T.Matrix4()], K = {
    // color: '#hex', fn(x, y, z, nx, ny, nz) in the piece's own space, or null when the piece brings its own colors
    put(skin, geo, color, ...p) { (sets[skin] ||= []).push([geo, at.at(-1).clone().multiply(place(...p)), color]); return K; },
    at(p, fn) { at.push(at.at(-1).clone().multiply(place(...p))); fn(K); at.pop(); return K; },
    build({ warp = null, shadeBy = 0.62, cell = 0 } = {}) {
      const g = new T.Group(), all = Object.entries(sets).map(([k, l]) => [k, fuse(l)]);
      if (warp) all.forEach(([, q]) => bend(q, warp));
      if (shadeBy) corners(all.filter(([k]) => k !== 'glow').map(([, q]) => q), shadeBy, cell);
      for (const [k, q] of all) { const m = new T.Mesh(q, skins[k]()); m.castShadow = k !== 'glow'; m.receiveShadow = true; g.add(m); }
      return g;
    },
  };
  return K;
}
function fuse(list) {
  const n = list.reduce((s, [g]) => s + (g.index ? g.index.count : g.attributes.position.count), 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), v = V(), nm = new T.Matrix3(); let i = 0;
  for (const [g, m, color] of list) {
    const { position: p, normal: q, uv: u, color: c } = g.attributes, ix = g.index?.array, cnt = ix ? ix.length : p.count, flat = color && typeof color !== 'function' ? lin(color) : null; nm.getNormalMatrix(m);
    for (let j = 0; j < cnt; j++, i++) {
      const s = ix ? ix[j] : j, k = flat || (color ? lin(color(p.getX(s), p.getY(s), p.getZ(s), q.getX(s), q.getY(s), q.getZ(s))) : [c.getX(s), c.getY(s), c.getZ(s)]);
      v.fromBufferAttribute(p, s).applyMatrix4(m).toArray(pos, i * 3); v.fromBufferAttribute(q, s).applyMatrix3(nm).normalize().toArray(nor, i * 3); if (u) { uv[i * 2] = u.getX(s); uv[i * 2 + 1] = u.getY(s); } col[i * 3] = k[0]; col[i * 3 + 1] = k[1]; col[i * 3 + 2] = k[2];
    }
  }
  return geom(pos, nor, uv, col);
}
function geom(pos, nor, uv, col) { const g = new T.BufferGeometry(), f = (a, n) => new T.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n); g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('uv', f(uv, 2)); if (col) g.setAttribute('color', f(col, 3)); return g; }
function bend(g, warp) { // warp(v) moves a point; the light directions follow it
  const p = g.attributes.position, n = g.attributes.normal, o = V(), a = V(), b = V(), c = V(), e = 0.01, q = V(), r = V();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); warp(o.set(x, y, z)); warp(a.set(x + e, y, z)); warp(b.set(x, y + e, z)); warp(c.set(x, y, z + e)); a.sub(o); b.sub(o); c.sub(o);
    q.copy(b).cross(c).multiplyScalar(n.getX(i)).add(r.copy(c).cross(a).multiplyScalar(n.getY(i))).add(r.copy(a).cross(b).multiplyScalar(n.getZ(i))).normalize(); p.setXYZ(i, o.x, o.y, o.z); n.setXYZ(i, q.x, q.y, q.z);
  }
}
// Soft shade where things meet: fill a rough grid with the prop's own surfaces, then let every point look around and see how closed in it is.
function corners(geos, amount, cell) {
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9), v = V(); geos.forEach(g => { g.computeBoundingBox(); lo.min(g.boundingBox.min); hi.max(g.boundingBox.max); });
  const s = hi.clone().sub(lo), c = cell || clamp(Math.max(s.x, s.y, s.z) / 60, 0.05, 0.13), o = lo.subScalar(c * 2), nx = Math.ceil(s.x / c) + 5, ny = Math.ceil(s.y / c) + 5, nz = Math.ceil(s.z / c) + 5, F = new Float32Array(nx * ny * nz);
  const id = (x, y, z) => ((x - o.x) / c | 0) + nx * (((y - o.y) / c | 0) + ny * ((z - o.z) / c | 0));
  for (const g of geos) {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const l = Math.max(Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]), Math.hypot(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]), Math.hypot(p[i + 6] - p[i + 3], p[i + 7] - p[i + 4], p[i + 8] - p[i + 5])), n = Math.max(1, Math.ceil(l / c));
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const u = a / n, w = b / n, t = 1 - u - w; F[id(p[i] * t + p[i + 3] * u + p[i + 6] * w, p[i + 1] * t + p[i + 4] * u + p[i + 7] * w, p[i + 2] * t + p[i + 5] * u + p[i + 8] * w)] = 1; }
    }
  }
  const STEP = [2, 3.4, 5.4, 8.5], KEEP = [0.9, 0.75, 0.5, 0.28], n = V(), t = V(), b = V(), d = V();
  for (const g of geos) {
    const p = g.attributes.position, q = g.attributes.normal, k = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); n.fromBufferAttribute(q, i); t.set(n.y, n.z, n.x).cross(n).normalize(); b.copy(n).cross(t); let shut = 0;
      for (let j = 0; j < 7; j++) {
        if (!j) d.copy(n); else { const a = (j / 6) * TAU; d.copy(n).multiplyScalar(0.75).addScaledVector(t, Math.cos(a)).addScaledVector(b, Math.sin(a)).normalize(); }
        for (let h = 0; h < 4; h++) { const x = v.x + (d.x * STEP[h] + n.x) * c, y = v.y + (d.y * STEP[h] + n.y) * c, z = v.z + (d.z * STEP[h] + n.z) * c; if (y < 0) { shut += KEEP[h] * 0.7; break; } if (x < o.x || y < o.y || z < o.z || x >= hi.x || y >= hi.y || z >= hi.z) break; if (F[id(x, y, z)]) { shut += KEEP[h]; break; } }
      }
      const a = clamp(shut / 7 * 1.25) * amount; k.setXYZ(i, k.getX(i) * (1 - a * 0.84), k.getY(i) * (1 - a), k.getZ(i) * (1 - a * 0.94)); // shade leans warm, never grey
    }
  }
}

/* ---------- pieces ---------- */
// Box with one smooth chamfer: 44 triangles, 12 on low or with r = 0. seg splits the faces so shade and bends have points to work with. up = the grain always runs upright.
function box(w, h, d, r = 0.045, seg = 0, up = false) {
  const D = [w, h, d], H = D.map(v => v / 2), b = LOW ? 0 : Math.min(r, ...H), N = D.map(v => (seg ? Math.max(1, Math.round(v / seg)) : 1)), off = [0, 1, 2].map(() => Math.floor(R() * 5) * 0.4), pos = [], nor = [], uv = [];
  const pt = (P, a, s, k = a) => { const q = [0, 1, 2].filter(i => i !== k), v = up && k !== 1 ? 1 : D[q[0]] > D[q[1]] ? q[0] : q[1], u = q.find(i => i !== v); pos.push(...P); nor.push(a === 0 ? s : 0, a === 1 ? s : 0, a === 2 ? s : 0); uv.push((D[u] < 0.38 ? 0.2 + P[u] * 0.8 : P[u] + H[u]) + off[u], P[v] + off[v]); };
  const P3 = (a, x, u, y, v, z) => { const o = [0, 0, 0]; o[a] = x; o[u] = y; o[v] = z; return o; };
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3, hu = H[u] - b, hv = H[v] - b, ha = H[a] - b;
    for (const s of [-1, 1]) for (let i = 0; i < N[u]; i++) for (let j = 0; j < N[v]; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => P3(a, s * H[a], u, mix(-hu, hu, x / N[u]), v, mix(-hv, hv, y / N[v])));
      for (const k of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pt(q[k], a, s);
    }
    if (b) for (const su of [-1, 1]) for (const sv of [-1, 1]) for (let i = 0; i < N[a]; i++) {
      const x0 = mix(-ha, ha, i / N[a]), x1 = mix(-ha, ha, (i + 1) / N[a]), A = x => [P3(a, x, u, su * H[u], v, sv * hv), u, su, u], B = x => [P3(a, x, u, su * hu, v, sv * H[v]), v, sv, u], q = [A(x0), B(x0), B(x1), A(x1)];
      for (const k of su * sv > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pt(...q[k]);
    }
  }
  if (b) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const q = [[[x * H[0], y * (H[1] - b), z * (H[2] - b)], 0, x, 0], [[x * (H[0] - b), y * H[1], z * (H[2] - b)], 1, y, 0], [[x * (H[0] - b), y * (H[1] - b), z * H[2]], 2, z, 0]]; for (const k of x * y * z > 0 ? [0, 1, 2] : [0, 2, 1]) pt(...q[k]); }
  return geom(pos, nor, uv);
}
// The front half of a soft box, for things fixed to a wall: back at z = 0, front at z = d. 18 triangles, or 10 pillow-shaped ones for stones.
function pad(w, h, d, b = 0.03, pillow = false) {
  const pos = [], nor = [], uv = [], o = Math.floor(R() * 5) * 0.4, tall = h >= w, P = (x, y, z, n) => { pos.push(x, y, z); nor.push(...n); const [a, l] = tall ? [x, y] : [y, x]; uv.push((Math.min(w, h) < 0.38 ? 0.2 + a * 0.8 : a + Math.min(w, h) / 2) + o, l + o * 3); };
  const C = (k, x, y, z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => [a * x, c * y, z])[k % 4], F = [0, 0, 1], S = [[0, -1, 0.15], [1, 0, 0.15], [0, 1, 0.15], [-1, 0, 0.15]], q = (a, b2, c, e) => { for (const t of [a, b2, c, a, c, e]) P(...t[0], t[1]); };
  q(...[0, 1, 2, 3].map(k => [C(k, w / 2 - b, h / 2 - b, d), F])); const z = pillow || LOW ? 0 : d - b;
  for (let k = 0; k < 4; k++) { const a = C(k, w / 2, h / 2, z), c = C(k + 1, w / 2, h / 2, z); q([a, S[k]], [c, S[k]], [C(k + 1, w / 2 - b, h / 2 - b, d), F], [C(k, w / 2 - b, h / 2 - b, d), F]); if (z) q([C(k, w / 2, h / 2, 0), S[k]], [C(k + 1, w / 2, h / 2, 0), S[k]], [c, S[k]], [a, S[k]]); }
  return geom(pos, nor, uv);
}
// Flat wall of any outline facing +z, cut small enough that shade and bends look smooth.
function sheet(pts, holes = [], max = 0.75) {
  const s = new T.Shape(pts.map(p => new T.Vector2(...p))); holes.forEach(h => s.holes.push(new T.Path(h.map(p => new T.Vector2(...p)))));
  const g = new T.ShapeGeometry(s), p = g.attributes.position, todo = [], pos = []; for (let i = 0; i < g.index.count; i += 3) todo.push([0, 1, 2].map(k => [p.getX(g.index.getX(i + k)), p.getY(g.index.getX(i + k))]));
  max *= few(1, 1.7); while (todo.length) { const t = todo.pop(), l = [0, 1, 2].map(k => Math.hypot(t[k][0] - t[(k + 1) % 3][0], t[k][1] - t[(k + 1) % 3][1])), k = l.indexOf(Math.max(...l)); if (l[k] <= max) { pos.push(...t); continue; } const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; todo.push([a, m, c], [m, b, c]); }
  return geom(pos.flatMap(([x, y]) => [x, y, 0]), pos.flatMap(() => [0, 0, 1]), pos.flat());
}
// Things that run from one point to another.
const span = (a, b) => { const p = V(...a), d = V(...b).sub(p); return new T.Matrix4().compose(p.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)); }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const beam = (K, a, b, t, color, r = 0, skin = 'wood') => K.put(skin, box(t, far(a, b), Array.isArray(t) ? t[1] : t, r), color, span(a, b));
const pipe = (K, a, b, r, color, seg = 7, skin = 'shiny') => K.put(skin, cyl(r, r, far(a, b), few(seg, 4), true), color, span(a, b));
const both = g => { const n = g.index ? g.toNonIndexed() : g, a = n.attributes, f = (k, w, s = 1) => { const o = a[k].array, m = o.length / w, out = new Float32Array(o.length * 2); out.set(o); for (let i = 0; i < m; i++) { const j = i - (i % 3) + [0, 2, 1][i % 3]; for (let q = 0; q < w; q++) out[o.length + i * w + q] = o[j * w + q] * s; } return out; }; return geom(f('position', 3), f('normal', 3, -1), f('uv', 2), a.color && f('color', 3)); }; // seen from both sides
// Bent sheet: fn(u, v) -> [x, y, z] for u, v from 0 to 1.
function cloth(nu, nv, fn, color) {
  const pos = [], uv = [], idx = [], col = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv); pos.push(...p); uv.push(p[0], p[1]); if (color) col.push(...lin(color(i / nu, j / nv))); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; idx.push(a, b, c + 1, a, c + 1, c); }
  const g = geom(pos, pos.map(() => 0), uv, color && col); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const tone = (hex, k = 0.1) => { const c = lin(hex), v = 1 + (R() - 0.5) * 2 * k; return [c[0] * v * (1 + (R() - 0.5) * k * 0.5), c[1] * v, c[2] * v * (1 - (R() - 0.5) * k * 0.5)]; }; // the same color, never quite the same twice

/* ---------- roofs ---------- */
// Real shingles, each its own little wedge. Flat: x along the eave, y up the roof, z out of it.
function shingles(w, len, color, { row = 0.44, wide = 0.46, t = 0.09, round = false, vary = 0.13 } = {}) {
  if (LOW) { row *= 1.35; wide *= 1.5; }
  const pos = [], nor = [], uv = [], col = [], rows = Math.max(2, Math.round(len / row)), h = len / rows, n = Math.round(w / wide), cw = w / n, put = (p, m, c, u, v) => { pos.push(...p); nor.push(...m); uv.push(u, v); col.push(...c); };
  for (let i = 0; i < rows; i++) for (let j = -1; j < n; j++) {
    const s = (i % 2) * 0.5 * cw + near(0, cw * 0.05), x0 = Math.max(-w / 2, -w / 2 + j * cw + s) + 0.008, x1 = Math.min(w / 2, -w / 2 + (j + 1) * cw + s) - 0.008; if (x1 - x0 < 0.07) continue;
    const y0 = i * h - 0.05 + near(0, round ? 0.008 : 0.028), top = Math.min(len, y0 + h * 1.32), lift = t * near(1, 0.2), z = y => lift * (1 - (y - y0) / (h * 1.45)) + 0.012, c = tone(color, vary), dark = c.map(v => v * 0.72), m = (x0 + x1) / 2, u0 = Math.floor(R() * 5) * 0.4 + 0.2, v0 = R() * 2;
    const low = round ? few([-1, -0.72, 0, 0.72, 1], [-1, 0, 1]).map(k => [m + ((x1 - x0) / 2) * k, y0 + h * 0.42 * (1 - Math.sqrt(1 - k * k))]) : [[x0, y0 + 0.045], [x0 + 0.045, y0], [x1 - 0.045, y0], [x1, y0 + 0.045]];
    const edge = [[x0, top], ...low, [x1, top]], P = ([x, y]) => [x, y, z(y)], N = ([, y]) => (y < y0 + h * 0.5 ? [0, -0.5, 0.86] : [0, 0, 1]), mid = [m, y0 + h * 0.62];
    for (let k = 0; k < edge.length; k++) { const a = edge[k], b = edge[(k + 1) % edge.length]; for (const q of [mid, a, b]) put(P(q), N(q), c, u0 + (q[0] - m) * 0.8, v0 + q[1]); }
    for (let k = few(0, 1); k < edge.length - few(1, 2); k++) { const a = edge[k], b = edge[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nn = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0.2], A = [a[0], a[1], 0], B = [b[0], b[1], 0]; for (const q of [A, B, P(b), A, P(b), P(a)]) put(q, nn, dark, u0, v0); }
  }
  return geom(pos, nor, uv, col);
}
// One roof plane. The eave's middle is at p = [x, y, z, turn]; it climbs `rise` over `run`. kind 'shake' | 'scale' | 'tin'.
function slope(K, p, w, run, rise, { kind = 'shake', color, trim = PAL.cream, deck = shade(color, 0.6), back = false, rakes = [1, 1], row, wide, thick = 0.13, rust = 0 }) {
  const len = Math.hypot(run, rise), a = Math.atan2(rise, run);
  K.at([p[0], p[1], p[2], p[3] || 0, a - PI / 2], () => {
    K.put('wood', box(w - 0.1, len, thick, 0, 1.4), deck, 0, len / 2, thick / 2);
    if (kind === 'tin') {
      const spots = Array.from({ length: Math.round(rust * w * len) }, () => [near(0, w / 2), len * R() ** 1.6, 0.12 + R() * 0.4]), base = lin(color), rusty = lin('#a8562c');
      K.put('tin', cloth(Math.round(w / few(0.3, 0.6)), Math.round(len / few(0.35, 0.7)), (u, v) => [(u - 0.5) * w, v * (len + 0.06) - 0.06, thick + 0.05], (u, v) => { const x = (u - 0.5) * w, y = v * len, k = Math.max(0, ...spots.map(s => 1 - Math.hypot(x - s[0], (y - s[1]) * 0.45) / s[2])); return base.map((c, i) => mix(c, rusty[i], clamp((k - 0.15) * 2.4) * 0.6)); }), null);
      const n = Math.round(w / 0.62); for (let i = 0; i <= n; i++) K.put('tin', box(0.075, len + 0.08, 0.1, 0.03), tone(color, 0.04), (i / n - 0.5) * (w - 0.08), len / 2 - 0.03, thick + 0.07);
      K.put('tin', box(w, 0.07, 0.09, 0.03), color, 0, -0.05, thick + 0.02);
    } else K.at([0, 0, thick], () => K.put('wood', shingles(w, len, color, { round: kind === 'scale', row: back ? 0.75 : row, wide: back ? 1.1 : wide }), null));
    if (!trim) return;
    for (const s of [0, 1]) if (rakes[s]) K.put('wood', box(0.13, len + 0.1, 0.3, 0.04, 1.3), trim, (s ? 1 : -1) * (w / 2 + 0.02), len / 2 - 0.03, thick * 0.55);
    if (!back) K.put('wood', box(w + 0.1, 0.12, 0.2, 0.04, 1.3), trim, 0, 0, 0);
  });
}
const RIDGE = LOW ? cyl(0.13, 0.17, 1, 5, true) : cyl(0.13, 0.17, 1, 8, true);
function ridge(K, p, w, color, s = 1) { // rounded caps along the top; p = [x, y, z, turn], runs along local x
  const n = Math.round(w / few(0.5, 1)), l = w / n; K.at(p, () => { for (let i = 0; i < n; i++) K.put('wood', RIDGE, tone(color, 0.1), (i + 0.5) * l - w / 2, near(0, 0.012), 0, 0, 0, PI / 2, [s, l * 1.15, s]); });
}
// Two planes and a ridge running along x. p = [x, wall top, z, turn], span = wall depth, over = how far the eaves stick out.
function gable(K, p, w, span, rise, { over = 0.45, cap, even = !!p[3], ...o }) { // even = both sides get the fine shingles
  const k = rise / (span / 2), run = span / 2 + over, rakes = o.rakes || [1, 1], trim = o.trim || PAL.cream;
  K.at(p, () => { slope(K, [0, -over * k, run, 0], w, run, run * k, o); slope(K, [0, -over * k, -run, PI], w, run, run * k, { ...o, back: !even, rakes: rakes.slice().reverse() }); ridge(K, [0, rise + 0.17, 0], w + 0.16, cap || o.color); for (const s of [0, 1]) if (rakes[s]) K.put('wood', box(0.15, 0.34, 0.26, 0.04), trim, (s ? 1 : -1) * (w / 2 + 0.025), rise - 0.03, 0); });
}

/* ---------- walls, windows and doors ---------- */
// House body with gable ends left and right, corner boards and a stone foot. Ridge along x.
function walls(K, [x, z], w, d, y0, h, rise, c, { skin = 'side', trim = PAL.cream, holes = [] } = {}) {
  const side = [[-d / 2, 0], [d / 2, 0], [d / 2, h], [0, h + rise], [-d / 2, h]];
  K.at([x, y0, z], () => {
    K.put(skin, sheet([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], holes), c, 0, 0, d / 2); K.put(skin, sheet([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], [], 1.5), c, 0, 0, -d / 2, PI);
    for (const s of [-1, 1]) { K.put(skin, sheet(side), c, (s * w) / 2, 0, 0, (s * PI) / 2); for (const q of [-1, 1]) K.put('wood', box(0.2, h + 0.05, 0.2, 0.04, 0.7), trim, s * (w / 2 - 0.05), h / 2, q * (d / 2 - 0.05)); }
  });
}
const GLASS = (_, y) => (y > 0.1 ? '#ffc56e' : '#fff3c4'); // lamp light, brighter low down
function win(K, p, w, h, { shutter = null, frame = PAL.cream, curtain = '#ffffff', planter = null, lintel = null, grid = 1 } = {}) { // p = [x, y, z, turn] of the middle, on the wall
  K.at(p, () => {
    const t = 0.13; K.put('glow', sheet([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], [], 0.6), GLASS, 0, 0, 0.012);
    if (curtain) for (const s of [-1, 1]) K.put('paint', cloth(few(6, 3), few(3, 2), (u, v) => { const e = mix(0.46, 0.14, Math.sin(clamp((1 - v) * 1.45) * PI * 0.5) - Math.max(0, 0.3 - v) * 0.8), q = s > 0 ? 1 - u : u, x = -w / 2 + w * e * q; return [s * -x, (v - 0.5) * h, 0.035 + 0.02 * Math.sin(u * PI * 5)]; }), (px, y) => (y > h * 0.42 ? shade(curtain, 0.93) : curtain));
    for (const s of [-1, 1]) K.put('wood', pad(t, h + 0.05, 0.12), frame, (s * (w + t)) / 2, 0, 0); K.put('wood', pad(0.05, h, 0.04, 0.01, true), frame, 0, 0, 0.055);
    K.put('wood', pad(w + t * 2.3, t * 1.15, 0.15), lintel || frame, 0, h / 2 + t / 2, 0); K.put('wood', pad(w + t * 3, t * 0.85, 0.21), frame, 0, -h / 2 - t / 2, 0);
    for (let i = 1; i <= grid; i++) K.put('wood', pad(w, 0.05, 0.04, 0.01, true), frame, 0, -h / 2 + (h * i) / (grid + 1), 0.055);
    if (shutter) for (const s of [-1, 1]) K.at([s * (w / 2 + t + 0.02 + w * 0.2), near(0, 0.012), 0.01, 0, 0, near(0, 0.02)], () => { const sw = w * 0.42; K.put('wood', pad(sw, h + 0.1, 0.06), shutter); for (const q of [-0.32, 0.32]) K.put('wood', pad(sw * 0.94, 0.1, 0.045, 0.02, true), shade(shutter, 1.16), 0, q * h, 0.055); });
    if (planter) K.at([0, -h / 2 - 0.3, 0.2], () => { K.put('wood', box(w + 0.35, 0.26, 0.3, 0.04), planter); flowers(K, w + 0.25, 0.22, 0.14); });
  });
}
const PETALS = [PAL.red, PAL.pink, '#ffd23c', '#ff8a3c', '#ffffff', '#b07cff', '#ff5a8a'];
const BLOOM = (() => { const p = [], n = [], q = 5; for (let i = 0; i < q; i++) { const a = (i / q) * TAU, l = 0.62, f = (r, t, y) => [Math.cos(t) * r, y, Math.sin(t) * r], tip = f(1, a, 0.25), A = f(0.72, a - l * 0.82, 0.18), B = f(0.72, a + l * 0.82, 0.18), O = [0, 0, 0]; p.push(...O, ...tip, ...A, ...O, ...B, ...tip); for (let k = 0; k < 6; k++) n.push(Math.cos(a) * 0.25, 0.94, Math.sin(a) * 0.25); } return geom(p, n, new Array(p.length / 3 * 2).fill(0)); })(), EYE = new T.OctahedronGeometry(0.34, 0);
const LEAF = geom([0, 0, 0, 0, 0.5, 0.1, 0.27, 0.45, 0.18, 0.27, 0.45, 0.18, 0, 0.5, 0.1, 0, 1, 0.3, 0, 0, 0, -0.27, 0.45, 0.18, 0, 0.5, 0.1, -0.27, 0.45, 0.18, 0, 1, 0.3, 0, 0.5, 0.1], Array.from({ length: 12 }, () => [0, 0.35, -0.94]).flat(), new Array(24).fill(0)); // folded, base at the origin; leaned out (rx over 1) its good side is up
const GREENS = ['#4f9a35', '#62b03f', '#7cc242', '#3f8a35'];
function bloom(K, x, y, z, s, color) { K.at([x, y, z, R() * 6, near(0.35, 0.3), near(0, 0.35), s], () => { K.put('paint', BLOOM, color); K.put('paint', EYE, color === '#ffd23c' ? '#b5651d' : '#ffd23c', 0, 0.12, 0); }); }
function leaves(K, x, y, z, s, n, spread = 1) { for (let i = 0; i < n; i++) { const a = R() * TAU; K.put('paint', LEAF, tone(pick(GREENS), 0.12), x + Math.cos(a) * s * 0.2, y, z + Math.sin(a) * s * 0.2, -a + PI / 2, near(1.15, 0.45) * spread, 0, s * near(0.95, 0.25)); } }
function flowers(K, w, y, s, set = PETALS) { const n = Math.round(w / few(0.15, 0.24)); for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * w, z = near(0, 0.07); leaves(K, x, y - 0.12, z, 0.24, few(3, 2)); bloom(K, x + near(0, 0.03), y + near(0.03, 0.05), z + 0.04, s * near(0.85, 0.2), pick(set)); } }
const blobs = new Map();
function clump(seed) { // lumpy ball of leaves
  if (blobs.has(seed)) return blobs.get(seed);
  const r = rng(seed + 40), L = Array.from({ length: 13 }, (_, i) => { const y = 1 - (i / 12) * 1.7, q = Math.sqrt(1 - Math.min(1, y * y)), a = i * 2.4 + r() * 0.8; return V(Math.cos(a) * q, y, Math.sin(a) * q).normalize(); }), g = new T.SphereGeometry(1, few(14, 8), few(9, 5)), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const m = Math.max(...L.map(l => l.dot(v))); v.multiplyScalar(0.74 + 0.38 * Math.sqrt(clamp((m - 0.6) / 0.4))); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const o = uvBox(g); blobs.set(seed, o); return o;
}
function bush(K, x, z, s, { color = '#4f9a35', bloomed = null, y = 0, tall = 0.85 } = {}) {
  const a = lin(shade(color, 0.55)), b = lin(shade(color, 1.45)); K.put('leaf', clump(1 + Math.floor(R() * 4)), (px, py, pz) => { const t = ease(clamp(py * 0.5 + 0.42 + (Math.hypot(px, py, pz) - 0.95) * 0.9)); return a.map((v, i) => mix(v, b[i], t)); }, x, y + s * 0.5 * tall, z, R() * 6, 0, 0, [s, s * tall, s]);
  for (let i = 0; i < few(26, 10); i++) { const t = near(PI / 2, 2), e = -0.1 + R() * 1.5, c = Math.cos(e) * s * 0.93; K.put('paint', LEAF, tone(shade(color, mix(0.75, 1.2, Math.sin(clamp(e)))), 0.14), x + Math.cos(t) * c, y + s * tall * (0.5 + Math.sin(e) * 0.93), z + Math.sin(t) * c, -t + PI / 2 + near(0, 0.6), near(1.55, 0.45), near(0, 0.5), s * near(0.36, 0.08)); }
  if (bloomed) for (let i = 0; i < few(8, 4); i++) { const t = near(PI / 2, 1.5), e = 0.15 + R() * 1.2, c = Math.cos(e) * s * 1.08; K.at([x + Math.cos(t) * c, y + s * tall * (0.5 + Math.sin(e) * 1.08), z + Math.sin(t) * c, -t + PI / 2, PI / 2 - e], () => bloom(K, 0, 0, 0, 0.12, pick(bloomed))); }
}
function door(K, p, w, h, color, { frame = PAL.cream, glass = true } = {}) { // p = the middle of the sill
  K.at(p, () => {
    for (const s of [-1, 1]) K.put('wood', box(0.17, h + 0.1, 0.18, 0.04), frame, s * (w / 2 + 0.08), h / 2, 0.06); K.put('wood', box(w + 0.5, 0.2, 0.24, 0.05), frame, 0, h + 0.1, 0.08);
    K.put('wood', box(w, h, 0.1, 0.03, 0, true), color, 0, h / 2, 0.03); const hi = shade(color, 1.2), top = glass ? h * 0.72 : h * 0.7;
    if (glass) { K.put('glow', sheet([[-w * 0.3, -h * 0.15], [w * 0.3, -h * 0.15], [w * 0.3, h * 0.12], [w * 0.2, h * 0.17], [0, h * 0.19], [-w * 0.2, h * 0.17], [-w * 0.3, h * 0.12]], [], 0.5), GLASS, 0, top, 0.09); K.put('wood', box(0.04, h * 0.33, 0.05, 0), hi, 0, top, 0.1); K.put('wood', box(w * 0.62, 0.04, 0.05, 0), hi, 0, top - 0.02, 0.1); K.put('wood', box(w * 0.74, 0.08, 0.07, 0.02), hi, 0, top - h * 0.17, 0.09); }
    for (const s of [-1, 1]) K.put('wood', pad(w * 0.32, h * 0.36, 0.05, 0.03, true), hi, s * w * 0.21, h * 0.26, 0.08);
    K.put('paint', ball(0.065, 8, 6), '#ffb52e', w * 0.38, h * 0.47, 0.15); K.put('wood', box(w + 0.1, 0.05, 0.4, 0.02), '#a5603a', 0, 0.02, 0.32);
  });
}
function stones(K, x, y, z, w, h, d, { size = 0.34, tint = ['#b9aea2', '#a39a92', '#cbbfae', '#8f8a88', '#c2a98c'], faces = 3 } = {}) { // block of stacked field stones; faces: 1 front only, 3 front and sides
  K.put('paint', box(w - 0.08, h, d - 0.08, 0), '#7d736a', x, y + h / 2, z); size *= few(1, 1.6);
  const rows = Math.max(1, Math.round(h / (size * 0.72))), rh = h / rows, side = (cx, cz, l, ry) => { for (let i = 0; i < rows; i++) { let u = -l / 2 - (i % 2) * size * 0.3; while (u < l / 2 - 0.05) { const sw = Math.min(size * near(1.05, 0.35), l / 2 - u + 0.03), a = Math.max(u, -l / 2 - 0.02), rw = u + sw - a; if (rw > 0.08) K.at([cx, 0, cz, ry], () => K.put('paint', pad(rw - 0.02, rh - 0.015, 0.1, 0.055, true), tone(pick(tint), 0.1), a + rw / 2, y + (i + 0.5) * rh, near(0, 0.018), 0, near(0, 0.04), near(0, 0.03))); u += sw; } } };
  side(x, z + d / 2 - 0.05, w, 0); if (faces > 1) { side(x + w / 2 - 0.05, z, d, PI / 2); side(x - w / 2 + 0.05, z, d, -PI / 2); }
}
function post(K, x, y, z, h, t = 0.2, color = PAL.cream) { K.put('wood', box(t, h, t, 0.035, 0.7), color, x, y + h / 2, z); K.put('wood', box(t * 1.5, t * 0.9, t * 1.5, 0.035), color, x, y + t * 0.45, z); K.put('wood', box(t * 1.55, t * 0.6, t * 1.55, 0), color, x, y + h - t * 0.3, z); }
function railing(K, a, b, y, h, color = PAL.cream, gap = 0.24) { // between two points [x, z]
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / few(gap, gap * 2)); K.at([(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0])], () => { K.put('wood', box(l, 0.1, 0.14, 0.03), color, 0, h, 0); K.put('wood', box(l, 0.07, 0.09, 0.02), color, 0, 0.14, 0); for (let i = 1; i < n; i++) K.put('wood', box(0.06, h - 0.16, 0.06, 0), color, (i / n - 0.5) * l, h / 2 + 0.06, 0); });
}
function steps(K, x, y, z, w, n, color, rise = y / n) { for (let i = 0; i < n; i++) K.put('wood', box(w + i * 0.1, 0.13, 0.42, 0.035), tone(color, 0.06), x, y - rise * (i + 1) + 0.06, z + 0.18 + i * 0.32); K.put('wood', box(w - 0.1, y + 0.5, n * 0.3, 0.02), shade(color, 0.6), x, y / 2 - 0.45, z + 0.05 + n * 0.1); }
function lantern(K, x, y, z, s = 1) { K.at([x, y, z, 0, 0, 0, s], () => { K.put('glow', cyl(0.085, 0.07, 0.17, 6), '#fff3c4'); K.put('paint', cone(0.14, 0.11, 6), '#3a3338', 0, 0.14, 0); K.put('paint', cyl(0.1, 0.1, 0.035, 6), '#3a3338', 0, -0.1, 0); K.put('paint', box(0.03, 0.14, 0.03, 0), '#3a3338', 0, 0.23, 0); }); }
function bulbs(K, pts, sag = 0.16, gap = 0.34) { // string of warm lights hung between points
  for (let i = 0; i < pts.length - 1; i++) { const a = V(...pts[i]), b = V(...pts[i + 1]), l = a.distanceTo(b), n = Math.max(2, Math.round(l / few(gap, gap * 1.8))), f = t => a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0)).toArray(); K.put('paint', tube([f(0), f(0.25), f(0.5), f(0.75), f(1)], 0.014, few(10, 5), 3), '#3a3338'); for (let k = 0; k < n; k++) { const q = f((k + 0.5) / n); K.put('glow', BULB, '#fff2bf', q[0], q[1] - 0.07, q[2]); } }
}
const BULB = new T.SphereGeometry(0.064, 5, 3);
function pot(K, x, y, z, s, set) { K.at([x, y, z, 0, 0, 0, s], () => { K.put('paint', spin([[0, 0], [0.17, 0], [0.24, 0.3], [0.28, 0.3], [0.28, 0.38], [0.2, 0.38], [0.2, 0.33], [0, 0.33]], few(12, 7)), '#cf6f45'); leaves(K, 0, 0.32, 0, 0.36, few(9, 4), 0.9); for (let i = 0; i < few(6, 3); i++) { const a = i * 1.25; bloom(K, Math.cos(a) * 0.17, 0.52 + near(0, 0.06), Math.sin(a) * 0.17, 0.13, pick(set || PETALS)); } }); }
function mailbox(K, x, z, color, ry = 0) { K.at([x, 0, z, ry], () => { K.put('wood', box(0.16, 1.7, 0.16, 0.03), PAL.wood, 0, 0.25, 0); const a = Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * PI) * 0.21, 0.16 + Math.sin((i / 8) * PI) * 0.2]); K.put('paint', slab([[-0.21, 0], [0.21, 0], ...a], 0.66, 0), color, 0, 1.1, 0.05); K.put('paint', slab([[-0.17, 0.03], [0.17, 0.03], ...a.map(q => [q[0] * 0.8, q[1] * 0.92])], 0.04, 0), shade(color, 1.25), 0, 1.1, 0.4); K.put('paint', box(0.03, 0.3, 0.05, 0), PAL.red, 0.24, 1.36, 0.1); K.put('paint', box(0.03, 0.12, 0.17, 0), PAL.red, 0.24, 1.48, 0.04); }); }

// Bends a house: the ridge sags in the middle, the walls spread a touch toward the top.
const wonk = ({ from, top, half, sag = 0.18, flare = 0.02, lean = 0, z0 = 0 }) => v => { const t = clamp((v.y - from) / (top - from)), k = Math.max(0, v.y); v.y -= sag * ease(t) * (1 - clamp((v.x / half) ** 2)); v.x += k * (v.x * flare * 0.33 + lean); v.z += k * (v.z - z0) * flare * 0.33; };
function foot(K, x, z, w, d, y, faces = 3) { K.put('paint', box(w - 0.1, 0.7, d - 0.1, 0), '#5d544c', x, -0.28, z); stones(K, x, 0, z, w, y, d, { size: 0.5, faces }); } // one course of field stone, solid below ground
function stoneStack(K, x, y, z, w, h, d) { stones(K, x, y, z, w, h, d, { size: 0.36 }); K.put('paint', box(w + 0.2, 0.14, d + 0.2, 0.05), '#d8cdbd', x, y + h + 0.05, z); for (const s of [-1, 1]) K.put('paint', spin([[0.06, 0], [0.13, 0], [0.11, 0.26], [0.14, 0.28], [0.14, 0.32], [0.07, 0.32], [0.05, 0.1]], few(8, 6)), '#cf6f45', x + s * w * 0.2, y + h + 0.1, z); }
function dormer(K, p, w, h, depth, wall, roof, o = {}) { // little roof window; p = the middle of its sill at the front
  K.at(p, () => {
    K.put(o.skin || 'side', sheet([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + w * 0.42], [-w / 2, h]]), wall, 0, 0, 0); for (const s of [-1, 1]) { K.put(o.skin || 'side', sheet([[-depth / 2, 0], [depth / 2, 0], [depth / 2, h], [-depth / 2, h]]), wall, (s * w) / 2, 0, -depth / 2, (s * PI) / 2); K.put('wood', box(0.12, h, 0.12, 0.03), PAL.cream, s * (w / 2 - 0.02), h / 2, 0); }
    win(K, [0, h * 0.5 + 0.05, 0], w * 0.52, h * 0.72, { curtain: '#ffffff', ...o.win }); gable(K, [0, h - 0.02, 0.22 - depth / 2, PI / 2], depth + 0.44, w, w * 0.42, { color: roof, over: 0.2, rakes: [1, 0], row: 0.34, wide: 0.36, thick: 0.09, ...o.roof });
  });
}
const STAR = (() => { const p = [], uv = []; for (let i = 0; i < 10; i++) { const f = k => { const a = PI / 2 + (k * PI) / 5, r = k % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }; p.push(0, 0, 0.3, ...f(i), ...f(i + 1)); uv.push(0, 0, 0, 0, 0, 0); } const g = geom(p, p.map(() => 0), uv); g.computeVertexNormals(); return g; })(); // folded tin star, front only

/* ---------- moving parts ---------- */
const live = (o, x = 0, y = 0, z = 0, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; o.userData.live = true; return o; };
function rocker(color) { // porch rocking chair; rocks about its feet
  const K = kit(); for (const s of [-1, 1]) { K.put('wood', cloth(8, 1, (u, v) => { const a = mix(-0.62, 0.62, u); return [v * 0.07, 0.95 - Math.cos(a) * 0.95, Math.sin(a) * 0.95]; }), color, s * 0.3 - 0.035, 0.0, 0); K.put('wood', box(0.07, 0.1, 1.0, 0.02), color, s * 0.3, 0.09, 0); for (const z of [-0.24, 0.26]) K.put('wood', box(0.07, z > 0 ? 0.62 : 0.42, 0.07, 0), color, s * 0.3, z > 0 ? 0.38 : 0.28, z); K.put('wood', box(0.1, 0.06, 0.62, 0.02), color, s * 0.31, 0.71, 0.02); }
  K.put('wood', box(0.66, 0.08, 0.62, 0.03), color, 0, 0.42, 0.02); K.at([0, 0.44, -0.27, 0, -0.24], () => { for (const s of [-1, 1]) K.put('wood', box(0.08, 0.95, 0.07, 0.02), color, s * 0.29, 0.45, 0); for (let i = 0; i < 4; i++) K.put('wood', box(0.09, 0.72, 0.04, 0), color, (i - 1.5) * 0.135, 0.42, 0); K.put('wood', box(0.7, 0.2, 0.08, 0.04), color, 0, 0.88, 0); }); K.put('paint', box(0.54, 0.1, 0.5, 0.045), '#f0705a', 0, 0.5, 0.04);
  return K.build({ shadeBy: 0.4 });
}

/* ---------- farm bits ---------- */
function ladder(K, a, b, w, color, n, skin = 'wood') { const d = V(...b).sub(V(...a)); for (const s of [-1, 1]) beam(K, [a[0] + s * w / 2, a[1], a[2]], [b[0] + s * w / 2, b[1], b[2]], 0.07, color, 0, skin); for (let i = 0; i < n; i++) { const t = (i + 0.6) / n; K.put(skin, box(w, 0.05, 0.05, 0), color, a[0] + d.x * t, a[1] + d.y * t, a[2] + d.z * t); } }
function room(K, w, h, d, color, floor = '#8a6440', skin = 'wood') { // the inside behind an open door; bottom middle of the doorway
  const c = (_, y) => (y > h * 0.7 ? shade(color, 0.75) : color), r = (a, b) => sheet([[-a / 2, 0], [a / 2, 0], [a / 2, b], [-a / 2, b]], [], 0.9);
  K.put('wood', r(w, h), c, 0, 0, -d); for (const s of [-1, 1]) K.put('wood', r(d, h), c, (s * w) / 2, 0, -d / 2, (-s * PI) / 2); K.put(skin, r(w, d), floor, 0, 0.01, 0, 0, -PI / 2); K.put('wood', r(w, d), shade(color, 0.6), 0, h, -d, 0, PI / 2);
}
const BALE = [0.98, 0.5, 0.56];
function bale(K, x, y, z, ry = 0, s = 1, rx = 0) { // square bale; y = its bottom
  K.at([x, y, z, ry, rx, 0, s], () => { const [w, h, d] = BALE; K.put('hay', box(near(w, 0.03), h, d, 0.07), tone('#f7c04c', 0.09), 0, h / 2, 0); for (const q of [-0.25, 0.25]) K.put('paint', box(0.03, h + 0.012, d + 0.012, 0), '#c0532f', q, h / 2, 0); for (let i = 0; i < few(9, 3); i++) { const a = R() * PI; K.put('paint', STRAW, tone('#ffe08a', 0.12), Math.cos(a) * w * 0.47, near(h * 0.55, 0.2), Math.sin(a) * d * 0.5, -a + PI / 2, near(0.9, 0.7), 0, near(0.2, 0.07)); } });
}
const STRAW = both(geom([-0.05, 0, 0, 0.05, 0, 0, 0.02, 1, 0.25], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 0, 0, 0, 0]));
function straw(K, x, y, z, w, d, n, s = 0.3) { for (let i = 0; i < few(n, n / 3); i++) K.put('paint', STRAW, tone(pick([PAL.hay, '#ffe08a', PAL.hayDark]), 0.1), x + near(0, w / 2), y, z + near(0, d / 2), R() * 6, near(0.9, 0.6), 0, s * near(1, 0.3)); }
function heap(K, x, y, z, sx, sy, sz) { // loose hay: a rough low mound buried in straw
  const r = (u, v) => 1 + 0.12 * Math.sin(u * TAU * 3 + 1) + 0.07 * Math.sin(u * TAU * 7 + v * 5), top = (u, v) => Math.cos(clamp(v) * PI * 0.5) ** 0.8 * (1 + 0.13 * Math.sin(u * TAU * 5 + v * 9));
  K.put('hay', uvBox(cloth(few(18, 10), few(5, 3), (u, v) => [Math.cos(u * TAU) * v * sx * r(u, v), top(u, v) * sy, Math.sin(u * TAU) * v * sz * r(u, v)])), (_, py) => (py > sy * 0.45 ? '#f8d66a' : '#d9a03a'), x, y, z);
  for (let i = 0; i < few(60, 18); i++) { const a = R() * TAU, v = Math.sqrt(R()); K.put('paint', STRAW, tone(pick([PAL.hay, '#ffe494', '#e8b548']), 0.1), x + Math.cos(a) * v * sx, y + Math.cos(v * PI * 0.5) * sy, z + Math.sin(a) * v * sz, -a + PI / 2 + near(0, 1), near(0.6 + v * 0.7, 0.4), 0, near(0.26, 0.1)); }
}
const ROUND = (() => { const e = few(20, 12), g = spin([[0, 0.6], [0.16, 0.6], [0.32, 0.6], [0.48, 0.6], [0.62, 0.58], [0.72, 0.5], [0.75, 0.4], [0.75, 0], [0.75, -0.4], [0.72, -0.5], [0.62, -0.58], [0.4, -0.6], [0, -0.6]].reverse(), e); return uvBox(g); })();
const SPIRAL = cloth(few(64, 30), 1, (u, v) => { const a = u * TAU * 4, r = 0.04 + u * 0.6 + v * 0.05; return [Math.cos(a) * r, -Math.max(0, r - 0.5) * 0.22, Math.sin(a) * r]; });
function roundBale(K, x, y, z, ry = 0, s = 1) { // big round bale lying down, the curled end toward local +z
  K.at([x, y + 0.74 * s, z, ry, PI / 2, near(0, 1), s], () => { K.put('hay', ROUND, (px, py) => (Math.abs(py) > 0.45 ? '#ffdf80' : '#efc255')); K.put('paint', SPIRAL, '#b97f28', 0, 0.612, 0); for (const q of [-0.27, 0, 0.27]) K.put('paint', cyl(0.758, 0.758, 0.025, few(20, 12), true), '#fff0c0', 0, q, 0); });
}
function wheelOf(K, r, color, tire = '#4a3a30', spokes = 8) { // wagon wheel in the xy plane
  K.put('wood', ring(r, r * 0.09, few(20, 12), few(6, 4)), tire); for (let i = 0; i < spokes; i++) K.put('wood', box(r * 0.09, r, r * 0.09, 0), color, Math.sin((i / spokes) * TAU) * r * 0.5, Math.cos((i / spokes) * TAU) * r * 0.5, 0, 0, 0, (-i / spokes) * TAU); K.put('wood', cyl(r * 0.18, r * 0.18, r * 0.3, 8), color, 0, 0, 0, 0, PI / 2);
}
const TIRE = (() => { const g = spin([[0.24, -0.1], [0.3, -0.14], [0.42, -0.14], [0.48, -0.09], [0.48, 0.09], [0.42, 0.14], [0.3, 0.14], [0.24, 0.1]], few(18, 10)); return g; })();
function tire(K, x, y, z, s = 1, rx = 0, ry = 0) { K.at([x, y, z, ry, rx, 0, s], () => { K.put('paint', TIRE, (px, py, pz) => (Math.hypot(px, pz) > 0.44 && Math.sin(Math.atan2(pz, px) * 16) > 0.2 ? '#1c1a20' : '#39363f')); K.put('paint', cyl(0.25, 0.25, 0.12, few(12, 8)), '#d8dde2'); }); }
function drum(K, x, z, color, y = 0) { K.put('shiny', spin([[0, 0], [0.3, 0], [0.32, 0.03], [0.3, 0.06], [0.3, 0.3], [0.33, 0.33], [0.3, 0.36], [0.3, 0.6], [0.33, 0.63], [0.3, 0.66], [0.3, 0.9], [0.32, 0.93], [0.29, 0.95], [0.27, 0.92], [0, 0.92]], few(14, 9)), color, x, y, z); }
function bucket(K, x, y, z, color, fill = null) { K.put('shiny', spin([[0, 0.01], [0.13, 0], [0.18, 0.3], [0.2, 0.31], [0.18, 0.33], [0.16, 0.3], [0.12, 0.05]], few(12, 7)), color, x, y, z); if (fill) K.put('paint', cyl(0.165, 0.15, 0.03, 10), fill, x, y + 0.27, z); K.put('paint', ring(0.18, 0.012, 10, 3, PI), '#4a4148', x, y + 0.31, z, 0.4, -0.5); }
function milkCan(K, x, y, z, s = 1) { K.put('shiny', spin([[0, 0], [0.2, 0], [0.21, 0.04], [0.21, 0.42], [0.12, 0.58], [0.12, 0.66], [0.17, 0.68], [0.17, 0.72], [0.08, 0.76], [0, 0.76]], few(12, 8)), '#dfe6ec', x, y, z, 0, 0, 0, s); }
function fork(K, a, b) { beam(K, a, b, 0.05, PAL.woodLight); K.at([span(a, b)], () => { const l = far(a, b) / 2; K.put('paint', box(0.28, 0.035, 0.035, 0), '#565c66', 0, l, 0); for (const q of [-0.13, 0, 0.13]) K.put('paint', box(0.028, 0.32, 0.028, 0), '#8b929c', q, l + 0.16, 0); }); }
function shovel(K, a, b) { beam(K, a, b, 0.05, PAL.woodLight); K.at([span(a, b)], () => K.put('shiny', slab([[-0.13, 0], [0.13, 0], [0.13, 0.22], [0, 0.36], [-0.13, 0.22]], 0.03, 0), '#a9b3bd', 0, far(a, b) / 2, 0)); }
const barrelUv = (g, r, h) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.round(r * 15.7) * 0.4, u.getY(i) * h); return g; };
function hoops(K, r, ys, seg = few(14, 9), color = '#5a5f68') { for (const [y, k] of ys) K.put('shiny', cyl(r * k, r * k, 0.07, seg, true), color, 0, y, 0); }
function keg(K, x, y, z, s = 1, fill = null) { K.at([x, y, z, R() * 6, 0, 0, s], () => { K.put('wood', barrelUv(spin([[0.24, 0], [0.31, 0.2], [0.33, 0.38], [0.31, 0.56], [0.25, 0.76], [0.21, 0.76], [0.2, 0.66], [0, 0.66]], few(14, 9)), 0.33, 0.8), PAL.wood); hoops(K, 0.31, [[0.16, 1], [0.6, 0.98]]); if (fill) fill(K); }); }
function sack(K, x, y, z, ry, color = '#e8d3a4') { K.at([x, y, z, ry, 0, near(0, 0.06)], () => { K.put('paint', box(0.62, 0.22, 0.42, 0.1), color, 0, 0.11, 0); K.put('paint', box(0.26, 0.225, 0.425, 0), PAL.red, 0, 0.11, 0); }); }
const GRASS = (() => { const g = both(LEAF), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; })();
function tufts(K, pts, s = 0.4) { for (const [x, z] of pts) for (let i = 0; i < few(6, 3); i++) K.put('paint', GRASS, tone(pick(['#4f9a35', '#5faa3c', '#74ba48']), 0.1), near(x, 0.1), 0.02, near(z, 0.08), R() * 6, near(0.25, 0.25), 0, [s * 0.45, s * near(1, 0.35), s]); }
function cross(K, w, h, color, frame, face = 'wood') { // barn door: planks, frame and one big X. Middle at the origin, front toward +z
  K.put(face, box(w, h, 0.09, 0, 0.7, true), color); const t = 0.15, z = 0.04; for (const s of [-1, 1]) { K.put('wood', pad(t, h, 0.05), frame, s * (w - t) / 2, 0, z); K.put('wood', pad(w, t, 0.055), frame, 0, s * (h - t) / 2, z); }
  const a = Math.atan2(h - t * 1.6, w - t * 1.6), l = Math.hypot(h - t * 1.7, w - t * 1.7); for (const s of [-1, 1]) K.put('wood', pad(l, t * 0.9, 0.045), frame, 0, 0, z, 0, 0, s * a);
}
function room2(K, red) { // walls of the barn's side shed, open to the front
  const z0 = -1.65, z1 = 1.75, r = (l, a, b) => sheet([[-l / 2, 0], [l / 2, 0], [l / 2, b], [-l / 2, a]]); K.put('wood', r(3.3, 1.62, 1.62), red, 1.62, 0.1, (z0 + z1) / 2, PI / 2); K.put('wood', r(3.3, 1.62, 1.62), shade(red, 0.75), 1.6, 0.1, (z0 + z1) / 2, -PI / 2); K.put('wood', r(1.6, 2.35, 1.62), shade(red, 0.7), 0.8, 0.1, z0 + 0.02); K.put('wood', r(1.6, 1.62, 2.35), red, 0.8, 0.1, z0, PI);
}
function vine(K, pts, set) { // climbing roses along a line of points
  const c = new T.CatmullRomCurve3(pts.map(p => V(...p))), n = few(80, 26); K.put('paint', new T.TubeGeometry(c, 10, 0.035, 4), '#7a5a34');
  for (let i = 0; i < n; i++) { const p = c.getPoint(i / n), w = mix(0.3, 0.16, i / n); p.x += near(0, w); p.y += near(0, 0.1); p.z += near(0.05, 0.06); K.put('paint', LEAF, tone(pick(GREENS), 0.14), p.x, p.y, p.z, near(0, 0.9), near(1.9, 0.5), near(0, 0.8), near(0.27, 0.06)); if (i % 5 === 0) K.at([p.x, p.y, p.z + 0.1, 0, PI / 2 - 0.3], () => bloom(K, 0, 0, 0, 0.13, pick(set))); }
}
const heart = s => { const h = new T.Shape(); h.moveTo(0, -s); h.bezierCurveTo(-s * 1.5, 0, -s * 0.9, s, 0, s * 0.35); h.bezierCurveTo(s * 0.9, s, s * 1.5, 0, 0, -s); return slab(h, 0.06, 0.015); };
function picket(K, a, b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / few(0.27, 0.45)); K.at([(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0])], () => { for (const y of [0.25, 0.56]) K.put('wood', box(l, 0.08, 0.05, 0), '#fffaf0', 0, y, -0.04); for (let i = 0; i <= n; i++) { K.at([(i / n - 0.5) * l, near(0.33, 0.015), 0, 0, 0, near(0, 0.03)], () => { K.put('wood', pad(0.15, 0.95, 0.06, 0.02), '#fffaf0', 0, 0, -0.02); K.put('wood', pad(0.106, 0.106, 0.06, 0.02), '#fffaf0', 0, 0.475, -0.02, 0, 0, PI / 4); }); } }); }
function pumpkin(K, x, y, z, r) { const g = new T.SphereGeometry(1, few(20, 10), few(8, 5)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = 0.9 + 0.12 * Math.abs(Math.cos(a * 5)); p.setXYZ(i, p.getX(i) * q, p.getY(i) * 0.78, p.getZ(i) * q); } g.computeVertexNormals(); K.put('paint', g, (px, py, pz) => (Math.hypot(px, pz) < 0.93 && Math.abs(py) < 0.6 ? '#e8701c' : '#ff9433'), x, y + r * 0.72, z, R() * 6, 0, 0, r); K.put('paint', cyl(0.03, 0.05, 0.14, 5), '#5f8a35', x, y + r * 1.5, z, 0, 0.2, 0.25); }
function sunflowers(K, x, z, n) { for (let i = 0; i < n; i++) { const q = x + near(0, 0.35), w = z + (i / n) * 1.3, h = near(1.55, 0.3); beam(K, [q, -0.1, w], [q, h, w], 0.05, '#5a9a35', 0, 'paint'); for (let j = 0; j < 4; j++) K.put('paint', LEAF, '#5cae38', q, h * (0.25 + j * 0.15), w, j * 2.2, 1.2, 0, 0.36); K.at([q, h, w + 0.04, near(0, 0.35), near(-0.35, 0.12)], () => { for (let j = 0; j < few(12, 7); j++) K.put('paint', PETAL, j % 2 ? '#ffc52e' : '#ffdc4a', 0, 0, 0, 0, 0, (j / few(12, 7)) * TAU, 0.3); K.put('paint', ball(0.13, 9, 6), '#7a4a26', 0, 0, 0.02, 0, 0, 0, [1, 1, 0.5]); }); } }
const PETAL = both(geom([-0.12, 0.3, 0, 0.12, 0.3, 0, 0, 1, 0.12], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 0, 0, 0, 0]));
function logBar(K, a, b, r, color, plain = false, ends = true) { const g = cyl(r, r, far(a, b), few(plain ? 5 : 8, 5), true); K.put('wood', barrelUv(g.clone(), 0.08, 1.4), tone(color, 0.09), span(a, b)); if (ends && !plain) for (const [p, q] of [[a, b], [b, a]]) { const d = V(...p).sub(V(...q)).normalize(), m = new T.Matrix4().compose(V(...p).addScaledVector(d, 0.001), new T.Quaternion().setFromUnitVectors(V(0, 0, 1), d), V(1, 1, 1)); K.put('paint', new T.RingGeometry(0, r, few(8, 5), 2), (x, y) => (Math.hypot(x, y) < r * 0.7 ? '#e0a868' : '#f3cd92'), m); } }
function horns(K, x, y, z) { for (const s of [-1, 1]) K.put('paint', tube([[s * 0.1, 0, 0], [s * 0.36, 0.0, 0.03], [s * 0.62, 0.1, 0.06], [s * 0.76, 0.3, 0.04]], 0.05, few(8, 4), few(6, 4)), (px) => (Math.abs(px) > 0.6 ? '#5a4a42' : '#f2e6cf'), x, y, z); K.put('paint', slab([[-0.17, 0.1], [-0.07, -0.4], [0.07, -0.4], [0.17, 0.1], [0.09, 0.18], [-0.09, 0.18]], 0.14, 0.03), '#fff6e4', x, y - 0.02, z); for (const s of [-1, 1]) K.put('paint', ball(0.035, 6, 5), '#5a4a42', x + s * 0.075, y - 0.02, z + 0.06); }
function boots(K, x, y, z) { for (const s of [0, 1]) K.at([x + s * 0.2, y, z, 0.15 - s * 0.3], () => { K.put('paint', cyl(0.085, 0.07, 0.3, 8), '#9a4f26', 0, 0.2, 0); K.put('paint', box(0.13, 0.11, 0.28, 0.045), '#7f3f1e', 0, 0.06, 0.07); K.put('paint', cyl(0.09, 0.09, 0.04, 8), '#e0a050', 0, 0.35, 0); }); }
const ROOSTER = [[-0.62, 0.1], [-0.78, 0.42], [-0.66, 0.7], [-0.44, 0.78], [-0.3, 0.6], [-0.22, 0.42], [0.05, 0.4], [0.18, 0.62], [0.2, 0.84], [0.28, 0.98], [0.34, 0.9], [0.42, 1.0], [0.48, 0.88], [0.52, 0.8], [0.66, 0.72], [0.52, 0.66], [0.5, 0.52], [0.46, 0.24], [0.26, 0.02], [0.06, -0.06], [0.08, -0.26], [-0.08, -0.26], [-0.08, -0.06], [-0.36, 0.0]];
function vane() { // rooster on an arrow, turned by the wind
  const K = kit(), k = '#3a3338'; K.put('shiny', cyl(0.03, 0.035, 0.7, 6), k, 0, 0.1, 0); K.put('shiny', ball(0.09, 8, 6), PAL.gold, 0, 0.28, 0); K.put('shiny', box(1.25, 0.045, 0.045, 0), k, 0, 0.44, 0); K.put('shiny', slab([[0, -0.13], [0.26, 0], [0, 0.13]], 0.05, 0), PAL.gold, 0.6, 0.44, 0); K.put('shiny', slab([[-0.26, -0.13], [0, -0.06], [0, 0.06], [-0.26, 0.13], [-0.18, 0]], 0.05, 0), PAL.gold, -0.5, 0.44, 0);
  K.put('shiny', slab(ROOSTER, 0.07, 0.012), '#ffbe2c', 0, 0.62, 0, 0, 0, 0, 0.62); for (const p of [[[0.16, 0.78], [0.2, 1.0], [0.29, 0.92], [0.36, 1.06], [0.42, 0.93], [0.52, 0.98], [0.5, 0.78]], [[0.46, 0.6], [0.56, 0.6], [0.54, 0.4], [0.46, 0.44]]]) K.put('shiny', slab(p, 0.09, 0), PAL.red, 0, 0.62, 0, 0, 0, 0, 0.62); return K;
}
function wrench(K, x, y, z, l, color, tilt = 0) { const r = l * 0.17, g = (a0, cy) => Array.from({ length: 11 }, (_, i) => { const a = a0 + (i / 10) * (TAU - 1.3); return [Math.cos(a) * r, cy + Math.sin(a) * r]; }), top = l / 2 - r * 0.6; K.at([x, y, z, 0, 0, tilt], () => { const jaw = [...g(PI / 2 + 0.65, top), [r * 0.3, top + r * 0.1], [-r * 0.3, top + r * 0.1]]; for (const s of [1, -1]) K.put('shiny', slab(jaw, l * 0.09, l * 0.012), color, 0, 0, 0, 0, 0, s > 0 ? 0 : PI); K.put('shiny', box(l * 0.13, l * 0.66, l * 0.08, l * 0.02), color); }); }
function hammer(K, x, y, z, l, tilt = 0, color = '#59606c') { K.at([x, y, z, 0, 0, tilt], () => { K.put('wood', box(l * 0.1, l * 0.86, l * 0.08, l * 0.02), PAL.woodLight, 0, -l * 0.05, 0); K.put('shiny', box(l * 0.36, l * 0.17, l * 0.16, l * 0.03), color, 0, l * 0.38, 0); K.put('shiny', box(l * 0.08, l * 0.21, l * 0.2, l * 0.03), shade(color, 1.2), l * 0.18, l * 0.38, 0); }); }
function hoop(K, x, y, z) { // basketball hoop over the driveway
  K.at([x, y, z], () => { K.put('paint', box(1.15, 0.8, 0.08, 0.04), '#ffffff'); for (const [w, h, a, b] of [[1.0, 0.06, 0, 0.32], [1.0, 0.06, 0, -0.32], [0.06, 0.7, -0.47, 0], [0.06, 0.7, 0.47, 0], [0.42, 0.05, 0, 0.12], [0.42, 0.05, 0, -0.17], [0.05, 0.3, -0.19, -0.02], [0.05, 0.3, 0.19, -0.02]]) K.put('paint', pad(w, h, 0.015, 0.005, true), PAL.barn, a, b, 0.04); K.put('paint', ring(0.23, 0.026, few(16, 9), 5), '#f07f2c', 0, -0.2, 0.3, 0, PI / 2); K.put('paint', box(0.14, 0.06, 0.1, 0), '#f07f2c', 0, -0.2, 0.08); const n = 8; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = (i / n) * TAU, b = a + (s * TAU) / n; beam(K, [Math.cos(a) * 0.225, -0.21, 0.3 + Math.sin(a) * 0.225], [Math.cos(b) * 0.14, -0.55, 0.3 + Math.sin(b) * 0.14], 0.018, '#ffffff', 0, 'paint'); } beam(K, [0, 0.1, -0.05], [0, -0.3, -0.5], 0.09, '#6a6f78', 0, 'paint'); });
}
function gasCan(K, x, y, z) { K.at([x, y, z, 0.4], () => { K.put('shiny', box(0.32, 0.36, 0.2, 0.05), PAL.red, 0, 0.18, 0); K.put('shiny', ring(0.08, 0.022, 9, 4, PI), PAL.red, -0.03, 0.36, 0); K.put('paint', tube([[0.1, 0.34, 0], [0.18, 0.44, 0], [0.27, 0.46, 0]], 0.03, 5, 5), PAL.yellow); }); }
const horseshoe = s => { const o = [], i = []; for (let k = 0; k <= 14; k++) { const a = -PI / 2 + 0.62 + (k / 14) * (TAU - 1.24); o.push([Math.cos(a) * s, Math.sin(a) * s * 1.12]); i.unshift([Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.76]); } return slab([...o, ...i], s * 0.28, s * 0.05); };
const DROP = (() => { const g = new T.IcosahedronGeometry(1, 0); g.setAttribute('normal', g.attributes.position.clone()); return g; })(), berry = (K, x, y, z, s) => K.put('paint', DROP, tone(pick(['#6b2160', '#8a2456', '#4a1c52', '#d23a5c']), 0.1), x, y, z, R() * 6, R(), 0, [s * 0.85, s * 1.15, s * 0.85]);
function basket(K, x, y, z, s) { K.at([x, y, z, 0.3, 0, 0, s], () => { K.put('wood', cloth(few(20, 12), 4, (u, v) => { const r = 0.3 + v * 0.1 + 0.015 * Math.sin(v * 4 * PI); return [Math.cos(u * TAU) * r, v * 0.34, -Math.sin(u * TAU) * r]; }), (px, py, pz) => (Math.sin(Math.atan2(pz, px) * 10) * Math.sin(py * 36) > 0 ? '#e0a860' : '#b5763f')); K.put('wood', ring(0.4, 0.035, few(18, 10), 5), '#d9984f', 0, 0.34, 0, 0, PI / 2); K.put('wood', ring(0.38, 0.03, few(14, 8), 5, PI), '#c98d55', 0, 0.34, 0); K.put('paint', cyl(0.36, 0.3, 0.06, 12), '#4a1a42', 0, 0.28, 0); for (let i = 0; i < few(17, 8); i++) { const a = i * 2.4, r = 0.083 * Math.sqrt(i); berry(K, Math.cos(a) * r, 0.36 + (0.35 - r) * 0.25, Math.sin(a) * r, 0.085); } }); }
function lugWheel(K, r) { K.put('paint', TIRE, '#33303a', 0, 0, 0, 0, PI / 2, 0, [r / 0.48, 1, r / 0.48]); for (let i = 0; i < few(12, 8); i++) { const a = (i / few(12, 8)) * TAU; K.put('paint', box(0.1, 0.07, 0.3, 0), '#26232c', Math.sin(a) * r, Math.cos(a) * r, 0, 0, 0, -a); } K.put('shiny', cyl(r * 0.52, r * 0.52, 0.16, few(12, 8)), '#e9573f', 0, 0, 0, 0, PI / 2); K.put('shiny', cyl(r * 0.2, r * 0.2, 0.24, 8), '#ffcf33', 0, 0, 0, 0, PI / 2); }
function sprays(stops, y) { // see-through fans of water under every nozzle
  const pos = [], n = few(10, 6); for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const x = mix(stops[i], stops[i + 1], (k + 0.5) / 4); for (let j = 0; j < n; j++) { const a = (j / n) * TAU, b = ((j + 0.55) / n) * TAU; pos.push(x, y, 0.1, x + Math.cos(a) * 0.85, 0.12, 0.1 + Math.sin(a) * 0.85, x + Math.cos(b) * 0.85, 0.12, 0.1 + Math.sin(b) * 0.85); } }
  return geom(pos, pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), new Array((pos.length / 3) * 2).fill(0));
}

/* ---------- the props ---------- */
const WET = tex(256, 256, g => { g.fillStyle = '#d5f3fb'; g.fillRect(0, 0, 256, 256); const r = rng(4); g.lineCap = 'round'; for (const [w, a] of [[9, 0.28], [4, 0.75]]) { g.lineWidth = w; g.strokeStyle = `rgba(255,255,255,${a})`; const q = rng(8); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + q() * 22, y = j * 64 + q() * 22, s = 24 + q() * 9; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.beginPath(); for (let k = 0; k <= 7; k++) { const t = (k / 7) * TAU, R1 = s * (1 + 0.28 * Math.sin(k * 2.7 + i + j * 2)); g[k ? 'lineTo' : 'moveTo'](x + 32 + ox + Math.cos(t) * R1, y + 32 + oy + Math.sin(t) * R1); } g.closePath(); g.lineJoin = 'round'; g.stroke(); } } } }, { repeat: 0.55 }); // light dancing on the pool
const KINDS = {
  home() { // the big white farmhouse: L-shaped, blue roof, long porch, red door
    const K = kit(), roof = '#3f7fae', wall = '#fffdf6', blue = '#2f6f9f', y = 0.45, h = 2.2, deck = '#c98d55', chair = live(rocker('#e9573f'), 2.55, y + 0.03, 1.05, -0.3);
    K.at([0, 0, -0.45], () => {
      foot(K, 0, -0.6, 7.1, 3.5, y); foot(K, -2.35, 1.0, 2.5, 1.7, y);
      walls(K, [0, -0.6], 7, 3.4, y, h, 1.95, wall);
      K.at([-2.35, y, 0.95], () => { // wing in front on the left, its gable toward you
        K.put('side', sheet([[-1.2, 0], [1.2, 0], [1.2, h], [0, h + 1.3], [-1.2, h]]), wall, 0, 0, 0.85);
        for (const s of [-1, 1]) { K.put('side', sheet([[-0.9, 0], [0.9, 0], [0.9, h], [-0.9, h]]), wall, s * 1.2, 0, -0.02, (s * PI) / 2); K.put('wood', box(0.2, h + 0.05, 0.2, 0.04, 0.7), PAL.cream, s * 1.15, h / 2, 0.8); }
        win(K, [0, 1.15, 0.85], 1.15, 1.15, { shutter: blue, curtain: '#cfe6f5', planter: blue }); K.put('paint', STAR, '#d8453a', 0, h + 0.5, 0.92, 0, 0, 0, 0.3);
      });
      gable(K, [0, y + h, -0.6], 7.7, 3.4, 1.95, { color: roof, over: 0.42 });
      gable(K, [-2.35, y + h + 0.02, 0.7, PI / 2], 2.7, 2.4, 1.3, { color: roof, over: 0.36, rakes: [1, 0], row: 0.48, wide: 0.5 });
      dormer(K, [1.35, y + h + 0.62, 0.66], 1.15, 0.75, 1.5, wall, roof);
      stoneStack(K, 2.75, 2.9, -1.0, 0.75, 2.45, 0.7);
      // porch
      K.put('wood', box(4.75, 0.16, 1.6, 0.04, 0.8), deck, 1.32, y - 0.06, 1.8); K.put('wood', box(4.6, 0.9, 1.45, 0.02), '#6f4a30', 1.32, -0.16, 1.8); foot(K, 1.32, 1.8, 4.6, 1.5, y - 0.14);
      slope(K, [1.34, y + h - 0.2, 2.6], 4.95, 1.45, 0.42, { color: '#5b9cc6' });
      for (const x of [-0.85, 0.95, 2.3, 3.55]) post(K, x, y, 2.42, 2.04, 0.17);
      railing(K, [0.98, 2.45], [2.28, 2.45], y, 0.62); railing(K, [2.32, 2.45], [3.52, 2.45], y, 0.62); railing(K, [3.58, 2.4], [3.58, 1.2], y, 0.62);
      steps(K, 0.05, y, 2.55, 1.45, 2, deck);
      door(K, [0.05, y, 1.1], 0.92, 1.72, PAL.barn); lantern(K, 0.86, y + 1.45, 1.22);
      win(K, [2.2, y + 1.12, 1.1], 1.25, 0.95, { shutter: blue, curtain: '#ffffff' }); win(K, [3.5, y + 1.15, -0.6, PI / 2], 0.9, 1, { shutter: blue });
      bulbs(K, [[-0.85, y + 1.86, 2.6], [0.95, y + 1.86, 2.6], [2.3, y + 1.86, 2.6], [3.55, y + 1.86, 2.6]], 0.13);
      pot(K, -0.62, y, 2.15, 0.85); pot(K, 1.75, y, 1.5, 0.8);
      bush(K, -3.55, 1.6, 0.5, { bloomed: [PAL.pink, '#ffffff'] }); bush(K, -2.9, 2.15, 0.36, { color: '#62b03f' }); bush(K, -1.55, 2.2, 0.42, { bloomed: ['#ffd23c', '#ffffff'] }); bush(K, 3.75, 2.75, 0.42, { bloomed: [PAL.pink, PAL.red] }); bush(K, 1.6, 2.85, 0.38, { bloomed: ['#b07cff', '#ffffff'] });
      mailbox(K, -3.9, 3.0, blue, 0.15);
    });
    return { K, parts: [chair], warp: wonk({ from: 2.6, top: 4.9, half: 3.9, sag: 0.34, flare: 0.03, lean: 0.008 }), update: t => { chair.rotation.x = Math.sin(t * 1.7) * 0.11; } };
  },
  nanny() { // storybook cottage: pink walls, plum fish-scale roof, flowers everywhere
    const K = kit(), roof = '#9a5fc0', wall = '#ffcfd8', mint = '#35b59a', y = 0.36, h = 2.0, o = { kind: 'scale', color: roof, trim: '#fffaf0', row: 0.38, wide: 0.44 };
    foot(K, -0.95, -0.3, 3.7, 3.7, y); foot(K, 1.75, -0.45, 2.3, 2.7, y);
    K.at([-0.95, 0, -0.3, PI / 2], () => walls(K, [0, 0], 3.6, 3.6, y, h, 2.15, wall, { trim: '#fffaf0' }));
    walls(K, [1.75, -0.4], 2.2, 2.5, y, h - 0.2, 1.35, wall, { trim: '#fffaf0' });
    gable(K, [-0.95, y + h, -0.3, PI / 2], 4.5, 3.6, 2.15, o);
    gable(K, [1.5, y + h - 0.2, -0.4], 3.1, 2.5, 1.35, { ...o, over: 0.34, rakes: [0, 1] });
    win(K, [-0.95, y + 1.12, 1.5], 1.5, 1.12, { frame: '#fffaf0', shutter: mint, curtain: '#fff0f4', planter: '#fffaf0', grid: 1 });
    K.at([-0.95, y + h + 0.78, 1.51], () => { K.put('glow', new T.CircleGeometry(0.34, few(18, 10)), '#ffe09c', 0, 0, 0.012); K.put('paint', ring(0.36, 0.075, few(20, 12), few(6, 4)), '#fffaf0', 0, 0, 0.03); for (const q of [0, 1]) K.put('wood', pad(0.05, 0.7, 0.04, 0.01, true), '#fffaf0', 0, 0, 0.03, 0, 0, (q * PI) / 2); });
    door(K, [1.75, y, 0.85], 0.88, 1.62, mint, { frame: '#fffaf0' });
    // little hood over the front step
    gable(K, [1.75, y + 1.92, 1.35, PI / 2], 1.25, 1.5, 0.62, { ...o, rakes: [1, 0], over: 0.22, row: 0.3, wide: 0.32, thick: 0.09 }); for (const s of [-1, 1]) post(K, 1.75 + s * 0.72, y - 0.12, 1.78, 2.05, 0.13, '#fffaf0'); K.put('paint', heart(0.2), PAL.red, 1.75, y + 2.13, 1.97);
    K.put('wood', box(1.9, 0.14, 1.3, 0.04), '#d9a066', 1.75, y - 0.07, 1.35); K.put('wood', box(1.75, 0.8, 1.2, 0), '#8c6442', 1.75, -0.1, 1.3); steps(K, 1.75, y, 1.85, 1.3, 1, '#d9a066', 0.18); lantern(K, 2.38, y + 1.35, 0.98, 0.9);
    win(K, [2.85, y + 1.05, -0.45, PI / 2], 0.9, 0.9, { frame: '#fffaf0', shutter: mint, planter: '#fffaf0' }); win(K, [-2.75, y + 1.05, -0.3, -PI / 2], 0.9, 0.9, { frame: '#fffaf0', shutter: mint });
    stoneStack(K, 2.2, 2.6, -1.0, 0.62, 1.7, 0.6);
    // climbing roses on the corner, beds and a bit of picket fence
    vine(K, [[-2.78, 0, 1.55], [-2.68, 1.1, 1.6], [-2.82, 2.1, 1.56], [-2.3, 2.75, 1.66], [-1.75, 3.35, 1.68]], [PAL.pink, '#ff8fb8', '#ffffff']);
    bush(K, -1.6, 2.0, 0.36, { bloomed: ['#ffd23c', '#ffffff'] }); bush(K, -0.2, 2.02, 0.4, { bloomed: ['#b07cff', PAL.pink] }); bush(K, 2.95, 1.35, 0.38, { bloomed: [PAL.red, '#ffffff'] });
    picket(K, [-2.95, 2.55], [0.55, 2.55]); pot(K, 1.13, y, 1.6, 0.72, [PAL.red, '#ffffff']);
    mailbox(K, 3.05, 2.4, mint, -0.15);
    return { K, warp: v => { wonk({ from: 2.4, top: 4.6, half: 3.2, sag: 0.05, flare: 0.04, lean: 0.012 })(v); const e = Math.max(0, Math.abs(v.x + 0.95) - 1.7); if (v.y > 1.9 && v.x < 1.2) v.y += e * e * 0.75; } };
  },
  concon() { // sunny yellow bungalow with a wide shady porch, a porch swing and prize pumpkins
    const K = kit(), roof = '#b5603a', wall = '#ffd25e', green = '#2f8a58', y = 0.42, h = 2.15, deck = '#d9a066', S = kit();
    K.at([0, 0, -0.35], () => {
      foot(K, 0, -0.65, 5.4, 3.1, y); walls(K, [0, -0.65], 5.3, 3.0, y, h, 1.75, wall);
      gable(K, [0, y + h, -0.65], 6.1, 3.0, 1.75, { color: roof, over: 0.4 });
      // front porch under its own roof with a wide gable in the middle
      K.put('wood', box(5.3, 0.16, 1.5, 0.04, 0.8), deck, 0, y - 0.06, 1.55); K.put('wood', box(5.1, 0.9, 1.35, 0), '#6f4a30', 0, -0.16, 1.55);
      slope(K, [0, y + h - 0.12, 2.5], 5.7, 1.6, 0.52, { color: shade(roof, 1.16) });
      dormer(K, [0, y + h + 0.46, 0.86], 2.3, 0.72, 1.7, wall, roof, { win: { grid: 0 }, roof: { row: 0.4, wide: 0.42, over: 0.32 } });
      for (const x of [-2.45, -0.75, 0.75, 2.45]) { stones(K, x, 0, 2.2, 0.5, y + 0.62, 0.5, { size: 0.26 }); K.put('wood', box(0.6, 0.1, 0.6, 0.03), PAL.cream, x, y + 0.64, 2.2); beam(K, [x, y + 0.66, 2.2], [x, y + h - 0.12, 2.2], 0.24, PAL.cream, 0.03); K.put('wood', box(0.4, 0.12, 0.4, 0.03), PAL.cream, x, y + h - 0.1, 2.2); }
      railing(K, [0.95, 2.2], [2.25, 2.2], y, 0.58); railing(K, [-2.25, 2.2], [-0.95, 2.2], y, 0.58); steps(K, 0, y, 2.25, 1.35, 2, deck);
      door(K, [0, y, 0.85], 0.95, 1.7, green); for (const s of [-1, 1]) lantern(K, s * 0.82, y + 1.4, 0.97);
      win(K, [1.75, y + 1.12, 0.85], 1.15, 0.95, { shutter: green, curtain: '#fff3d0' }); win(K, [-1.75, y + 1.12, 0.85], 1.15, 0.95, { shutter: green, curtain: '#fff3d0' });
      win(K, [2.65, y + 1.12, -0.6, PI / 2], 0.9, 1, { shutter: green }); win(K, [-2.65, y + 1.12, -0.6, -PI / 2], 0.9, 1, { shutter: green });
      stoneStack(K, -1.9, 2.7, -1.15, 0.7, 2.05, 0.65);
      S.put('wood', box(1.05, 0.07, 0.46, 0.02), green, 0, -1.25, 0); S.put('wood', box(1.05, 0.12, 0.05, 0.02), green, 0, -0.78, -0.27); for (let i = 0; i < 6; i++) S.put('wood', box(0.09, 0.45, 0.04, 0), green, (i - 2.5) * 0.18, -1.0, -0.25); for (const s of [-1, 1]) { S.put('wood', box(0.06, 0.06, 0.48, 0), green, s * 0.5, -0.96, 0); for (const z of [-0.22, 0.22]) beam(S, [s * 0.5, -1.22, z], [s * 0.5, 0, 0], 0.025, '#6a6f78'); } S.put('wood', box(0.36, 0.3, 0.12, 0.05), PAL.red, -0.28, -1.05, -0.12, 0, -0.2);
      for (const [x, z, r] of [[-1.05, 2.72, 0.26], [-1.45, 2.85, 0.19], [1.12, 2.78, 0.22]]) pumpkin(K, x, 0, z, r);
      bush(K, -2.35, 2.75, 0.4, { bloomed: ['#ff8a3c', '#ffd23c'] }); bush(K, 1.75, 2.8, 0.38, { bloomed: ['#ffd23c', '#ffffff'] }); bush(K, 2.5, 2.75, 0.44, { color: '#62b03f' });
      sunflowers(K, -3.0, 0.9, 5); keg(K, 3.05, 0, 1.3, 1, k => { k.put('paint', cyl(0.27, 0.27, 0.03, 10), '#4f8fc0', 0, 0.68, 0); });
      mailbox(K, 3.0, 3.0, green, -0.1);
    });
    const swing = live(S.build({ shadeBy: 0.4 }), 1.62, y + 1.78, 1.15);
    return { K, parts: [swing], warp: wonk({ from: 2.5, top: 4.5, half: 3.1, sag: 0.3, flare: 0.035, lean: -0.008 }), update: t => { swing.rotation.x = Math.sin(t * 1.5) * 0.09; } };
  },
  hehe() { // log cabin: red tin roof, stone chimney, wagon wheel, boots by the door
    const K = kit(), log = '#c8823f', roof = '#c9483a', y = 0.36, h = 2.2, trim = '#8a5630';
    K.at([0, 0, -0.35], () => {
      foot(K, 0, -0.55, 5.8, 3.3, y);
      const n = 8, lh = h / n; for (let i = 0; i < n; i++) { const ly = y + (i + 0.5) * lh, r = lh * 0.56, o = (i % 2) * 0.12; for (const z of [1.05, -2.15]) logBar(K, [-2.95 - o, ly, z], [2.95 + o, ly, z], r, log, z < 0); if (i < n - 1) for (const x of [-2.75, 2.75]) logBar(K, [x, ly + lh * 0.5, -2.35], [x, ly + lh * 0.5, 1.28], r, log); }
      for (const s of [-1, 1]) K.at([s * 2.72, y + h, -0.55, (s * PI) / 2], () => K.put('wood', sheet([[-1.6, 0], [1.6, 0], [0, 1.7]]), log, 0, 0, 0.05));
      gable(K, [0, y + h, -0.55], 6.6, 3.2, 1.7, { kind: 'tin', color: roof, over: 0.45, trim, cap: shade(roof, 0.85), rust: 0 });
      // porch
      K.put('wood', box(4.3, 0.15, 1.45, 0.04, 0.8), '#a86f3e', 0.7, y - 0.06, 1.75); K.put('wood', box(4.15, 0.85, 1.3, 0), '#5c3f2a', 0.7, -0.14, 1.75);
      gable(K, [0.7, y + h - 0.02, 1.5, PI / 2], 2.75, 4.1, 1.15, { kind: 'tin', color: shade(roof, 1.1), trim, rakes: [1, 0], over: 0.32, cap: shade(roof, 0.95) });
      logBar(K, [-1.35, y + h - 0.02, 2.4], [2.75, y + h - 0.02, 2.4], 0.14, '#dba05e'); logBar(K, [0.7, y + h, 2.4], [0.7, y + h + 1.0, 2.4], 0.11, '#c98d55', false, false); for (const s of [-1, 1]) logBar(K, [0.7 + s * 1.35, y + h, 2.4], [0.7 + s * 0.45, y + h + 0.8, 2.4], 0.09, '#c98d55', false, false);
      for (const x of [-1.2, 0.35, 2.6]) { logBar(K, [x, y - 0.2, 2.35], [x, y + 2.06, 2.35], 0.13, '#dba05e'); for (const s of [-1, 1]) beam(K, [x + s * 0.4, y + 2.0, 2.35], [x, y + 1.6, 2.35], 0.09, '#c98d55'); }
      railing(K, [0.45, 2.35], [2.5, 2.35], y, 0.6, '#c98d55', 0.32); steps(K, -0.42, y, 2.4, 1.3, 2, '#a86f3e');
      door(K, [-0.42, y, 1.2], 0.95, 1.72, '#2f6f8f', { frame: trim }); lantern(K, 0.32, y + 1.45, 1.3, 1.1);
      win(K, [1.6, y + 1.15, 1.22], 1.25, 0.95, { frame: trim, shutter: '#2f6f8f', curtain: '#f5d9a8' }); win(K, [-1.95, y + 1.15, 1.22], 0.95, 1.0, { frame: trim, shutter: '#2f6f8f', curtain: '#f5d9a8', planter: trim });
      win(K, [2.92, y + 1.2, -0.55, PI / 2], 0.95, 0.95, { frame: trim, shutter: '#2f6f8f' });
      // big outside chimney on the left
      stones(K, -3.15, 0, -0.75, 0.75, 2.4, 1.35, { size: 0.42 }); stoneStack(K, -3.1, 2.3, -0.75, 0.62, 2.3, 0.85);
      horns(K, 0.7, y + h + 1.02, 2.98);
      K.at([2.95, 0.5, 2.55, 0.35, -0.2], () => wheelOf(K, 0.52, '#d9a066')); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) logBar(K, [-2.5 + (i + r / 2) * 0.27, 0.13 + r * 0.23, 1.3], [-2.5 + (i + r / 2) * 0.27, 0.13 + r * 0.23, 1.95], 0.13, '#b5763f', false, true);
      boots(K, 0.38, y + 0.02, 1.55); keg(K, 2.35, y, 1.5, 0.85); milkCan(K, -1.4, 0, 2.75, 0.95);
      bush(K, 0.9, 2.95, 0.36, { bloomed: [PAL.red, '#ffd23c'] }); bush(K, 1.85, 2.95, 0.42, { color: '#62b03f' }); bush(K, -3.2, 1.9, 0.42, { bloomed: ['#ffffff', '#ffd23c'] });
      mailbox(K, -2.6, 3.15, '#2f6f8f', 0.1);
    });
    return { K, warp: wonk({ from: 2.5, top: 4.4, half: 3.3, sag: 0.34, flare: 0.025, lean: 0.01 }) };
  },
  barn() { // the star of the farm: big red gambrel barn, loft full of hay, open doors, side shed, cupola and weather vane
    const K = kit(), red = PAL.barn, cream = PAL.cream, y = 0.22, h = 2.25, w = 4.8, cx = -0.75, zf = 1.9, d = 4.3, zc = zf - d / 2, roof = '#6d7f95', o = { color: roof, row: 0.46, wide: 0.46, vary: 0.16, thick: 0.15 }, kx = 1.62, ky = h + 1.35, top = h + 2.2;
    const out = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [kx, ky], [0, top], [-kx, ky], [-w / 2, h]], hole = (a, b, c) => [[-a / 2, b], [-a / 2, c], [a / 2, c], [a / 2, b]];
    foot(K, cx, zc, w + 0.1, d + 0.1, y);
    K.at([cx, y, zf], () => {
      K.put('wood', sheet(out, [hole(2.2, 0.0001, 1.95), hole(1.5, 2.62, 3.55)]), red);
      room(K, 2.2, 1.95, 1.7, '#8a4a30'); K.at([0, 2.62, 0], () => room(K, 1.5, 0.93, 1.0, '#9a5a38'));
      for (const s of [-1, 1]) { K.at([s * 1.12, 0.98, 0.05, -s * 0.42], () => K.at([s * 0.53, 0, 0], () => cross(K, 1.05, 1.9, shade(red, 1.05), cream))); K.at([s * 0.77, 3.08, 0.05, -s * 0.5], () => K.at([s * 0.33, 0, 0], () => cross(K, 0.66, 0.92, shade(red, 1.05), cream))); K.put('wood', box(0.2, h, 0.2, 0.04, 0.8), cream, s * (w / 2 - 0.05), h / 2, -0.05); K.put('wood', pad(0.15, 1.95, 0.1), cream, s * 1.17, 0.98, 0); K.put('wood', pad(0.13, 0.96, 0.1), cream, s * 0.81, 3.08, 0); }
      K.put('wood', pad(2.6, 0.19, 0.14), cream, 0, 2.05, 0); K.put('wood', pad(w - 0.1, 0.13, 0.09), cream, 0, h + 0.08, 0); K.put('wood', pad(1.85, 0.15, 0.13), cream, 0, 3.62, 0); K.put('wood', pad(1.85, 0.15, 0.18), cream, 0, 2.55, 0);
      K.put('shiny', STAR, (px, py) => (Math.sin(Math.atan2(py, px) * 5 - PI / 2 + 0.01) > 0 ? '#ffd84a' : '#f5b01e'), 0, top + 0.12, 1.04, 0, -0.2, 0, 0.66);
      // hay in the loft and behind the doors
      bale(K, -0.35, 2.64, -0.35, 0.1); bale(K, 0.42, 2.64, -0.5, -0.2); bale(K, 0.05, 3.1, -0.55, 0.05, 0.9); heap(K, 0, 2.62, -0.02, 0.7, 0.34, 0.28); for (let i = 0; i < few(34, 14); i++) K.put('paint', STRAW, tone(pick([PAL.hay, '#ffe494', '#e8b548']), 0.12), near(0, 0.68), 2.64, 0.17, near(0, 0.5), near(2.6, 0.45), 0, near(0.3, 0.1));
      bale(K, -0.6, 0, -1.2, 0.05); bale(K, 0.5, 0, -1.25, -0.08); bale(K, -0.1, 0.5, -1.25, 0.1); bale(K, 0.75, 0, -0.55, 0.9); heap(K, -0.55, 0.02, -0.5, 0.5, 0.38, 0.45); lantern(K, 0, 1.6, -0.4, 1.3); straw(K, 0, 0.02, 0.3, 1.8, 0.5, 18, 0.2);
      for (const s of [-1, 1]) { lantern(K, s * 1.78, 2.02, 0.3, 1.2); K.put('paint', box(0.04, 0.04, 0.34, 0), '#3a3338', s * 1.78, 2.4, 0.15); }
      K.put('wood', box(0.17, 0.17, 1.15, 0.03), '#8a5630', 0, top - 0.34, 0.45);
    });
    for (const s of [-1, 1]) K.put('wood', sheet([[-d / 2, 0], [d / 2, 0], [d / 2, h], [-d / 2, h]]), red, cx + (s * w) / 2, y, zc, (s * PI) / 2); K.put('wood', sheet(out), red, cx, y, zf - d, PI);
    win(K, [cx - w / 2, y + 1.3, zc, -PI / 2], 0.8, 0.8, { curtain: null, frame: cream });
    for (const s of [-1, 1]) { const over = 0.42, k = (ky - h) / (w / 2 - kx); slope(K, [cx + s * (w / 2 + over), y + h - over * k * 0.72, zc, (s * PI) / 2], d + 0.95, w / 2 + over - kx, ky - h + over * k * 0.72 + 0.03, { ...o, trim: cream }); slope(K, [cx + s * (kx + 0.12), y + ky - 0.06, zc, (s * PI) / 2], d + 1.0, kx + 0.12, top - ky + 0.06, { ...o, color: shade(roof, 1.1), trim: cream }); }
    ridge(K, [cx, y + top + 0.19, zc, PI / 2], d + 1.1, shade(roof, 0.9), 1.05);
    // cupola
    K.at([cx, y + top + 0.12, zc - 0.1], () => { K.put('wood', box(0.86, 0.75, 0.86, 0.03, 0.5, true), red, 0, 0.3, 0); for (const a of [0, 1, 3]) K.at([0, 0.34, 0, (a * PI) / 2], () => { K.put('paint', sheet([[-0.22, -0.2], [0.22, -0.2], [0.22, 0.2], [-0.22, 0.2]]), '#4a2a22', 0, 0, 0.436); for (let i = 0; i < 4; i++) K.put('wood', pad(0.46, 0.07, 0.05, 0.02, true), cream, 0, -0.15 + i * 0.1, 0.44); }); for (const a of [-1, 1]) for (const b of [-1, 1]) K.put('wood', box(0.11, 0.8, 0.11, 0.025), cream, a * 0.42, 0.32, b * 0.42); K.put('paint', cone(0.86, 0.62, 4), (px, py) => (py < -0.2 ? shade(roof, 0.8) : shade(roof, 1.12)), 0, 1.02, 0, PI / 4); K.put('wood', box(1.12, 0.09, 1.12, 0.03), cream, 0, 0.72, 0); });
    // side shed with stacked hay
    K.at([1.65, 0, 0], () => {
      K.put('wood', box(1.75, 0.5, 3.4, 0, 0.8), '#a5784c', 0.8, -0.13, zc + 0.2); room2(K, red);
      slope(K, [1.98, 1.62, zc + 0.2, PI / 2], 3.95, 2.0, 0.85, { ...o, color: shade(roof, 1.18), rakes: [1, 1] });
      for (const z of [zc + 1.95, zc + 0.3]) post(K, 1.6, 0.1, z, 1.62, 0.17, cream);
      for (const [x, by, z, r] of [[0.52, 0.12, 0.85, 0.05], [1.2, 0.12, 0.2, 1.6], [0.5, 0.62, 0.8, -0.06], [0.5, 1.12, 0.72, 0.08], [0.55, 0.12, 0.1, 0]]) bale(K, x, by, z, r); 
    });
    // bits around the door
    keg(K, -3.35, 0, 2.15, 1.05, k => k.put('paint', cyl(0.24, 0.24, 0.03, 10), '#4f9fd0', 0, 0.66, 0)); milkCan(K, 1.62, 0, 2.6); milkCan(K, 1.95, 0, 2.35, 0.85); bale(K, -2.55, 0, 2.62, 0.25); bucket(K, -1.95, 0, 2.95, '#d8dfe6', PAL.hay); fork(K, [-3.0, 0, 2.55], [-3.02, 1.35, 1.98]); K.at([2.75, 0.5, 2.05, 0.2, -0.22], () => wheelOf(K, 0.48, '#d9a066'));
    const V1 = vane(), v1 = live(V1.build({ shadeBy: 0 }), cx, y + top + 1.41, zc - 0.1); tufts(K, [[-3.6, 1.7], [-3.4, 2.7], [2.4, 2.4], [3.3, 1.9]]);
    return { K, parts: [v1], warp: v => { const t = clamp((v.y - 2.6) / 2.4), f = ease(clamp((v.z - 2.02) / 0.35)); v.y -= 0.2 * t * (1 - clamp((v.z + 0.25) / 2.6, -1, 1) ** 2); v.z += f * 0.42 * clamp((v.y - 3.75) / 0.9); const k = Math.max(0, v.y); if (v.x < 1.7) v.x += (v.x - cx) * Math.sin(clamp(k / 3.6) * PI) * 0.035; }, update: t => { v1.rotation.y = 0.5 + Math.sin(t * 0.5) * 0.5 + Math.sin(t * 1.3) * 0.16; } };
  },
  garage() { // open two-bay carport beside the house, same blue roof, tools along the back wall
    const K = kit(), roof = '#3f7fae', y = 0.14, h = 2.12, red = PAL.barn;
    K.put('paint', box(4.0, 0.84, 3.3, 0.05, 0.9), (_, py) => (py > 0.38 ? '#d9d3c8' : '#a59c90'), 0, y - 0.42, 0.1); K.put('paint', pad(0.07, 2.4, 0.015, 0.005, true), '#fffaf0', 0, y, 0.45, 0, -PI / 2);
    gable(K, [0, y + h, -0.55], 4.25, 2.1, 0.78, { color: roof, over: 0.26 });
    for (const s of [-1, 1]) { for (const z of [0.44, -1.52]) { post(K, s * 1.86, y, z, h, 0.2); beam(K, [s * 1.45, y + h - 0.05, z], [s * 1.86, y + h - 0.5, z], 0.11, PAL.cream); } K.at([s * 1.9, y + h, -0.55, (s * PI) / 2], () => K.put('side', both(sheet([[-1.05, 0], [1.05, 0], [0, 0.78]])), '#fffdf6')); K.put('wood', box(0.16, 0.2, 2.5, 0.03, 0.9), PAL.cream, s * 1.86, y + h - 0.02, -0.55); }
    for (const z of [0.47, -1.55]) K.put('wood', box(3.95, 0.24, 0.16, 0.04, 0.9), PAL.cream, 0, y + h - 0.04, z);
    // back wall with a bench, tools and shelves
    K.at([0, y, -1.52], () => {
      K.put('wood', both(sheet([[-1.8, 0], [1.8, 0], [1.8, h], [-1.8, h]])), '#e9c48f'); K.put('wood', box(2.0, 0.09, 0.5, 0.03), PAL.wood, -0.7, 0.82, 0.3); for (const x of [-1.6, 0.2]) K.put('wood', box(0.1, 0.8, 0.42, 0), PAL.wood, x, 0.4, 0.3); K.put('wood', pad(1.9, 0.75, 0.04), '#5fa38d', -0.7, 1.38, 0.01);
      wrench(K, -1.35, 1.38, 0.08, 0.5, '#d5dde4', 0.3); wrench(K, -1.08, 1.36, 0.08, 0.42, '#d5dde4', 0.2); hammer(K, -0.62, 1.36, 0.09, 0.5, 0.12); K.put('shiny', ring(0.17, 0.03, 14, 5), PAL.orange, -0.12, 1.42, 0.08); K.put('shiny', ring(0.12, 0.03, 14, 5), PAL.orange, -0.12, 1.42, 0.1);
      for (const [x, c] of [[-1.35, PAL.red], [-1.1, '#3f8fd0'], [-0.05, PAL.yellow]]) K.put('shiny', cyl(0.1, 0.1, 0.2, 9), c, x, 0.97, 0.32); K.put('shiny', box(0.46, 0.22, 0.24, 0.03), red, -0.55, 0.98, 0.32); K.put('shiny', box(0.26, 0.04, 0.05, 0), '#4a4148', -0.55, 1.13, 0.32);
      tire(K, 1.35, 0.14, 0.45, 0.95); tire(K, 1.38, 0.4, 0.43, 0.95); tire(K, 1.33, 0.66, 0.46, 0.95); K.at([0.72, 0.42, 0.18, 0, -0.18], () => tire(K, 0, 0, 0, 0.85, PI / 2));
    });
    hoop(K, 0, y + h + 0.42, 0.98); K.put('paint', ball(0.17, few(12, 8), few(8, 6)), '#f07f2c', 1.05, y + 0.17, 1.3); for (const a of [0, 1]) K.put('paint', ring(0.171, 0.009, 14, 3), '#4a2a18', 1.05, y + 0.17, 1.3, 0.5 + a * 1.57, 0.3); drum(K, 2.0, -0.5, '#3f8fd0', 0); gasCan(K, 1.62, y, 1.25); pot(K, 1.72, y, 0.85, 0.95, [PAL.pink, '#ffffff']); tufts(K, [[2.05, 1.5], [-2.1, 0.1]]);
    return { K, warp: wonk({ from: 2.0, top: 3.0, half: 2.1, sag: 0.09, flare: 0.03 }) };
  },
  carport() { // Pappy's little ranch shed: arched tin roof on red posts, a horseshoe over the front
    const K = kit(), red = PAL.barn, h = 1.95, arch = x => 0.72 * Math.sqrt(Math.max(0, 1 - (x / 1.9) ** 2)) - 0.12, n = few(18, 10), skin = (lift, w, k) => cloth(n, few(9, 5), (u, v) => { const x = (u - 0.5) * w; return [x, h + arch(x) + lift, (0.5 - v) * 3.0 * k]; });
    K.put('paint', box(3.1, 0.8, 3.1, 0.05, 0.9), (_, py) => (py > 0.36 ? '#d8c4a0' : '#a98f6a'), 0, -0.32, 0.05);
    K.put('tin', skin(0.13, 3.72, 1), '#dfe6ea'); K.put('wood', cloth(n, 2, (u, v) => { const x = (u - 0.5) * 3.7; return [x, h + arch(x) + 0.03, (v - 0.5) * 2.98]; }), '#8d959c'); for (const s of [-1, 1]) K.put('paint', tube(Array.from({ length: 9 }, (_, i) => { const x = mix(-1.86, 1.86, i / 8); return [x, h + arch(x) + 0.08, s * 1.49]; }), 0.085, few(20, 10), few(6, 4)), red);
    for (let i = 0; i < 7; i++) { const x = mix(-1.62, 1.62, i / 6); K.put('tin', box(0.07, 0.08, 2.98, 0), '#eef3f6', x, h + arch(x) + 0.15, 0, 0, 0, Math.atan2(arch(x + 0.05) - arch(x - 0.05), 0.1)); }
    for (const s of [-1, 1]) { for (const z of [1.25, -1.25]) { post(K, s * 1.5, 0.06, z, h - 0.02, 0.2, red); beam(K, [s * 1.12, h + 0.02, z], [s * 1.5, h - 0.42, z], 0.11, red); } K.put('wood', box(0.16, 0.18, 2.75, 0.03, 0.9), shade(red, 0.85), s * 1.5, h - 0.02, 0); }
    for (const z of [1.27, -1.27]) K.put('wood', box(3.15, 0.17, 0.15, 0.03, 0.9), red, 0, h - 0.02, z);
    K.put('wood', box(0.72, 0.56, 0.09, 0.03, 0.4), PAL.woodLight, 0, h + 0.17, 1.42); K.put('shiny', horseshoe(0.19), '#59606c', 0, h + 0.19, 1.5);
    K.put('wood', both(sheet([[-1.45, 0], [1.45, 0], [1.45, 1.0], [-1.45, 1.0]])), PAL.woodLight, 0, 0.08, -1.3); K.put('wood', pad(3.0, 0.13, 0.08), PAL.wood, 0, 1.06, -1.3); shovel(K, [-0.62, 1.55, -1.12], [-0.7, 0.5, -1.18]); fork(K, [-0.3, 0.1, -1.0], [-0.34, 1.4, -1.18]);
    sack(K, 1.0, 0.08, -0.85, 0.1); sack(K, 1.02, 0.3, -0.86, -0.12, '#f0dfb8'); sack(K, 0.99, 0.52, -0.85, 0.2); bucket(K, 0.45, 0.08, -0.85, '#3f8fd0', PAL.hayDark); bale(K, -1.85, 0, 0.55, 1.45, 0.95); gasCan(K, 1.2, 0.08, 1.05); for (const s of [-1, 1]) lantern(K, s * 1.28, h - 0.62, 1.3, 1.15); tufts(K, [[-1.7, 1.55], [1.78, 1.35], [1.75, -0.4]]);
    return { K, warp: v => { v.x += Math.max(0, v.y) * 0.012; } };
  },
  pool() { // oval above-ground pool with a shady umbrella, a duck ring and a beach ball
    const K = kit(), A = 2.05, B = 1.45, H = 0.98, n = few(56, 30), oval = (k, y, u) => [Math.cos(u * TAU) * (A + k), y, -Math.sin(u * TAU) * (B + k)], ribbon = (rows, color) => cloth(n, rows.length - 1, (u, v) => { const [k, y] = rows[Math.round(v * (rows.length - 1))]; return oval(k, y, u); }, color);
    K.put('paint', ribbon([[0.02, -0.6], [0.04, 0.1], [0.03, 0.34], [0.03, 0.36], [0.03, 0.56], [0.03, 0.58], [0, H]], (u, v) => (v > 0.45 && v < 0.75 ? '#ffffff' : v > 0.7 ? '#4cb8ec' : '#2d95d8')), null);
    K.put('paint', cloth(n, 1, (u, v) => oval(-0.06, mix(H, 0.3, v), u)), '#8fe3f5');
    for (let i = 0; i < 12; i++) { const u = (i + 0.5) / 12, p = oval(0.05, H / 2, u), a = Math.atan2(Math.cos(u * TAU) / A, -Math.sin(u * TAU) / B); K.put('paint', pad(0.17, H, 0.08), '#fffaf0', p[0], p[1], p[2], a); }
    K.put('paint', tube(Array.from({ length: 24 }, (_, i) => oval(0.0, H + 0.02, i / 24)), 0.115, few(60, 32), few(8, 5), true), '#fffaf0');
    // ladder, steps, umbrella, towel
    K.at([1.0, 0, 1.42, -0.32], () => { for (const s of [-1, 1]) { K.put('paint', tube([[s * 0.24, -0.1, 0.62], [s * 0.24, 0.75, 0.26], [s * 0.24, 1.5, 0.06], [s * 0.24, 1.52, -0.24], [s * 0.24, 0.8, -0.34]], 0.042, few(16, 8), few(6, 4)), '#ffffff'); } for (let i = 0; i < 3; i++) K.put('paint', box(0.5, 0.06, 0.2, 0.02), PAL.yellow, 0, 0.22 + i * 0.32, 0.5 - i * 0.14); });
    K.at([2.4, 0, 0.1, 0, -0.06, -0.1, 0.8], () => { K.put('wood', cyl(0.045, 0.05, 3.2, 7), PAL.woodLight, 0, 1.3, 0); for (let k = 0; k < 8; k++) K.put('paint', both(cloth(few(3, 1), few(4, 2), (u, v) => { const a = (-(k + u) / 8) * TAU, r = v * 1.25 * (1 - 0.05 * Math.sin(u * PI) * v); return [Math.cos(a) * r, 2.98 - v * v * 0.5 + 0.05 * v * Math.sin(u * PI), Math.sin(a) * r]; })), k % 2 ? '#fffaf0' : '#ff5367', 0, 0, 0); K.put('paint', ball(0.08, 8, 6), PAL.yellow, 0, 3.02, 0); });
    K.at([-1.35, 0, 1.55, 0.5], () => { K.put('wood', box(0.62, 0.08, 1.2, 0.02), PAL.woodLight, 0, 0.3, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) K.put('wood', box(0.07, 0.6, 0.07, 0), PAL.wood, a * 0.25, 0, b * 0.5); K.at([0, 0.33, -0.55, 0, 0.75], () => K.put('wood', box(0.62, 0.07, 0.62, 0.02), PAL.woodLight, 0, 0, -0.28)); for (let i = 0; i < 6; i++) K.put('paint', box(0.5, 0.045, 0.176, 0), i % 2 ? '#ffffff' : '#ff7fb5', 0, 0.36, -0.38 + i * 0.175); });
    tufts(K, [[-2.2, 0.7], [2.25, 0.5], [0.1, 1.75]]);
    const water = live(new T.Mesh(cloth(few(28, 16), few(6, 3), (u, v) => oval(-0.05 - v * (B - 0.05), 0, u), (_, v) => (v > 0.6 ? '#25a9e0' : v > 0.25 ? '#3fc0ec' : '#7fdcf5')), mat('#ffffff', { ...W, map: WET, rough: 0.1, rim: 0.5 })), 0, 0.84, 0); water.receiveShadow = true; water.geometry.attributes.uv.array.forEach((_, i, a) => { a[i] = water.geometry.attributes.position.array[((i / 2) | 0) * 3 + (i % 2 ? 2 : 0)]; });
    const F = kit(), T2 = few(28, 16); F.put('paint', new T.TorusGeometry(0.42, 0.17, few(9, 6), T2).rotateX(PI / 2), PAL.yellow, 0, 0.06, 0); F.put('paint', sculpt([{ a: [0, 0.2, 0.42], b: [0, 0.52, 0.46], r: 0.13, r2: 0.11, c: PAL.yellow }, { a: [0, 0.64, 0.5], r: 0.19, c: PAL.yellow }, { a: [0, 0.6, 0.7], r: [0.12, 0.045, 0.13], c: '#ff8a2b', k: 0.02 }, { a: [0, 0.2, -0.52], r: [0.13, 0.12, 0.16], c: PAL.yellow, k: 0.1 }], { cell: few(0.06, 0.09), blend: 0.08 }), null); for (const s of [-1, 1]) F.put('paint', ball(0.034, 6, 5), PAL.ink, s * 0.115, 0.7, 0.635);
    const G = kit(); for (let i = 0; i < 6; i++) G.put('paint', new T.SphereGeometry(0.3, few(3, 2), few(12, 8), (i / 6) * TAU, TAU / 6), ['#ff4d5e', '#ffffff', '#ffcf33', '#ffffff', '#2f9bff', '#ffffff'][i], 0, 0, 0, 0, 0.6); G.put('paint', ball(0.07, 8, 5), '#ffffff', 0, 0.2, 0.14);
    const duck = live(F.build({ shadeBy: 0 }), 0.35, 0.84, -0.15, 0.5), beach = live(G.build({ shadeBy: 0 }), -0.85, 1.0, 0.35);
    return { K, parts: [water, duck, beach], update: t => { WET.offset.set(Math.sin(t * 0.35) * 0.12 + t * 0.012, Math.cos(t * 0.27) * 0.12); duck.position.set(0.62 + Math.sin(t * 0.21) * 0.38, 0.84 + Math.sin(t * 1.6) * 0.03, -0.2 + Math.sin(t * 0.33) * 0.25); duck.rotation.set(Math.sin(t * 1.4) * 0.05, 0.5 + Math.sin(t * 0.25) * 0.9, Math.cos(t * 1.7) * 0.05); beach.position.set(-1.05 + Math.cos(t * 0.24) * 0.2, 1.02 + Math.sin(t * 1.9 + 1) * 0.035, 0.3 + Math.sin(t * 0.3) * 0.25); beach.rotation.set(t * 0.18, 0, t * 0.13); } };
  },
  swings() { // timber swing set: a red seat, a yellow seat, ropes, striped legs
    const K = kit(), top = 2.62, c = '#d9984f';
    for (const s of [-1, 1]) { for (const q of [-1, 1]) { beam(K, [s * 1.62, -0.6, q * 1.13], [s * 1.36, top + 0.05, q * 0.06], 0.19, c, 0.04); for (const [t, col] of [[0.38, PAL.red], [0.47, '#ffffff'], [0.56, PAL.red]]) { const f = clamp(t); K.put('paint', box(0.205, 0.16, 0.205, 0), col, new T.Matrix4().copy(span([s * 1.62, -0.6, q * 1.13], [s * 1.36, top + 0.05, q * 0.06])).multiply(new T.Matrix4().makeTranslation(0, (f - 0.5) * 3.4, 0))); } } beam(K, [s * 1.52, 0.75, -0.72], [s * 1.52, 0.75, 0.72], 0.14, shade(c, 0.85), 0.03); K.put('paint', box(0.42, 0.34, 0.42, 0.1), '#b9aea2', s * 1.6, 0, 1.1); K.put('paint', box(0.42, 0.34, 0.42, 0.1), '#a39a92', s * 1.6, 0, -1.1); }
    K.put('wood', box(3.25, 0.24, 0.24, 0.05, 0.8), c, 0, top + 0.1, 0); for (const s of [-1, 1]) K.put('paint', ball(0.16, 10, 7), PAL.yellow, s * 1.66, top + 0.1, 0);
    const seat = color => { const S = kit(); for (const s of [-1, 1]) { S.put('paint', cyl(0.024, 0.024, 1.88, few(6, 4), true), '#e9d3a4', s * 0.27, -0.94, 0); S.put('paint', ring(0.06, 0.02, 8, 4), '#6a6f78', s * 0.27, 0.0, 0, PI / 2); S.put('paint', ball(0.045, 6, 5), '#e9d3a4', s * 0.27, -1.98, 0); } S.put('wood', box(0.68, 0.085, 0.32, 0.03), color, 0, -1.9, 0); return S.build({ shadeBy: 0 }); };
    const a = live(seat(PAL.red), -0.6, top - 0.03, 0), b = live(seat('#2f8fe0'), 0.6, top - 0.03, 0); tufts(K, [[-1.75, 1.35], [1.8, 1.3], [-1.3, 1.25], [1.72, -0.8]]);
    return { K, parts: [a, b], update: t => { a.rotation.x = Math.sin(t * 1.9) * 0.42; b.rotation.x = Math.sin(t * 1.75 + 1.9) * 0.26; b.rotation.z = Math.sin(t * 0.9) * 0.02; } };
  },
  trough() { // round-ended tin stock tank with a red hand pump
    const K = kit(), L = 0.62, r = 0.52, n = few(36, 20), H = 0.66, o = (k, y, u) => { const a = u * TAU, c = Math.cos(a), s = Math.sin(a); return [c * (r + k) + Math.sign(c) * L * clamp(Math.abs(c) * 6), y, -s * (r + k)]; }, R1 = [[0.0, -0.5], [0, 0.1], [0.045, 0.15], [0, 0.2], [0, 0.36], [0.045, 0.41], [0, 0.46], [0, H], [0.05, H + 0.02], [0.05, H + 0.07], [-0.02, H + 0.08], [-0.05, H], [-0.05, 0.3]];
    K.put('shiny', cloth(n, R1.length - 1, (u, v) => o(...R1[Math.round(v * (R1.length - 1))], u)), (_, y) => (y < 0.12 ? '#6f7c88' : y > H ? '#c9d5de' : '#94a3b0')); K.put('shiny', cloth(n, 2, (u, v) => o(-0.05 - v * r * 0.94, H - 0.1, u)), (x, _, z) => (Math.hypot(x * 0.5, z) > 0.4 ? '#8fd6ee' : '#4db4dd'));
    K.at([-1.32, 0, -0.1], () => { K.put('wood', box(0.55, 0.62, 0.62, 0.04), PAL.wood, 0, 0.0, 0); K.put('shiny', spin([[0.17, 0.3], [0.13, 0.36], [0.1, 0.44], [0.1, 1.05], [0.15, 1.08], [0.15, 1.22], [0.07, 1.3], [0.04, 1.42], [0, 1.42]], few(12, 7)), PAL.red); K.put('shiny', tube([[0.05, 0.98, 0], [0.32, 1.0, 0], [0.52, 0.93, 0], [0.56, 0.78, 0]], 0.062, few(10, 5), few(7, 5)), PAL.red); K.put('shiny', tube([[0.06, 1.36, 0], [-0.2, 1.48, 0], [-0.52, 1.3, 0], [-0.72, 0.98, 0]], 0.036, few(10, 5), 5), shade(PAL.red, 0.8)); K.put('shiny', ball(0.06, 8, 6), PAL.gold, -0.72, 0.96, 0); });
    bucket(K, 1.35, 0, 0.5, '#d8dfe6'); K.put('paint', box(0.34, 0.3, 0.3, 0.08), '#ffd9d2', 1.5, 0.13, -0.15, 0.4); tufts(K, [[-0.9, 0.62], [0.2, 0.62], [1.05, 0.55], [-1.7, 0.3], [0.7, -0.6]]);
    return { K };
  },
  mulberry() { // the big climbing tree, heavy with berries; a ladder and a full basket under it
    const K = kit(), bark = '#8a5a36', lo = lin('#2f7029'), hi = lin('#97d653'), n = 30, C = Array.from({ length: n }, (_, i) => { const y = 1 - (i / (n - 1)) * 1.72, q = Math.sqrt(1 - Math.min(1, y * y)), a = i * 2.4; return [Math.cos(a) * q * 1.72, 3.35 + y * 1.32 + near(0, 0.08), Math.sin(a) * q * 1.5, near(0.62, 0.1)]; }), green = y => { const t = ease(clamp((y - 2.0) / 2.9)); return lo.map((v, i) => mix(v, hi[i], t)); };
    K.put('wood', uvBox(sculpt([{ a: [0, -0.5, 0], b: [0.05, 1.3, 0], r: 0.4, r2: 0.27 }, { a: [0.05, 1.2, 0], b: [-0.75, 2.5, 0.15], r: 0.22, r2: 0.13 }, { a: [0.05, 1.3, 0], b: [0.8, 2.6, 0.1], r: 0.22, r2: 0.13 }, { a: [0.05, 1.3, 0], b: [0.05, 2.9, -0.1], r: 0.22, r2: 0.14 }, ...[0.4, 1.5, 2.7, 3.9, 5.2].map(a => ({ a: [Math.cos(a) * 0.2, 0.18, Math.sin(a) * 0.2], b: [Math.cos(a) * 0.78, -0.12, Math.sin(a) * 0.78], r: 0.17, r2: 0.09 }))], { cell: few(0.17, 0.22), blend: 0.22 })), (x, y) => (y < 0.25 ? '#6f4528' : y > 1.6 ? '#7a4d2c' : bark));
    K.put('leaf', uvBox(sculpt([{ a: [0, 3.35, 0], r: [1.7, 1.3, 1.5] }, ...C.map(([x, y, z, r]) => ({ a: [x, y, z], r }))], { cell: few(0.235, 0.32), blend: 0.1 })), (x, y, z) => { const d = Math.max(...C.map(c => 1 - Math.hypot(x - c[0], y - c[1], z - c[2]) / c[3])), k = 1.12 + clamp(d * 2, -0.4, 0.1); return green(y).map(v => v * k); });
    for (const [x, y, z, r] of C) if (z > -0.9) { // sprigs and berries on the side people see
      const out = (a, e) => [x + Math.cos(a) * Math.cos(e) * r, y + Math.sin(e) * r, z + Math.sin(a) * Math.cos(e) * r], face = Math.atan2(z + 0.6, x);
      for (let k = 0; k < few(4, 2); k++) { const a = near(face, 1.1), p = out(a, near(0.25, 0.8)); for (let q = -1; q < few(2, 1); q++) K.put('paint', LEAF, tone(green(p[1]).map(v => v * 0.95), 0.16), ...p, -a + PI / 2 + q * 0.75, near(1.6, 0.3), 0, near(0.29, 0.05)); }
      if (R() < 0.85) { const a = near(face, 0.9), p = out(a, near(0.0, 0.5)); for (const [u, v] of [[-0.07, 0], [0.07, 0.03], [0, -0.12]]) berry(K, p[0] + u * Math.sin(face), p[1] + v - 0.03, p[2] + u * Math.cos(face) + 0.02, near(0.12, 0.015)); }
    }
    ladder(K, [1.35, 0, 1.55], [0.75, 2.55, 0.75], 0.5, '#e0a860', 7); basket(K, -0.85, 0, 1.25, 1.1); for (let i = 0; i < few(11, 6); i++) { const a = R() * PI, q = 0.8 + R() * 1.0; berry(K, Math.cos(a) * q, 0.06, Math.sin(a) * q + 0.2, 0.09); } tufts(K, [[-0.55, 0.5], [0.5, 0.55], [-1.5, 1.2], [1.75, 1.4]]);
    return { K, shadeBy: 0.5 };
  },
  shop() { // tin farm workshop: big sliding door, a lit bench inside, tires, drums and a giant wrench on the front
    const K = kit(), wall = '#8fb4c4', roof = '#c9d2d8', cream = PAL.cream, y = 0.12, w = 5.0, d = 4.2, h = 2.55, rise = 1.35, cx = -0.75, zf = 1.75, zc = zf - d / 2, dx = -0.35;
    K.put('paint', box(w + 0.5, 0.8, d + 1.1, 0.05, 0.9), (_, py) => (py > 0.36 ? '#d6d0c6' : '#a59c90'), cx, y - 0.41, zc + 0.35);
    K.at([cx, y, zf], () => {
      K.put('tin', sheet([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + rise], [-w / 2, h]], [[[dx - 1.4, 0.0001], [dx - 1.4, 2.15], [dx + 1.4, 2.15], [dx + 1.4, 0.0001]]]), wall); K.at([dx, 0, 0], () => room(K, 2.8, 2.15, 2.6, '#c99a62', '#c9c2b8', 'paint'));
      for (const s of [-1, 1]) { K.put('wood', box(0.2, h, 0.2, 0.04, 0.8), cream, s * (w / 2 - 0.04), h / 2, -0.04); } K.put('wood', pad(0.16, 2.15, 0.1), cream, dx - 1.47, 1.08, 0);
      K.put('shiny', box(4.6, 0.09, 0.1, 0.02), '#59606c', 0.3, 2.32, 0.14); K.at([dx + 2.05, 1.12, 0.17], () => { cross(K, 1.5, 2.2, '#5f93ab', cream, 'tin'); for (const s of [-1, 1]) K.put('shiny', box(0.07, 0.28, 0.05, 0), '#59606c', s * 0.5, 1.14, 0.02); K.put('paint', box(0.05, 0.34, 0.08, 0.02), '#4a4148', -0.55, -0.1, 0.1); });
      wrench(K, -0.02, h + 0.38, 0.1, 1.5, '#ffd23c', PI / 2 - 0.55); hammer(K, 0.02, h + 0.38, 0.16, 1.45, -(PI / 2 - 0.55), PAL.red);
      // the workbench, seen through the door
      K.at([dx, 0, -2.55], () => { K.put('wood', box(2.5, 0.12, 0.62, 0.03), PAL.wood, 0, 0.85, 0.4); for (const x of [-1.1, 0, 1.1]) K.put('wood', box(0.12, 0.82, 0.5, 0), PAL.woodDark, x, 0.42, 0.4); K.put('wood', pad(2.3, 0.7, 0.04), '#5fa38d', 0, 1.5, 0.02); for (let i = 0; i < 4; i++) wrench(K, -0.95 + i * 0.24, 1.5, 0.08, 0.5 - i * 0.05, '#e8eef2', 0.1); hammer(K, 0.25, 1.5, 0.08, 0.5, 0.1); K.put('shiny', ring(0.17, 0.035, 14, 5), PAL.orange, 0.8, 1.52, 0.08); for (const [x, c] of [[-0.9, PAL.red], [-0.65, PAL.yellow], [0.95, '#3f8fd0']]) K.put('shiny', cyl(0.1, 0.1, 0.22, 9), c, x, 1.02, 0.4); K.put('shiny', box(0.3, 0.26, 0.24, 0.05), '#4a78a8', 0.2, 1.03, 0.5); });
      K.at([dx + 0.98, 0, -1.55, -0.25], () => { K.put('shiny', box(0.72, 1.0, 0.5, 0.04), PAL.red, 0, 0.56, 0); for (let i = 0; i < 4; i++) { K.put('paint', pad(0.62, 0.18, 0.03), shade(PAL.red, 1.2), 0, 0.24 + i * 0.22, 0.25); K.put('paint', pad(0.26, 0.04, 0.03, 0.01), '#e8eef2', 0, 0.26 + i * 0.22, 0.29); } });
      K.at([dx - 0.95, 0.55, -1.3, 0.75, -0.12], () => tire(K, 0, 0, 0, 1.15, PI / 2)); K.at([dx, 1.95, -1.1], () => lantern(K, 0, 0, 0, 1.5));
      K.at([dx - 1.9, 2.5, 0.28], () => { K.put('paint', box(0.05, 0.05, 0.4, 0), '#3a3338', 0, 0.17, -0.1); K.put('paint', cone(0.2, 0.16, few(12, 7)), '#3a3338', 0, 0.06, 0.06); K.put('glow', ball(0.08, 7, 5), '#fff3c4', 0, -0.03, 0.06); });
    });
    for (const s of [-1, 1]) K.put('tin', sheet([[-d / 2, 0], [d / 2, 0], [d / 2, h], [-d / 2, h]]), wall, cx + (s * w) / 2, y, zc, (s * PI) / 2); K.put('tin', sheet([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + rise], [-w / 2, h]]), wall, cx, y, zf - d, PI);
    win(K, [cx - w / 2, y + 1.4, zc, -PI / 2], 1.0, 0.8, { curtain: null });
    gable(K, [cx, y + h, zc, PI / 2], d + 0.8, w, rise, { kind: 'tin', color: roof, over: 0.4, cap: '#b4c0c8', rust: 0.9 });
    // office on the right under a lean-to roof
    K.at([2.55, y, 0], () => {
      K.put('tin', sheet([[-0.85, 0], [0.85, 0], [0.85, 1.85], [-0.85, 2.35]]), wall, 0, 0, 0.95); K.put('tin', sheet([[-1.3, 0], [1.3, 0], [1.3, 1.85], [-1.3, 1.85]]), wall, 0.85, 0, -0.35, PI / 2); K.put('tin', sheet([[-0.85, 0], [0.85, 0], [0.85, 2.35], [-0.85, 1.85]]), wall, 0, 0, -1.65, PI); K.put('paint', box(1.75, 0.8, 2.7, 0.03), '#a59c90', 0, -0.42, -0.3);
      K.put('wood', box(0.17, 1.9, 0.17, 0.035), cream, 0.8, 0.95, 0.9); door(K, [-0.3, 0, 0.95], 0.74, 1.62, PAL.barn); slope(K, [1.12, 1.76, -0.3, PI / 2], 3.05, 2.0, 0.6, { kind: 'tin', color: '#d9a06a', rust: 0.5 }); win(K, [0.85, 1.05, -0.4, PI / 2], 0.8, 0.7, { curtain: null });
      bush(K, 0.55, 1.35, 0.32, { bloomed: ['#ffd23c', PAL.red] });
    });
    drum(K, -3.02, 2.1, '#2f8fd0'); drum(K, -3.35, 1.55, PAL.red); drum(K, -2.62, 2.45, PAL.yellow); tire(K, 1.32, 0.14, 2.35, 1.05); tire(K, 1.35, 0.42, 2.33, 1.05); tire(K, 1.3, 0.7, 2.36, 1.05); K.at([1.92, 0.42, 1.85, 0.3, -0.25], () => tire(K, 0, 0, 0, 0.95, PI / 2));
    K.at([0.35, y, 2.35], () => { K.put('wood', cyl(0.24, 0.28, 0.42, few(12, 7)), PAL.wood, 0, 0.2, 0); K.put('shiny', slab([[-0.38, 0.22], [-0.16, 0.16], [-0.14, 0.08], [-0.2, 0], [0.2, 0], [0.14, 0.08], [0.16, 0.24], [-0.38, 0.27]], 0.2, 0.02), '#565e6b', 0, 0.41, 0); }); tufts(K, [[-3.5, 2.2], [3.3, 1.35], [-3.5, 0.6]]);
    const M = kit(), blades = few(14, 8); for (let i = 0; i < blades; i++) M.put('shiny', cloth(1, 4, (u, v) => { const a = ((i + u * 1.2) / blades) * TAU, r = 0.08 + 0.26 * Math.sin((0.1 + v * 0.85) * PI); return [Math.cos(a + v * 0.5) * r, 0.42 - v * 0.42, -Math.sin(a + v * 0.5) * r]; }), i % 2 ? '#eef3f6' : '#aebbc5'); K.put('shiny', cyl(0.2, 0.24, 0.42, few(12, 7)), '#aebbc5', cx, y + h + rise + 0.15, zc + 0.5);
    const spin1 = live(M.build({ shadeBy: 0 }), cx, y + h + rise + 0.3, zc + 0.5);
    return { K, parts: [spin1], warp: v => { const t = clamp((v.y - 2.4) / 1.6); v.y -= 0.14 * t * (1 - clamp((v.z + 0.35) / 2.5, -1, 1) ** 2); v.x += Math.max(0, v.y) * 0.012; }, update: t => { spin1.rotation.y = t * 2.2; } };
  },
  bales() { // round bales in a pile, square ones beside them, a pitchfork
    const K = kit(); roundBale(K, -0.85, -0.08, -0.1, 0.1); roundBale(K, 0.72, -0.08, -0.2, -0.12); roundBale(K, -0.08, 1.17, -0.18, 0.04, 0.96); bale(K, 1.75, -0.05, 0.75, 0.5); bale(K, 1.72, 0.45, 0.72, 0.7, 0.96); bale(K, -1.75, -0.05, 0.95, -0.4); heap(K, 0.1, 0, 0.85, 0.75, 0.24, 0.42); fork(K, [0.62, 0, 1.25], [0.5, 1.5, 0.52]); straw(K, 0, 0.02, 1.1, 3.4, 1.2, 40, 0.24); tufts(K, [[-1.4, 1.35], [2.1, 1.1]]);
    return { K };
  },
  haybale() { const K = kit(); K.at([0, -0.06, 0, 0, 0, 0, 1.55], () => bale(K, 0, 0, 0)); straw(K, 0, 0.02, 0.5, 1.9, 0.9, 20, 0.24); return { K }; },
  windmill() { // tall prairie windmill; the wheel turns and the head follows the wind
    const K = kit(), H = 7.3, B = 1.12, t1 = 0.2, c = '#cdd7df', at1 = (s, q, y) => { const k = mix(B, t1, y / H); return [s * k, y, q * k]; }, Y = [0.05, 1.75, 3.3, 4.7, 5.9, 6.9];
    for (const s of [-1, 1]) for (const q of [-1, 1]) { beam(K, at1(s, q, -0.6), at1(s, q, H), 0.12, c, 0.025, 'shiny'); K.put('paint', box(0.42, 0.34, 0.42, 0.06), '#c9c1b4', s * B, 0, q * B); }
    for (let i = 0; i < Y.length; i++) for (let f = 0; f < 4; f++) { const C4 = [[-1, 1], [1, 1], [1, -1], [-1, -1]], a = C4[f], b = C4[(f + 1) % 4]; if (i) beam(K, at1(...a, Y[i]), at1(...b, Y[i]), 0.075, c, 0, 'shiny'); if (i < Y.length - 1) { beam(K, at1(...a, Y[i] + 0.1), at1(...b, Y[i + 1]), 0.045, '#a9b6c1', 0, 'shiny'); beam(K, at1(...b, Y[i] + 0.1), at1(...a, Y[i + 1]), 0.045, '#a9b6c1', 0, 'shiny'); } }
    K.put('wood', box(1.0, 0.1, 1.0, 0.03), PAL.wood, 0, H - 0.35, 0); ladder(K, [0, 0, B + 0.06], [0, H - 0.4, 0.42], 0.34, '#b5c1cb', few(16, 9), 'shiny'); pipe(K, [0, 0, 0], [0, H, 0], 0.045, '#e9573f', 6);
    K.put('shiny', spin([[0.22, -0.3], [0.2, 0.3], [0.14, 0.4], [0.14, 0.9], [0.2, 0.94], [0.1, 1.1], [0, 1.1]], few(12, 7)), PAL.red); K.put('shiny', tube([[0, 0.8, 0], [0.45, 0.82, 0.12], [0.62, 0.6, 0.18]], 0.06, few(8, 4), 6), PAL.red); K.put('wood', barrelUv(spin([[0.42, -0.1], [0.46, 0.4], [0.46, 0.44], [0.4, 0.44], [0.38, 0.34], [0, 0.34]], few(18, 10)), 0.45, 0.5), PAL.wood, 0.72, 0, 0.3); K.put('paint', cyl(0.39, 0.39, 0.03, few(16, 9)), '#5bb7e6', 0.72, 0.36, 0.3); hoops(K, 0.455, [[0.1, 1.01], [0.32, 1.03]], few(18, 10)); tufts(K, [[-1.2, 1.4], [1.35, 1.3], [0.3, 1.0], [-1.5, 0]]);
    const D = kit(), Wh = kit(), n = few(18, 12), blade = v => [mix(0.5, 1.72, v), mix(0.1, 0.25, v), 0.62 - v * 0.12]; D.put('shiny', box(0.34, 0.36, 0.75, 0.08), PAL.red, 0, 0.1, 0.05); D.put('shiny', cyl(0.09, 0.12, 0.5, 8), c, 0, -0.2, 0); beam(D, [0, 0.12, -0.3], [0, 0.22, -2.0], 0.07, c, 0, 'shiny'); D.put('shiny', slab([[-1.55, -0.1], [-1.75, 0.48], [-2.75, 0.62], [-2.55, 0.18], [-2.75, -0.26]], 0.05, 0.012), (x, y) => (x < -2.35 ? '#fff4dd' : PAL.red), 0, 0.05, 0, -PI / 2); for (const s of [-1, 1]) D.put('shiny', STAR, PAL.gold, s * 0.035, 0.25, -2.0, (s * PI) / 2, 0, 0, 0.2);
    for (let i = 0; i < n; i++) Wh.at([0, 0, 0, 0, 0, (i / n) * TAU], () => { Wh.put('shiny', both(cloth(1, 2, (u, v) => { const [r, w, a] = blade(v * 0.78); return [(u - 0.5) * 2 * w * Math.cos(a), r, (u - 0.5) * 2 * w * Math.sin(a)]; })), i % 2 ? '#f2f6f9' : '#d6dfe6'); Wh.put('shiny', both(cloth(1, 1, (u, v) => { const [r, w, a] = blade(0.78 + v * 0.22); return [(u - 0.5) * 2 * w * Math.cos(a), r, (u - 0.5) * 2 * w * Math.sin(a)]; })), '#e8402f'); if (i % 3 === 0) beam(Wh, [0, 0, 0.02], [0, 1.3, -0.02], 0.05, '#9aa7b3', 0, 'shiny'); });
    for (const r of [0.62, 1.32]) Wh.put('shiny', ring(r, 0.03, few(36, 20), 4), '#9aa7b3', 0, 0, -0.05); Wh.put('shiny', spin([[0, 0.24], [0.1, 0.2], [0.17, 0.08], [0.17, -0.08], [0, -0.1]].reverse(), few(12, 8)), PAL.gold, 0, 0, 0.06, 0, PI / 2);
    const head = live(D.build({ shadeBy: 0 }), 0, H + 0.28, 0), wheel = Wh.build({ shadeBy: 0 }); wheel.position.set(0, 0.12, 0.62); head.add(wheel);
    return { K, parts: [head], shadeBy: 0.35, update: t => { wheel.rotation.z = -t * 1.25; head.rotation.y = 0.22 + Math.sin(t * 0.23) * 0.3 + Math.sin(t * 0.61) * 0.06; } };
  },
  silos() { // two tin grain bins, one on the ground and one up on legs, with an auger between them
    const K = kit(), tin = '#b4c2cc', body = (r, y0, y1, rings, seg) => { const p = []; for (let i = 0; i <= rings; i++) { const y = mix(y0, y1, i / rings); p.push([r + 0.05, y]); if (i < rings) p.push([r - 0.02, y + 0.1], [r - 0.02, y + (y1 - y0) / rings - 0.12]); } return spin(p, seg); };
    const cap = (r, y, h1, seg, color) => { K.put('shiny', spin([[0, y + h1 + 0.02], [0.24, y + h1 - 0.06], [r + 0.18, y - 0.02], [r + 0.16, y - 0.1], [r - 0.1, y - 0.04]].reverse(), seg), color); const n = few(14, 8); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; beam(K, [Math.cos(a) * 0.22, y + h1 - 0.03, Math.sin(a) * 0.22], [Math.cos(a) * (r + 0.17), y + 0.0, Math.sin(a) * (r + 0.17)], 0.05, shade(color, 1.1), 0, 'shiny'); } K.put('shiny', spin([[0.26, y + h1 - 0.08], [0.26, y + h1 + 0.12], [0.36, y + h1 + 0.12], [0.05, y + h1 + 0.36], [0, y + h1 + 0.36]], few(14, 8)), PAL.red); };
    K.at([-1.45, 0, 0], () => {
      const r = 1.6; K.put('paint', cyl(r + 0.22, r + 0.26, 0.85, few(28, 16)), '#c9c1b4', 0, -0.24, 0); for (const [a, b, k, c] of [[0.22, 3.55, 9, tin], [3.55, 4.3, 2, PAL.barn], [4.3, 5.2, 3, tin]]) K.put('shiny', body(r, a, b, few(k, Math.ceil(k / 2)), few(32, 18)), c); cap(r, 5.25, 1.25, few(32, 18), '#b9c8d2'); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; K.put('shiny', box(0.09, 4.95, 0.09, 0), '#b4c1cb', Math.sin(a) * (r + 0.03), 2.7, Math.cos(a) * (r + 0.03), a); }
      K.at([0.15, 0.2, r + 0.0], () => { K.put('wood', pad(1.0, 1.7, 0.14), PAL.cream, 0, 0.85, -0.05); K.put('wood', pad(0.78, 1.5, 0.17), PAL.barn, 0, 0.82, -0.03); for (const q of [-0.45, 0.45]) K.put('wood', pad(0.74, 0.1, 0.05), PAL.cream, 0, 0.82 + q, 0.13); K.put('paint', ball(0.06, 8, 6), PAL.gold, 0.26, 0.85, 0.18); });
      const L = [-0.92, 1.35]; ladder(K, [L[0], 0.1, L[1] + 0.12], [L[0], 5.35, L[1] + 0.12], 0.4, '#8c99a5', few(15, 8), 'shiny'); for (const y of [2.6, 3.7, 4.8]) K.put('shiny', new T.TorusGeometry(0.3, 0.022, 4, few(12, 7), PI), '#8c99a5', L[0], y, L[1] + 0.12, 0, PI / 2);
    });
    K.at([1.75, 0, 0.25], () => {
      const r = 1.08; for (const [a, b, k, c] of [[2.45, 3.6, 3, tin], [3.6, 4.35, 2, '#ffcf3f'], [4.35, 5.05, 2, tin]]) K.put('shiny', body(r, a, b, k, few(26, 15)), c); K.put('shiny', spin([[0.2, 1.12], [0.24, 1.3], [r + 0.02, 2.45]], few(26, 15)), '#b9c8d2'); cap(r, 5.1, 0.85, few(26, 15), '#b9c8d2');
      for (const s of [-1, 1]) for (const q of [-1, 1]) { beam(K, [s * 0.86, -0.6, q * 0.86], [s * 0.78, 2.6, q * 0.78], 0.16, '#e9573f', 0.03, 'shiny'); K.put('paint', box(0.4, 0.3, 0.4, 0.05), '#c9c1b4', s * 0.86, 0, q * 0.86); } for (const s of [-1, 1]) { beam(K, [s * 0.85, 0.3, 0.85], [s * 0.8, 2.1, -0.8], 0.06, '#e9573f', 0, 'shiny'); beam(K, [-0.85, s > 0 ? 0.3 : 2.1, 0.84], [0.85, s > 0 ? 2.1 : 0.3, 0.84], 0.06, '#e9573f', 0, 'shiny'); }
      K.put('hay', clump(2), '#f0c454', 0, 0.12, 0.05, 0, 0, 0, [0.55, 0.32, 0.5]); K.put('hay', cone(0.12, 1.0, 7), '#f0c454', 0, 0.72, 0.03, 0, PI);
    });
    K.put('shiny', box(0.3, 7.7, 0.24, 0.03, 1.4), '#ffcf33', 0.43, 3.55, -0.35); for (let i = 0; i < 7; i++) K.put('shiny', box(0.35, 0.06, 0.29, 0), '#e0a81e', 0.43, 0.7 + i * 1.02, -0.35); K.put('shiny', box(0.62, 0.52, 0.42, 0.12), PAL.barn, 0.43, 7.5, -0.35); K.put('shiny', box(0.6, 0.6, 0.5, 0.06), PAL.barn, 0.43, 0.2, -0.35); // grain leg: lifts the grain up and drops it into both bins
    pipe(K, [0.3, 7.35, -0.35], [-1.32, 6.7, 0], 0.11, '#ffcf33', 8); pipe(K, [0.58, 7.35, -0.35], [1.68, 6.2, 0.2], 0.11, '#ffcf33', 8);
    bush(K, 2.9, 1.3, 0.38, { color: '#62b03f' }); sack(K, 0.72, 0, 1.75, 0.3); sack(K, 0.75, 0.22, 1.74, -0.1); tufts(K, [[-3.2, 1.0], [-2.7, 1.6], [2.4, 1.6], [0.4, 1.3]]);
    return { K };
  },
  watertank() { // wooden water tower on splayed legs, with a tin hat and a spout
    const K = kit(), y = 2.35, r = 1.05, B = 1.12, legs = [[-1, 1], [1, 1], [1, -1], [-1, -1]], q = ([s, z], h) => { const k = mix(B, 0.8, h / y); return [s * k, h, z * k]; };
    for (const l of legs) { beam(K, q(l, -0.6), q(l, y), 0.24, '#a8703f', 0.04); K.put('paint', box(0.52, 0.36, 0.52, 0.08), '#b9aea2', l[0] * B, 0, l[1] * B); }
    for (let i = 0; i < 4; i++) { const a = legs[i], b = legs[(i + 1) % 4]; beam(K, q(a, 0.35), q(b, y - 0.25), 0.1, '#8f5c34'); beam(K, q(b, 0.35), q(a, y - 0.25), 0.1, '#8f5c34'); beam(K, q(a, y - 0.1), q(b, y - 0.1), 0.17, '#a8703f', 0.03); }
    for (let i = 0; i < 7; i++) K.put('wood', box(0.32, 0.12, 2.35, 0.03), tone('#c98d55', 0.08), (i - 3) * 0.345, y + 0.06, 0);
    K.put('wood', barrelUv(spin([[r * 0.98, 0], [r * 1.03, 0.5], [r * 1.03, 1.05], [r * 0.96, 1.6]], few(26, 14)), r, 1.6), (x, _, z) => shade('#d08a4a', 0.9 + 0.2 * Math.abs(Math.sin(Math.atan2(z, x) * 13))), 0, y + 0.12, 0); hoops(K, r, [[y + 0.34, 1.025], [y + 0.9, 1.05], [y + 1.5, 1.02]], few(26, 14));
    K.put('tin', barrelUv(spin([[r * 1.24, 1.56], [r * 1.24, 1.62], [0.1, 2.42], [0, 2.44]], few(26, 14)), r, 1), '#cf5b45', 0, y + 0.1, 0); for (let i = 0; i < few(12, 7); i++) { const a = (i / few(12, 7)) * TAU; beam(K, [Math.cos(a) * r * 1.24, y + 1.74, Math.sin(a) * r * 1.24], [Math.cos(a) * 0.1, y + 2.54, Math.sin(a) * 0.1], 0.055, '#e2705a', 0, 'tin'); } K.put('shiny', ball(0.13, 9, 7), PAL.gold, 0, y + 2.6, 0);
    K.put('shiny', STAR, '#fff4dd', 0, y + 0.92, r + 0.02, 0, 0, 0, [0.36, 0.36, 0.2]);
    K.put('shiny', tube([[0.72, y + 0.35, 0.85], [0.86, y + 0.3, 1.2], [0.88, y - 0.2, 1.42], [0.88, y - 0.55, 1.44]], 0.085, few(12, 6), few(7, 5)), '#7f8d9a'); K.put('shiny', ring(0.13, 0.025, 10, 4), PAL.red, 0.82, y + 0.38, 1.12, 0, PI / 2); ladder(K, [-0.55, 0, 1.52], [-0.55, y + 0.15, 1.12], 0.44, '#d9a066', 7);
    keg(K, 0.9, 0, 1.55, 1.05, k => k.put('paint', cyl(0.26, 0.26, 0.03, 10), '#5bb7e6', 0, 0.69, 0)); bucket(K, 1.45, 0, 1.4, '#d8dfe6'); tufts(K, [[-1.35, 1.35], [0.2, 1.5], [1.5, 0.9], [-1.4, -0.4]]);
    return { K, warp: v => { v.x += Math.sin(clamp(v.y / 5) * PI) * 0.05; } };
  },
  pivot() { // the long watering arm that crawls round the field
    const K = kit(), c = '#d8e1e8', Y = 2.75, X0 = -12.6, stops = [-12.6, -4.6, 3.4, 11.4];
    for (const s of [-1, 1]) for (const q of [-1, 1]) beam(K, [X0 + s * 0.75, -0.6, q * 0.75], [X0 + s * 0.12, Y + 0.25, q * 0.12], 0.12, c, 0, 'shiny'); for (const y of [0.8, 1.8]) for (let f = 0; f < 4; f++) { const C4 = [[-1, 1], [1, 1], [1, -1], [-1, -1]], k = mix(0.67, 0.12, (y + 0.1) / (Y + 0.3)), a = C4[f], b = C4[(f + 1) % 4]; beam(K, [X0 + a[0] * k, y, a[1] * k], [X0 + b[0] * k, y, b[1] * k], 0.07, c, 0, 'shiny'); }
    pipe(K, [X0, -0.3, 0], [X0, Y + 0.2, 0], 0.12, '#3f8fd0'); K.put('shiny', ball(0.2, 10, 7), '#3f8fd0', X0, Y + 0.18, 0); K.put('paint', box(0.42, 0.55, 0.22, 0.04), PAL.yellow, X0 - 0.1, 1.35, 0.72);
    for (let i = 0; i < 3; i++) { // spans: a bowed pipe with a truss hung under it
      const a = stops[i], b = stops[i + 1], n = few(8, 5), f = (t, z = 0, dy = 0) => [mix(a, b, t), Y + 0.42 * Math.sin(t * PI) + dy, z], low = t => f(t, 0, -0.75 * Math.sin(t * PI) ** 0.7);
      K.put('shiny', tube([f(0), f(0.2), f(0.4), f(0.6), f(0.8), f(1)], 0.15, few(20, 10), few(8, 5)), c);
      for (let k = 0; k < n; k++) { const t = k / n, u = (k + 1) / n, m = (t + u) / 2; for (const s of [-1, 1]) { const P = q => { const p = low(q); return [p[0], p[1], s * 0.42 * Math.sin(q * PI) ** 0.6]; }; beam(K, P(t), P(u), 0.065, '#b6c3cd', 0, 'shiny'); if (k) beam(K, f(t), P(t), 0.065, '#b6c3cd', 0, 'shiny'); if (k && k < n - 1) beam(K, f(m), P(t), 0.05, '#b6c3cd', 0, 'shiny'); } if (k) { const p = low(t); beam(K, [p[0], p[1], -0.4 * Math.sin(t * PI) ** 0.6], [p[0], p[1], 0.4 * Math.sin(t * PI) ** 0.6], 0.04, '#b6c3cd', 0, 'shiny'); } }
      for (let k = 0; k < 4; k++) { const p = f((k + 0.5) / 4); pipe(K, [p[0], p[1], 0.05], [p[0], 1.35, 0.1], 0.022, '#3a4048', 4); K.put('shiny', cone(0.09, 0.14, 7), '#3f8fd0', p[0], 1.3, 0.1); }
      // drive tower on two wheels
      beam(K, [b, 0.62, -1.15], [b, 0.62, 1.15], 0.16, c, 0.03, 'shiny'); for (const s of [-1, 1]) { beam(K, [b, 0.62, s * 1.1], [b, Y - 0.02, s * 0.1], 0.1, c, 0, 'shiny'); beam(K, [b - 0.45, 0.66, s * 0.9], [b, Y - 0.02, s * 0.1], 0.06, c, 0, 'shiny'); K.at([b + 0.02, 0.62, s * 1.12, PI / 2], () => lugWheel(K, 0.68)); } K.put('paint', box(0.3, 0.3, 0.42, 0.05), '#3f8fd0', b, 0.86, 0);
    }
    beam(K, [11.4, Y, 0], [13.2, Y - 0.05, 0], 0.1, c, 0, 'shiny'); beam(K, [11.4, Y + 0.75, 0], [13.1, Y, 0], 0.03, '#9aa7b3', 0, 'shiny'); beam(K, [11.4, Y, 0], [11.4, Y + 0.75, 0], 0.07, c, 0, 'shiny'); K.put('shiny', cone(0.13, 0.26, 8), PAL.red, 13.25, Y - 0.05, 0, 0, 0, PI / 2);
    const mist = live(new T.Mesh(sprays(stops, 1.28), mat('#e6f7ff', { alpha: 0.34, both: true, rough: 1, rim: 0 }))); mist.castShadow = false;
    return { K, parts: [mist], cell: 0.3, shadeBy: 0.3, update: t => { mist.scale.y = 1 + Math.sin(t * 5.3) * 0.02; mist.material.opacity = 0.3 + Math.sin(t * 2.1) * 0.05; } };
  },
  gate() { // arch over a path: timber posts, a bowed red pipe, the gate swung open
    const K = kit(), red = '#d8402f', X = 1.66, H = 3.2;
    for (const s of [-1, 1]) {
      stones(K, s * X, -0.1, 0, 0.5, 0.55, 0.5, { size: 0.24 }); K.put('paint', box(0.42, 0.7, 0.42, 0), '#6d645b', s * X, -0.3, 0); K.put('wood', box(0.34, H, 0.34, 0.06, 0.7), '#b5763f', s * X, H / 2 + 0.05, 0, 0, 0, -s * 0.012); for (const y of [0.75, 2.75]) K.put('shiny', box(0.39, 0.1, 0.39, 0.02), '#4a4f58', s * X, y, 0);
      beam(K, [s * (X - 0.55), H + 0.02, 0], [s * (X - 0.1), H - 0.55, 0], 0.14, '#a5683a', 0.03); K.at([s * (X - 0.04), 2.3, 0.3], () => { lantern(K, 0, 0, 0, 1.25); K.put('paint', box(0.04, 0.04, 0.3, 0), '#3a3338', 0, 0.38, -0.12); });
      // open gate leaf, folded back along the path
      K.at([s * (X - 0.12), 0.25, -0.2, PI / 2 - s * 0.12], () => { const w = 1.45, h = 1.05, p = [[0, 0], [w, 0], [w, h], [0, h]]; for (let i = 0; i < 4; i++) pipe(K, [...p[i], 0], [...p[(i + 1) % 4], 0], 0.055, red, 7); for (const y of [0.27, 0.53, 0.79]) pipe(K, [0, y, 0], [w, y, 0], 0.035, red, 6); pipe(K, [0.05, 0.05, 0], [w - 0.05, h - 0.05, 0], 0.035, shade(red, 0.85), 6); });
      tufts(K, [[s * (X + 0.1), 0.38], [s * (X + 0.32), 0.05]], 0.42); bloom(K, s * (X + 0.22), 0.3, 0.4, 0.13, PAL.yellow); bloom(K, s * (X + 0.05), 0.24, 0.48, 0.12, '#ffffff');
    }
    K.put('wood', box(4.1, 0.3, 0.3, 0.06, 0.6), '#c08246', 0, H + 0.2, 0); const bow = (r, y0, k) => tube(Array.from({ length: 9 }, (_, i) => { const x = mix(-X, X, i / 8); return [x, y0 + k * (1 - (x / X) ** 2), 0]; }), r, few(24, 12), few(8, 5));
    K.put('shiny', bow(0.075, H + 0.35, 0.62), red); for (const x of [-1.05, -0.62, 0.62, 1.05]) pipe(K, [x, H + 0.3, 0], [x, H + 0.35 + 0.62 * (1 - (x / X) ** 2), 0], 0.04, red, 6);
    K.put('shiny', STAR, (px, py) => (Math.sin(Math.atan2(py, px) * 5 - PI / 2 + 0.01) > 0 ? '#ffd84a' : '#f5b01e'), 0, H + 0.52, 0.12, 0, -0.12, 0, 0.5); for (const s of [-1, 1]) K.put('shiny', horseshoe(0.15), '#59606c', s * 1.0, H + 0.2, 0.17);
    return { K, warp: v => { if (v.y > 2.9) v.y += 0.1 * (1 - Math.min(1, (v.x / 1.7) ** 2)); } };
  },
};
const still = new Map(); // props with no moving parts are built once and copied; the copies share their shapes
export function makeProp(kind) {
  if (still.has(kind)) return { group: still.get(kind).clone(), update: null };
  R = rng(Object.keys(KINDS).indexOf(kind) * 13 + 7);
  const { K, warp, shadeBy, cell, update = null, parts = [] } = KINDS[kind](), g = K.build({ warp, shadeBy, cell }); parts.forEach(p => g.add(p));
  if (!update && !parts.length) { g.children.forEach(m => { m.geometry.userData.shared = true; }); still.set(kind, g); return makeProp(kind); }
  return { group: g, update };
}

/* ---------- star ---------- */
const once = make => { let g; return () => { if (!g) { g = make(); g.userData.shared = true; } return g; }; };
const solid = (tris, color) => { const pos = tris.flat(2), col = tris.flatMap((_, i) => { const c = lin(color(i)); return [...c, ...c, ...c]; }), g = geom(pos, pos.map(() => 0), new Array((pos.length / 3) * 2).fill(0), col); g.computeVertexNormals(); return g; };
const starGeo = once(() => { // folded metal barn star: five ridges, five valleys, a bright bevel all round, the same on both sides
  const P = (k, r, z) => { const a = PI / 2 + (k * PI) / 5, q = r * (k % 2 ? 0.47 : 1); return [Math.cos(a) * q, Math.sin(a) * q, z]; }, t = [], c = [];
  for (const s of [1, -1]) for (let k = 0; k < 10; k++) { const lit = (k % 2 === 1) === s > 0, f = (a, b, d, col) => { t.push(s > 0 ? [a, b, d] : [a, d, b]); c.push(col); }, O = [0, 0, 0.34 * s], a = P(k, 0.86, 0.1 * s), b = P(k + 1, 0.86, 0.1 * s), A = P(k, 1, 0.045 * s), B = P(k + 1, 1, 0.045 * s); f(O, a, b, lit ? '#ffd640' : '#f29a12'); f(a, A, B, lit ? '#ffefa0' : '#ffc93a'); f(a, B, b, lit ? '#ffefa0' : '#ffc93a'); }
  for (let k = 0; k < 10; k++) { const A = P(k, 1, 0.045), B = P(k + 1, 1, 0.045), a = P(k, 1, -0.045), b = P(k + 1, 1, -0.045); t.push([A, a, b], [A, b, B]); c.push('#e09a18', '#e09a18'); }
  return solid(t, i => c[i]);
});
const gold = () => mat('#ffffff', { ...W, metal: 0.3, rough: 0.22, glow: '#c26a00', power: 0.36, rim: 0.7 });
const piece = (geo, m) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; const g = new T.Group(); g.add(o); return { group: g, update: null }; };
export const makeStar = () => piece(starGeo(), gold()); // 1 unit from the middle to a tip, middle at the origin, faces +z

/* ---------- place signs ---------- */
const INK = '#4a2a16', SF = px => `600 ${px}px Fredoka, sans-serif`, boards = new Map();
function board(text) { // the painted face, one per name; it repaints itself when the round font arrives
  if (boards.has(text)) return boards.get(text);
  const m = document.createElement('canvas').getContext('2d'), words = text.split(' '), px = 104; m.font = SF(px); let lines = [text];
  if (text.length > 11 && words.length > 1) { let best = 1e9; for (let i = 1; i < words.length; i++) { const l = [words.slice(0, i).join(' '), words.slice(i).join(' ')], w = Math.max(...l.map(t => m.measureText(t).width)); if (w < best) { best = w; lines = l; } } }
  const w = Math.round(Math.max(...lines.map(t => m.measureText(t).width)) * 1.06 + 110), h = lines.length * 112 + 62, paintIt = (g, S) => {
    const r = rng(text.length + 5), n = lines.length + 1, ph = h / n; g.fillStyle = '#c4834a'; g.fillRect(0, 0, S, h);
    for (let i = 0; i < n; i++) { g.fillStyle = ['#cb8a4e', '#bf7c42', '#d09257'][i % 3]; g.fillRect(0, i * ph, S, ph); for (let k = 0; k < 13; k++) { const y = (i + r()) * ph; g.strokeStyle = `rgba(96,50,20,${0.08 + r() * 0.16})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S * 0.3, y + 8 * (r() - 0.5), S * 0.6, y + 14 * (r() - 0.5), S, y); g.stroke(); } if (i) { g.fillStyle = 'rgba(70,34,14,.6)'; g.fillRect(0, i * ph - 2, S, 4); g.fillStyle = 'rgba(255,225,180,.35)'; g.fillRect(0, i * ph + 2, S, 3); } }
    g.font = SF(px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; lines.forEach((t, i) => { const y = h / 2 + (i - (lines.length - 1) / 2) * 112 + 5; g.lineWidth = 26; g.strokeStyle = INK; g.strokeText(t, w / 2, y + 4); g.fillStyle = '#fff6de'; g.fillText(t, w / 2, y); });
  }, t = tex(w + 64, h, (g, S) => paintIt(g, S)); t.anisotropy = 8;
  const b = { map: t, w: w / 176, h: h / 176, pad: 64 / (w + 64), draw: () => { paintIt(t.image.getContext('2d'), w + 64); t.needsUpdate = true; } }; boards.set(text, b); document.fonts.load(SF(px)).then(f => f.length && b.draw()); return b;
}
document.fonts.addEventListener('loadingdone', () => boards.forEach(b => b.draw()));
export function makeSign(text) { // two posts and a leaned-back board; one draw call
  R = rng(text.length * 7 + 3); const b = board(text), { w, h } = b, l = [], y = 0.72 + h / 2, tilt = place(0, y, 0.02, 0, -0.24), grain = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 1 - b.pad * (0.2 + 0.6 * ((u.getX(i) * 0.9) % 1)), (u.getY(i) * 0.6) % 1); return g; };
  const edge = []; const nx = Math.max(4, Math.round(w / 0.5)); for (let i = 0; i <= nx; i++) edge.push([(i / nx - 0.5) * w, -h / 2 + near(0, 0.022)]); edge.push([w / 2 + 0.05, near(0, 0.1)]); for (let i = nx; i >= 0; i--) edge.push([(i / nx - 0.5) * w, h / 2 + near(0, 0.022)]); edge.push([-w / 2 - 0.05, near(0, 0.1)]);
  const face = sheet(edge, [], 9), u = face.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, clamp(u.getX(i) / w + 0.5, 0.002, 0.998) * (1 - b.pad), clamp(u.getY(i) / h + 0.5)); l.push([face, tilt.clone().multiply(place(0, 0, 0.075)), '#ffffff']);
  l.push([grain(slab(edge, 0.13, 0.03)), tilt, '#b98a60']); for (const s of [-1, 1]) { l.push([grain(box(0.17, 1.35 + h, 0.15, 0.03)), place(s * w * 0.34, (0.15 + h) / 2, -0.12, 0, -0.05, s * 0.03), '#a87650']); l.push([grain(box(0.23, 0.08, 0.21, 0.02)), place(s * w * 0.34 - s * 0.03 * (h / 2 + 0.7), 0.8 + h, -0.16, 0, -0.05), '#d8aa7c']); for (const q of [-1, 1]) l.push([ball(0.04, 6, 4), tilt.clone().multiply(place(s * w * 0.34, q * h * 0.36, 0.085)), '#6a5a50']); }
  const g = fuse(l); corners([g], 0.4, 0.07); return piece(g, mat('#ffffff', { ...W, map: b.map, rough: 0.8 }));
}
