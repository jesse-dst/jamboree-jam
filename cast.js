// The people. Each one is a sculpted head with a hand-painted face (drawn like the family picture) on a fully 3D, jointed body.
import { T, TAU, clamp, mix, ease, rng, shade, mat, sculpt, quality, lights, tube } from './toon.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const lin = hex => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
const sm = (a, b, x) => ease(clamp((x - a) / (b - a)));
const bump = (x, y, sx, sy = sx) => Math.exp(-(x * x) / (sx * sx) - (y * y) / (sy * sy));
const blend3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// Smooth curve through any list of number rows, t = 0..1.
const crv = (P, t) => {
  const n = P.length - 1, f = clamp(t) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u));
};
// Sheet of points: fn(u, v) -> [x, y, z, (texture u, v), (color)]. wrap joins the u edges, so a sheet becomes a tube. comb also notes which way v runs, for hair.
function grid(nu, nv, fn, { wrap = false, flip = false, comb = false } = {}) {
  const pos = [], uv = [], col = [], idx = [], W = nu + 1, far = (a, b) => (pos[a * 3] - pos[b * 3]) ** 2 + (pos[a * 3 + 1] - pos[b * 3 + 1]) ** 2 + (pos[a * 3 + 2] - pos[b * 3 + 2]) ** 2;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(wrap && i === nu ? 0 : i / nu, j / nv, i / nu); pos.push(q[0], q[1], q[2]); uv.push(q[3] ?? i / nu, q[4] ?? j / nv); if (q[5]) col.push(...q[5]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (comb && far(a, d) < far(b, c)) flip ? idx.push(a, c, d, a, d, b) : idx.push(a, d, c, a, b, d); else flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (col.length) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (wrap) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * W, b = a + nu, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
  if (comb) { const t = new Float32Array(pos.length); for (let i = 0; i < t.length; i += 3) { const j = Math.floor(i / 3 / W), a = i + (Math.min(j + 1, nv) - j) * W * 3, b = i + (Math.max(j - 1, 0) - j) * W * 3; V(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]).normalize().toArray(t, i); } g.setAttribute('comb', new T.BufferAttribute(t, 3)); }
  return g;
}

/* ---------- the head ---------- */
// Head shape in head units: chin at -1, crown at 1. Rows from under the jaw to the crown: [front y, back y, half width, front depth, back depth].
const EGG = [[-.8, -.62, .02, .02, .02], [-.93, -.66, .26, .44, .25], [-.985, -.64, .38, .63, .35], [-.93, -.58, .505, .735, .45], [-.78, -.5, .645, .775, .58], [-.58, -.38, .745, .785, .72], [-.34, -.22, .795, .79, .84], [-.08, -.02, .795, .8, .92], [.2, .2, .785, .81, .95], [.45, .45, .75, .79, .92], [.68, .68, .64, .68, .8], [.86, .86, .45, .48, .58], [.97, .97, .22, .24, .3], [1, 1, 0, 0, 0]];
const longer = (drop, ...w) => EGG.map(([a, b, x, f, k], i) => [a - drop * clamp(1.4 - i * .2), b, x * (w[i - 1] ?? 1), f, k]); // how much longer the chin is, then how wide the face is from the jaw up
const HEAD = {
  girl: EGG, man: longer(.01, 1.24, 1.2, 1.13, 1.05, 1, .97, .955, .95, .95, .96, .97), woman: longer(.02, 1, .97, .94, .94, .95, .965, .97, .975, .98, .99),
  teen: longer(.05, .96, .92, .87, .85, .865, .89, .91, .93, .95, .97, .99), round: longer(-.01, 1.03, 1.07, 1.1, 1.1, 1.075, 1.04, 1.015, 1, 1, 1), heart: longer(.0, .9, .86, .87, .92, .97, 1, 1.01, 1.01, 1.01, 1.01), kid: longer(-.04, 1.1, 1.15, 1.18, 1.16, 1.12, 1.07, 1.035, 1.015, 1.01, 1.02, 1.02),
};
// Sideways place on the face picture: half flat, half wrapped round, so eyes look right from the front and the side; it keeps growing behind the ears.
const paintX = (x, z) => Math.sign(x) * (mix(Math.abs(x), .8, sm(0, -.2, z)) * .68 + Math.abs(Math.atan2(x, z)) * .25);
function headPoint(look, a, t) {
  const F = look.face, [yF, yB, w, f, b] = crv(HEAD[look.head], t), s = Math.sin(a), c = Math.cos(a), e = 0.88, X = w * Math.sign(s) * Math.abs(s) ** e, c1 = Math.sign(c) * Math.abs(c) ** e;
  let x = X, y = mix(yB, yF, (1 + c) / 2), z = c1 * (c > 0 ? f : b); const px = paintX(x, z), q = Math.abs(px), k = sm(-0.05, 0.45, c);
  if (k > 0) {
    const N = F.nose, d = Math.hypot((q - F.ex) / (F.ew * 1.25), (y - F.ey) / (F.up * 1.35)), ball = Math.sqrt(Math.max(0, 1 - d * d));
    let o = -0.05 * bump(q - F.ex, y - F.ey - .02, .25, .2) + 0.075 * ball * (look.head === 'man' ? .85 : 1); // socket, then the eyeball in it
    const ny = y + F.nd; o += N * (0.115 * bump(px, ny + .34, .095, .085) + 0.03 * bump(px, ny + .16, .07, .17) + 0.035 * bump(q - .075, ny + .375, .05, .045)); // nose
    o += 0.05 * F.cheek * bump(q - .4, y + .36, .17, .15) + 0.035 * bump(px, y + .6, .26, .17) + 0.03 * bump(px, y + .9, .16, .1); // cheek apples, mouth, chin
    if (look.head === 'man') o += 0.04 * bump(q - .3, y - .13, .2, .06) + 0.02 * bump(px, y + .82, .4, .2);
    z += o * k; x += Math.sign(x) * 0.25 * k * 0.05 * bump(q - .5, y + .36, .2, .17);
  }
  return [x, y, z, px, y];
}
const headGeo = (look, q) => grid(q ? 30 : 46, q ? 24 : 36, (u, v) => { const s = u * 2 - 1; return headPoint(look, Math.PI * Math.sign(s) * Math.abs(s) ** 1.3, v); });

/* ---------- the painted face ---------- */
// Everything is drawn in head units with y up, on one sheet of tiles that the head's material layers together: skin, eye white, iris, lids and lashes, brow, mouth.
const fill = (g, c, path) => { g.beginPath(); path(g); g.fillStyle = c; g.fill(); };
const line = (g, c, w, path) => { g.beginPath(); path(g); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const glow = (g, x, y, rx, ry, hex, a, core = 0) => { g.save(); g.translate(x, y); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, core, 0, 0, 1); r.addColorStop(0, rgba(hex, a)); r.addColorStop(0.5, rgba(hex, a * 0.55)); r.addColorStop(1, rgba(hex, 0)); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); };

function paintSkin(g, L) {
  const F = L.face, S = L.skin, dark = L.skinDark, r = rng(4);
  g.fillStyle = S; g.fillRect(-1.4, -1.3, 2.8, 2.6);
  glow(g, 0, .42, .62, .42, L.skinLight, .7); glow(g, 0, -.8, .3, .2, L.skinLight, .5);
  for (const s of [-1, 1]) {
    const e = g.createLinearGradient(s * .55, 0, s * 1.2, 0); e.addColorStop(0, rgba(dark, 0)); e.addColorStop(.6, rgba(dark, .5)); e.addColorStop(1, rgba(dark, .25)); g.fillStyle = e; g.fillRect(s > 0 ? .55 : -1.4, -1.2, .85, 2.4);
    glow(g, s * .36, F.ey + .03, .34, .3, dark, .38); glow(g, s * .2, F.ey - .02, .14, .26, dark, .22);
    glow(g, s * .5, -.35, .3, .235, L.blush, F.blush, .1); glow(g, s * .46, -.27, .15, .08, L.skinLight, .35);
  }
  const j = g.createLinearGradient(0, -.82, 0, -1.02); j.addColorStop(0, rgba(dark, 0)); j.addColorStop(1, rgba(dark, .6)); g.fillStyle = j; g.fillRect(-1.4, -1.3, 2.8, .5);
  g.save(); g.translate(0, -F.nd); for (const s of [-1, 1]) glow(g, s * .1, -.27, .085, .2, dark, .3); // nose
  glow(g, 0, -.29, .055, .11, L.skinLight, .75); glow(g, 0, -.43, .13, .05, dark, .55);
  for (const s of [-1, 1]) line(g, rgba(L.line, F.wings ? .7 : .55), .015, p => { p.moveTo(s * .072, -.414); p.quadraticCurveTo(s * .05, -.4, s * .024, -.42); }); // nostrils: two small brush strokes, like the drawing
  if (F.wings) for (const s of [-1, 1]) line(g, rgba(L.line, .5), .014, p => { p.moveTo(s * .118, -.33); p.quadraticCurveTo(s * .152, -.395, s * .108, -.415); });
  g.restore();
  if (L.hat) { const c = g.createLinearGradient(0, .16, 0, .38); c.addColorStop(0, rgba(dark, 0)); c.addColorStop(1, rgba(dark, .6)); g.fillStyle = c; g.fillRect(-1.4, .16, 2.8, 1); } // shadow of the hat
  const on = scalp(L), edge = Array.from({ length: 31 }, (_, i) => { const p = on(deg(i * 6, HAIRLINE(i * 6)[0])); return [paintX(p[0], p[2]), p[1]]; }), root = shade(L.hair.c, .5); // shadow of the hair, then the scalp in hair color, so no skin shows between the locks
  const run = p => { for (let i = edge.length - 1; i > 0; i--) p.lineTo(-edge[i][0], edge[i][1]); edge.forEach(q => p.lineTo(...q)); }; const front = p => { for (let i = 13; i > -14; i--) p.lineTo(Math.sign(i) * edge[Math.abs(i)][0], edge[Math.abs(i)][1]); }; for (let w = .24; w > .04; w -= .025) line(g, rgba(shade(dark, .75), .065), w, front);
  for (const w of [.05, .035, .02]) line(g, rgba(root, .3), w, run); fill(g, root, p => { run(p); for (const x of [1.4, -1.4]) { if (x > 0) p.lineTo(x, edge.at(-1)[1]); p.lineTo(x, 1.3); } p.lineTo(-1.4, edge.at(-1)[1]); });
  if (F.beard) paintBeard(g, L); if (F.stubble) { glow(g, 0, -.8, .75, .45, shade(L.hair.c, .9), .42, .2); }
  if (F.freckles) for (let i = 0; i < 26; i++) { const x = (r() - .5) * .95; glow(g, x, -.27 - r() * .14 + Math.abs(x) * .06, .012 + r() * .008, .012 + r() * .006, L.line, .5, .3); }
}
// Short trimmed beard and moustache: thin at the cheek edge so the skin shows through, dense along the jaw, then hundreds of little hair strokes.
function paintBeard(g, L) {
  const c = shade(L.hair.c, .75), r = rng(21), top = x => { const q = Math.abs(x); return q > .36 ? -.5 - .15 * bump(q - .53, 0, .12) + .4 * ((q - .36) / .62) ** 2.1 + .55 * sm(.75, .88, q) : mix(-.455, -.5, q / .36) + .03 * bump(q - .14, 0, .1); };
  const edge = (p, o) => { for (let i = -38; i <= 38; i++) { const x = i * .025; p.lineTo(x, top(x) + o * mix(.25, 1, sm(.34, .5, Math.abs(x)))); } for (const s of [1, -1]) for (const [x, y] of s > 0 ? [[.965, -.42], [.9, -.62], [.84, -1.4]] : [[.84, -1.4], [.9, -.62], [.965, -.42]]) p.lineTo(s * x, y); p.closePath(); };
  for (const [o, a] of [[.035, .08], [.015, .14], [-.01, .2], [-.04, .24], [-.075, .28], [-.115, .34], [-.16, .4]]) fill(g, rgba(c, a), p => edge(p, o));
  glow(g, 0, -.86, .3, .15, shade(c, 1.7), .4); for (const s of [-1, 1]) line(g, rgba(c, .5), .07, p => { p.moveTo(s * .05, -.475); p.quadraticCurveTo(s * .3, -.485, s * .41, -.64); });
  for (let i = 0; i < 1500; i++) { const x = (r() - .5) * 1.8, t = top(x), y = t + .025 - r() ** 1.3 * (1.05 + t), lean = x * .05 + (r() - .5) * .02, l = .025 + r() * .03; line(g, rgba(shade(c, r() < .6 ? .5 : 2), .25 + r() * .3), .0055, p => { p.moveTo(x, y); p.quadraticCurveTo(x + lean * .3, y - l * .6, x + lean, y - l); }); }
}
// One eye, right-hand side; the other is a mirror copy. x points to the outer corner.
const LIDS = [ // up, lo: how far the lids open; tilt: outer corner; push: cheek lifting the lower lid
  { up: 1, lo: 1 }, { up: .4, lo: .92 }, { shut: 1 }, { up: .95, lo: .42, push: 1 }, { up: 1.2, lo: 1.12 }, { up: .8, lo: .95, tilt: -.055 }];
