// The outdoor world of the board: ground, roads, spaces, crops, trees, fences, pond, hills, clouds and birds.
// One painted map of distances and ground kinds drives the ground and roads, so edges stay crisp however close the camera gets.
import { T, TAU, clamp, mix, ease, rng, quality, mat, painted, clad, uvBox, sculpt, rbox, spin, mesh, group, at, join, paint, grade, dispose as drop } from '../toon.js';
import { K, EDGE, PLACES, height, world, zones, inside } from './map.js';

const HALF = { walk: 1.42, pen: 1.42, drive: 1.66, field: 1.6, truck: 1.66 }; // half the width of each road
const ROADTOP = 0.15, THICK = 0.25;
export const STAND = ROADTOP + THICK;  // add to height(x, z) to stand on a space
const MX = 80, MZ = 64, FAR = 400;     // the detailed map covers 160 x 128 units round the middle; the land runs out to 400
const ROW = 1.35;                      // between crop rows
const PLENTY = { // how much of everything on a computer, a good phone and a slow one
  high: { px: 8, det: 512, far: 2048, step: 0.85, cell: 3, icon: 384, seg: 22, bark: 0.17, leaves: 1, crop: 1, gap: 1, tufts: 1700, flowers: 140, trees: 46, bushes: 44, line: 158 },
  mid: { px: 8, det: 512, far: 1024, step: 1.1, cell: 5, icon: 256, seg: 15, bark: 0.21, leaves: 0.55, crop: 0.6, gap: 1.2, tufts: 600, flowers: 70, trees: 26, bushes: 24, line: 72 },
  low: { px: 6.4, det: 256, far: 1024, step: 2, cell: 8, icon: 192, seg: 12, bark: 0.26, leaves: 0.25, crop: 0.3, gap: 1.8, tufts: 180, flowers: 22, trees: 16, bushes: 9, line: 38 },
};
const soft = (a, b, v) => ease(clamp((v - a) / (b - a)));
const lin = hex => { const c = new T.Color(hex); return [c.r, c.g, c.b]; }, blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const glsl = hex => `vec3(${lin(hex).map(v => v.toFixed(4)).join(',')})`;
const out = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - EDGE.x), Math.max(0, Math.abs(z) - EDGE.z));

// The real ground plus the far hills, which roll up and then down again so the land never shows a cut edge.
function hill(x, z) {
  const o = out(x, z); if (o < 40) return height(x, z);
  const a = Math.atan2(z, x), near = soft(40, 200, o) * (9 + 8 * Math.sin(x * 0.019 + 1) * Math.cos(z * 0.023 + 0.5) + 4 * Math.sin(x * 0.043 - z * 0.035));
  return height(x, z) + near + soft(170, 285, o) * (17 + 9 * Math.sin(a * 5 + 1) + 6 * Math.sin(a * 11 + 2) + 3 * Math.sin(a * 23)) - soft(275, 345, o) * 70;
}

/* ---------- the painted map ---------- */
// Rounds the corners of a road without moving it off its spaces.
function smooth(pts) {
  const o = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], cut = q => { const l = Math.hypot(q[0] - b[0], q[1] - b[1]), t = Math.min(0.42, 1.7 / l); return [mix(b[0], q[0], t), mix(b[1], q[1], t)]; }, p = cut(a), q = cut(c);
    for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; o.push([0, 1].map(j => u * u * p[j] + 2 * u * t * b[j] + t * t * q[j])); }
  }
  o.push(pts[pts.length - 1]); return o;
}
function makeMap(board, px) {
  const W = Math.round(MX * 2 * px), H = Math.round(MZ * 2 * px), N = W * H, kindOf = { walk: 0, pen: 0, drive: 1, field: 2, truck: 3 }, near = [0, 1, 2, 3].map(() => new Float32Array(N).fill(9)), S = new Float32Array(N).fill(9), one = new Float32Array(N), run = new Float32Array(N), wave = new Float32Array(N), MELT = 0.65;
  const lay = (pts, w, f) => { // one road: its own distances first, then melted into the rest so inside corners come out round
    const reach = w + 2.1, box = (v, o, m, n) => [Math.max(0, Math.floor((Math.min(...v) - reach + o) * px)), Math.min(n - 1, Math.ceil((Math.max(...v) + reach + o) * px))], [X0, X1] = box(pts.map(p => p[0]), MX, 0, W), [Z0, Z1] = box(pts.map(p => p[1]), MZ, 0, H);
    for (let j = Z0; j <= Z1; j++) one.fill(9, j * W + X0, j * W + X1 + 1);
    let gone = 0; for (let q = Math.min(1, pts.length - 1); q < pts.length; q++) {
      const [ax, az] = pts[Math.max(0, q - 1)], [bx, bz] = pts[q], [x0, x1] = box([ax, bx], MX, 0, W), [z0, z1] = box([az, bz], MZ, 0, H), dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-9, long = Math.sqrt(l);
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = (i + 0.5) / px - MX - ax, z = (j + 0.5) / px - MZ - az, t = clamp((x * dx + z * dz) / l), u = x - dx * t, v = z - dz * t, d = Math.sqrt(u * u + v * v) - w, k = j * W + i; if (d < one[k]) { one[k] = d; run[k] = l < 1e-8 ? Math.atan2(z, x) * w : gone + t * long; } }
      gone += long;
    }
    for (let j = Z0; j <= Z1; j++) for (let k = j * W + X0; k <= j * W + X1; k++) { const d = one[k]; if (d > 3) continue; if (d < f[k]) f[k] = d; if (d < S[k]) wave[k] = Math.abs(((run[k] / 1.3) % 1 + 1) % 1 - 0.5) * 2; const h = Math.max(MELT - Math.abs(S[k] - d), 0) / MELT; S[k] = Math.min(S[k], d) - h * h * MELT * 0.25; }
  };
  const lines = board.roads.map(r => ({ road: r.road, pts: smooth(r.pts.map(p => world(...p))) }));
  for (const r of lines) lay(r.pts, HALF[r.road], near[kindOf[r.road]]);
  for (const n of board.nodes) if (n.loc) lay([world(n.x, n.y)], 1.85, near[kindOf[n.nb[0].road]]);
  lay([[0, 9.7], [0, 4.9]], 0.9, near[1]); // the slit between the field road and the tractor stop is too thin for grass
  const kind = new Uint8Array(N * 4);
  for (let k = 0; k < N; k++) {
    kind[k * 4 + 3] = 255; S[k] = Math.min(2, S[k]); if (S[k] > 1) continue;
    const a = near[0][k], b = near[1][k], c = near[2][k], d = near[3][k], s = Math.min(a, b, c, d), A = Math.exp((s - a) * 14), B = Math.exp((s - b) * 14), C = Math.exp((s - c) * 14), q = 255 / (A + B + C + Math.exp((s - d) * 14)); kind[k * 4] = A * q; kind[k * 4 + 1] = B * q; kind[k * 4 + 2] = C * q;
  }
  const gap = (x, z) => { // distance to the nearest road edge, up to 2. Below zero is on the road
    const u = clamp((x + MX) * px - 0.5, 0, W - 1.001), v = clamp((z + MZ) * px - 0.5, 0, H - 1.001), i = u | 0, j = v | 0, k = j * W + i, f = u - i, g = v - j;
    return mix(mix(S[k], S[k + 1], f), mix(S[k + W], S[k + W + 1], f), g);
  };
  const dark = (x, z, r, k, rz = r) => { // soft painted shadow
    const u = (x + MX) * px, v = (z + MZ) * px, a = r * px, b = rz * px;
    for (let j = Math.max(0, Math.floor(v - b)); j <= Math.min(H - 1, v + b); j++) for (let i = Math.max(0, Math.floor(u - a)); i <= Math.min(W - 1, u + a); i++) { const d = Math.hypot((i + 0.5 - u) / a, (j + 0.5 - v) / b); if (d < 1) kind[(j * W + i) * 4 + 3] *= 1 - k * ease(1 - d); }
  };
  const textures = () => {
    const half = new Uint16Array(N * 2); for (let k = 0; k < N; k++) { half[k * 2] = T.DataUtils.toHalfFloat(S[k]); half[k * 2 + 1] = T.DataUtils.toHalfFloat(wave[k]); }
    const make = (data, f, t) => { const q = new T.DataTexture(data, W, H, f, t); q.magFilter = T.LinearFilter; q.minFilter = T.LinearFilter; q.needsUpdate = true; return q; };
    const kinds = make(kind, T.RGBAFormat, T.UnsignedByteType); kinds.minFilter = T.LinearMipmapLinearFilter; kinds.generateMipmaps = true; kinds.anisotropy = 4;
    return { tRoad: make(half, T.RGFormat, T.HalfFloatType), tKind: kinds };
  };
  return { lines, gap, dark, textures };
}

const sheet = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g); return c; };
function asTexture(c, srgb = true) { const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; }

// Four tiling greys in one picture, 4 units wide: grass blades, packed dirt, straw, flagstones. Light is painted in from the front left, like the sun.
function detail(S) {
  const r = rng(21), k = S / 512, wrap = (x, y, f) => { for (const a of x < 60 * k ? [0, S] : x > S - 60 * k ? [0, -S] : [0]) for (const b of y < 60 * k ? [0, S] : y > S - 60 * k ? [0, -S] : [0]) f(x + a, y + b); };
  const lay = (base, draw) => sheet(S, S, g => { g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, S, S); draw(g); }).getContext('2d').getImageData(0, 0, S, S).data;
  const grey = (v, a) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
  const blobs = (g, n, lo, hi, a, big) => { for (let i = 0; i < n; i++) { const R = (0.3 + r()) * big * k, t = r() * 3; g.fillStyle = grey(r() < 0.5 ? lo : hi, a); wrap(r() * S, r() * S, (x, y) => { g.beginPath(); g.ellipse(x, y, R, R * 0.6, t, 0, TAU); g.fill(); }); } };
  const grass = lay(122, g => {
    blobs(g, 90, 70, 190, 0.1, 46);
    for (let i = 0; i < 4200; i++) { const y = (i / 4200) * S, l = (13 + r() * 24) * k, w = (1.1 + r() * 1.8) * k, lean = (r() - 0.5) * 17 * k, v = r() < 0.45 ? 40 + r() * 50 : 150 + r() * 85; g.fillStyle = grey(v, 0.34 + r() * 0.3); wrap(r() * S, y, (x, q) => { g.beginPath(); g.moveTo(x - w, q); g.quadraticCurveTo(x - w * 0.6 + lean * 0.2, q - l * 0.6, x + lean, q - l); g.quadraticCurveTo(x + w + lean * 0.3, q - l * 0.5, x + w, q); g.fill(); }); }
  });
  const dirt = lay(128, g => {
    blobs(g, 260, 80, 178, 0.1, 34); for (let i = 0; i < 1500; i++) { g.fillStyle = grey(r() < 0.5 ? 70 : 205, 0.35); g.fillRect(r() * S, r() * S, 1 + 2 * k * r(), 1 + 2 * k * r()); }
    for (let i = 0; i < 120; i++) { const R = (1.6 + r() * r() * 5) * k; wrap(r() * S, r() * S, (x, y) => { g.fillStyle = grey(50, 0.4); g.beginPath(); g.ellipse(x + R * 0.35, y - R * 0.2, R * 1.1, R * 0.85, 0, 0, TAU); g.fill(); g.fillStyle = grey(165, 1); g.beginPath(); g.ellipse(x, y, R, R * 0.8, 0, 0, TAU); g.fill(); g.fillStyle = grey(225, 0.8); g.beginPath(); g.ellipse(x - R * 0.25, y + R * 0.2, R * 0.5, R * 0.35, 0, 0, TAU); g.fill(); }); }
  });
  const straw = lay(105, g => { for (let i = 0; i < 1900; i++) { const a = r() * TAU, l = (16 + r() * 34) * k, v = 120 + (i / 1900) * 110 + r() * 25, c = Math.cos(a) * l, s = Math.sin(a) * l; wrap(r() * S, r() * S, (x, y) => { g.lineWidth = 2.6 * k; g.strokeStyle = grey(30, 0.28); g.beginPath(); g.moveTo(x + 2 * k, y - 2 * k); g.lineTo(x + c + 2 * k, y + s - 2 * k); g.stroke(); g.strokeStyle = grey(v, 0.95); g.beginPath(); g.moveTo(x, y); g.lineTo(x + c, y + s); g.stroke(); }); } });
  const n = 7, seeds = Array.from({ length: n * n }, () => [0.16 + r() * 0.68, 0.16 + r() * 0.68, r()]), all = new Uint8Array(S * S * 4);
  for (let j = 0, q = 0; j < S; j++) for (let i = 0; i < S; i++, q += 4) {
    const u = (i / S) * n, v = (j / S) * n, cu = u | 0, cv = v | 0; let a = 9, b = 9, tone = 0, dx = 0, dy = 0;
    for (let y = cv - 1; y < cv + 2; y++) for (let x = cu - 1; x < cu + 2; x++) { const s = seeds[((y + n) % n) * n + ((x + n) % n)], ex = u - x - s[0], ey = v - y - s[1], d = Math.sqrt(ex * ex + ey * ey); if (d < a) { b = a; a = d; tone = s[2]; dx = ex; dy = ey; } else if (d < b) b = d; }
    const e = soft(0.05, 0.2, b - a), rim = 1 - soft(0.1, 0.42, b - a);
    all[q] = grass[q]; all[q + 1] = dirt[q]; all[q + 2] = straw[q]; all[q + 3] = 255 * e * clamp(0.62 + tone * 0.24 + rim * (dy - dx) * 0.42 + (dirt[q] - 128) * 0.0007, 0.12, 1);
  }
  const t = new T.DataTexture(all, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// Which bare ground lies where: red = packed dirt, green = straw, blue = tilled soil.
function groundKinds(Z) {
  const r = rng(8), s = 3; return asTexture(sheet(MX * 2 * s, MZ * 2 * s, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, MX * 2 * s, MZ * 2 * s); g.scale(s, s); g.translate(MX, MZ); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
    const path = (p, close = true) => { g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); if (close) g.closePath(); };
    const fill = (p, c) => { path(p); g.fillStyle = c; g.fill(); g.lineWidth = 0.8; g.strokeStyle = c; g.globalAlpha = 0.4; g.stroke(); g.globalAlpha = 1; };
    const blot = (x, z, R, c, a = 1, ry = R) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, c); q.addColorStop(0.45, c); q.addColorStop(1, '#000'); g.save(); g.translate(x, z); g.scale(R, ry); g.globalAlpha = a; g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    fill(Z.field, '#00f'); fill(HAY, '#0f0'); for (const k of ['pen', 'rl', 'lot', 'lotT', 'shop']) fill(Z[k], '#f00');
    for (const k of ['pen', 'rl', 'lot']) { g.save(); path(Z[k]); g.clip(); const xs = Z[k].map(p => p[0]), zs = Z[k].map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs); for (let i = 0; i < ((b - a) * (d - c)) / 9; i++) blot(mix(a, b, r()), mix(c, d, r()), 1.2 + r() * 2.2, '#0f0', 0.75, 0.9 + r() * 1.3); g.restore(); }
    for (const p of PLACES) { const [x, z] = world(...p.at); if (p.is === 'critter' || p.is === 'friend') blot(x, z, 1.6, '#f00', 0.45); else if (p.kind === 'trough' || p.kind === 'swings' || p.kind === 'watertank') blot(x, z + 0.4, 3, '#f00', 0.8, 1.9); else if (p.kind === 'barn' || p.kind === 'garage' || p.kind === 'carport' || p.kind === 'bales') blot(x, z + 2.4, p.kind === 'barn' ? 5.4 : 3.2, '#f00', 0.95, 2.6); }
    g.beginPath(); for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, R = POND.r(a) + 0.35 + 0.4 * Math.sin(a * 7) * Math.sin(a * 3); g[i ? 'lineTo' : 'moveTo'](POND.x + Math.cos(a) * R * 1.12, POND.z + Math.sin(a) * R * 0.86); } g.closePath(); g.lineWidth = 1.5; g.strokeStyle = '#f00'; g.stroke();
    for (const t of TRACKS) for (const o of [-0.62, 0.62]) { path(shift(t, o), false); for (const [w, a] of [[1, 0.35], [0.45, 0.5]]) { g.lineWidth = w; g.globalAlpha = a; g.strokeStyle = '#f00'; g.stroke(); } g.globalAlpha = 1; }
    g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 9; i++) { g.lineWidth = 16 - i * 1.7; g.strokeStyle = `rgba(0,0,0,${i > 7 ? 1 : 0.3})`; g.strokeRect(-MX, -MZ, MX * 2, MZ * 2); } // the map must be plain at its border
  }), false);
}
// Two-rut tracks that leave the board and wander over the hills.
const curve = pts => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1]))).getSpacedPoints(pts.length * 9).map(p => [p.x, p.z]);
const shift = (pts, d) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d]; });
const TRACKS = [[[47, -44], [58, -58], [76, -72], [92, -100], [80, -140], [104, -190], [96, -250]], [[-58, 17], [-68, 13], [-82, 18], [-104, 6], [-136, 14], [-176, -18], [-240, -14]], [[-34, -4], [-40, -14], [-37, -30], [-48, -46], [-44, -70], [-60, -98], [-50, -112]], [[57, 5], [66, 12], [80, 10], [102, 26], [138, 14], [180, 30], [240, 10]]].map(curve);

