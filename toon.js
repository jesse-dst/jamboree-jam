// The cartoon 3D kit: one set of materials, shapes and lights, so people, animals, buildings and land look like one world.
import * as T from './vendor/three.module.min.js';
export { T };

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export const rng = (seed = 1) => { let s = (seed * 7919) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
export const shade = (hex, k) => { const c = new T.Color(hex), h = {}; c.getHSL(h); return '#' + c.setHSL(h.h, h.s, clamp(h.l * k)).getHexString(); };

// Warm, sunny farm colors. Use these first; mix new ones to sit next to them.
export const PAL = {
  grass: '#7cc242', grassLight: '#a5d95a', grassDark: '#4f9a35', dirt: '#c98f56', dirtLight: '#e2b77c', dirtDark: '#9a6236', sand: '#ecd3a0',
  barn: '#cf3b2f', barnDark: '#9c2720', cream: '#fff4dd', white: '#fffaf0', wood: '#b5763f', woodDark: '#7d4c28', woodLight: '#d9a066', hay: '#f0c454', hayDark: '#d49b32',
  metal: '#c9d3dc', metalDark: '#7f8d9a', tire: '#2d2b30', green: '#2f9e44', yellow: '#ffcf33', sky: '#6cc4f5', skyLow: '#d9f1fb', leaf: '#58b03c', leafDark: '#2f8038', leafLight: '#93d04f',
  blue: '#2f7bff', red: '#f0394d', teal: '#23b5a4', purple: '#8a5cf0', orange: '#ff8a2b', pink: '#ff6fae', gold: '#ffc52e', ink: '#3a2417',
};

// 'high' | 'mid' | 'low'. ?q=low in the address forces one. Phones start at mid; the boards step down by themselves if frames run slow.
let Q = null;
export function quality() {
  if (Q) return Q;
  const f = new URLSearchParams(location.search).get('q');
  if (f === 'high' || f === 'mid' || f === 'low') return (Q = f);
  const small = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory; // only Android tells its memory; Safari hides it and says 4 cores on every iPhone
  return (Q = small ? (!mem || (mem >= 4 && navigator.hardwareConcurrency >= 6) ? 'mid' : 'low') : 'high');
}

/* ---------- materials ---------- */
// A soft light edge on every shape is what makes it read as a cartoon movie instead of plain plastic.
function rimmed(m, k) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
      `float rimV = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
       outgoingLight += diffuseColor.rgb * rimV * ${k.toFixed(3)} * vec3(1.25, 1.18, 1.02);
       #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'rim' + k.toFixed(3);
  return m;
}
const mats = new Map();
// mat('#ff0000', { rough, metal, rim, glow, power, map, alpha, both, vertex, flat }). Same request, same material, so bake() can join parts.
export function mat(color = '#ffffff', o = {}) {
  const { rough = 0.72, metal = 0, rim = 0.55, glow = null, power = 1, map = null, alpha = 1, both = false, vertex = false, flat = false } = o;
  const key = [color, rough, metal, rim, glow, power, map ? map.uuid : '', alpha, both, vertex, flat].join('|');
  if (!mats.has(key)) {
    const p = { color, roughness: rough, metalness: metal, map, vertexColors: vertex, flatShading: flat, side: both ? T.DoubleSide : T.FrontSide };
    if (glow) { p.emissive = glow === true ? color : glow; p.emissiveIntensity = power; }
    if (alpha < 1) { p.transparent = true; p.opacity = alpha; p.depthWrite = alpha > 0.85; }
    const m = rimmed(new T.MeshStandardMaterial(p), rim); m.userData.shared = true; mats.set(key, m);
  }
  return mats.get(key);
}
// For anything whose colors are painted on the vertices: sculpt(), paint(), grade().
export const painted = (o = {}) => mat('#ffffff', { ...o, vertex: true });

/* ---------- drawn textures ---------- */
export function tex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.repeat[0] ?? o.repeat, o.repeat[1] ?? o.repeat); }
  return t;
}
// Hand-painted looking surfaces in light greys, tinted by the material color. One copy covers `size` board units when the shape went through uvBox().
const SURF = {
  planks: [2, (g, S) => { const r = rng(3), n = 5, w = S / n; for (let i = 0; i < n; i++) { const v = 226 + r() * 29; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * w, 0, w, S); for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(90,60,40,${0.05 + r() * 0.09})`; g.lineWidth = 1 + r() * 2.5; const x = (i + r()) * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 5, S * 0.3, x - 5, S * 0.7, x, S); g.stroke(); } g.fillStyle = 'rgba(70,40,25,.42)'; g.fillRect(i * w - 1.5, 0, 4, S); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(i * w + 3, 0, 2.5, S); } }],
  siding: [2, (g, S) => { const n = 6, h = S / n; for (let i = 0; i < n; i++) { const a = g.createLinearGradient(0, i * h, 0, (i + 1) * h); a.addColorStop(0, '#fff'); a.addColorStop(0.8, '#f1ece6'); a.addColorStop(0.9, '#c9bdb2'); a.addColorStop(1, '#a99a8c'); g.fillStyle = a; g.fillRect(0, i * h, S, h + 1); } }],
  shingle: [2.4, (g, S) => { const r = rng(9), n = 6, h = S / n; g.fillStyle = '#b9b2ad'; g.fillRect(0, 0, S, S); for (let i = 0; i < n; i++) for (let j = -1; j < 5; j++) { const v = 208 + r() * 47, x = (j + (i % 2) * 0.5) * (S / 4), w = S / 4; const a = g.createLinearGradient(0, i * h, 0, (i + 1) * h); a.addColorStop(0, `rgb(${v},${v},${v})`); a.addColorStop(1, `rgb(${v * 0.8},${v * 0.78},${v * 0.78})`); g.fillStyle = a; g.beginPath(); g.roundRect(x + 1.5, i * h - 6, w - 3, h + 4, [0, 0, 10, 10]); g.fill(); } }],
  tin: [1.6, (g, S) => { const n = 8, w = S / n; for (let i = 0; i < n; i++) { const a = g.createLinearGradient(i * w, 0, (i + 1) * w, 0); a.addColorStop(0, '#b4bac0'); a.addColorStop(0.35, '#fff'); a.addColorStop(0.7, '#e4e8ec'); a.addColorStop(1, '#a3abb3'); g.fillStyle = a; g.fillRect(i * w, 0, w + 1, S); } }],
  hay: [1.6, (g, S) => { const r = rng(5); g.fillStyle = '#e6ddd0'; g.fillRect(0, 0, S, S); for (let i = 0; i < 1500; i++) { const x = r() * S, y = r() * S, a = (r() - 0.5) * 1.1, l = 10 + r() * 26, v = r(); g.strokeStyle = v < 0.4 ? 'rgba(140,90,30,.33)' : 'rgba(255,255,240,.6)'; g.lineWidth = 1 + r() * 1.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }],
  brick: [2, (g, S) => { const r = rng(7), n = 8, h = S / n; g.fillStyle = '#d8cfc6'; g.fillRect(0, 0, S, S); for (let i = 0; i < n; i++) for (let j = -1; j < 5; j++) { const v = 190 + r() * 65; g.fillStyle = `rgb(${v},${v * 0.96},${v * 0.94})`; g.beginPath(); g.roundRect((j + (i % 2) * 0.5) * (S / 4) + 2, i * h + 2, S / 4 - 4, h - 4, 4); g.fill(); } }],
};
const surfs = new Map();
export function surface(kind) {
  if (!surfs.has(kind)) { const [size, draw] = SURF[kind]; surfs.set(kind, tex(256, 256, g => draw(g, 256), { repeat: 1 / size })); }
  return surfs.get(kind);
}
// wall = clad('planks', PAL.barn). Put it on a shape made with uvBox(geo).
export const clad = (kind, color, o = {}) => mat(color, { rough: kind === 'tin' ? 0.42 : 0.85, metal: kind === 'tin' ? 0.25 : 0, ...o, map: surface(kind) });