function lidPath(F, l) {
  const w = F.ew, up = F.up * l.up * 1.34, lo = F.lo * l.lo * 1.34, iy = -.02 - (l.tilt || 0) * .6, oy = F.tilt + (l.tilt || 0);
  return { w, up, lo, iy, oy, top: p => p.bezierCurveTo(-w * .86, up + iy * .3, w * .62, up * 1.02 + oy * .5, w, oy), low: p => p.bezierCurveTo(w * .82, -lo * .9 + oy, -w * .45, -lo * 1.08, -w, iy) };
}
function paintWhite(g, L, l) {
  if (l.shut) return; const P = lidPath(L.face, l), c = g.createLinearGradient(0, P.up * .75, 0, -P.lo * .75); c.addColorStop(0, '#d5d8e2'); c.addColorStop(.4, '#f8f8fb'); c.addColorStop(1, '#ffffff');
  fill(g, c, p => { p.moveTo(-P.w, P.iy); P.top(p); P.low(p); p.closePath(); });
  g.save(); g.globalCompositeOperation = 'source-atop'; glow(g, -P.w, P.iy, .07, .06, '#d98a7a', .5); g.restore();
}
function paintLids(g, L, l) {
  const F = L.face, w = F.ew, ink = L.lash, big = F.lashes;
  if (l.shut) { // closed: a soft lid with one bold curved lash line
    const y = -F.lo * .5; glow(g, 0, y + .1, w * 1.15, .15, L.skinDark, .4); glow(g, 0, y + .12, w * .7, .07, L.skinLight, .45);
    fill(g, ink, p => { p.moveTo(-w, y + .06); p.bezierCurveTo(-w * .6, y - .065, w * .55, y - .075, w * 1.12, y + .075); p.bezierCurveTo(w * .6, y - .13 * (big ? 1 : .8), -w * .6, y - .1, -w, y + .06); });
    if (big) for (const [x, h] of [[.5, -.05], [.78, -.025], [1, .012]]) fill(g, ink, p => { p.moveTo(w * x - .03, y - .045 + x * .03); p.quadraticCurveTo(w * x + .03, y - .06 + x * .03, w * x + .07, y - .045 + h); p.quadraticCurveTo(w * x + .03, y - .035, w * x + .005, y - .01 + x * .02); });
    line(g, rgba(L.line, .45), .012, p => { p.moveTo(-w * .7, y + .17); p.quadraticCurveTo(0, y + .235, w * .85, y + .17); }); return;
  }
  const P = lidPath(F, l), T1 = big ? .042 : .018;
  g.save(); g.beginPath(); g.moveTo(-w, P.iy); P.top(g); P.low(g); g.closePath(); g.clip(); // the lid's shadow on the eyeball
  line(g, 'rgba(40,25,50,.1)', .1, p => { p.moveTo(-w, P.iy); P.top(p); }); line(g, 'rgba(40,25,50,.24)', .045, p => { p.moveTo(-w, P.iy); P.top(p); }); g.restore();
  glow(g, 0, P.up * .8 + .035, w * 1.2, .08, L.skinDark, .55);
  fill(g, ink, p => { p.moveTo(-w - .004, P.iy - .008); P.top(p); p.lineTo(w + (big ? .055 : .012), P.oy + (big ? .03 : .005)); p.bezierCurveTo(w * .72, P.up * 1.02 + T1 * 1.6 + P.oy * .5, -w * .7, P.up + T1 * .9 + P.iy * .3, -w - .004, P.iy - .008); });
  if (big) for (const [t, dx, dy] of [[.86, .05, .05], [.96, .066, .02]]) { // lashes flick out at the corner
    const u = 1 - t, x = u ** 3 * -w + 3 * u * u * t * -w * .86 + 3 * u * t * t * w * .62 + t ** 3 * w, y = u ** 3 * P.iy + 3 * u * u * t * (P.up + P.iy * .3) + 3 * u * t * t * (P.up * 1.02 + P.oy * .5) + t ** 3 * P.oy + T1 * .5;
    fill(g, ink, p => { p.moveTo(x - .03, y); p.quadraticCurveTo(x + dx * .55, y + dy * .55, x + dx + .012, y + dy + .012); p.quadraticCurveTo(x + dx * .7, y + dy * .2, x + .03, y - .022); });
  }
  line(g, rgba(L.line, .34), .011, p => { p.moveTo(-w * .8, P.iy + P.up * .62 + .035); p.bezierCurveTo(-w * .5, P.up + .1, w * .45, P.up + .115, w * .98, P.oy + P.up * .42 + .06); }); // crease
  line(g, rgba(L.line, big ? .75 : .6), .012, p => { p.moveTo(w, P.oy); P.low(p); });
  if (l.push) { line(g, rgba(L.line, .5), .013, p => { p.moveTo(-w * .75, -P.lo - .045); p.quadraticCurveTo(0, -P.lo * .8 - .035, w * .85, -P.lo * .5 - .045); }); glow(g, 0, -P.lo - .06, w, .06, L.skinLight, .5); }
}
function paintIris(g, L, dizzy) {
  const R = .138, c = L.iris;
  if (dizzy) { fill(g, '#fff', p => p.arc(0, 0, R, 0, TAU)); line(g, shade(c, .8), .017, p => { for (let i = 0; i <= 60; i++) { const a = i * .3, r = i / 60 * R * .9; p.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }); return; }
  fill(g, shade(c, .3), p => p.arc(0, 0, R, 0, TAU));
  const q = g.createRadialGradient(0, -.03, .02, 0, 0, R); q.addColorStop(0, shade(c, .8)); q.addColorStop(.55, c); q.addColorStop(.82, shade(c, .8)); q.addColorStop(1, rgba(shade(c, .3), 0)); fill(g, q, p => p.arc(0, 0, R * .97, 0, TAU));
  const r = rng(8); for (let i = 0; i < 40; i++) { const a = r() * TAU, b = R * (.72 + r() * .2); line(g, rgba(shade(c, r() < .5 ? 1.55 : .5), .3), .004, p => { p.moveTo(Math.cos(a) * .055, Math.sin(a) * .055); p.lineTo(Math.cos(a) * b, Math.sin(a) * b); }); }
  g.save(); g.beginPath(); g.arc(0, 0, R * .93, 0, TAU); g.clip(); glow(g, 0, -.085, .1, .06, shade(c, 1.9), .85); const t = g.createLinearGradient(0, .12, 0, 0); t.addColorStop(0, 'rgba(10,5,5,.75)'); t.addColorStop(1, 'rgba(10,5,5,0)'); g.fillStyle = t; g.fillRect(-.2, 0, .4, .2); g.restore();
  fill(g, '#0c0706', p => p.arc(0, 0, R * .5, 0, TAU));
  glow(g, -.03, .043, .06, .06, '#ffffff', .5); fill(g, '#fff', p => p.ellipse(-.032, .045, .036, .032, .5, 0, TAU)); fill(g, 'rgba(255,255,255,.8)', p => p.arc(.045, -.045, .013, 0, TAU));
}
function paintBrow(g, L) { // x = 0 is the middle of the brow, outer end on the right
  const B = L.face.brow, w = B.w, h = B.th, a = B.arch, r = rng(6);
  const shape = p => { p.moveTo(-w, -h * .45); p.bezierCurveTo(-w * 1.02, h * .3, -w * .9, h * .62, -w * .72, h * .7); p.bezierCurveTo(-w * .2, a + h * .9, w * .45, a + h * .75, w, -a * .55); p.bezierCurveTo(w * .4, a - h * .15, -w * .2, a - h * .75, -w * .74, -h * .55); p.closePath(); };
  fill(g, rgba(B.c, .88), shape); g.save(); g.beginPath(); shape(g); g.clip();
  for (let i = 0; i < 46; i++) { const x = mix(-w, w, r()), y = (r() - .4) * h * 2 + a * .7 * (1 - (x / w) ** 2); line(g, rgba(shade(B.c, r() < .5 ? .6 : 1.35), .5), .007, p => { p.moveTo(x, y); p.lineTo(x + .05, y + .035 - x * .16); }); } g.restore();
}
// Mouth pictures: smile, big laugh, frown, "oh!", small closed smile, wobbly.
function paintMouth(g, L, kind) {
  const F = L.face, w = F.mw, y0 = F.my, lip = L.lip, ink = shade(L.line, .42), man = L.head === 'man';
  const open = (W, top, bot, corner, teeth, tongue) => {
    const up = p => { p.moveTo(-W, y0 + corner); p.bezierCurveTo(-W * .55, y0 + top * 1.2, W * .55, y0 + top * 1.2, W, y0 + corner); }, dn = p => p.bezierCurveTo(W * .72, y0 + bot * 1.18, -W * .72, y0 + bot * 1.18, -W, y0 + corner), all = p => { up(p); dn(p); p.closePath(); };
    // lips first, the opening on top of them
    if (!F.beard) glow(g, 0, y0 + bot - .075, W * .6, .05, L.skinDark, .75);
    fill(g, lip, p => { p.moveTo(-W * .93, y0 + corner - .012); p.bezierCurveTo(-W * .6, y0 + bot * 1.18 - .055, W * .6, y0 + bot * 1.18 - .055, W * .93, y0 + corner - .012); p.bezierCurveTo(W * .5, y0 + top, -W * .5, y0 + top, -W * .93, y0 + corner - .012); });
    fill(g, rgba(shade(lip, .92), .8), p => { p.moveTo(-W, y0 + corner); p.bezierCurveTo(-W * .5, y0 + top * 1.2 + .035, -W * .12, y0 + top * .85 + .05, 0, y0 + top * .85 + .032); p.bezierCurveTo(W * .12, y0 + top * .85 + .05, W * .5, y0 + top * 1.2 + .035, W, y0 + corner); p.bezierCurveTo(W * .55, y0 + top * 1.2, -W * .55, y0 + top * 1.2, -W, y0 + corner); });
    glow(g, 0, y0 + bot * .9 - .026, W * .4, .014, '#ffffff', .3);
    fill(g, '#4a1512', all); g.save(); g.beginPath(); all(g); g.clip();
    if (tongue) { glow(g, 0, y0 + bot * .95, W * .72, -bot * .5, '#e8604f', 1, .55); }
    const c = g.createLinearGradient(0, y0 + top, 0, y0 + top - teeth); c.addColorStop(0, '#e9e6ea'); c.addColorStop(.35, '#ffffff'); c.addColorStop(1, '#f6f1ee');
    fill(g, c, p => { p.moveTo(-W * .93, y0 + corner + .02); p.bezierCurveTo(-W * .55, y0 + top * 1.2 + .03, W * .55, y0 + top * 1.2 + .03, W * .93, y0 + corner + .02); p.bezierCurveTo(W * .66, y0 + top * 1.1 - teeth * 1.22, -W * .66, y0 + top * 1.1 - teeth * 1.22, -W * .93, y0 + corner + .02); });
    for (let i = -3; i <= 3; i++) line(g, 'rgba(120,90,95,.2)', .006, p => { const x = i * W * .2; p.moveTo(x, y0 + top + .03); p.lineTo(x * .98, y0 + top - teeth * .92); });
    line(g, 'rgba(50,10,15,.3)', .03, up); g.restore();
    line(g, ink, .02, up); line(g, rgba(ink, .8), .013, p => { p.moveTo(W, y0 + corner); dn(p); });
    for (const s of [-1, 1]) { fill(g, ink, p => p.arc(s * W, y0 + corner, .018, 0, TAU)); if (!man) line(g, rgba(L.line, .55), .013, p => { p.moveTo(s * (W + .02), y0 + corner + .035); p.quadraticCurveTo(s * (W + .04), y0 + corner + .005, s * (W + .022), y0 + corner - .03); }); }
  };
  if (kind === 0) man ? open(w, -.005, -.19, .06, .125, 0) : open(w, -.02, -.165, .045, .085, 1);
  if (kind === 1) open(w * 1.08, .0, -.27, .065, .09, 1);
  if (kind === 3) { const h = .13; if (!F.beard) glow(g, 0, y0 - .24, .12, .05, L.skinDark, .6); fill(g, lip, p => p.ellipse(0, y0 - .06, .115, h + .03, 0, 0, TAU)); fill(g, '#4a1512', p => p.ellipse(0, y0 - .06, .085, h, 0, 0, TAU)); g.save(); g.beginPath(); g.ellipse(0, y0 - .06, .085, h, 0, 0, TAU); g.clip(); glow(g, 0, y0 - .17, .09, .08, '#e8604f', 1, .5); fill(g, '#fff', p => p.roundRect(-.06, y0 + .035, .12, .05, .02)); g.restore(); }
  if (kind === 2 || kind === 4 || kind === 5) {
    const big = F.beard ? 1.45 : 1, W = w * (kind === 4 ? .8 : .62) * (F.beard ? 1.15 : 1), c = (kind === 4 ? .045 : -.045) * big, wob = kind === 5, mid = p => { p.moveTo(-W, y0 + c - .05); if (wob) { p.bezierCurveTo(-W * .6, y0 + .06, -W * .3, y0 - .1, 0, y0 - .04); p.bezierCurveTo(W * .3, y0 + .04, W * .6, y0 - .13, W, y0 - .03); } else p.quadraticCurveTo(0, y0 - c * 1.5 - .05, W, y0 + c - .05); };
    if (!F.beard) glow(g, 0, y0 - .165, W * .8, .045, L.skinDark, .7); line(g, F.beard ? shade(lip, 1.12) : lip, .05 * big, p => { p.moveTo(-W * .55, y0 - .075 - c * .3); p.quadraticCurveTo(0, y0 - c * 1.2 - .1, W * .55, y0 - .075 - c * .3); }); line(g, shade(lip, F.beard ? 1 : .85), .035 * big, p => { p.moveTo(-W * .5, y0 - .04 - c * .2); p.quadraticCurveTo(0, y0 - c * 1.1 - .035, W * .5, y0 - .04 - c * .2); });
    line(g, ink, .022 * big, mid); if (kind !== 5) for (const s of [-1, 1]) line(g, rgba(L.line, .55), .013, p => { p.moveTo(s * (W + .01), y0 + c - .02); p.quadraticCurveTo(s * (W + .035), y0 + c - .05, s * (W + .012), y0 + c - .085); });
  }
}
// How each feeling is put together: lid picture, mouth picture, brow lift, brow turn (inner end up is plus), iris size.
const FEEL = { happy: [0, 0, 0, 0, 1], joy: [3, 1, .05, 0, 1.06], sad: [5, 2, .035, .5, 1.05], wow: [4, 3, .1, .06, .82], dizzy: [4, 5, .07, .25, 1.4], neutral: [0, 4, -.015, 0, 1] };

function faceSheet(L, k) { // draws all tiles on one canvas; returns the texture and where each tile sits
  const F = L.face, tiles = [['skin', -1.35, -1.05, 2.7, 1.95, 270, paintSkin]];
  LIDS.forEach((l, i) => { tiles.push(['lid' + i, -.31, -.24, .67, .56, 440, g => paintLids(g, L, l)]); tiles.push(['white' + i, -.31, -.24, .67, .56, 300, g => paintWhite(g, L, l)]); });
  for (let i = 0; i < 6; i++) tiles.push(['mouth' + i, -.45, F.my - .37, .9, .54, 420, g => paintMouth(g, L, i)]);
  tiles.push(['iris0', -.16, -.16, .32, .32, 520, g => paintIris(g, L)], ['iris1', -.16, -.16, .32, .32, 300, g => paintIris(g, L, true)], ['brow', -.32, -.12, .64, .28, 440, paintBrow]);
  const W = Math.round(1240 * k), at = {}; let x = 0, y = 0, row = 0;
  const cells = tiles.map(t => ({ t, w: Math.ceil(t[3] * t[5] * k), h: Math.ceil(t[4] * t[5] * k) })).sort((a, b) => b.h - a.h);
  for (const c of cells) { if (x + c.w > W) { x = 0; y += row + 2; row = 0; } c.x = x; c.y = y; x += c.w + 2; row = Math.max(row, c.h); }
  const H = y + row, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  for (const { t: [name, x0, y0, w, h, , draw], ...c } of cells) { const sx = c.w / w, sy = c.h / h; g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip(); g.setTransform(sx, 0, 0, -sy, c.x - x0 * sx, c.y + (y0 + h) * sy); draw(g, L); g.restore(); at[name] = { r: new T.Vector4(c.x / W, 1 - (c.y + c.h) / H, c.w / W, c.h / H), b: new T.Vector4(x0, y0, w, h) }; }
  const map = new T.CanvasTexture(cv); map.premultiplyAlpha = true; map.anisotropy = 4; return { map, at };
}
const FACE_PARS = `varying vec2 vP; uniform sampler2D sheet; uniform vec4 skR, skB, liR, liB, whR, moR, moB, irR, irB, brR, brB, eyeP, browP; uniform float irisK; float wet;
vec4 tile(vec4 r, vec4 b, vec2 p){ vec2 u = (p - b.xy) / b.zw; vec4 t = texture2D(sheet, r.xy + clamp(u, 0.004, 0.996) * r.zw); vec2 e = min(u, 1.0 - u); return t * smoothstep(0.0, 0.045, min(e.x, e.y)); } // soft rim, so far away no neighbour tile shows as a line
void over(inout vec3 c, vec4 t){ c = c * (1.0 - t.a) + t.rgb; }`;
const FACE_MAP = `float sd = vP.x < 0.0 ? -1.0 : 1.0; vec2 q = vec2(abs(vP.x), vP.y); vec3 fc = texture2D(sheet, skR.xy + clamp((vP - skB.xy) / skB.zw, 0.004, 0.996) * skR.zw).rgb;
over(fc, tile(moR, moB, vP)); vec2 el = q - eyeP.xy; vec4 wh = tile(whR, liB, el); over(fc, wh); wet = wh.a;
vec4 ir = tile(irR, irB, (vP - vec2(sd * eyeP.x, eyeP.y) - eyeP.zw) / irisK); over(fc, ir * wh.a); over(fc, tile(liR, liB, el));
vec2 bl = q - browP.xy - vec2(0.0, browP.z); float cb = cos(browP.w), sb = sin(browP.w); over(fc, tile(brR, brB, vec2(cb * bl.x - sb * bl.y, sb * bl.x + cb * bl.y)));
diffuseColor.rgb = mix(pow((fc + 0.055) / 1.055, vec3(2.4)), fc / 12.92, step(fc, vec3(0.04045)));`;
// Skin glows warm where it turns from the light; the painted features stay as bright as they were drawn.
const WARM = k => `{ float li = dot(outgoingLight, vec3(0.34)) / max(dot(diffuseColor.rgb, vec3(0.34)), 0.001); vec3 sk = outgoingLight * mix(vec3(1.24, 0.93, 1.02), vec3(1.05, 0.98, 0.98), smoothstep(0.25, 1.1, li)); outgoingLight = ${k}; }\n#include <opaque_fragment>`;
function faceMaterial(L, k) {
  const F = L.face, { map, at } = faceSheet(L, k), base = mat('#ffffff', { rough: 0.62, rim: 0.26 }), m = base.clone(), U = { sheet: { value: map }, irisK: { value: 1 }, eyeP: { value: new T.Vector4(F.ex, F.ey, 0, 0) }, browP: { value: new T.Vector4(F.brow.x, F.brow.y, 0, F.brow.rot || 0) } };
  for (const [u, n] of [['sk', 'skin'], ['li', 'lid0'], ['mo', 'mouth0'], ['ir', 'iris0'], ['br', 'brow']]) { U[u + 'R'] = { value: at[n].r }; U[u + 'B'] = { value: at[n].b }; } U.whR = { value: at.white0.r };
  m.userData = {}; m.onBeforeCompile = s => {
    base.onBeforeCompile(s); Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FACE_PARS).replace('#include <map_fragment>', FACE_MAP).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, wet);').replace('#include <opaque_fragment>', WARM('mix(sk, diffuseColor.rgb * 1.02, 0.22 + 0.4 * wet)'));
  };
  m.customProgramCacheKey = () => 'castface';
  return { m, U, at, dispose() { map.dispose(); m.dispose(); } };
}

/* ---------- the body: one jointed mesh ---------- */
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'fingL', 'armR', 'foreR', 'handR', 'fingR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'tailL', 'midL', 'tipL', 'tailR', 'midR', 'tipR', 'lapL', 'lapR'];
const HANGS_ON = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', arm: 'chest', fore: 'arm', hand: 'fore', fing: 'hand', leg: 'hips', shin: 'leg', foot: 'shin', tail: 'head', mid: 'tail', tip: 'mid', lap: 'hips' }; // lap: the front of a shirt tail, which goes up with the thigh but never back with it
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const OUT = 0.95; // arms are modelled this far out from the body, so the sleeve is free of the shirt from the armpit on
// Collects every part (cloth, skin, hair, shoes, trim) with its color, joints, cloth weave and shine.
class Suit {
  pos = []; nor = []; col = []; uv = []; wea = []; si = []; sw = []; idx = [];
  // o: m matrix, c color or fn(x,y,z,nx,ny,nz) -> [r,g,b], w joint number or fn -> [[joint, weight]], weave [denim, knit, net, painted] or fn(i), shine 0..1
  add(g, { m, c, w = B.chest, weave = [0, 0, 0, 0], shine = 0.2 } = {}) {
    if (!g.index) { g = g.clone(); g.setIndex([...Array(g.attributes.position.count).keys()]); }
    const { position: p, normal: n, uv: u, color: k } = g.attributes, at = this.pos.length / 3, v = V(), q = V(), nm = new T.Matrix3(), one = typeof c === 'string' ? lin(c) : null, flip = m && m.determinant() < 0; if (m) nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); q.fromBufferAttribute(n, i); if (m) { v.applyMatrix4(m); q.applyMatrix3(nm).normalize(); }
      this.pos.push(v.x, v.y, v.z); this.nor.push(q.x, q.y, q.z); this.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      this.col.push(...(one || (c ? c(v.x, v.y, v.z, q.x, q.y, q.z, i) : k ? [k.getX(i), k.getY(i), k.getZ(i)] : [1, 1, 1]))); this.wea.push(...(typeof weave === 'function' ? weave(i) : weave), shine);
      const j = typeof w === 'number' ? [[w, 1]] : w(v.x, v.y, v.z, i).filter(a => a[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = j.reduce((a, b) => a + b[1], 0) || 1;
      for (let e = 0; e < 4; e++) { this.si.push(j[e]?.[0] ?? 0); this.sw.push((j[e]?.[1] ?? 0) / sum); }
    }
    const x = g.index.array; for (let i = 0; i < x.length; i += 3) this.idx.push(at + x[i], at + x[i + (flip ? 2 : 1)], at + x[i + (flip ? 1 : 2)]);
  }
  geometry() {
    const g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s)), n = this.pos.length / 3, w4 = new Float32Array(n * 4), shine = new Float32Array(n);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) w4[i * 4 + k] = this.wea[i * 5 + k]; shine[i] = this.wea[i * 5 + 4]; }
    f('position', this.pos, 3); f('normal', this.nor, 3); f('color', this.col, 3); f('uv', this.uv, 2); f('weave', w4, 4); f('shine', shine, 1); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.si, 4)); f('skinWeight', this.sw, 4); g.setIndex(this.idx); return g;
  }
}
// Three tiling weaves in one picture: denim, knit, hair strands.
let weaves = null;
const weavePic = () => weaves ||= (() => {
  const S = 256, d = new Uint8Array(S * S * 4), r = rng(12), N = Array.from({ length: S * S }, r), str = new Float32Array(S), n = (x, y) => N[((y + S) % S) * S + ((x + S) % S)];
  for (const [k, a] of [[8, .25], [21, .28], [47, .25], [96, .22]]) { const ph = Array.from({ length: k }, r); for (let x = 0; x < S; x++) { const f = x / S * k, i = Math.floor(f), u = ease(f - i); str[x] += a * mix(ph[i], ph[(i + 1) % k], u); } }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    d[i] = 255 * clamp(.5 + .3 * Math.sin((x + y) / S * TAU * 32) * (.4 + n(x >> 1, y >> 2)) + (n(x, y >> 2) - .5) * .35);
    d[i + 1] = 255 * clamp(.5 + (n(x, y) - .5) * .4 + (n(x >> 1, y >> 1) - .5) * .3 + .18 * Math.sin(x / S * TAU * 64));
    d[i + 2] = 255 * clamp(str[x] * 1.5 - .25); d[i + 3] = 255;
  }
  const t = new T.DataTexture(d, S, S); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
const BODY_V = 'attribute vec4 weave; attribute float shine; varying vec4 vWe; varying float vSh; varying vec3 vRP, vRN; varying vec2 vHU;\n';
const BODY_F = `varying vec4 vWe; varying float vSh; varying vec3 vRP, vRN; varying vec2 vHU; uniform sampler2D weaves, wear; uniform vec4 wearB; float wv;
vec3 toS(vec3 c){ return mix(1.055 * pow(max(c, 0.0), vec3(0.41667)) - 0.055, c * 12.92, step(c, vec3(0.0031308))); } vec3 toL(vec3 c){ return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, step(c, vec3(0.04045))); }`;
const BODY_COLOR = `#include <color_fragment>
{ float side = smoothstep(0.55, 0.8, abs(vRN.x)); vec4 a = mix(texture2D(weaves, vRP.xy * 2.6), texture2D(weaves, vRP.zy * 2.6), side);
  wv = vWe.x * (a.r - 0.5) * 0.7 + vWe.y * (a.g - 0.5) * 0.3; diffuseColor.rgb *= 1.0 + wv;
  if (vWe.z > 0.5) { vec2 h = vHU; h.x += 0.5 * mod(floor(h.y), 2.0); float net = smoothstep(0.24, 0.4, length(fract(h) - 0.5)); diffuseColor.rgb *= mix(mix(0.42, 1.45, net), 1.0, clamp(max(fwidth(vHU.x), fwidth(vHU.y)) * 2.0 - 0.3, 0.0, 1.0)); } // trucker cap net
  if (vWe.w > 1.5) { vec4 t = texture2D(wear, vHU); diffuseColor.rgb = toL(toS(diffuseColor.rgb) * (1.0 - t.a) + t.rgb); } else if (vWe.w > 0.01) { vec2 p = clamp((vRP.xy - wearB.xy) / wearB.zw, 0.0, 1.0); if (vRN.z < 0.0) p.x = 1.0 - p.x; p.x = p.x * 0.5 + (vRN.z < 0.0 ? 0.5 : 0.0); vec4 t = texture2D(wear, p) * vWe.w * smoothstep(0.06, 0.4, abs(vRN.z)); diffuseColor.rgb = toL(toS(diffuseColor.rgb) * (1.0 - t.a) + t.rgb); } }`;
function bodyMaterial(wear, box) {
  const base = mat('#ffffff', { rough: 0.8, rim: 0.5, vertex: true }), m = base.clone(); m.userData = {};
  m.onBeforeCompile = s => {
    base.onBeforeCompile(s); s.uniforms.weaves = { value: weavePic() }; s.uniforms.wear = { value: wear }; s.uniforms.wearB = { value: box };
    s.vertexShader = BODY_V + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWe = weave; vSh = shine; vRP = position; vRN = normal; vHU = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + BODY_F).replace('#include <color_fragment>', BODY_COLOR).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.18, vSh) - wv * 0.15;')
      .replace('#include <opaque_fragment>', WARM('vWe.w < -0.5 ? mix(sk - diffuseColor.rgb * rimV * vec3(0.3, 0.28, 0.24), diffuseColor.rgb * 1.02, 0.22) : mix(outgoingLight, diffuseColor.rgb, 0.12)'));
  };
  m.customProgramCacheKey = () => 'castbody'; return m;
}