// A patchwork of far fields on a wobbly lattice. The same corners place the hedgerow trees.
const CELL = [46, 38], node = (i, j) => { const r = rng(i * 131 + j * 977 + 5003); r(); return [(i + (r() - 0.5) * 0.5) * CELL[0] + (j % 2) * 9, (j + (r() - 0.5) * 0.45) * CELL[1]]; };
function farPicture(S, Z) {
  const r = rng(31), k = S / (FAR * 2); return asTexture(sheet(S, S, g => {
    g.fillStyle = '#7fb046'; g.fillRect(0, 0, S, S); g.scale(k, k); g.translate(FAR, FAR); g.lineCap = g.lineJoin = 'round';
    const path = p => { g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); };
    const FIELD = [['#8cc751', '#7dba46'], ['#dcc25a', '#cdb04a'], ['#62a63c', '#559a35'], ['#a5d25c', '#98c750'], ['#b98a55', '#a87a48'], ['#e8d27a', '#dcc367'], ['#79bb4a', '#6cae40'], ['#4f9a3c', '#458d34'], ['#c5d868', '#b7cc5a']];
    for (let j = -11; j < 11; j++) for (let i = -9; i < 9; i++) {
      const q = [node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)], c = [0, 1].map(m => (q[0][m] + q[2][m]) / 2), pick = r(), a = r() * 3.2, two = r(); if (q.some(p => out(...p) < 4) || out(...c) < 4) continue;
      const [A, B] = FIELD[(pick * FIELD.length) | 0]; path(q); g.closePath(); g.fillStyle = A; g.fill(); g.save(); g.clip(); g.translate(...c); g.rotate(a); g.strokeStyle = B; g.lineWidth = 1.5; for (let y = -40; y < 40; y += 3.1) { g.beginPath(); g.moveTo(-45, y); g.lineTo(45, y); g.stroke(); }
      if (two > 0.75) { g.fillStyle = 'rgba(255,240,150,.16)'; g.fillRect(-45, 0, 90, 45); } g.restore();
      path(q); g.closePath(); g.strokeStyle = '#4c8a33'; g.lineWidth = 2.2; g.stroke();
    }
    for (let i = 0; i < 900; i++) { const x = (r() - 0.5) * 230, z = (r() - 0.5) * 200, R = 1.5 + r() * r() * 9; g.fillStyle = ['rgba(196,224,96,.12)', 'rgba(60,140,48,.13)', 'rgba(150,206,84,.14)', 'rgba(86,160,58,.12)', 'rgba(226,214,110,.09)'][(r() * 5) | 0]; g.beginPath(); g.ellipse(x, z, R, R * (0.45 + r() * 0.4), r() * 3, 0, TAU); g.fill(); }
    for (const [p, c, l] of [[Z.yard, '#86c648', 1], [Z.con, '#86c648', 1], [Z.year, '#9ccf55', 0]]) { path(p); g.closePath(); g.save(); g.clip(); g.fillStyle = c; g.fillRect(-MX, -MZ, MX * 2, MZ * 2); if (l) for (let i = -90; i < 90; i += 4.4) { g.strokeStyle = 'rgba(178,232,98,.5)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(i - 40, 70); g.lineTo(i + 40, -70); g.stroke(); } else for (let i = 0; i < 90; i++) { g.fillStyle = i % 2 ? 'rgba(226,216,118,.2)' : 'rgba(96,166,62,.2)'; g.beginPath(); g.ellipse(-5 + r() * 54, -32 + r() * 20, 1 + r() * 3, 0.6 + r() * 1.4, 0, 0, TAU); g.fill(); } g.restore(); }
    for (const t of TRACKS) { const far = t.filter(p => Math.abs(p[0]) > 70 || Math.abs(p[1]) > 54); for (const [w, c] of [[3.8, 'rgba(120,150,60,.45)'], [2.3, '#d3a868'], [0.7, 'rgba(126,168,66,.75)']]) { path(far); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } }
  }));
}
const HAY = new T.CatmullRomCurve3([[-54, -46], [-34, -52], [-16, -48], [-11, -38], [-18, -29], [-31, -27], [-40, -16], [-54, -15], [-60, -30]].map(p => new T.Vector3(p[0], 0, p[1])), true).getPoints(60).map(p => [p.x, p.z]);

/* ---------- materials ---------- */
// Like mat() in the kit, plus hooks: vert moves points, color paints, bump bends the light, glow adds light. Everything far away fades into the sky.
function skin(p, { uni = {}, head = '', vert = '', color = '', bump = '', glow = '', rim = 0.3, tint = false }) {
  const m = new T.MeshStandardMaterial({ roughness: 0.92, ...p }), sub = (src, map) => Object.entries(map).reduce((s, [k, v]) => s.replace(`#include <${k}>`, v), src);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni); const top = 'varying vec3 vW;\n' + head;
    s.vertexShader = top + sub(s.vertexShader, {
      color_vertex: '#include <color_vertex>\n' + (tint ? '#ifdef USE_INSTANCING_COLOR\n vColor.xyz = color.xyz * mix(vec3(1.0), instanceColor, uv.y);\n#endif' : ''),
      begin_vertex: '#include <begin_vertex>\n vec2 spot = vec2(0.0);\n#ifdef USE_INSTANCING\n spot = instanceMatrix[3].xz;\n#endif\n' + vert,
      project_vertex: '#include <project_vertex>\n vec4 w4 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n w4 = instanceMatrix * w4;\n#endif\n vW = (modelMatrix * w4).xyz;',
    });
    s.fragmentShader = top + sub(s.fragmentShader, {
      color_fragment: '#include <color_fragment>\n' + color,
      normal_fragment_begin: p.side === T.DoubleSide ? 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' : '#include <normal_fragment_begin>', // leaves are lit the same from both sides
      normal_fragment_maps: '#include <normal_fragment_maps>\n' + bump,
      opaque_fragment: `float rimV = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
        outgoingLight += diffuseColor.rgb * rimV * ${rim.toFixed(3)} * vec3(1.25, 1.18, 1.02); ${glow}
        outgoingLight = mix(outgoingLight, ${glsl('#b9e0ea')}, 0.84 * smoothstep(20.0, 330.0, length(max(abs(vW.xz) - vec2(${EDGE.x}.0, ${EDGE.z}.0), 0.0))));
        #include <opaque_fragment>`,
    });
  };
  m.customProgramCacheKey = () => [head, vert, color, bump, glow, rim, tint].join('|'); return m;
}
const MAPUV = `vW.xz / vec2(${MX * 2}.0, ${MZ * 2}.0) + 0.5`;
const PICS = 'uniform sampler2D tRoad, tKind, tZone, tFar, tDet; uniform float uT;\n';
const SWAY = 'uniform float uT;\n', WIND = 'transformed.xz += uv.x * vec2(sin(uT * 1.9 + spot.x * 0.35 + spot.y * 0.2), 0.6 * cos(uT * 1.5 + spot.x * 0.21 - spot.y * 0.3));';

