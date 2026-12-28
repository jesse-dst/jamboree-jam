// Farm Party without 3D: the same farm as a painted map on a plain canvas, for small music players and for when WebGL fails.
// It gives back what farm/stage.js gives back, so farm/ui.js cannot tell them apart. Nothing in here may load toon.js or anything else that brings the 3D library.
// Units are the board units of farm/map.js. The ground is seen from high up in front: right is right, "away" is up and TILT times as long, things stand up straight.
import { LOCS, lcg } from './core.js';
import { PLACES, ROAD, world, zones } from './map.js';

const CODES = { FM: 'F', RL: 'R&L', HE: 'HEHE', BARN: 'Hay' };
const Q = new URLSearchParams(location.search), FAST = Q.has('fast'); // test flag: nobody is watching, so nothing waits
const WEAK = Q.get('q') === 'low' || Math.min(screen.width, screen.height) <= 320 || (matchMedia('(pointer: coarse)').matches && !!navigator.deviceMemory && (navigator.deviceMemory < 4 || navigator.hardwareConcurrency < 6)); // only Android tells its memory
const TAU = Math.PI * 2, TILT = 0.8, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const LAND = { x0: -78, x1: 78, y0: -52, y1: 52 }; // the painted farm, already tilted

/* ---------- brushes ---------- */
const INK = '#4a2712', CREAM = '#fff4dd', WOOD = '#b5763f', WOOD_D = '#7d4c28', WOOD_L = '#d9a066';
const tint = (hex, k) => { const n = parseInt(hex.slice(1), 16), to = k > 0 ? [255, 250, 225] : [45, 20, 10]; return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(mix(v, to[i], Math.abs(k)))).join()})`; };
const path = (g, p, close) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (close) g.closePath(); };
const ink = (g, fill, w = 0.09, line = INK) => { if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = line; g.stroke(); } };
const poly = (g, p, fill, w, line) => { path(g, p, true); ink(g, fill, w, line); };
const oval = (g, x, y, rx, ry, fill, w = 0, line, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); ink(g, fill, w, line); };
const box = (g, x, y, w, h, fill, line = 0.09, r = 0.06, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); ink(g, fill, line, c); };
const rod = (g, p, w, c) => { path(g, p); ink(g, null, w, c); };
const shadow = (g, x, y, rx, ry) => oval(g, x, y, rx, ry, 'rgba(45,45,5,.26)');
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const pen = (c, o) => { const g = c.getContext('2d', o); g.lineCap = g.lineJoin = 'round'; return g; };

/* ---------- small parts of buildings ---------- */
function roof(g, p, c, tin) { // p: front left, front right, back right, back left
  poly(g, p, c, 0); g.save(); path(g, p, true); g.clip();
  const x0 = Math.min(p[0][0], p[3][0]), x1 = Math.max(p[1][0], p[2][0]), y1 = p[2][1], h = Math.max(p[0][1], p[1][1]) - y1, n = Math.max(2, Math.round(h / 0.52));
  g.fillStyle = tint(c, 0.22); g.fillRect(x0, y1, x1 - x0, h * 0.3);
  if (tin) for (let x = x0; x < x1; x += 0.5) { rod(g, [[x, y1], [x, y1 + h]], 0.08, tint(c, -0.22)); rod(g, [[x + 0.13, y1], [x + 0.13, y1 + h]], 0.07, tint(c, 0.4)); }
  else for (let i = 0; i < n; i++) { const y = y1 + (h * i) / n; rod(g, [[x0, y], [x1, y]], 0.08, tint(c, -0.32)); for (let x = x0 + (i % 2) * 0.36; x < x1; x += 0.72) rod(g, [[x, y], [x, y + h / n]], 0.05, tint(c, -0.25)); }
  g.restore(); path(g, p, true); ink(g, null, 0.1);
}
function gable(g, x, y, w, h, wall, trim = CREAM, deco) { // a pointed front with painted edges
  const e = [[x - w / 2, y], [x, y - h], [x + w / 2, y]]; poly(g, e, wall, 0); if (deco) deco();
  rod(g, e, 0.42, INK); rod(g, e, 0.26, trim);
}
const siding = (g, x, y, w, h, c, up) => { box(g, x, y - h, w, h, c, 0.1); for (let i = 0.3; i < (up ? w : h) - 0.1; i += up ? 0.34 : 0.3) rod(g, up ? [[x + i, y - h + 0.08], [x + i, y - 0.05]] : [[x + 0.08, y - i], [x + w - 0.08, y - i]], 0.04, tint(c, -0.16)); };
function win(g, x, y, w, h, shut) {
  if (shut) for (const s of [-1, 1]) box(g, x + s * (w / 2 + 0.17) - 0.15, y - h, 0.3, h, shut, 0.06, 0.03);
  box(g, x - w / 2, y - h, w, h, '#ffe9a6', 0.07, 0.04); g.fillStyle = '#fff7d8'; g.fillRect(x - w / 2 + 0.06, y - h + 0.06, w * 0.35, h * 0.4);
  rod(g, [[x, y - h], [x, y]], 0.07, CREAM); rod(g, [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2]], 0.07, CREAM); box(g, x - w / 2, y - h, w, h, null, 0.07, 0.04);
}
const door = (g, x, y, w, h, c) => { box(g, x - w / 2, y - h, w, h, c, 0.08, 0.05); box(g, x - w * 0.28, y - h * 0.88, w * 0.56, h * 0.36, '#ffe9a6', 0.05, 0.03); oval(g, x + w * 0.3, y - h * 0.42, 0.06, 0.06, '#ffd23f'); };
function porch(g, x, y, w, h, n, wood, trim) { // floor, step, posts and a rail with a way in at the step
  box(g, x, y - 0.12, w, 0.36, wood, 0.08, 0.04); for (let i = 0; i <= n; i++) rod(g, [[x + 0.12 + ((w - 0.24) * i) / n, y - 0.1], [x + 0.12 + ((w - 0.24) * i) / n, y - h]], 0.2, INK), rod(g, [[x + 0.12 + ((w - 0.24) * i) / n, y - 0.12], [x + 0.12 + ((w - 0.24) * i) / n, y - h]], 0.12, trim);
  for (let i = 1; i < n; i++) { const a = x + 0.2 + ((w - 0.24) * i) / n, b = a + (w - 0.24) / n - 0.12; rod(g, [[a, y - 0.62], [b, y - 0.62]], 0.1, trim); for (let q = a + 0.15; q < b; q += 0.24) rod(g, [[q, y - 0.6], [q, y - 0.14]], 0.06, trim); }
  box(g, x + 0.2, y + 0.18, (w - 0.24) / n - 0.05, 0.24, tint(wood, -0.12), 0.07, 0.03);
}
function bush(g, x, y, r, c = '#4f9a35', bloom) {
  for (const [k, q, f] of [[1.16, INK, 0], [1, c, 0], [0.62, tint(c, 0.28), -0.22]]) for (const [a, b, s] of [[-0.7, 0, 0.62], [0.7, 0, 0.6], [0, -0.35, 0.78]]) oval(g, x + (a + f * 0.6) * r, y + (b + f) * r - r * 0.4, s * r * k, s * r * k * 0.9, q);
  if (bloom) for (const [a, b] of [[-0.7, -0.4], [-0.1, -0.95], [0.6, -0.55], [0.1, -0.2]]) oval(g, x + a * r, y + b * r, 0.13, 0.13, bloom, 0.04, '#fff');
}
const chimney = (g, x, y, c = '#b3a797') => { box(g, x - 0.4, y - 1.2, 0.8, 1.3, c, 0.09, 0.05); box(g, x - 0.5, y - 1.3, 1, 0.26, tint(c, 0.25), 0.08, 0.05); box(g, x - 0.22, y - 1.62, 0.44, 0.34, '#c2532f', 0.07, 0.04); };
const wheel = (g, x, y, r, hub, tire = '#2d2b30') => { oval(g, x, y, r, r, tire, 0.08, '#17120f'); oval(g, x, y, r * 0.58, r * 0.58, hub, 0.05); oval(g, x, y, r * 0.2, r * 0.2, tint(hub, -0.35)); };
const bale = (g, x, y, r) => { oval(g, x, y - r, r, r, '#eebb4d', 0.08); for (const k of [0.68, 0.36]) oval(g, x, y - r, r * k, r * k, null, 0.06, '#b9812a'); };
const cube = (g, x, y, w, h) => { box(g, x, y - h, w, h, '#eebb4d', 0.08, 0.05); for (const k of [0.3, 0.7]) rod(g, [[x + w * k, y - h + 0.05], [x + w * k, y - 0.05]], 0.07, '#a8702a'); };
const starPath = (r, k = 0.42) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU - Math.PI / 2, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
function barnStar(g, r) { // five folded points: one side in the light, one in the shade
  const p = starPath(r); poly(g, p, '#ffc52e', r * 0.16, '#8a4b00');
  p.forEach((a, i) => poly(g, [[0, 0], a, p[(i + 1) % 10]], i % 2 ? '#ffe48a' : '#e79a12', 0)); poly(g, p, null, r * 0.1, '#8a4b00');
}

/* ---------- everything that stands on the farm. Each one: how far it reaches [left, top, right, bottom] and how to draw it, with its feet at 0, 0 ---------- */
const cow = (body, tag, bell) => g => { // looks to the right
  shadow(g, 0.1, 0, 1.5, 0.32); for (const x of [-0.95, -0.6, 0.45, 0.8]) rod(g, [[x, -0.7], [x, -0.12]], 0.34, x === -0.6 || x === 0.45 ? '#17151a' : body);
  rod(g, [[-1.2, -1.55], [-1.5, -1.1], [-1.42, -0.55]], 0.13, body); oval(g, -1.42, -0.5, 0.14, 0.2, body); box(g, -1.3, -1.8, 2.45, 1.25, body, 0.07, 0.5, '#0e0c10'); rod(g, [[-0.8, -1.62], [0.5, -1.64]], 0.12, '#5a5563');
  oval(g, 0.92, -2.18, 0.34, 0.15, body, 0.05, '#0e0c10', 0.4); oval(g, 1.78, -2.2, 0.32, 0.14, body, 0.05, '#0e0c10', -0.35); box(g, 1.0, -2.45, 0.78, 1.15, body, 0.07, 0.34, '#0e0c10'); oval(g, 1.42, -1.5, 0.45, 0.32, '#5a5360', 0.06, '#0e0c10'); for (const x of [1.25, 1.6]) oval(g, x, -1.5, 0.07, 0.09, '#17151a');
  for (const x of [1.18, 1.62]) { oval(g, x, -2.02, 0.13, 0.15, '#fff'); oval(g, x + 0.03, -2, 0.08, 0.1, '#1b1420'); } if (tag) box(g, 0.62, -2.12, 0.26, 0.34, tag, 0.05, 0.05); if (bell) { rod(g, [[1, -1.35], [1.35, -1.12]], 0.14, bell); oval(g, 1.3, -0.98, 0.17, 0.19, '#ffc52e', 0.05); }
};
const calf = tag => g => {
  shadow(g, 0, 0, 1, 0.26); for (const x of [-0.5, -0.22, 0.25, 0.5]) rod(g, [[x, -0.6], [x, -0.1]], 0.24, '#2a272d'); rod(g, [[-0.65, -1.1], [-0.86, -0.7]], 0.12, '#2a272d'); box(g, -0.72, -1.25, 1.4, 0.8, '#2a272d', 0.06, 0.36, '#0e0c10');
  oval(g, 0.12, -1.78, 0.36, 0.16, '#2a272d', 0.05, '#0e0c10', 0.3); oval(g, 1.18, -1.8, 0.36, 0.16, '#2a272d', 0.05, '#0e0c10', -0.3); oval(g, 0.65, -1.62, 0.5, 0.56, '#2a272d', 0.06, '#0e0c10'); oval(g, 0.68, -1.3, 0.4, 0.26, '#5a5360', 0.05, '#0e0c10'); for (const x of [0.55, 0.82]) oval(g, x, -1.3, 0.05, 0.07, '#17151a');
  for (const x of [0.45, 0.88]) { oval(g, x, -1.74, 0.15, 0.18, '#fff'); oval(g, x + 0.03, -1.72, 0.1, 0.13, '#1b1420'); oval(g, x - 0.01, -1.77, 0.04, 0.05, '#fff'); } box(g, -0.16, -1.76, 0.26, 0.32, tag, 0.05, 0.05);
};
const dog = g => {
  const k = '#26242a', w = '#fffaf0'; shadow(g, 0, 0, 1, 0.24); rod(g, [[-0.7, -0.9], [-1.1, -1.3], [-1.05, -1.6]], 0.26, k); rod(g, [[-1.08, -1.45], [-1.03, -1.65]], 0.24, w); for (const x of [-0.5, -0.25, 0.3, 0.55]) { rod(g, [[x, -0.6], [x, -0.12]], 0.2, k); rod(g, [[x, -0.25], [x, -0.1]], 0.21, w); }
  box(g, -0.75, -1.2, 1.4, 0.72, k, 0.05, 0.34, '#0e0c10'); oval(g, 0.52, -0.88, 0.3, 0.38, w); poly(g, [[0.3, -1.9], [0.22, -2.35], [0.62, -2.05]], k, 0.05, '#0e0c10'); poly(g, [[1.05, -1.95], [1.2, -2.35], [0.78, -2.08]], k, 0.05, '#0e0c10'); oval(g, 0.7, -1.68, 0.46, 0.46, k, 0.05, '#0e0c10'); oval(g, 0.76, -1.5, 0.22, 0.32, w); oval(g, 0.75, -1.85, 0.09, 0.26, w);
  for (const x of [0.52, 0.94]) oval(g, x, -1.74, 0.09, 0.1, '#e9a04a', 0.03, '#0e0c10'), oval(g, x, -1.74, 0.045, 0.055, '#14100f'); oval(g, 0.78, -1.46, 0.11, 0.08, '#14100f'); rod(g, [[0.4, -1.2], [0.95, -1.18]], 0.13, '#e23b3b');
};
const peg = ({ skin, hair, hat, band, top, pants, beard, long }) => g => { // a little wooden neighbor
  shadow(g, 0, 0, 0.62, 0.2); for (const s of [-1, 1]) rod(g, [[s * 0.2, -0.8], [s * 0.2, -0.12]], 0.36, INK), rod(g, [[s * 0.2, -0.8], [s * 0.2, -0.14]], 0.26, pants); if (long) box(g, -0.62, -2.4, 1.24, 1.35, hair, 0.08, 0.45);
  poly(g, [[-0.42, -1.5], [0.42, -1.5], [0.5, -0.65], [-0.5, -0.65]], top, 0.09); for (const s of [-1, 1]) rod(g, [[s * 0.45, -1.38], [s * 0.62, -0.85]], 0.3, INK), rod(g, [[s * 0.45, -1.38], [s * 0.62, -0.85]], 0.2, top), oval(g, s * 0.63, -0.78, 0.11, 0.11, skin, 0.04);
  oval(g, 0, -2, 0.52, 0.52, hair, 0.08); oval(g, 0, -1.92, 0.42, 0.44, skin); if (beard) { g.beginPath(); g.arc(0, -1.86, 0.44, 0.15, Math.PI - 0.15); g.closePath(); ink(g, hair, 0); } for (const s of [-1, 1]) oval(g, s * 0.16, -1.98, 0.06, 0.08, '#2a1710'); g.beginPath(); g.arc(0, -1.88, 0.15, 0.3, Math.PI - 0.3); ink(g, null, 0.05, beard ? '#fff' : '#a5402f');
  if (!hat) { g.beginPath(); g.ellipse(0, -2.08, 0.46, 0.4, 0, Math.PI, TAU); g.quadraticCurveTo(0.1, -2.3, -0.46, -2.02); ink(g, hair, 0); }
  if (hat) { oval(g, 0, -2.24, band ? 0.78 : 0.5, 0.17, hat, 0.07); g.beginPath(); g.ellipse(0, -2.26, 0.42, 0.42, 0, Math.PI, TAU); g.closePath(); ink(g, hat, 0.07); if (band) rod(g, [[-0.38, -2.32], [0.38, -2.32]], 0.11, band); }
};
const tree = (c, blobs, h) => g => {
  shadow(g, 0.7, 0.05, 1.9, 0.6); poly(g, [[-0.3, 0.05], [0.32, 0.05], [0.2, -h], [-0.2, -h]], '#8a5a34', 0.09); rod(g, [[-0.08, -0.1], [-0.06, -h]], 0.09, '#b98452');
  for (const [k, q, f] of [[1.08, tint(c, -0.55), 0], [1, tint(c, -0.16), 0], [0.82, c, -0.14]]) for (const [x, y, r] of blobs) oval(g, x + f * 0.8 * r, y + f * r - h, r * k, r * k * 0.92, q);
  const r = lcg(blobs.length * 77 + 5); for (const [x, y, R] of blobs) for (let i = 0; i < 9; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.75; oval(g, x + Math.cos(a) * d - R * 0.2, y + Math.sin(a) * d * 0.9 - R * 0.2 - h, 0.2, 0.12, i % 3 ? tint(c, 0.3) : tint(c, -0.28), 0, null, a); }
};
const CROWN = [[-0.95, -0.35, 0.95], [0.95, -0.3, 0.95], [0, -0.5, 1.1], [-0.55, -1.35, 0.9], [0.6, -1.4, 0.85], [0, -2, 0.7]], ROUND = [[-0.8, -0.3, 0.8], [0.8, -0.3, 0.8], [0, -0.9, 1.05], [0.1, -0.1, 0.8]], TALL = [[-0.45, -0.1, 0.72], [0.5, -0.1, 0.7], [0, -0.9, 0.85], [0, -1.8, 0.68], [0, -2.5, 0.42]];

// Rides look to the right. The driver's token sits between the back part (drawn first) and the body. seat: where the middle of the token is, top: how high it all gets.
const cage = (g, p, c) => { rod(g, p, 0.24, INK); rod(g, p, 0.14, c); };
const tractor = c => ({ seat: [-0.45, -2.6], top: 3.1, back(g) { rod(g, [[-1.5, -1.4], [-1.55, -2.6]], 0.3, INK); }, body(g) {
  rod(g, [[1.05, -1.6], [1.05, -2.5]], 0.2, INK); rod(g, [[0.35, -1.6], [0.1, -2.05]], 0.12, INK); box(g, -0.4, -1.7, 2.35, 0.95, c, 0.1, 0.22); box(g, 1.62, -1.5, 0.36, 0.6, '#3a3a40', 0.06, 0.06); for (const x of [0.5, 0.8, 1.1]) rod(g, [[x, -1.42], [x, -1.05]], 0.07, tint(c, -0.35)); rod(g, [[0, -1.58], [1.5, -1.58]], 0.09, tint(c, 0.45));
  g.beginPath(); g.arc(-0.75, -0.95, 1.12, Math.PI, TAU - 0.35); ink(g, null, 0.34, INK); g.beginPath(); g.arc(-0.75, -0.95, 1.12, Math.PI, TAU - 0.35); ink(g, null, 0.2, c); wheel(g, -0.75, -0.95, 0.95, '#ffcf33'); wheel(g, 1.35, -0.55, 0.55, '#ffcf33'); } });
const RIDES = {
  tractor: tractor('#2f9e44'), tractorRed: tractor('#d8412f'),
  truck: { seat: [0.45, -2.05], top: 2.6, back(g) { box(g, -0.35, -2.4, 1.65, 1.5, '#dfe7ec', 0.1, 0.2); }, body(g) {
    box(g, -2.1, -1.95, 1.75, 1.35, '#9fb0ba', 0.1, 0.06); for (const x of [-1.7, -1.25, -0.8]) rod(g, [[x, -1.85], [x, -0.7]], 0.08, '#6f808b'); oval(g, -1.22, -1.98, 0.75, 0.22, '#e9c25c', 0.07); box(g, -0.35, -1.45, 2.4, 0.95, '#f7f6f1', 0.1, 0.18); box(g, 1.75, -1.2, 0.24, 0.3, '#ffe07a', 0.05, 0.05); box(g, 0.1, -1.3, 0.9, 0.6, null, 0.06, 0.08, '#b9bfc4'); box(g, 1.7, -0.68, 0.5, 0.22, '#8c97a0', 0.06, 0.06); wheel(g, -1.35, -0.5, 0.5, '#c9d3dc'); wheel(g, 1.2, -0.5, 0.5, '#c9d3dc'); } },
  quad: { seat: [-0.4, -2.05], top: 2.75, back(g) { rod(g, [[-1.75, -1.55], [-0.75, -1.55]], 0.12, '#3a3a40'); }, body(g) {
    rod(g, [[0.6, -1.3], [0.45, -2.05]], 0.2, INK); rod(g, [[0.2, -2.12], [0.62, -2.02]], 0.2, INK); box(g, -1.05, -1.5, 1.35, 0.34, '#3a3a40', 0.06, 0.16); poly(g, [[-1.85, -0.75], [-1.7, -1.2], [-0.9, -1.2], [0.1, -1], [0.55, -1.42], [1.5, -1.25], [1.95, -0.75], [1.6, -0.55], [-1.5, -0.55]], '#ff8a1f', 0.1); rod(g, [[0.75, -1.62], [1.6, -1.52]], 0.11, '#3a3a40'); rod(g, [[-1.5, -1], [-0.8, -0.98]], 0.09, '#ffc07a'); box(g, -0.4, -0.85, 0.75, 0.28, '#5a5963', 0.05, 0.06); oval(g, 1.68, -0.95, 0.14, 0.13, '#ffe07a', 0.05); wheel(g, -1.15, -0.6, 0.6, '#d9dee2'); wheel(g, 1.2, -0.6, 0.6, '#d9dee2'); } },
  cart: { seat: [-0.1, -1.85], top: 2.95, back(g) { cage(g, [[-1.15, -0.9], [-1.1, -3.05]], CREAM); cage(g, [[1.2, -0.9], [0.9, -3.05]], CREAM); box(g, -1.45, -3.3, 2.75, 0.3, CREAM, 0.09, 0.14); box(g, -1.3, -1.7, 0.5, 0.9, '#8a5a34', 0.08, 0.12); }, body(g) {
    box(g, -1.6, -1.2, 1.35, 0.72, '#fffaf0', 0.1, 0.18); box(g, -0.6, -0.72, 1.4, 0.3, '#6b7077', 0.08, 0.08); poly(g, [[0.55, -0.45], [0.7, -1.4], [1.35, -1.35], [1.75, -0.8], [1.7, -0.45]], '#fffaf0', 0.1); rod(g, [[-1.5, -0.8], [-0.4, -0.8]], 0.12, '#2fa6b8'); oval(g, 1.5, -0.85, 0.12, 0.13, '#ffe07a', 0.05); wheel(g, -1, -0.42, 0.42, '#e8edf0'); wheel(g, 1.15, -0.42, 0.42, '#e8edf0'); } },
  mule: { seat: [0.1, -1.95], top: 2.85, back(g) { cage(g, [[-0.75, -1], [-0.7, -3.1], [0.75, -3.1], [1.25, -1.3]], '#3a3f42'); }, body(g) {
    box(g, -2, -1.6, 1.35, 0.8, '#6d7a4a', 0.1, 0.08); rod(g, [[-1.85, -1.2], [-0.8, -1.2]], 0.07, '#4a5530'); cube(g, -1.7, -1.55, 0.8, 0.5); box(g, -0.75, -1.05, 1.5, 0.55, '#3f8a3c', 0.1, 0.1); poly(g, [[0.6, -0.5], [0.7, -1.55], [1.4, -1.5], [1.95, -1.1], [1.95, -0.5]], '#3f8a3c', 0.1); oval(g, 1.7, -0.98, 0.13, 0.13, '#ffe07a', 0.05); wheel(g, -1.25, -0.5, 0.5, '#d9c27a'); wheel(g, 1.3, -0.5, 0.5, '#d9c27a'); } },
  canam: { seat: [-0.15, -1.9], top: 2.8, back(g) { cage(g, [[-1.35, -1.1], [-0.95, -3.05], [0.45, -3.05], [1.2, -1.5]], '#2d2b30'); }, body(g) {
    poly(g, [[-1.9, -1.7], [-0.9, -1.45], [0.5, -1.05], [1.1, -1.6], [2, -1.15], [1.9, -0.65], [-1.7, -0.65]], '#e0352b', 0.1); poly(g, [[-1.5, -1.2], [-0.4, -1], [0.3, -0.75], [-1.5, -0.75]], '#2d2b30', 0); rod(g, [[1.15, -1.42], [1.8, -1.12]], 0.09, '#ff9a8c'); oval(g, 1.82, -1, 0.14, 0.1, '#ffe07a', 0.05); wheel(g, -1.25, -0.62, 0.62, '#e0352b'); wheel(g, 1.35, -0.62, 0.62, '#e0352b'); } },
};
const parked = k => g => { shadow(g, 0.1, 0, 2.2, 0.4); RIDES[k].back(g); RIDES[k].body(g); };
const DENIM = '#3f66a6', WHO = { concon: { skin: '#f5b792', hair: '#e2b75c', top: '#d9bd8e', pants: '#3f6a9e', long: true }, rooster: { skin: '#f0a67c', hair: '#80583a', hat: '#6a5a4a', top: '#c2b49c', pants: '#a26f3c' }, hehe: { skin: '#f0b08a', hair: '#6f3420', hat: '#8a7060', band: '#3a2b22', top: '#33323b', pants: DENIM, long: true }, flip: { skin: '#f0ad86', hair: '#33211a', hat: '#3b3639', band: '#d9b04a', top: '#f4f4f6', pants: '#33558f', beard: true }, kale: { skin: '#f5b48e', hair: '#3c261c', top: '#b9aee2', pants: '#3d5f98' } }; // the clothes they wear in cast.js

const THINGS = {
  home: [[-5, -6.2, 5, 1], g => {
    shadow(g, 0.6, 0, 4.9, 0.8); chimney(g, 2.7, -4.3); siding(g, -3.9, 0, 7.8, 2.1, '#fbf6ea'); roof(g, [[-4.3, -1.95], [4.4, -1.95], [3.8, -4.7], [-3.6, -4.7]], '#2f7fc4'); poly(g, [[0.7, -3.1], [2.3, -3.1], [1.5, -4.1]], '#fbf6ea', 0); win(g, 1.5, -3.12, 0.55, 0.5); gable(g, 1.5, -3.05, 2, 1.15, null);
    siding(g, -3.9, 0, 3, 2, '#fbf6ea'); gable(g, -2.4, -1.95, 3.7, 1.75, '#fbf6ea', CREAM, () => { g.save(); g.translate(-2.4, -2.62); poly(g, starPath(0.38), '#d8412f', 0.06); g.restore(); }); win(g, -2.4, -0.45, 1.2, 1.1, '#2f7fc4'); door(g, 0.3, -0.1, 0.85, 1.55, '#d8412f'); win(g, 2.4, -0.5, 1.1, 0.95, '#2f7fc4');
    roof(g, [[-0.9, -1.75], [4.4, -1.75], [4.1, -2.6], [-0.8, -2.6]], '#4b97d6'); porch(g, -0.8, 0, 5, 1.75, 3, WOOD, CREAM); for (const [x, c] of [[-3.7, '#ff6fae'], [-1.4, '#ffd23f'], [2, '#c98cf5'], [3.9, '#ff6fae']]) bush(g, x, 0.35, 0.5, '#4f9a35', c); }],
  nanny: [[-4, -6, 4, 1], g => {
    shadow(g, 0.6, 0, 3.9, 0.7); chimney(g, 2, -4.1); siding(g, -3, 0, 6, 2.1, '#f7cdd2'); roof(g, [[-3.4, -1.95], [3.4, -1.95], [2.8, -4.5], [-2.6, -4.5]], '#7b3fc4'); siding(g, -3, 0, 2.9, 2.1, '#f7cdd2'); gable(g, -1.55, -1.95, 3.6, 2.2, '#f7cdd2', CREAM, () => { oval(g, -1.55, -2.7, 0.36, 0.36, '#ffe9a6', 0.09, CREAM); });
    win(g, -1.55, -0.55, 1.1, 1.05, '#23b5a4'); box(g, -2.25, -0.6, 1.4, 0.26, WOOD, 0.06); for (const x of [-2, -1.6, -1.2]) oval(g, x, -0.66, 0.15, 0.13, x === -1.6 ? '#ffd23f' : '#ff5a8f', 0.04, '#fff'); door(g, 0.75, -0.05, 0.8, 1.5, '#8a5cf0'); gable(g, 0.75, -1.65, 1.8, 0.95, '#f7cdd2'); win(g, 2.1, -0.55, 0.75, 0.9, '#23b5a4');
    for (let x = -3.6; x < -0.2; x += 0.34) box(g, x, -0.12, 0.2, 0.7, '#fffaf0', 0.05, 0.08); rod(g, [[-3.6, 0.2], [-0.2, 0.2]], 0.12, '#fffaf0'); box(g, 0.3, -0.02, 0.9, 0.3, '#c98f56', 0.07); bush(g, 2, 0.4, 0.5, '#4f9a35', '#ff6fae'); bush(g, 3, 0.3, 0.45, '#5cab3c', '#ffd23f'); }],
  concon: [[-3.9, -5.8, 3.9, 1], g => {
    shadow(g, 0.6, 0, 3.7, 0.7); chimney(g, -1.8, -4, '#a99a86'); siding(g, -2.9, 0, 5.8, 2.1, '#f6d254'); roof(g, [[-3.3, -1.9], [3.3, -1.9], [2.8, -4.4], [-2.8, -4.4]], '#c2602c'); poly(g, [[-1, -2.8], [1, -2.8], [0, -3.9]], '#f6d254', 0); win(g, 0, -2.85, 0.7, 0.55); gable(g, 0, -2.75, 2.5, 1.25, null);
    win(g, -1.9, -0.5, 0.95, 1, '#1f8a5b'); door(g, 0, -0.05, 0.85, 1.5, '#1f8a5b'); win(g, 1.9, -0.5, 0.95, 1, '#1f8a5b'); roof(g, [[-3.2, -1.65], [3.2, -1.65], [2.9, -2.35], [-2.9, -2.35]], '#d67a3e'); porch(g, -2.9, 0, 5.8, 1.65, 4, '#a79c8e', CREAM); for (const x of [-2.6, 2.6]) bush(g, x, 0.4, 0.45, '#4f9a35', '#ff8a2b'); oval(g, 1.6, 0.36, 0.26, 0.22, '#ff8a2b', 0.06); oval(g, 2, 0.45, 0.2, 0.17, '#ff8a2b', 0.06); }],
  hehe: [[-4.2, -6, 4.2, 1], g => {
    shadow(g, 0.6, 0, 4, 0.7); chimney(g, -2.3, -4.2, '#a99a86'); box(g, -3.2, -2.1, 6.4, 2.1, '#a9682f', 0.1); for (let y = -1.85; y < 0; y += 0.36) rod(g, [[-3.1, y], [3.1, y]], 0.09, '#7a4620'); for (const s of [-1, 1]) for (let y = -1.9; y < 0; y += 0.42) oval(g, s * 3.2, y, 0.2, 0.19, WOOD_L, 0.06); roof(g, [[-3.7, -1.95], [3.7, -1.95], [3.1, -4.5], [-3.1, -4.5]], '#c9372c', true);
    win(g, -2, -0.55, 0.9, 0.95, '#1f5f8a'); win(g, 2, -0.55, 0.9, 0.95, '#1f5f8a'); door(g, 0, -0.05, 0.9, 1.55, '#1f5f8a'); gable(g, 0, -1.7, 3.4, 1.5, '#c98a4c', WOOD_D, () => { oval(g, 0, -2.25, 0.3, 0.2, CREAM, 0.05); rod(g, [[-0.65, -2.55], [-0.3, -2.3], [0.3, -2.3], [0.65, -2.55]], 0.1, CREAM); }); porch(g, -1.6, 0, 3.2, 1.65, 3, WOOD, WOOD_L); bush(g, 2.4, 0.4, 0.48, '#4f9a35', '#ff5a5a'); wheel(g, 3.4, -0.1, 0.55, WOOD_L, '#6b3f1e'); for (const [x, y] of [[-3.1, 0.3], [-2.65, 0.3], [-2.88, -0.05]]) oval(g, x, y, 0.22, 0.2, WOOD_L, 0.07); }],
  garage: [[-2.6, -3.8, 2.6, 0.9], g => {
    shadow(g, 0.3, 0.1, 2.7, 0.6); box(g, -2.1, -0.4, 4.2, 0.85, '#dcd8cf', 0.09, 0.08); box(g, -1.9, -1.9, 3.8, 1.6, '#8a5a34', 0.09); g.save(); g.translate(-0.95, 0.12); g.scale(0.44, 0.52); RIDES.cart.back(g); RIDES.cart.body(g); g.restore(); g.save(); g.translate(0.95, 0.12); g.scale(0.44, 0.52); RIDES.canam.back(g); RIDES.canam.body(g); g.restore();
    for (const x of [-2, 2]) cage(g, [[x, 0.3], [x, -1.8]], CREAM); roof(g, [[-2.5, -1.65], [2.5, -1.65], [2.1, -3.4], [-2.1, -3.4]], '#2f7fc4'); box(g, -0.55, -2.75, 1.1, 0.8, '#fff', 0.08); box(g, -0.24, -2.42, 0.48, 0.36, null, 0.07, 0.02, '#e0352b'); oval(g, 0, -1.86, 0.27, 0.09, null, 0.09, '#ff7a2b'); }],
  carport: [[-2.3, -3.4, 2.3, 0.8], g => {
    shadow(g, 0.3, 0.1, 2.3, 0.5); box(g, -1.7, -0.3, 3.4, 0.7, '#e6cfa0', 0.08, 0.08); box(g, -1.5, -1.8, 3, 1.5, '#a9713f', 0.08); g.save(); g.translate(0, 0.2); g.scale(0.62, 0.62); RIDES.mule.back(g); RIDES.mule.body(g); g.restore(); for (const x of [-1.6, 1.6]) cage(g, [[x, 0.3], [x, -1.9]], '#d8412f');
    g.beginPath(); g.moveTo(-2, -1.75); g.quadraticCurveTo(0, -2.7, 2, -1.75); g.lineTo(1.8, -2.6); g.quadraticCurveTo(0, -3.6, -1.8, -2.6); g.closePath(); ink(g, '#c9d3dc', 0.1); for (let i = -3; i < 4; i++) rod(g, [[i * 0.5, -2.15 - (3 - Math.abs(i)) * 0.06], [i * 0.45, -2.75 - (3 - Math.abs(i)) * 0.09]], 0.07, '#8fa0ad'); g.beginPath(); g.moveTo(-2, -1.75); g.quadraticCurveTo(0, -2.7, 2, -1.75); ink(g, null, 0.3, INK); g.beginPath(); g.moveTo(-2, -1.75); g.quadraticCurveTo(0, -2.7, 2, -1.75); ink(g, null, 0.18, '#d8412f'); }],
  pool: [[-2.9, -2.9, 3.4, 1.7], g => {
    shadow(g, 0.3, 0.75, 2.6, 1.05); oval(g, 0, 0.62, 2.35, 1.1, '#2f8fd0', 0.1); g.fillStyle = '#2f8fd0'; g.fillRect(-2.35, 0, 4.7, 0.62); for (const s of [-1, 1]) rod(g, [[s * 2.35, 0], [s * 2.35, 0.62]], 0.1, INK); for (const x of [-1.75, -0.95, 0, 0.95, 1.75]) rod(g, [[x, Math.sqrt(1 - (x / 2.35) ** 2) * 1.1], [x, 0.6 + Math.sqrt(1 - (x / 2.35) ** 2) * 1.1]], 0.16, CREAM);
    oval(g, 0, 0, 2.35, 1.1, CREAM, 0.1); oval(g, 0, 0.05, 2.08, 0.9, '#3fc1ee', 0.06, '#1f7fb4'); oval(g, -0.4, -0.15, 1.2, 0.4, '#8fe3fa'); for (const [x, y] of [[-1.2, 0.3], [0.7, 0.5], [-0.3, 0.62]]) rod(g, [[x - 0.25, y], [x, y - 0.07], [x + 0.25, y]], 0.07, '#e9fbff'); oval(g, 0.85, 0, 0.5, 0.26, '#ffcf33', 0.08); oval(g, 0.85, -0.02, 0.2, 0.09, '#3fc1ee', 0.06); oval(g, 1.18, -0.36, 0.2, 0.2, '#ffcf33', 0.07); poly(g, [[1.34, -0.4], [1.6, -0.32], [1.34, -0.26]], '#ff8a2b', 0.04); oval(g, -1.05, -0.1, 0.24, 0.22, '#f0394d', 0.06);
    rod(g, [[2.75, 0.9], [2.75, -1.6]], 0.16, INK); rod(g, [[2.75, 0.9], [2.75, -1.6]], 0.09, CREAM); g.beginPath(); g.ellipse(2.7, -1.5, 1.15, 1, 0, Math.PI, TAU); g.closePath(); ink(g, '#f0394d', 0.09); for (const x of [2.2, 2.95]) poly(g, [[2.7, -2.5], [x, -1.5], [x + 0.38, -1.5]], '#fff', 0); }],
  swings: [[-2.4, -3, 2.4, 0.5], g => {
    shadow(g, 0.3, 0, 2.2, 0.4); for (const s of [-1, 1]) for (const d of [-0.42, 0.42]) { rod(g, [[s * 1.65 + d, 0.1], [s * 1.5, -2.5]], 0.28, INK); rod(g, [[s * 1.65 + d, 0.1], [s * 1.5, -2.5]], 0.17, WOOD); } rod(g, [[-1.75, -2.5], [1.75, -2.5]], 0.36, INK); rod(g, [[-1.75, -2.5], [1.75, -2.5]], 0.24, WOOD_L); for (const [x, c] of [[-0.65, '#f0394d'], [0.65, '#2f7bff']]) { for (const d of [-0.28, 0.28]) rod(g, [[x + d, -2.4], [x + d, -0.75]], 0.07, '#7f6a50'); box(g, x - 0.4, -0.85, 0.8, 0.2, c, 0.07); } }],
  trough: [[-1.8, -1.9, 1.8, 0.7], g => { shadow(g, 0.1, 0.1, 1.6, 0.4); box(g, -1.3, -0.5, 2.6, 0.7, '#a9b6c0', 0.09, 0.25); oval(g, 0, -0.48, 1.3, 0.34, '#dfe7ec', 0.08); oval(g, 0, -0.45, 1.08, 0.23, '#4fb9e4'); rod(g, [[-1.45, 0], [-1.45, -1.3], [-0.95, -1.3], [-0.95, -1]], 0.28, INK); rod(g, [[-1.45, 0], [-1.45, -1.3], [-0.95, -1.3], [-0.95, -1]], 0.17, '#e23b3b'); }],
  mulberry: [[-3.1, -6.3, 3.4, 0.9], g => { tree('#58a83a', [[-1.35, -0.4, 1.15], [1.35, -0.4, 1.15], [0, -0.7, 1.35], [-0.9, -1.8, 1.15], [0.95, -1.8, 1.1], [0, -2.6, 0.95]], 2)(g); for (const [x, y] of [[-1.8, -2.4], [-1, -3.2], [-0.2, -2.3], [0.6, -3.5], [1.5, -2.6], [1.1, -4.3], [-0.7, -4.4], [0.1, -4.9], [2, -2.2], [-1.7, -3.7]]) { oval(g, x, y, 0.19, 0.24, '#5b1f5e', 0.05); oval(g, x - 0.05, y - 0.07, 0.06, 0.07, '#b56ab8'); } box(g, -1.6, -0.35, 0.9, 0.5, WOOD_L, 0.07, 0.12); oval(g, -1.15, -0.38, 0.4, 0.16, '#5b1f5e', 0.05); }],
  shop: [[-4.6, -5.6, 5, 1], g => {
    shadow(g, 0.6, 0.05, 4.4, 0.75); box(g, 2.2, -1.7, 2, 1.7, '#8fb7c9', 0.09); roof(g, [[2.1, -1.55], [4.5, -1.55], [4.2, -2.4], [2.2, -2.4]], '#a9622f'); door(g, 3.3, -0.03, 0.75, 1.35, '#c9372c'); siding(g, -3.4, 0, 5.6, 2.2, '#6fa6c4', true); gable(g, -0.6, -2.1, 6.4, 2.1, '#6fa6c4', CREAM, () => { g.save(); g.translate(-0.6, -2.85); for (const s of [-1, 1]) { rod(g, [[-0.5 * s, 0.4], [0.5 * s, -0.4]], 0.26, INK); rod(g, [[-0.5 * s, 0.4], [0.5 * s, -0.4]], 0.15, s > 0 ? '#ffcf33' : '#e0352b'); } g.restore(); });
    poly(g, [[-3.95, -2], [-0.6, -4.3], [-0.6, -5.1], [-4.3, -2.6]], '#b9c7d2', 0.1); poly(g, [[2.75, -2], [-0.6, -4.3], [-0.6, -5.1], [3.1, -2.6]], '#dbe4ea', 0.1); box(g, -2.5, -1.75, 2.6, 1.75, '#4a3322', 0.09); box(g, -2.4, -0.35, 2.4, 0.33, '#dcd8cf', 0); wheel(g, -1.9, -0.6, 0.48, '#9fb0ba'); box(g, -1.2, -1, 0.8, 0.9, '#d8412f', 0.06); for (const y of [-0.8, -0.55]) rod(g, [[-1.1, y], [-0.5, y]], 0.06, '#ffd9c2'); box(g, 0.1, -1.75, 1.6, 1.75, '#fffaf0', 0.09); rod(g, [[0.2, -1.65], [1.6, -0.1]], 0.16, '#6fa6c4'); rod(g, [[1.6, -1.65], [0.2, -0.1]], 0.16, '#6fa6c4');
    for (const [x, c] of [[-4, '#e23b3b'], [-3.55, '#2f8fd0']]) { box(g, x, -0.65, 0.6, 1, c, 0.08, 0.1); rod(g, [[x + 0.05, -0.2], [x + 0.55, -0.2]], 0.07, tint(c, -0.3)); } wheel(g, 2.2, 0, 0.42, '#3a3a40'); wheel(g, 2.7, 0.12, 0.42, '#3a3a40'); }],
  barn: [[-4.3, -8, 5, 1], g => {
    const r = '#cf3b2f'; shadow(g, 0.6, 0.05, 4.4, 0.8); box(g, 2.6, -1.9, 1.8, 1.9, tint(r, -0.12), 0.09); roof(g, [[2.5, -1.7], [4.8, -1.4], [4.4, -2.5], [2.7, -3]], '#5b7ea6'); cube(g, 2.9, 0.05, 0.75, 0.55); cube(g, 3.5, 0.1, 0.75, 0.55); cube(g, 3.2, -0.45, 0.75, 0.55);
    poly(g, [[-3, 0], [-3, -2.3], [-2.1, -4.2], [0, -5.3], [2.1, -4.2], [3, -2.3], [3, 0]], r, 0.1); for (let x = -2.6; x < 2.9; x += 0.45) rod(g, [[x, -0.1], [x, -2.4 - (3 - Math.abs(x)) * 0.8]], 0.05, tint(r, -0.22)); for (const s of [-1, 1]) { const e = [[s * 3.3, -2.05], [s * 2.25, -4.35], [0, -5.55]]; rod(g, e, 0.62, INK); rod(g, e, 0.46, '#5b7ea6'); rod(g, [[s * 2.95, -2.15], [s * 2.02, -4.15], [0, -5.2]], 0.18, CREAM); }
    box(g, -1.1, -3.9, 2.2, 1.1, '#4a2a1a', 0.1); oval(g, 0, -2.95, 0.95, 0.42, '#f0c454', 0.07); rod(g, [[-1.1, -2.8], [1.1, -2.8]], 0.18, CREAM); box(g, -1.35, -2.15, 2.7, 2.15, '#4a2a1a', 0.1); oval(g, 0, -0.35, 1.1, 0.5, '#f0c454', 0.07); cube(g, -0.9, -0.6, 0.85, 0.6); cube(g, 0.1, -0.55, 0.85, 0.6);
    for (const s of [-1, 1]) { const x = s < 0 ? -2.65 : 1.35; box(g, x, -2.15, 1.3, 2.15, r, 0.09); box(g, x + 0.1, -2.05, 1.1, 1.95, null, 0.16, 0.02, CREAM); rod(g, [[x + 0.15, -2], [x + 1.15, -0.15]], 0.15, CREAM); rod(g, [[x + 1.15, -2], [x + 0.15, -0.15]], 0.15, CREAM); } g.save(); g.translate(0, -4.55); barnStar(g, 0.62); g.restore();
    box(g, -0.5, -6.6, 1, 0.95, r, 0.09); poly(g, [[-0.8, -6.5], [0.8, -6.5], [0, -7.3]], '#5b7ea6', 0.09); rod(g, [[0, -7.3], [0, -7.8]], 0.08, INK); wheel(g, -3.6, -0.05, 0.5, WOOD_L, '#6b3f1e'); }],
  bales: [[-2.8, -3.1, 2.8, 0.7], g => { shadow(g, 0.2, 0, 2.5, 0.45); bale(g, -0.85, 0, 0.8); bale(g, 0.8, 0.05, 0.8); bale(g, 0, -1.3, 0.8); cube(g, -2.4, 0.3, 0.95, 0.5); cube(g, 1.6, 0.35, 0.95, 0.5); }],
  windmill: [[-2.2, -9, 2.6, 0.6], g => {
    shadow(g, 0.4, 0, 1.7, 0.35); for (const s of [-1, 1]) { rod(g, [[s * 1.15, 0.1], [s * 0.18, -6.6]], 0.2, INK); rod(g, [[s * 1.15, 0.1], [s * 0.18, -6.6]], 0.11, '#c9d3dc'); } for (let i = 0; i < 6; i++) { const y = -i * 1.1, a = 1.15 + (y / 6.6) * 0.97, b = 1.15 + ((y - 1.1) / 6.6) * 0.97; rod(g, [[-a, y], [b, y - 1.1]], 0.07, '#8796a3'); rod(g, [[a, y], [-b, y - 1.1]], 0.07, '#8796a3'); }
    poly(g, [[0.2, -6.95], [2.3, -7.5], [2.3, -6.3]], '#e23b3b', 0.08); oval(g, 0, -6.9, 1.75, 1.75, 'rgba(235,244,250,.55)', 0.1); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; poly(g, [[Math.cos(a) * 0.35, -6.9 + Math.sin(a) * 0.35], [Math.cos(a - 0.15) * 1.7, -6.9 + Math.sin(a - 0.15) * 1.7], [Math.cos(a + 0.12) * 1.7, -6.9 + Math.sin(a + 0.12) * 1.7]], i % 2 ? '#e8edf0' : '#e23b3b', 0.04); } oval(g, 0, -6.9, 0.3, 0.3, '#ffcf33', 0.08); }],
  silos: [[-3.6, -7.6, 3.4, 0.7], g => {
    shadow(g, 0.6, 0.05, 3.2, 0.6); for (const [x, w, h, c] of [[1.6, 1.15, 3.9, '#ffcf33'], [-1.1, 1.75, 5, '#d8412f']]) { const y0 = x > 0 ? -1.1 : 0; if (x > 0) for (const d of [-0.9, 0, 0.9]) rod(g, [[x + d, 0.1], [x + d * 0.9, -1.3]], 0.16, '#c2451f'); if (x > 0) poly(g, [[x - w, y0], [x + w, y0], [x, -0.25]], '#b3c0ca', 0.09); box(g, x - w, y0 - h + 0.6, w * 2, h - 0.6, '#ccd7df', 0.1, 0.12); g.fillStyle = 'rgba(80,100,120,.28)'; g.fillRect(x + w * 0.35, y0 - h + 0.7, w * 0.6, h - 0.8); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x - w * 0.75, y0 - h + 0.7, w * 0.3, h - 0.8); for (let y = y0 - 0.45; y > y0 - h + 0.8; y -= 0.45) rod(g, [[x - w + 0.08, y], [x + w - 0.08, y]], 0.05, '#93a4b1'); box(g, x - w, y0 - h + 1.5, w * 2, 0.6, c, 0.07, 0.02); poly(g, [[x - w - 0.12, y0 - h + 0.65], [x + w + 0.12, y0 - h + 0.65], [x, y0 - h - 0.75]], '#e4ebf0', 0.1); poly(g, [[x, y0 - h - 0.75], [x + w + 0.12, y0 - h + 0.65], [x + w * 0.3, y0 - h + 0.65]], '#a9b8c4', 0); oval(g, x, y0 - h - 0.72, 0.24, 0.2, '#d8412f', 0.07); } door(g, -1.6, 0, 0.75, 1.3, '#d8412f'); }],
  watertank: [[-2.2, -5.6, 2.4, 0.7], g => { shadow(g, 0.4, 0, 1.9, 0.4); for (const x of [-1.2, 1.2]) { rod(g, [[x * 1.15, 0.1], [x * 0.85, -2.3]], 0.3, INK); rod(g, [[x * 1.15, 0.1], [x * 0.85, -2.3]], 0.19, WOOD); } rod(g, [[-1.2, -0.3], [1.05, -2.1]], 0.13, WOOD_D); rod(g, [[1.2, -0.3], [-1.05, -2.1]], 0.13, WOOD_D); box(g, -1.7, -2.5, 3.4, 0.28, WOOD_L, 0.08); box(g, -1.35, -4.3, 2.7, 1.85, WOOD, 0.1, 0.12); for (let x = -1; x < 1.3; x += 0.36) rod(g, [[x, -4.2], [x, -2.55]], 0.05, WOOD_D); for (const y of [-3.9, -2.9]) rod(g, [[-1.33, y], [1.33, y]], 0.1, '#4d5a63'); poly(g, [[-1.65, -4.2], [1.65, -4.2], [0, -5.4]], '#c9372c', 0.1); poly(g, [[0, -5.4], [1.65, -4.2], [0.5, -4.2]], '#a02a20', 0); }],
  pivot: [[-13.6, -3.6, 13.6, 0.8], g => { for (let i = 0; i < 4; i++) { const x = -13 + i * 6.5, arch = [[x, -2.2], [x + 1.6, -2.75], [x + 3.25, -2.95], [x + 4.9, -2.75], [x + 6.5, -2.2]]; rod(g, [[x, -1.9], [x + 6.5, -1.9]], 0.08, '#8fa0ad'); for (let k = 0; k < 8; k++) rod(g, [[x + k * 0.81, k % 2 ? -1.9 : -2.5], [x + (k + 1) * 0.81, k % 2 ? -2.5 : -1.9]], 0.06, '#8fa0ad'); rod(g, arch, 0.3, INK); rod(g, arch, 0.18, '#eef3f6'); for (const d of [1.3, 3.2, 5.2]) { rod(g, [[x + d, -1.9], [x + d, -1.1]], 0.06, '#3a3a40'); poly(g, [[x + d, -1.1], [x + d - 0.55, -0.1], [x + d + 0.55, -0.1]], 'rgba(220,245,255,.5)', 0); } } for (let i = 0; i < 5; i++) { const x = -13 + i * 6.5; for (const s of [-0.6, 0.6]) rod(g, [[x + s, -0.3], [x, -2.2]], 0.15, '#b9c7d2'); if (i) for (const s of [-0.6, 0.6]) wheel(g, x + s, -0.32, 0.36, '#9fb0ba'); } }],
  tractor: [[-2, -3.1, 2.2, 0.5], parked('tractor')], tractorRed: [[-2, -3.1, 2.2, 0.5], parked('tractorRed')], truck: [[-2.4, -2.8, 2.4, 0.5], parked('truck')],
  cow: [[-1.8, -2.7, 2.2, 0.4], cow('#2a272d', '#ffd21f')], cowBell: [[-1.8, -2.7, 2.2, 0.4], cow('#2a272d', null, '#e23b3b')], calf: [[-1.2, -2.3, 1.6, 0.4], calf('#ffd21f')], shadow: [[-1.2, -2.3, 1.6, 0.4], calf('#ffd21f')], sprout: [[-1.2, -2.3, 1.6, 0.4], calf('#7be06a')], stormy: [[-1.2, -2.3, 1.6, 0.4], calf('#79c4ff')], ryder: [[-1.4, -2.5, 1.5, 0.4], dog],
  tree0: [[-2.6, -5.5, 3, 0.8], tree('#63b53c', CROWN, 1.5)], tree1: [[-2.6, -3.9, 3, 0.8], tree('#7cc13f', ROUND, 1.1)], tree2: [[-2.6, -5.2, 3, 0.8], tree('#3f9a4a', TALL, 1.1)], bush: [[-1.2, -1.3, 1.2, 0.5], g => { shadow(g, 0.15, 0.05, 1.1, 0.3); bush(g, 0, 0.1, 0.8, '#58a83a'); }], bloom: [[-1.2, -1.3, 1.2, 0.5], g => { shadow(g, 0.15, 0.05, 1.1, 0.3); bush(g, 0, 0.1, 0.8, '#4f9a35', '#ff8fbf'); }],
};
for (const k in WHO) THINGS['who-' + k] = [[-1, -2.9, 1, 0.4], peg(WHO[k])];
for (const k in RIDES) for (const part of ['back', 'body']) THINGS[`${part}-${k}`] = [[-2.4, -3.5, 2.4, 0.3], g => { if (part === 'back') shadow(g, 0.1, 0, 2.2, 0.36); RIDES[k][part](g); }];

/* ---------- the spaces, the same six kinds as on the 3D board ---------- */
const MEDAL = { blue: ['#2473ff', '#1245c4', CREAM], rich: ['#2473ff', '#1245c4', CREAM], red: ['#f5354a', '#a30f2b', CREAM], event: ['#27bd5b', '#0f8a40', CREAM], bad: ['#5a2f96', '#331863', CREAM], loc: ['#ffe9bf', '#c97a10', '#ffc52e'] };
for (const type in MEDAL) THINGS[type] = [[-1.25, -1, 1.35, 1.35], g => {
  const [c, dark, rim] = MEDAL[type]; oval(g, 0.12, 0.38, 1.08, 0.88, 'rgba(45,25,5,.3)'); oval(g, 0, 0.22, 1, 0.8, dark, 0.08); oval(g, 0, 0, 1, 0.8, rim, 0.08); oval(g, 0, 0, 0.8, 0.64, c, 0.06, dark); g.save(); g.scale(1, TILT);
  if (type === 'blue') { oval(g, 0, 0, 0.57, 0.57, '#ffc52e', 0.07, '#b8730a'); rod(g, [[0, 0.42], [0, -0.2]], 0.08, '#9a5a08'); oval(g, 0, -0.34, 0.08, 0.13, '#9a5a08'); for (const y of [-0.17, 0.04, 0.25]) for (const s of [-1, 1]) oval(g, s * 0.13, y, 0.075, 0.13, '#9a5a08', 0, null, s * 0.55); }
  else if (type === 'rich') for (const [x, y] of [[-0.2, -0.17], [0.19, 0.15]]) { oval(g, x, y, 0.42, 0.42, '#ffc52e', 0.07, '#b8730a'); rod(g, [[x, y + 0.26], [x, y - 0.12]], 0.07, '#9a5a08'); oval(g, x, y - 0.2, 0.06, 0.1, '#9a5a08'); for (const q of [-0.07, 0.08]) for (const s of [-1, 1]) oval(g, x + s * 0.1, y + q, 0.055, 0.1, '#9a5a08', 0, null, s * 0.55); }
  else if (type === 'red') rod(g, [[-0.36, 0], [0.36, 0]], 0.32, '#fff');
  else if (type === 'event') { rod(g, [[0, -0.42], [0, 0.08]], 0.27, '#fff'); oval(g, 0, 0.46, 0.17, 0.17, '#fff'); }
  else if (type === 'bad') { poly(g, [[0.1, -0.05], [-0.22, 0.3], [-0.02, 0.3], [-0.12, 0.68], [0.3, 0.16], [0.08, 0.16], [0.24, -0.05]], '#ffc52e', 0); for (const [x, y, r] of [[-0.28, -0.14, 0.2], [0.28, -0.12, 0.19], [0, -0.3, 0.26], [0, -0.1, 0.18]]) oval(g, x, y, r, r, '#efeafc'); }
  else { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI + 0.3; rod(g, [[Math.cos(a) * 0.68, Math.sin(a) * 0.68], [-Math.cos(a) * 0.68, -Math.sin(a) * 0.68]], 0.12, '#a35f2c'); } oval(g, 0, 0, 0.36, 0.36, CREAM, 0.1, '#d98e12'); }
  g.restore();
}];

// Pictures of those things at one size, drawn the first time they are asked for.
function album(S) {
  const pics = new Map();
  return {
    S, drop: k => pics.delete(k),
    get(k, [[x0, y0, x1, y1], draw] = THINGS[k]) {
      if (!pics.has(k)) { const c = canvasOf((x1 - x0) * S, (y1 - y0) * S), g = pen(c); g.scale(S, S); g.translate(-x0, -y0); draw(g); pics.set(k, { c, x0, y0, w: c.width / S, h: c.height / S }); }
      return pics.get(k);
    },
    put(g, k, x, y, s = 1, thing) { const p = this.get(k, thing); g.drawImage(p.c, x + p.x0 * s, y + p.y0 * s, p.w * s, p.h * s); },
  };
}

/* ---------- the painted land ---------- */
const flat = p => { const [x, z] = world(...p); return [x, z * TILT]; };
const POND = [10.6, 25.4, 5.6, 3.7], WHEAT = [-22, -21.6, 15.4, 8.9]; // middle and size: the pond, and the round field under the long sprinkler
// A map seen from this high up needs a little more air round some things: moved right, moved down, size.
const NUDGE = { garage: [0, 2.8, 0.85], pool: [2.1, -0.2, 0.85], swings: [0, 0.5, 1], ryder: [0, 2.2, 1], barn: [0, 1.7, 0.82], bales: [-1, 1, 0.85] };
const FARMS = ['#8fc95a', '#a3cf5f', '#7dbb4e', '#c9b45f', '#b0d06a', '#6fae49', '#d6bd6a', '#93c356', '#a9805a'];
const signFont = s => `600 ${s}px Fredoka, system-ui, sans-serif`;
function makeLand(board) {
  const r = lcg(2024), spots = board.nodes.map(n => ({ n, x: flat([n.x, n.y])[0], y: flat([n.x, n.y])[1] })), Z = Object.fromEntries(Object.entries(zones(board)).map(([k, p]) => [k, p.map(flat)]));
  const reach = (p, m) => [Math.min(...p.map(q => q[0])) - m, Math.min(...p.map(q => q[1])) - m, Math.max(...p.map(q => q[0])) + m, Math.max(...p.map(q => q[1])) + m];
  // corners a little round, but never off the spaces
  const roads = board.roads.map(({ road, pts }) => {
    const p = pts.map(flat), line = new Path2D(); line.moveTo(...p[0]);
    for (let i = 1; i < p.length - 1; i++) { const cut = q => { const t = Math.min(0.42, 1.7 / Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); return [mix(p[i][0], q[0], t), mix(p[i][1], q[1], t)]; }; line.lineTo(...cut(p[i - 1])); line.quadraticCurveTo(...p[i], ...cut(p[i + 1])); }
    line.lineTo(...p.at(-1)); const stones = [];
    for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < l; d += road === 'walk' || road === 'pen' ? 0.3 : 0.55) { const o = (r() - 0.5) * 1.9; stones.push([mix(a[0], b[0], d / l) - ((b[1] - a[1]) / l) * o, mix(a[1], b[1], d / l) + ((b[0] - a[0]) / l) * o, 0.14 + r() * 0.2, r()]); } }
    return { road, line, stones, box: reach(p, 2.2) };
  }).sort((a, b) => 'fdwpt'.indexOf(a.road[0]) - 'fdwpt'.indexOf(b.road[0]));
  const pads = spots.filter(s => s.n.loc).map(s => ({ ...s, road: s.n.nb[0].road }));

  /* where trees, signs and the like may stand */
  const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const things = PLACES.map(p => { const [x, y] = flat(p.at), k = p.is === 'friend' ? 'who-' + p.kind : p.kind, [dx, dy, s] = NUDGE[k] || [0, p.is === 'prop' ? 1.4 : 0, 1]; return { x: x + dx, y: y + dy, b: THINGS[k][0].map(v => v * s), k, s, turn: Math.sin(p.ry || 0) < 0 && p.is !== 'prop' }; }), homes = things.filter(t => t.k !== 'pivot');
  const hits = (x, y, b, h, m = 0) => x + b[0] < h.x + h.b[2] + m && x + b[2] > h.x + h.b[0] - m && y + b[1] < h.y + h.b[3] + m && y + b[3] > h.y + h.b[1] - m;
  const oval2 = (x, y, [cx, cy, rx, ry], m) => ((x - cx) / (rx + m)) ** 2 + ((y - cy) / (ry + m)) ** 2 < 1;

  // Gates: over the first bit of the path they close, so the posts never stand in another road.
  const gates = spots.filter(s => s.n.gate).map(({ n, x, y }) => {
    const count = k => n.nb.filter(e => e.road === k).length, own = n.nb.filter(e => count(e.road) === 1), e = own.find(q => q.road === 'field' || q.road === 'truck') || own[0], o = e ? { x, y } : spots[n.nb[0].to], q = spots[(e || n.nb[1]).to], dx = q.x - o.x, dy = (q.y - o.y) / TILT, l = Math.hypot(dx, dy), t = e ? 0.52 : 0;
    return { x: mix(x, q.x, t), y: mix(y, q.y, t), ax: (-dy / l) * 1.75, ay: (dx / l) * 1.75 * TILT, b: [-2.4, -4.4, 2.4, 2] };
  });
  // The name of a place on a board beside its space, where it covers no other space and no building.
  const ruler = pen(canvasOf(1, 1)), signs = []; ruler.font = signFont(10);
  for (const s of pads.slice().sort((a, b) => a.y - b.y)) {
    const text = LOCS[s.n.loc].name, w = ruler.measureText(text).width * 0.09 + 0.8, b = [-w / 2 - 0.1, -1.95, w / 2 + 0.1, 0.1]; let best = null;
    for (const dy of [0.6, -0.4, 1.6, -1.4, 2.6, 3.3, -2.4, 4.2, -3.4]) for (const k of [1, -1, 0.5, -0.5, 0]) {
      const x = s.x + k * (w / 2 + 1.6), y = s.y + dy, on = (h, m) => Math.max(0, Math.min(x + b[2], h.x + h.b[2]) - Math.max(x + b[0], h.x + h.b[0])) * Math.max(0, Math.min(y + b[3], h.y + h.b[3]) - Math.max(y + b[1], h.y + h.b[1])) * m; // how much it would cover
      const bad = spots.reduce((t, q) => t + on({ x: q.x, y: q.y, b: q.n !== s.n ? [-1, -0.8, 1, 0.9] : s.n.loc === 'H' ? [-5.3, -4.4, 5.3, 1.4] /* the whole family stands here at the start */ : [-1.4, -1.2, 1.4, 1.4] }, 4), 0) + [...homes, ...signs, ...gates].reduce((t, h) => t + on(h, 4), 0) + Math.hypot(k, dy * 0.5) * 0.5; if (!best || bad < best.bad) best = { x, y, b, bad, text, w };
    }
    signs.push(best);
  }
  // Trees and bushes keep out of the fields and pens, and never stand in front of a space, a building or a name.
  const closed = [Z.field, Z.pen, Z.rl, Z.lotT, Z.shop, Z.lot, Z.year], growth = [];
  const grow = (k, n, tries) => { for (let i = 0; i < tries && n; i++) {
    const x = mix(LAND.x0 + 2, LAND.x1 - 2, r()), y = mix(LAND.y0 + 5, LAND.y1 - 1, r()), kind = typeof k === 'string' ? k : k[Math.floor(r() * k.length)], b = THINGS[kind][0], me = { x, y, b, k: kind, s: 0.85 + r() * 0.35, grown: true };
    if (closed.some(p => inPoly(x, y, p)) || oval2(x, y, POND, 2.5) || oval2(x, y, WHEAT, 1.5) || spots.some(s => hits(x, y, b, { x: s.x, y: s.y, b: [-1.7, -1.5, 1.7, 1.6] })) || [...homes, ...signs, ...gates].some(h => hits(x, y, b, h, 0.5)) || growth.some(h => Math.hypot(h.x - x, h.y - y) < (kind === 'bush' || kind === 'bloom' ? 2.2 : 3.4))) continue;
    growth.push(me); n--;
  } };
  grow(['tree0', 'tree1', 'tree2', 'tree0'], 60, 2500); grow(['bush', 'bloom', 'bush'], 46, 1500);
  const tall = [...things, ...growth, ...signs.map(s => ({ ...s, sign: true })), ...gates.map(g => ({ ...g, gate: true }))].sort((a, b) => a.y - b.y);

  const away = new Set(); // neighbors and animals who walk along with a player right now

  /* ground colors, dabbed on like paint */
  const dabs = Array.from({ length: 420 }, () => ({ x: mix(LAND.x0, LAND.x1, r()), y: mix(LAND.y0, LAND.y1, r()), rx: 2 + r() * 6, ry: 0.8 + r() * 1.8, a: (r() - 0.5) * 0.7, c: ['#8ed04e', '#6fb53c', '#9bd85a', '#66ab38', '#84c648'][Math.floor(r() * 5)] }));
  const tufts = Array.from({ length: 1500 }, () => [mix(LAND.x0, LAND.x1, r()), mix(LAND.y0, LAND.y1, r()), r()]).filter(([x, y]) => !closed.some(p => p !== Z.year && inPoly(x, y, p)) && !oval2(x, y, POND, 0.5) && !oval2(x, y, WHEAT, 0));
  const blots = ['pen', 'rl', 'lot', 'lotT', 'shop'].map(k => { const [x0, y0, x1, y1] = reach(Z[k], 0); return { k, box: [x0, y0, x1, y1], list: Array.from({ length: ((x1 - x0) * (y1 - y0)) / 4 }, () => [mix(x0, x1, r()), mix(y0, y1, r()), 0.5 + r() * 1.8, r()]) }; });
  const split = flat([303, 303])[0], [fx0, fy0, fx1, fy1] = reach(Z.field, 0);
  const inset = (p, d) => { const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length; return p.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy); return [x + ((cx - x) / l) * d, y + ((cy - y) / l) * d]; }); };
  const fences = [Z.pen, Z.rl, Z.year, Z.lot].map((p, i) => { const q = i === 3 ? p : inset(p, 2.6), line = [...q, q[0]], posts = []; for (let k = 1; k < line.length; k++) { const [a, b] = [line[k - 1], line[k]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.1)); for (let j = 0; j < n; j++) posts.push([mix(a[0], b[0], j / n), mix(a[1], b[1], j / n)]); }
    const open = ([x, y]) => spots.some(s => Math.hypot(s.x - x, s.y - y) < (s.n.loc ? 2.6 : 1.9)) || homes.some(h => hits(x, y, [-0.3, -1, 0.3, 0.1], h)), parts = [[]]; for (const q2 of [...posts, posts[0]]) if (!open(q2)) parts.at(-1).push(q2); else if (parts.at(-1).length) parts.push([]); // gaps where a road or a building is in the way
    return { parts: parts.filter(l => l.length > 1), box: reach(q, 1.6) }; });

  // Fields as far as you can see, all round the farm. Drawn straight on the screen too, so it always lines up with the painted part.
  const corner = (i, j) => { const f = lcg(Math.abs(i * 7919 + j * 104729) + 11); f(); return [i * 34 + (f() - 0.5) * 13, j * 22 + (f() - 0.5) * 8]; };
  function far(g, [x0, y0, x1, y1]) {
    for (let j = Math.floor(y0 / 22) - 1; j <= Math.ceil(y1 / 22); j++) for (let i = Math.floor(x0 / 34) - 1; i <= Math.ceil(x1 / 34); i++) {
      const p = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)], k = Math.abs(i * 5 + j * 3 + i * j) % FARMS.length; poly(g, p, FARMS[k], 0.9, '#5f9c3d');
      if (k % 3 === 2) for (let q = 0.12; q < 1; q += 0.11) rod(g, [[mix(p[0][0], p[1][0], q), mix(p[0][1], p[1][1], q) + 1], [mix(p[3][0], p[2][0], q), mix(p[3][1], p[2][1], q) - 1]], 0.5, tint(FARMS[k], -0.1));
    }
  }
  // Everything that never moves, for the part of the farm inside view = [left, top, right, bottom]. S = dots per unit: small pictures skip what nobody could see. signs: with the names of the places.
  function paint(g, view, art, S, signs) {
    const seen = b => b[0] < view[2] && b[2] > view[0] && b[1] < view[3] && b[3] > view[1], near = (x, y, m) => x > view[0] - m && x < view[2] + m && y > view[1] - m && y < view[3] + m, fine = S > 9;
    far(g, view); g.beginPath(); g.roundRect(LAND.x0 + 1, LAND.y0 + 1, LAND.x1 - LAND.x0 - 2, LAND.y1 - LAND.y0 - 2, 14); ink(g, '#7cc242', 0.9, '#5f9c3d'); g.save(); g.clip();
    g.globalAlpha = 0.45; for (const d of dabs) if (near(d.x, d.y, 8)) oval(g, d.x, d.y, d.rx, d.ry, d.c, 0, null, d.a); g.globalAlpha = 1; g.restore();
    poly(g, Z.con, '#93d458', 0); poly(g, Z.yard, '#93d458', 0); poly(g, Z.year, '#9bd662', 0);

    oval(g, ...WHEAT, '#e8c869', 0.5, '#b98f3a'); for (let k = 0.93; k > 0.05; k -= fine ? 0.055 : 0.11) oval(g, WHEAT[0], WHEAT[1], WHEAT[2] * k, WHEAT[3] * k, null, 0.16, '#cfa443');
    oval(g, POND[0], POND[1], POND[2] + 0.7, POND[3] + 0.6, '#c9a066', 0.12, '#8a6236'); oval(g, ...POND, '#2f93c9', 0.1, '#1b6d9b'); oval(g, POND[0] - 0.3, POND[1] - 0.2, POND[2] * 0.82, POND[3] * 0.78, '#4fb9e4'); oval(g, POND[0] - 1.6, POND[1] - 1, 2, 0.6, '#a6e6f8');
    for (const [x, y, s] of [[2.6, 1.4, 0.6], [3.4, 0.6, 0.45], [-3, 1.5, 0.5]]) { oval(g, POND[0] + x, POND[1] + y, s, s * 0.6, '#58b03c', 0.07, '#2f7a2c'); oval(g, POND[0] + x, POND[1] + y - 0.14, s * 0.3, s * 0.26, '#ff8fbf', 0.05, '#fff'); }

    /* bare ground */
    for (const { k, box: b, list } of blots) if (seen(b)) { const c = k === 'shop' ? '#cfc3ac' : k === 'lotT' ? '#c99a62' : '#d6a86c'; poly(g, Z[k], c, 0); g.save(); path(g, Z[k], true); g.clip(); for (const [x, y, q, v] of list) if (near(x, y, 3)) oval(g, x, y, q, q * 0.45, v < 0.4 && k !== 'shop' && k !== 'lotT' ? 'rgba(240,205,110,.55)' : v < 0.7 ? 'rgba(120,75,35,.16)' : 'rgba(255,240,205,.3)'); g.restore(); }

    /* the big field: cabbages on the left of the green path, corn on the right, in rows of dots */
    if (seen([fx0, fy0, fx1, fy1])) {
      poly(g, Z.field, '#94603a', 0); g.save(); path(g, inset(Z.field, 2), true); g.clip(); g.lineCap = 'butt';
      for (let x = fx0 + 0.9, i = 0; x < fx1; x += 1.7, i++) if (Math.abs(x - split) > 2.1 && near(x, view[1], 2)) {
        const row = [[x, fy0], [x, fy1]], corn = x > split; rod(g, row, 0.62, '#7a4a29'); g.lineCap = 'round';
        for (const [d, w, c, off, dx] of corn ? [[1.15, 0.92, '#2f8038', 0, 0], [1.15, 0.6, '#58b03c', 0.05, -0.1], [2.3, 0.3, '#ffd23f', 0.1, 0.1]] : [[1.3, 1.05, '#3f8f3a', 0, 0], [1.3, 0.78, '#7cc94a', 0.06, -0.06], [1.3, 0.36, '#d5f29a', 0.12, -0.1]]) { g.setLineDash([0.001, d]); g.lineDashOffset = i * 0.6 + off; rod(g, [[x + dx, fy0], [x + dx, fy1]], w, c); } // a dot of no length with round ends
        g.setLineDash([]); g.lineCap = 'butt';
      }
      g.restore(); g.lineCap = 'round';
    }
    if (fine) for (const [x, y, k] of tufts) if (near(x, y, 1)) { if (k < 0.12) { for (const [a, b] of [[-0.2, 0], [0.2, 0], [0, -0.16], [0, 0.16]]) oval(g, x + a, y + b, 0.13, 0.11, k < 0.05 ? '#ffd9ec' : '#fff8d6'); oval(g, x, y, 0.09, 0.08, '#ffc52e'); } else rod(g, [[x - 0.22, y - 0.34], [x, y], [x + 0.05, y - 0.5]], 0.09, k < 0.5 ? '#5a9f35' : '#a6de68'); }

    /* roads: dark rim, bright edge in the color of the road, then what it is made of. Layer by layer, so crossings melt together */
    const here = roads.filter(q => seen(q.box)), padsHere = pads.filter(p => near(p.x, p.y, 3)), BED = { walk: '#f0e2c0', pen: '#f0e2c0', drive: '#e9c48a', field: '#a5da6e', truck: '#d99a6c' }, DARK = { walk: '#cbb48a', pen: '#cbb48a', drive: '#c4935a', field: '#6fb245', truck: '#b06c42' };
    for (const [w, col, dy] of [[3.05, () => INK, 0.12], [2.75, q => tint(ROAD[q], -0.08), 0], [2.05, q => BED[q], 0]]) for (const kind of ['field', 'drive', 'walk', 'pen', 'truck']) {
      g.save(); g.translate(0, dy); g.lineWidth = w; g.strokeStyle = g.fillStyle = col(kind); for (const q of here) if (q.road === kind) g.stroke(q.line); for (const p of padsHere) if (p.road === kind) { g.beginPath(); g.ellipse(p.x, p.y, w / 2 + 0.42, w / 2 + 0.1, 0, 0, TAU); g.fill(); } g.restore();
    }
    if (fine) for (const q of here) { const slab = q.road === 'walk' || q.road === 'pen'; for (const [x, y, s, v] of q.stones) if (near(x, y, 1)) oval(g, x, y, slab ? s * 1.5 : s * 0.55, slab ? s : s * 0.4, v < 0.45 ? '#fffaf0' : v < 0.7 && !slab ? BED[q.road] : DARK[q.road], slab ? 0.05 : 0, '#b59a6c'); }

    for (const f of fences) if (seen(f.box)) { for (const [dy, w, c] of [[-0.05, 0.34, 'rgba(50,40,5,.2)'], [-0.5, 0.26, INK], [-0.5, 0.15, CREAM], [-0.98, 0.26, INK], [-0.98, 0.15, CREAM]]) for (const l of f.parts) rod(g, l.map(([x, y]) => [x, y + dy]), w, c); for (const [x, y] of f.parts.flat()) if (near(x, y, 2)) { rod(g, [[x, y], [x, y - 1.2]], 0.36, INK); rod(g, [[x, y], [x, y - 1.2]], 0.24, '#fffaf0'); } }
    for (const { n, x, y } of spots) if (near(x, y, 2)) art.put(g, n.type, x, y, n.loc ? 1.35 : 1);

    for (const t of tall) if (!away.has(t.k) && seen([t.x + t.b[0] * 1.2, t.y + t.b[1] * 1.2, t.x + t.b[2] * 1.2, t.y + t.b[3]])) {
      if (t.sign) { if (signs) { const w = t.w; shadow(g, t.x + 0.1, t.y, w * 0.4, 0.16); for (const s of [-1, 1]) rod(g, [[t.x + s * w * 0.32, t.y], [t.x + s * w * 0.32, t.y - 0.7]], 0.3, INK), rod(g, [[t.x + s * w * 0.32, t.y], [t.x + s * w * 0.32, t.y - 0.7]], 0.18, WOOD_D); box(g, t.x - w / 2, t.y - 1.85, w, 1.35, WOOD, 0.12, 0.14); rod(g, [[t.x - w / 2 + 0.2, t.y - 1.7], [t.x + w / 2 - 0.2, t.y - 1.7]], 0.1, WOOD_L); rod(g, [[t.x - w / 2 + 0.2, t.y - 0.74], [t.x + w / 2 - 0.2, t.y - 0.74]], 0.06, WOOD_D);
        g.save(); g.translate(t.x, t.y - 1.14); g.scale(0.09, 0.09); g.font = signFont(10); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 2.6; g.strokeStyle = INK; g.strokeText(t.text, 0, 0); g.fillStyle = CREAM; g.fillText(t.text, 0, 0); g.restore(); } }
      else if (t.gate) { const a = [t.x - t.ax, t.y - t.ay], b = [t.x + t.ax, t.y + t.ay], up = ([x, y], h) => [x, y - h], arch = [up(a, 2.9), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3.9], up(b, 2.9)]; for (const q of [a, b]) shadow(g, q[0], q[1], 0.5, 0.2); for (const [w, c] of [[0.24, INK], [0.13, '#e23b3b']]) { g.beginPath(); g.moveTo(...arch[0]); g.quadraticCurveTo(...arch[1], ...arch[2]); ink(g, null, w, c); } for (const p of [[a, up(a, 3)], [b, up(b, 3)], [up(a, 2.7), up(b, 2.7)]]) { rod(g, p, 0.46, INK); rod(g, p, 0.3, WOOD); } g.save(); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 2.85); barnStar(g, 0.42); g.restore(); }
      else if (t.grown) art.put(g, t.k, t.x, t.y, t.s);
      else { g.save(); g.translate(t.x, t.y); g.scale(t.turn ? -t.s : t.s, t.s); THINGS[t.k][1](g); g.restore(); }
    }
  }
  return { spots, things, away, far, paint };
}

/* ---------- the stage ---------- */
// Where a tag sits against its point, the same numbers as in farm/stage.js: ax, ay in percent of its own size, rx, ry in rem.
const OVER = { ax: -50, ay: -100, rx: 0, ry: 0 }, SIDES = [{ ax: -50, ay: 0, rx: 0, ry: 0.7 }, { ax: 0, ay: -50, rx: 0.8, ry: 0 }, { ax: -100, ay: -50, rx: -0.8, ry: 0 }, { ax: -50, ay: -100, rx: 0, ry: -0.7 }, { ax: 0, ay: 0, rx: 0.4, ry: 0.4 }, { ax: -100, ay: 0, rx: -0.4, ry: 0.4 }, { ax: 0, ay: -100, rx: 0.4, ry: -0.4 }, { ax: -100, ay: -100, rx: -0.4, ry: -0.4 }];
const PRICE = [[0, -3.7, -50, -100], [3.6, 0, 0, -50], [0, 3.6, -50, 0], [-3.6, 0, -100, -50]].map(([px, py, ax, ay]) => ({ px, py, ax, ay, rx: 0, ry: 0 })); // round a star on the whole-farm view
const breathe = () => new Promise(r => setTimeout(r)); // lets the page draw and answer taps between two pieces of work
const pause = ms => new Promise(r => setTimeout(r, FAST ? Math.min(ms, 20) : ms));
const TILE = WEAK ? 256 : 512, DISC = 1.15; // dots on a side of one piece of the close-up map; how big a player's token is

export async function createFlatStage({ canvas, host, labels, board, reduced = false }) {
  let g = canvas.getContext('2d', { alpha: false });
  if (!g) { const fresh = canvas.cloneNode(); canvas.replaceWith(fresh); canvas = fresh; g = canvas.getContext('2d', { alpha: false }); } // 3D was tried on this one, and a canvas never changes its kind
  labels.textContent = ''; // names a failed 3D try may have left
  await Promise.race([Promise.all([600, 700].map(w => document.fonts.load(w + ' 20px Fredoka'))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]); // the names are painted once, so they wait for the lettering
  const land = makeLand(board), spots = land.spots; await breathe();

  // The whole farm in one picture, for the whole-farm view and wherever the close-up is not painted yet.
  const whole = (() => { const S = clamp(innerWidth * Math.min(devicePixelRatio || 1, 2) * 1.5, 640, 1600) / (LAND.x1 - LAND.x0), c = canvasOf((LAND.x1 - LAND.x0) * S, (LAND.y1 - LAND.y0) * S), p = pen(c, { alpha: false }); p.setTransform(S, 0, 0, S, -LAND.x0 * S, -LAND.y0 * S); land.paint(p, [LAND.x0, LAND.y0, LAND.x1, LAND.y1], album(S), S, false); return c; })();
  await breathe();

  /* ----- names on the whole-farm view. Up close they stand on painted boards ----- */
  const tags = [], tag = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; labels.append(d); return d; };
  const names = spots.filter(s => s.n.loc).map(({ n, x, y }) => {
    const d = tag('fl', ''), a = document.createElement('span'), b = document.createElement('span'); d.dataset.k = n.loc; a.className = 'n'; b.className = 'c'; b.textContent = CODES[n.loc] || n.loc; d.append(a, b);
    const t = { el: d, x, y, ...SIDES[0], map: true, long: a, loc: n.loc }; tags.push(t); return t;
  });

  /* ----- stars ----- */
  const stars = new Map(), starText = (el, n) => { el.textContent = view === 'map' ? '20 ' : n > 1 ? '2 stars: 20 coins' : 'Star: 20 coins'; if (view === 'map') el.append(Object.assign(document.createElement('i'), { className: 'ic coin', style: 'vertical-align:-.15em' })); };
  let time = 0;
  function setStars(list) {
    for (const [loc, s] of stars) if (!list.some(w => w.loc === loc && w.value === s.value)) { s.t.el.remove(); tags.splice(tags.indexOf(s.t), 1); stars.delete(loc); remeasure(); }
    for (const w of list) if (!stars.has(w.loc)) {
      const { x, y, n } = spots[board.byKey[w.loc].id], t = { el: tag('fstar', ''), x, y: y - 5, ...OVER }; tags.push(t); starText(t.el, w.value);
      stars.set(w.loc, { t, value: w.value, born: time, node: n.id, x, y, up: 0 }); remeasure();
    }
  }

  /* ----- players: round wooden tokens with their picture, or the first letter of their name ----- */
  const pawns = new Map(); let active = null;
  const token = p => [[-1.35, -1.35, 1.45, 1.5], c => {
    oval(c, 0.1, 0.14, DISC, DISC, '#7a4620', 0.09); oval(c, 0, 0, DISC, DISC, '#dba263', 0.07); oval(c, 0, 0, DISC * 0.88, DISC * 0.88, p.color, 0.05); const R = DISC * 0.74; oval(c, 0, 0, R, R, tint(p.color, 0.25), 0.07, '#fff');
    if (p.pic) { c.save(); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip(); c.drawImage(p.pic, -R, -R, R * 2, R * 2); c.restore(); oval(c, 0, 0, R, R, null, 0.08, '#fff'); }
    else { c.font = '700 1.15px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 0.2; c.strokeStyle = INK; c.strokeText(p.name[0], 0, 0.07); c.fillStyle = '#fff'; c.fillText(p.name[0], 0, 0.07); }
    c.beginPath(); c.arc(0, 0, DISC * 0.95, 3.5, 4.5); ink(c, null, 0.09, 'rgba(255,255,255,.75)');
  }];
  function setPlayers(list) {
    for (const p of pawns.values()) { clearTimeout(p.moodT); for (const t of [p.t, p.dot]) { t.el.remove(); tags.splice(tags.indexOf(t), 1); } }
    pawns.clear(); active = null;
    for (const d of list) {
      const el = tag('ptag', d.name), face = tag('pdot', d.icon ? '' : d.name[0]); for (const e of [el, face]) e.style.setProperty('--c', d.color);
      if (d.icon) face.style.backgroundImage = `url(${d.icon})`; else face.style.cssText += 'display:grid;place-items:center;color:#fff;font-weight:700;font-size:1rem';
      const t = { el, x: 0, y: 0, ...OVER }, dot = { el: face, x: 0, y: 0, ...OVER, ay: -50, map: true }; tags.push(t, dot);
      const p = { id: d.id, name: d.name, color: d.color, pic: null, look: null, t, dot, node: null, x: 0, y: 0, tx: 0, ty: 0, side: 1, anim: null, ride: null, pal: null, dice: [], grip: 1, hold: 1, mood: null, moodAt: 0, pop: 0, jump: 0, crowd: false }; p.look = token(p); pawns.set(d.id, p); near?.drop('token' + d.id);
      if (d.icon) { const i = new Image(); i.onload = () => { p.pic = i; near?.drop('token' + d.id); wake(); }; i.src = d.icon; }
    }
  }
  const RANKS = [[-2.1, -0.4], [2.1, -0.4], [-4, -0.5], [4, -0.5], [-3.05, -2], [3.05, -2], [4.95, -2], [-4.95, -2]]; // left and right of the one in front, so the middle stays free for the dice and the name
  function layout(node) { // whoever's turn it is stands out front, everybody else on the space beside and behind
    const here = [...pawns.values()].filter(p => p.node === node), s = spots[node], lead = here.find(p => p.id === active), rest = here.filter(p => p !== lead); for (const p of here) p.crowd = here.length > 1;
    if (lead || rest.length % 2) { const p = lead || rest.shift(); p.tx = s.x; p.ty = s.y + (rest.length ? 0.4 : 0); }
    rest.forEach((p, i) => { p.tx = s.x + RANKS[i][0]; p.ty = s.y + RANKS[i][1]; });
    // On the whole-farm view the same crowd is a fan of round pictures, in rows with the active player on top. They stack upward, but down at Home, where the next places sit right above.
    const down = board.nodes[node].loc === 'H'; here.sort((a, b) => ((b === lead) - (a === lead)) * (down ? 1 : -1)).forEach((p, i, l) => { const c = W < H ? 3 : 4, row = Math.floor(i / c), m = Math.min(c, l.length - row * c); p.dot.rx = (i % c - (m - 1) / 2) * 1.5; p.dot.ry = (down ? row : -row) * 1.5; });
  }
  function place(id, node) { const p = pawns.get(id); if (!p) return; const old = p.node; p.node = node; if (old != null) layout(old); layout(node); p.x = p.tx; p.y = p.ty; p.anim = null; }
  const settle = p => { clearTimeout(p.moodT); p.mood = null; };
  const finish = p => { const a = p.anim; if (!a) return; p.anim = null; p.x = a.x1; p.y = a.y1; a.done(); };
  function moveTo(id, node, ms, fly) {
    const p = pawns.get(id); if (!p) return Promise.resolve();
    finish(p); const old = p.node; p.node = node; if (old != null) layout(old); layout(node);
    follow(); settle(p); if (Math.abs(p.tx - p.x) > 0.4) p.side = Math.sign(p.tx - p.x);
    if (FAST || reduced || !running) { p.x = p.tx; p.y = p.ty; return running ? pause(140) : Promise.resolve(); } // without motion still one space at a time, so the count can be followed
    return new Promise(done => { p.anim = { t: 0, dur: ms / 1000, x0: p.x, y0: p.y, x1: p.tx, y1: p.ty, fly, done }; });
  }
  function setGear(id, ride, pal) {
    const p = pawns.get(id); if (!p) return; if (p.ride !== ride) { p.ride = ride; p.pop = 1; settle(p); }
    if ((p.pal?.key ?? null) !== pal) p.pal = pal ? { key: pal, k: THINGS['who-' + pal] ? 'who-' + pal : pal, x: p.x - 2, y: p.y, side: 1, step: 0 } : null;
    const out = new Set([...pawns.values()].map(q => q.pal?.k)); // whoever comes along is not at home any more: that bit of the map is painted again
    for (const t of land.things) if (land.away.has(t.k) !== out.has(t.k)) { if (out.has(t.k)) land.away.add(t.k); else land.away.delete(t.k); for (const key of tiles.keys()) { const [i, j] = key.split(',').map(v => (v * TILE) / near.S), n = TILE / near.S; if (t.x + 3 > i && t.x - 3 < i + n && t.y + 1 > j && t.y - 4 < j + n) { spare.push(tiles.get(key)); tiles.delete(key); } } }
  }
  function setActive(id) { if (active !== id) soften(); active = id; for (const p of pawns.values()) { if (p.node != null) layout(p.node); p.t.el.classList.toggle('act', p.id === id); p.dot.el.style.zIndex = p.id === id ? 2 : ''; } free = false; remeasure(); }
  const moodMs = { cheer: 1900, sad: 1700, dizzy: 1700, wave: 1500 };
  function react(id, mood) { const p = pawns.get(id); if (!p || reduced) return; clearTimeout(p.moodT); p.mood = mood; p.moodAt = time; p.moodT = setTimeout(() => { settle(p); wake(); }, moodMs[mood] || 1500); }

  /* ----- dice: feed-crate dice that tumble over the player's head ----- */
  const side = (color, n) => [[-0.5, -0.5, 0.5, 0.5], c => {
    c.fillStyle = color; c.fillRect(-0.5, -0.5, 1, 1); for (const y of [-0.25, 0, 0.25]) rod(c, [[-0.5, y], [0.5, y]], 0.03, tint(color, -0.4)); c.lineWidth = 0.1; c.strokeStyle = tint(color, -0.3); c.strokeRect(-0.45, -0.45, 0.9, 0.9); c.lineWidth = 0.035; c.strokeStyle = INK; c.strokeRect(-0.48, -0.48, 0.96, 0.96);
    c.font = `700 ${n === 10 ? 0.62 : 0.76}px Fredoka, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 0.15; c.strokeStyle = INK; c.strokeText(n, 0, 0.05); c.fillStyle = '#fff6da'; c.fillText(n, 0, 0.05);
  }];
  const DIE = 1.5; // units on a side
  function showDice(id, list) {
    const p = pawns.get(id); if (!p) return; p.grip = p.hold = 1; const cols = W < H ? 2 : 4; // a phone held upright has room for two side by side
    p.dice = list.map((e, i) => ({ color: e.ally ? '#3fa99d' : i ? '#f09a2e' : '#e0543f', sides: e.sides, face: '?', value: null, size: e.ally ? 0.82 : 1, k: 0, ox: (i % cols - (Math.min(cols, list.length - i + i % cols) - 1) / 2) * 2.2, oy: (Math.ceil(list.length / cols) - 1 - Math.floor(i / cols)) * 2.1, next: 0, hit: 0, gone: 0, rx: 0, ry: i }));
  }
  async function hitDice(id, values, onHit) {
    const p = pawns.get(id); if (!p || !p.dice.length) { values.forEach((v, i) => onHit(i)); return; }
    for (let i = 0; i < 30 && !FAST && running && view !== 'map' && shot === 'hero' && Math.hypot(want.x - cam.x, want.y - cam.y) > 4; i++) await pause(50); // Roll was pressed early: let the camera arrive first
    if (pawns.get(id) !== p) return; settle(p);
    for (let i = 0; i < p.dice.length; i++) {
      const d = p.dice[i]; if (!p.ride && !reduced) p.jump = 1; wake(); await pause(p.ride ? 260 : 380); if (pawns.get(id) !== p || p.dice[i] !== d) return;
      d.value = d.face = values[i]; d.hit = 1; burst(id, 'wood', 9, top(p) + 0.8); onHit(i); if (i === p.dice.length - 1) p.hold = 0.8; wake(); await pause(i === p.dice.length - 1 ? 700 : 260); // the last hit pulls them together
    }
    if (pawns.get(id) !== p) return; p.dice.forEach(d => { d.gone = 0.001; }); p.hold = 0; wake(); await pause(240); if (pawns.get(id) === p) p.dice = []; wake();
  }
  function drawDie(d, x, y, S) { // a real turning cube, seen from the front: every face you can see is its picture, slanted
    const cy = Math.cos(d.ry), sy = Math.sin(d.ry), cx = Math.cos(d.rx), sx = Math.sin(d.rx), s = DIE * d.k, spin = (a, b, c) => { const X = a * cy + c * sy, Z = c * cy - a * sy; return [X, b * cx - Z * sx, b * sx + Z * cx]; };
    const pic = near.get(`die${d.color}${d.face}`, side(d.color, d.face)).c;
    for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]]]) {
      const N = spin(...n); if (N[2] < 0.02) continue; const U = spin(...u), V = spin(...v);
      g.save(); g.transform(U[0] * s, U[1] * s, V[0] * s, V[1] * s, x + (N[0] * s) / 2, y + (N[1] * s) / 2); g.drawImage(pic, -0.503, -0.503, 1.006, 1.006); const dark = clamp(0.42 - N[2] * 0.42 + N[0] * 0.12 + N[1] * 0.12, 0, 0.5); if (dark > 0.02) { g.fillStyle = `rgba(50,15,0,${dark.toFixed(2)})`; g.fillRect(-0.5, -0.5, 1, 1); } g.restore();
    }
  }

  /* ----- bits that fly: coins, confetti, splinters ----- */
  const KINDS = { coin: ['#ffcf3f', '#ffe27a'], bad: ['#f0394d', '#5a3a78', '#7d8894'], star: ['#ffcf3f', '#f0394d', '#2f7bff', '#ffffff', '#58b03c', '#ff8a2b'], good: ['#58b03c', '#ffffff', '#ffcf3f'], wood: ['#d9a066', '#b5763f', '#ffe2a8'] };
  let bits = [];
  function burst(id, kind = 'coin', n = 14, up = 1.8) { // up: how far over their feet
    const p = pawns.get(id); if (!p || reduced) return; const cols = KINDS[kind] || KINDS.good;
    for (let i = 0; i < (WEAK ? n / 2 : n); i++) { const a = Math.random() * TAU, s = 1.5 + Math.random() * 3; bits.push({ life: 1, coin: kind === 'coin', c: cols[i % cols.length], x: p.x, y: p.y + 0.02, h: up, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, vh: 5 + Math.random() * (kind === 'star' ? 8 : 5), r: Math.random() * 6 }); }
    bits = bits.slice(-220);
  }

  /* ----- a storm: it gets dark, rain, two soft flashes, then sun again ----- */
  let gale = null;
  function storm(ms = 2600) { calmDown(); if (!running) return Promise.resolve(); return new Promise(done => { gale = { t: 0, dur: (FAST ? 40 : ms) / 1000, done }; }); }
  function calmDown() { if (!gale) return; const { done } = gale; gale = null; done(); }
  function blow(dt) {
    const t = (gale.t += dt), k = ease(clamp(Math.min(t / 0.45, (gale.dur - t) / 0.6))), flash = reduced ? 0 : Math.max(...[0.85, 1.45].map(a => (t < a ? 0 : Math.min(1, (t - a) / 0.08) * Math.exp((a - t) * 6))));
    if (t >= gale.dur) { calmDown(); return; }
    g.setTransform(R, 0, 0, R, 0, 0); g.fillStyle = `rgba(24,34,62,${(k * 0.58).toFixed(3)})`; g.fillRect(0, 0, W, H);
    if (!reduced) { const n = WEAK ? 50 : 130, l = H * 0.09; g.beginPath(); for (let i = 0; i < n; i++) { const x = ((i * 0.618034) % 1) * (W + l) , y = ((i * 0.381966 + t * (1.5 + (i % 5) * 0.12)) % 1) * (H + l * 2) - l; g.moveTo(x, y); g.lineTo(x - l * 0.14, y + l * (0.6 + (i % 3) * 0.2)); } g.lineWidth = Math.max(1.2, H / 420); g.strokeStyle = `rgba(215,235,250,${(k * 0.6).toFixed(3)})`; g.stroke(); }
    if (flash > 0.02) { g.fillStyle = `rgba(255,255,255,${(flash * k * 0.5).toFixed(3)})`; g.fillRect(0, 0, W, H); }
  }

  /* ----- camera ----- */
  // shot: follow = over the board, hero = closer while they roll or win, star = a visit to a star. The whole-farm view wins over all of them.
  // It moves like something heavy: it starts soft and stops soft. pull says how hard. A change of shot eases it off, then it builds up again. z is how many dots a unit gets, as a logarithm, so closer and farther feel the same.
  let W = 0, H = 0, R = 1, rem = 16, view = 'follow', shot = 'follow', free = false, zoom = 1, last = 0, running = false, raf = 0, nap = 0, frameCb = null, pull = { go: 10, turn: 10 }, sign = false, calm = false, laid = false, heroId = null, target = null, base = 20, near = null;
  const cam = { x: 0, y: 0, z: 1 }, want = { ...cam }, vel = { x: 0, y: 0, z: 0 }, pad = { l: 0, r: 0, t: 0, b: 0 }, mapFit = { x: 0, y: 0, z: 1 };
  const mid = () => [(W + pad.l - pad.r) / 2, (H + pad.t - pad.b) / 2]; // cards float over the board, so the middle is the middle of the part you can see
  const roomW = () => Math.max(60, W - pad.l - pad.r), roomH = () => Math.max(60, H - pad.t - pad.b), bounds = [-69, -45, 67, 43];
  const remeasure = () => { for (const t of tags) t.w = 0; laid = false; }; // how big each tag is, read again when next shown
  function resize() {
    W = host.clientWidth; H = host.clientHeight; if (!W || !H) return;
    const cs = getComputedStyle(host), px = k => parseFloat(cs.getPropertyValue(k)) || 0; pad.l = px('--fl'); pad.r = px('--fr'); pad.t = px('--ft'); pad.b = px('--fb'); rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    R = Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2.4e6 / (W * H)))); const w = Math.round(W * R), h = Math.round(H * R); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    base = clamp(Math.min(roomW() / 14.5, roomH() / 9.5), 13, 38); const S = Math.round(base * R * 10) / 10; if (near?.S !== S) { near = album(S); tiles.clear(); } // a new size: everything close up is painted again
    const fit = Math.min(roomW() / (bounds[2] - bounds[0]), roomH() / (bounds[3] - bounds[1])); Object.assign(mapFit, { x: (bounds[0] + bounds[2]) / 2, y: (bounds[1] + bounds[3]) / 2, z: Math.log(fit) });
    for (const t of names) t.long.textContent = W < 340 ? CODES[t.loc] || t.loc : LOCS[t.loc].short; // twenty names do not fit on a music player
    for (const n of new Set([...pawns.values()].map(p => p.node))) if (n != null) layout(n); remeasure();
  }
  new ResizeObserver(() => { if (host.clientWidth !== W || host.clientHeight !== H) { resize(); wake(); } }).observe(host);
  const soften = () => { for (const k in pull) pull[k] = Math.min(pull[k], 3); };
  function setView(v) { if (view !== v) soften(); view = v; free = false; zoom = 1; labels.classList.toggle('far', v === 'map'); for (const s of stars.values()) starText(s.t.el, s.value); remeasure(); }
  function follow() { if (shot !== 'follow') { const go = pull.go; soften(); if (shot === 'hero' && heroId === active) pull.go = go; } shot = 'follow'; } // same player: keep hold of them, they are about to drive off
  function hero(id) { const p = pawns.get(id); if (!p || view === 'map') return; if (shot !== 'hero' || heroId !== id) soften(); shot = 'hero'; heroId = id; free = false; zoom = 1; }
  const top = p => (p.ride ? RIDES[p.ride].top : DISC * 2 + 0.15); // how high a player reaches
  const project = (x, y) => { const [mx, my] = mid(), s = Math.exp(cam.z), q = { x: (x - cam.x) * s + mx, y: (y - cam.y) * s + my }; return { ...q, on: Math.abs(q.x / W - 0.5) < 0.525 && Math.abs(q.y / H - 0.5) < 0.525 }; };
  function aim() {
    if (view === 'map') { if (!free) Object.assign(want, { x: mapFit.x, y: mapFit.y }); want.z = mapFit.z + Math.log(zoom); return; }
    const p = pawns.get(shot === 'hero' ? heroId : active); let s = base;
    if (shot === 'hero' && p) { const tall = top(p) + (p.dice.length ? 1 + DIE * 1.45 * (W < H ? Math.ceil(p.dice.length / 2) : 1) : 0.9), h = Math.max(tall, 5); s = Math.min(base * 1.3, roomH() / (h + 1.2)); want.x = p.tx; want.y = p.ty - h / 2 + 0.3; }
    else if (shot === 'star') { want.x = target.x; want.y = target.y - 2.6; }
    else if (!free && p) { want.x = p.x; want.y = p.y - 1.1; }
    if (sign) want.y -= Math.min(2.6 * rem, roomH() * 0.2) / s; // aim higher, so the player slides down from under the big sign
    const trip = reduced ? 0 : ease(clamp((Math.hypot(want.x - cam.x, want.y - cam.y) - 9) / 45)); want.z = Math.log(s * zoom) - trip * 0.75; // a long way goes up and over the trees
  }

  // drag to look around, pinch or scroll to zoom; the camera goes back to the player on the next move
  const ptrs = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, s = Math.exp(cam.z); p.x = e.clientX; p.y = e.clientY; wake();
    if (ptrs.size === 1) { if (!free) { free = true; follow(); want.x = cam.x; want.y = cam.y; } want.x = clamp(want.x - dx / s, bounds[0], bounds[2]); want.y = clamp(want.y - dy / s, bounds[1], bounds[3]); }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom = clamp(zoom * (d / pinch), 0.45, 2.2); pinch = d; }
  });
  const up = e => { ptrs.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.45, 2.2); wake(); }, { passive: false });

  /* ----- the map up close, painted in square pieces when the camera first gets there ----- */
  const tiles = new Map(), spare = [];
  function tile(i, j) {
    const S = near.S, c = spare.pop() || canvasOf(TILE, TILE), q = c.getContext('2d', { alpha: false }), x = i * TILE, y = j * TILE; q.lineCap = q.lineJoin = 'round';
    q.setTransform(S, 0, 0, S, -x, -y); land.paint(q, [x / S, y / S, (x + TILE) / S, (y + TILE) / S], near, S, true); tiles.set(i + ',' + j, c);
  }
  function ground(s, ox, oy, still) { // true when pieces are still missing
    const w = canvas.width, h = canvas.height, k = s / near.S, a = [-ox / s, -oy / s, (w - ox) / s, (h - oy) / s], size = TILE * k, list = [];
    if (k > 0.62) for (let j = Math.floor(-oy / size); j * size + oy < h; j++) for (let i = Math.floor(-ox / size); i * size + ox < w; i++) list.push([i, j, Math.hypot((i + 0.5) * size + ox - w / 2, (j + 0.5) * size + oy - h / 2)]);
    const need = list.filter(([i, j]) => !tiles.has(i + ',' + j)).sort((p, q) => p[2] - q[2]), t0 = performance.now(); let n = 0;
    while (n < need.length && !(n && (WEAK || performance.now() - t0 > 6))) { tile(need[n][0], need[n][1]); n++; } // middle first, and never so many that a frame gets lost
    if (!list.length || n < need.length) { // the small picture of everything, blown up or shrunk
      g.setTransform(s, 0, 0, s, ox, oy); if (a[0] < LAND.x0 || a[1] < LAND.y0 || a[2] > LAND.x1 || a[3] > LAND.y1) land.far(g, a);
      g.imageSmoothingQuality = WEAK && !still ? 'low' : 'high'; g.drawImage(whole, LAND.x0, LAND.y0, LAND.x1 - LAND.x0, LAND.y1 - LAND.y0);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const [i, j] of list) { const key = i + ',' + j, c = tiles.get(key); if (!c) continue; tiles.delete(key); tiles.set(key, c); const x = Math.round(i * size + ox), y = Math.round(j * size + oy); g.drawImage(c, x, y, Math.round((i + 1) * size + ox) - x, Math.round((j + 1) * size + oy) - y); }
    if (list.length) for (const [key, c] of tiles) { if (tiles.size <= list.length * 2 + 4) break; tiles.delete(key); if (spare.length < 4) spare.push(c); } // the ones not seen for longest go first
    return n < need.length;
  }

  /* ----- every frame ----- */
  let pulses = [], slowly = false;
  function stepPawn(p, dt) { // true while something about this player moves
    let hop = 0, turn = 0, busy = !!(p.anim || p.mood || p.dice.length || p.pop || p.jump);
    if (p.anim) { const a = p.anim; a.t += dt / a.dur; const t = Math.min(1, a.t), e = a.fly ? ease(t) : t; p.x = mix(a.x0, a.x1, e); p.y = mix(a.y0, a.y1, e); hop = a.fly ? Math.sin(Math.PI * t) * 7 : p.ride ? Math.abs(Math.sin(time * 22)) * 0.06 : Math.sin(Math.PI * t) * 0.75; turn = p.ride ? 0 : Math.sin(Math.PI * t) * 0.14 * p.side; if (a.t >= 1) finish(p); }
    else { const k = 1 - Math.exp(-9 * dt), dx = p.tx - p.x, dy = p.ty - p.y; if (Math.abs(dx) + Math.abs(dy) < 0.01 || reduced) { p.x = p.tx; p.y = p.ty; } else { p.x += dx * k; p.y += dy * k; busy = true; } }
    p.pop = Math.max(0, p.pop - dt * 2.4); p.jump = Math.max(0, p.jump - dt * 1.55);
    const m = time - p.moodAt; let squash = 1 + Math.sin(p.pop * Math.PI) * 0.16; if (p.jump) { const u = 1 - p.jump; hop += Math.sin(Math.PI * clamp((u - 0.25) / 0.7)) * 0.85; squash -= Math.sin(Math.PI * clamp(u / 0.3)) * 0.18; } // down first, then up against the die
    if (p.mood === 'cheer') { hop += Math.abs(Math.sin(m * 8)) * (p.ride ? 0.4 : 0.9); turn += Math.sin(m * 8) * 0.14; } else if (p.mood === 'sad') { turn += 0.2 * ease(clamp(m * 4)); squash *= 0.93; } else if (p.mood === 'dizzy') turn += Math.sin(m * 9) * 0.28; else if (p.mood === 'wave') turn += Math.sin(m * 11) * 0.16 * clamp(1.5 - m);
    Object.assign(p, { hop, turn, squash }); p.grip += (p.hold - p.grip) * (1 - Math.exp(-9 * dt));
    for (const d of p.dice) {
      d.hit = Math.max(0, d.hit - dt * 3.2); if (d.gone) d.gone = Math.min(1, d.gone + dt * 5); d.k = mix(d.k, d.size, 1 - Math.exp(-10 * dt)) * (1 - d.gone);
      if (d.value == null && !reduced) { d.next -= dt; if (d.next <= 0) { d.next = 0.075; d.face = 1 + Math.floor(Math.random() * d.sides); } d.ry += dt * 5.5; d.rx = Math.sin(time * 3) * 0.35 - 0.2; } else { d.ry = angle(d.ry) * Math.exp(-16 * dt); d.rx *= Math.exp(-16 * dt); }
    }
    if (p.pal) { const a = p.pal, tx = p.x - p.side * (p.ride ? 2.9 : 2.1), ty = p.y + 0.35, d = Math.hypot(tx - a.x, ty - a.y); if (d > 14 || reduced) { a.x = tx; a.y = ty; } else if (d > 0.03) { const k = 1 - Math.exp(-7 * dt); a.x += (tx - a.x) * k; a.y += (ty - a.y) * k; busy = true; } a.step = d > 0.4 ? a.step + dt * 14 : 0; if (d > 0.4) a.side = p.side; }
    const map = view === 'map', mine = p.id === active, high = top(p) + hop + 0.25; p.t.x = p.x; p.t.y = p.y - high; p.t.rx = p.t.ry = 0; p.t.hide = map ? !mine : mine ? shot === 'hero' && p.dice.length > 0 : shot === 'hero' || p.crowd; // names in a crowd would only cover each other
    if (map) { const s = p.anim ? p : spots[p.node] || p; p.dot.x = s.x; p.dot.y = s.y - hop; if (mine) { p.t.x = s.x; p.t.y = s.y - hop; p.t.rx = p.dot.rx; p.t.ry = p.dot.ry - 1; } }
    return busy;
  }
  function drawPawn(p) {
    const mine = p.id === active, ride = p.ride && (mine || !p.crowd || p.anim) ? RIDES[p.ride] : null, y = p.y - (ride ? p.hop - 0.4 : 0);
    oval(g, p.x, p.y, ride ? 2.3 : 1.15, ride ? 0.95 : 0.62, 'rgba(45,30,5,.22)'); if (mine) oval(g, p.x, p.y, ride ? 2.5 : 1.4, ride ? 1.1 : 0.85, null, 0.42, '#fff8dc'); oval(g, p.x, p.y, ride ? 2.5 : 1.4, ride ? 1.1 : 0.85, null, 0.2, p.color);
    if (p.pal && !(p.crowd && !mine)) { const a = p.pal; g.save(); g.translate(a.x, a.y - Math.abs(Math.sin(a.step)) * 0.25); g.scale(a.side, 1); near.put(g, a.k, 0, 0); g.restore(); }
    if (ride) { g.save(); g.translate(p.x, y); g.scale(p.side, 1); near.put(g, 'back-' + p.ride, 0, 0); g.restore(); }
    g.save(); g.translate(p.x + (ride ? ride.seat[0] * p.side : 0), ride ? y + ride.seat[1] : p.y - p.hop - DISC - 0.05); g.rotate(p.turn); g.scale(1, p.squash); near.put(g, 'token' + p.id, 0, 0, ride ? 0.8 : 1, p.look); g.restore();
    if (ride) { g.save(); g.translate(p.x, y); g.scale(p.side, 1); near.put(g, 'body-' + p.ride, 0, 0); g.restore(); }
  }
  function drawStar(s, map, dt) {
    const k = ease(clamp((time - s.born) * 1.6)), taken = !map && [...pawns.values()].some(p => p.node === s.node && !p.anim), to = taken ? 1 : 0; s.up = reduced ? to : s.up + (to - s.up) * (1 - Math.exp(-6 * dt)); if (Math.abs(to - s.up) < 0.01) s.up = to; // it moves over for whoever stands here, so it stays in the picture beside the dice
    const big = map ? 3.4 : target === spots[s.node] && shot === 'star' ? 1.7 : 1.35 - s.up * 0.25, x = s.x + s.up * 3.3, y = s.y - (map ? 2.4 : 2.9 - s.up * 1.4) - (1 - k) * 7 + (reduced ? 0 : Math.sin(time * 2.2) * 0.18);
    if (!map) { const a = g.createLinearGradient(0, s.y - 4.5, 0, s.y); a.addColorStop(0, 'rgba(255,240,160,0)'); a.addColorStop(1, `rgba(255,236,140,${(0.7 * k).toFixed(2)})`); poly(g, [[x - 1.6, s.y - 4.5], [x + 1.6, s.y - 4.5], [x + 1, s.y + 0.1], [x - 1, s.y + 0.1]], a, 0); }
    for (let i = 0; i < s.value; i++) { g.save(); g.translate(x + (s.value > 1 ? (i - 0.5) * big * 1.5 : 0), y); g.rotate(reduced ? 0 : Math.sin(time * 1.7 + i) * 0.14); near.put(g, 'star', 0, 0, big * k + 0.001, STAR); g.restore(); }
    s.t.x = x + (map ? s.t.px || 0 : 0); s.t.y = y + (map ? s.t.py ?? -3.7 : -big - 0.35); if (!map) Object.assign(s.t, OVER); return k < 1 || s.up !== to;
  }
  const STAR = [[-1.15, -1.15, 1.15, 1.1], c => barnStar(c, 1)];
  // Each name on the whole-farm view takes the side of its place where it covers the least.
  function lay() {
    const s = Math.exp(mapFit.z), [mx, my] = mid(), box = (x, y, rx, ry, m) => { const a = (x - mapFit.x) * s + mx + rx * rem, b = (y - mapFit.y) * s + my + ry * rem; return [a - m, b - m, a + m, b + m]; }, taken = [...stars.values()].map(q => box(q.x, q.y - 2.4, 0, 0, 3 * s));
    const pins = names.map(t => box(t.x, t.y, 0, 0, 1.6 * s)), p = pawns.get(active); for (const q of pawns.values()) taken.push(box(q.dot.x, q.dot.y, q.dot.rx, q.dot.ry, 0.8 * rem)); if (p) { const b = box(p.t.x, p.t.y, p.t.rx, p.t.ry, 0); taken.push([b[0] - p.t.w / 2, b[1] - p.t.h, b[0] + p.t.w / 2, b[1]]); }
    const over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const seat = (t, x, y, ways) => { // the way that hides the least, the first one if they are equal
      let best = null; const [px, py] = box(x, y, 0, 0, 0);
      ways.forEach((q, i) => { const l = clamp(px + (q.px || 0) * s + (t.w * q.ax) / 100 + q.rx * rem, 3, W - t.w - 3), u = py + (q.py || 0) * s + (t.h * q.ay) / 100 + q.ry * rem, b = [l, u, l + t.w, u + t.h], hid = taken.reduce((n, o) => n + over(b, o), 0), bad = hid * 3 + pins.reduce((n, o) => n + over(b, o), 0) + i * 0.6; if (!best || bad < best.bad) best = { bad, hid, b, q }; });
      Object.assign(t, best.q); return best;
    };
    for (const q of stars.values()) taken.push(seat(q.t, q.x, q.y - 2.4, PRICE).b);
    for (const t of names) { const { hid, b } = seat(t, t.x, t.y, SIDES); t.hide = hid > t.w * t.h * 0.3; if (!t.hide) taken.push(b); } // on a tiny map a name nobody can read is left out
    laid = true;
  }
  function wake() { if (nap) { clearTimeout(nap); nap = 0; last = performance.now() - 16; /* the nap itself is not part of the first step */ raf = requestAnimationFrame(frame); } }
  function frame(now) {
    if (!running) return; raf = nap = 0; const wait = calm ? (WEAK ? 120 : 48) : WEAK ? (slowly ? 78 : 31) : 0; if (now - last < wait) { raf = requestAnimationFrame(frame); return; }
    const dt = clamp((now - last) / 1000, 0.001, 0.1); last = now; if (!W || !H) resize(); if (!W || !H) { nap = setTimeout(wake, 250); return; }
    time += dt; let busy = false, dicing = false; for (const p of pawns.values()) { if (stepPawn(p, dt)) { if (p.dice.length && !p.jump && p.dice.every(d => d.value == null && d.k > 0.95 * d.size) && !p.mood && !p.anim) dicing = true; else busy = true; } }
    aim(); for (const k in pull) pull[k] = Math.min(10, pull[k] + dt * 3.5);
    const s0 = Math.exp(cam.z), off = Math.max(Math.abs(cam.x - want.x) * s0, Math.abs(cam.y - want.y) * s0, Math.abs(cam.z - want.z) * 200), rush = Math.max(Math.abs(vel.x) * s0, Math.abs(vel.y) * s0, Math.abs(vel.z) * 200);
    if (reduced || (off < 0.4 && rush < 4)) { Object.assign(cam, want); vel.x = vel.y = vel.z = 0; } else { busy = true; for (const k in cam) { const w = Math.max(0.2, k === 'z' ? pull.turn : pull.go), d = cam[k] - want[k], push = (vel[k] + w * d) * dt, e = Math.exp(-w * dt); cam[k] = want[k] + (d + push) * e; vel[k] = (vel[k] - w * push) * e; } }

    const map = view === 'map', s = Math.exp(cam.z) * R, [mx, my] = mid(), ox = Math.round(mx * R - cam.x * s), oy = Math.round(my * R - cam.y * s);
    if (ground(s, ox, oy, !busy)) busy = true;
    g.setTransform(s, 0, 0, s, ox, oy); g.lineCap = g.lineJoin = 'round';
    pulses = pulses.filter(q => { const k = (time - q.t) / 0.9; if (k >= 1) return false; const { x, y, n } = spots[q.node], r = (n.loc ? 1.35 : 1) * (1 + k * 1.1); g.globalAlpha = (1 - k) ** 1.5; oval(g, x, y, r, r * TILT, k < 0.35 ? 'rgba(255,248,205,.7)' : null, 0.3, '#fff3b0'); g.globalAlpha = 1; busy = true; return true; });
    for (const q of stars.values()) if (drawStar(q, map, dt)) busy = true;
    if (!map) {
      for (const p of [...pawns.values()].filter(q => q.node != null).sort((a, b) => (a.id === active) - (b.id === active) || a.y - b.y)) drawPawn(p);
      for (const p of pawns.values()) p.dice.forEach((d, i) => drawDie(d, p.x + d.ox * p.grip, p.y - top(p) - 1.15 - d.oy * p.grip - Math.sin(time * 2.6 + i) * 0.06 - Math.sin(d.hit * Math.PI) * 0.55));
    }
    if (bits.length) { busy = true; bits = bits.filter(b => { b.life -= dt * 0.75; b.vh -= 15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.vh * dt; if (b.h < 0.1 && b.vh < 0) { b.h = 0.1; b.vh *= -0.35; b.vx *= 0.6; b.vy *= 0.6; } if (b.life <= 0) return false;
      const k = Math.min(1, b.life * 3) * (map ? 3 : 1), a = Math.cos(b.r + time * 7); if (b.coin) oval(g, b.x, b.y - b.h, Math.max(0.05, Math.abs(a)) * 0.34 * k, 0.34 * k, b.c, 0.07, '#a86604'); else { g.save(); g.translate(b.x, b.y - b.h); g.rotate(b.r * 2 + time * 5); g.fillStyle = b.c; g.fillRect(-0.15 * k, -0.2 * k * a, 0.3 * k, 0.4 * k * a); g.restore(); } return true; }); }
    if (gale) { busy = true; blow(dt); }

    if (map && !laid) { for (const t of tags) { t.w ||= t.el.offsetWidth; t.h = t.el.offsetHeight; } lay(); }
    for (const t of tags) {
      const q = project(t.x, t.y); let css = 'translate3d(-999px,-999px,0)';
      if (q.on && !t.hide && (map || !t.map)) { t.w ||= t.el.offsetWidth; const x = q.x + (t.w * t.ax) / 100 + t.rx * rem; css = `translate3d(${(map ? clamp(x, 3, W - t.w - 3) : x).toFixed(1)}px,${(q.y + t.ry * rem).toFixed(1)}px,0) translateY(${t.ay}%)`; }
      if (css !== t.css) t.el.style.transform = t.css = css;
    }
    if (frameCb) frameCb();
    // Nothing moves: no more frames until something does. Four times a second it still looks whether the arrows have to go somewhere.
    slowly = dicing && !busy; if (busy || dicing) raf = requestAnimationFrame(frame); else { const doze = () => { nap = setTimeout(doze, 250); if (frameCb) frameCb(); }; nap = setTimeout(doze, 250); }
  }
  resize();

  const on = f => (...a) => { wake(); return f(...a); };
  return {
    setPlayers: on(setPlayers), place: on(place), moveTo: on(moveTo), setGear: on(setGear), setActive: on(setActive), setStars: on(setStars), setView: on(setView), burst: on(burst), resize: on(resize), hero: on(hero), react: on(react), showDice: on(showDice), hitDice, storm: on(storm),
    get view() { return view; },
    focus: on(() => { free = false; follow(); }),
    visitStar: on((loc, ms = 1700) => { // glide to the star at this place and stay there until focus() or hero()
      const s = stars.get(loc); target = spots[board.byKey[loc].id]; shot = 'star'; free = false; zoom = 1; soften(); if (s && time - s.born < 0.5) s.born = time + 0.7; // a new star drops in when the camera gets there
      return pause(ms);
    }),
    signUp: on(v => { sign = v; }),
    rest: on(v => { calm = v; }),
    count: on((id, n) => { const p = pawns.get(id), b = p?.t.el.querySelector('.cnt'); if (!p) return; if (n == null) b?.remove(); else if (b) b.textContent = n; else p.t.el.append(Object.assign(document.createElement('b'), { className: 'cnt', textContent: n })); p.t.w = 0; }),
    pulse: on(node => { if (!reduced) pulses.push({ node, t: time }); }),
    onFrame(cb) { frameCb = cb; },
    nodeScreen(id) { return project(spots[id].x, spots[id].y); },
    pawnScreen(id) { const p = pawns.get(id); return p ? project(p.x, p.y) : null; },
    // Just above the name tag, or above the token or roof while the tag is hidden.
    tagScreen(id) { const p = pawns.get(id); if (!p) return null; const s = project(p.t.x, p.t.y); return p.t.hide || !s.on ? s : { ...s, y: p.t.el.getBoundingClientRect().top - host.getBoundingClientRect().top }; },
    async warm() { resize(); const p = [...pawns.values()][0]; if (!p || !near) return; const S = near.S, n = [roomW(), roomH()].map(v => (v * R) / TILE / 2); for (let j = Math.floor((p.y * S) / TILE - n[1]); j <= (p.y * S) / TILE + n[1]; j++) for (let i = Math.floor((p.x * S) / TILE - n[0]); i <= (p.x * S) / TILE + n[0]; i++) if (!tiles.has(i + ',' + j)) { tile(i, j); await breathe(); } },
    // Start high over the whole farm, look a moment, then glide down to the first player.
    open: on(() => { calmDown(); resize(); follow(); Object.assign(cam, mapFit); vel.x = vel.y = vel.z = 0; pull.go = pull.turn = -2; }),
    start() { if (running) return; running = true; calm = sign = false; last = performance.now(); resize(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); clearTimeout(nap); raf = nap = 0; calmDown(); for (const p of pawns.values()) { finish(p); settle(p); p.dice = []; } },
    _debug: { pawns, cam, tiles },
  };
}