/* ---------- hair ---------- */
// Hair is laid out with angles round the middle of the head: deg(turn from the face, height), in degrees. Every lock is a real ridge that laps over the next one and shines along its length.
const O = -.06, D = Math.PI / 180, { sin, cos, pow } = Math;
const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], deg = (th, ph) => [sin(th * D) * cos(ph * D), sin(ph * D), cos(th * D) * cos(ph * D)];
// Smooth line through [[t, a, b, ...], ...] with any spacing.
const track = keys => { const n = keys.length, m = keys.map((k, i) => { const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)]; return k.map((_, j) => (b[j] - a[j]) / (b[0] - a[0] || 1)); }); return t => { let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], h = b[0] - a[0], s = clamp((t - a[0]) / h), s2 = s * s, s3 = s2 * s; return a.slice(1).map((p, j) => p * (2 * s3 - 3 * s2 + 1) + b[j + 1] * (3 * s2 - 2 * s3) + h * (m[i][j + 1] * (s3 - 2 * s2 + s) + m[i + 1][j + 1] * (s3 - s2))); }; };
// Where hair starts to grow: height for each turn. Forehead, temple, over the ear, nape.
const HAIRLINE = track([[0, 47], [22, 45.5], [42, 38], [56, 27], [68, 14], [76, 4], [84, -5], [92, -11], [104, -21], [122, -35], [150, -48], [180, -52]]);
// Skin in any direction from the middle of the head, in head units, and any distance above it.
function scalp(L) {
  const R = Array.from({ length: 41 }, (_, i) => crv(HEAD[L.head], i / 40));
  return ([x, y, z], up = 0) => {
    const k = (1 + z / (Math.hypot(x, z) || 1)) / 2; let lo = 0.1, hi = 1.5;
    for (let n = 0; n < 12; n++) {
      const r = (lo + hi) / 2, Y = y * r + O; let a = 0, b = 40; while (b - a > 1) { const i = (a + b) >> 1; (mix(R[i][1], R[i][0], k) <= Y ? (a = i) : (b = i)); }
      const A = R[a], Q = R[b], ya = mix(A[1], A[0], k), t = clamp((Y - ya) / (mix(Q[1], Q[0], k) - ya || 1)), w = mix(A[2], Q[2], t) || 1e-4, d = (z > 0 ? mix(A[3], Q[3], t) : mix(A[4], Q[4], t)) || 1e-4;
      (Y < 1 && Y > -.95 && pow(Math.abs(x * r) / w, 2.27) + pow(Math.abs(z * r) / d, 2.27) < 1) ? (lo = r) : (hi = r);
    }
    const r = lo + up; return [x * r, y * r + O, z * r];
  };
}
const HAIR_LOOK = `#include <color_fragment>
float st = texture2D(weaves, vec2(vU.x + 0.01 * sin(vU.y * 7.0 + vU.x * 9.0), 0.5)).b, s2 = texture2D(weaves, vec2(vU.x * 0.27, 0.5)).b; diffuseColor.rgb *= (0.62 + st * 0.6) * (0.72 + s2 * 0.5);`;
const HAIR_SHINE = `#if NUM_DIR_LIGHTS > 0
{ vec3 l = directionalLights[0].direction, h = normalize(normalize(vViewPosition) + l); float th = dot(normalize(normalize(vT) + normal * (st - 0.6) * 0.35), h), nl = saturate(dot(normal, l) * 0.7 + 0.3), sp = sqrt(max(0.0, 1.0 - th * th));
  outgoingLight = outgoingLight * vec3(1.1, 1.0, 0.86) + diffuseColor.rgb * vec3(0.2, 0.065, 0.02) + (diffuseColor.rgb * 1.5 + vec3(0.07, 0.06, 0.05)) * (1.0 - 0.55 * diffuseColor.r) * (pow(sp, 60.0) * 0.75 + pow(sp, 12.0) * 0.16) * nl; }
#endif
#include <opaque_fragment>`;
let hairMat = null; // one for everybody; the weave numbers of hair hold the way it is combed
const hairMaterial = () => hairMat ||= (() => {
  const base = mat('#ffffff', { rough: .5, rim: .4, vertex: true, both: true }), m = base.clone();
  m.onBeforeCompile = s => {
    base.onBeforeCompile(s); s.uniforms.weaves = { value: weavePic() };
    s.vertexShader = 'attribute vec4 weave; varying vec2 vU; varying vec3 vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = uv; vT = normalMatrix * (skinMatrix * vec4(weave.xyz, 0.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU; varying vec3 vT; uniform sampler2D weaves;').replace('#include <color_fragment>', HAIR_LOOK).replace('#include <opaque_fragment>', HAIR_SHINE);
  };
  m.customProgramCacheKey = () => 'casthair'; return m;
})();
// Everything the hair styles need: places on the head, colors, and the comb.
function salon(suit, wig, L, J, q, M) {
  const H = L.hair, on = scalp(L), r = rng(L.seed || 7), hr = L.body.hr, y0 = L.body.chin + hr, n = q ? k => Math.max(3, Math.round(k * .62)) : k => k;
  const base = lin(H.c), root = lin(H.root || shade(H.c, .55)), tip = lin(H.tip || shade(H.c, 1.1)), light = lin(H.l || shade(H.c, 1.5)), tone = (t, k) => blend3(blend3(blend3(root, base, sm(0, .35, t)), tip, sm(.5, 1, t)), light, k * .55);
  // Sheet of hair: P(u, v) in head units with v along the locks; j joint number or fn(v, x, y) -> [[joint, weight]].
  const hair = (nu, nv, P, { wrap, flip, j = B.head, col, uv }) => { const g = grid(nu, nv, (u, v, raw) => { const p = P(u, v, raw); return [p[0], p[1], p[2], ...uv(raw, v), col(raw, v, p)]; }, { wrap, flip, comb: true }), t = g.attributes.comb; wig.add(g, { m: M, w: typeof j === 'number' ? j : (x, y, z, i) => j(Math.floor(i / (nu + 1)) / nv, x, y), weave: i => [t.getX(i), t.getY(i), t.getZ(i), 0] }); };
  // One combed clump: a flat, pointed ribbon along a path.
  function lock(pts, w, th, { j, a = 7, b = 10, k = r(), from = .5, mid = [0, 0, -.1] } = {}) {
    const seed = r(); hair(n(a), n(b), (u, v) => {
      const c = crv(pts, v), c1 = crv(pts, Math.min(1, v + .03)), c0 = crv(pts, Math.max(0, v - .03)), t = nrm(c1.map((x, i) => x - c0[i])), out = nrm([c[0] - mid[0], (c[1] - mid[1]) * .6, c[2] - mid[2]]), sd = nrm(crs(t, out)), up = crs(sd, t), g = (from + (1 - from) * sm(0, .35, v)) * pow(Math.max(0, 1 - pow(v, 2.8)), .75), A = -u * TAU, x = cos(A) * w * g, y = sin(A) * th * g * (1 - .3 * cos(A * 2));
      return c.map((p, i) => p + sd[i] * x + up[i] * y);
    }, { wrap: true, j, col: (u, v) => { const e = .5 - .5 * sin(u * TAU); return tone(v, k * .8).map(c => c * (.6 + .45 * e)); }, uv: (u, v) => [seed + Math.abs(u - .5) * .36, v * 1.2] });
  }
  // Hair on one side, combed from a line (starts) through ways to a tie, in locks that lap like shingles.
  function gather(s, T0, C, starts, ways, { vol, locks, steps, nv, lip = .06, edge = false }) {
    const N = q ? steps - 1 : steps, cut = [0]; for (let i = 0; i < locks; i++) cut.push(cut[i] + .75 + r() * .5); const all = cut[locks], shine = cut.map(() => r()), nu = locks * (N + 1) - 1;
    const cols = Array.from({ length: nu + 1 }, (_, i) => { const k = Math.floor(i / (N + 1)), f = (i % (N + 1)) / N, a = clamp(mix(cut[k] - (k ? .16 : 0), cut[k + 1], f) / all), h = f < .7 ? Math.sqrt(1 - (1 - f / .7) ** 2) : 1 - .4 * ((f - .7) / .3) ** 2, st = starts(a), P = [st]; ways.forEach((w, m) => { const g = (m + 1) / (ways.length + 1), d = nrm(st.map((v, x) => mix(v, T0[x], g))); P.push(nrm(w.map((v, x) => mix(v, d[x], pow(a, .75))))); }); P.push(T0); return { k, f, a, h, P }; });
    const at = raw => cols[Math.round(raw * nu)], nn = nrm([C[0], C[1] - O, C[2]]);
    hair(nu, n(nv), (u, t) => {
      const { a, h, P } = at(u), d = nrm(crv(P, t * .985)), fade = sm(0, .12, t) * (1 - .6 * sm(.75, 1, t)), roll = edge ? sm(0, .09, a) : 1, up = mix(-.03, lip + (vol - lip) * sm(0, .3, t) * (1 - .45 * sm(.55, 1, t)) + (h - .7) * .07 * fade, roll), p = on(d, up), e = sm(.72, 1, t);
      if (!e) return [p[0] * s, p[1], p[2]];
      const v = p.map((x, i) => x - C[i]), dn = v[0] * nn[0] + v[1] * nn[1] + v[2] * nn[2], g = nrm(v.map((x, i) => x - nn[i] * dn)), R = .075 + .012 * h, z = p.map((x, i) => mix(x, C[i] + g[i] * R - nn[i] * .02, e)); return [z[0] * s, z[1], z[2]];
    }, { flip: s > 0, col: (u, t) => { const { k, a, h } = at(u); return tone(.12 + t * .55, shine[k] * .55).map(v => v * (.42 + .62 * h) * (edge && a < .03 ? .85 : 1) * mix(.55, 1, sm(0, .07, t))); }, uv: (u, t) => { const { a, k } = at(u); return [a * locks * .21 + k * .13 + s, t * 1.6]; } });
  }
  // A full ponytail, plait or bun that starts at C and swings on three joints (side '' uses the left ones).
  function tail(C, d, { len, fat, kind, path, small }, side = 'L') {
    if (kind === 'bun') { const G = C.map((v, i) => v + d[i] * .13); return hair(n(20), n(14), (u, v) => { const a = u * TAU, b = (v - .5) * Math.PI, R = fat * (1 + .09 * cos(a * 2 + b * 7)); return [G[0] + cos(b) * sin(a) * R, G[1] + sin(b) * R * .92, G[2] + cos(b) * cos(a) * R]; }, { wrap: true, col: (u, v) => tone(.5, .3).map(c => c * (.7 + .3 * cos(u * TAU * 2 + (v - .5) * Math.PI * 7))), uv: (u, v) => [v * 1.5 + u, u * 2] }); }
    const plait = kind === 'plait', way = [C, ...path];
    const js = ['tail', 'mid', 'tip'].map((k, i) => { const p = crv(way, [.06, .36, .66][i]); J[k + side] = [p[0] * hr, y0 + p[1] * hr, p[2] * hr]; return B[k + side]; });
    const bend = v => { const a = sm(.2, .45, v), b = sm(.55, .8, v); return v < .06 ? [[B.head, 1 - v / .06], [js[0], v / .06]] : v < .6 ? [[js[0], 1 - a], [js[1], a]] : [[js[1], 1 - b], [js[2], b]]; };
    const wide = plait ? v => fat * (.5 + .34 * Math.abs(sin(v * Math.PI * 7.5))) * (1 - .4 * v) : v => fat * (.46 + .58 * sin(Math.PI * pow(clamp(v * .97), .72))) * pow(Math.max(0, 1 - pow(v, 5)), .6);
    const ax = v => { const c = crv(way, v), a = crv(way, Math.max(0, v - .02)), t = nrm(crv(way, Math.min(1, v + .02)).map((x, i) => x - a[i])), sd = nrm(crs(t, Math.abs(t[2]) > .9 ? [0, 1, 0] : [0, 0, 1])); return [c, sd, crs(sd, t)]; }, K = 6;
    hair(n(small ? 18 : 24), n(plait ? 34 : small ? 16 : 20), (u, v) => { const a = -u * TAU, [c, sd, up] = ax(v), g = wide(v) * (plait ? 1 : 1 + .15 * cos(a * K + v * 3) * sm(0, .2, v)), x = cos(a) * g, y = sin(a) * g * .8; return c.map((p, i) => p + sd[i] * x + up[i] * y); }, { wrap: true, j: bend, col: (u, v) => tone(.25 + v * .75, .3 + .3 * Math.abs(sin(Math.floor(u * K) * 12.99))).map(c => c * (plait ? .6 + .45 * Math.abs(sin(v * Math.PI * 7.5)) : .72 + .34 * cos(-u * TAU * K + v * 3))), uv: (u, v) => [u * 1.4, v * len * 1.4] });
    const nl = plait ? 0 : n(small ? 5 : 7); for (let i = 0; i < nl; i++) { // separate locks lying on the tail, with loose tips
      const a = i / nl * TAU + .4, R = fat * .72, s0 = .12 + r() * .25, e0 = Math.min(1, .86 + r() * .12), pts = [0, .35, .7, 1].map((t, m) => { const v = mix(s0, e0, t), [c, sd, up] = ax(v), g = m === 3 ? R * 1.15 : R * 1.3 * wide(v) / fat, y = m === 3 ? -.1 - r() * .1 : 0; return c.map((x, z) => x + sd[z] * cos(a) * g + up[z] * sin(a) * g * .8 + (z === 1 ? y : 0)); });
      lock(pts, fat * .42, fat * .2, { a: 6, b: 9, j: v => bend(mix(s0, e0, v)), mid: ax(.5)[0], from: .3 });
    }
    const x = crv(way, .045), a = crv(way, .025), t = nrm(crv(way, .065).map((v, i) => v - a[i])), b = nrm(crs(t, [0, .2, 1])), u2 = crs(b, t), ring = (at, dir, side1, up1, R) => suit.add(grid(n(16), n(7), (u, v) => { const A = u * TAU, Q = v * TAU, k = R + .036 * cos(Q); return at.map((p, i) => p + (side1[i] * cos(A) + up1[i] * sin(A)) * k + dir[i] * sin(Q) * .045); }, { wrap: true, flip: true }), { m: M, c: H.tie, w: B.head, weave: [0, 1, 0, 0] });
    ring(x, t, b, u2, .1);
  }
  return { L, H, J, on, r, q, n, tone, hair, lock, gather, tail, suit, wig, M };
}
const parting = (b, off = 0) => nrm([off * sin(b * D), sin(b * D), cos(b * D)]); // walks over the head from the forehead (46) to the back
const STYLES = {
  tied({ H, on, r, gather, lock, tail }) { // parted in the middle and pulled back to one tie, or to two high ones
    const two = H.ties === 2, tie = H.tieAt || (two ? [102, 40] : [180, -16]), vol = .115, T0 = deg(...tie), C = on(T0, .1), top = two ? 226 : 172 - tie[1];
    for (const s of [-1, 1]) {
      gather(s, T0, C, a => parting(mix(46, top, a)), two ? [deg(30, 46), deg(52, 41), deg(72, 40)] : [deg(27, 41), deg(48, 28), deg(66, 14), deg(86, 6 + Math.max(0, tie[1]) * .35), deg(124, mix(4, tie[1], .45))], { vol, locks: 7, steps: 4, nv: 20, edge: true });
      gather(s, T0, C, two ? track([[0, 47, 40], [.15, 60, 27], [.3, 74, 12], [.45, 95, 2], [.62, 114, -22], [.82, 148, -44], [1, 180, -51]].map(([t, a, b]) => [t, ...deg(a, b)])) : a => { const th = mix(64, 180, a); return deg(th, HAIRLINE(th)[0] + 3 + (1 - a) * 5); }, [], { vol: vol * .6, locks: 5, steps: 4, nv: 9, lip: 0 });
      for (let i = 0; i < (H.wisps || 0); i++) { const a = 63 + i * 6; lock([deg(a - 4, 37), deg(a + 2, 15 - i * 4), deg(a + 5, -4 - i * 3), deg(a + 2, -20 - i * 4), deg(a - 6 + r() * 4, -29 - i * 3)].map((d, m) => on([d[0] * s, d[1], d[2]], [.02, .085, .075, .06, .1][m])), .045 - i * .012, .02, { a: 5, b: 10, k: .7, from: .12 }); }
      if (two) tail([C[0] * s, C[1], C[2]], nrm([T0[0] * s, T0[1] + .25, T0[2]]), { ...H.tail, small: true, path: H.tail.path.map(p => [p[0] * s, p[1], p[2]]) }, s > 0 ? 'L' : 'R');
    }
    if (!two) tail(C, T0, H.tail);
  },
  loose({ H, J, L, on, q, n, tone, hair }) { // long hair from a side part, falling in big waves; every clump is its own strip with a pointed end
    const off = H.part ?? .32, len = H.len ?? 1.6, vol = H.vol ?? .15, wave = H.wave ?? .085, bob = len < 1, wob = i => sin(i * 12.9898) * .5 + .5, hr = L.body.hr, y0 = L.body.chin + hr;
    // A whole clump swings as one piece. m = 0 beside the face, 1 at the back: front clumps go behind a raised arm (the mid joints), clumps at the back move with both sides.
    const hang = (s, m) => (_, x, y) => { const w = .9 * sm(y0 - .15 * hr, y0 - .8 * hr, y), f = 1 - sm(.1, .5, m), b = .5 * sm(.5, 1, m), [me, other] = s > 0 ? 'LR' : 'RL'; return [[B.head, 1 - w], [B['mid' + me], w * f], [B['tail' + me], w * (1 - f) * (1 - b)], [B['tail' + other], w * (1 - f) * b]]; };
    for (const s of [-1, 1]) {
      const big = s * off < 0, F = big ? [deg(-4, 49), deg(19, 47.5), deg(43, 38), deg(61, 17)] : [deg(30, 45), deg(45, 37.5), deg(57, 25), deg(66, 7)], fall = a => mix(big ? 63 : 67, big ? 188 : 178, pow(a, .95));
      const strand = a => { const st = parting(mix(46, 150, a), off), e = deg(fall(a), -6), E = [e[0] * s, e[1], e[2]]; return [st, ...F.map((d, m) => { const g = (m + 1) / 5, x = nrm(st.map((c, z) => mix(c, E[z], g))), v = [d[0] * s, d[1], d[2]]; return nrm(v.map((c, z) => mix(c, x[z], pow(a, .55)))); }), E]; };
      const layer = (N, nu, nv, lift, dim, l0, count = N) => { for (let i = 0; i < count; i++) {
        const id = i + (s + 1) * 20 + N, half = .5 / N, mid = (i + .5) / N, l = l0 * (.9 + .16 * wob(id * 3)), ph = mid * 2.6 + wob(id) * .7 + (s > 0 ? .9 : 0), cols = Array.from({ length: nu + 1 }, (_, c) => strand(clamp(mid + (c / nu * 2 - 1) * half * 1.35))), fwd = mid < .4 ? -1 : 1, glow = dim < 1 ? .3 : .1 + 1.1 * wob(id * 7) ** 1.5, m0 = on(nrm(crv(strand(mid), 1)), vol + lift), Rm = Math.hypot(m0[0], m0[2]), split = .46;
        hair(nu, nv, (u, t) => {
          const c = Math.round(u * nu), x = u * 2 - 1, rough = (pow(Math.max(0, 1 - x * x), .6) - .72) * .09 + .012 * cos(x * 9), edge = i ? 1 : sm(-1.1, .7, x);
          if (t <= split) { const k = t / split, d = nrm(crv(cols[c], k)); return on(d, (L.hat ? sm(.5, .15, d[1]) : 1) * mix(-.02, .05 + (vol + lift - .05) * sm(0, .45, k) + rough * sm(.05, .4, k), edge)); }
          const k = (t - split) / (1 - split), p = on(nrm(crv(cols[c], 1)), mix(0, vol + lift + rough, edge)), pm = Math.atan2(p[0], p[2]), thin = 1 - (bob ? .45 : .93) * pow(sm(.5, 1, k), 1.6), th0 = s * fall(mid) * D, start = sm(0, .55, k), w = k * 8.2 + ph, turn = pm - th0 - TAU * Math.round((pm - th0) / TAU);
          const R = mix(Rm, Math.hypot(p[0], p[2]) - rough * edge, thin) * (1 + .1 * sin(Math.PI * Math.min(1, k * 1.15))) + wave * (l0 < len ? .55 : 1) * sin(w) * start + rough * thin * (1 + .3 * start) + (bob ? .07 * sin(k * Math.PI) - .24 * pow(k, 3) : .1 * pow(k, 3));
          const th = th0 + turn * thin + s * (.13 * cos(w) * start + (bob ? 0 : fwd * .34) * sm(.3, .9, k) * (1 - Math.abs(mid - .4)) - .1 * sm(0, .4, k) * (mid < .3 ? 1 : 0)); return [sin(th) * R, p[1] - k * l, cos(th) * R * mix(1, .96, start)];
        }, { flip: s < 0, j: hang(s, mid), col: (u, t) => { const x = u * 2 - 1, c = Math.sqrt(Math.max(dim < 1 || (!i && x < 0) ? .7 : 0, 1 - x * x)), streak = Math.max(0, sin(u * 9 + id * 2.3)) ** 3; return tone(t * (1 - .35 * streak * sm(1, .3, glow)), glow * (.55 + .45 * c) * sm(.02, .3, t)).map(v => v * dim * mix(.9, .46 + .6 * c, sm(0, .25, t))); }, uv: (u, t) => [id * .37 + u * .2, t * 2.4] });
      } };
      layer(big ? 9 : 8, q ? 4 : 6, n(26), 0, 1, len); layer(5, q ? 3 : 4, n(16), -.1, .8, len * .84, 3); J[s > 0 ? 'tailL' : 'tailR'] = J[s > 0 ? 'midL' : 'midR'] = [s * .75 * hr, y0 - .25 * hr, 0];
    }
    // One plain sheet inside the clumps at the back, where the inner clumps stop, so nothing shows through between them.
    hair(n(18), n(8), (u, t) => { const k = sm(.25, 1, t) * t, p = on(deg(mix(96, 264, u), mix(24, -6, Math.min(1, t * 3))), vol * .3), e = 1 - .3 * k; return [p[0] * e, p[1] - k * len * (.7 + .07 * cos(u * 40)), p[2] * (1 + .04 * k)]; }, { flip: true, j: hang(1, 1), col: (u, t) => tone(.3 + t * .5, .25).map(v => v * (.78 + .1 * cos(u * 60))), uv: (u, t) => [u * 2, t * 2] });
  },
  short({ H, on, r, q, n, tone, hair, lock }) { // cropped at the sides, longer clumps on top brushed forward and to one side
    const vol = .1, N = 17, crown = deg(180, 64), nu = n(68), cl = u => pow(sin(Math.PI * ((u * N) % 1)), .5), way = Math.sign(H.sweep || 1);
    hair(nu, n(11), (u, t, raw) => { const th = raw * 360 - 180, c = cl(raw), e = deg(th + 40 * (1 - t) ** 2, HAIRLINE(Math.abs(th))[0] - (c - .35) * 5), d = nrm(crown.map((v, k) => mix(v, e[k], ease(t) * .35 + t * .65))), side = sm(.75, -.2, d[1]); return on(d, (mix(vol, .045, side) + (c - .5) * .045 * sm(.1, .6, t)) * (1 - pow(t, 7)) - .02 * pow(t, 7)); }, { wrap: true, flip: true, col: (u, t) => tone(.2 + t * .4, .3 + .2 * sin(u * 31)).map(v => v * (1 - (.45 - .5 * cl(u)) * sm(.05, .6, t))), uv: (u, t) => [u * N * .22, t] });
    for (const [b0, b1, m, wide, up] of [[140, 66, 8, 66, 0], [132, 50, 6, 44, .035], [112, 44, 4, 24, .06]]) for (let i = 0; i < m; i++) {
      const l0 = (i / (m - 1) * 2 - 1) * wide + (r() - .5) * 8, end = b1 - (H.fringe || 0) + r() * 9 - (l0 / 66) ** 2 * 14, go = way * (8 + r() * 10), tall = (H.quiff || 0) * (1 - (l0 / 70) ** 2);
      lock([[0, -.02, 0], [.3, .03, .3], [.62, .05, .9], [.86, .03, 1], [1, -.02, .75]].map(([t, y, k]) => { const b = mix(b0, end, t) * D, l = (l0 * (1 - .1 * t) + go * t * t) * D; return on(nrm([sin(l), cos(l) * sin(b), cos(l) * cos(b)]), vol + up + y + tall * k); }), .2, .06, { a: 7, b: 11, from: .06 });
    }
    if (H.back) for (let i = 0; i < 11; i++) { const th = 108 + i * 14.4 + (r() - .5) * 6, out = 1.1 + r() * .12, a = on(deg(th, -8), .07), b = on(deg(th, -30), .11), y = -.98 - r() * .16; lock([a, b, [b[0] * 1.02, -.8, b[2] * 1.02], [b[0] * out, y, b[2] * out]], .2, .07, { a: 6, b: 8, from: .3 }); } // long at the neck
  },
  curly({ on, r, q, tone, wig, M }) { // a cloud of soft curls
    const list = []; for (let i = 0; i < 36; i++) { const y = 1 - (i + .5) / 36 * 1.5, a = i * 2.4, k = Math.sqrt(Math.max(0, 1 - y * y)), d = nrm([sin(a) * k, y + .1, cos(a) * k]); if (d[2] > .05 && d[1] < .7 - Math.max(0, Math.abs(d[0]) - .45) * (d[2] > .3 ? .9 : 1.6)) continue; list.push({ a: on(d, .02 + r() * .08), r: .2 + r() * .1 }); }
    const g = sculpt(list, { cell: q ? .16 : .145, blend: .11 }), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const o = (N.getX(i) * P.getX(i) + N.getY(i) * P.getY(i) + N.getZ(i) * P.getZ(i)) / Math.hypot(P.getX(i), P.getY(i), P.getZ(i)); g.attributes.color.setXYZ(i, ...tone(.5, .8 * sm(.7, 1, o)).map(v => v * (.5 + .6 * clamp(o * 1.6 - .5)))); }
    wig.add(g, { m: M, w: B.head, weave: i => nrm([N.getZ(i), 0, -N.getX(i)]).concat(0) });
  },
  under({ H, hair, on, n, tone }) { // short sides and back below a hat
    for (const s of [1, -1]) hair(n(20), 5, (u, v) => { const th = mix(61, 180, u), lift = .008 + (H.lift || .035) * Math.min(1, v * 6) * Math.min(1, .25 + u * 8), d = deg(th * s, mix(HAIRLINE(th)[0], 40, v)); return on(d, lift); }, { flip: s < 0, col: (u, v) => tone(.3 + v * .3, .2), uv: (u, v) => [u * 1.4, v * .5] });
  },
};