const groundSkin = uni => skin({ color: '#ffffff', roughness: 1 }, { uni, head: PICS, rim: 0.05, color: `
  vec2 mu = ${MAPUV}; vec4 d = texture2D(tDet, vW.xz * 0.25), D = texture2D(tDet, vW.zx * 0.047 + 0.37); vec3 z = texture2D(tZone, mu + 0.0024 * vec2(sin(vW.z * 0.47 + 2.0 * sin(vW.x * 0.31)), sin(vW.x * 0.53 + 2.0 * sin(vW.z * 0.37)))).rgb;
  float s = texture2D(tRoad, mu).r, ao = texture2D(tKind, mu).a, n = (d.r - 0.5) * 0.5 + (D.g - 0.5) * 0.5;
  vec3 c = texture2D(tFar, vW.xz / ${FAR * 2}.0 + 0.5).rgb; c *= (0.56 + 0.86 * d.r) * (0.82 + 0.34 * D.r); c += vec3(0.05, 0.035, 0.0) * smoothstep(0.55, 0.8, d.r); { float w1 = sin(vW.x * 0.13 + 2.0 * sin(vW.z * 0.07)) * sin(vW.z * 0.17 + 1.5 * sin(vW.x * 0.05 + 1.0)); c = mix(c, c * vec3(1.22, 1.06, 0.8), smoothstep(0.1, 0.8, w1 + (D.r - 0.5))); c = mix(c, c * vec3(0.76, 0.93, 0.98), smoothstep(0.1, 0.8, -w1 + (D.g - 0.5))); }
  vec2 cell = vW.xz * 1.15, id = floor(cell), h2 = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5453), off = fract(cell) - 0.2 - 0.6 * h2; float fl = length(off) / (0.62 + 0.5 * abs(cos(atan(off.y, off.x) * 2.5 + h2.x * 6.0))), patchy = (1.0 - smoothstep(60.0, 78.0, max(abs(vW.x), abs(vW.z) * 1.2))) * smoothstep(0.1, 0.5, sin(vW.x * 0.31 + 1.7 * sin(vW.z * 0.23)) * sin(vW.z * 0.37 + sin(vW.x * 0.19)) + h2.x * 0.5 - 0.12);
  float bloom = patchy * step(0.45, h2.y), size = 0.06 + 0.035 * h2.x, soft1 = fwidth(cell.x) * 0.7 + 0.015; c *= 1.0 - 0.3 * bloom * smoothstep(size * 2.6, size * 0.8, length(off + vec2(-0.05, 0.06)));
  c = mix(c, mix(${glsl('#fffdf2')}, h2.x > 0.8 ? ${glsl('#ffe27a')} : ${glsl('#ffc4e2')}, step(0.55, h2.x)), bloom * smoothstep(size + soft1, size - soft1, fl)); c = mix(c, ${glsl('#f7b52c')}, bloom * smoothstep(size * 0.4 + soft1, size * 0.4 - soft1, fl) * 0.9);
  float wd = smoothstep(0.36, 0.62, z.r + n * 0.5), wg = smoothstep(0.34, 0.66, z.g + (d.b - 0.5) * 0.7) * wd, ws = smoothstep(0.42, 0.58, z.b + n * 0.4 - 0.55 * (1.0 - smoothstep(0.35, 0.75, s + n * 0.5)));
  float wh = smoothstep(0.42, 0.58, z.g + n * 0.55) * (1.0 - smoothstep(0.05, 0.3, z.r)), rake = 0.5 + 0.5 * sin(vW.z * 2.9 + 2.2 * sin(vW.x * 0.06) + n * 1.6);
  c = mix(c, mix(${glsl('#a5bd4c')}, ${glsl('#efd97c')}, clamp(rake * 0.75 + (d.b - 0.5) * 0.55 + 0.05, 0.0, 1.0)) * (0.72 + 0.5 * d.r), wh);
  float row = 0.5 + 0.5 * cos(vW.x * ${(TAU / ROW).toFixed(5)});
  c = mix(c, mix(${glsl('#a06a3a')}, ${glsl('#ecc48a')}, clamp(d.g * 0.7 + D.g * 0.8 - 0.28 + 0.12 * sin(vW.x * 0.5 + sin(vW.z * 0.7) * 1.5), 0.0, 1.0)), wd);
  c = mix(c, mix(${glsl('#a8742c')}, ${glsl('#ffe08a')}, d.b), wg * 0.9);
  c = mix(c, mix(${glsl('#6b3620')}, ${glsl('#b86a40')}, clamp(row * 0.72 + (d.g - 0.5) * 0.9 + (D.g - 0.5) * 0.4, 0.0, 1.0)), ws);
  float edge = 1.0 - smoothstep(0.0, 0.42, s + (d.r - 0.5) * 0.5); c = mix(c, ${glsl('#7d6a34')} * (0.6 + 0.8 * d.g), edge * 0.55 * (1.0 - ws)); c *= 1.0 - 0.42 * exp(-max(s, 0.0) * 4.5);
  c *= mix(vec3(0.24, 0.3, 0.42), vec3(1.0), ao);
  vec2 cl = vW.xz * 0.021 + vec2(uT * 0.012, uT * 0.004); float shadeC = sin(cl.x * 2.1 + sin(cl.y * 1.7 + 1.0)) * sin(cl.y * 2.6 + sin(cl.x * 1.3)); c *= 1.0 - 0.13 * smoothstep(0.25, 0.75, shadeC);
  diffuseColor.rgb = c;`, bump: `normal = normalize(normal + (viewMatrix * vec4(sin(vW.x * ${(TAU / ROW).toFixed(5)}) * 0.42 * ws, 0.0, 0.0, 0.0)).xyz);` });

const roadSkin = uni => skin({ color: '#ffffff', roughness: 0.95 }, { uni, head: PICS, rim: 0.12, color: `
  vec2 mu = ${MAPUV}; vec2 sw = texture2D(tRoad, mu).rg; float s = sw.x; if (s > 0.13) discard; vec4 k = texture2D(tKind, mu); float truck = clamp(1.0 - k.r - k.g - k.b, 0.0, 1.0);
  vec4 d = texture2D(tDet, vW.xz * 0.25), D = texture2D(tDet, vW.zx * 0.061 + 0.21); float mid = s + ${HALF.walk} * k.r + ${HALF.drive} * (1.0 - k.r), n = d.g - 0.5, m = D.g - 0.5;
  vec4 st = texture2D(tDet, vW.xz * 0.235 + 0.13);
  vec3 stone = mix(${glsl('#b8996a')}, ${glsl('#f7e6c4')}, smoothstep(0.0, 0.9, st.a)) * (0.86 + 0.28 * d.g); stone = mix(stone, stone * vec3(0.95, 0.9, 0.82), smoothstep(0.45, 0.6, D.g));
  float rut = exp(-pow((mid - 0.82) / 0.2, 2.0)), hump = 1.0 - smoothstep(0.1, 0.5, mid);
  vec3 dirt = mix(${glsl('#c98a3c')}, ${glsl('#f7cf83')}, clamp(0.55 + n * 1.0 + m * 0.7 + hump * 0.12 - rut * 0.42, 0.0, 1.0));
  vec3 clay = mix(${glsl('#a8401c')}, ${glsl('#f08a55')}, clamp(0.5 + n * 1.1 + m * 0.7 + hump * 0.1 - rut * 0.45, 0.0, 1.0));
  vec3 lane = mix(${glsl('#4c9a2c')}, ${glsl('#b4e25c')}, clamp(0.5 + (d.r - 0.5) * 0.9 + (D.r - 0.5) * 0.5 + rut * 0.3 - hump * 0.1, 0.0, 1.0));
  vec3 c = stone * k.r + dirt * k.g + lane * k.b + clay * truck;
  float aa = fwidth(s) + 0.012, rock = length(max(abs(vec2(0.65 - sw.y * 0.65, s + 0.165)) - vec2(0.45, 0.035), 0.0)) - 0.145 + (d.g - 0.5) * 0.07, band = smoothstep(aa, -aa, rock), bank = smoothstep(-0.42, -0.3, s + (d.g - 0.5) * 0.1);
  c = mix(c * (1.0 - 0.3 * smoothstep(-0.7, -0.34, s)), ${glsl('#6f5a30')} * (0.5 + d.g), bank);
  vec3 trim = ${glsl('#3aa2f7')} * k.r + ${glsl('#ffc51f')} * k.g + ${glsl('#2cc25a')} * k.b + ${glsl('#ff7a28')} * truck; trim *= (0.7 + 0.6 * d.g) * (0.72 + 0.56 * D.g) * mix(0.55, 1.14, smoothstep(0.0, -0.13, rock)); trim = mix(trim, ${glsl('#d8c6a2')}, 0.5 * smoothstep(0.62, 0.72, d.g)); trim += 0.1 * smoothstep(-0.07, -0.15, rock) * smoothstep(0.35, 0.65, d.g);
  c = mix(c, trim, band); c *= mix(vec3(0.3, 0.3, 0.42), vec3(1.0), k.a) * (1.0 - 0.5 * smoothstep(-0.02, 0.12, s)); diffuseColor.rgb = c;`,
  bump: 'normal = normalize(normal + (viewMatrix * vec4((d.g - 0.5) * 0.25, 0.0, (d.r - 0.5) * 0.2, 0.0)).xyz * (1.0 - band));' });