/* ---------- shapes ---------- */
const V = (x, y, z) => new T.Vector3(x, y, z);
const geos = new Map(), keep = (k, make) => { if (!geos.has(k)) { const g = make(); g.userData.shared = true; geos.set(k, g); } return geos.get(k); };
// Flat texture mapping by direction, in board units, so planks and shingles stay the same size on every building.
export function uvBox(src) {
  const g = src.index ? src.toNonIndexed() : src.clone(), p = g.attributes.position, uv = new Float32Array(p.count * 2), a = V(), b = V(), c = V(), n = V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.copy(b).sub(a).cross(c.clone().sub(a));
    const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    [a, b, c].forEach((q, k) => { const u = z >= x && z >= y ? [q.x, q.y] : x >= y ? [q.z, q.y] : [q.x, q.z]; uv.set(u, (i + k) * 2); });
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.userData = {}; return g;
}
// Box with soft corners. Nothing in a cartoon has a sharp edge.
export const rbox = (w, h, d, r = 0.08, s = 3) => keep(`b${w},${h},${d},${r},${s}`, () => {
  r = Math.min(r, w / 2, h / 2, d / 2); const n = s * 2 + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, nn = g.attributes.normal, half = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) {
    const e = [p.getX(i), p.getY(i), p.getZ(i)].map((v, j) => { const st = Math.round((v + 0.5) * n), low = st <= s, t = low ? st / s - 1 : (st - s - 1) / s; return [low ? -half[j] : half[j], Math.sin(t * Math.PI / 2 * 0.9999) ]; });
    const q = V(e[0][1], e[1][1], e[2][1]); const m = Math.max(Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)) || 1; q.divideScalar(m).normalize();
    p.setXYZ(i, e[0][0] + q.x * r, e[1][0] + q.y * r, e[2][0] + q.z * r); nn.setXYZ(i, q.x, q.y, q.z);
  }
  return uvBox(g);
});
export const ball = (r = 1, w = 24, h = 16) => keep(`s${r},${w},${h}`, () => new T.SphereGeometry(r, w, h));
export const cyl = (rt, rb, h, seg = 24, open = false) => keep(`c${rt},${rb},${h},${seg},${open}`, () => new T.CylinderGeometry(rt, rb, h, seg, 1, open));
export const cone = (r, h, seg = 24) => keep(`k${r},${h},${seg}`, () => new T.ConeGeometry(r, h, seg));
export const capsule = (r, h, seg = 16) => keep(`p${r},${h},${seg}`, () => new T.CapsuleGeometry(r, h, 6, seg));
export const ring = (r, t, seg = 32, side = 12, arc = TAU) => keep(`t${r},${t},${seg},${side},${arc}`, () => new T.TorusGeometry(r, t, side, seg, arc));
export const spin = (pts, seg = 28) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(Math.max(0, x), y)), seg);            // [[radius, height], ...] turned round the middle
export const tube = (pts, r = 0.05, seg = 24, side = 10, closed = false) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p)), closed), seg, r, side, closed);
export function slab(pts, depth, bevel = 0.05, holes = []) { // flat outline pushed out along z, soft edges
  const s = pts instanceof T.Shape ? pts : new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1]))));
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 16 });
  g.translate(0, 0, -(depth - bevel * 2) / 2); return uvBox(g);
}
export const mesh = (geo, m = '#ffffff', x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
export const group = (...kids) => { const g = new T.Group(); const l = kids.flat().filter(Boolean); if (l.length) g.add(...l); return g; };
export const at = (o, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

/* ---------- vertex paint ---------- */
const lin = hex => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
export function paint(geo, fn) { // fn(x, y, z, nx, ny, nz) -> '#hex' or [r,g,b]; or one color for all of it
  const g = geo.userData.shared ? geo.clone() : geo; g.userData = {}; const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), memo = new Map(), one = typeof fn === 'string' ? lin(fn) : null;
  for (let i = 0; i < p.count; i++) { let v = one || fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); if (typeof v === 'string') { if (!memo.has(v)) memo.set(v, lin(v)); v = memo.get(v); } c.set(v, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}
export function grade(geo, low, high, y0, y1) { // bottom color to top color; grounds a shape and gives it depth for free
  geo.computeBoundingBox(); const b = geo.boundingBox, a = y0 ?? b.min.y, z = y1 ?? b.max.y, l = lin(low), h = lin(high);
  return paint(geo, (_, y) => { const t = ease(clamp((y - a) / (z - a || 1))); return [mix(l[0], h[0], t), mix(l[1], h[1], t), mix(l[2], h[2], t)]; });
}

/* ---------- sculpt: smooth clay shapes ---------- */
// Melts simple pieces into one smooth painted skin. This is how round cartoon bodies, heads, animals, trees and hair clumps are made.
// piece: { a:[x,y,z], r:0.3 | [rx,ry,rz], rot:[x,y,z] }          ball or egg
//        { a:[x,y,z], b:[x,y,z], r:0.2, r2:0.1 }                 limb that tapers from a to b
//        { a:[x,y,z], box:[halfX,halfY,halfZ], r:0.05, rot }     soft box
// plus   c:'#hex' color, k: how far it melts into the rest (default blend), cut:true carves it out, m:true adds a mirror copy across x,
//        j: joint number (adds skinIndex/skinWeight for a SkinnedMesh; mj is the joint for the mirror copy), jk: joint softness.
// options: cell = detail (smaller is finer), blend, edge = color edge softness, floor = flat bottom at this y.
export function sculpt(list, { cell = 0.05, blend = 0.08, edge = cell * 0.9, floor = null, flat = 0 } = {}) {
  const P = [];
  for (const q of list) { P.push(q); if (q.m) { const f = v => v && [-v[0], v[1], v[2]]; P.push({ ...q, a: f(q.a), b: f(q.b), rot: q.rot && [q.rot[0], -q.rot[1], -q.rot[2]], j: q.mj ?? q.j }); } }
  const parts = P.map(q => {
    const o = { ...q, k: q.k ?? blend, col: lin(q.c || '#ffffff') }, e = Array.isArray(q.r) ? q.r : [q.r ?? 0.05, q.r ?? 0.05, q.r ?? 0.05];
    if (q.rot) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...q.rot)).transpose().elements; o.R = m; }
    const ext = q.box ? Math.hypot(...q.box) + (q.r ?? 0) : q.b ? Math.max(q.r, q.r2 ?? q.r) : Math.max(...e);
    const c = q.b ? q.a.map((v, i) => (v + q.b[i]) / 2) : q.a, R = ext + (q.b ? Math.hypot(...q.a.map((v, i) => v - q.b[i])) / 2 : 0);
    o.cx = c[0]; o.cy = c[1]; o.cz = c[2]; o.R0 = R;
    if (q.b) { o.ba = q.b.map((v, i) => v - q.a[i]); o.l2 = o.ba[0] ** 2 + o.ba[1] ** 2 + o.ba[2] ** 2 || 1e-9; o.r2 = q.r2 ?? q.r; } else if (!q.box) { o.e = e; o.round = e[0] === e[1] && e[1] === e[2]; }
    const lo = [0, 1, 2].map(i => (q.b ? Math.min(q.a[i], q.b[i]) : q.a[i]) - ext), hi = [0, 1, 2].map(i => (q.b ? Math.max(q.a[i], q.b[i]) : q.a[i]) + ext);
    return Object.assign(o, { lo, hi });
  });
  const one = (o, x, y, z) => {
    let px = x - o.a[0], py = y - o.a[1], pz = z - o.a[2];
    if (o.b) { const h = clamp((px * o.ba[0] + py * o.ba[1] + pz * o.ba[2]) / o.l2); return Math.hypot(px - o.ba[0] * h, py - o.ba[1] * h, pz - o.ba[2] * h) - (o.r + (o.r2 - o.r) * h); }
    if (o.R) { const m = o.R, a = m[0] * px + m[4] * py + m[8] * pz, b = m[1] * px + m[5] * py + m[9] * pz, c = m[2] * px + m[6] * py + m[10] * pz; px = a; py = b; pz = c; }
    if (o.box) { const r = o.r ?? 0.05, a = Math.abs(px) - o.box[0] + r, b = Math.abs(py) - o.box[1] + r, c = Math.abs(pz) - o.box[2] + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; }
    if (o.round) return Math.hypot(px, py, pz) - o.e[0];
    const [ex, ey, ez] = o.e, k0 = Math.hypot(px / ex, py / ey, pz / ez), k1 = Math.hypot(px / (ex * ex), py / (ey * ey), pz / (ez * ez)); return k1 < 1e-9 ? -Math.min(ex, ey, ez) : (k0 * (k0 - 1)) / k1;
  };
  const field = (x, y, z) => {
    let d = 1e3;
    for (const o of parts) {
      const far = Math.hypot(x - o.cx, y - o.cy, z - o.cz) - o.R0;
      if (o.cut) { if (-far + o.k < d) continue; const e = -one(o, x, y, z), h = Math.max(o.k - Math.abs(d - e), 0) / (o.k || 1); d = Math.max(d, e) + h * h * o.k * 0.25; }
      else { if (far > d + o.k) continue; const e = one(o, x, y, z), h = Math.max(o.k - Math.abs(d - e), 0) / (o.k || 1); d = Math.min(d, e) - h * h * o.k * 0.25; }
    }
    return floor === null ? d : Math.max(d, floor - y);
  };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let pad = 0;
  for (const o of parts) if (!o.cut) { pad = Math.max(pad, o.k * 0.3); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], o.lo[i]); hi[i] = Math.max(hi[i], o.hi[i]); } }
  pad += cell * 2; const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i] + pad * 2) / cell / 4) * 4 + 1), [nx, ny, nz] = n, ox = lo[0] - pad, oy = lo[1] - pad, oz = lo[2] - pad;
  const F = new Float32Array(nx * ny * nz).fill(1), I = (i, j, k) => i + nx * (j + ny * k), reach = cell * 4 * 0.87 * 1.6;
  for (let k = 0; k < nz; k += 4) for (let j = 0; j < ny; j += 4) for (let i = 0; i < nx; i += 4) { // skip blocks nowhere near the skin
    const c = field(ox + (i + 1.5) * cell, oy + (j + 1.5) * cell, oz + (k + 1.5) * cell), skip = Math.abs(c) > reach + blend * 0.25;
    for (let kk = k; kk < Math.min(k + 4, nz); kk++) for (let jj = j; jj < Math.min(j + 4, ny); jj++) for (let ii = i; ii < Math.min(i + 4, nx); ii++) F[I(ii, jj, kk)] = skip ? c : field(ox + ii * cell, oy + jj * cell, oz + kk * cell);
  }
  const id = new Int32Array(F.length).fill(-1), pos = [], idx = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = []; let s = 0; for (let c = 0; c < 8; c++) { const d = F[I(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; v.push(d); if (d < 0) s++; }
    if (!s || s === 8) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); m++; }
    id[I(i, j, k)] = pos.length / 3; pos.push(ox + (i + x / m) * cell, oy + (j + y / m) * cell, oz + (k + z / m) * cell);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[I(i, j, k)] < 0;
    if (s !== F[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], s);
    if (s !== F[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], s);
    if (s !== F[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], s);
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), col = new Float32Array(N * 3), h = cell * 0.35, joints = parts.some(o => o.j !== undefined), si = joints && new Uint16Array(N * 4), sw = joints && new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], gx, gy, gz, l;
    for (let t = 0; t < 2; t++) { // settle each point exactly on the skin
      gx = field(x + h, y, z) - field(x - h, y, z); gy = field(x, y + h, z) - field(x, y - h, z); gz = field(x, y, z + h) - field(x, y, z - h); l = Math.hypot(gx, gy, gz) || 1;
      if (!t) { const d = clamp(field(x, y, z), -cell, cell) * 0.9; x -= (gx / l) * d; y -= (gy / l) * d; z -= (gz / l) * d; }
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor.set([gx / l, gy / l, gz / l], i * 3);
    const ds = parts.map(o => (o.cut && !o.c ? 1e3 : Math.abs(one(o, x, y, z)))), best = Math.min(...ds); let w = 0, r = 0, g = 0, b = 0;
    parts.forEach((o, q) => { const u = Math.exp(-(ds[q] - best) / edge); if (u > 0.01) { w += u; r += o.col[0] * u; g += o.col[1] * u; b += o.col[2] * u; } }); col.set([r / w, g / w, b / w], i * 3);
    if (joints) {
      const jw = new Map(); parts.forEach((o, q) => { if (o.j === undefined) return; const u = Math.exp(-(ds[q] - best) / (o.jk ?? 0.06)); jw.set(o.j, Math.max(jw.get(o.j) || 0, u)); });
      const top = [...jw].sort((a, b2) => b2[1] - a[1]).slice(0, 4), sum = top.reduce((a, b2) => a + b2[1], 0) || 1; top.forEach(([j, u], q) => { si[i * 4 + q] = j; sw[i * 4 + q] = u / sum; });
    }
  }
  const out = new T.BufferGeometry(); out.setIndex(idx); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3)); out.setAttribute('uv', new T.BufferAttribute(new Float32Array(N * 2), 2));
  if (joints) { out.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); out.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); }
  return out;
}

