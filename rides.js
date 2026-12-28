// The rides: chunky toy versions of what is parked on the farm. Every ride is one painted body, one sheet of glass and four turning wheels.
import { T, TAU, clamp, mix, rng, quality, shade, mat, rbox, slab, spin, contact, dispose as drop } from './toon.js';

const V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI, low = () => quality() === 'low', seg = n => (low() ? Math.max(4, Math.round(n * 0.55)) : n);

/* ---------- material ---------- */
// One material for the whole machine: colors and finish are painted on the points, so a tractor with 60 parts still draws in one go.
const FLAT = 0, PAINT = 1, METAL = 2, LIGHT = 3; // rubber and plastic, glossy paint, chrome and steel, lamps
let body = null;
function skinMat() {
  if (body) return body;
  body = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }); body.userData.shared = true;
  body.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float finish; varying float vFin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = finish;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFin;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin < .5 ? .78 : vFin < 1.5 ? .2 : .26;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin > 1.5 && vFin < 2.5 ? .8 : 0.;')
      .replace('#include <emissivemap_fragment>', 'if (vFin > 2.5) totalEmissiveRadiance += diffuseColor.rgb * .75;')
      .replace('#include <opaque_fragment>', 'float rimV = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6); outgoingLight += (diffuseColor.rgb + .03) * rimV * .6 * vec3(1.25, 1.18, 1.02);\n#include <opaque_fragment>');
  };
  return body;
}