/* ---------- ground and roads ---------- */
function axis(edge, cell, far) { const a = []; for (let v = 0; v < edge; v += cell) a.push(v); let v = edge, s = cell; while (v < far) { a.push(v); s = Math.min(s * 1.13, 13); v += s; } a.push(far); return [...a.slice(1).reverse().map(q => -q), ...a]; }
function terrain(N) {
  const X = axis(81, N.cell, FAR), Z = axis(66, N.cell, FAR), n = X.length, pos = new Float32Array(n * Z.length * 3), nor = new Float32Array(pos.length), idx = [], v = new T.Vector3();
  Z.forEach((z, j) => X.forEach((x, i) => { const q = (j * n + i) * 3, e = 0.6; pos.set([x, hill(x, z), z], q); v.set(hill(x - e, z) - hill(x + e, z), 2 * e, hill(x, z - e) - hill(x, z + e)).normalize().toArray(nor, q); if (i && j) { const a = j * n + i; idx.push(a, a - n, a - 1, a - n, a - n - 1, a - 1); } }));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
// Height of the road at s (distance past its edge): a flat bed, a soft raised lip, then a round fall into the grass.
const bed = s => (s > 0.13 ? -0.14 : -0.14 + (ROADTOP + 0.05 + 0.14) * Math.sqrt(1 - (1 - clamp((0.13 - s) / 0.25)) ** 3) - 0.05 * soft(-0.28, -0.42, s));
function roadMesh(M, N, board) {
  const pos = [], nor = [], idx = [], off = N.step > 1 ? [0.3, 0.08, -0.12, -0.42] : [0.36, 0.13, 0.03, -0.1, -0.25, -0.42];
  const put = (x, z) => { const e = 0.07, y = height(x, z), f = (a, b) => bed(M.gap(a, b)), v = new T.Vector3(f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)).normalize(); pos.push(x, y + f(x, z), z); nor.push(v.x, v.y, v.z); };
  for (const r of M.lines) {
    const w = HALF[r.road], c = new T.CatmullRomCurve3(r.pts.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'), n = Math.max(2, Math.ceil(c.getLength() / N.step)), p = c.getSpacedPoints(n), side = [...off.map(o => -(w + o)), 0, ...off.map(o => w + o).reverse()], k = side.length, b0 = pos.length / 3;
    p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; for (const o of side) put(q.x - ((b.z - a.z) / l) * o, q.z + ((b.x - a.x) / l) * o); if (i) for (let j = 1; j < k; j++) { const s = b0 + i * k + j; idx.push(s, s - 1, s - k, s - k, s - 1, s - k - 1); } });
  }
  const m = N.step > 1 ? 11 : 16;
  for (const q of board.nodes) if (q.key) { // round pads where roads meet or end
    const [x, z] = world(q.x, q.y), w = q.loc ? 1.95 : HALF[q.nb[0].road], b0 = pos.length / 3, rings = [w - 0.95, ...off.slice().reverse().map(o => w + o)]; put(x, z);
    rings.forEach((R, i) => { for (let j = 0; j < m; j++) { const a = (j / m) * TAU; put(x + Math.cos(a) * R, z + Math.sin(a) * R); const s = b0 + 1 + i * m + j, t = b0 + 1 + i * m + ((j + 1) % m); if (!i) idx.push(b0, t, s); else idx.push(s - m, t, s, s - m, t - m, t); } });
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

/* ---------- the spaces ---------- */
const TYPES = ['blue', 'red', 'event', 'bad', 'loc', 'rich'];
// Six medallions drawn as shapes with real height, so the light catches every raised edge. Gives color, bumps and shine side by side.
function* medals(S) {
  const W = S * 6, col = new Uint8Array(W * S * 4), orm = new Uint8Array(W * S * 4), nor = new Uint8Array(W * S * 4), H = new Float32Array(W * S), aa = 2.4 / S, rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  let c0, c1, c2, h, ro, me;
  const over = (d, c, up, bevel, rough, metal, ao = 0.3) => { // lay a raised (or sunk) shape on top
    if (d > 0.12) return; if (d > 0 && up > 0) { const k = 1 - ao * Math.exp(-d * 26); c0 *= k; c1 *= k; c2 *= k; }
    const m = clamp(0.5 - d / aa); if (!m) return; c0 = mix(c0, c[0], m); c1 = mix(c1, c[1], m); c2 = mix(c2, c[2], m); ro = mix(ro, rough, m); me = mix(me, metal, m); if (d < 0) h += up * ease(clamp(-d / bevel)) ** 0.8;
  };
  const limb = (x, y, ax, ay, bx, by, r, r2 = r) => { const px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay, t = clamp((px * dx + py * dy) / (dx * dx + dy * dy || 1)); return Math.hypot(px - dx * t, py - dy * t) - mix(r, r2, t); };
  const egg = (x, y, cx, cy, rx, ry, a) => { const s = Math.sin(a), c = Math.cos(a), u = ((x - cx) * c + (y - cy) * s) / rx, v = ((y - cy) * c - (x - cx) * s) / ry; return (Math.hypot(u, v) - 1) * Math.min(rx, ry); };
  const poly = (x, y, p) => { let d = 9, s = 1; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[i], [bx, by] = p[j]; d = Math.min(d, limb(x, y, ax, ay, bx, by, 0)); if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) s = -s; } return d * s; };
  const C = Object.fromEntries(Object.entries({ cream: '#fff4dc', gold: '#ffc52e', goldL: '#ffe07a', goldD: '#d98e12', blue: '#2473ff', blueD: '#1245c4', red: '#f5354a', redD: '#a30f2b', wood: '#a35f2c', green: '#27bd5b', greenD: '#0f8a40', leaf: '#8ff08a', bad: '#5a2f96', badD: '#331863', cloud: '#d9d2f2', cloudD: '#a99cd6', white: '#ffffff' }).map(([k, v]) => [k, rgb(v)]));
  const BODY = [[C.blue, C.blueD], [C.red, C.redD], [C.green, C.greenD], [C.bad, C.badD], [C.goldD, C.goldD], [C.blue, C.blueD]], bolt = [[0.1, 0.04], [-0.17, -0.3], [-0.01, -0.3], [-0.12, -0.62], [0.24, -0.2], [0.06, -0.2], [0.2, 0.04]];
  for (let k = 0; k < 6; k++, yield) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { // pauses after each medal
    const x = ((i + 0.5) / S - 0.5) * 2 / 0.97, y = -((j + 0.5) / S - 0.5) * 2 / 0.97, r = Math.hypot(x, y), a = Math.atan2(y, x), q = j * W + k * S + i, [b1, b2] = BODY[k], rimR = k === 4 ? 0.87 : 0.8;
    [c0, c1, c2] = C[k === 4 ? 'gold' : 'cream']; h = 0; ro = 0.34; me = k === 4 ? 0.15 : 0; { const g = 1 - 0.42 * Math.exp(-Math.abs(r - rimR) * 38); c0 *= g; c1 *= g; c2 *= g; }
    if (r < rimR + aa) { const g = soft(0.15, rimR, r) * 0.9, m = clamp(0.5 - (r - rimR) / aa); c0 = mix(c0, mix(b1[0], b2[0], g), m); c1 = mix(c1, mix(b1[1], b2[1], g), m); c2 = mix(c2, mix(b1[2], b2[2], g), m); ro = mix(ro, k === 4 ? 0.6 : 0.16, m); me = mix(me, 0, m); if (r < rimR) h = -0.01; }
    if (k !== 4) over(Math.abs(r - 0.715) - 0.012, k === 3 ? C.cloudD : C.cream, 0.012, 0.012, 0.3, 0, 0.1);
    if (k === 0) { // gold coin with an ear of wheat
      over(r - 0.6, C.gold, 0.05, 0.05, 0.3, 0.12); if (r < 0.51) { h -= 0.022 * (1 - soft(0.47, 0.51, r)); const g = 1 - 0.14 * soft(0.38, 0.51, r); c0 *= g; c1 *= g; c2 *= g; }
      const X = Math.abs(x), g = Math.min(egg(X, y, 0, 0.29, 0.062, 0.115, 0), ...[0.17, 0.03, -0.11].map(v => egg(X, y, 0.115, v, 0.06, 0.115, -0.52)), egg(X, y, 0.13, -0.27, 0.035, 0.11, -0.8)); over(limb(x, y, 0, -0.38, 0, 0.2, 0.022), C.goldD, 0.02, 0.02, 0.35, 0.1); over(g, C.goldL, 0.05, 0.055, 0.28, 0.1, 0.6);
    } else if (k === 1) { // goathead sticker with a bold minus
      const w = Math.abs((((a / TAU) * 10 + 10.5) % 1) - 0.5) * TAU / 10, ex = 0.68, vx = 0.4 * Math.cos(Math.PI / 10), vy = 0.4 * Math.sin(Math.PI / 10), l = Math.hypot(ex - vx, vy); over(((r * Math.cos(w) - ex) * vy + r * Math.sin(w) * (ex - vx)) / l, C.redD, 0.04, 0.14, 0.75, 0, 0.4); over(limb(x, y, -0.26, 0, 0.26, 0, 0.12), C.white, 0.06, 0.06, 0.22, 0, 0.5);
    } else if (k === 2) { // four-leaf clover under a bold exclamation
      const X = Math.abs(x), Y = Math.abs(y); over(Math.min(Math.hypot(X - 0.33, Y - 0.17) - 0.185, Math.hypot(X - 0.17, Y - 0.33) - 0.185, Math.max(X, Y) - 0.22), C.leaf, 0.05, 0.12, 0.3, 0, 0.35); over(Math.min(limb(x, y, 0, 0.36, 0, -0.06, 0.125, 0.072), Math.hypot(x, y + 0.31) - 0.1), C.white, 0.07, 0.06, 0.22, 0, 0.6);
    } else if (k === 3) { // storm cloud and lightning
      over(poly(x, y, bolt), C.gold, 0.05, 0.05, 0.25, 0.2, 0.4); const e = Math.min(Math.hypot(x + 0.26, y - 0.12) - 0.18, Math.hypot(x - 0.28, y - 0.12) - 0.17, Math.hypot(x + 0.06, y - 0.27) - 0.24, Math.hypot(x - 0.15, y - 0.24) - 0.17, limb(x, y, -0.26, 0.04, 0.28, 0.04, 0.1)); over(e, blend(C.cloudD, C.white, soft(-0.05, 0.4, y)), 0.07, 0.12, 0.4, 0, 0.5);
    } else if (k === 5) { // two coins, one on the other
      for (const [cx, cy] of [[-0.2, 0.17], [0.19, -0.15]]) { const u = x - cx, v = y - cy, d = Math.hypot(u, v), X = Math.abs(u); over(d - 0.44, C.gold, 0.06, 0.05, 0.3, 0.12, 0.6); if (d < 0.36) h -= 0.018 * (1 - soft(0.32, 0.36, d)); over(limb(u, v, 0, -0.27, 0, 0.14, 0.02), C.goldD, 0.02, 0.02, 0.35, 0.1); over(Math.min(egg(X, v, 0, 0.21, 0.05, 0.085, 0), ...[0.12, 0.01, -0.1].map(q => egg(X, v, 0.085, q, 0.045, 0.085, -0.52))), C.goldL, 0.045, 0.045, 0.28, 0.1, 0.6); }
    } else { // wagon wheel with a cream middle
      const m = clamp(0.5 - (r - 0.87) / aa), g0 = blend(C.gold, rgb('#eda41f'), m); const gr = 1 - 0.4 * Math.exp(-Math.abs(r - 0.87) * 45); [c0, c1, c2] = g0.map(v => v * gr); ro = 0.34; me = 0.12;
      over(r - 0.735, rgb('#ffe9bf'), -0.04, 0.05, 0.5, 0); if (r < 0.735) { const g = 1 - 0.34 * Math.exp(-(0.735 - r) * 24); c0 *= g; c1 *= g; c2 *= g; }
      const w = (((a / TAU) * 10 + 10.25) % 1) - 0.5; if (r > 0.3 && r < 0.745) over(Math.abs(Math.sin(w * TAU / 10)) * r - mix(0.066, 0.05, soft(0.4, 0.75, r)), C.wood, 0.05, 0.055, 0.5, 0, 0.3);
      if (r < 0.5) h = 0; over(r - 0.5, C.gold, 0.06, 0.05, 0.3, 0.12, 0.35); over(r - 0.43, C.cream, -0.03, 0.04, 0.45, 0); if (r < 0.43) { const g = 1 - 0.18 * Math.exp(-(0.43 - r) * 22); c0 *= g; c1 *= g; c2 *= g; }
    }
    const lit = 1 + 0.13 * clamp(y * 0.7 - x * 0.5, -1, 1); H[q] = h; col.set([Math.min(255, c0 * lit), Math.min(255, c1 * lit), Math.min(255, c2 * lit), 255], q * 4); orm.set([255, ro * 255, me * 255, 255], q * 4);
  }
  for (let j = 0; j < S; j++) for (let i = 0; i < W; i++) { const q = j * W + i, k = S * 0.4, u = (H[q - (i ? 1 : 0)] - H[q + (i < W - 1 ? 1 : 0)]) * k, v = (H[q - (j ? W : 0)] - H[q + (j < S - 1 ? W : 0)]) * k, l = 127.5 / Math.sqrt(u * u + v * v + 1); nor.set([u * l + 127.5, v * l + 127.5, l + 127.5, 255], q * 4); }
  const make = (d, srgb) => { const t = new T.DataTexture(d, W, S); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: make(col, true), normalMap: make(nor), roughnessMap: make(orm) };
}
const instances = (geo, m, list, { cast = false, get = true, color = false } = {}) => { // list of {x, y, z, ry, s, sy, c}
  const o = new T.InstancedMesh(geo, m, list.length), d = new T.Object3D(), c = new T.Color(); d.rotation.order = 'YXZ';
  list.forEach((p, i) => { const s = p.s ?? 1; d.position.set(p.x, p.y ?? height(p.x, p.z), p.z); d.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); d.scale.set(s, p.sy ?? s, s); d.updateMatrix(); o.setMatrixAt(i, d.matrix); if (color) o.setColorAt(i, c.set(p.c || '#ffffff')); });
  o.castShadow = cast; o.receiveShadow = get; return o;
};
function* spaces(board, N, uni) {
  const pts = [[0.93, -0.03], [0.96, 0.11], [0.96, 0.125], [0.935, 0.2], [0.87, 0.24], [0.79, 0.225], [0.745, 0.205], [0, 0.24]].filter((_, i) => N.seg > 12 || (i !== 2 && i !== 6)), g = spin(pts, N.seg), p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const [r, y] = pts[i % pts.length], a = Math.atan2(p.getZ(i), p.getX(i)), q = y < 0.115 ? 0.79 : r / 0.96; uv.set([(0.5 + Math.cos(a) * q * 0.485) / 6, 0.5 + Math.sin(a) * q * 0.485], i * 2); }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('cell', new T.InstancedBufferAttribute(new Float32Array(board.nodes.map(n => TYPES.indexOf(n.type) / 6)), 1));
  const m = skin({ ...(yield* medals(N.icon)), metalness: 1, roughness: 1 }, { uni, rim: 0.25, head: 'uniform vec4 uP[4]; varying float vHit;\n#ifdef USE_INSTANCING\nattribute float cell;\n#endif\n',
    vert: 'vHit = 0.0; for (int i = 0; i < 4; i++) if (distance(spot, uP[i].xy) < 0.2) { transformed.y -= uP[i].z; vHit += uP[i].w; }',
    glow: 'outgoingLight += vHit * (diffuseColor.rgb * 1.1 + vec3(0.5, 0.4, 0.12));' });
  const old = m.onBeforeCompile; m.metalnessMap = m.roughnessMap; m.onBeforeCompile = s => { old(s); s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.x += cell; vNormalMapUv.x += cell; vRoughnessMapUv.x += cell; vMetalnessMapUv.x += cell;'); };
  return instances(g, m, board.nodes.map(n => { const [x, z] = world(n.x, n.y), big = n.type === 'loc'; return { x, z, y: height(x, z) + ROADTOP, s: big ? 1.354 : 0.99, sy: big ? 1.05 : 1 }; }));
}