/* ---------- ears, hands, shoes: made once, then reused in any color ---------- */
const once = new Map(), keep = (k, f) => { if (!once.has(k)) once.set(k, f()); return once.get(k); };
const ear = q => keep('ear' + q, () => sculpt([
  { a: [0, 0, 0], r: [.045, .175, .11], c: '#909090' }, ...Array.from({ length: 9 }, (_, i) => { const p = k => { const a = 1.0 + k * .43; return [.03 + .02 * Math.sin(k * .35), .02 + .165 * Math.sin(a), .105 * Math.cos(a) - .012]; }; return { a: p(i), b: p(i + 1), r: .036 - i * .0008, c: '#909090', k: .03 }; }),
  { a: [.018, -.16, .015], r: [.034, .058, .045], c: '#909090' }, { a: [.075, .025, .0], r: [.06, .1, .062], c: '#202020', cut: true, k: .03 }], { cell: q ? .046 : .036, blend: .03 }));
const hand = q => keep('hand' + q, () => sculpt([ // hangs down -y, thumb to the front, palm to the inside (-x)
  { a: [0, .06, 0], b: [0, -.12, 0], r: .13, r2: .15 }, { a: [0, -.29, .0], box: [.1, .19, .2], r: .095, k: .1 },
  ...[[.155, .4, .064], [.055, .47, .067], [-.05, .45, .066], [-.15, .36, .059]].flatMap(([z, l, r]) => [{ a: [.005, -.42, z], b: [-.01, -.42 - l * .55, z * 1.08], r, k: .035 }, { a: [-.01, -.42 - l * .55, z * 1.08], b: [-.075, -.42 - l, z * 1.05], r, r2: r * .88, k: .03 }]),
  { a: [-.02, -.16, .13], b: [-.05, -.36, .3], r: .078, r2: .07, k: .07 }, { a: [-.05, -.36, .3], b: [-.085, -.53, .315], r: .068, r2: .058, k: .03 }], { cell: q ? .09 : .068, blend: .06 }));

/* ---------- putting a person together ---------- */
function joints(L) { // rest position of every joint
  const S = L.body, s = Math.sin(OUT), c = Math.cos(OUT), up = S.shY - S.hip, J = { hips: [0, S.hip, 0], spine: [0, S.hip + up * .3, 0], chest: [0, S.hip + up * .62, 0], neck: [0, S.shY + .03, -.02], head: [0, S.chin + S.hr * .16, -S.hr * .12] };
  const arm = [S.shX, S.shY - .02, 0], el = [arm[0] + s * S.up, arm[1] - c * S.up, 0], ha = [el[0] + s * S.fore, el[1] - c * S.fore, 0], fi = [ha[0] + s * S.hand * .47, ha[1] - c * S.hand * .47, 0], knee = S.hip * .52 + .02;
  for (const [n, p] of [['arm', arm], ['fore', el], ['hand', ha], ['fing', fi], ['leg', [S.hipX, S.hip, 0]], ['shin', [S.hipX * 1.08, knee, .012]], ['foot', [S.hipX * 1.12, S.foot * .27, -.02]], ['tail', J.head], ['mid', J.head], ['tip', J.head], ['lap', [S.hipX, S.hip, 0]]]) { J[n + 'L'] = p; J[n + 'R'] = [-p[0], p[1], p[2]]; }
  return J; // the hair moves its own joints where it needs them
}
const jointOf = (n, s) => B[n + (s < 0 ? 'R' : 'L')];
// Which joints move a point of cloth or skin, from where it is on the body.
function weigher(L, J) {
  const S = L.body, s = Math.sin(OUT), c = Math.cos(OUT), a = J.armL, len = S.up, all = S.up + S.fore, R = S.armR * (L.top.kind === 'tee' ? 1.14 : 1.3);
  return (x, y, z) => {
    const X = Math.abs(x), dx = X - a[0], dy = y - a[1], t = dx * s - dy * c, n = dx * c + dy * s, low = clamp(-n / R), on = sm(mix(-.07, R * .5, low), mix(S.armR * .75, R * 1.05, low), t) * sm(-R * 1.32, -R * 1.1, n), e = sm(len - .06, len + .06, t), h = sm(all - .035, all + .02, t), f = sm(all + S.hand * .4, all + S.hand * .56, t), out = [];
    if (on > 0) out.push([jointOf('arm', x), on * (1 - e)], [jointOf('fore', x), on * e * (1 - h)], [jointOf('hand', x), on * h * (1 - f)], [jointOf('fing', x), on * h * f]);
    const k = 1 - on; if (k > 0.01) {
      const leg = sm(S.hip + .03, S.hip - .13, y), g = 1 - leg, ch = sm(J.spine[1] + .02, J.chest[1] + .08, y), sp = sm(S.hip, J.spine[1] + .04, y);
      if (g > 0) out.push([B.chest, k * g * ch], [B.spine, k * g * (1 - ch) * sp], [B.hips, k * g * (1 - ch) * (1 - sp)]);
      if (leg > 0) { const sh = sm(J.shinL[1] + .05, J.shinL[1] - .05, y), l = sm(-.035, .035, x); for (const [q, d] of [[1, l], [-1, 1 - l]]) out.push([jointOf('leg', q), k * leg * d * (1 - sh)], [jointOf('shin', q), k * leg * d * sh]); }
    }
    return out;
  };
}
// Skin of a finished shape as a height map, seen from the front (or from above), so pockets, zips and collars can lie exactly on the cloth.
function drape(g, above = false) {
  const p = g.attributes.position, x = g.index.array, cell = .05, bins = new Map();
  for (let i = 0; i < x.length; i += 3) { const T3 = [0, 1, 2].map(k => (above ? [p.getX(x[i + k]), p.getZ(x[i + k]), p.getY(x[i + k])] : [p.getX(x[i + k]), p.getY(x[i + k]), p.getZ(x[i + k])])), xs = T3.map(a => a[0]), ys = T3.map(a => a[1]); for (let a = Math.floor(Math.min(...xs) / cell); a <= Math.max(...xs) / cell; a++) for (let b = Math.floor(Math.min(...ys) / cell); b <= Math.max(...ys) / cell; b++) { const k = a * 1000 + b; bins.has(k) || bins.set(k, []); bins.get(k).push(T3); } }
  return (X, Y) => {
    let best = -9; for (const [a, b, c] of bins.get(Math.floor(X / cell) * 1000 + Math.floor(Y / cell)) || []) { const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue; const u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d, v = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d, w = 1 - u - v; if (u > -.01 && v > -.01 && w > -.01) best = Math.max(best, u * a[2] + v * b[2] + w * c[2]); }
    return best < -8 ? 0 : best;
  };
}
// Pushes cloth in and out to make folds, then lights it again.
function crease(g, fn) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = fn(x, y, z, n.getX(i), n.getY(i), n.getZ(i)); p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d); const k = 1 + clamp(d * 14, -.28, .14); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } g.computeVertexNormals(); return g; }
// Ring of cloth round any middle line: cuffs, hems, collars, neck, chains. rows: [x, y, z, radius x, radius z, (color)] ; m turns it.
const band = (rows, { ns = 20, e = 1, c = null, nv = rows.length * 2 } = {}) => grid(ns, nv, (u, v) => { const [x, y, z, a, b] = crv(rows.map(r => r.slice(0, 5)), v), A = u * TAU, S = Math.sin(A), C = Math.cos(A), col = c && c(u, v); return [x + a * Math.sign(S) * Math.abs(S) ** e, y, z + b * Math.sign(C) * Math.abs(C) ** e, u * 4, v, col]; }, { wrap: true });

/* ---------- clothes painting: folds, seams, stitches and prints, drawn like the family picture and laid on the front and back ---------- */
// An ear of wheat along at(t): a thin stem with pairs of pointed grains and one on top.
function wheatEar(g, at, n, l, c = '#e5a62c') {
  line(g, c, l * .13, p => { for (let i = 0; i <= 8; i++) p.lineTo(...at(i / 9)); });
  for (let i = 0; i <= n; i++) for (const k of i === n ? [0] : [-1, 1]) { const t = .1 + i / n * .84, [x, y] = at(t), [x1, y1] = at(t + .05); g.save(); g.translate(x, y); g.rotate(Math.atan2(y1 - y, x1 - x) - Math.PI / 2 - k * .62); fill(g, c, p => { p.moveTo(0, 0); p.quadraticCurveTo(l * .42, l * .5, 0, l * 1.05); p.quadraticCurveTo(-l * .42, l * .5, 0, 0); }); g.restore(); }
}
function logo(g, x, y, s, ink) { // the family's DST mark: rainbow half sun, peak, wheat ears, letters
  g.save(); g.translate(x, y); g.scale(s, s); g.save(); g.beginPath(); g.ellipse(0, 0, .5, .56, 0, 0, Math.PI); g.closePath(); g.clip();
  [['#f0562e', .4, .6], ['#f47c2c', .275, .4], ['#fbc62f', .15, .275], ['#3fae5a', .075, .15], ['#3f9fdc', -.01, .075]].forEach(([c, a, b]) => { g.fillStyle = c; g.fillRect(-.6, a + .012, 1.2, b - a - .018); });
  line(g, ink, .062, p => { p.moveTo(-.36, -.05); p.lineTo(0, .5); p.lineTo(.36, -.05); }); line(g, ink, .045, p => { p.moveTo(-.17, .02); p.lineTo(0, .25); p.lineTo(.17, .02); }); g.restore();
  for (const s1 of [-1, 1]) wheatEar(g, t => [s1 * (.6 + .17 * Math.sin(.5 + t * 2)), -.2 + .72 * t], 5, .155);
  g.fillStyle = L2(ink); g.strokeStyle = L2(ink); g.lineWidth = .098;
  g.lineCap = 'butt'; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(-.46, -.42); g.lineTo(-.46, -.13); g.lineTo(-.34, -.13); g.bezierCurveTo(-.14, -.13, -.14, -.42, -.34, -.42); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(.125, -.165); g.bezierCurveTo(.03, -.1, -.1, -.115, -.095, -.195); g.bezierCurveTo(-.09, -.285, .12, -.255, .12, -.35); g.bezierCurveTo(.12, -.44, -.02, -.45, -.115, -.385); g.stroke();
  g.beginPath(); g.moveTo(.18, -.13); g.lineTo(.54, -.13); g.moveTo(.36, -.13); g.lineTo(.36, -.47); g.stroke(); g.restore();
}
let letters = '#fff'; const L2 = () => letters;
// A soft fold: a dark brush stroke, thick in the middle, with a light edge above it.
function fold(g, x0, y0, x1, y1, w, a = .2, sag = .2) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = (x0 + x1) / 2 + nx * l * sag, my = (y0 + y1) / 2 + ny * l * sag;
  const leaf = (o, k, c) => fill(g, c, p => { p.moveTo(x0, y0); p.quadraticCurveTo(mx + nx * w * (o + k), my + ny * w * (o + k), x1, y1); p.quadraticCurveTo(mx + nx * w * (o - k), my + ny * w * (o - k), x0, y0); });
  for (const k of [2.1, 1.6, 1.15, .75, .4]) leaf(0, k, `rgba(20,8,30,${a * .24})`); for (const k of [1.3, .8, .4]) leaf(2.4, k, `rgba(255,248,230,${a * .13})`);
}
const stitch = (g, c, w, path) => { g.setLineDash([.016, .01]); line(g, c, w, path); g.setLineDash([]); };
function paintBib(g, L, back) { // overalls: bib, straps, buttons and a chest pocket
  const S = L.body, c = L.pants.c, y0 = S.hemY - .05, y1 = S.shY, top = y1 - (back ? .2 : .19), w = S.chest[0] * .56, d = 'rgba(12,10,40,.4)', t = '#e0a552';
  for (const s of [-1, 1]) { line(g, shade(c, .92), .052, p => { p.moveTo(s * w * .74, top - .03); p.lineTo(s * (S.neck + .035), y1 + .15); }); line(g, d, .005, p => { p.moveTo(s * w * .74 + .027, top); p.lineTo(s * (S.neck + .035) + .027, y1 + .15); }); }
  const bib = p => { p.moveTo(-S.hem[0] * 1.2, y0); p.lineTo(-S.hem[0] * 1.2, y0 + .1); p.quadraticCurveTo(-w * 1.02, y0 + .12, -w, top); p.lineTo(w, top); p.quadraticCurveTo(w * 1.02, y0 + .12, S.hem[0] * 1.2, y0 + .1); p.lineTo(S.hem[0] * 1.2, y0); p.closePath(); };
  fill(g, c, bib); line(g, d, .007, bib); stitch(g, t, .006, p => { p.moveTo(-w + .012, y0 + .15); p.lineTo(-w + .014, top - .014); p.lineTo(w - .014, top - .014); p.lineTo(w - .012, y0 + .15); });
  if (!back) { const q = p => { p.moveTo(-w * .55, top - .055); p.lineTo(w * .55, top - .055); p.lineTo(w * .5, top - .16); p.lineTo(0, top - .185); p.lineTo(-w * .5, top - .16); p.closePath(); }; fill(g, shade(c, 1.08), q); stitch(g, t, .006, q); for (const s of [-1, 1]) { fill(g, '#f2c14e', p => p.arc(s * w * .74, top - .022, .017, 0, TAU)); line(g, '#a87420', .004, p => p.arc(s * w * .74, top - .022, .017, 0, TAU)); } }
}
function leopard(g, L, J, back) { // broken dark rings with a tan middle
  const r = rng(40 + back), half = J.handL[0] + .1, y0 = L.body.hemY - .04, y1 = L.body.shY + .12, step = .062;
  for (let y = y0, row = 0; y < y1; y += step * .86, row++) for (let x = -half + (row % 2) * step / 2; x < half; x += step) {
    const X = x + (r() - .5) * .022, Y = Math.max(y0 + .02, y + (r() - .5) * .022), R = .015 + r() * .007, a = r() * TAU; fill(g, '#c39a68', p => p.ellipse(X, Y, R, R * .8, a, 0, TAU));
    for (let i = 0; i < 3; i++) line(g, '#221a18', .011, p => p.arc(X, Y, R, a + i * TAU / 3, a + i * TAU / 3 + 1.1 + r() * .5));
  }
}
const PRINT = {
  cap: g => { letters = '#23305c'; logo(g, 1, .5, .84, letters); }, // small pictures printed on shirts, drawn about one unit wide
  logo: (g, L) => { letters = '#f4f4f6'; logo(g, 0, 0, 1, L.top.c); },
  wheat: g => wheatEar(g, t => [.06 * Math.sin(t * 3), -.6 + 1.15 * t], 5, .3, '#ffcf4d'),
  star: g => { const s = (r, c) => fill(g, c, p => { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = r * (i % 2 ? .5 : 1); p.lineTo(Math.cos(a) * q, Math.sin(a) * q); } p.closePath(); }); g.lineJoin = 'round'; s(.5, '#ff7fb6'); g.strokeStyle = '#ff7fb6'; g.lineWidth = .1; g.stroke(); s(.3, '#ffa9cf'); },
};
function wearSheet(L, J, k) {
  const S = L.body, top = L.top, pants = L.pants, half = J.handL[0] + .1, tall = S.shY + .16, px = 440 * k, w = Math.round(half * 2 * px), h = Math.round(tall * px), strip = L.hat?.print ? Math.round(300 * k) : 0;
  const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h + strip; const g = cv.getContext('2d', { willReadFrequently: true }), r = rng(L.seed || 5), jit = a => (r() - .5) * a;
  for (const back of [0, 1]) {
    g.save(); g.beginPath(); g.rect(back * w, 0, w, h); g.clip(); g.setTransform(px, 0, 0, -px, back * w + half * px, tall * px); const y0 = S.hemY, y1 = S.shY, cw = S.chest[0], H = J.handL, E = J.foreL, A = J.armL;
    TOPS[top.kind].paint?.(g, L, J, back);
    for (const s of [-1, 1]) { // legs, below the shirt
      g.save(); g.beginPath(); g.rect(-half, 0, half * 2, y0 - (top.under ? .1 : .03)); g.clip();
      const lx = S.hipX * s, ky = J.shinL[1], r0 = S.leg[0], jean = pants.kind !== 'plain';
      const lt = g.createLinearGradient(lx - r0, 0, lx + r0, 0); lt.addColorStop(0, 'rgba(10,8,30,.28)'); lt.addColorStop(.3, 'rgba(10,8,30,0)'); lt.addColorStop(.7, 'rgba(10,8,30,0)'); lt.addColorStop(1, 'rgba(10,8,30,.28)'); g.fillStyle = lt; g.fillRect(s > 0 ? 0 : -r0 * 3, 0, r0 * 3, S.hip);
      if (jean) { glow(g, lx, (S.hip + ky) / 2 + .02, r0 * .7, (S.hip - ky) * .55, '#dcecff', .34); glow(g, lx, ky - .03, r0 * .6, .09, '#dcecff', .3); }
      for (let i = 0; i < 3; i++) { const y = ky + .035 - i * .045 + jit(.02), d = i % 2 ? 1 : -1; fold(g, lx - r0 * .85 * d, y + .02, lx + r0 * .25 * d, y - .02 + jit(.02), .02, .2, .12 * d); }
      for (let i = 0; i < 3; i++) { const y = .11 + i * .05 + jit(.015), d = i % 2 ? 1 : -1; fold(g, lx - r0 * .8 * d, y, lx + r0 * .45 * d, y + .015, .018, .22, -.12 * d); }
      { const c = g.createLinearGradient(0, 0, s * .05, 0); c.addColorStop(0, 'rgba(8,4,24,.55)'); c.addColorStop(.35, 'rgba(8,4,24,.2)'); c.addColorStop(1, 'rgba(8,4,24,0)'); g.fillStyle = c; g.fillRect(s > 0 ? 0 : -.05, 0, .05, S.hip - r0 * .75); } // line between the legs
      fold(g, s * .012, S.hip - .1, s * r0 * 1.3, S.hip - .06 + jit(.03), .022, .2, .1 * s); fold(g, s * .015, S.hip - .15, s * r0, S.hip - .17, .02, .16, .1 * s);
      if (jean) { const c = '#d59a4a'; if (back) { stitch(g, c, .007, p => { p.moveTo(lx - .055, S.hip - .0); p.lineTo(lx - .05, S.hip - .1); p.lineTo(lx, S.hip - .125); p.lineTo(lx + .05, S.hip - .1); p.lineTo(lx + .055, S.hip); }); } else stitch(g, c, .007, p => { p.moveTo(s * (S.hipX - .02), S.hip + .1); p.quadraticCurveTo(s * (S.hipX + .0), S.hip + .02, s * (S.hipX + r0), S.hip + .02); }); stitch(g, c, .007, p => { p.moveTo(lx - r0, .1); p.lineTo(lx + r0, .1); }); }
      
      g.restore(); // sleeves and shirt
      const sl = top.kind === 'tee' ? .7 : 1, nx = Math.cos(OUT) * s, ny = Math.sin(OUT), pt = (t, n) => { const m = t < S.up ? [A, E, t / S.up] : [E, H, (t - S.up) / S.fore]; return [s * mix(m[0][0], m[1][0], m[2]) + nx * n, mix(m[0][1], m[1][1], m[2]) + ny * n]; }, f = (t0, n0, t1, n1, w1, a, sag) => fold(g, ...pt(t0, n0), ...pt(t1, n1), w1, a, sag * s), R = S.armR;
      if (sl === 1) { for (let i = 0; i < 4; i++) f(S.up - .06 + i * .04, (i % 2 ? -1 : 1) * R, S.up - .05 + i * .04 + jit(.03), (i % 2 ? .35 : -.4) * R, .02, .24, (i % 2 ? -.15 : .15)); for (let i = 0; i < 4; i++) f(S.up + S.fore * (.5 + i * .12), (i % 2 ? 1 : -1) * R, S.up + S.fore * (.53 + i * .12), (i % 2 ? -.5 : .5) * R, .02, .24, (i % 2 ? .15 : -.15)); }
      f(.03, -R * 1.5, S.up * .42, R * .1, .03, .22, .1); f(.0, -R * 1.2, .0, R * .9, .016, .16, -.12); // armpit pull and shoulder seam
      fold(g, s * (cw + .02), y1 - .17, s * cw * .35, y1 - .25 + jit(.03), .035, .2, -.12 * s); fold(g, s * (cw + .02), y1 - .22, s * cw * .55, y1 - .36 + jit(.03), .03, .16, -.1 * s);
      fold(g, s * S.hem[0], y0 + .1, s * S.hem[0] * .3, y0 + .07 + jit(.02), .025, .2, .12 * s); fold(g, s * S.hem[0], y0 + .17, s * S.hem[0] * .5, y0 + .2, .02, .15, .1 * s);
    }
    g.fillStyle = 'rgba(10,5,25,.3)'; const sh = g.createLinearGradient(0, y0 - .03, 0, y0 - .16); sh.addColorStop(0, 'rgba(10,5,25,.42)'); sh.addColorStop(1, 'rgba(10,5,25,0)'); g.fillStyle = sh; g.fillRect(-S.hem[0] * 1.1, y0 - .2, S.hem[0] * 2.2, .2 - .045); // shadow under the shirt
    if (top.kind === 'hoodie' || top.kind === 'zip') { for (let x = -S.hem[0]; x < S.hem[0]; x += .017) line(g, 'rgba(10,5,25,.16)', .005, p => { p.moveTo(x, y0 - .035); p.lineTo(x, y0 + .022); }); line(g, 'rgba(10,5,25,.3)', .008, p => { p.moveTo(-S.hem[0] * 1.1, y0 + .028); p.lineTo(S.hem[0] * 1.1, y0 + .028); }); }
    if (!back && top.print) { g.save(); g.translate(0, y1 - (top.printY ?? .2)); g.scale(top.printW ?? .3, top.printW ?? .3); PRINT[top.print](g, L); g.restore(); }
    if (pants.kind === 'overalls') paintBib(g, L, back);
    g.restore();
  }
  if (strip) { g.save(); g.setTransform(strip, 0, 0, -strip, 0, h + strip); PRINT[L.hat.print](g, L); g.restore(); }
  const map = new T.CanvasTexture(cv); map.colorSpace = T.NoColorSpace; map.premultiplyAlpha = true; map.anisotropy = 4;
  return { map, box: new T.Vector4(-half, -strip / px, half * 2, tall + strip / px), hatUV: strip ? (u, v) => [u * strip * 2 / (w * 2), v * strip / (h + strip)] : null };
}