/* ---------- shapes ---------- */
// Smooth shading across gentle bends, crisp edges where parts really turn a corner.
function soft(src, deg = 42) {
  const g = src.index ? src.toNonIndexed() : src, p = g.attributes.position, n = p.count, F = [], at = new Map(), a = V(), b = V(), c = V(), key = i => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`, out = new Float32Array(n * 3), lim = Math.cos((deg * PI) / 180), keys = [];
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const f = V().crossVectors(b, c), l = f.length(); f.divideScalar(l || 1); F.push([f, l]); for (let k = 0; k < 3; k++) { const q = key(i + k); keys.push(q); at.has(q) || at.set(q, []); at.get(q).push(i / 3); } }
  for (let i = 0; i < n; i++) { const me = F[(i / 3) | 0][0]; a.set(0, 0, 0); for (const f of at.get(keys[i])) if (F[f][0].dot(me) > lim) a.addScaledVector(F[f][0], F[f][1]); a.normalize().toArray(out, i * 3); }
  g.setAttribute('normal', new T.BufferAttribute(out, 3)); return g;
}
const mesh3 = (pos, idx) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
// Skin over a row of rings that all have the same number of points; ends are closed.
function skinOver(rings, deg, open = 0) { // open leaves the last side off, for parts that sit on something
  const n = rings[0].length, idx = [], pos = rings.flat(2), at = (i, k) => i * n + (k % n);
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n - open; k++) idx.push(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i, k), at(i + 1, k + 1), at(i + 1, k));
  for (let k = 1; k < n - 1; k++) { idx.push(0, k + 1, k); const o = (rings.length - 1) * n; idx.push(o, o + k, o + k + 1); } return soft(mesh3(pos, idx), deg);
}
// Body shell: rounded box rings placed along z. s: [z, middle y, width, height, corner, top width as a share of the bottom]. Ends get a rolled edge.
function shell(s, { roll = 0.06, deg = 42 } = {}) {
  roll = Math.min(roll, ...s.map(q => Math.min(q[2], q[3]) * 0.4));   const n = low() ? 1 : 4, ring = ([z, y, w, h, r = 0.1, t = 1], cut = 0) => { w -= cut * 2; h -= cut * 2; r = Math.max(0.012, Math.min(r, w / 2, h / 2) - cut * 0.3); const o = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * (PI / 2), px = sx * (w / 2 - r) + Math.cos(a) * r, py = sy * (h / 2 - r) + Math.sin(a) * r; o.push([px * mix(1, t, py / h + 0.5), y + py, z]); } return o; };
  const end = (q, d) => [1, 0.3].map(k => ring([q[0] + d * roll * (1 - (1 - k) ** 2 * 0.4 - (k === 1 ? 0 : 0.35)), ...q.slice(1)], roll * k * k)), a = s[0], z = s.at(-1), A = [a[0] + roll, ...a.slice(1)], Z = [z[0] - roll, ...z.slice(1)];
  return skinOver([ring(a, roll), ring([a[0] + roll * 0.3, ...a.slice(1)], roll * 0.3), ring(A), ...s.slice(1, -1).map(q => ring(q)), ring(Z), ring([z[0] - roll * 0.3, ...z.slice(1)], roll * 0.3), ring(z, roll)], deg);
}
// Bent bar: straight runs with round corners. sec = outline of the bar, [[across, out], ...]; a round pipe by default.
const round = (r, n = 8) => Array.from({ length: seg(n) }, (_, i) => [Math.cos((i / seg(n)) * TAU) * r, Math.sin((i / seg(n)) * TAU) * r]);
const flatBar = (w, t, r = 0.03) => { const o = []; for (const [sx, sy, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 2; i++) { const b = (a + i / 2) * (PI / 2); o.push([sx * (w / 2 - r) + Math.cos(b) * r, sy * (t / 2 - r) + Math.sin(b) * r]); } return o; };
function bar(pts, sec, bend = 0.14) {
  const P = pts.map(p => V(...p)), path = [P[0]], steps = low() ? 2 : 4;
  for (let i = 1; i < P.length - 1; i++) { const u = P[i - 1].clone().sub(P[i]), v = P[i + 1].clone().sub(P[i]), d = Math.min(bend, u.length() * 0.48, v.length() * 0.48), a = P[i].clone().addScaledVector(u.normalize(), d), b = P[i].clone().addScaledVector(v.normalize(), d); for (let k = 0; k <= steps; k++) { const t = k / steps; path.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(P[i], 2 * t * (1 - t)).addScaledVector(b, t * t)); } } path.push(P.at(-1));
  return along(path, typeof sec === 'number' ? round(sec) : sec);
}
function along(path, sec) { // carries the outline along a path without twisting
  const dir = i => path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize(), t0 = dir(0), B = Math.abs(t0.x) < 0.8 ? V(1, 0, 0) : V(0, 1, 0); B.addScaledVector(t0, -B.dot(t0)).normalize();
  return skinOver(path.map((p, i) => { const t = dir(i); B.addScaledVector(t, -B.dot(t)).normalize(); const N = V().crossVectors(t, B); return sec.map(([u, v]) => [p.x + B.x * u + N.x * v, p.y + B.y * u + N.y * v, p.z + B.z * u + N.z * v]); }));
}
// Mudguard: a curved, crowned plate over a wheel, from angle a to b (0 = front, half turn = back).
const arch = (R, a, b, w, t = 0.07, n = 12) => along(Array.from({ length: seg(n) + 1 }, (_, i) => { const q = mix(a, b, i / seg(n)); return V(0, Math.sin(q) * R, Math.cos(q) * R); }), [[w / 2, t / 2], [-w / 2, t / 2], ...[-1, -0.94, -0.6, 0, 0.6, 0.94, 1].map((u, i, l) => [(u * w) / 2, i % 6 ? -t / 2 - t * 0.9 * (1 - u * u) : -t * 0.1])]);
const side = (pts, w, bevel = 0.05) => soft(slab(pts, w, bevel).rotateY(-PI / 2)); // flat outline [[z, y], ...] made w wide across the ride
const disc = (r, h, n = 16) => new T.CylinderGeometry(r, r, h, seg(n)), plump = (w, h, d, r) => (low() ? box(w, h, d, r) : rbox(w, h, d, r, 2)); // plump = extra round, for cushions
// Box with worn edges: flat faces joined by narrow strips that shade as if they were round. 44 triangles.
function box(w, h, d, r = 0.05) {
  if (low() && Math.min(w, h, d) < 0.09) return new T.BoxGeometry(w, h, d);
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], id = (c, a) => c * 3 + a; r = Math.min(r, ...H);
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) { const s = c & (1 << k) ? 1 : -1; pos.push(s * (H[k] - (k === a ? 0 : r))); nor.push(k === a ? s : 0); }
  const face = l => { const p = l.map(i => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])), out = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).dot(p.reduce((m, q) => m.add(q), V())) > 0, q = out ? l : l.slice().reverse(); for (let i = 1; i < q.length - 1; i++) idx.push(q[0], q[i], q[i + 1]); };
  for (let a = 0; a < 3; a++) { const [b, c] = [1 << ((a + 1) % 3), 1 << ((a + 2) % 3)]; for (const s of [0, 1 << a]) face([s, s + b, s + b + c, s + c].map(v => id(v, a))); for (const v of [0, b, c, b + c]) face([id(v, (a + 1) % 3), id(v + (1 << a), (a + 1) % 3), id(v + (1 << a), (a + 2) % 3), id(v, (a + 2) % 3)]); } // faces, then the strips that run along each axis
  for (let c = 0; c < 8; c++) face([0, 1, 2].map(a => id(c, a)));
  const g = mesh3(pos, idx); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g;
}

// Collects painted parts into one shape. add(shape, color, finish, [x,y,z], [rx,ry,rz], scale); both() adds the twin on the other side.
function yard() {
  const list = [], m4 = (p, r, s) => new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), Array.isArray(s) ? V(...s) : V(s, s, s));
  const api = {
    add(g, c, f, p = [0, 0, 0], r = [0, 0, 0], s = 1) { list.push([g, c, f, m4(p, r, s)]); return api; },
    both(g, c, f, p = [0, 0, 0], r = [0, 0, 0], s = 1) { const m = m4(p, r, s); list.push([g, c, f, m], [g, c, f, new T.Matrix4().makeScale(-1, 1, 1).multiply(m)]); return api; },
    done(ground) {
      const src = list.map(([g, c, f, m]) => [g.index ? g.toNonIndexed() : g, new T.Color(c), f, m]), n = src.reduce((a, [g]) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), fin = new Float32Array(n), v = V(), nm = new T.Matrix3(); let i = 0;
      for (const [g, c, f, m] of src) { const { position: p, normal: q } = g.attributes, flip = m.determinant() < 0; nm.getNormalMatrix(m); for (let j = 0; j < p.count; j++, i++) { const s = flip ? j - (j % 3) + [0, 2, 1][j % 3] : j; v.fromBufferAttribute(p, s).applyMatrix4(m).toArray(pos, i * 3); const k = ground ? mix(0.72, 1, clamp((v.y - 0.25) / 0.9)) : 1; col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; fin[i] = f; v.fromBufferAttribute(q, s).applyMatrix3(nm).normalize().toArray(nor, i * 3); } }
      const o = new T.BufferGeometry(); for (const [k, a, w] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['finish', fin, 1]]) o.setAttribute(k, new T.BufferAttribute(a, w)); o.userData.shared = true; return o;
    },
  };
  return api;
}

/* ---------- parts every ride shares ---------- */
const RUBBER = '#494340', DARK = '#4e4b50', STEEL = '#c3ccd6', LAMP = '#fff3cf', ONX = [0, 0, -PI / 2]; // ONX lays a round part along x
// Wheel lying along x with its good side toward +x. tread: 'farm' chevrons, 'mud' blocks, 'road' small blocks.
function wheel(R, W, rim, tread, hub = STEEL) {
  const y = yard(), farm = tread === 'farm', road = tread === 'road', r = R * (farm ? 0.58 : road ? 0.6 : 0.54), h = W / 2, t = farm ? 0.94 : road ? 0.975 : 0.95, n = low() ? 14 : 24;
  y.add(spin([[r, -h * 0.72], [R * 0.72, -h], [R * 0.88, -h * 0.98], [R * t, -h * 0.72], [R * t, h * 0.72], [R * 0.88, h * 0.98], [R * 0.72, h], [r, h * 0.72]], n), RUBBER, FLAT, [0, 0, 0], ONX);
  y.add(spin([[0, -h * 0.4], [r * 0.9, -h * 0.4], [r * 1.05, -h * 0.76], [r * 1.05, h * 0.78], [r * 0.96, h * 0.84], [r * 0.88, h * 0.7], [r * 0.8, h * 0.28], [r * 0.5, h * 0.18], [r * 0.4, h * 0.46], [0, h * 0.5]], n), rim, PAINT, [0, 0, 0], ONX);
  y.add(spin([[r * 0.24, 0], [r * 0.24, h * 0.14], [r * 0.17, h * 0.24], [0, h * 0.26]], seg(10)), hub, METAL, [h * 0.48, 0, 0], ONX);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; if (!low()) y.add(disc(r * 0.06, h * 0.14, 5), hub, METAL, [h * 0.27, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62], ONX); if (!farm) y.add(new T.CircleGeometry(r * 0.13, seg(10)), shade(rim, 0.3), FLAT, [h * 0.285, Math.cos(a + 0.52) * r * 0.66, Math.sin(a + 0.52) * r * 0.66], [0, PI / 2, 0]); }
  const N = low() ? 8 : farm ? 14 : road ? 16 : 12, [x0, turn, half, tall] = farm ? [0.02, 0.2, 0.075, 0.075] : road ? [0.14, 0.05, 0.13, 0.03] : [0.1, 0.1, 0.15, 0.08]; // each lug follows the tire over the shoulder
  const lug = skinOver([[x0, t], [0.7, t], [1.03, 0.87]].map(([x, q], k) => [[half, 0], [half * 0.72, 1], [-half * 0.72, 1], [-half, 0]].map(([a, up]) => { const e = a * (farm && !k ? 0.7 : 1) + ((x - x0) * turn), d = R * (q - 0.02 + up * (tall + 0.02)); return [x * h, Math.cos(e) * d, Math.sin(e) * d]; })), 20, 1);
  for (let i = 0; i < N; i++) for (const k of [1, -1]) y.add(lug, '#5b5350', FLAT, [0, 0, 0], [((i + (k > 0 ? 0 : 0.5)) / N) * TAU, 0, 0], [k, 1, 1]);
  return y.done();
}
const steer = (y, p, tilt, r = 0.21) => { y.add(new T.TorusGeometry(r, 0.03, seg(6), seg(20)), '#26252a', FLAT, p, [tilt, 0, 0]).add(disc(0.055, 0.05, 10), '#26252a', FLAT, p, [tilt + PI / 2, 0, 0]); for (const a of [0, 2.1, -2.1]) y.add(box(0.035, r, 0.02, 0.008), STEEL, METAL, [p[0] + Math.sin(a) * r * 0.5, p[1] - Math.cos(a) * r * 0.5 * Math.cos(tilt), p[2] - Math.cos(a) * r * 0.5 * Math.sin(tilt)], [tilt, 0, a]); };
const lamp = (y, p, r, ry = 0) => { y.both(spin([[0, -0.08], [r * 0.7, -0.07], [r * 1.12, -0.01], [r * 1.12, 0.03], [r * 0.94, 0.04]], seg(16)), STEEL, METAL, p, [PI / 2, ry, 0, 'YXZ']).both(spin([[r * 0.96, 0.02], [r * 0.7, 0.055], [0, 0.075]], seg(16)), LAMP, LIGHT, p, [PI / 2, ry, 0, 'YXZ']); };
const seat = (y, x, hy, z, w, c, trim) => { y.add(plump(w, 0.2, 0.62, 0.09), c, FLAT, [x, hy - 0.2, z + 0.06]).add(plump(w, 0.72, 0.17, 0.08), c, FLAT, [x, hy + 0.22, z - 0.32], [-0.14, 0, 0]).add(box(w * 0.94, 0.05, 0.5, 0.02), trim, FLAT, [x, hy - 0.32, z + 0.05]); };

/* ---------- the rides ---------- */
// Each returns { seat, wheels: [[x, z, radius, shape], ...], body, glass, puff: exhaust tip }.
function tractor() {
  const y = yard(), G = '#33a53f', GD = '#24803a', Y = '#ffcf33', back = wheel(1.0, 0.52, Y, 'farm', G), front = wheel(0.62, 0.38, Y, 'farm', G);
  y.add(shell([[0.22, 1.5, 0.84, 0.86, 0.17, 0.86], [0.9, 1.5, 0.84, 0.84, 0.17, 0.86], [1.5, 1.46, 0.8, 0.76, 0.18, 0.84], [1.92, 1.4, 0.72, 0.64, 0.18, 0.82]], { roll: 0.1 }), G, PAINT); // hood
  y.add(shell([[0.1, 0.95, 0.5, 0.6, 0.08], [1.75, 0.95, 0.46, 0.5, 0.08]]), DARK, FLAT).add(shell([[-1.32, 1.02, 0.66, 0.6, 0.12], [0.2, 1.02, 0.62, 0.6, 0.12]]), GD, PAINT);
  y.add(box(0.56, 0.46, 0.06, 0.03), '#232228', FLAT, [0, 1.36, 1.93], [-0.06, 0, 0]); for (let i = 0; i < 4; i++) y.add(box(0.5, 0.028, 0.04, 0.012), STEEL, METAL, [0, 1.2 + i * 0.09, 1.965 - i * 0.005]);
  y.both(box(0.2, 0.11, 0.06, 0.03), LAMP, LIGHT, [0.215, 1.62, 1.9], [-0.35, 0.18, 0]);
  for (let i = 0; i < 4; i++) y.both(box(0.03, 0.05, 0.36, 0.012), '#1f3d27', FLAT, [0.415, 1.36 + i * 0.085, 1.25], [0, 0, 0.14]); y.both(box(0.02, 0.085, 1.45, 0.008), Y, PAINT, [0.425, 1.24, 1.0], [0, 0.012, 0]);
  y.add(disc(0.09, 1.3), DARK, FLAT, [0, 0.66, 1.25], ONX).add(box(0.36, 0.3, 0.42, 0.08), DARK, FLAT, [0, 0.74, 1.25]); for (let i = -2; i <= 2; i++) y.add(box(0.105, 0.34, 0.24, 0.03), i % 2 ? GD : G, PAINT, [i * 0.115, 0.86, 1.98]);
  y.add(disc(0.13, 1.7), DARK, FLAT, [0, 1.0, -0.72], ONX).add(box(1.2, 0.08, 0.95, 0.035), DARK, FLAT, [0, 1.12, 0.0]);
  y.both(arch(1.13, 0.25, 2.75, 0.56, 0.08), G, PAINT, [0.92, 1.0, -0.72]).both(side(Array.from({ length: 13 }, (_, i) => { const a = 0.25 + (i / 12) * 2.5; return [Math.cos(a) * 1.12, Math.sin(a) * 1.12]; }), 0.05, 0.015), G, PAINT, [0.63, 1.0, -0.72]);
  y.both(box(0.16, 0.1, 0.05, 0.02), '#ff4a3a', LIGHT, [0.95, 1.62, -1.72], [0.6, 0, 0]).both(box(0.12, 0.08, 0.05, 0.02), '#ffb02e', LIGHT, [0.95, 1.98, 0.02], [-1.0, 0, 0]);
  seat(y, 0, 1.78, -0.52, 0.72, Y, DARK); y.add(box(0.4, 0.3, 0.4, 0.05), DARK, FLAT, [0, 1.3, -0.5]);
  y.add(shell([[0.02, 1.72, 0.52, 0.62, 0.1, 0.9], [0.3, 1.72, 0.6, 0.68, 0.12, 0.9]], { roll: 0.05 }), DARK, FLAT).add(disc(0.09, 0.02, 14), '#f7f2e4', LIGHT, [0.12, 1.93, 0.02], [PI / 2 - 0.1, 0, 0]).add(disc(0.09, 0.02, 14), '#f7f2e4', LIGHT, [-0.12, 1.93, 0.02], [PI / 2 - 0.1, 0, 0]);
  y.add(disc(0.035, 0.34, 8), DARK, FLAT, [0, 2.02, 0.0], [-0.7, 0, 0]); steer(y, [0, 2.14, -0.1], -0.75, 0.22);
  y.add(bar([[0.56, 1.2, -1.1], [0.56, 3.42, -1.22], [-0.56, 3.42, -1.22], [-0.56, 1.2, -1.1]], flatBar(0.12, 0.1, 0.03), 0.2), DARK, FLAT).both(box(0.2, 0.14, 0.1, 0.03), LAMP, LIGHT, [0.34, 3.32, -1.12]).add(spin([[0, 0], [0.09, 0], [0.085, 0.12], [0.05, 0.17], [0, 0.18]], seg(14)), '#ff9a2b', LIGHT, [0, 3.47, -1.22]);
  y.both(bar([[0.56, 2.72, -1.18], [0.86, 2.78, -1.1]], 0.02), DARK, FLAT).both(box(0.2, 0.28, 0.05, 0.03), DARK, FLAT, [0.95, 2.8, -1.08], [0, -0.2, 0]).both(box(0.16, 0.23, 0.02, 0.01), '#cfe6f5', METAL, [0.945, 2.8, -1.11], [0, -0.2, 0]);
  y.add(disc(0.075, 0.6), '#4a4a52', METAL, [-0.24, 2.1, 1.02]).add(disc(0.045, 1.0, 12), STEEL, METAL, [-0.24, 2.3, 1.02]).add(disc(0.05, 0.05, 12), '#4a4a52', METAL, [-0.24, 2.83, 1.0], [-0.5, 0, 0]);
  y.add(disc(0.09, 0.2), DARK, FLAT, [0.22, 1.98, 1.1]).add(spin([[0, 0], [0.12, 0], [0.13, 0.05], [0.08, 0.11], [0, 0.12]], seg(14)), DARK, FLAT, [0.22, 2.06, 1.1]);
  for (const k of [0, 1]) y.add(box(0.36, 0.05, 0.22, 0.02), DARK, FLAT, [0.72, 0.5 + k * 0.3, 0.42 - k * 0.03]); y.add(bar([[0.88, 1.15, 0.36], [0.88, 0.48, 0.44]], 0.025), DARK, FLAT).add(bar([[0.56, 1.15, 0.36], [0.56, 0.48, 0.44]], 0.025), DARK, FLAT);
  y.add(side([[-0.24, -0.16], [0.24, -0.16], [0, 0.25]], 0.03, 0.012), '#ff6a2b', PAINT, [0, 1.62, -1.02], [0, PI / 2, 0]).add(box(0.2, 0.08, 0.5, 0.03), DARK, FLAT, [0, 0.72, -1.5]);
  return { seat: { x: 0, y: 1.78, z: -0.5 }, wheels: [[0.95, -0.72, 1.0, back], [0.8, 1.25, 0.62, front]], body: y, puff: [-0.24, 2.86, 1.0] };
}
function tractorRed() { // the old one: round nose, big chrome pipe, lamps on stalks
  const y = yard(), G = '#dd3a2c', GD = '#a82a22', Y = '#fff0d2', back = wheel(1.02, 0.46, Y, 'farm', G), front = wheel(0.52, 0.3, Y, 'farm', G);
  y.add(shell([[0.2, 1.52, 0.7, 0.78, 0.3, 0.92], [0.9, 1.52, 0.7, 0.78, 0.3, 0.92], [1.6, 1.48, 0.66, 0.74, 0.3, 0.92], [1.92, 1.42, 0.56, 0.64, 0.26, 0.92]], { roll: 0.12 }), G, PAINT);
  y.add(shell([[0.1, 0.98, 0.46, 0.5, 0.08], [1.75, 0.98, 0.42, 0.46, 0.08]]), DARK, FLAT).add(shell([[-1.3, 1.04, 0.6, 0.58, 0.2], [0.2, 1.04, 0.56, 0.56, 0.2]]), GD, PAINT);
  y.both(box(0.17, 0.44, 0.06, 0.05), '#232228', FLAT, [0.115, 1.42, 1.9], [-0.03, 0, 0]).add(box(0.045, 0.56, 0.07, 0.02), STEEL, METAL, [0, 1.42, 1.93], [-0.03, 0, 0]); for (let i = 0; i < 5; i++) y.both(box(0.15, 0.022, 0.03, 0.01), STEEL, METAL, [0.115, 1.27 + i * 0.075, 1.935 - i * 0.003]);
  y.both(box(0.02, 0.11, 1.3, 0.008), Y, PAINT, [0.35, 1.5, 0.95]); for (const z of [0.55, 0.75, 0.95]) y.both(disc(0.055, 0.12, 8), DARK, FLAT, [0.24, 1.0, z], ONX);
  y.both(bar([[0.3, 1.42, 1.5], [0.5, 1.46, 1.5], [0.5, 1.6, 1.5]], 0.025), DARK, FLAT); lamp(y, [0.5, 1.7, 1.52], 0.13);
  y.add(disc(0.075, 1.0), DARK, FLAT, [0, 0.55, 1.28], ONX).add(box(0.3, 0.42, 0.32, 0.08), DARK, FLAT, [0, 0.72, 1.28]).add(bar([[-0.42, 0.95, 1.9], [-0.42, 0.95, 2.1], [0.42, 0.95, 2.1], [0.42, 0.95, 1.9]], 0.045, 0.1), STEEL, METAL);
  y.add(disc(0.13, 1.6), DARK, FLAT, [0, 1.02, -0.72], ONX).add(box(1.16, 0.08, 0.9, 0.035), DARK, FLAT, [0, 1.12, -0.02]);
  y.both(arch(1.14, 0.55, 3.0, 0.5, 0.1), G, PAINT, [0.85, 1.02, -0.72]).both(side(Array.from({ length: 13 }, (_, i) => { const a = 0.55 + (i / 12) * 2.45; return [Math.cos(a) * 1.13, Math.sin(a) * 1.13]; }), 0.05, 0.015), G, PAINT, [0.61, 1.02, -0.72]); lamp(y, [0.85, 2.02, 0.18], 0.09);
  y.both(box(0.16, 0.1, 0.05, 0.02), '#ff4a3a', LIGHT, [0.85, 1.42, -1.83], [0.25, 0, 0]);
  seat(y, 0, 1.78, -0.52, 0.7, '#4a4248', G); y.add(disc(0.06, 0.4, 10), STEEL, METAL, [0, 1.3, -0.5]);
  y.add(disc(0.04, 0.8, 8), STEEL, METAL, [0, 1.92, 0.18], [-0.7, 0, 0]).add(disc(0.12, 0.03, 16), '#f7f2e4', LIGHT, [0, 1.8, 0.2], [PI / 2 - 0.3, 0, 0]); steer(y, [0, 2.16, -0.08], -0.75, 0.25);
  y.add(disc(0.05, 0.7, 12), STEEL, METAL, [-0.17, 2.2, 1.1]).add(bar([[-0.17, 2.5, 1.1], [-0.17, 2.85, 1.1], [-0.17, 3.0, 0.92]], 0.06, 0.2), STEEL, METAL).add(disc(0.085, 0.12), DARK, FLAT, [-0.17, 1.95, 1.1]);
  y.add(disc(0.07, 0.09), STEEL, METAL, [0.1, 1.94, 0.6]).add(box(0.34, 0.2, 0.24, 0.05), G, PAINT, [0, 1.52, -1.16]).add(box(0.2, 0.08, 0.6, 0.03), DARK, FLAT, [0, 0.72, -1.45]);
  y.add(disc(0.018, 1.9, 6), '#fff6e6', PAINT, [0.5, 2.4, -1.28], [0.08, 0, 0]).add(side([[-0.02, -0.17], [-0.52, 0], [-0.02, 0.17]], 0.03, 0.012), '#ff8a2b', PAINT, [0.5, 3.16, -1.21]);
  return { seat: { x: 0, y: 1.78, z: -0.5 }, wheels: [[0.88, -0.72, 1.02, back], [0.64, 1.28, 0.52, front]], body: y, puff: [-0.17, 3.02, 0.88] };
}
function truck() { // white feed truck: stubby cab, open box heaped with feed, spout on the side
  const y = yard(), glass = yard(), W = '#fbf8f0', R = '#d63a2e', front = wheel(0.58, 0.38, W, 'mud'), back = wheel(0.58, 0.5, W, 'mud');
  y.add(box(1.0, 0.2, 4.1, 0.06), DARK, FLAT, [0, 0.72, -0.15]).both(disc(0.09, 1.0), DARK, FLAT, [0.4, 0.58, 1.28], ONX).both(disc(0.09, 1.0), DARK, FLAT, [0.4, 0.58, -1.45], ONX);
  y.add(shell([[0.98, 1.3, 1.84, 0.84, 0.2, 0.92], [1.45, 1.27, 1.82, 0.78, 0.22, 0.9], [2.0, 1.2, 1.66, 0.64, 0.2, 0.88]], { roll: 0.12 }), W, PAINT).both(arch(0.74, 0.1, 3.05, 0.42, 0.08), W, PAINT, [0.86, 0.58, 1.28]);
  y.add(box(1.16, 0.46, 0.07, 0.05), '#232228', FLAT, [0, 1.2, 2.0], [-0.08, 0, 0]).add(bar([[-0.6, 0.96, 2.04], [-0.6, 1.45, 2.0], [0.6, 1.45, 2.0], [0.6, 0.96, 2.04], [-0.6, 0.96, 2.04]], 0.03, 0.08), STEEL, METAL); for (let i = 0; i < 4; i++) y.add(box(1.1, 0.035, 0.05, 0.015), STEEL, METAL, [0, 1.05 + i * 0.1, 2.04 - i * 0.008]);
  lamp(y, [0.74, 1.2, 1.98], 0.13); y.both(box(0.16, 0.07, 0.05, 0.02), '#ffa02e', LIGHT, [0.74, 0.98, 2.0]).add(box(1.96, 0.24, 0.18, 0.07), STEEL, METAL, [0, 0.68, 2.12]).both(box(0.1, 0.3, 0.1, 0.03), DARK, FLAT, [0.4, 0.72, 2.2]);
  y.add(box(1.76, 0.1, 1.75, 0.03), DARK, FLAT, [0, 0.9, 0.2]).both(side([[-0.68, 0.72], [0.5, 0.72], [0.72, 1.1], [1.02, 1.3], [1.02, 1.86], [-0.68, 1.86]], 0.12, 0.045), W, PAINT, [0.9, 0, 0]).both(box(0.03, 0.12, 1.66, 0.01), R, PAINT, [0.965, 1.42, 0.17]).both(box(0.05, 0.05, 0.2, 0.02), STEEL, METAL, [0.98, 1.68, -0.4]); for (const z of [-0.56, 0.68]) y.both(box(0.012, 0.98, 0.022, 0.004), '#b9b4a8', FLAT, [0.957, 1.32, z]); y.both(box(0.2, 0.06, 0.9, 0.025), DARK, FLAT, [0.94, 0.66, 0.02]);
  y.add(box(1.78, 0.42, 0.26, 0.1), '#4a4850', FLAT, [0, 1.76, 0.98]).add(disc(0.1, 0.03, 14), '#f7f2e4', LIGHT, [0.36, 1.84, 0.845], [PI / 2, 0, 0]).add(disc(0.1, 0.03, 14), '#f7f2e4', LIGHT, [0.58, 1.84, 0.845], [PI / 2, 0, 0]); steer(y, [0.44, 1.92, 0.6], -0.6, 0.23); y.add(disc(0.03, 0.4, 8), DARK, FLAT, [0.44, 1.8, 0.78], [-0.98, 0, 0]);
  seat(y, 0, 1.55, 0.02, 1.62, '#b98a5c', '#8a6240'); y.add(box(1.6, 0.3, 0.5, 0.05), DARK, FLAT, [0, 1.1, 0.0]).add(box(1.8, 1.25, 0.1, 0.04), W, PAINT, [0, 1.55, -0.63]);
  y.both(bar([[0.88, 1.82, 1.0], [0.8, 4.02, 0.62], [0.8, 4.02, -0.62], [0.88, 1.82, -0.63]], flatBar(0.1, 0.12, 0.03), 0.18), W, PAINT).add(shell([[-0.76, 4.08, 1.84, 0.2, 0.09], [0.86, 4.08, 1.8, 0.2, 0.09]], { roll: 0.06 }), W, PAINT); for (const x of [-0.5, 0, 0.5]) y.add(box(0.15, 0.08, 0.08, 0.03), '#ffa02e', LIGHT, [x, 4.2, 0.72]);
  glass.add(box(1.62, 2.1, 0.02, 0.005), '#ffffff', FLAT, [0, 2.95, 0.81], [-0.172, 0, 0]).add(box(1.6, 1.72, 0.02, 0.005), '#ffffff', FLAT, [0, 3.08, -0.63]); y.add(bar([[-0.3, 1.98, 0.99], [0.12, 2.1, 0.98]], 0.018), DARK, FLAT).add(bar([[0.3, 1.98, 0.99], [0.66, 2.12, 0.98]], 0.018), DARK, FLAT);
  y.both(bar([[0.93, 1.86, 0.9], [1.14, 2.1, 0.92], [1.14, 2.55, 0.9]], 0.022), DARK, FLAT).both(box(0.22, 0.46, 0.08, 0.04), DARK, FLAT, [1.16, 2.4, 0.9], [0, -0.15, 0]).both(box(0.17, 0.38, 0.02, 0.01), '#cfe6f5', METAL, [1.155, 2.4, 0.855], [0, -0.15, 0]);
  y.add(disc(0.06, 1.9, 12), STEEL, METAL, [-0.98, 1.95, -0.78]).add(disc(0.09, 0.8, 12), '#8e979f', METAL, [-0.98, 1.75, -0.78]).add(disc(0.065, 0.1, 12), '#4a4a52', METAL, [-0.98, 2.92, -0.8], [-0.5, 0, 0]);
  y.add(shell([[-2.28, 1.7, 1.5, 1.5, 0.12, 1.32], [-0.9, 1.7, 1.5, 1.5, 0.12, 1.32]], { roll: 0.05 }), W, PAINT); const tilt = -0.158; for (const z of [-1.05, -1.42, -1.79, -2.14]) y.both(box(0.07, 1.42, 0.09, 0.025), '#dfe3e4', PAINT, [0.885, 1.7, z], [0, 0, tilt]); y.both(box(0.03, 0.16, 1.28, 0.01), R, PAINT, [0.965, 2.12, -1.6], [0, 0, tilt]);
  y.add(bar([[-0.98, 2.47, -0.92], [0.98, 2.47, -0.92], [0.98, 2.47, -2.27], [-0.98, 2.47, -2.27], [-0.98, 2.47, -0.92]], flatBar(0.1, 0.1, 0.03), 0.1), STEEL, METAL);
  const f = rng(4), heap = new T.SphereGeometry(1, seg(16), seg(8), 0, TAU, 0, PI / 2), q = heap.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) * (0.88 + 0.16 * Math.sin(q.getX(i) * 7) * Math.cos(q.getZ(i) * 6))); heap.computeVertexNormals(); y.add(heap, '#d9a441', FLAT, [0, 2.38, -1.6], [0, 0, 0], [0.92, 0.48, 0.64]).add(box(1.86, 0.06, 1.28, 0.02), '#b8842f', FLAT, [0, 2.4, -1.6]);
  for (let i = 0; i < (low() ? 12 : 30); i++) { const a = i * 2.4, d = Math.sqrt((i + 0.5) / 30) * 0.92; y.add(new T.TetrahedronGeometry(0.04 + f() * 0.03), ['#f3cf6b', '#b8842f', '#e8bc4c'][i % 3], FLAT, [Math.cos(a) * d * 0.88, 2.4 + 0.46 * Math.sqrt(1 - d * d), -1.6 + Math.sin(a) * d * 0.6], [f() * 6, f() * 6, 0]); }
  y.add(shell([[-0.22, 0, 0.44, 0.34, 0.06], [0.42, -0.02, 0.5, 0.3, 0.06]], { roll: 0.04 }), R, PAINT, [0.92, 1.3, -1.6], [0.62, PI / 2, 0, 'YXZ']).add(box(0.42, 0.34, 0.05, 0.02), DARK, FLAT, [1.27, 0.98, -1.6], [0.25, PI / 2, 0, 'YXZ']);
  y.both(arch(0.74, 0.3, 2.85, 0.5, 0.06), DARK, FLAT, [0.86, 0.58, -1.45]).both(box(0.12, 0.26, 0.06, 0.03), '#ff4a3a', LIGHT, [0.62, 1.12, -2.3]).add(box(1.7, 0.18, 0.14, 0.05), DARK, FLAT, [0, 0.66, -2.36]); for (let i = 0; i < 4; i++) y.add(box(0.44, 0.035, 0.05, 0.012), STEEL, METAL, [-0.2, 1.2 + i * 0.32, -2.34]); y.add(bar([[-0.42, 0.98, -2.34], [-0.42, 2.45, -2.34]], 0.022), STEEL, METAL).add(bar([[0.02, 0.98, -2.34], [0.02, 2.45, -2.34]], 0.022), STEEL, METAL);
  return { seat: { x: 0.44, y: 1.55, z: 0.04 }, wheels: [[0.86, 1.28, 0.58, front], [0.84, -1.45, 0.58, back]], body: y, glass, puff: [-0.98, 2.98, -0.84] };
}
function cart() { // golf cart with a party fringe and a cooler on the back
  const y = yard(), glass = yard(), B = '#1fa7c9', CR = '#fff1d6', w = wheel(0.42, 0.3, '#f4f6f7', 'road');
  y.add(shell([[0.66, 1.06, 1.46, 0.86, 0.2, 0.92], [1.1, 1.0, 1.46, 0.76, 0.24, 0.86], [1.66, 0.82, 1.24, 0.46, 0.2, 0.84]], { roll: 0.12, deg: 50 }), B, PAINT).add(shell([[-1.62, 0.86, 1.42, 0.56, 0.18, 0.94], [-0.42, 0.86, 1.46, 0.6, 0.12, 0.96]], { roll: 0.1 }), B, PAINT);
  y.add(box(1.4, 0.1, 1.5, 0.03), DARK, FLAT, [0, 0.6, 0.15]).both(box(0.1, 0.16, 1.2, 0.05), B, PAINT, [0.7, 0.6, 0.12]).both(arch(0.52, 0.1, 3.04, 0.26, 0.05), DARK, FLAT, [0.66, 0.42, 1.12]).both(arch(0.52, 0.1, 3.04, 0.26, 0.05), DARK, FLAT, [0.66, 0.42, -1.05]);
  lamp(y, [0.42, 0.88, 1.62], 0.11, 0.1); y.add(box(0.5, 0.1, 0.05, 0.03), STEEL, METAL, [0, 0.78, 1.7]).add(bar([[-0.62, 0.52, 1.5], [-0.5, 0.5, 1.8], [0.5, 0.5, 1.8], [0.62, 0.52, 1.5]], 0.05, 0.12), DARK, FLAT).both(box(0.14, 0.09, 0.05, 0.02), '#ff4a3a', LIGHT, [0.5, 0.92, -1.62]);
  seat(y, 0, 1.24, -0.28, 1.36, CR, '#c98f56'); y.add(box(0.03, 0.66, 0.02, 0.008), '#c98f56', FLAT, [0, 1.47, -0.505], [-0.14, 0, 0]).add(box(1.3, 0.1, 0.3, 0.04), '#4a4850', FLAT, [0, 1.46, 0.62], [0.2, 0, 0]); steer(y, [0.38, 1.66, 0.34], -0.65, 0.2); y.add(disc(0.03, 0.4, 8), DARK, FLAT, [0.38, 1.52, 0.48], [-0.8, 0, 0]);
  y.both(bar([[0.66, 1.32, 0.78], [0.68, 3.7, 0.6]], 0.036), '#fbf8f0', PAINT).both(bar([[0.66, 1.1, -1.0], [0.68, 3.7, -1.12]], 0.036), '#fbf8f0', PAINT).both(bar([[0.67, 1.42, -0.72], [0.67, 1.42, -1.0]], 0.025), STEEL, METAL);
  y.add(shell([[-1.36, 3.78, 1.66, 0.15, 0.07], [-0.3, 3.84, 1.7, 0.17, 0.08], [0.82, 3.78, 1.66, 0.15, 0.07]], { roll: 0.06, deg: 50 }), CR, PAINT);
  const flap = side([[-0.075, 0], [0.075, 0], [0.045, -0.12], [0, -0.15], [-0.045, -0.12]], 0.02, 0), hue = ['#ef4b3f', '#ffcf33', '#1fa7c9']; for (let i = 0; i < 14; i++) y.both(flap, hue[i % 3], FLAT, [0.83, 3.73, -1.29 + i * 0.155]); for (let i = 0; i < 11; i++) { y.add(flap, hue[i % 3], FLAT, [-0.77 + i * 0.154, 3.73, 0.83], [0, PI / 2, 0]).add(flap, hue[i % 3], FLAT, [-0.77 + i * 0.154, 3.73, -1.37], [0, PI / 2, 0]); }
  glass.add(box(1.26, 1.06, 0.02, 0.005), '#ffffff', FLAT, [0, 1.94, 0.725], [-0.075, 0, 0]); y.add(bar([[-0.65, 2.48, 0.69], [0.65, 2.48, 0.69]], 0.02), STEEL, METAL);
  y.add(box(0.8, 0.42, 0.46, 0.06), '#e6392f', PAINT, [0, 1.36, -1.25]).add(box(0.84, 0.12, 0.5, 0.05), '#fbf8f0', PAINT, [0, 1.6, -1.25]).add(bar([[-0.3, 1.64, -1.25], [-0.3, 1.8, -1.25], [0.3, 1.8, -1.25], [0.3, 1.64, -1.25]], 0.022, 0.06), '#fbf8f0', PAINT).add(bar([[-0.66, 1.12, -1.5], [-0.66, 1.42, -1.56], [0.66, 1.42, -1.56], [0.66, 1.12, -1.5]], 0.025, 0.08), STEEL, METAL);
  return { seat: { x: 0.36, y: 1.24, z: -0.26 }, wheels: [[0.68, 1.12, 0.42, w], [0.68, -1.05, 0.42, w]], body: y, glass };
}
function cage(y, c, r, p) { p.forEach(l => y.both(bar(l, r, 0.16), c, FLAT)); }
function mule() { // green farm runabout with a hay bale in the bed
  const y = yard(), G = '#3f9a45', K = '#3a3940', w = wheel(0.56, 0.38, '#d9dee2', 'mud');
  y.add(shell([[0.86, 1.3, 1.46, 0.66, 0.16, 0.9], [1.3, 1.26, 1.46, 0.6, 0.2, 0.86], [1.84, 1.12, 1.26, 0.44, 0.16, 0.86]], { roll: 0.1, deg: 50 }), G, PAINT).add(shell([[0.8, 0.86, 1.1, 0.4, 0.08], [1.86, 0.86, 1.0, 0.34, 0.08]]), K, FLAT);
  y.both(arch(0.7, 0.2, 2.9, 0.36, 0.07), K, FLAT, [0.8, 0.56, 1.22]).both(arch(0.7, 0.35, 2.8, 0.36, 0.07), K, FLAT, [0.8, 0.56, -1.2]).add(box(1.44, 0.1, 1.7, 0.03), K, FLAT, [0, 0.82, 0.15]).both(side([[-0.5, 0.68], [0.55, 0.68], [0.8, 0.95], [0.8, 1.12], [0.45, 0.98], [-0.2, 0.98], [-0.5, 1.2]], 0.12, 0.04), G, PAINT, [0.74, 0, 0]);
  y.add(box(1.0, 0.24, 0.06, 0.04), '#232228', FLAT, [0, 1.1, 1.84], [-0.1, 0, 0]); for (let i = 0; i < 3; i++) y.add(box(0.5, 0.03, 0.04, 0.012), STEEL, METAL, [0, 1.03 + i * 0.07, 1.88]); lamp(y, [0.44, 1.12, 1.84], 0.11); y.add(bar([[-0.55, 0.7, 1.86], [-0.55, 0.78, 2.04], [-0.4, 1.36, 2.02], [0.4, 1.36, 2.02], [0.55, 0.78, 2.04], [0.55, 0.7, 1.86]], 0.04, 0.12), K, FLAT).add(bar([[-0.53, 0.86, 2.04], [0.53, 0.86, 2.04]], 0.035), K, FLAT);
  seat(y, 0, 1.44, -0.08, 1.4, '#55525c', G); y.add(box(1.36, 0.3, 0.5, 0.05), K, FLAT, [0, 1.0, -0.06]).add(box(1.38, 0.34, 0.22, 0.09), K, FLAT, [0, 1.62, 0.86]).add(disc(0.09, 0.03, 14), '#f7f2e4', LIGHT, [0.4, 1.7, 0.745], [PI / 2, 0, 0]); steer(y, [0.4, 1.84, 0.5], -0.6, 0.21); y.add(disc(0.03, 0.4, 8), K, FLAT, [0.4, 1.7, 0.66], [-0.95, 0, 0]);
  cage(y, K, 0.05, [[[0.7, 1.45, 0.92], [0.66, 3.92, 0.42], [0.66, 3.92, -0.56], [0.7, 1.1, -0.62]], [[0.68, 2.3, -0.6], [0.67, 3.0, -0.58]]]); for (const [h, z] of [[3.92, 0.4], [3.92, -0.56], [2.35, -0.6]]) y.add(disc(0.045, 1.34, 8), K, FLAT, [0, h, z], ONX);
  y.add(shell([[-0.72, 4.0, 1.52, 0.1, 0.05], [0.56, 4.0, 1.5, 0.1, 0.05]], { roll: 0.05 }), G, PAINT).both(box(0.24, 0.12, 0.08, 0.03), LAMP, LIGHT, [0.4, 3.86, 0.5]);
  y.add(box(1.5, 0.1, 1.3, 0.03), K, FLAT, [0, 1.12, -1.4]).both(box(0.08, 0.42, 1.36, 0.03), G, PAINT, [0.74, 1.32, -1.4]).add(box(1.5, 0.42, 0.08, 0.03), G, PAINT, [0, 1.32, -0.76]).add(box(1.5, 0.42, 0.08, 0.03), G, PAINT, [0, 1.32, -2.06]).both(box(0.05, 0.34, 0.06, 0.015), shade(G, 0.75), PAINT, [0.79, 1.32, -1.2]).both(box(0.05, 0.34, 0.06, 0.015), shade(G, 0.75), PAINT, [0.79, 1.32, -1.62]).both(box(0.16, 0.1, 0.05, 0.02), '#ff4a3a', LIGHT, [0.58, 1.38, -2.11]);
  y.add(plump(1.1, 0.5, 0.62, 0.07), '#e8bc4c', FLAT, [0.02, 1.45, -1.26], [0, 0.06, 0]); for (const x of [-0.28, 0.32]) y.add(bar([[x, 1.19, -0.94], [x, 1.71, -0.94], [x, 1.71, -1.58], [x, 1.19, -1.58]], flatBar(0.035, 0.02, 0.006), 0.05), '#c9702e', FLAT, [0.02, 0, 0]); y.add(spin([[0, 0], [0.15, 0], [0.19, 0.3], [0.2, 0.3], [0.17, 0.02]], seg(16)), STEEL, METAL, [0.4, 1.18, -1.8]).add(disc(0.18, 0.03), '#d9a441', FLAT, [0.4, 1.42, -1.8]);
  y.both(box(0.12, 0.3, 0.3, 0.04), K, FLAT, [0.4, 0.62, 1.22]).add(disc(0.08, 1.3), K, FLAT, [0, 0.56, 1.22], ONX).add(disc(0.08, 1.3), K, FLAT, [0, 0.56, -1.2], ONX);
  return { seat: { x: 0.4, y: 1.44, z: -0.06 }, wheels: [[0.8, 1.22, 0.56, w], [0.8, -1.2, 0.56, w]], body: y };
}
function canam() { // sporty red side-by-side: long springs, sharp nose, light bar and flag
  const y = yard(), R = '#e5282c', K = '#33323a', w = wheel(0.66, 0.46, '#7c7f8c', 'mud', '#e5282c');
  y.add(shell([[0.72, 1.24, 1.3, 0.58, 0.12, 0.84], [1.25, 1.18, 1.22, 0.5, 0.13, 0.78], [1.98, 0.98, 0.78, 0.26, 0.09, 0.72]], { roll: 0.09, deg: 50 }), R, PAINT).add(shell([[0.6, 0.86, 0.9, 0.4, 0.08], [1.9, 0.82, 0.6, 0.26, 0.08]]), K, FLAT).add(box(0.34, 0.05, 0.62, 0.02), K, FLAT, [0, 1.425, 1.2], [0.14, 0, 0]);
  y.both(side([[0.62, 1.32], [1.86, 1.0], [2.02, 1.12], [1.5, 1.42], [0.72, 1.62]], 0.3, 0.05), R, PAINT, [0.72, 0, 0], [0, 0.06, 0]).both(box(0.3, 0.17, 0.1, 0.04), '#1f1e24', FLAT, [0.3, 1.09, 1.92], [-0.5, 0.3, -0.3]).both(box(0.25, 0.1, 0.1, 0.035), LAMP, LIGHT, [0.3, 1.1, 1.945], [-0.5, 0.3, -0.3]).add(box(0.44, 0.13, 0.06, 0.03), '#1f1e24', FLAT, [0, 0.92, 2.0], [0.1, 0, 0]); for (const x of [-0.14, -0.05, 0.05, 0.14]) y.add(box(0.03, 0.12, 0.04, 0.01), R, PAINT, [x, 0.92, 2.03]);
  y.add(box(1.3, 0.1, 1.9, 0.03), K, FLAT, [0, 0.74, 0.0]).both(side([[-1.0, 0.72], [0.55, 0.72], [0.78, 1.0], [0.78, 1.46], [0.3, 1.3], [-0.5, 1.34], [-0.86, 1.6], [-1.02, 1.5]], 0.1, 0.035), K, FLAT, [0.72, 0, 0]).both(side([[-0.92, 1.0], [0.5, 0.86], [0.72, 1.36], [0.3, 1.2], [-0.5, 1.24], [-0.9, 1.5]], 0.06, 0.025), R, PAINT, [0.77, 0, 0]);
  y.add(shell([[-1.9, 1.42, 1.0, 0.34, 0.08, 0.9], [-1.4, 1.34, 1.24, 0.5, 0.1, 0.9], [-0.75, 1.24, 1.3, 0.6, 0.1, 0.92]], { roll: 0.08, deg: 50 }), R, PAINT).add(box(0.8, 0.08, 0.66, 0.03), K, FLAT, [0, 1.63, -1.42], [-0.06, 0, 0]).both(box(0.26, 0.07, 0.05, 0.02), '#ff4a3a', LIGHT, [0.34, 1.46, -1.92]).both(disc(0.075, 0.3, 12), STEEL, METAL, [0.16, 1.12, -1.86], [PI / 2, 0, 0]);
  for (const x of [0.38, -0.38]) { seat(y, x, 1.34, -0.24, 0.6, '#4a4852', R); y.add(box(0.18, 0.62, 0.03, 0.012), R, FLAT, [x, 1.57, -0.465], [-0.14, 0, 0]).both(box(0.09, 0.14, 0.5, 0.04), K, FLAT, [x + 0.27, 1.26, -0.16]); }
  y.add(box(1.24, 0.3, 0.2, 0.08), K, FLAT, [0, 1.56, 0.68]).add(box(0.26, 0.14, 0.03, 0.02), '#9fe0ff', LIGHT, [0.38, 1.64, 0.575]); steer(y, [0.38, 1.74, 0.38], -0.55, 0.2); y.add(disc(0.03, 0.34, 8), K, FLAT, [0.38, 1.62, 0.52], [-1.0, 0, 0]);
  cage(y, K, 0.055, [[[0.66, 1.42, 0.9], [0.6, 3.84, 0.3], [0.6, 3.84, -0.62], [0.66, 1.4, -1.3]], [[0.61, 3.74, -0.64], [0.66, 1.4, -0.62]]]); for (const [h, z] of [[3.84, 0.28], [3.84, -0.62], [2.4, -0.64]]) y.add(disc(0.05, 1.24, 8), K, FLAT, [0, h, z], ONX); y.add(bar([[-0.6, 3.75, -0.66], [0.62, 2.45, -0.98]], 0.04), R, PAINT).add(bar([[0.6, 3.75, -0.66], [-0.62, 2.45, -0.98]], 0.04), R, PAINT);
  y.add(box(1.0, 0.13, 0.1, 0.04), K, FLAT, [0, 3.98, 0.3]); for (let i = 0; i < 6; i++) y.add(box(0.13, 0.08, 0.04, 0.02), LAMP, LIGHT, [-0.375 + i * 0.15, 3.98, 0.35]); y.both(bar([[0.65, 1.95, 0.78], [0.86, 2.0, 0.8]], 0.02), K, FLAT).both(box(0.22, 0.15, 0.08, 0.04), R, PAINT, [0.94, 2.02, 0.8], [0, -0.15, 0]).both(box(0.17, 0.1, 0.02, 0.01), '#cfe6f5', METAL, [0.935, 2.02, 0.755], [0, -0.15, 0]);
  const coil = spin(Array.from({ length: 11 }, (_, i) => [i % 2 ? 0.082 : 0.05, i * 0.05]), seg(10)); for (const [z, k] of [[1.32, 1], [-1.22, -1]]) { y.both(coil, '#ffcf33', PAINT, [0.72, 0.68, z], [0, 0, 0.42]).both(disc(0.03, 0.72, 8), STEEL, METAL, [0.62, 0.92, z], [0, 0, 0.42]).both(bar([[0.3, 0.72, z - 0.22 * k], [0.78, 0.64, z]], 0.04), K, FLAT).both(bar([[0.3, 0.72, z + 0.2 * k], [0.78, 0.64, z]], 0.04), K, FLAT); }
  y.both(arch(0.84, 0.75, 2.3, 0.4, 0.05), R, PAINT, [0.92, 0.66, 1.32]).both(arch(0.84, 0.85, 2.4, 0.4, 0.05), R, PAINT, [0.92, 0.66, -1.22]).add(bar([[-0.36, 0.72, 1.9], [-0.34, 0.78, 2.12], [0.34, 0.78, 2.12], [0.36, 0.72, 1.9]], 0.045, 0.1), K, FLAT);
  y.add(disc(0.014, 2.2, 6), '#fff6e6', PAINT, [-0.6, 2.8, -1.62], [0.1, 0, 0]).add(side([[-0.02, -0.16], [-0.5, 0], [-0.02, 0.16]], 0.03, 0.012), '#ffcf33', PAINT, [-0.6, 3.68, -1.52]);
  return { seat: { x: 0.38, y: 1.34, z: -0.22 }, wheels: [[0.95, 1.32, 0.66, w], [0.95, -1.22, 0.66, w]], body: y };
}
function quad() { // 4-wheeler: a saddle to straddle, handlebars, fat tires and a rack at each end
  const y = yard(), O = '#ff8a1f', K = '#33323a', w = wheel(0.54, 0.44, '#d9dee2', 'mud', O);
  y.add(shell([[-1.2, 0.72, 0.44, 0.34, 0.08], [1.25, 0.72, 0.4, 0.34, 0.08]]), K, FLAT).add(box(0.34, 0.42, 0.5, 0.06), '#5a5963', METAL, [0, 0.9, 0.02]).both(disc(0.07, 0.62), K, FLAT, [0.4, 0.54, 0.92], ONX).both(disc(0.07, 0.62), K, FLAT, [0.4, 0.54, -0.92], ONX);
  y.add(shell([[0.42, 1.2, 0.34, 0.36, 0.12, 0.8], [0.85, 1.16, 0.66, 0.44, 0.16, 0.8], [1.42, 0.98, 0.54, 0.34, 0.13, 0.8]], { roll: 0.1, deg: 50 }), O, PAINT).add(shell([[-1.42, 1.04, 0.66, 0.24, 0.1, 0.9], [-0.55, 1.0, 0.5, 0.3, 0.1, 0.9]], { roll: 0.08, deg: 50 }), O, PAINT);
  y.both(arch(0.7, 0.2, 2.85, 0.5, 0.08), O, PAINT, [0.62, 0.54, 0.92]).both(arch(0.7, 0.3, 2.95, 0.5, 0.08), O, PAINT, [0.62, 0.54, -0.92]).both(box(0.36, 0.07, 0.72, 0.03), K, FLAT, [0.5, 0.5, 0.0]);
  y.add(plump(0.5, 0.22, 1.15, 0.1), '#4a4852', FLAT, [0, 1.2, -0.42]).add(box(0.42, 0.12, 0.9, 0.04), K, FLAT, [0, 1.08, -0.42]);
  y.add(disc(0.05, 0.6, 10), K, FLAT, [0, 1.52, 0.46], [-0.45, 0, 0]).add(bar([[-0.5, 1.74, 0.22], [-0.22, 1.8, 0.34], [0.22, 1.8, 0.34], [0.5, 1.74, 0.22]], 0.035, 0.1), STEEL, METAL).both(disc(0.058, 0.2, 10), '#26252a', FLAT, [0.48, 1.745, 0.23], [0, 0.4, -PI / 2]).add(box(0.24, 0.12, 0.14, 0.05), O, PAINT, [0, 1.82, 0.36], [-0.4, 0, 0]);
  lamp(y, [0.2, 1.04, 1.4], 0.1); y.add(box(0.26, 0.12, 0.05, 0.03), '#232228', FLAT, [0, 0.86, 1.43]).both(box(0.16, 0.08, 0.05, 0.02), '#ff4a3a', LIGHT, [0.22, 1.06, -1.44]);
  for (const [z, h] of [[1.0, 1.5], [-1.08, 1.34]]) { y.add(bar([[-0.42, h, z - 0.3], [-0.42, h, z + 0.3], [0.42, h, z + 0.3], [0.42, h, z - 0.3], [-0.42, h, z - 0.3]], 0.028, 0.08), K, FLAT); for (const x of [-0.2, 0, 0.2]) y.add(bar([[x, h, z - 0.3], [x, h, z + 0.3]], 0.02), K, FLAT); y.both(bar([[0.34, h, z], [0.28, h - 0.3, z]], 0.025), K, FLAT); }
  y.add(bar([[-0.3, 0.66, 1.3], [-0.32, 0.72, 1.62], [0.32, 0.72, 1.62], [0.3, 0.66, 1.3]], 0.04, 0.1), K, FLAT).add(bar([[-0.24, 0.72, 1.6], [-0.2, 1.06, 1.56], [0.2, 1.06, 1.56], [0.24, 0.72, 1.6]], 0.03, 0.08), K, FLAT);
  y.add(disc(0.06, 0.5, 12), STEEL, METAL, [0.26, 0.86, -1.3], [PI / 2, 0, 0]).add(plump(0.5, 0.26, 0.36, 0.06), '#e8bc4c', FLAT, [0, 1.5, -1.08]);
  return { seat: { x: 0, y: 1.42, z: -0.36 }, wheels: [[0.72, 0.92, 0.54, w], [0.72, -0.92, 0.54, w]], body: y };
}
const KINDS = { tractor, tractorRed, truck, quad, cart, mule, canam };

const built = new Map(), one = new T.Matrix4();
export function makeRide(kind) {
  const key = kind + quality(); if (!built.has(key)) { const d = KINDS[kind](); built.set(key, { ...d, body: d.body.done(true), glass: d.glass?.done() }); }
  const d = built.get(key), g = new T.Group(), hull = new T.Group(), wheels = [], put = (geo, m, to) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  put(d.body, skinMat(), hull); if (d.glass) put(d.glass, mat('#d7f0fb', { rough: 0.05, alpha: 0.32, rim: 1 }), hull).castShadow = false; g.add(hull);
  for (const [x, z, r, geo] of d.wheels) for (const s of [1, -1]) { const w = put(geo, skinMat(), g); w.position.set(x * s, r, z); w.scale.x = s; w.userData.r = r; wheels.push(w); }
  const puffs = d.puff && new T.InstancedMesh(new T.IcosahedronGeometry(0.13, 1), mat('#ffffff', { alpha: 0.72, rough: 1 }), 5); if (puffs) { puffs.frustumCulled = false; g.add(puffs); }
  const c = contact(1, 0.5); c.scale.set(1.35, 1, 2.3); g.add(c); const at = { ...d.seat }; let t = Math.random() * 9, v = 0;
  return {
    group: g, seat: at, wheels,
    update(dt, speed = 0) {
      t += dt; v = mix(v, speed, Math.min(1, dt * 5)); for (const w of wheels) w.rotation.x += (speed * dt) / w.userData.r;
      const k = clamp(Math.abs(v) / 6), up = Math.sin(t * 34) * 0.0025 + k * (0.022 * Math.sin(t * 9.1) + 0.014 * Math.sin(t * 14.3 + 1)); if (puffs) for (let i = 0; i < 5; i++) { const u = (t * (0.9 + k) + i / 5) % 1, z = k > 0.02 ? Math.sin(Math.min(1, u * 1.15) * PI) * (0.6 + u) * Math.min(1, k * 4) : 0; puffs.setMatrixAt(i, one.makeScale(z, z, z).setPosition(d.puff[0], d.puff[1] + u * 0.9, d.puff[2] - u * (0.2 + k * 1.6))); puffs.instanceMatrix.needsUpdate = true; } // puffs only while it drives
      hull.position.y = up; hull.rotation.set(k * 0.012 * Math.sin(t * 7.7) - clamp(speed - v, -3, 3) * 0.018, 0, k * 0.012 * Math.sin(t * 6.3 + 2)); at.y = d.seat.y + up;
    },
    dispose() { drop(g); },
  };
}