/* ---------- leaves and plants ---------- */
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
// Collects painted triangles for one plant. uv carries how much a point sways and whether it takes the color of its copy.
function soup() {
  const P = [], N = [], C = [], U = [], I = [], cols = new Map(), rgb = c => (typeof c === 'string' ? cols.get(c) || cols.set(c, lin(c)).get(c) : c);
  const o = {
    v(p, n, c, sway = 0, tint = 0) { P.push(...p); N.push(...n); C.push(...rgb(c)); U.push(sway, tint); return P.length / 3 - 1; },
    f(...i) { I.push(...i); },
    // One curved leaf: starts at p, turned by yaw, rising by pitch, bending over its length. Edges are lit as if it were cupped. tip = how blunt the end is.
    leaf(p, yaw, pitch, len, wid, bend, c0, c1, { n = 3, base = 0.3, tip = 0, up = 0.55, sway = 0.12, tint = 0 } = {}) {
      const side = [Math.cos(yaw), 0, -Math.sin(yaw)], A = rgb(c0), B = rgb(c1); let q = [...p], last = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = pitch - bend * t, d = [Math.sin(yaw) * Math.cos(a), Math.sin(a), Math.cos(yaw) * Math.cos(a)], nn = unit(cross(d, side)), w = Math.sin(Math.PI * mix(base, 1 - tip, Math.pow(t, 0.9))) * wid * 0.5, c = blend(A, B, t), s = sway * t * t, e = k => o.v(add3(q, side, w * k), unit(add3(add3(nn, side, k * 0.7), [0, 1, 0], up * 2)), c, s, tint);
        const now = w > 0.004 ? [e(-1), e(1)] : [e(0)]; if (last) now[1] ? o.f(last[0], last[1], now[1], last[0], now[1], now[0]) : o.f(last[0], last[1], now[0]);
        last = now; q = add3(q, d, len / n);
      }
    },
    // A plump leaf lying on a round crown: tip runs along `d`, face looks along `n`.
    shingle(p, d, n, len, wid, c0, c1, sway) {
      const s = cross(d, n), at = (l, w, u) => add3(add3(add3(p, d, len * l), s, wid * w), n, len * u), a = o.v(at(0, 0, 0), n, c0, sway), t = o.v(at(1, 0, -0.06), n, c1, sway), c = blend(rgb(c0), rgb(c1), 0.55), k = [[0.3, -0.5], [0.3, 0.5], [0.72, -0.36], [0.72, 0.36]].map(([l, w]) => o.v(at(l, w, 0.06), unit(add3(n, s, w * 0.7)), c, sway));
      o.f(a, k[1], k[0], k[0], k[1], k[3], k[0], k[3], k[2], k[2], k[3], t);
    },
    ring(p, r, h, seg, c0, c1, lean = [0, 0], r2 = r) { // plain stalk or round thing from p up to p + h
      const b = P.length / 3; for (let j = 0; j < 2; j++) for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, R = j ? r2 : r; o.v([p[0] + Math.cos(a) * R + lean[0] * j, p[1] + h * j, p[2] + Math.sin(a) * R + lean[1] * j], [Math.cos(a), 0.15, Math.sin(a)], j ? c1 : c0, j * 0.08 * h); }
      for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; o.f(b + i, b + seg + i, b + k, b + k, b + seg + i, b + seg + k); }
    },
    add(g, paintOn) { // a ready shape; paintOn(point, normal) gives the color, else its own vertex colors are used
      const { position: p, normal: n, color: c } = g.attributes, b = P.length / 3, xyz = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)];
      for (let i = 0; i < p.count; i++) o.v(xyz(p, i), xyz(n, i), paintOn ? paintOn(xyz(p, i), xyz(n, i)) : xyz(c, i));
      for (let i = 0, k = g.index ? g.index.count : p.count; i < k; i++) I.push(b + (g.index ? g.index.getX(i) : i)); return o;
    },
    geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; },
  };
  return o;
}
// A crown is a pile of round clumps dressed in overlapping leaves, dark underneath and sunny on top. Returns the solid part (casts the shadow) and the leaves.
function crown(clumps, [dark, mid, light], leaf, count, seed, wood, apples = 0) {
  const r = rng(seed), [D, M, L] = [dark, mid, light].map(lin), y0 = Math.min(...clumps.map(c => c[1] - c[3])), y1 = Math.max(...clumps.map(c => c[1] + c[3])), cen = [0, 1, 2].map(i => clumps.reduce((s, c) => s + c[i], 0) / clumps.length), area = clumps.reduce((s, c) => s + c[3] * c[3], 0), body = soup(), coat = soup();
  const tone = (p, ny, j) => { const t = clamp(0.36 + 0.42 * ny + 0.45 * ((p[1] - y0) / (y1 - y0) - 0.45) + j); return t < 0.5 ? blend(D, M, t * 2) : blend(M, L, t * 2 - 1); };
  if (wood) body.add(wood);
  for (const [x, y, z, R] of clumps) { const g = new T.SphereGeometry(R * 0.9, R > leaf * 1.7 ? 8 : 6, R > leaf * 1.7 ? 6 : 4).translate(x, y, z); body.add(g, (p, n) => blend(tone(p, n[1], -0.1), D, 0.62)); }
  for (const c of clumps) {
    const [x, y, z, R] = c, n = Math.round((count * R * R) / area), turn = r() * 9;
    for (let i = 0; i < n; i++) {
      const u = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - u * u), a = i * 2.39996 + turn, d = unit([Math.cos(a) * q + (r() - 0.5) * 0.25, u + (r() - 0.5) * 0.2, Math.sin(a) * q + (r() - 0.5) * 0.25]), p = add3([x, y, z], d, R * 0.92);
      if (clumps.some(o => o !== c && Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) < o[3] * 0.84)) continue;
      const tw = (r() - 0.5) * 1.1, e = [d[0] - Math.sin(a) * tw, d[1] * 0.2 - 0.8, d[2] + Math.cos(a) * tw], along = unit(add3(add3(e, d, -(e[0] * d[0] + e[1] * d[1] + e[2] * d[2])), d, 0.4)); // leaves hang down and out, like shingles
      const j = (r() - 0.5) * 0.26, l = leaf * (0.8 + r() * 0.45); coat.shingle(add3(p, along, -l * 0.4), along, unit(add3(d, unit(add3(p, cen, -1)), 0.6)), l, l * 0.8, tone(p, d[1], j - 0.2), tone(p, d[1], j + 0.12), 0.05);
    }
  }
  for (let i = 0; i < apples; i++) { const [x, y, z, R] = clumps[i % clumps.length], a = i * 2.4 + 0.5, h = -0.25 + r() * 0.5, q = Math.sqrt(1 - h * h) * R * 1.06; coat.add(new T.SphereGeometry(0.13, 7, 5).translate(x + Math.cos(a) * q, y + h * R, z + Math.sin(a) * q), (p, n) => (n[1] > 0.4 ? '#ff6a4a' : '#e02f26')); }
  return [body.geo(), coat.geo()];
}
const LEAFY = [['#1f6b2c', '#4aa63a', '#a4dc55'], ['#2a7a2e', '#62b53c', '#c2e765'], ['#17603a', '#38964a', '#8fd062'], ['#3a7d24', '#7fbf3a', '#dcee72']];
const trunk = (h, r, lean, seed, cell) => { // roots, a bowed trunk and boughs that reach into the crown
  const q = rng(seed), t = [lean, h, 0], p = [{ a: [0, -0.3, 0], b: [lean * 0.35, h * 0.5, 0], r: r * 1.15, r2: r * 0.8, c: '#7a4a2a' }, { a: [lean * 0.35, h * 0.5, 0], b: t, r: r * 0.8, r2: r * 0.62, c: '#9a6238' }];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + q() * 0.7, l = r * (2 + q() * 0.9); p.push({ a: [0, 0.32, 0], b: [Math.cos(a) * l, -0.1, Math.sin(a) * l], r: r * 0.55, r2: r * 0.2, c: '#6b4024' }); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + q() * 0.8 + 0.4; p.push({ a: [lean * 0.7, h * 0.72, 0], b: [lean + Math.cos(a) * h * 0.42, h * 1.22, Math.sin(a) * h * 0.42], r: r * 0.5, r2: r * 0.26, c: '#8a5630' }); }
  return sculpt(p, { cell, blend: r * 0.7 });
};
// Four trees, about 4 to 6 tall. s in the lists below makes them bigger or smaller.
const TREES = [
  { h: 1.9, r: 0.3, lean: 0.1, leaf: 0.62, n: 430, c: 0, clumps: [[0, 3.5, 0, 1.5], [1.35, 3.0, 0.25, 1.05], [-1.35, 3.05, 0.1, 1.1], [0.3, 2.85, 1.2, 1.02], [-0.4, 2.95, -1.2, 1.05], [0.65, 4.4, 0.2, 0.98], [-0.65, 4.3, -0.15, 1.0]] },
  { h: 2.1, r: 0.26, lean: -0.12, leaf: 0.6, n: 400, c: 1, clumps: [[-0.1, 3.5, 0, 1.4], [0.85, 3.0, 0.45, 1.0], [-0.95, 3.05, -0.2, 1.02], [0.1, 4.7, 0, 1.15], [0.55, 5.3, 0.1, 0.72], [-0.15, 3.0, 0.95, 0.95], [-0.6, 4.4, 0.4, 0.8]] },
  { h: 1.25, r: 0.2, lean: 0.06, leaf: 0.5, n: 300, c: 2, clumps: [[0, 2.35, 0, 1.12], [0.75, 2.05, 0.2, 0.78], [-0.72, 2.05, 0.25, 0.8], [0.05, 2.0, -0.7, 0.8], [0.1, 3.05, 0, 0.78]], apples: 11 },
  { h: 2.0, r: 0.27, lean: 0.35, leaf: 0.62, n: 400, c: 3, clumps: [[0.4, 3.35, 0, 1.3], [1.7, 3.25, 0.1, 0.95], [-1.1, 3.0, 0.3, 1.05], [0.5, 4.2, -0.2, 1.05], [0.3, 2.85, 1.05, 0.95], [-0.5, 3.85, 0.2, 0.9], [0.6, 2.95, -1.1, 0.95]] },
];
function tuft(seed, blades, n) { const o = soup(), r = rng(seed); for (let i = 0; i < blades; i++) { const a = (i / blades) * TAU + r(), k = r(); o.leaf([Math.sin(a) * 0.1, -0.04, Math.cos(a) * 0.1], a + (r() - 0.5), 1.4 - k * 0.6, 0.2 + r() * 0.24, 0.075, 0.8, '#5a9a36', k < 0.4 ? '#a9d655' : '#86c247', { n, base: 0.4, up: 1.4, sway: 0.08 }); } return o.geo(); }
const CROPS = { // k is the share of detail
  cabbage(k) { const o = soup(), n = k > 0.8 ? 8 : 5; o.add(new T.SphereGeometry(0.2, k > 0.8 ? 8 : 6, k > 0.8 ? 5 : 4).scale(1, 0.92, 1).translate(0, 0.2, 0), p => blend(lin('#4f9a4c'), lin('#d3f29a'), clamp((p[1] - 0.12) / 0.24))); for (let i = 0; i < n; i++) o.leaf([Math.sin(i * 2.4) * 0.05, 0.03, Math.cos(i * 2.4) * 0.05], i * 2.4, i < 3 ? 1.3 : 0.75, i < 3 ? 0.36 : 0.46, i < 3 ? 0.4 : 0.5, i < 3 ? 1.1 : 0.7, i < 3 ? '#4d9a50' : '#a9dc86', i < 3 ? '#b2e288' : '#3c9458', { n: k > 0.8 ? 3 : 2, base: 0.22, tip: 0.2, up: 0.2, sway: 0.03 }); return o.geo(); },
  corn(k) { const o = soup(), n = k > 0.8 ? 7 : 4; o.ring([0, -0.02, 0], 0.035, 0.42, 4, '#4f9a35', '#9ad653', [0, 0], 0.02); for (let i = 0; i < n; i++) o.leaf([0, 0.04 + i * 0.055, 0], i * 2.5, 1.25, 0.6, 0.15, 1.8, '#4c9e36', '#c8ec62', { n: k > 0.8 ? 4 : 2, base: 0.35, sway: 0.09 }); return o.geo(); },
  beans(k) { const o = soup(), r = rng(9), n = k > 0.8 ? 11 : k > 0.4 ? 6 : 5; o.add(new T.SphereGeometry(0.16, k > 0.8 ? 6 : 4, k > 0.8 ? 3 : 2).translate(0, 0.1, 0), () => '#175a2b'); for (let i = 0; i < n; i++) { const a = i * 2.4, e = i / n; o.leaf([Math.sin(a) * 0.05, 0.07 + e * 0.26, Math.cos(a) * 0.05], a, 0.6 + e * 0.75, 0.42 - e * 0.13, 0.33, 0.85, '#23793a', r() < 0.5 ? '#7ccb4a' : '#59b440', { n: k > 0.8 ? 3 : 2, base: 0.25, tip: 0.16, sway: 0.04 }); } return o.geo(); },
};
function flower(kind) {
  const o = soup(), r = rng(kind === 'spike' ? 6 : 4), up = [0, 1, 0];
  for (let i = 0; i < 5; i++) o.leaf([0, 0, 0], i * 1.3, 0.9, 0.26, 0.07, 0.8, '#4a9430', '#86c84a', { n: 1, up: 1.4 });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25 + r(), d = 0.1 + r() * 0.2, h = 0.26 + r() * 0.2, x = Math.sin(a) * d, z = Math.cos(a) * d, top = [x * 1.25, h, z * 1.25]; o.ring([x * 0.6, 0, z * 0.6], 0.012, h, 3, '#4a9430', '#6fb63e', [x * 0.65, z * 0.65]);
    if (kind === 'spike') for (let k = 0; k < 4; k++) { const b = o.v(add3(top, up, 0.13 - k * 0.06), up, k ? '#ffffff' : '#f4f0ff', 0.03, 1), R = 0.05 + k * 0.016; const q = [0, 1, 2, 3, 4].map(m => o.v([top[0] + Math.sin(m * 1.256 + k) * R, top[1] + 0.07 - k * 0.06, top[2] + Math.cos(m * 1.256 + k) * R], unit([Math.sin(m * 1.256 + k), 0.7, Math.cos(m * 1.256 + k)]), '#d8d4ea', 0.03, 1)); q.forEach((v, m) => o.f(b, v, q[(m + 1) % 5])); }
    else { const n = 6, c = o.v(top, up, '#f2ead8', 0.03, 1), R = 0.14 + r() * 0.04, tip = (m, w, h2) => [top[0] + Math.sin(m) * w, top[1] + h2 + Math.cos(m) * -0.02, top[2] + Math.cos(m) * w]; for (let m = 0; m < n; m++) { const q = (m / n) * TAU, u = [o.v(tip(q - 0.42, R * 0.72, 0.02), up, '#ffffff', 0.03, 1), o.v(tip(q - 0.2, R, 0.03), up, '#ffffff', 0.03, 1), o.v(tip(q + 0.2, R, 0.03), up, '#ffffff', 0.03, 1), o.v(tip(q + 0.42, R * 0.72, 0.02), up, '#ffffff', 0.03, 1)]; o.f(c, u[0], u[1], c, u[1], u[2], c, u[2], u[3]); }
      const e = o.v(add3(top, up, 0.05), up, '#ffe05a', 0.03), q = [0, 1, 2, 3, 4].map(m => o.v([top[0] + Math.sin(m * 1.256) * 0.055, top[1] + 0.026, top[2] + Math.cos(m * 1.256) * 0.055], up, '#f0a818', 0.03)); q.forEach((v, m) => o.f(e, v, q[(m + 1) % 5])); }
  }
  return o.geo();
}
function sunflower() { // looks up toward the camera side
  const o = soup(), c = [0.04, 1.3, 0.12], f = unit([0, 0.45, 1]), s = [1, 0, 0], u = cross(f, s), P = (a, R, h) => add3(add3(add3(c, s, Math.cos(a) * R * 1.55), u, Math.sin(a) * R * 1.55), f, h);
  o.ring([0, -0.05, 0], 0.04, 1.35, 5, '#3f8a2f', '#6fb63e', [0.04, 0.05], 0.028); for (let i = 0; i < 5; i++) o.leaf([0, 0.28 + i * 0.17, 0], i * 2.3 + 0.6, 0.75, 0.4, 0.27, 1.1, '#3a8a30', '#86cc4a', { n: 2, sway: 0.06 });
  for (let l = 0; l < 2; l++) for (let i = 0; i < 11; i++) { const a = ((i + l * 0.5) / 11) * TAU, w = 0.17, R = 0.38 - l * 0.05, h = l * 0.03, q = [P(a - w, 0.14, h), P(a - w * 0.62, 0.27, h + 0.03), P(a, R, h - 0.02), P(a + w * 0.62, 0.27, h + 0.03), P(a + w, 0.14, h)].map((p, k) => o.v(p, unit(add3(f, [0, 1, 0], 0.4)), k === 2 ? '#ffd93a' : k === 0 || k === 4 ? '#f09a12' : '#ffc21f', 0.08)); o.f(q[0], q[4], q[1], q[1], q[4], q[3], q[1], q[3], q[2]); }
  const m = o.v(P(0, 0, 0.11), f, '#8a5426', 0.08), rim = Array.from({ length: 12 }, (_, i) => o.v(P((i / 12) * TAU, 0.17, 0.045), unit(add3(f, add3(P((i / 12) * TAU, 1, 0), c, -1), 0.8)), '#4a2a14', 0.08)); rim.forEach((v, i) => o.f(m, v, rim[(i + 1) % 12])); return o.geo();
}
function cattail() { const o = soup(), r = rng(5); for (let i = 0; i < 9; i++) { const a = i * 2.4; o.leaf([Math.sin(a) * 0.16, -0.2, Math.cos(a) * 0.16], a, 1.4 - r() * 0.25, 1.05 + r() * 0.5, 0.1, 0.5, '#3f8f3a', '#a5d65a', { n: 2, base: 0.45, sway: 0.1 }); } for (const [x, z, h] of [[0.05, 0.1, 1.25], [-0.17, -0.05, 1.05], [0.2, -0.12, 0.95]]) { o.ring([x, -0.2, z], 0.018, h, 4, '#5a9a3a', '#7ab34a', [0, 0]); o.ring([x, h - 0.32, z], 0.055, 0.3, 7, '#6b3f20', '#8f5a30', [0, 0]); const c = o.v([x, h + 0.02, z], [0, 1, 0], '#9a6236', 0.08); const b = [0, 1, 2, 3, 4, 5, 6].map(k => o.v([x + Math.cos((k / 7) * TAU) * 0.055, h - 0.02, z + Math.sin((k / 7) * TAU) * 0.055], [0, 1, 0], '#8f5a30', 0.08)); b.forEach((v, k) => o.f(c, b[(k + 1) % 7], v)); } return o.geo(); }