/* ---------- clothes in 3D ---------- */
const fine = (S, q) => clamp(S.up * .16, .043, .047) * (q ? 1.42 : 1);
const sided = (J, n, sc, f, rot = OUT) => { for (const s of [1, -1]) f(new T.Matrix4().makeScale(s, 1, 1).multiply(new T.Matrix4().makeTranslation(...J[n + 'L'])).multiply(new T.Matrix4().makeRotationZ(rot)).multiply(new T.Matrix4().makeScale(sc, sc, sc)), s); };
const tone = (hex, f) => { const c = lin(hex); return (...a) => { const k = f(...a); return [c[0] * k, c[1] * k, c[2] * k]; }; };
const TOPS = {
  hoodie: {
    trim(X) {
      const { suit, L, S, C, W, q, front } = X, y = S.shY, sh = shade(C, .82), R = S.neck * 1.2 + .024, k = S.armR / .075, open = .16;
      suit.add(grid(q ? 18 : 30, q ? 8 : 12, (u, v, raw) => { // the hood, standing open round the neck: a thick folded roll, high at the back, coming to a V in front
        const a = mix(open, TAU - open, u), bk = .5 - .5 * Math.cos(a), f = sm(.34, 0, Math.min(a, TAU - a) / Math.PI), end = .1 + .9 * Math.max(0, 1 - (1 - Math.min(u, 1 - u) * 2) ** 14) ** .6, b = v * TAU, w = (.03 + .032 * bk) * k * (1 - .3 * f) * end, h = (.052 + .036 * bk) * k * end, lean = .45 + .5 * bk, x0 = Math.cos(b) * w, y1 = Math.sin(b) * h, r = R + w * .62 + .018 * bk * k + x0 * Math.cos(lean) + y1 * Math.sin(lean);
        return [Math.sin(a) * r, y + .024 + (.03 + .022 * bk) * k - .062 * k * f - x0 * Math.sin(lean) + y1 * Math.cos(lean), -.015 + Math.cos(a) * r * .97 + .012 * f, u * 4, v, lin(shade(C, 1.02 - .42 * sm(.35, 1, Math.cos((v - .42) * TAU))))];
      }, { wrap: false }), { w: B.chest, weave: [0, 1, 0, 0], shine: .08 });
      if (L.top.snaps) for (const s of [-1, 1]) { const x = s * S.neck * .62, z = front(x, y - .035); suit.add(new T.SphereGeometry(.0145, 12, 8), { m: new T.Matrix4().makeTranslation(x, y - .03, z + .02).multiply(new T.Matrix4().makeScale(1, 1, .55)), c: '#dfe3ea', w: B.chest, shine: 1 }); suit.add(new T.TorusGeometry(.0145, .0035, 6, 14), { m: new T.Matrix4().makeTranslation(x, y - .03, z + .019), c: '#8b93a1', w: B.chest, shine: .9 }); }
      X.pocket(-.62, .62, .12, .46, sh); if (L.top.strings) for (const s of [-1, 1]) { const x = s * .05, p = [0, .33, .66, 1].map(t => { const yy = y - .02 - t * .23; return [x + s * .008 * Math.sin(t * 3), yy, front(x, yy) + .012]; }); suit.add(tube(p, .0085, 7, 5), { c: L.top.strings, w: W }); const e = p[3]; suit.add(tube([[e[0], e[1] + .012, e[2]], [e[0], e[1] - .01, e[2]], [e[0], e[1] - .028, e[2]]], .012, 3, 6), { c: shade(L.top.strings, .7), w: W, shine: .5 }); }
    },
  },
  tee: { trim(X) { X.collar(.018, X.C, 0); } },
  crew: { trim(X) { X.collar(.018, X.C, 0); } }, // a tee with long sleeves
  zip: { // quarter-zip pullover: stand-up collar open at the throat
    trim(X) { X.stand(X.C, X.L.top.lining, .125); const { S, suit, front, W } = X, y = S.shY + .01, p = [0, .5, 1].map(t => { const yy = y - t * .2; return [0, yy, front(0, yy) + .006]; }); suit.add(tube(p, .0075, 8, 6), { c: '#4c5563', w: W, shine: .6 }); suit.add(tube([[0, p[2][1] + .01, p[2][2] + .01], [0, p[2][1] - .012, p[2][2] + .013], [0, p[2][1] - .035, p[2][2] + .013]], .01, 3, 6), { c: '#c9ced8', w: W, shine: .8 }); },
    paint(g, L, J, back) { if (back) return; const S = L.body, y = S.shY; for (const s of [-1, 1]) line(g, 'rgba(15,20,40,.35)', .006, p => { p.moveTo(s * .018, y + .02); p.lineTo(s * .018, y - .2); p.lineTo(0, y - .215); }); line(g, 'rgba(15,20,40,.4)', .006, p => { p.moveTo(-S.hem[0], S.hemY + .06); p.lineTo(S.hem[0], S.hemY + .06); }); },
  },
  flannel: { // checked button shirt with a fold-over collar
    trim(X) { X.stand(X.C, shade(X.C, .8), .085, .3); const { suit, S, front, W, L } = X; for (let i = 0; i < (L.pants.kind === 'overalls' ? 1 : 5); i++) { const y = S.shY - .03 - i * (S.shY - S.hemY) * .2; suit.add(new T.SphereGeometry(.0125, 8, 6), { m: new T.Matrix4().makeTranslation(.0, y, front(0, y) + .006), c: '#fff6e6', w: W, shine: .6 }); } },
    paint(g, L, J, back) {
      const S = L.body, C = L.top.c, D = L.top.check || shade(C, .5), A = J.armL, checks = (x0, x1, y0, y1) => { for (let i = 0, x = x0; x < x1; x += .055, i++) { g.fillStyle = rgba(D, i % 2 ? .34 : .16); g.fillRect(x, y0, i % 2 ? .026 : .008, y1 - y0); } for (let i = 0, y = y0; y < y1; y += .055, i++) { g.fillStyle = rgba(D, i % 2 ? .34 : .16); g.fillRect(x0, y, x1 - x0, i % 2 ? .026 : .008); g.fillStyle = 'rgba(255,250,230,.3)'; g.fillRect(x0, y + .04, x1 - x0, .005); } };
      const cut = S.shX - .012; g.save(); g.beginPath(); g.rect(-cut, S.hemY - .045, cut * 2, 2); g.clip(); checks(-.55, .55, S.hemY - .05, S.shY + .12); g.restore();
      for (const s of [-1, 1]) { g.save(); g.beginPath(); g.rect(s > 0 ? cut : -cut - 2, 0, 2, 3); g.clip(); g.translate(s * A[0], A[1]); g.rotate(s * OUT); checks(-.176, .176, -S.up - S.fore - .01, .16); g.restore(); }
      if (!back) { line(g, 'rgba(20,10,20,.45)', .006, p => { p.moveTo(.024, S.shY); p.lineTo(.024, S.hemY - .04); }); line(g, rgba(shade(C, 1.25), .35), .034, p => { p.moveTo(0, S.shY); p.lineTo(0, S.hemY - .04); }); if (L.pants.kind !== 'overalls') for (const s of [-1, 1]) { const x = s * S.chest[0] * .5, y = S.shY - .2, w = .045; line(g, 'rgba(20,10,20,.4)', .006, p => { p.moveTo(x - w, y); p.lineTo(x + w, y); p.lineTo(x + w, y - .08); p.lineTo(x, y - .1); p.lineTo(x - w, y - .08); p.closePath(); }); } }
    },
  },
  jacket: { // open zip jacket over a shirt
    trim(X) {
      const { S, suit, front, W, C, L, q } = X, y1 = S.shY, y0 = S.hemY;  X.stand(C, shade(C, .72), .115, .5);
      for (const s of [-1, 1]) { const at = t => { const y = mix(y1 + .01, y0 - .035, t), x = s * opening(t); return [x, y, front(x + s * .02, y)]; };
        suit.add(grid(4, q ? 8 : 16, (u, v) => { const p = at(v), a = u * Math.PI; return [p[0] + s * (.014 - Math.cos(a) * .02), p[1], p[2] + .004 + Math.sin(a) * .016]; }, { flip: s > 0 }), { c: shade(C, .86), w: W, weave: [0, 1, 0, 0] }); suit.add(tube(Array.from({ length: 8 }, (_, i) => { const p = at(i / 7); return [p[0] - s * .006, p[1], p[2] + .012]; }), .006, q ? 10 : 20, 5), { c: L.top.leopard ? C : '#d8dbe0', w: W, shine: .8 }); }
    },
    paint(g, L, J, back) { if (L.top.leopard) leopard(g, L, J, back); if (back) return; const S = L.body, y1 = S.shY, y0 = S.hemY, C = L.top.shirt, T0 = Array.from({ length: 15 }, (_, i) => i / 14), Y = t => mix(y1 + .08, y0 - .05, t);
      const c = g.createLinearGradient(-.12, 0, .12, 0); c.addColorStop(0, shade(C, .72)); c.addColorStop(.3, C); c.addColorStop(.7, C); c.addColorStop(1, shade(C, .72)); fill(g, L.skin, p => { p.moveTo(-.1, y1 + .2); p.lineTo(.1, y1 + .2); p.lineTo(opening(.1) + .012, Y(.14)); p.lineTo(-opening(.1) - .012, Y(.14)); });
      fill(g, c, p => { p.moveTo(-.07, y1 + .035); p.quadraticCurveTo(0, y1 - .055, .07, y1 + .035); T0.slice(1).forEach(t => p.lineTo(opening(t) + .012, Y(t))); T0.slice(1).reverse().forEach(t => p.lineTo(-opening(t) - .012, Y(t))); p.closePath(); });
      fold(g, -.08, y1 - .2, .03, y1 - .25, .02, .2, .1); fold(g, .09, y0 + .13, -.03, y0 + .09, .022, .2, .1); fold(g, -.09, y0 + .22, .02, y0 + .2, .02, .16, -.1); },
  },
};
const opening = t => mix(.055, .1, sm(0, .5, t)) + .02 * sm(.7, 1, t); // half width of an open jacket, top to hem
function dress(suit, L, J, q) {
  const S = L.body, top = L.top, C = top.c, W = weigher(L, J), y1 = S.shY, y0 = S.hemY, [cw, cd] = S.chest, [hw, hd] = S.hem, A = J.armL, E = J.foreL, H = J.handL, tee = top.kind === 'tee', cell = fine(S, q), sleeve = tee ? [0, 1, 2].map(i => mix(A[i], E[i], .74)) : H, R = S.armR;
  const s = Math.sin(OUT), c = Math.cos(OUT), hood = top.kind === 'hoodie';
  const tail3 = k => (x, y, z) => { // a shirt tail: the back follows the legs a little (k), the front lies on the thighs
    let l = 0; const o = W(x, y, z).filter(([j, w]) => j < B.legL || ((l += w), 0)); if (!l) return o; const f = sm(-.02, .08, z), a = sm(-.05, .05, x), hip = o.find(q => q[0] === B.hips)?.[1] || 0;
    return [...o.filter(q => q[0] !== B.hips), [B.hips, hip + l * (1 - mix(k, .88, f))], ...[['L', a], ['R', 1 - a]].flatMap(([s1, d]) => [[B['leg' + s1], l * k * (1 - f) * d], [B['lap' + s1], l * .88 * f * d]])];
  }, top3 = tail3(.45);
  const g = crease(sculpt([
    { a: [0, (y0 + y1) / 2 - .01, -.005], box: [mix(cw, hw, .5), (y1 - y0) / 2 + .02, mix(cd, hd, .5)], r: Math.min(cd, .15) }, { a: [0, y1 - (y1 - y0) * .32, 0], r: [cw * 1.02, (y1 - y0) * .33, cd * 1.06] }, { a: [0, y0 + (y1 - y0) * .22, .008], r: [hw * 1.05, (y1 - y0) * .3, hd * 1.06] },
    { a: [S.neck * .5, y1 + .035, -.012], b: [S.shX * .98, y1 - .012, -.005], r: R * (tee ? .8 : .95), r2: R * (tee ? .9 : 1.14), m: true }, { a: A, b: tee ? sleeve : E, r: R * (tee ? .95 : 1.14), r2: tee ? R * 1.04 : R * 1.02, m: true, k: .045 }, ...(tee ? [] : [{ a: E, b: H, r: R * 1.02, r2: R * .9, m: true }, { a: [H[0] - s * .055, H[1] + c * .055, 0], r: R * 1.06, m: true }]),
    ...(hood ? [{ a: [S.shX * .42, y1 - .035, -cd + .015], b: [.012, y1 - .2, -cd - .002], r: .07, r2: .05, m: true, k: .045 }] : []), ...(S.bust ? [{ a: [cw * .42, y1 - .2, cd * .55], r: [cw * .5, .1, cd * .6], m: true, k: .12 }] : []),
  ].map(p => ({ ...p, c: C })), { cell, blend: .075 }), (x, y, z, nx, ny, nz) => {
    const X = Math.abs(x), dx = X - A[0], dy = y - A[1], t = dx * s - dy * c, n = dx * c + dy * s, on = sm(.02, .1, t) * sm(-R * 2.2, -R, n), a = Math.atan2(z, n), tw = x < 0 ? 1.3 : 0;
    let d = on && !tee ? on * .009 * (Math.sin(t * 54 + a * 1.3 + tw + Math.sin(a * 2 + tw)) * (bump(t - S.up, 0, .085) + bump(t - S.up - S.fore + .06, 0, .075) * 1.1) + .35 * Math.sin(t * 30 + a * 2 + tw)) : 0;
    const b = 1 - on; d += b * .011 * Math.sin(y * 46 + x * 9 * Math.sin(3 + y * 7) + z * 5) * bump(y - y0 - .09, 0, .085) * (.4 + Math.abs(nx)) + b * .008 * Math.sin((X * 1.2 + y) * 40) * bump(y - y1 + .24, 0, .12) * sm(cw * .25, cw * .9, X); return d;
  });
  const p = g.attributes.color, bib = L.pants.kind === 'overalls' && lin(L.pants.c); for (let i = 0; i < p.count; i++) { const y = g.attributes.position.getY(i), k = .86 + .16 * sm(y0, y1 - .1, y), b = bib && Math.abs(g.attributes.position.getX(i)) < S.hem[0] * 1.2 ? sm(y0 + .115, y0 + .085, y) : 0; p.setXYZ(i, ...(b ? blend3([p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k], bib, b) : [p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k])); }
  suit.add(g, { w: top3, weave: [0, tee ? .5 : 1, 0, 1], shine: tee ? .15 : .08 }); const front = drape(g), roof = drape(g, true);
  const X = { suit, L, J, S, C, W: top3, q, front, roof,
    pocket(l, r, lo, hi, dark) { suit.add(grid(q ? 10 : 20, q ? 5 : 9, (u, v) => { const m = (l + r) / 2, h = (r - l) / 2 * hw * mix(1, .64, sm(.15, 1, v)), x = m * hw + (u * 2 - 1) * h, y = y0 + mix(lo, hi, v) * (y1 - y0), e = Math.min(1, Math.min(u, 1 - u) * 14, (1 - v) * 7, v * 8), z = front(x, y); return [x, y, z - .004 + .02 * Math.sqrt(Math.max(0, e)), u, v, blend3(lin(dark), lin(C), .35 + .65 * e)]; }), { w: top3, weave: [0, 1, 0, 0], shine: .08 }); } };
  X.collar = (r, c, dy) => suit.add(grid(q ? 16 : 28, 8, (u, v) => { const a = u * TAU, b = v * TAU, x = Math.sin(a), z = Math.cos(a), R0 = S.neck * 1.12 + .012; return [x * (R0 + Math.cos(b) * r), roof(x * R0, -.012 + z * R0) + dy + Math.sin(b) * r * 1.4, -.012 + z * (R0 + Math.cos(b) * r)]; }, { wrap: true, flip: true }), { c: tone(c, () => .93), w: B.chest, weave: [0, .6, 0, 0] });
  X.stand = (c, inner, h, open = .34) => suit.add(grid(q ? 16 : 28, q ? 8 : 12, (u, v) => { // stand-up collar: one folded strip, open at the front
    const a = mix(open, TAU - open, u), f = Math.exp(-(Math.min(a, TAU - a) - open) * 2.2), b = v * TAU, up = .5 - .5 * Math.cos(b), out = Math.sin(b), r = S.neck + .034 + up * (.022 + f * .045) + out * (.011 + .004 * up);
    const top = roof(S.neck + .045, -.012) + .033 - f * mix(.02, .05, sm(.09, .13, S.neck)); return [Math.sin(a) * r, mix(clamp(roof(Math.sin(a) * (r + .01), -.016 + Math.cos(a) * (r + .01)) - .02, top - h - .08, top - h), top - h * f * .12, up), -.016 + Math.cos(a) * (r + .01 * f), u * 4, v, lin(out < -.25 ? inner : shade(c, 1 - .12 * (1 - up)))]; }), { w: B.chest, weave: [0, .7, 0, 0] });
  TOPS[top.kind].trim(X); if (L.chain) chain(X); if (L.watch) watch(X);
  // hem and cuffs
  if (tee) suit.add(band([[0, y0 - .012, 0, hw * .8, hd * .8], [0, y0 - .02, 0, hw * 1.03, hd * 1.05], [0, y0 + .005, 0, hw * 1.045, hd * 1.07], [0, y0 + .05, 0, hw * 1.02, hd * 1.03], [0, y0 + .1, 0, hw * .92, hd * .92]], { ns: q ? 18 : 32, e: .84 }), { c: bib ? L.pants.c : tone(C, () => .88), w: top3, weave: [bib ? 1 : 0, .5, 0, 0] });
  else suit.add(band([[0, y0 - .03, 0, hw * .8, hd * .8], [0, y0 - .04, 0, hw * .98, hd], [0, y0 - .03, 0, hw * 1.02, hd * 1.04], [0, y0 + .015, 0, hw * 1.03, hd * 1.05], [0, y0 + .035, 0, hw * 1.0, hd * 1.02], [0, y0 + .1, 0, hw * .9, hd * .9]], { ns: q ? 18 : 32, nv: q ? 5 : 9, e: .84 }), { c: bib ? L.pants.c : tone(C, (x, y) => .9 - .3 * sm(y0 - .03, y0 - .042, y)), w: top3, weave: [bib ? 1 : 0, 1, 0, bib ? 0 : 1], shine: .06 });
  const cr = tee ? R * 1.05 : R * .9; sided({ xL: sleeve }, 'x', 1, m => suit.add(band(tee ? [[0, -.03, 0, cr * .7, cr * .7], [0, -.035, 0, cr * 1.03, cr * 1.03], [0, .0, 0, cr * 1.05, cr * 1.05], [0, .03, 0, cr * .98, cr * .98]] : [[0, .012, 0, cr * .5, cr * .5], [0, -.006, 0, cr * .86, cr * .86], [0, .006, 0, cr * .97, cr * .97], [0, .045, 0, cr * .99, cr * .99], [0, .065, 0, cr * .88, cr * .88]], { ns: q ? 10 : 18 }), { m, c: tone(C, () => .92), w: W, weave: [0, 1, 0, .6], shine: .06 }));
  if (top.under) suit.add(band([[0, y0 - .1, 0, hw * .8, hd * .8], [0, y0 - .105, 0, hw * 1.0, hd * 1.02], [0, y0 - .09, 0, hw * 1.01, hd * 1.03], [0, y0 - .03, 0, hw * .9, hd * .9]], { ns: q ? 18 : 30, e: .84 }), { c: top.under, w: tail3(.5), weave: [0, .5, 0, .8] });
  // neck
  const nk = S.neck, chin = S.chin, hy = S.hr; suit.add(band([[0, y1 - .1, -.012, nk * 1.02, nk * 1.02], [0, y1 + .01, -.012, nk * 1.03, nk * 1.03], [0, y1 + .07, -.012, nk, nk], [0, chin + hy * .12, -.012, nk * 1.0, nk * 1.02], [0, chin + hy * .4, -.01, nk * 1.05, nk * 1.05]], { ns: q ? 12 : 20 }), { c: tone(L.skin, (x, y, z) => 1 - .3 * sm(y1 + .02, chin + .02, y) * (.6 + .4 * sm(-.05, .08, z))), w: (x, y) => [[B.chest, 1 - sm(y1 - .02, y1 + .06, y)], [B.neck, sm(y1 - .02, y1 + .06, y) * (1 - sm(chin - .02, chin + .1, y))], [B.head, sm(chin - .02, chin + .1, y)]], weave: SK });
  // arms under short sleeves, and hands
  if (tee) sided(J, 'arm', 1, m => suit.add(band([[0, -S.up - S.fore - .045, 0, S.hand * .1, S.hand * .1], [0, -S.up - S.fore - .03, 0, S.hand * .16, S.hand * .17], [0, -S.up - S.fore * .96, 0, S.arm * .62, S.arm * .7], [0, -S.up - S.fore * .75, 0, S.arm * .74, S.arm * .8], [0, -S.up - S.fore * .3, 0, S.arm * .98, S.arm * .98], [0, -S.up, .0, S.arm * .92, S.arm * .92], [0, -S.up * .6, .008, S.arm * 1.1, S.arm * 1.12], [0, -S.up * .2, 0, S.arm * 1.05, S.arm * 1.05]], { ns: q ? 10 : 16 }), { m, c: L.skin, w: W, weave: SK }));
  sided(J, 'hand', S.hand, m => suit.add(hand(q), { m, c: tone(L.skin, () => 1), w: W, weave: SK, shine: .3 }));
}
const SK = [0, 0, 0, -1];
function trousers(suit, L, J, q) {
  const S = L.body, P = L.pants, W = weigher(L, J), C = P.c, [r0, r1, r2] = S.leg, hipJ = J.legL, kn = J.shinL, an = [S.hipX * 1.12, .1, -.015], jean = P.kind !== 'plain', wv = [jean ? 1 : 0, jean ? 0 : .8, 0, 1];
  const g = crease(sculpt([{ a: [0, S.hip - .015, -.005], box: [S.hem[0] * .86, .08, S.hem[1] * .8], r: .075 }, { a: [hipJ[0], S.hip - .04, -.005], b: kn, r: r0, r2: r1, m: true, k: .03 }, { a: kn, b: an, r: r1, r2, m: true, k: .02 }].map(p => ({ k: .05, ...p, c: C })), { cell: fine(S, q), blend: .05 }), (x, y, z, nx, ny, nz) => {
    const a = Math.atan2(z, Math.abs(x) - S.hipX), o = x < 0 ? 2 : 0; return .006 * Math.sin(y * 52 + a * 1.5 + o) * (bump(y - kn[1], 0, .08) + 1.15 * bump(y - .13, 0, .07)) + .005 * Math.sin(y * 34 + a * 2 + o) * bump(y - S.hip + .1, 0, .08);
  });
  suit.add(g, { w: W, weave: wv, shine: jean ? .15 : .1 });
  sided({ xL: an }, 'x', 1, m => suit.add(band([[0, -.028, -.012, r2 * .7, r2 * .9], [0, -.055, -.016, r2 * 1.16, r2 * 1.46], [0, -.04, -.016, r2 * 1.22, r2 * 1.52], [0, .0, -.011, r2 * 1.14, r2 * 1.34], [0, .055, 0, r2 * .97, r2 * 1]], { ns: q ? 12 : 20 }), { m, c: tone(C, (x, y) => .92 - .35 * sm(.062, .05, y)), w: W, weave: wv }), 0);
}
function shoes(suit, L, J, q) {
  const S = L.body, K = L.shoes, f = S.foot, boot = K.kind === 'boots', ns = q ? 14 : 20, rows = list => band(list.map(([y, w, a, b]) => [0, y, (a - b) / 2, w, (a + b) / 2]), { ns, nv: list.length + (q ? 0 : 3), e: .86 });
  sided({ xL: [S.hipX * 1.13, 0, -.02] }, 'x', f, (m, s) => {
    const w = { m: new T.Matrix4().copy(m).multiply(new T.Matrix4().makeRotationY(.12)), w: jointOf('foot', s) };
    suit.add(rows([[.0, .02, .02, .02], [.0, .19, .56, .3], [.03, .215, .64, .345], [.1, .218, .645, .35], [.13, .2, .62, .335]]), { ...w, c: K.sole, shine: .3 });
    suit.add(rows(boot ? [[.1, .205, .62, .33], [.2, .205, .6, .31], [.27, .19, .5, .27], [.33, .165, .27, .2], [.4, .14, .16, .16], [.44, .12, .12, .13]] : [[.1, .205, .625, .335], [.19, .208, .61, .32], [.27, .19, .5, .27], [.35, .16, .28, .2], [.43, .14, .17, .165], [.5, .135, .15, .15], [.47, .1, .1, .12]]), { ...w, c: tone(K.c, (x, y, z, nx, ny) => .8 + .2 * sm(.02, .12, y)), weave: [0, boot ? 0 : .7, 0, 0], shine: boot ? .5 : .3 });
    if (!boot) { suit.add(rows([[.1, .182, .652, -.35], [.15, .186, .648, -.35], [.205, .17, .62, -.36], [.24, .115, .56, -.38], [.25, .02, .5, -.44]]), { ...w, c: K.sole, shine: .35 }); for (const [y, z] of [[.335, .35], [.385, .275], [.425, .2]]) suit.add(tube([[-.125, y - .085, z - .03], [-.07, y - .012, z], [0, y, z + .008], [.07, y - .012, z], [.125, y - .085, z - .03]], .02, 6, 5), { ...w, c: K.lace }); }
  }, 0);
}