/* ---------- joining still parts so phones draw fast ---------- */
// Joins every still mesh under root that shares a material. Mark moving parts with userData.live = true; they and their children are left alone.
export function bake(root) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), sets = new Map();
  (function walk(o) { if (o !== root && o.userData.live) return; if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(o.material)) { const k = o.material.uuid + o.castShadow + o.receiveShadow; sets.has(k) || sets.set(k, []); sets.get(k).push(o); } o.children.forEach(walk); })(root);
  for (const l of sets.values()) {
    if (l.length < 2) continue;
    const m = new T.Mesh(join(l.map(o => [o.geometry, inv.clone().multiply(o.matrixWorld)])), l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = l[0].receiveShadow; root.add(m);
    for (const o of l) { if (o.children.length) { const g = new T.Group(); g.position.copy(o.position); g.quaternion.copy(o.quaternion); g.scale.copy(o.scale); g.add(...o.children.slice()); o.parent.add(g); } o.removeFromParent(); }
  }
  return root;
}
export function join(list) { // [[geometry, matrix], ...] -> one geometry (position, normal, uv, and color when any piece has it)
  const src = list.map(([g, m]) => [g.index ? g.toNonIndexed() : g, m]), n = src.reduce((s, [g]) => s + g.attributes.position.count, 0), tint = src.some(([g]) => g.attributes.color);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = tint && new Float32Array(n * 3).fill(1), v = V(), nm = new T.Matrix3(); let i = 0;
  for (const [g, m] of src) {
    const { position: p, normal: q, uv: u, color: c } = g.attributes, flip = m.determinant() < 0; nm.getNormalMatrix(m);
    for (let j = 0; j < p.count; j++, i++) { const s = flip ? j - (j % 3) + [0, 2, 1][j % 3] : j; v.fromBufferAttribute(p, s).applyMatrix4(m).toArray(pos, i * 3); v.fromBufferAttribute(q, s).applyMatrix3(nm).normalize().toArray(nor, i * 3); if (u) { uv[i * 2] = u.getX(s); uv[i * 2 + 1] = u.getY(s); } if (c) { col[i * 3] = c.getX(s); col[i * 3 + 1] = c.getY(s); col[i * 3 + 2] = c.getZ(s); } }
  }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(pos, 3)); o.setAttribute('normal', new T.BufferAttribute(nor, 3)); o.setAttribute('uv', new T.BufferAttribute(uv, 2)); if (tint) o.setAttribute('color', new T.BufferAttribute(col, 3)); return o;
}
export function dispose(root) { root.removeFromParent(); root.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); for (const m of [o.material].flat()) if (m && !m.userData.shared) { m.map?.dispose(); m.dispose(); } if (o.isSkinnedMesh) o.skeleton.dispose(); }); }