/* ---------- fences, pond, bales, far things ---------- */
// Rods between two points with a round or flat section; uv follows the wood grain.
function rod(o, a, b, rx, ry, seg, color, r) {
  const d = unit(add3(b, a, -1)), s = unit(cross(Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], d)), u = cross(d, s), len = Math.hypot(...add3(b, a, -1)), u0 = 0.06 + ((r() * 5) | 0) * 0.4, v0 = r() * 2, k = [];
  for (let j = 0; j < 2; j++) for (let i = 0; i <= seg; i++) { const t = (i / seg) * TAU, c = Math.cos(t), e = Math.sin(t), n = unit(add3(s.map(v => v * c * ry), u, e * rx)); k.push(o.v(add3(add3(j ? b : a, s, c * rx), u, e * ry), n, color, u0 + (i / seg) * 0.28, v0 + j * len)); }
  for (let i = 0; i < seg; i++) o.f(k[i], k[i + 1], k[i + seg + 1], k[i + 1], k[i + seg + 2], k[i + seg + 1]);
}
function fence(M, poly, inset, busy) { // posts just inside an outline, leaving gaps at roads, gates and buildings
  const P = [], edge = p => { let d = 9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], dx = poly[i][0] - ax, dz = poly[i][1] - az, t = clamp(((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1)); d = Math.min(d, Math.hypot(p[0] - ax - dx * t, p[1] - az - dz * t)); } return d; };
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l, s = inside([ax + (bx - ax) / 2 + nx * 0.05, az + (bz - az) / 2 + nz * 0.05], poly) ? 1 : -1; for (let t = 0; t < l; t += 0.15) { const p = [ax + ((bx - ax) * t) / l + nx * inset * s, az + ((bz - az) * t) / l + nz * inset * s]; P.push(inside(p, poly) && edge(p) > inset - 0.04 && M.gap(...p) > 0.6 && !busy(...p) ? p : null); } }
  const start = Math.max(0, P.findIndex((p, i) => p && !P[(i + P.length - 1) % P.length])), runs = []; let run = null;
  for (let k = 0; k <= P.length; k++) { const p = P[(start + k) % P.length]; if (!p) continue; const last = run && run[run.length - 1]; if (!run || Math.hypot(p[0] - run.end[0], p[1] - run.end[1]) > 1.6) { run = [p]; runs.push(run); } else if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 1.95) run.push(p); run.end = p; }
  return runs.filter(q => q.length > 1);
}
function fences(runs, pipe, low) {
  const o = soup(), r = rng(pipe ? 12 : 13), top = pipe ? 1.12 : 1.05;
  for (const run of runs) run.forEach((p, i) => {
    const y = height(...p), tilt = pipe ? 0 : 0.05, c = pipe ? '#e9edf0' : ['#b98455', '#a87446', '#c4925f'][(r() * 3) | 0], w = pipe ? 0.065 : 0.115, h = top + 0.1 + (pipe ? 0 : r() * 0.08), t = [p[0] + (r() - 0.5) * tilt, y + h, p[1] + (r() - 0.5) * tilt];
    rod(o, [p[0], y - 0.4, p[1]], t, w, w, low ? 5 : 8, c, r); { const m = o.v(add3(t, [0, w * 0.7, 0]), [0, 1, 0], pipe ? '#ffffff' : '#dcb07c', 0.2, 0.3), e = Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU; return o.v([t[0] + Math.cos(a) * w, t[1], t[2] + Math.sin(a) * w], unit([Math.cos(a), 0.8, Math.sin(a)]), c, 0.2, 0.3); }); e.forEach((v, k) => o.f(m, e[(k + 1) % 8], v)); }
    if (!i) return; const q = run[i - 1], y0 = height(...q);
    for (const [k, f] of (pipe ? [1.04, 0.7, 0.36] : [0.95, 0.62, 0.3]).entries()) { const j = () => (pipe ? 0 : (r() - 0.5) * 0.07), n = 0.04; rod(o, [mix(q[0], p[0], -n), y0 + f + j(), mix(q[1], p[1], -n)], [mix(p[0], q[0], -n), y + f + j(), mix(p[1], q[1], -n)], pipe ? 0.05 : 0.05, pipe ? 0.05 : 0.085, low ? 4 : 6, pipe ? '#dfe5ea' : ['#cf9a66', '#bd8752', '#c6905a'][(r() * 3 + k) % 3 | 0], r); }
  });
  return o.geo();
}
const POND = { x: 10.6, z: 31.5, r: a => 4.9 + 0.75 * Math.sin(a * 2 + 0.6) + 0.4 * Math.sin(a * 3 + 2) + 0.2 * Math.sin(a * 5) };
function pond(uni, low) {
  const n = low ? 32 : 64, o = soup(), w = soup(), r = rng(77); let top = -9; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; top = Math.max(top, height(POND.x + Math.cos(a) * 5, POND.z + Math.sin(a) * 4.4)); } top += 0.02;
  const at2 = (a, k, add = 0) => { const R = POND.r(a) * k + add; return [POND.x + Math.cos(a) * R * 1.12, POND.z + Math.sin(a) * R * 0.86]; }, SH = [[-0.55, -0.2, '#4c7a5a'], [-0.12, 0.015, '#7d5c34'], [0.1, 0.12, '#a87c48'], [0.42, 0.13, '#c0925a'], [0.95, -0.1, '#b98a52']], rows = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; rows.push(SH.map(([d, h, c], k) => { const p = at2(a, 1, d), g = height(...p); return o.v([p[0], k > 3 ? g + h : k > 2 ? mix(top, g, 0.4) + h : top + h, p[1]], unit([Math.cos(a) * [-0.7, -0.8, -0.2, 0.3, 0.4][k], 1, Math.sin(a) * [-0.7, -0.8, -0.2, 0.3, 0.4][k]]), c); })); }
  rows.forEach((q, i) => { const p = rows[(i + 1) % n]; for (let k = 1; k < SH.length; k++) o.f(q[k - 1], p[k - 1], p[k], q[k - 1], p[k], q[k]); });
  const c = w.v([POND.x, top, POND.z], [0, 1, 0], '#1c7d9c'); let last = null; for (const [k, col] of [[0.55, '#2791ab'], [0.85, '#45b3b8'], [1, '#93d6c0']]) { const now = Array.from({ length: n }, (_, i) => { const p = at2((i / n) * TAU, k, k === 1 ? 0.02 : 0); return w.v([p[0], top, p[1]], [0, 1, 0], col); }); now.forEach((v, i) => { const j = (i + 1) % n; if (last) w.f(last[i], last[j], now[j], last[i], now[j], v); else w.f(c, now[j], v); }); last = now; }
  for (const [a, k, s] of [[0.5, 0.62, 0.5], [0.95, 0.72, 0.38], [0.72, 0.42, 0.33], [3.5, 0.68, 0.46], [3.9, 0.55, 0.36], [2.2, 0.75, 0.42], [5.3, 0.66, 0.4]]) { // lily pads
    const p = at2(a, k), y = top + 0.03, m = o.v([p[0], y, p[1]], [0, 1, 0], '#a8dc62'), turn = r() * TAU, e = Array.from({ length: 12 }, (_, i) => { const t = turn + (i / 11) * (TAU - 0.55); return o.v([p[0] + Math.cos(t) * s, y + 0.02, p[1] + Math.sin(t) * s], [0, 1, 0], i % 2 ? '#4aa045' : '#5bb24a'); }); for (let i = 1; i < 12; i++) o.f(m, e[i], e[i - 1]);
    if (s > 0.4) for (let l = 0; l < 2; l++) for (let i = 0; i < 7; i++) o.leaf([p[0] + 0.08, y + 0.03, p[1]], (i / 7) * TAU + l * 0.4, 0.45 + l * 0.5, 0.26 - l * 0.05, 0.13, -0.5, '#ffe38a', l ? '#ffd2e6' : '#ff9cc8', { n: 2, sway: 0 });
  }
  const water = new T.Mesh(w.geo(), skin({ vertexColors: true, roughness: 0.07 }, { uni, head: SWAY, rim: 0.5, color: 'vec2 wq = vW.xz; float wl = sin(wq.y * 5.2 + 0.9 * sin(wq.x * 1.6 + uT * 0.7) + uT * 0.5), wm = sin(wq.x * 1.1 + floor((wq.y * 5.2 + uT * 0.5) / 6.283) * 2.4 + uT * 0.25); diffuseColor.rgb += vec3(0.1, 0.13, 0.12) * smoothstep(0.86, 0.98, wl) * smoothstep(0.45, 0.8, wm);', bump: 'vec2 rp = vW.xz; normal = normalize(normal + (viewMatrix * vec4(0.045 * (sin(rp.x * 2.3 + uT * 1.1 + sin(rp.y * 1.7)) + 0.6 * sin(rp.y * 4.1 - uT * 1.6)), 0.0, 0.045 * (cos(rp.y * 2.7 + uT * 0.9 + sin(rp.x * 1.3)) + 0.6 * sin(rp.x * 3.7 + uT * 1.3)), 0.0)).xyz);' }));
  water.receiveShadow = true; return { bank: o.geo(), water };
}
function farFarm() { // barn, grain bins and a house for the hills
  const o = soup(), put = (g, c) => o.add(g, typeof c === 'string' ? () => c : c), box = (w, h, d, x, y, z, c) => put(new T.BoxGeometry(w, h, d).translate(x, y, z), c);
  const barn = new T.ExtrudeGeometry(new T.Shape([[-4, 0], [4, 0], [4, 4.4], [2.8, 6.8], [0, 8.2], [-2.8, 6.8], [-4, 4.4]].map(p => new T.Vector2(...p))), { depth: 10, bevelEnabled: false }).translate(0, 0, -5); put(barn, (p, n) => (Math.abs(n[2]) > 0.5 ? '#c93a2e' : n[1] > 0.3 ? '#dfe3e6' : '#b83228'));
  box(3, 3.4, 0.2, 0, 1.7, 5.05, '#fff4dd'); box(2.6, 3, 0.25, 0, 1.6, 5.1, '#a52c22'); box(1.4, 1.4, 0.25, 0, 5.8, 5.1, '#fff4dd'); for (const s of [-1, 1]) box(0.35, 4.4, 0.3, s * 3.9, 2.2, 5.05, '#fff4dd');
  for (const [x, h] of [[7, 8], [10.6, 6.4]]) { put(new T.CylinderGeometry(1.7, 1.7, h, 14).translate(x, h / 2, -1), '#d5dde3'); put(new T.ConeGeometry(1.9, 1.5, 14).translate(x, h + 0.7, -1), '#aab6bf'); }
  box(6.5, 3, 5, -11, 1.5, 1, '#fff4dd'); put(new T.ExtrudeGeometry(new T.Shape([[-3, 0], [3, 0], [0, 2.4]].map(p => new T.Vector2(...p))), { depth: 7.4, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-14.7, 3, 1), '#8a5a48'); box(1.1, 2, 0.2, -11, 1, 3.55, '#7d4c28'); for (const s of [-1, 1]) box(1, 1, 0.2, -11 + s * 2.1, 1.8, 3.55, '#7fb8d8');
  return o.geo();
}
function clouds(uni) { // soft painted puffs on big cards that ring the sky and drift round very slowly
  const r = rng(17), S = 512, pic = asTexture(sheet(S * 2, S, g => {
    for (let k = 0; k < 4; k++) {
      const X = (k % 2) * S, Y = (k >> 1) * S / 2, puffs = [], humps = [[-0.5 + r() * 0.2, 0.55], [0.05 + r() * 0.15, 1], [0.55, 0.45 + r() * 0.2]];
      for (let i = 0; i < 70; i++) { const u = (r() * 2 - 1) * 0.97, top = Math.max(0.12, ...humps.map(([c, h]) => h * (1 - ((u - c) / 0.52) ** 2))) * (1 - u ** 6), v = r(); puffs.push([X + S / 2 + u * S * 0.4, Y + S * 0.385 - v * top * S * 0.27, S * (0.022 + 0.05 * (1 - v * 0.55) * (0.35 + top)), v * top]); } puffs.sort((a, b) => b[3] - a[3]);
      for (const [x, y, R, v] of puffs) { const q = g.createRadialGradient(x - R * 0.25, y - R * 0.4, 0, x, y, R * 1.15), b = 0.35 + 0.65 * clamp(v * 1.8), c = (l, a) => `rgba(${mix(196, 255, l) | 0},${mix(216, 254, l) | 0},${mix(238, 252, l) | 0},${a})`; q.addColorStop(0, c(Math.min(1, b + 0.45), 0.95)); q.addColorStop(0.5, c(Math.min(1, b + 0.25), 0.7)); q.addColorStop(0.8, c(b, 0.25)); q.addColorStop(1, c(b, 0)); g.fillStyle = q; g.beginPath(); g.arc(x, y, R * 1.15, 0, TAU); g.fill(); }
    }
  })), o = soup();
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + r() * 0.25, y = 50 + (i % 3) * 32 + r() * 14, w = 60 + r() * 50, h = w * 0.5, R = 372, k = i % 4, c = Math.cos(a), s = Math.sin(a), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => o.v([c * R - s * u * w * 0.5, y + v * h * 0.5, s * R + c * u * w * 0.5], [0, 1, 0], '#ffffff', ((k % 2) + 0.5 + u * 0.5) / 2, ((k >> 1) + 0.5 - v * 0.5) / 2)); o.f(q[0], q[1], q[2], q[0], q[2], q[3]); }
  const m = new T.MeshBasicMaterial({ map: pic, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, toneMapped: false }); m.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float dr = uT * 0.0025; transformed.xz = mat2(cos(dr), sin(dr), -sin(dr), cos(dr)) * transformed.xz;'); };
  const c = new T.Mesh(o.geo(), m); c.frustumCulled = false; c.renderOrder = -5; return c;
}
function birds(uni) { // two loose flocks that wheel round over the back hills
  const o = soup(), r = rng(44), C = '#3d4a5c'; for (const [cx, cy, R, n] of [[-20, 40, 46, 6], [55, 52, 60, 5]]) for (let i = 0; i < n; i++) { const a = -i * 0.075 - (i % 2) * 0.05 + cx, q = R + (i % 2 ? i : -i) * 1.3, y = cy + r() * 5, p = [Math.cos(a) * q, y, Math.sin(a) * q], f = [-Math.sin(a), 0, Math.cos(a)], s = [Math.cos(a), 0, Math.sin(a)], N = [cx, 0, -95], v = (l, w, h, flap) => o.v(add3(add3(add3(p, f, l), s, w), [0, 1, 0], h), N, C, flap, i * 1.7), b = [v(0.7, 0, 0, 0), v(-0.1, 0.16, 0.05, 0), v(-0.1, -0.16, 0.05, 0), v(-0.9, 0, 0, 0)]; o.f(b[0], b[1], b[2], b[1], b[3], b[2]); for (const k of [-1, 1]) { const m = v(0.25, k * 0.9, 0.1, 0.45), t = v(-0.35, k * 1.9, 0.1, 1.2), e = v(-0.3, k * 0.8, 0.08, 0.4); o.f(b[0], m, e, b[0], e, b[3], m, t, e); } }
  const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false }); m.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float dr = uT * 0.11; transformed.xz = mat2(cos(dr), sin(dr), -sin(dr), cos(dr)) * transformed.xz + normal.xz; transformed.y += uv.x * sin(uT * 7.0 + uv.y) * 0.75 + sin(uT * 0.5 + uv.y) * 0.8;'); };
  const b = new T.Mesh(o.geo(), m); b.frustumCulled = false; return b;
}