/* ---------- hats, glasses and other extras, in head units ---------- */
// Trucker cap: stiff front panel, mesh back, curved bill.
const cap = (X, L) => {
  const o = L.hat, { front, back, bill } = o, { q, suit, M } = X, m = M.clone().multiply(new T.Matrix4().makeTranslation(0, .02, 0)).multiply(new T.Matrix4().makeRotationY(o.turned ? Math.PI : 0)).multiply(new T.Matrix4().makeRotationX(o.tilt ?? -.17)), y0 = .27, F = 1.02;
  const dome = (a, v, k = 1) => { const c = Math.cos(a), f = sm(-.2, .75, c), t = v * Math.PI / 2, r = Math.max(0, Math.cos(t)) ** mix(.62, .42, f), y = y0 + Math.sin(t) ** mix(1, .92, f) * mix(mix(.8, .93, f), .87, v ** 5) - (1 - v) * .2 * (c > .5 ? Math.min(1, (Math.sin(a) * 1.16) ** 2) : 1 - .7 * sm(1.05, 1.9, Math.abs(((a + Math.PI) % TAU) - Math.PI))); return [Math.sin(a) * .86 * r * k, y, c * (c > 0 ? .9 : .99) * r * k]; };
  for (const [mesh, col] of [[0, front], [1, back]]) { const fl = lin(col); suit.add(grid(q ? 12 : 22, q ? 6 : 12, (u, v) => { const a = mesh ? mix(F - .06, TAU - F + .06, u) : mix(-F, F, u), p = dome(a, v, mesh ? 1 : 1.012), s = Math.min(1, Math.min(u, 1 - u) * 14); return [...p, u * 58, v * 21, fl.map(x => x * mix(.8, 1, s) * (.88 + .12 * sm(0, .1, v)))]; }), { m, w: B.head, weave: mesh ? [0, 0, 1, 0] : [0, .25, 0, 0], shine: mesh ? .1 : .3 }); }
  if (L.hat.print) suit.add(grid(q ? 8 : 16, q ? 5 : 8, (u, v) => { const p = dome((u - .5) * 1.3, mix(.04, .62, v), 1.022); return [...p, ...suit.hatUV(u, v)]; }), { m, w: B.head, weave: [0, .25, 0, 2], c: front, shine: .3 });
  if (o.turned) { const arch = (u, r, k) => dome(Math.PI + .5 * r * Math.cos(u * Math.PI), .02 + .5 * r * Math.sin(u * Math.PI), k); suit.add(grid(16, 4, (u, v) => arch(u, v, 1.006), { flip: true }), { m, w: B.head, c: shade(L.hair.c, .5), weave: [0, 0, 0, 0] }); suit.add(grid(16, 3, (u, v) => arch(u, mix(.98, 1.1, v), 1.014 + .012 * Math.sin(v * Math.PI)), { flip: true }), { m, w: B.head, c: shade(back, .8) }); suit.add(grid(10, 3, (u, v) => dome(Math.PI + mix(-.5, .5, u), mix(-.02, .13, v), 1.02 + .012 * Math.sin(v * Math.PI))), { m, w: B.head, c: shade(back, .85) }); }
  suit.add(new T.SphereGeometry(.05, 10, 6), { m: m.clone().multiply(new T.Matrix4().makeTranslation(0, y0 + .87, -.02)), c: back, w: B.head });
  const lip = (u, v, up) => { const a = (u - .5) * 2, x = a * .74, e = Math.sqrt(1 - a * a * .999), z0 = Math.sqrt(Math.max(0, 1 - (x / .87) ** 2)) * .9; return [x * (1 + .06 * v), y0 - .015 - .2 * a * a - .09 * v * v + up, z0 - .04 + v * .52 * e ** .8]; }, top = lin(bill), low = lin(shade(o.under || bill, .72));
  suit.add(grid(q ? 12 : 24, q ? 8 : 14, (u, v) => { const b = v * TAU; return [...lip(u, .5 - .5 * Math.cos(b), Math.sin(b) * .02), u, v]; }, { flip: true }), { m, w: B.head, c: (x, y, z, nx, ny) => (ny < -.1 ? low : top), weave: [0, .3, 0, 0], shine: .3 });
};
// Farm hat with a pinched crown and a brim that lifts at the sides: woven straw, or smooth felt.
const straw = (X, L) => {
  const { c, band: ribbon, felt } = L.hat, weave = [0, felt ? .5 : 1.4, 0, 0], tall = felt ? .9 : .72, { q, suit, M } = X, m = M.clone().multiply(new T.Matrix4().makeRotationX(-.1)), y0 = .34, side1 = lin(c), low = lin(shade(c, .72)), rib = lin(ribbon);
  suit.add(grid(q ? 20 : 32, q ? 10 : 16, (u, v) => { const a = u * TAU, S1 = Math.sin(a), C = Math.cos(a), t = Math.min(1, v * 1.35), top = clamp((v - .74) / .26), r = mix(.9, .72, t) * (1 - top ** 2.2), pinch = .16 * sm(.2, 1, t) * bump(S1, 0, .5) * (C > 0 ? 1 : .5); return [S1 * .97 * r, y0 + t * tall + (1 - (1 - top) ** 2) * .03 - pinch * (1 - Math.min(1, Math.abs(S1 * r) * 2.4)) * 1.1, C * (C < 0 ? 1.18 : 1.04) * r, u * 6, v * 3, (v < .16 ? rib : side1).map(k => k * (.86 + .14 * t))]; }, { wrap: true }), { m, w: B.head, weave, shine: .15 });
  suit.add(grid(q ? 20 : 44, q ? 8 : 12, (u, v) => { const a = u * TAU, b = v * TAU, k = .5 - .5 * Math.cos(b), S1 = Math.sin(a), C = Math.cos(a), r = mix(.86, 1.5, k), lift = .3 * k * k * S1 * S1 - .13 * k * Math.abs(C); return [S1 * .97 * r, y0 + lift + Math.sin(b) * .022, C * 1.04 * r * mix(1, .94, k), u * 8, v * 2]; }, { wrap: true, flip: true }), { m, w: B.head, c: (x, y, z, nx, ny) => (ny < -.15 ? low : side1), weave, shine: .15 });
};
const glasses = ({ suit, M, q }, L) => { const c = L.glasses, w = B.head, shine = .8; for (const s of [1, -1]) { suit.add(new T.TorusGeometry(.235, .02, 6, q ? 16 : 28), { m: M.clone().multiply(new T.Matrix4().makeTranslation(s * .36, -.05, .89)).multiply(new T.Matrix4().makeRotationY(s * .42)), c, w, shine }); suit.add(tube([[s * .57, .0, .79], [s * .76, .0, .5], [s * .84, -.02, .05]], .018, 8, 6), { m: M, c, w, shine }); } suit.add(tube([[-.14, -.02, .97], [0, .01, 1.0], [.14, -.02, .97]], .018, 6, 6), { m: M, c, w, shine }); };
// Sunglasses with mirror lenses, on the nose or pushed up on a cap.
const shades = ({ suit, M, q }, { lens, up }) => {
  const at = up ? M.clone().multiply(new T.Matrix4().makeTranslation(0, .6, .03)).multiply(new T.Matrix4().makeRotationX(-.3)).multiply(new T.Matrix4().makeScale(.93, 1, 1)) : M, w = B.head, c = '#17181c', hi = lin(lens), lo = lin(shade(lens, .3)), square = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = (x * x + y * y) ** .5 / ((x ** 4 + y ** 4) ** .25 || 1); p.setXY(i, x * k * (1 + .07 * y), y * k); } g.computeVertexNormals(); return g; };
  for (const s of [1, -1]) {
    const m = at.clone().multiply(new T.Matrix4().makeTranslation(s * .35, -.06, .89)).multiply(new T.Matrix4().makeRotationY(s * .42)), g = square(new T.SphereGeometry(1, q ? 12 : 16, q ? 6 : 8)); suit.add(g, { m: m.clone().multiply(new T.Matrix4().makeScale(.27, .185, .05)), c: (x, y, z, nx, ny, nz, i) => blend3(hi, lo, sm(-.7, .8, g.attributes.position.getY(i))), w, shine: 1 });
    suit.add(square(new T.TorusGeometry(1, .13, 5, q ? 16 : 24)), { m: m.clone().multiply(new T.Matrix4().makeScale(.275, .19, .25)), c, w, shine: .8 }); suit.add(tube([[s * .57, .02, .79], [s * .8, .02, .5], [s * .87, 0, .05]], .028, 8, 6), { m: at, c, w, shine: .8 });
  }
  suit.add(tube([[-.13, -.01, .98], [0, .02, 1.02], [.13, -.01, .98]], .028, 6, 6), { m: at, c, w, shine: .8 });
};
const beard = ({ lock, on, r, q }, { wide, n: all, len }) => { const n = q ? Math.ceil(all * .6) : all; for (let i = 0; i < n; i++) { const th = (i / (n - 1) * 2 - 1) * wide, l = len * (.8 + r() * .4) * (1 - .45 * Math.abs(th) / 90), a = on(deg(th, -38), .02), b = on(deg(th, -50), .06); lock([a, b, [b[0] * .97, b[1] - l * .55, b[2] * .99], [b[0] * .8, b[1] - l, b[2] * .92]], .11, .055, { a: 6, b: 7, from: .25 }); } }; // hangs from the jaw; wide is how far round it goes, in degrees
const moustache = ({ lock }) => { for (const s of [1, -1]) lock([[-.02 * s, -.425, .93], [.14 * s, -.45, .925], [.3 * s, -.52, .84], [.42 * s, -.64, .74]], .07, .05, { mid: [0, -.45, 0], a: 10, b: 12 }); };
const HATS = { cap, straw };
function addHair(suit, wig, L, J, q) {
  const S = L.body, H = L.hair, M = new T.Matrix4().makeTranslation(0, S.chin + S.hr, 0).multiply(new T.Matrix4().makeScale(S.hr, S.hr, S.hr)), X = salon(suit, wig, L, J, q, M);
  STYLES[H.kind](X);
  const e = lin(L.skin), ink = lin(L.skinDark), er = L.head === 'man' ? 1.02 : 1.1; if (H.kind !== 'loose') for (const s of [1, -1]) suit.add(ear(q), { m: M.clone().multiply(new T.Matrix4().makeScale(s, 1, 1)).multiply(new T.Matrix4().makeTranslation(X.on(deg(93, -7))[0], -.17, -.04)).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(-.12, -.72, -.14))).multiply(new T.Matrix4().makeScale(er, er, er)), c: (() => { const k = ear(q).attributes.color; return (x, y, z, nx, ny, nz, i) => blend3(ink, e, clamp((k.getX(i) - .02) / .2)); })(), w: B.head, weave: SK, shine: .35 });
  if (L.hat) HATS[L.hat.kind](X, L); if (L.glasses) glasses(X, L); if (L.shades) shades(X, L.shades); if (L.beard) beard(X, L.beard); if (L.moustache) moustache(X);
}