/* ---------- light, sky and shadow ---------- */
const SKY_V = 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY_F = 'varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sunC; uniform vec3 sunD; void main(){ vec3 d = normalize(vP); float h = clamp(d.y, -0.2, 1.0); vec3 c = h < 0.0 ? mix(mid, low, clamp(-h * 9.0, 0.0, 1.0)) : mix(mid, top, pow(clamp(h * 1.7, 0.0, 1.0), 0.65)); float s = max(dot(d, normalize(sunD)), 0.0); c += sunC * (pow(s, 380.0) * 1.4 + pow(s, 9.0) * 0.16); gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>\n }'.replace(' #include', '\n#include');
const SUN = V(-0.55, 0.95, 0.62).normalize(); // light comes from the front left, over the camera's shoulder
export function skyDome(r = 420) {
  const c = h => new T.Color(h), m = new T.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, side: T.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: c('#3a9fea') }, mid: { value: c('#c9ecfb') }, low: { value: c('#8fc25a') }, sunC: { value: c('#fff0c4') }, sunD: { value: SUN } } });
  const o = new T.Mesh(new T.SphereGeometry(r, 32, 20), m); o.renderOrder = -10; o.frustumCulled = false; return o;
}
// One light rig for every scene. aim(x, z, reach) points the shadow at a square of ground this wide each way.
export function lights(renderer, scene, { q = quality(), shadow = 2048 } = {}) {
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.06; renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = q !== 'low'; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const room = new T.Scene(), sky = () => { const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, 0.03).texture; pm.dispose(); };
  room.add(skyDome(10)); scene.environmentIntensity = 0.6; sky(); renderer.domElement.addEventListener('webglcontextrestored', sky); // a phone may drop the drawing when you switch apps; the sky light has to be drawn again then
  const hemi = new T.HemisphereLight('#dff1ff', '#c9b37a', 1.25), sun = new T.DirectionalLight('#ffedc9', 2.7), size = q === 'high' ? shadow : shadow / 2;
  sun.castShadow = q !== 'low'; sun.shadow.mapSize.set(size, size); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3; scene.add(hemi, sun, sun.target);
  const rig = { hemi, sun, aim(x, z, reach) {
    const c = sun.shadow.camera, step = (reach * 2) / size; // move in whole shadow dots so edges do not crawl
    x = Math.round(x / step) * step; z = Math.round(z / step) * step; sun.target.position.set(x, 0, z); sun.position.copy(SUN).multiplyScalar(reach * 2 + 30).add(sun.target.position);
    if (rig.reach !== reach) { rig.reach = reach; Object.assign(c, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 4 + 70 }); c.updateProjectionMatrix(); }
  } };
  rig.aim(0, 0, 20); return rig;
}
let dot = null;
export function contact(r = 0.6, dark = 0.42) { // soft dark patch where something touches the ground
  dot ||= tex(64, 64, g => { const a = g.createRadialGradient(32, 32, 2, 32, 32, 32); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(0.5, 'rgba(255,255,255,.55)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); });
  const m = new T.Mesh(keep('contact', () => new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)), new T.MeshBasicMaterial({ color: '#2a1a08', map: dot, transparent: true, opacity: dark, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.scale.set(r, 1, r); m.position.y = 0.02; m.renderOrder = 1; m.userData.live = true; return m;
}