// Where the arches over the gated paths go: between the junction and the first space past it, so posts never stand in another road. Fronts lean toward the camera.
function gates(board) {
  return board.nodes.filter(n => n.gate).map(n => {
    const count = r => n.nb.filter(e => e.road === r).length, own = n.nb.filter(e => count(e.road) === 1), e = own.find(q => q.road === 'field' || q.road === 'truck') || own[0], [x, z] = world(n.x, n.y), P = id => world(board.nodes[id].x, board.nodes[id].y);
    const a = e ? [x, z] : P(n.nb[0].to), b = P((e || n.nb[1]).to), t = e ? 0.52 : 0; let ry = Math.atan2(b[0] - a[0], b[1] - a[1]); if (Math.cos(ry) < -1e-6) ry += Math.PI; return { x: mix(x, b[0], t), z: mix(z, b[1], t), ry: Math.atan2(Math.sin(ry), Math.cos(ry)) };
  });
}

/* ---------- the whole land ---------- */
// Built in pieces: whoever runs the job can let the page draw at every yield.
export function* landJob({ board, q = quality() }) {
  const N = PLENTY[q], low = q === 'low', M = makeMap(board, N.px), Z = Object.fromEntries(Object.entries(zones(board)).map(([k, p]) => [k, p.map(v => world(...v))])), g = new T.Group(), r = rng(2024);
  const uni = { uT: { value: 0 }, uP: { value: [0, 1, 2, 3].map(() => new T.Vector4(999, 999, 0, 0)) } }, spots = board.nodes.map(n => world(n.x, n.y)), arches = gates(board), taken = [];
  const homes = PLACES.map(p => { const [x, z] = world(...p.at); return { x, z, r: p.clear * K, big: p.is === 'prop' && p.clear > 12 }; }), wild = (x, z) => !['field', 'pen', 'rl', 'lot', 'lotT', 'shop'].some(k => inside([x, z], Z[k]));
  const nearHome = (x, z, pad) => homes.some(h => Math.hypot(h.x - x, h.z - z) < h.r + pad) || (Math.abs(x + 21) < 14 && Math.abs(z + 22.1) < 3.2 + pad), inPond = (x, z, pad) => Math.hypot((x - POND.x) / 1.12, (z - POND.z) / 0.86) < 5.9 + pad;
  // room for something this wide; tall things also stay out from in front of every space and building
  const clear = (x, z, R, road, tall) => M.gap(x, z) > road && !nearHome(x, z, R) && !inPond(x, z, R) && !taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + R) && !arches.some(a => Math.hypot(a.x - x, a.z - z) < 2.4 + R)
    && !(tall && (spots.some(s => z > s[1] - 1 && z < s[1] + 13 + R && Math.abs(x - s[0]) < R + (z < s[1] + 7 + R ? 1.4 : 0.6)) || homes.some(h => h.big && z > h.z && z < h.z + h.r + 5 + R && Math.abs(x - h.x) < h.r + R * 0.6)));
  const leafy = { vertexColors: true, side: T.DoubleSide, roughness: 0.8 }, plant = skin(leafy, { uni, head: SWAY, vert: WIND, rim: 0.35, tint: true }), solid = skin({ vertexColors: true, roughness: 0.9 }, { uni, head: PICS, rim: 0.3, color: 'diffuseColor.rgb *= 0.66 + 0.68 * texture2D(tDet, vec2((vW.x + vW.z) * 0.8, vW.y * 0.13)).g;' }); // bark and stone grain
  const put = (geo, m, list, o) => { if (list.length) g.add(instances(geo, m, list, o)); };

  const offTrack = o => TRACKS.every(t => t.every(p => Math.hypot(p[0] - o.x, p[1] - o.z) > 2)); // checked last, so the rest of the layout stays put
  yield;

  // trees: a few groves plus loose ones, never where they could hide a player
  let trees = [[], [], [], []]; let count = 0;
  for (let i = 0; i < 5000 && count < N.trees; i++) { const x = (r() - 0.5) * 168, z = (r() - 0.5) * 142 - 4, k = (r() * 4) | 0, s = 0.85 + r() * 0.35, R = (k === 2 ? 1.5 : 2.3) * s; if (r() > 0.35 + 0.65 * soft(-0.2, 0.6, Math.sin(x * 0.09 + 1) * Math.cos(z * 0.11)) || !wild(x, z) || inside([x, z], Z.year) || inside([x, z], HAY) || !clear(x, z, R, 1.7, true)) continue; trees[k].push({ x, z, y: height(x, z) - 0.05, s, ry: r() * TAU, c: ['#ffffff', '#f2ffe0', '#e6f7e0', '#fff7da'][(r() * 4) | 0] }); taken.push([x, z, R]); count++; }
  trees = trees.map(l => l.filter(offTrack));
  for (const l of trees) for (const t of l) { M.dark(t.x, t.z, 1.5 * t.s, 0.45); if (low) M.dark(t.x + 1.7 * t.s, t.z - 1.9 * t.s, 2.6 * t.s, 0.62, 2.1 * t.s); }
  trees.forEach((l, i) => { const t = TREES[i], [body, coat] = crown(t.clumps, LEAFY[t.c], t.leaf / Math.sqrt(N.leaves), Math.round(t.n * N.leaves), 50 + i, trunk(t.h, t.r, t.lean, i + 3, N.bark), low ? 0 : t.apples); put(body, solid, l, { cast: true, color: true }); put(coat, plant, l); });

  yield;

  // crops in rows that run away from the camera, one kind per block
  const beds = { cabbage: [], beans: [], corn: [] }, fat = low ? 1.38 : 1.15;
  for (let c = -30; c <= 0; c++) for (let z = -12; z < 48; z += N.gap) { const x = c * ROW, kind = x < -32.5 ? 'corn' : x < -22 ? 'cabbage' : x < -13 ? 'beans' : 'corn', jx = x + (r() - 0.5) * 0.12, jz = z + (r() - 0.5) * 0.2; if (x < -40 || !inside([jx, jz], Z.field) || M.gap(jx, jz) < 1.6) continue; beds[kind].push({ x: jx, z: jz, y: height(jx, jz) + 0.02, ry: r() * TAU, s: fat + r() * 0.2 }); }
  for (const k in beds) { const geo = CROPS[k](N.crop); for (const f of [p => p.z < 20, p => p.z >= 20]) put(geo, plant, beds[k].filter(f)); }

  yield;

  // fences
  const busy = (x, z) => homes.some(h => h.big && Math.hypot(h.x - x, h.z - z) < h.r + 0.3), wood = ['pen', 'rl', 'year'].flatMap(k => fence(M, Z[k], 2.55, busy)), pipe = fence(M, Z.lot, 0.6, busy), hayMat = clad('hay', '#ffffff', { vertex: true });
  for (const [runs, isPipe] of [[wood, false], [pipe, true]]) { g.add(mesh(fences(runs, isPipe, low), isPipe ? mat('#ffffff', { vertex: true, rough: 0.38, metal: 0.2 }) : clad('planks', '#ffffff', { vertex: true }))); for (const run of runs) for (const p of run) M.dark(p[0] + 0.1, p[1] - 0.1, 0.45, 0.45); }

  // hay
  const roll = uvBox(spin([[0, -0.62], [0.2, -0.6], [0.26, -0.64], [0.48, -0.6], [0.54, -0.64], [0.72, -0.6], [0.82, -0.5], [0.84, 0], [0.82, 0.5], [0.72, 0.6], [0.54, 0.64], [0.48, 0.6], [0.26, 0.64], [0.2, 0.6], [0, 0.62]], low ? 10 : N.seg).rotateZ(Math.PI / 2)), blocks = []; let rolls = [];
  paint(roll, (x, y, z) => { const R = Math.hypot(y, z), end = Math.abs(x) > 0.55; return blend(lin('#a87420'), lin('#ffdf7c'), clamp(0.62 + y * 0.45 - (end && ((R > 0.1 && R < 0.23) || (R > 0.4 && R < 0.5) || R > 0.68) ? 0.45 : 0))); });
  for (let i = 0; i < 400 && rolls.length < 13; i++) { const x = -58 + r() * 46, z = -50 + r() * 36; if (!inside([x, z], HAY) || !clear(x, z, 2.2, 1.6, true)) continue; rolls.push({ x, z, y: height(x, z) + 0.78, ry: r() * 1.2 - 0.2 }); taken.push([x, z, 2.2]); }
  for (const [x, z] of [[40, -19], [36.5, -26], [9.5, -18.5], [52, 18.5], [55.5, 20.5], [63, -8], [18, 40], [20.5, 41.5]]) if (clear(x, z, 1, 1, true)) { rolls.push({ x, z, y: height(x, z) + 0.78, ry: r() * 2 }); taken.push([x, z, 1.4]); }
  for (const [x, z, ry, n] of [[-57.5, 35.5, 0.5, 3], [24.6, 29.5, -0.6, 2], [17.8, 3.6, 0.3, 3], [47.5, -36.5, 0.5, 3], [34, 7.6, -0.3, 2], [50, 10, 0.4, 2], [2.6, -24.5, 1.2, 2], [-6, 50.4, 0.1, 3]]) { if (M.gap(x, z) < 0.9) continue; let k = 0; for (let l = 0, w = n; l < 2; w--, l++) for (let i = 0; i < w; i++, k++) { const d = (i - (w - 1) / 2) * 0.78; blocks.push({ x: x + Math.cos(ry) * d, z: z - Math.sin(ry) * d, y: height(x, z) + 0.31 + l * 0.6, ry: ry + Math.PI / 2 + (r() - 0.5) * 0.12 }); } taken.push([x, z, 1.5]); M.dark(x + 0.2, z - 0.2, 1.7, 0.5); }
  rolls = rolls.filter(offTrack); for (const b of rolls) M.dark(b.x + 0.2, b.z - 0.2, 1.5, 0.8);
  const cube = join([[paint(rbox(1.25, 0.6, 0.72, 0.09, 1), (x, y) => blend(lin('#c08c2c'), lin('#ffdc78'), clamp(0.6 + y))), new T.Matrix4()], ...[-0.3, 0.3].map(x => [paint(rbox(0.045, 0.615, 0.735, 0.09, 1), '#c4532b'), new T.Matrix4().setPosition(x, 0, 0)])]);
  put(roll, hayMat, rolls, { cast: true }); put(cube, hayMat, blocks, { cast: true });

  yield;

  // bushes, stones, flowers, grass
  const [bushIn, bushOut] = crown([[0, 0.42, 0, 0.62], [0.55, 0.32, 0.1, 0.46], [-0.52, 0.34, 0.12, 0.48], [0.05, 0.3, 0.5, 0.42], [0, 0.75, -0.1, 0.42]], LEAFY[0], 0.36 / Math.sqrt(N.leaves), Math.round(175 * N.leaves), 5), bushes = [], stones = [], flowers = { daisy: [], spike: [] }, tufts = [[], []];
  for (let i = 0; i < 3000 && bushes.length < N.bushes; i++) { const x = (r() - 0.5) * 150, z = (r() - 0.5) * 122, s = 0.8 + r() * 0.5; if (!wild(x, z) || inside([x, z], HAY) || !clear(x, z, 0.9 * s, 0.8, false)) continue; bushes.push({ x, z, s, ry: r() * TAU, c: ['#ffffff', '#fff3c8', '#dff5e6'][(r() * 3) | 0] }); taken.push([x, z, 0.8 * s]); M.dark(x + 0.15, z - 0.2, 1.25 * s, 0.5); }
  put(bushIn, solid, bushes, { cast: true, color: true }); put(bushOut, plant, bushes);
  const rock = new T.SphereGeometry(1, low ? 7 : 10, low ? 5 : 7); { const p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 3.1 + y * 2) + 0.12 * Math.sin(z * 4 + y * 3 + 1); p.setXYZ(i, x * k, y * k * 0.68, z * k * 0.85); } rock.computeVertexNormals(); grade(rock, '#7a7064', '#cfc4b0'); }
  for (let i = 0; i < 26; i++) { const a = r() * TAU, R = POND.r(a) + 0.25 + r() * 0.5; if (i < 15) stones.push({ x: POND.x + Math.cos(a) * R * 1.12, z: POND.z + Math.sin(a) * R * 0.86, s: 0.16 + r() * 0.26, ry: r() * 6, up: 0.16 }); }
  for (let i = 0; i < 900 && stones.length < (low ? 34 : 74); i++) { const x = (r() - 0.5) * 146, z = (r() - 0.5) * 116, e = M.gap(x, z); if (e < 0.22 || (e > 0.9 && r() < 0.8) || !wild(x, z) || nearHome(x, z, 0.2) || inPond(x, z, 0)) continue; const s = 0.12 + r() * r() * 0.32; stones.push({ x, z, s, ry: r() * 6 }); M.dark(x, z, s * 2, 0.4); }
  put(rock, solid, stones.map(s => ({ ...s, y: height(s.x, s.z) + (s.up || 0) + s.s * 0.15 })), { cast: !low });
  for (let i = 0; i < 500 && flowers.daisy.length + flowers.spike.length < N.flowers; i++) { const x = (r() - 0.5) * 146, z = (r() - 0.5) * 118, kind = r() < 0.66 ? 'daisy' : 'spike', c = kind === 'spike' ? ['#7a63f0', '#5a7bff', '#c46bf0'][(r() * 3) | 0] : ['#ffffff', '#ffffff', '#ffd23c', '#ff5c5c', '#ff8ec2', '#ff9d3c'][(r() * 6) | 0]; if (!wild(x, z) || nearHome(x, z, 0.4) || inPond(x, z, 0.3)) continue; for (let k = 0, n = 3 + r() * 5; k < n; k++) { const a = x + (r() - 0.5) * 3.4, b = z + (r() - 0.5) * 2.6; if (M.gap(a, b) > 0.35 && wild(a, b) && !taken.some(t => Math.hypot(t[0] - a, t[1] - b) < 0.8)) flowers[kind].push({ x: a, z: b, c, s: 1 + r() * 0.5, ry: r() * TAU }); } }
  for (const k in flowers) put(flower(k), plant, flowers[k], { color: true });
  const lush = (x, z) => { const e = M.gap(x, z); return e > 0.1 && !nearHome(x, z, -0.4) && !inPond(x, z, -0.4) && !inside([x, z], Z.field) && !((inside([x, z], Z.lotT) || inside([x, z], Z.shop)) && e > 0.6); };
  for (let i = 0; i < 9000 && tufts[0].length + tufts[1].length < N.tufts; i++) { const x = (r() - 0.5) * 152, z = (r() - 0.5) * 122; if (!lush(x, z) || r() > (M.gap(x, z) < 0.7 ? 1 : 0.16)) continue; for (let k = 0; k < 6; k++) { const a = x + (r() - 0.5) * 1.5, b = z + (r() - 0.5) * 1.2; if (lush(a, b)) tufts[b < 5 ? 0 : 1].push({ x: a, z: b, s: 0.7 + r() * 0.7, ry: r() * TAU }); } }
  for (let i = 0; i < (low ? 16 : 70); i++) { const a = r() * TAU, R = POND.r(a) + 0.55 + r() * 0.8; tufts[1].push({ x: POND.x + Math.cos(a) * R * 1.12, z: POND.z + Math.sin(a) * R * 0.86, s: 1 + r() * 0.8, ry: r() * TAU }); }
  for (const l of tufts) put(tuft(8, low ? 4 : 6, low ? 1 : 2), plant, l);
  const suns = []; for (let x = -34; x < -7; x += low ? 1.9 : 0.95) suns.push({ x: x + r() * 0.3, z: 50.2 + r() * 1.2 }); for (const [x, z] of [[-60.6, 11.6], [-61.4, 12.3], [-60.9, 13.2], [33.6, 6], [34.4, 6.6], [35, 5.6]]) suns.push({ x, z }); put(sunflower(), plant, suns.filter(s => M.gap(s.x, s.z) > 0.7 && !nearHome(s.x, s.z, 0)).map(s => ({ ...s, s: 0.7 + r() * 0.1, ry: (r() - 0.5) * 0.7 })), { cast: !low });

  yield;

  // pond with cattails
  const P = pond(uni, low), reeds = []; for (let i = 0; i < 20; i++) { const a = [3.7, 4.9, 5.9, 2.6][i % 4] + (r() - 0.5) * 0.7, R = POND.r(a) - 0.15 + r() * 0.45; reeds.push({ x: POND.x + Math.cos(a) * R * 1.12, z: POND.z + Math.sin(a) * R * 0.86, s: 0.8 + r() * 0.35, ry: r() * TAU }); }
  const bank = new T.Mesh(P.bank, plant); bank.receiveShadow = true; g.add(bank, P.water); put(cattail(), plant, reeds.map(p => ({ ...p, y: height(p.x, p.z) + 0.1 })), { cast: !low });

  // far trees along the field edges, a far farm on three sides
  const hedge = [], puff = soup(); for (const [x, y, z, R] of [[0, 3.1, 0, 1.7], [1.35, 2.2, 0.4, 1.3], [-1.3, 2.3, 0.3, 1.35], [0.1, 2.0, 1.1, 1.25], [0.5, 4.1, -0.1, 1.05]]) puff.add(new T.SphereGeometry(R, 7, 4).translate(x, y, z), (p, n) => blend(lin('#2a6f34'), lin('#8ecb50'), clamp(0.42 + n[1] * 0.45 + p[1] * 0.05))); puff.ring([0, -0.8, 0], 0.4, 2, 5, '#6b4024', '#7a4a2a');
  for (let i = 0; i < 6000 && hedge.length < N.line; i++) { const a = (r() * 18 - 9) | 0, b = (r() * 19 - 14) | 0, u = node(a, b), v = r() < 0.5 ? node(a + 1, b) : node(a, b + 1), t = r(), x = mix(u[0], v[0], t) + r() * 2, z = mix(u[1], v[1], t) + r() * 2, o = out(x, z); if (o < 5 || o > 250 || z > 90 || (o > 70 && r() < 0.35)) continue; hedge.push({ x, z, y: hill(x, z) - 0.3, s: 0.9 + r() * 0.9 + o * 0.002, ry: r() * 6, c: ['#ffffff', '#e8f5c8', '#d5ecdc'][(r() * 3) | 0] }); }