/* ---------- moving ---------- */
// A pose: x y z hips shift (leg lengths), r* hip turn, b* back bend, h* head turn; per side: a forward, o out, i turn in, e elbow, w wrist, c finger curl, l arm stretch (arms are short next to a big head, so they stretch to reach over it); feet: fx fy fz place, fp toe pitch; hands: k = 1 puts the wrist at tx ty tz from the hips with the hand pointing along dx dy dz, q how far the elbow sticks out, v hand twist.
const side0 = { a: 0, o: 0, i: .1, e: .22, w: 0, c: .3, l: 1, fx: 0, fy: 0, fz: 0, fp: 0, k: 0, tx: 0, ty: 0, tz: 0, dx: 0, dy: -1, dz: 0, q: 1, v: 0 }, REST = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, bx: 0, by: 0, bz: 0, hx: 0, hy: 0, hz: 0 };
for (const s of 'LR') for (const k in side0) REST[k + s] = side0[k];
const arc = (t, a, b) => (t <= a || t >= b ? 0 : sin(Math.PI * (t - a) / (b - a))), hold = (t, a, b, c, d) => sm(a, b, t) * (1 - sm(c, d, t));
const HOLD = ['tx', 'ty', 'tz', 'dx', 'dy', 'dz', 'q', 'v']; // a hand that lets go keeps its last place while it fades out
const both = (o, k, v) => { o[k + 'L'] = o[k + 'R'] = v; };
const stride = (o, p, reach, lift) => { for (const [s, f] of [['L', 0], ['R', .5]]) { const u = (p + f) % 1, st = u < .5; o['fz' + s] = st ? mix(reach, -reach, u * 2) : mix(-reach, reach, ease(u * 2 - 1)); o['fy' + s] = st ? 0 : lift * sin(Math.PI * (u * 2 - 1)); o['fp' + s] = st ? .32 * (1 - sm(0, .1, u)) * -1 + .75 * sm(.3, .5, u) : mix(.75, -.32, sm(.5, .95, u)); } };
// Everybody stands in their own way. Places are for the left hand, in board units from the hips; S is the body, the same numbers mirrored for the right.
const put = (o, s, [tx, ty, tz], [dx, dy, dz], c, q = 1, v = 0) => Object.assign(o, { ['k' + s]: 1, ['tx' + s]: tx, ['ty' + s]: ty, ['tz' + s]: tz, ['dx' + s]: dx, ['dy' + s]: dy, ['dz' + s]: dz, ['c' + s]: c, ['q' + s]: q, ['v' + s]: v });
const STANDS = {
  pocket(o, S) { put(o, 'L', [S.hem[0] * .95, S.hemY - S.hip + .03, S.hem[1] * .5], [-.35, -1, .1], .3, 1.3); },
  hip(o, S) { put(o, 'L', [S.hem[0] + .05, S.hemY - S.hip + .1, .0], [-.8, -.4, .25], 1.3, 1.6); o.x -= .03; o.rz += .03; o.bz -= .04; },
  hips(o, S) { STANDS.hip(o, S); put(o, 'R', [S.hem[0] + .05, S.hemY - S.hip + .1, .0], [-.8, -.4, .25], 1.3, 1.6); o.x += .03; o.rz -= .03; o.bz += .04; },
  pouch(o, S) { for (const s of 'LR') put(o, s, [S.hem[0] * .68, S.hemY - S.hip + .13, S.hem[1] * .86], [-1, -.25, -.35], .5, 1.1); },
  clasp(o, S) { for (const s of 'LR') put(o, s, [.09, S.hemY - S.hip + .1, S.hem[1] + .085], [-.9, -.45, .1], .9, 1); },
  onePocket(o, S) { put(o, 'R', [S.hem[0] * .68, S.hemY - S.hip + .13, S.hem[1] * .86], [-1, -.25, -.35], .5, 1.1); o.x += .035; o.rz -= .035; o.bz += .05; o.hz += .05; o.aL += .12; o.oL += .1; o.eL += .15; },
  jacket(o, S) { put(o, 'R', [S.hem[0] * .86, S.hemY - S.hip + .13, S.hem[1] * .8], [-.9, -.35, -.3], .5, 1.2); },
  straps(o, S) { for (const s of 'LR') put(o, s, [S.chest[0] * .56, S.shY - S.hip - .17, S.chest[1] + .055], [-.5, .75, .1], 1.1, 1.2); },
};
const over = S => clamp((S.chin + S.hr * 2 + .05 - S.shY) / (S.up + S.fore), 1, 2.3); // how far an arm has to stretch, cartoon style, to get past the top of the head
const small = S => sm(1.6, 2.3, over(S)); // 0 = long arms, 1 = the shortest arms next to the biggest head
const MOVES = { // name: [seconds, (t seconds, p = 0..1, o pose, L look)]
  idle: [4.8, (t, p, o, L) => { const b = sin(p * TAU * 2); o.y = -.012 + b * .006; o.bx = .02 + b * .014; o.x = .035 * sin(p * TAU); o.rz = -.022 * sin(p * TAU); o.bz = .03 * sin(p * TAU); o.hy = .1 * sin(p * TAU + .8); o.hz = .045 * sin(p * TAU + 2); o.hx = -.02 - b * .012; for (const s of 'LR') { o['a' + s] = .04 + .03 * b; o['o' + s] = .02 + .015 * b; } o.fxL = o.fxR = .06; STANDS[L.stand]?.(o, L.body); }],
  walk: [.86, (t, p, o) => { stride(o, p, .36, .17); const a = p * TAU; o.y = -.035 + .03 * cos(a * 2 + .6) * -1; o.ry = .16 * cos(a); o.by = -.3 * cos(a); o.rz = .05 * sin(a); o.bz = -.04 * sin(a); o.bx = .06; o.x = -.03 * sin(a); o.hy = .12 * cos(a); o.hx = .02 + .03 * cos(a * 2); o.aL = -.62 * cos(a); o.aR = .62 * cos(a); o.eL = .42 - .22 * cos(a); o.eR = .42 + .22 * cos(a); both(o, 'o', .05); }],
  run: [.56, (t, p, o) => { stride(o, p, .52, .5); const a = p * TAU, h = Math.abs(sin(a + .5)); o.y = -.1 + .17 * h; o.rx = .1; o.bx = .2; o.ry = .24 * cos(a); o.by = -.46 * cos(a); o.hx = -.16; o.hy = .2 * cos(a); o.aL = .1 - 1.05 * cos(a); o.aR = .1 + 1.05 * cos(a); both(o, 'e', 1.55); both(o, 'c', 1.1); both(o, 'o', .16); both(o, 'i', .3); }],
  hop: [.3, (t, p, o) => { const up = sin(Math.PI * p), c = bump(p, 0, .13) + bump(p - 1, 0, .13); o.y = -.17 * c; for (const [s, k] of [['L', 1], ['R', -1]]) { o['fy' + s] = up * (.2 + .05 * k); o['fz' + s] = .13 * up * k; o['fp' + s] = .5 * up; o['a' + s] = .7 * up - .45 * c; o['o' + s] = .12 + .55 * up; o['e' + s] = .45 + .45 * up; } o.bx = .2 * c - .04 * up; o.hx = -.12 * c - .06 * up; }], // the stage lifts and moves the whole person; one hop lasts exactly one step
  jump: [.95, (t, p, o, { body: S }) => { const up = arc(p, .28, .8), c = hold(p, 0, .17, .2, .33) + bump(p - .86, 0, .07) * .8; o.y = .95 * up - .3 * c; for (const [s, k] of [['L', 1], ['R', .6]]) { o['fy' + s] = up * (.86 + .22 * k); o['fz' + s] = up * (k > .8 ? .14 : -.16); o['fp' + s] = .55 * up; o['a' + s] = -.8 * c + .3 * up; o['o' + s] = .12 + 1.95 * up; o['e' + s] = .35 + .3 * up; o['i' + s] = .1 - 1.2 * up; o['c' + s] = .3 - .25 * up; o['l' + s] = mix(1, over(S), .4 * up); } o.bx = .42 * c - .1 * up; o.hx = -.3 * c - .14 * up; o.rx = .1 * c; }],
  cheer: [1.3, (t, p, o, { body: S }) => { const q = (p * 2) % 1, up = arc(q, .16, .76), c = bump(q - .02, 0, .1) + bump(q - .92, 0, .1), w = sin(p * TAU); o.y = .34 * up - .1 * c; for (const [s, k] of [['L', 1], ['R', -1]]) { o['fy' + s] = up * (.36 + .1 * (p < .5 === k > 0 ? 1 : 0)); o['fp' + s] = .5 * up; o['fx' + s] = .1; o['a' + s] = .25 + .1 * up; o['o' + s] = 2.42 + .22 * up + .1 * w * k; o['e' + s] = .55 - .3 * up; o['i' + s] = -1.2; o['c' + s] = .05; o['l' + s] = mix(1, over(S), .5 + .3 * small(S) + .15 * up); } o.bx = -.07; o.rz = .06 * w; o.bz = -.07 * w; o.hz = .09 * w; o.hx = -.14; }],
  sad: [3.2, (t, p, o) => { const b = sin(p * TAU); o.y = -.045 + b * .006; o.bx = .17 + .02 * b; o.hx = .03 + .03 * b; o.hy = .1 * sin(p * TAU + 1); o.hz = .1; for (const s of 'LR') { o['a' + s] = .2; o['o' + s] = -.02; o['e' + s] = .16; o['i' + s] = .2; } o.rx = .03; o.fxL = .02; o.fxR = .02; }],
  sit: [3, (t, p, o, { body: S }) => { // on a seat: thighs level, shins down, hands on the wheel. Legs too short to bend over the edge of the seat stick out, like a small child's
    const b = sin(p * TAU), l = S.hip * .48 - .02, out = 1.35 * clamp((.36 - l) / .12), k = clamp((.64 - S.chin + S.hip) / .24), up = .05 * k, back = .07 * k; // short riders sit up and lean back, so the chin clears the wheel
    o.y = up / S.hip; o.z = -back / S.hip; o.bx = .02 + b * .01 - .14 * k; o.hx = .02 + .08 * k; o.hy = .06 * sin(p * TAU + 1);
    for (const s of 'LR') { put(o, s, [.21 + .17 * S.hand, .385 - up + .006 * b, .565 - .8 * S.hand + back], [-.15, .05, 1], .8, .5); o['fx' + s] = .06; o['fz' + s] = (l + l * sin(out) + .03 - back) / S.hip; o['fy' + s] = (S.hip - l * cos(out) - .02 + up) / S.hip - S.foot * .27 / S.hip; o['fp' + s] = -.5 * out; }
  }],
  wave: [1.5, (t, p, o, { body: S }) => { const w = sin(p * TAU * 2), b = sin(p * TAU); o.x = -.04; o.rz = .03; o.bz = .07; o.hz = -.1; o.hy = -.05; o.y = -.012 + .006 * b; o.aR = .22; o.oR = 1.95 + .2 * small(S) + .06 * w; o.eR = 1.05 - .4 * small(S) + .32 * w; o.lR = mix(1, over(S), .35 * small(S)); o.iR = -1.5; o.cR = .02; o.aL = .06; o.fxL = o.fxR = .06; }],
  bonk: [.92, (t, p, o, { body: S, hair: H }) => { const h = Math.min(1, .55 / S.hip), c = hold(p, 0, .22, .27, .4), up = arc(p, .32, .86), e = bump(p - .93, 0, .06), f = hold(p, .27, .42, .72, .92); o.y = -.36 * c + h * up - .18 * e; o.bx = .45 * c - .12 * f + .15 * e; o.hx = -.42 * c - .38 * f; o.aR = -.5 * c + (H.kind === 'loose' ? .4 : .12) * f; o.oR = .1 + 2.5 * f; o.lR = mix(1, over(S) * (H.kind === 'loose' || H.tieAt?.[1] > 40 ? 1.12 : 1), f); o.eR = .9 * c + .3 * f + .1; o.cR = 1.5 * Math.max(c, f) + .3; o.iR = .1 - 1.3 * f; o.bz = -.16 * f; o.hz = .2 * f; o.aL = -.6 * c - .35 * f; o.oL = .15 + .5 * f; o.eL = .4 + .6 * f; o.cL = .3 + 1.1 * f; o.fyL = up * (h + .28); o.fyR = up * (h - .02); o.fzL = up * .2; o.fzR = -up * .16; both(o, 'fp', .6 * up); o.by = .18 * f; }], // tall people jump lower, so the fist meets the die and the head stays under it. The arm goes up in front of long hair; that and a high ponytail need more reach
  dizzy: [1.9, (t, p, o) => { const a = p * TAU; o.x = .1 * sin(a); o.z = .06 * cos(a); o.y = -.06; o.rz = -.1 * sin(a); o.rx = .08 * cos(a); o.bz = -.1 * sin(a + .5); o.bx = .06 + .1 * cos(a + .5); o.hz = .24 * sin(a + 1); o.hx = .05 + .18 * cos(a + 1); for (const [s, k] of [['L', 1], ['R', -1]]) { o['a' + s] = .35 + .25 * sin(a + k); o['o' + s] = .5 + .16 * cos(a + k); o['e' + s] = .7; o['fx' + s] = .14; } o.fyL = .07 * Math.max(0, sin(a)); o.fyR = .07 * Math.max(0, -sin(a)); }],
};

// The shape and clothes of each look are made once and shared: the lobby, the board, the round picture and a hired helper all use the same ones.
const shapes = new Map();
function shapeOf(L, J, q) {
  const key = JSON.stringify([L, q]); if (shapes.has(key)) return shapes.get(key);
  const low = q === 'low', suit = new Suit(), wig = new Suit(), wear = wearSheet(L, J, q === 'high' ? 1 : .55); suit.hatUV = wear.hatUV;
  dress(suit, L, J, low); trousers(suit, L, J, low); shoes(suit, L, J, low); addHair(suit, wig, L, J, low);
  const o = { wear, geo: suit.geometry(), locks: wig.geometry(), head: headGeo(L, low) }; o.geo.computeBoundingBox(); o.locks.computeBoundingBox(); for (const g of [o.geo, o.locks, o.head]) g.userData.shared = true;
  shapes.set(key, o); return o;
}
export function makePerson(look, { q = quality() } = {}) {
  const L = look, S = L.body, J = joints(L), group = new T.Group(), { wear, geo, locks, head } = shapeOf(L, J, q), body = new T.SkinnedMesh(geo, bodyMaterial(wear.map, wear.box)), bones = BONES.map(n => Object.assign(new T.Bone(), { name: n }));
  body.castShadow = body.receiveShadow = true; body.boundingSphere = new T.Sphere(V(0, S.chin / 2, 0), S.chin * 1.6);
  for (const n of BONES) {
    const k = /[LR]$/.test(n) ? n.at(-1) : '', b = bones[B[n]], p = J[n], up = HANGS_ON[k ? n.slice(0, -1) : n], dad = up && (B[up] === undefined ? up + k : up), o = dad ? J[dad] : [0, 0, 0], turn = k === 'R' ? -OUT : OUT;
    (dad ? bones[B[dad]] : body).add(b); b.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
    if (/^(fore|hand|fing)/.test(n)) b.position.applyAxisAngle(V(0, 0, 1), -turn); if (/^arm/.test(n)) b.rotation.z = turn;
  }
  group.add(body); body.updateMatrixWorld(true); const skeleton = new T.Skeleton(bones); body.bind(skeleton);
  const hair = new T.SkinnedMesh(locks, hairMaterial()); hair.castShadow = true; hair.boundingSphere = body.boundingSphere; group.add(hair); hair.bind(skeleton, body.matrixWorld);
  const F = faceMaterial(L, q === 'high' ? 1 : .6), U = F.U, face = new T.Mesh(head, F.m); face.castShadow = true; face.scale.setScalar(S.hr); face.position.set(0, S.chin + S.hr - J.head[1], -J.head[2]); bones[B.head].add(face);
  const height = Math.max(geo.boundingBox.max.y, locks.boundingBox.max.y);

  const leg = S.hip, l1 = J.legL[1] - J.shinL[1], l2 = J.shinL[1] - J.footL[1], reach = S.up + S.fore, clear = Math.asin(clamp((S.hem[0] + S.hand * .16 + .012 - S.shX) / reach, .06, .5));
  let now = { ...REST }, from = { ...REST }, name = 'idle', time = 0, fade = 1, once = false, rate = 1, feel = 'happy', blink = 1.2 + Math.random() * 3, gaze = 1, eyes = [0, 0], glance = [0, 0]; const turn = [0, 0], rnd = Math.random;
  const eu = new T.Euler(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), v = V(), set = (n, x, y, z, order = 'XYZ') => bones[B[n]].quaternion.setFromEuler(eu.set(x, y, z, order));
  const DOWN = V(0, -1, 0), aim = V(), bend = V(), pole = V(), T0 = V(), Qc = new T.Quaternion(), Qa = new T.Quaternion(), Qh = new T.Quaternion(), rest = n => V(...J[n]).sub(V(...J[HANGS_ON[n]])), up1 = rest('spine'), up2 = rest('chest'), offs = V(...J.armL).sub(V(...J.chest));
  // Puts a hand where the pose wants it: bends the elbow to the right length, points the arm, then turns the elbow outward. Leaves the turns in Qa (arm) and Qh (hand).
  function reachFor(o, s, k) {
    const sp = bones[1].quaternion; Qc.copy(sp).multiply(bones[2].quaternion).invert();
    T0.set(k * o['tx' + s], o['ty' + s], o['tz' + s]).sub(up1).sub(v.copy(up2).applyQuaternion(sp)).applyQuaternion(Qc); aim.copy(offs); aim.x *= k; T0.sub(aim);
    const d0 = T0.length(), l = clamp(d0 / (S.up + S.fore) * 1.002, 1, 1.7), a = S.up * l, b = S.fore * l, d = clamp(d0, Math.abs(a - b) + .02, (a + b) * .999), e = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
    T0.normalize(); bend.set(0, -a - b * cos(e), b * sin(e)).normalize(); Qa.setFromUnitVectors(bend, T0); aim.set(0, -1, 0).applyQuaternion(Qa); aim.addScaledVector(T0, -aim.dot(T0)); pole.set(k * o['q' + s], -.5, -.6).applyQuaternion(Qc); pole.addScaledVector(T0, -pole.dot(T0));
    if (aim.lengthSq() > 1e-6 && pole.lengthSq() > 1e-6) Qa.premultiply(Q2.setFromAxisAngle(T0, Math.atan2(bend.crossVectors(aim, pole).dot(T0), aim.dot(pole))));
    Q2.copy(Qa).multiply(Qh.setFromAxisAngle(bend.set(1, 0, 0), -e)); aim.set(k * o['dx' + s], o['dy' + s], o['dz' + s]).normalize().applyQuaternion(Qc).applyQuaternion(Q2.invert()); Qh.setFromUnitVectors(DOWN, aim).multiply(Q2.setFromAxisAngle(bend.set(0, 1, 0), k * o['v' + s])); return [e, l];
  }
  function pose(o) {
    const h = bones[0]; h.position.set(o.x * leg, leg + o.y * leg, o.z * leg); set('hips', o.rx, o.ry, o.rz); set('spine', o.bx * .45, o.by * .45, o.bz * .45); set('chest', o.bx * .55, o.by * .55, o.bz * .55); set('neck', o.hx * .3 - .04, o.hy * .3, o.hz * .3); set('head', o.hx * .7 - .1, o.hy * .7, o.hz * .7);
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      const out = o['o' + s], w = o['k' + s]; let e = o['e' + s], l = o['l' + s];
      set('arm' + s, -o['a' + s], -k * o['i' + s], k * (out < 1 ? Math.max(clear * (1 - clamp(Math.abs(o['a' + s]) - .9)), 0) + out : out), 'ZXY'); set('hand' + s, -o['w' + s], 0, 0); set('fing' + s, 0, 0, -k * o['c' + s]);
      if (w > 0) { const [e1, l1] = reachFor(o, s, k); e = mix(e, e1, w); l = mix(l, l1, w); bones[B['arm' + s]].quaternion.slerp(Qa, w); bones[B['hand' + s]].quaternion.slerp(Qh, w); }
      set('fore' + s, -e, 0, 0); bones[B['fore' + s]].position.y = -S.up * l; bones[B['hand' + s]].position.y = -S.fore * l;
      const j = bones[B['leg' + s]].position, tip = sin(o['fp' + s]) * S.foot, up = Math.max(o['fy' + s] * leg, tip > 0 ? tip * .6 : -tip * .32); v.set(k * (S.hipX * 1.12 + o['fx' + s] * leg), J.footL[1] + up, o['fz' + s] * leg - .02).sub(h.position).applyQuaternion(Q.copy(h.quaternion).invert()).sub(j);
      const D = clamp(v.length(), Math.abs(l1 - l2) + .02, (l1 + l2) * .9995), A = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), K = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1)), pitch = Math.atan2(v.z, Math.hypot(v.x, v.y)), roll = Math.atan2(v.x, -v.y);
      set('leg' + s, -(pitch + A), 0, roll, 'ZXY'); set('shin' + s, K, 0, 0); set('lap' + s, -Math.max(0, pitch + A), 0, roll, 'ZXY'); Q2.copy(h.quaternion).multiply(bones[B['leg' + s]].quaternion).multiply(bones[B['shin' + s]].quaternion).invert(); bones[B['foot' + s]].quaternion.copy(Q2).multiply(Q.setFromEuler(eu.set(o['fp' + s], 0, 0)));
    }
  }
  // Hair follows late, like a soft spring: it feels the head start, stop, land and tip over.
  // Hair that lies over a shoulder goes behind it when that arm is raised, and hangs clear of the sleeve when the hands are on a wheel.
  const loose = L.hair.kind === 'loose', lies = L.hair.tail?.path?.at(-1), front = lies?.[2] > 0, tails = ['L', 'R'].map(s => ({ s: lies && L.hair.ties !== 2 ? (lies[0] < 0 ? 'R' : 'L') : s, b: ['tail', 'mid', 'tip'].map(k => bones[B[k + s]]), x: 0, z: 0, vx: 0, vz: 0 })), soft = loose ? .4 : 1, wp = V(), last = V(), vel = V(), kick = V(); let fresh = true;
  function swing(dt) {
    bones[B.head].getWorldPosition(wp); if (fresh) { last.copy(wp); vel.set(0, 0, 0); fresh = false; }
    kick.copy(wp).sub(last).divideScalar(dt * group.getWorldScale(v).y); last.copy(wp); v.copy(kick).sub(vel).clampScalar(-4, 4); vel.copy(kick); v.applyQuaternion(group.getWorldQuaternion(Q).invert());
    const tipX = -.75 * (now.hx + now.bx + now.rx), tipZ = -.75 * (now.hz + now.bz + now.rz), fade = Math.exp(-7 * dt);
    for (const t of tails) {
      t.vx = (t.vx + (tipX - t.x) * 95 * dt + v.z * .9 + v.y * .55) * fade; t.vz = (t.vz + (tipZ - t.z) * 95 * dt - v.x * .9) * fade; t.x = clamp(t.x + t.vx * dt, -.75, .75); t.z = clamp(t.z + t.vz * dt, -.75, .75);
      const x = (front ? clamp(t.x, -.5, .1) : Math.max(t.x, -.2)) * soft, up = sm(...(loose ? [.5, 1.3] : [.9, 1.7]), now['o' + t.s]), held = now['k' + t.s] * sm(.3, .36, now['tz' + t.s]) * (t.s === 'L' ? .3 : -.3), draped = lies?.[2] > .2;
      t.b.forEach((b, i) => b.rotation.set(loose ? (i ? up * .9 : x * .55) : x * (.55 - i * .05) + draped * (up * .75 + Math.abs(held) * .8) * (1 - i * .4), 0, (loose && i ? 0 : t.z * soft * (.55 - i * .05)) + draped * held * (1 - i * .4)));
    }
  }
  const lids = n => { U.liR.value = F.at['lid' + n].r; U.whR.value = F.at['white' + n].r; };
  function show() { const [l, m, , , k] = FEEL[feel]; lids(l); U.moR.value = F.at['mouth' + m].r; U.irisK.value = k * (L.face.iris || 1); U.irR.value = F.at[feel === 'dizzy' ? 'iris1' : 'iris0'].r; }
  const me = {
    group, height, headY: S.chin + S.hr, hip: S.hip,
    play(n, { once: o = false, speed = 1 } = {}) { if (n !== name || o || once || n === 'hop') { // a hop starts over on every space; standing, walking and sitting carry on
      from = { ...now }; fade = 0; time = 0; } name = n; once = o; rate = speed; return MOVES[n][0] / speed; },
    face(n) { feel = n; show(); },
    update(dt) {
      time += dt * rate; let len = MOVES[name][0]; if (once && time >= len) { from = { ...now }; fade = 0; time = 0; name = 'idle'; once = false; rate = 1; len = MOVES.idle[0]; }
      const o = { ...REST }; MOVES[name][1](time, (time / len) % 1, o, L); for (const i of [0, 1]) turn[i] += ((name === 'idle' || name === 'sit' ? glance[i] : 0) - turn[i]) * Math.min(1, dt * 5); o.hy += turn[0]; o.hx += turn[1]; fade = Math.min(1, fade + dt / (name === 'hop' ? .05 : .16)); const f = ease(fade); for (const s of 'LR') for (const k of HOLD) if (!o['k' + s]) o[k + s] = now[k + s]; for (const k in o) now[k] = f < 1 ? mix(from[k], o[k], f) : o[k]; pose(now);
      if (dt > 0) swing(Math.min(dt, .04));
      const E = FEEL[feel]; U.browP.value.z += (E[2] - U.browP.value.z) * Math.min(1, dt * 14); U.browP.value.w += ((L.face.brow.rot || 0) + E[3] - U.browP.value.w) * Math.min(1, dt * 14);
      blink -= dt; if (blink < .14 && feel !== 'dizzy') { lids(blink > .1 || blink < .03 ? 1 : 2); if (blink < 0) { blink = 1.6 + rnd() * 3.6; show(); } }
      gaze -= dt; if (gaze < 0) { gaze = .8 + rnd() * 2.4; glance = rnd() < .55 ? [0, 0] : [(rnd() - .5) * .8, (rnd() - .6) * .16]; eyes = glance[0] ? [glance[0] * .09, -glance[1] * .12] : rnd() < .5 ? [0, 0] : [(rnd() - .5) * .07, (rnd() - .6) * .03]; } const e = U.eyeP.value; e.z += (eyes[0] - e.z) * Math.min(1, dt * 25); e.w += (eyes[1] - e.w) * Math.min(1, dt * 25);
    },
    dispose() { group.removeFromParent(); body.material.dispose(); skeleton.dispose(); F.dispose(); },
  };
  show(); me.update(0); fade = 1; me.update(0); time = rnd() * 4; return me; // so a crowd does not breathe in step
}

/* ---------- looks ---------- */
const FACE = { ex: .36, ey: -.05, ew: .21, up: .158, lo: .136, tilt: .025, lashes: true, blush: .25, nose: 1, nd: 0, cheek: 1, mw: .3, my: -.545, brow: { x: .37, y: .245, w: .2, th: .04, arch: .04, c: '#3a2115', rot: .1 } };
const GUY = { ...FACE, ex: .335, ew: .18, up: .108, lo: .084, tilt: .008, lashes: false, iris: .76, blush: .15, nose: 1.45, wings: true, mw: .345, my: -.565, brow: { x: .34, y: .15, w: .21, th: .06, arch: .026, c: '#2c1a11', rot: 0 } };
const FAIR = { skin: '#ffbe90', skinDark: '#ea8a5c', skinLight: '#ffd9b4', blush: '#f4604c', line: '#9c4a2c', lip: '#ee9478', lash: '#1d100c', iris: '#6b3b1c' };
const TAN = { ...FAIR, skin: '#f3ae7c', skinDark: '#cf7a48', skinLight: '#ffcfa0', line: '#7d3a20', lip: '#dc7f64' };
const chain = ({ suit, S, L, roof, front, q }) => { // small flat links lying on the shirt, with or without something hanging on it
  const n = 34, gold = L.chain.gold, hi = lin(gold ? '#ffe39a' : '#f4f6f9'), lo = lin(gold ? '#b9822a' : '#a4adba'); for (const [w, h, dy] of L.chain.parts || []) { const y = S.shY - .075 + dy; suit.add(new T.BoxGeometry(w, h, .014), { m: new T.Matrix4().makeTranslation(0, y, front(0, y) + .014), c: L.chain.c, w: B.chest, shine: .8 }); } suit.add(grid(n * (q ? 2 : 6), q ? 4 : 6, (u, v) => { const a = u * TAU, b = v * TAU, x = Math.sin(a), z = Math.cos(a), R0 = S.neck * 1.3 + .008 * Math.max(0, z), l = Math.abs(Math.sin(u * n * Math.PI)), r = .0065 + .0065 * l ** .6; return [x * (R0 + Math.cos(b) * r), roof(x * R0, -.012 + z * R0) + .007 + .007 * Math.max(0, z) + Math.sin(b) * r, -.012 + z * (R0 + Math.cos(b) * r), u, v, blend3(lo, hi, l)]; }, { wrap: true, flip: true }), { w: B.chest, shine: .8 });
};
const watch = ({ suit, S, J, q }) => { const r = S.arm * .8, at = new T.Matrix4().makeTranslation(...J.handL).multiply(new T.Matrix4().makeRotationZ(OUT)), w = B.foreL; suit.add(band([[0, .015, 0, r * .9, r * .95], [0, .012, 0, r * 1.1, r * 1.16], [0, .058, 0, r * 1.12, r * 1.18], [0, .055, 0, r * .9, r * .95]], { ns: q ? 12 : 20 }), { m: at, c: '#17181c', w, shine: .4 }); const d = at.clone().multiply(new T.Matrix4().makeTranslation(r * 1.1, .035, 0)).multiply(new T.Matrix4().makeRotationZ(-Math.PI / 2)); suit.add(new T.CylinderGeometry(.05, .054, .026, q ? 12 : 20), { m: d, c: '#22242a', w, shine: .85 }); suit.add(new T.CylinderGeometry(.038, .038, .03, q ? 12 : 20), { m: d, c: '#3c5a7d', w, shine: .95 }); };
export const LOOKS = {
  dad: { ...TAN, iris: '#54301a', head: 'man', stand: 'pocket', seed: 3, face: { ...GUY, beard: true }, body: { chin: 1.7, hr: .395, shY: 1.55, shX: .31, hip: .9, hipX: .146, up: .36, fore: .32, hand: .25, foot: .44, armR: .118, arm: .088, neck: .15, chest: [.32, .215], hem: [.285, .2], hemY: .82, leg: [.142, .118, .104] },
    hair: { kind: 'under', c: '#462b1e', l: '#7a5437' }, hat: { kind: 'cap', front: '#f7f6f4', back: '#4a4e5a', bill: '#eeeef2', under: '#d4d5e2', print: 'cap' },
    top: { kind: 'tee', c: '#26262e', print: 'logo', printW: .31, printY: .22 }, pants: { kind: 'jeans', c: '#4a76b4' }, shoes: { kind: 'boots', c: '#8a5a34', sole: '#4a2f1e' }, chain: true, watch: true },
  mom: { ...FAIR, iris: '#7a4722', head: 'woman', stand: 'jacket', seed: 8, face: { ...FACE, ex: .35, ew: .204, up: .15, lo: .126, nose: .95, nd: .01, mw: .325, my: -.555, brow: { ...FACE.brow, c: '#85552e', th: .042, arch: .05 } }, body: { chin: 1.525, hr: .375, shY: 1.4, shX: .222, hip: .86, hipX: .108, up: .31, fore: .28, hand: .22, foot: .36, armR: .08, neck: .095, chest: [.205, .145], hem: [.215, .16], hemY: .8, leg: [.107, .086, .078], bust: true },
    hair: { kind: 'loose', len: 1.75, vol: .165, wave: .1, c: '#cb8d45', root: '#6e4526', tip: '#e6b05e', l: '#ffe2a6' },
    top: { kind: 'jacket', c: '#3d9468', shirt: '#ff7f63' }, pants: { kind: 'jeans', c: '#3f66a6' }, shoes: { kind: 'boots', c: '#a06a3c', sole: '#5b3a22' } },
  ky: { ...FAIR, skin: '#fab689', iris: '#5a3a26', head: 'teen', stand: 'hip', seed: 2, face: { ...FACE, ex: .33, ey: -.015, ew: .184, up: .132, lo: .108, tilt: .04, blush: .18, nose: 1.08, nd: .035, cheek: .6, mw: .29, my: -.59, brow: { ...FACE.brow, x: .345, y: .25, w: .195, th: .044, arch: .056 } }, body: { chin: 1.4, hr: .37, shY: 1.28, shX: .2, hip: .82, hipX: .1, up: .285, fore: .26, hand: .205, foot: .35, armR: .073, neck: .092, chest: [.188, .138], hem: [.198, .148], hemY: .76, leg: [.098, .08, .073] },
    hair: { kind: 'tied', c: '#4b2c20', l: '#8d5a42', tie: '#39424f', tieAt: [180, -20], tail: { len: 1.7, fat: .19, path: [[-.26, -.5, -1], [-.62, -.78, -.62], [-.74, -1.12, -.04], [-.68, -1.55, .42], [-.56, -2.15, .46]] } },
    top: { kind: 'zip', c: '#76869f', lining: '#4f5f82' }, pants: { kind: 'plain', c: '#2b2b33' }, shoes: { kind: 'sneakers', c: '#5b6b86', sole: '#eeebf2', lace: '#e9edf5' } },
  kinleigh: { ...FAIR, skin: '#f5b07c', skinDark: '#d8814c', skinLight: '#ffd0a2', head: 'round', stand: 'pouch', seed: 5, face: { ...FACE, ex: .37, ey: -.07, ew: .216, up: .172, lo: .15, tilt: .01, blush: .3, nose: .92, cheek: 1.5, mw: .275, my: -.535, brow: { ...FACE.brow, y: .235, w: .185, th: .046, arch: .03 } }, body: { chin: 1.17, hr: .37, shY: 1.06, shX: .195, hip: .67, hipX: .104, up: .235, fore: .215, hand: .2, foot: .32, armR: .078, neck: .1, chest: [.205, .15], hem: [.232, .172], hemY: .57, leg: [.103, .085, .076] },
    hair: { kind: 'tied', c: '#4a2a1a', l: '#a06a40', tie: '#2f55c4', tieAt: [180, -14], wisps: 1, tail: { len: 1.3, fat: .2, path: [[.3, -.42, -1], [.72, -.68, -.62], [.9, -.95, -.05], [.8, -1.3, .42], [.66, -1.78, .5]] } },
    top: { kind: 'hoodie', c: '#f28a60', strings: '#ffb98a', under: '#2f55c4' }, pants: { kind: 'plain', c: '#3a3a78' }, shoes: { kind: 'sneakers', c: '#ff9a62', sole: '#eeebf2', lace: '#ffffff' } },
  haizley: { ...TAN, skin: '#e8a36e', skinDark: '#bf6c38', skinLight: '#fac392', blush: '#d9482f', lip: '#cc6a52', iris: '#3d2517', head: 'heart', stand: 'onePocket', seed: 7, face: { ...FACE, ex: .35, ew: .206, up: .146, lo: .118, tilt: .078, blush: .22, nose: 1.02, mw: .325, my: -.55, brow: { ...FACE.brow, c: '#1c120e', y: .225, w: .19, th: .048, rot: .16 } }, body: { chin: 1.025, hr: .36, shY: .94, shX: .18, hip: .59, hipX: .098, up: .205, fore: .19, hand: .185, foot: .295, armR: .073, neck: .094, chest: [.19, .142], hem: [.212, .16], hemY: .5, leg: [.097, .082, .075] },
    hair: { kind: 'tied', c: '#1a1214', l: '#35292b', tie: '#b9a5ee', tieAt: [180, 52], tail: { len: 1.9, fat: .25, path: [[.12, 1.32, -.6], [.5, 1.38, -.8], [1.0, .86, -.86], [1.16, .06, -.7], [1.04, -.7, -.66]] } },
    top: { kind: 'hoodie', c: '#b3a0ea', snaps: true }, pants: { kind: 'plain', c: '#b4b8c2' }, shoes: { kind: 'sneakers', c: '#c9bff0', sole: '#eeebf2', lace: '#ffffff' } },
  charley: { ...FAIR, iris: '#7b5a2c', head: 'kid', stand: 'clasp', seed: 9, face: { ...FACE, ex: .38, ey: -.1, ew: .22, up: .174, lo: .152, blush: .3, nose: .78, nd: -.02, cheek: 1.6, mw: .25, my: -.55, brow: { ...FACE.brow, c: '#83572e', th: .038, w: .175, y: .215 } }, body: { chin: .875, hr: .35, shY: .8, shX: .165, hip: .48, hipX: .093, up: .175, fore: .16, hand: .17, foot: .27, armR: .069, neck: .09, chest: [.18, .136], hem: [.2, .153], hemY: .395, leg: [.092, .079, .073] },
    hair: { kind: 'tied', ties: 2, c: '#a4733e', root: '#754826', l: '#e9bd78', tie: '#ff6fae', wisps: 2, tail: { len: .95, fat: .215, path: [[.9, .82, -.2], [1.12, .7, -.2], [1.22, .3, -.14], [1.1, -.1, -.06], [1.24, -.42, .04]] } },
    top: { kind: 'hoodie', c: '#5d5f69', print: 'star', printW: .15, printY: .15 }, pants: { kind: 'plain', c: '#2b2b33' }, shoes: { kind: 'sneakers', c: '#ff7fb6', sole: '#eeebf2', lace: '#ffffff' } },
};
// Colors for someone new, worked out from one skin color and one hair color. Photo colors can be off, so they are pulled into a natural range first.
const near = (c, h0, h1, s0, s1, l0, l1) => { const h = {}; new T.Color(c).getHSL(h, T.SRGBColorSpace); const hue = h.h > .9 ? 0 : h.h; return '#' + new T.Color().setHSL(clamp(hue, h0, h1), clamp(h.s, s0, s1), clamp(h.l, l0, l1), T.SRGBColorSpace).getHexString(); };
const tones = skin => { const k = near(skin, .04, .085, .35, .95, .3, .78), l = new T.Color(k).getHSL({}, T.SRGBColorSpace).l; return { ...FAIR, skin: k, skinDark: near(shade(k, .66), .02, .07, .4, .75, .12, .65), skinLight: shade(k, 1.28), line: near(shade(k, .3), .02, .06, .4, .7, .08, .36), lip: near(shade(k, .74), .0, .03, .4, .7, .25, .7), blush: l > .6 ? '#f4604c' : '#c93f2e' }; };
const locks = c => { const k = near(c, 0, 1, 0, .8, .07, .82); return { c: k, l: near('#' + new T.Color(shade(k, 1.9)).offsetHSL(.025, 0, 0).getHexString(), 0, 1, 0, .7, .22, .93) }; };
const BOY = { ...FACE, lashes: false, ew: .2, up: .15, lo: .13, blush: .42, nose: 1.05, brow: { ...FACE.brow, th: .044, arch: .03 } };
const fit = (o, more) => ({ ...o, ...more }), { dad: { body: MAN }, mom: { body: WOMAN }, ky: { body: TEEN }, kinleigh: { body: KID }, haizley: { body: SMALL } } = LOOKS;
const who = (skin, hair, L) => ({ ...tones(skin), ...L, hair: { ...locks(hair), ...L.hair }, face: { ...L.face, brow: { ...L.face.brow, c: L.brow || shade(near(hair, 0, 1, 0, .8, .1, .5), .8) } } });
const PLAITS = { kind: 'tied', ties: 2, tieAt: [112, -18], tail: { kind: 'plait', len: 1.2, fat: .19, path: [[.95, -.55, -.3], [.98, -.85, .0], [.9, -1.2, .35], [.84, -1.6, .45]] } };
const boots = { kind: 'boots', c: '#8a5a34', sole: '#4a2f1e' }, kicks = (c, lace = '#ffffff') => ({ kind: 'sneakers', c, sole: '#eeebf2', lace }), jeans = (c = '#4a76b4') => ({ kind: 'jeans', c }), denim = (c = '#4470ad') => ({ kind: 'overalls', c });
// Relatives and friends, dressed like their pictures. Ryder is a dog: see critters.js.
Object.assign(LOOKS, {
  concon: who('#f5b792', '#e6c680', { head: 'girl', stand: 'hip', seed: 16, iris: '#5a7f9e', brow: '#a07c4a', face: { ...FACE, mw: .34, blush: .42 }, body: fit(WOMAN, { chin: 1.5, shY: 1.33, hip: .81, hemY: .74, hem: [.24, .185], chest: [.225, .16] }), hair: { kind: 'loose', len: 1.55, vol: .11, wave: .035, part: .12 }, top: { kind: 'jacket', c: '#f1ebe0', shirt: '#666b4c', leopard: true }, pants: jeans('#3f6a9e'), shoes: kicks('#26262b', '#26262b') }),
  rooster: who('#f0a67c', '#80583a', { head: 'man', stand: 'hips', seed: 18, iris: '#5f86a6', face: { ...GUY, stubble: true, blush: .38 }, beard: { wide: 27, n: 8, len: .3 }, shades: { lens: '#4d5866', up: true }, body: fit(MAN, { chin: 1.66, shY: 1.49, shX: .29, hip: .89, hemY: .81, chest: [.285, .195], hem: [.265, .19] }), hair: { kind: 'under', lift: .05 }, hat: { kind: 'cap', front: '#6a5a4a', back: '#5d4f42', bill: '#5d4f42' }, top: { kind: 'tee', c: '#c2b49c' }, pants: denim('#a26f3c'), shoes: boots, watch: true }),
  hehe: who('#f0b08a', '#6f3420', { head: 'woman', stand: 'hip', seed: 20, iris: '#5a3a22', face: { ...FACE, ew: .2, up: .145, lo: .12, mw: .335, my: -.555, blush: .3 }, body: WOMAN, hair: { kind: 'loose', len: 1.7, vol: .05, wave: .07, part: .1 }, hat: { kind: 'straw', felt: true, c: '#7a6353', band: '#4a3a30' }, top: { kind: 'crew', c: '#25252b' }, chain: { c: '#ff5fa2', parts: [[.125, .036, .035]] }, pants: jeans('#3f66a6'), shoes: boots }),
  flip: who('#f0ad86', '#33211a', { head: 'man', stand: 'pocket', seed: 22, iris: '#5a3a1e', face: { ...GUY, beard: true }, beard: { wide: 78, n: 15, len: .2 }, shades: { lens: '#3fae84' }, body: fit(MAN, { chin: 1.72, shY: 1.55, shX: .325, armR: .125, neck: .16, chest: [.345, .25], hem: [.335, .255] }), hair: { kind: 'under', lift: .05 }, hat: { kind: 'straw', felt: true, c: '#3b3639', band: '#1f1c1e' }, top: { kind: 'tee', c: '#f4f4f6' }, chain: { gold: true, c: '#f0c04e', parts: [[.022, .085, .0], [.06, .022, .015]] }, watch: true, pants: denim('#33558f'), shoes: boots }),
  kale: who('#f5b48e', '#3c261c', { head: 'man', stand: 'pocket', seed: 24, iris: '#5b4630', face: { ...GUY, nose: 1.25, blush: .5 }, body: fit(MAN, { chin: 1.6, shY: 1.45, shX: .285, hip: .86, hemY: .79, chest: [.29, .205], hem: [.27, .2] }), hair: { kind: 'short', fringe: 22, back: true }, top: { kind: 'flannel', c: '#b9aee2', check: '#8579bd' }, pants: jeans('#3d5f98'), shoes: { kind: 'boots', c: '#b98d5e', sole: '#5b3a22' } }),
});
const GUESTS = [
  ['#9a5d3a', '#3a251c', { head: 'kid', stand: 'pouch', seed: 31, iris: '#3f2415', face: BOY, body: fit(KID, { arm: .06 }), hair: { kind: 'curly' }, top: { kind: 'hoodie', c: '#ffc62e', strings: '#ffffff' }, pants: jeans(), shoes: kicks('#e2483d') }],
  ['#ffc8a2', '#c4552a', { head: 'kid', seed: 32, iris: '#5b8f56', face: { ...FACE, freckles: true }, body: fit(KID, { arm: .055 }), hair: { ...PLAITS, tie: '#4fc0e8' }, top: { kind: 'tee', c: '#fff2dc' }, pants: denim(), shoes: kicks('#4fc0e8') }],
  ['#7d4a2e', '#17100f', { head: 'girl', stand: 'hip', seed: 33, iris: '#3a2114', face: { ...FACE, mw: .33 }, body: WOMAN, hair: { kind: 'tied', tieAt: [180, 62], tie: '#ffb02e', tail: { kind: 'bun', fat: .3 } }, top: { kind: 'flannel', c: '#ff7a6b', check: '#7c1f3a' }, pants: jeans('#2f4d86'), shoes: boots }],
  ['#eeae82', '#6b4425', { head: 'man', stand: 'pocket', seed: 34, iris: '#557a94', face: { ...GUY, stubble: true }, body: fit(MAN, { chin: 1.68 }), hair: { kind: 'under', lift: .06 }, hat: { kind: 'straw', c: '#e3b765', band: '#3b2a22' }, top: { kind: 'flannel', c: '#3c7fd0', check: '#132b5c' }, pants: jeans('#3d5f98'), shoes: boots }],
  ['#f6c59a', '#1a1518', { head: 'girl', seed: 35, iris: '#2f1c14', face: FACE, glasses: '#d8364a', body: SMALL, hair: { kind: 'loose', len: .6, wave: .01, part: .05 }, top: { kind: 'zip', c: '#e8507c', lining: '#9c2850' }, pants: jeans('#35548c'), shoes: kicks('#ffffff', '#e8507c') }],
  ['#ffcaa6', '#e8c069', { head: 'kid', seed: 36, iris: '#4a86b8', face: BOY, body: fit(SMALL, { arm: .056 }), hair: { kind: 'short', sweep: -1 }, top: { kind: 'tee', c: '#3aa757', print: 'wheat', printW: .16, printY: .21 }, pants: jeans(), shoes: kicks('#2f7bff') }],
  ['#f3bd97', '#cfcdd2', { head: 'girl', stand: 'clasp', seed: 37, iris: '#5a7f9e', face: { ...FACE, mw: .31, blush: .55 }, glasses: '#6b4a8c', body: fit(WOMAN, { chin: 1.5, shY: 1.33, hip: .81, hemY: .74, hem: [.225, .172], chest: [.215, .155] }), hair: { kind: 'loose', len: .5, wave: .02, part: -.2 }, top: { kind: 'jacket', c: '#8a6fd0', shirt: '#fff0d8' }, pants: jeans('#46618f'), shoes: kicks('#b9a5ee') }],
  ['#c98a5e', '#8d8a88', { head: 'man', stand: 'pocket', seed: 38, iris: '#40281a', face: { ...GUY, beard: true }, body: fit(MAN, { chin: 1.62, shY: 1.45, hip: .84, hemY: .76, chest: [.325, .235], hem: [.315, .24] }), hair: { kind: 'short' }, top: { kind: 'jacket', c: '#9a6a3c', shirt: '#f4ecd8' }, pants: jeans('#4a5568'), shoes: boots }],
];
// Extra players: eight ready people. skin and hair may be colors picked from a photo.
export const guestLook = (i, { skin, hair } = {}) => { const [s, h, L] = GUESTS[((i % 8) + 8) % 8]; return who(skin || s, hair || h, L); };

/* ---------- round pictures ---------- */
let studio = null; const shots = new Map();
export function portrait(look, px = 256, bg = '#8fd0f5') {
  const key = JSON.stringify([look, px, bg]); if (shots.has(key)) return shots.get(key);
  if (studio === false) throw new Error('no 3D here'); // one failed try is enough, each one is slow
  if (!studio) { studio = false; const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new T.Scene(); lights(r, scene, { q: 'low' }); studio = { r, scene, cam: new T.PerspectiveCamera(24, 1, .1, 50) }; }
  const { r, scene, cam } = studio, p = makePerson(look), hr = look.body.hr, top = Math.min(p.height, p.headY + hr * 1.28), low = look.body.chin - hr * .5, y = (top + low) / 2, d = (top - low) * 1.06 / 2 / Math.tan(12 * Math.PI / 180);
  p.face('happy'); p.group.rotation.y = -.22; scene.background = new T.Color(bg); scene.add(p.group); r.setPixelRatio(1); r.setSize(px, px, false); cam.position.set(0, y + d * .04, d + hr * .6); cam.lookAt(0, y, 0); r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png'); p.dispose(); shots.set(key, url); return url;
}