const [nearIn, nearOut] = crown([[0, 3.0, 0, 1.75], [1.35, 2.4, 0.3, 1.25], [-1.3, 2.5, 0.2, 1.3], [0.2, 4.1, 0, 1.15]], LEAFY[0], 0.95, low ? 60 : 130, 90), close = hedge.filter(t => out(t.x, t.z) < (low ? 24 : 66)); { const b = soup().add(nearIn); b.ring([0, -0.8, 0], 0.38, 2.6, 6, '#6b4024', '#7a4a2a'); put(b.geo(), solid, close, { color: true, get: false }); } put(nearOut, plant, close, { get: false });
  put(puff.geo(), solid, hedge.filter(t => !close.includes(t)), { color: true, get: false }); put(farFarm(), solid, [[-22, -148, 0.35, 1], [148, -84, -0.7, 1], [-152, -46, 0.9, 1], [84, -178, -0.2, 1.2]].map(([x, z, ry, s]) => ({ x, z, ry, s, y: hill(x, z) - 0.6 })), { get: false });

  yield;

  // ground last: the shadows painted above are now in the map
  for (const [i, n] of board.nodes.entries()) { const b = n.type === 'loc' ? 1.36 : 1; M.dark(spots[i][0] + 0.1, spots[i][1] - 0.13, 1.42 * b, 0.95); }
  for (const [x, z, R, a0, a1] of [[4, 9, 7, -1.2, 1.1], [18, -1, 8, 2, 3.9], [12, 3, 5, 0.2, 2.2], [44, 11, 9, -2.4, -0.7], [53, -4, 9, 1.6, 2.9], [49, 3, 6.5, 0, 1.6], [55, -22, 8, 2.2, 4]]) for (const o of [-0.55, 0.55]) for (let a = a0; a < a1; a += 0.16 / R) { const p = [x + Math.cos(a) * (R + o), z + Math.sin(a) * (R + o)]; if (M.gap(...p) > 0.3 && !wild(...p)) M.dark(...p, 0.2, 0.2); }
  const tex = M.textures(); yield; tex.tDet = detail(N.det); yield; tex.tZone = groundKinds(Z); tex.tFar = farPicture(N.far, Z); yield; for (const k in tex) uni[k] = { value: tex[k] };
  const land = new T.Mesh(terrain(N), groundSkin(uni)), roads = new T.Mesh(roadMesh(M, N, board), roadSkin(uni)), puffs = clouds(uni); yield; const medal = yield* spaces(board, N, uni); land.receiveShadow = roads.receiveShadow = true; g.add(land, roads, medal, puffs, birds(uni));
  const ringM = new T.MeshBasicMaterial({ color: '#fff0a0', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }), wave = new T.Mesh(new T.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), ringM); wave.visible = false; g.add(wave);

  for (const o of g.children) if (o !== wave) { o.updateMatrix(); o.matrixAutoUpdate = false; } // nothing here moves; wind and drift happen in the shaders
  const hits = []; let next = 0;
  return {
    group: g, gates: arches, trees: [...trees.flat(), ...close],
    dim(k) { puffs.material.color.setScalar(k); }, // the clouds are painted, so a storm has to darken them by hand
    update(t) {
      uni.uT.value = t;
      for (const h of hits) { if (h.t0 === null) h.t0 = t; const a = t - h.t0, v = uni.uP.value[h.i]; if (a > 1.1) { v.set(999, 999, 0, 0); h.done = true; } else v.set(h.x, h.z, 0.15 * Math.exp(-a * 5) * Math.cos(a * 15), Math.exp(-a * 3.2) * Math.min(1, a * 20 + 0.3)); }
      const h = hits[hits.length - 1]; wave.visible = !!h && !h.done; if (wave.visible) { const a = clamp((t - h.t0) / 0.7); wave.position.set(h.x, height(h.x, h.z) + STAND + 0.03, h.z); wave.scale.setScalar(h.r * (1 + a * 1.1)); ringM.opacity = 0.85 * (1 - a) ** 1.5; }
      while (hits.length && hits[0].done) hits.shift();
    },
    pulse(id) { hits.push({ x: spots[id][0], z: spots[id][1], r: board.nodes[id].type === 'loc' ? 1.3 : 0.95, i: next++ % 4, t0: null }); },
    dispose() { g.traverse(o => o.isInstancedMesh && o.dispose()); for (const k in tex) tex[k].dispose(); for (const k of ['normalMap', 'roughnessMap']) medal.material[k].dispose(); drop(g); },
  };
}
export function makeLand(o) { const job = landJob(o); let s; do s = job.next(); while (!s.done); return s.value; }
