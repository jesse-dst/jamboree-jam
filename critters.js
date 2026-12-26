// The farm animals. Each one is a single set of joints wearing two skins: soft fur (painted clay with hair tufts) and gloss (eyes, nose, hooves, tags).
import { T, TAU, clamp, mix, ease, rng, quality, sculpt, contact, tex, tube, spin, grade, paint, dispose as drop } from './toon.js';

const V = (x, y, z) => new T.Vector3(x, y, z), lin = h => new T.Color(h).toArray(), smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
const place = (p, r = [0, 0, 0], s = 1) => new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), Array.isArray(s) ? V(...s) : V(s, s, s));

/* ---------- materials ---------- */
// Fur: fine hair streaks worked out in the shader from the resting pose, so they stay put when the animal moves, plus a fuzzy light edge.
// The coat colors are also laid down here, from four painted layers and a patch map, so patches have crisp hairy edges on a light mesh.
const HAIR = `varying vec3 vRest; varying vec4 vZone; varying float vMark; uniform vec3 coat[5]; uniform vec2 look;
float hh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float hair(vec3 p, float k){ vec3 q = vec3(p.x, p.y * .84 - p.z * .54, p.y * .54 + p.z * .84); q += .05 * hn(p * 5.); return hn(q * vec3(k, k, k * .2)) * .6 + hn(q * vec3(k * 2.1, k * 2.1, k * .45) + 7.) * .4; }`;
const ZONE = `float hr = HAIRV; if (vZone.x + vZone.y + vZone.z + vZone.w > .5) { float e = (hr - .5) * .5 * look.y; vec4 z = pow(max(vZone + vec4(e, -e, e, -e), 0.), vec4(5.)); z /= dot(z, vec4(1.)) + 1e-5;
  diffuseColor.rgb *= mix(z.x * coat[0] + z.y * coat[1] + z.z * coat[2] + z.w * coat[3], coat[4], smoothstep(-.012, .012, vMark + (hr - .5) * .05) * (z.x + z.y)); }`;
function fur(coats, k, deep) { // k = how fine the hair is, deep = how strongly it shows
  const fine = quality() !== 'low', key = 'fur' + fine, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }); m.userData.shared = true; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    s.uniforms.coat = { value: coats }; s.uniforms.look = { value: new T.Vector2(k, deep) }; // values, not code, so every animal shares one shader
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 zone; attribute float mark; varying vec3 vRest; varying vec4 vZone; varying float vMark;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vZone = zone; vMark = mark;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HAIR).replace('#include <color_fragment>', '#include <color_fragment>\n' + ZONE.replace('HAIRV', fine ? 'hair(vRest, look.x)' : '.5'));
    if (fine) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float hk = 1. - clamp(length(fwidth(vRest)) * look.x * .55, 0., 1.); diffuseColor.rgb *= 1. + (hr - .5) * .62 * look.y * hk;
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
      normal = normalize(abs(det) * normal - sign(det) * (dFdx(hr) * r1 + dFdy(hr) * r2) * hk * .38 * look.y / look.x);`);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimV = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.1);
      outgoingLight += (diffuseColor.rgb + .05) * rimV * vec3(1.2, 1.16, 1.06) * (.65 + .35 * saturate(normal.y + .4));
      #include <opaque_fragment>`);
  };
  return m;
}
// One drawn sheet for everything shiny: 4 kinds of eye, two ear tags, a butterfly wing, and plain white for painted parts.
const CELL = { blue: 0, brown: 1, green: 2, bead: 3, tagA: 4, tagB: 5, wing: 6, white: 7 };
function drawEye(g, iris, glow, full, slit) {
  const R = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  g.fillStyle = '#f6f3ee'; g.fillRect(0, 0, 256, 256); let a = g.createRadialGradient(128, 134, 60, 128, 128, 128); a.addColorStop(0.72, 'rgba(60,40,40,0)'); a.addColorStop(1, 'rgba(50,30,30,.75)'); g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  const w = full ? 116 : 98; R(128, 130, w + 4, '#0a0a12'); a = g.createRadialGradient(128, 178, 10, 128, 140, w + 4); a.addColorStop(0, glow); a.addColorStop(0.6, iris); a.addColorStop(1, '#0b0c18'); R(128, 130, w, a);
  g.save(); g.beginPath(); g.arc(128, 130, w - 2, 0, TAU); g.clip(); g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const t = (i / 40) * TAU; g.beginPath(); g.moveTo(128 + Math.cos(t) * 50, 130 + Math.sin(t) * 50); g.lineTo(128 + Math.cos(t) * 92, 130 + Math.sin(t) * 92); g.stroke(); }
  if (slit) { g.fillStyle = '#07070c'; g.beginPath(); g.ellipse(128, 128, 34, 74, 0, 0, TAU); g.fill(); } else R(128, 120, w * 0.66, '#07070c');
  a = g.createLinearGradient(0, 24, 0, 130); a.addColorStop(0, 'rgba(0,0,10,.85)'); a.addColorStop(1, 'rgba(0,0,10,0)'); g.fillStyle = a; g.fillRect(0, 0, 256, 130); g.restore();
}
function shines(g) { // the lights in the eye; also the glow map, so eyes sparkle in shadow too
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(94, 88, 33, 38, 0.5, 0, TAU); g.fill(); g.globalAlpha = 0.85; g.beginPath(); g.arc(166, 176, 14, 0, TAU); g.fill(); g.globalAlpha = 1;
}
function drawTag(g, n) { g.fillStyle = '#ffd21f'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#2a1c08'; g.font = '900 150px "Arial Rounded MT Bold", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 142); }
function drawWing(g) { // outline comes from the shape; this is the pattern, root at the left
  let a = g.createRadialGradient(0, 128, 10, 0, 128, 256); a.addColorStop(0, '#ffd84a'); a.addColorStop(0.5, '#ff9a2b'); a.addColorStop(0.8, '#f2602a'); a.addColorStop(0.9, '#33202a'); a.addColorStop(1, '#241720'); g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(50,25,30,.75)'; g.lineWidth = 5; for (const y of [10, 62, 108, 150, 196, 246]) { g.beginPath(); g.moveTo(0, 128); g.quadraticCurveTo(110, mix(128, y, 0.7), 236, y); g.stroke(); }
  g.fillStyle = '#fff6df'; for (const [x, y, r] of [[222, 40, 9], [234, 84, 8], [238, 128, 8], [234, 172, 8], [222, 214, 9], [200, 16, 7], [200, 240, 7]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
}
let shiny = null;
function gloss() {
  if (shiny) return shiny;
  const cells = (g, fn) => { for (let i = 0; i < 8; i++) { g.save(); g.beginPath(); g.rect((i % 4) * 256, (i >> 2) * 256, 256, 256); g.clip(); g.translate((i % 4) * 256, (i >> 2) * 256); fn(g, i); g.restore(); } };
  const eyes = [['#1f4796', '#8cc6ff', true], ['#5b2f14', '#d08a45'], ['#4c8f2a', '#d8ea6a', false, true], ['#1a1210', '#5a3a28', true]];
  const map = tex(1024, 512, c => cells(c, (g, i) => { if (i < 4) { drawEye(g, ...eyes[i]); shines(g); } else if (i < 6) drawTag(g, ['7', '12'][i - 4]); else if (i === 6) drawWing(g); else { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); } }));
  const glow = tex(1024, 512, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512); cells(c, (g, i) => i < 4 && shines(g)); });
  shiny = new T.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 0.75, vertexColors: true, roughness: 0.2, side: T.DoubleSide }); shiny.userData.shared = true;
  return shiny;
}

/* ---------- building a skin ---------- */
const other = n => n.replace(/L$/, 'R'); // joints on the animal's left end in L, their twins in R
function skin(J) {
  const pos = [], nor = [], col = [], uv = [], si = [], sw = [], zone = [], mark = [], idx = [], v = V(), nm = new T.Matrix3();
  const api = {
    pos, nor, col, si, sw, zone, mark,
    // j: joint name, or fn(i) -> [[name, weight], ...] for point i. c: '#hex' (tints the shape's own colors if it has any) or fn(i) -> [r,g,b]. sheet: which drawing to use. z: fn(i) -> [4 coat layers, patch], for body clay.
    add(g, j, c, m = new T.Matrix4(), sheet = 'white', z = null) {
      const { position: p, normal: n, color: k, uv: u } = g.attributes, o = pos.length / 3, flip = m.determinant() < 0, flat = typeof c === 'string' && lin(c), q = CELL[sheet]; nm.getNormalMatrix(m);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); const zz = z ? z(i) : [0, 0, 0, 0, 0]; zone.push(zz[0], zz[1], zz[2], zz[3]); mark.push(zz[4]);
        col.push(...(!flat ? c(i) : k ? [flat[0] * k.getX(i), flat[1] * k.getY(i), flat[2] * k.getZ(i)] : flat));
        const w = typeof j === 'string' ? [[j, 1]] : j(i); for (let a = 0; a < 4; a++) { si.push(w[a] ? J[w[a][0]] : 0); sw.push(w[a] ? w[a][1] : 0); }
        if (sheet === 'white') uv.push(0.875, 0.25); else uv.push(((q % 4) + 0.01 + u.getX(i) * 0.98) / 4, 1 - ((q >> 2) + 0.99 - u.getY(i) * 0.98) / 2);
      }
      const n0 = g.index ? g.index.count : p.count, at = i => (g.index ? g.index.getX(i) : i) + o; for (let i = 0; i < n0; i += 3) flip ? idx.push(at(i), at(i + 2), at(i + 1)) : idx.push(at(i), at(i + 1), at(i + 2));
    },
    both(g, j, c, m, sheet) { api.add(g, j, c, m, sheet); api.add(g, other(j), c, new T.Matrix4().makeScale(-1, 1, 1).multiply(m), sheet); },
    raw(p, n, k, from) { pos.push(...p); nor.push(...n); for (let a = 0; a < 4; a++) { if (a < 3) col.push(col[from * 3 + a] * k); si.push(si[from * 4 + a]); sw.push(sw[from * 4 + a]); zone.push(zone[from * 4 + a]); } mark.push(mark[from]); uv.push(0.875, 0.25); return pos.length / 3 - 1; },
    tri: (...a) => idx.push(...a),
    done(soft) {
      const g = new T.BufferGeometry(); g.setIndex(idx); for (const [k, d, n] of [...(soft ? [['zone', zone, 4], ['mark', mark, 1]] : []), ['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['skinWeight', sw, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(d, n));
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.userData.shared = true; return g;
    },
  };
  return api;
}
// Curved locks of hair (or feathers) that break up the outline. They copy the light, color and joints of the skin under them, so they melt in.
// spot: { at, r, n, len, wid, flow: [direction], fan: spread sideways, lift: how far they stand up, tip: how much lighter the ends are }
function locks(s, spots, low, patch) {
  const N = s.pos.length / 3, P = i => s.pos.slice(i * 3, i * 3 + 3), r = rng(5), big = low ? 1.1 : 1;
  for (const o of spots) {
    const R = Array.isArray(o.r) ? o.r : [o.r, o.r, o.r], pick = [], took = [], tip = o.tip ?? 0.2, want = Math.round(o.n * (low ? 0.45 : 1));
    for (let i = 0; i < N; i++) if (Math.hypot((s.pos[i * 3] - o.at[0]) / R[0], (s.pos[i * 3 + 1] - o.at[1]) / R[1], (s.pos[i * 3 + 2] - o.at[2]) / R[2]) < 1) pick.push(i);
    for (let tries = 0; tries < want * 9 && took.length < want && pick.length; tries++) {
      const i = pick[Math.floor(r() * pick.length)], p = P(i); if (took.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < o.wid * 0.7 * big)) continue; took.push(p);
      const n = V(...s.nor.slice(i * 3, i * 3 + 3)), f = V(...o.flow); f.x += (r() - 0.5) * 0.45 + (p[0] - o.at[0]) * (o.fan ?? 0); f.y += (r() - 0.5) * 0.2; f.addScaledVector(n, -f.dot(n)).normalize();
      const side = f.clone().cross(n), L = o.len * (0.75 + r() * 0.5) * big, W = o.wid * (0.85 + r() * 0.3) * big, k = 0.95 + r() * 0.12, base = V(...p).addScaledVector(n, -0.16 * W);
      const put = (t, u, e) => { const v = base.clone().addScaledVector(f, L * t).addScaledVector(n, L * (o.lift ?? 0.3) * Math.sin(t * 2.3) + (e === 0 ? W * u * 0.3 : 0)).addScaledVector(side, (e * W * u) / 2).toArray(), at = s.raw(v, n.clone().addScaledVector(side, e * 0.32).addScaledVector(f, 0.3 * t).normalize().toArray(), k * (1 + tip * t), i); if (patch) s.mark[at] = patch(...V(...p).addScaledVector(f, L * t).toArray()); return at; };
      const rings = [[0, 0.7], [0.36, 1], [0.72, 0.62]].map(([t, u]) => [-1, 0, 1].map(e => put(t, u, e))), end = put(1, 0, 0), e = rings[2];
      for (const q of [0, 1]) for (const [h, l] of [[0, 1], [1, 2], [2, 0]]) { const x = rings[q], y = rings[q + 1]; s.tri(x[h], x[l], y[l], x[h], y[l], y[h]); } s.tri(e[0], e[1], end, e[1], e[2], end, e[2], e[0], end);
    }
  }
}
// Cupped leaf shape for ears, wings and tail feathers: grows along +X, the inside faces +Z.
function leaf(len, wid, { cup = 0.4, thick = 0.03, bend = 0.12, stem = 0.45, fat = 0.42, tip = 0.5, out = '#ffffff', inn = out, n = 7, m = 4 } = {}) {
  n = seg(n); m = m > 2 && isLow() ? 2 : m; const pos = [], col = [], uv = [], idx = [], [o, i0] = [out, inn].map(lin);
  for (const face of [0, 1]) for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) {
    const t = i / n, s = (k / m) * 2 - 1, h = t < fat ? mix(stem, 1, Math.sin((t / fat) * Math.PI / 2)) : Math.pow(Math.max(0, 1 - ((t - fat) / (1 - fat)) ** 2), tip), w = wid * h * 0.5;
    pos.push(len * t, s * w, cup * w * s * s - bend * len * t * t - (face ? 0 : thick * (1 - s ** 4) * Math.min(1, h * 2))); uv.push(t, s * 0.5 * h + 0.5); col.push(...(face && Math.abs(s) < 0.8 && i < n ? i0 : o));
  }
  const W = m + 1, S = (n + 1) * W; for (const face of [0, 1]) for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = face * S + i * W + k, b = a + W; face ? idx.push(a, b, b + 1, a, b + 1, a + 1) : idx.push(a, b + 1, b, a, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
// Tail that thins from r0 to r1 and bends over the joints t1, t2, t3.
function tail(s, pts, r0, r1, color, sides = 7) {
  const N = seg(9), M = seg(sides), g = tube(pts, 1, N, M), p = g.attributes.position, curve = new T.CatmullRomCurve3(pts.map(a => V(...a))), w = [], J = ['t1', 't2', 't3'];
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / (M + 1)) / N, c = curve.getPointAt(t), r = mix(r0, r1, t), u = t * 2.4, a = Math.min(2, Math.floor(u)), f = a < 2 ? smooth(0.4, 1, u - a) : 0; p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r); w.push([[J[a], 1 - f], [J[Math.min(2, a + 1)], f]]); }
  s.add(g, i => w[i], color);
}

/* ---------- shapes ---------- */
// Clay is painted in four layers so one body can wear any coat: A = main coat, B = second color, C = bare skin, D = socks.
const A = '#ff0000', B = '#00ff00', C = '#0000ff', D = '#000000', shapes = new Map(), keep = (k, make) => { k += quality(); if (!shapes.has(k)) shapes.set(k, make()); return shapes.get(k); };
const isLow = () => quality() === 'low', seg = n => (isLow() ? Math.max(3, Math.round(n * 0.62)) : n), orb = (w = 12, h = 7) => keep('orb' + w + h, () => new T.SphereGeometry(1, seg(w), seg(h)));
const lump = (k, parts, cell, o) => keep(k, () => sculpt(parts, { cell: cell * (isLow() ? 1.42 : 1), ...o }));
// Joint list: name, parent, place. Names ending in L get a twin on the other side.
const joints = o => [['body', '', o.body], ['neck', 'body', o.neck], ['head', 'neck', o.head], ['lidL', 'head', o.lid], ...o.more].flatMap(([n, up, p]) => (/L$/.test(n) ? [[n, up, p], [other(n), other(up), [-p[0], p[1], p[2]]]] : [[n, up, p]]));
const legJoints = (n, p) => [[n + 'L', 'body', p[0]], [n + '2L', n + 'L', p[1]]], tailJoints = (a, b, c) => [['t1', 'body', a], ['t2', 't1', b], ['t3', 't2', c]];
// Upper and lower leg on both sides. p = hip, knee, ankle; r = how thick at each.
const leg = (n, p, r, k = 0.12, low = D) => [{ a: p[0], b: p[1], r: r[0], r2: r[1], c: A, j: n + 'L', mj: n + 'R', m: true, k }, { a: p[1], b: p[2], r: r[1], r2: r[2], c: low, j: n + '2L', mj: n + '2R', m: true, k: 0.05 }];
// Glossy eyeballs, a lid on its own joint so it can blink, and lashes that ride on the lid.
function eyes(S, p, r, { yaw = 0.42, pitch = 0, sheet = 'blue', lid, open = 0.8, lash = '#17131a', w = 18 }) {
  const eye = keep('eye' + w, () => { const g = new T.SphereGeometry(1, seg(w), seg(7), 0, TAU, 0, 1.7).rotateX(Math.PI / 2), u = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < q.count; i++) u.setXY(i, q.getX(i) * 0.5 + 0.5, q.getY(i) * 0.5 + 0.5); return g; });
  const dome = keep('lid' + w, () => new T.SphereGeometry(1, seg(w - 4), seg(4), 0, TAU, 0, Math.PI / 2)), hair = keep('lash', () => new T.ConeGeometry(0.075, 0.55, 3, 1, true).translate(0, 0.27, 0));
  for (const s of [1, -1]) {
    const n = 'lid' + (s > 0 ? 'L' : 'R'), c = [p[0] * s, p[1], p[2]]; S.gloss.add(eye, 'head', '#ffffff', place(c, [-pitch, yaw * s, 0], r), sheet); S.fur.add(dome, n, lid, place(c, [-open, yaw * s, 0], r * (w < 16 ? 1.14 : 1.1)));
    if (lash) for (const [a, l] of [[0.35, 0.8], [0.75, 1], [1.12, 0.9]]) S.gloss.add(hair, n, lash, place(c, [-open, yaw * s, 0]).multiply(place([Math.sin(a) * r * 1.09 * s, 0, Math.cos(a) * r * 1.09], [1.25, a * s, 0, 'YXZ'], r * l)));
  }
}
const hoof = (S, j, c, p, s) => S.gloss.both(keep('hoof', () => { // round toy hoof with a notch at the front
  const g = spin([[0, 0], [0.092, 0], [0.104, 0.022], [0.094, 0.1], [0.07, 0.128]], isLow() ? 8 : 12), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const z = q.getZ(i); q.setZ(i, z > 0 && Math.abs(q.getX(i)) < 0.01 ? z * 0.72 : z * 1.12); } g.computeVertexNormals(); return g;
}), j, c, place([p[0], 0, p[2] + 0.02], [0, 0, 0], s));

// Calves and cows. The calf is nearly all head; the cow is a big soft barrel.
function bovine(c, big) {
  const y = big ? 1.14 : 0.74, L = big ? 1.5 : 1, k = big ? 1.16 : 1, h0 = big ? [0, 1.68, 1.16] : [0, 1.2, 0.6]; // middle of the body, body size, head size, middle of the head
  const H = (x, yy, z) => [h0[0] + x * k, h0[1] + yy * k, h0[2] + z * k], hr = (...r) => r.map(v => v * k), fz = big ? 0.56 : 0.29, bz = big ? -0.68 : -0.4, lx = big ? 0.33 : 0.19, r0 = big ? 0.2 : 0.13, r1 = big ? 0.13 : 0.085, r2 = big ? 0.115 : 0.075, eye = H(0.212, 0.03, 0.172);
  const F = [[lx, y - 0.06, fz], [lx, y * 0.47, fz + 0.02], [lx, 0.1, fz + 0.01]], K = [[lx, y + 0.01, bz], [lx, y * 0.5, bz - 0.07], [lx, 0.1, bz - 0.02]], n0 = [0, y + 0.1 * L, 0.26 * L], n1 = H(0, -0.1, -0.12), nr = 0.235 * (big ? 1.36 : 1);
  return {
    height: big ? 2.35 : 1.62, deep: 0.85, shade: big ? [0.75, 1.3] : [0.5, 0.85], hair: big ? 36 : 50, legs: y, gait: { rate: big ? 1.05 : 1.5, step: 0.4, knee: 0.9, hop: big ? 0.28 : 0.42, chew: true, sway: 1 },
    bones: joints({ body: [0, y, 0], neck: [0, y + 0.14 * L, 0.28 * L], head: H(0, -0.14, -0.1), lid: eye, more: [['jaw', 'head', H(0, -0.22, 0.05)], ['earL', 'head', H(0.26, 0.16, -0.06)], ...legJoints('fl', F), ...legJoints('bl', K), ...tailJoints([0, y + 0.2 * L, -0.62 * L], [0, y - 0.02, -0.72 * L], [0, y - 0.26 * L, -0.74 * L])] }),
    clay: [{ cell: big ? 0.125 : 0.075, blend: 0.1 * L, parts: [
      { a: [0, y + 0.02, -0.06 * L], r: big ? [0.54, 0.52, 0.8] : [0.33, 0.32, 0.52], c: A, j: 'body' }, { a: [0, y, 0.24 * L], r: [0.28 * L, 0.31 * L, 0.26 * L], c: A, j: 'body', k: 0.2 }, { a: [0, y + 0.07 * L, -0.4 * L], r: [0.29 * L, 0.26 * L, 0.25 * L], c: A, j: 'body', k: 0.2 },
      ...(big ? [{ a: [0, y - 0.46, -0.34], r: [0.22, 0.16, 0.24], c: C, j: 'body', k: 0.1 }, { a: [0, y + 0.12, 0.62], b: [0, y - 0.24, 0.72], r: 0.2, r2: 0.1, c: A, j: 'body', k: 0.16 }] : []),
      { a: n0, b: n1, r: nr, r2: 0.2 * k, c: A, j: 'neck', k: 0.18 }, ...leg('fl', F, [r0, r1, r2]), ...leg('bl', K, [r0 * 1.32, r1, r2]),
    ] }, { cell: big ? 0.0605 : 0.0485, blend: 0.1 * k, parts: [ // the head has finer clay; its neck starts inside the body's neck so no seam shows
      { a: n0.map((v, i) => mix(v, n1[i], 0.45)), b: n1, r: nr * 0.8, r2: 0.205 * k, c: A, j: 'neck', k: 0.16 }, { a: H(0, 0.02, 0), r: hr(0.3, 0.27, 0.26), c: A, j: 'head' }, { a: H(0, 0.2, -0.03), r: hr(0.18, 0.12, 0.14), c: A, j: 'head', k: 0.12 }, { a: H(0.16, -0.13, 0.08), r: hr(0.155, 0.16, 0.19), c: A, j: 'head', m: true },
      { a: H(0, 0.04, 0.18), b: H(0, -0.1, 0.27), r: 0.12 * k, r2: 0.15 * k, c: B, j: 'head', k: 0.1 }, { a: H(0.09, -0.165, 0.33), r: hr(0.125, 0.105, 0.14), rot: [0, 0.15, 0.32], c: C, j: 'head', k: 0.07, m: true }, { a: H(0.18, 0.15, 0.17), r: hr(0.1, 0.04, 0.05), rot: [0, 0.4, -0.2], c: A, j: 'head', m: true, k: 0.07 },
      { a: H(0, -0.325, 0.22), r: hr(0.125, 0.06, 0.165), rot: [0.16, 0, 0], c: C, j: 'jaw', k: 0.035 },
    ] }],
    more(S) {
      eyes(S, eye, 0.108 * k, { lid: c.lid || c.coat });
      S.gloss.add(lump('cowNose', [{ a: [0.055, 0.012, 0], r: [0.092, 0.06, 0.055], m: true }, { a: [0, -0.045, 0.004], r: [0.08, 0.045, 0.05], k: 0.05 }], 0.034, { blend: 0.05 }), 'head', c.nose, place(H(0, -0.115, 0.425), [-0.3, 0, 0], k));
      S.fur.both(orb(10, 6), 'head', '#120b0e', place(H(0.078, -0.1, 0.468), [0, 0.35, 0.6], hr(0.037, 0.021, 0.022)));
      S.fur.add(orb(), 'head', '#4a161c', place(H(0, -0.25, 0.27), [0.12, 0, 0], hr(0.14, 0.062, 0.18))); // inside of the mouth
      S.gloss.add(orb(), 'jaw', '#ff8f9c', place(H(0, -0.27, 0.33), [0.34, 0, 0], hr(0.088, 0.027, 0.14)));
      S.fur.both(leaf(0.37, 0.27, { cup: 0.66, thick: 0.05, bend: 0.1, out: c.coat, inn: c.ear }), 'earL', '#ffffff', place(H(0.22, 0.15, -0.06), [0.1, -0.25, -0.06], k));
      if (c.tag) S.gloss.add(keep('tag', tagShape), 'earL', '#ffffff', place(H(0.42, 0.03, 0.06), [0.1, -0.1, -0.08], k), c.tag);
      tail(S.fur, [[0, y + 0.22 * L, -0.6 * L], [0, y + 0.14 * L, -0.7 * L], [0, y - 0.08 * L, -0.75 * L], [0, y - 0.34 * L, -0.74 * L]], 0.05 * L, 0.028 * L, c.coat);
      S.fur.add(lump('brush', [{ a: [0, 0, 0], b: [0, -0.1, 0], r: 0.045, r2: 0.075 }, { a: [0, -0.1, 0], b: [0, -0.27, 0.01], r: 0.07, r2: 0.01 }], 0.042), 't3', c.brush || c.coat, place([0, y - 0.32 * L, -0.74 * L], [0, 0, 0], L));
      if (c.bell) { const m = n0.map((v, i) => mix(v, n1[i], 0.62)); collar(S, m, 0.33, 0.95, c.bell); S.gloss.add(keep('bell', () => grade(spin([[0, 0.02], [0.09, 0.005], [0.115, 0], [0.085, 0.05], [0.075, 0.12], [0.05, 0.19], [0, 0.2]], seg(14)), '#b87410', '#fff0a8')), 'neck', '#ffc22e', place([0, m[1] - 0.44, m[2] + 0.23], [-0.1, 0, 0], 1.25)); }
      hoof(S, 'fl2L', c.hoof, F[2], big ? 1.4 : 1.05); hoof(S, 'bl2L', c.hoof, K[2], big ? 1.4 : 1.05);
    },
    locks: [
      { at: H(0, 0.27, 0.1), r: hr(0.15, 0.1, 0.13), n: 9, len: 0.21 * k, wid: 0.095 * k, flow: [0, -0.2, 1], fan: 2.5, lift: 0.13, tip: 0 }, { at: [0, y - 0.1, 0.46 * L], r: [0.24 * L, 0.24 * L, 0.2 * L], n: 13, len: 0.2 * L, wid: 0.075 * L, flow: [0, -1, 0], lift: 0.2 },
    ],
  };
}
const tagShape = () => { // soft yellow ear tag with the number drawn on both faces
  const g = new T.CylinderGeometry(0.1, 0.1, 0.02, 20).rotateX(Math.PI / 2), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), f = mix(1, 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), 0.62) * Math.hypot(p.getX(i), p.getY(i)); p.setX(i, Math.cos(a) * f * 0.85); p.setY(i, Math.sin(a) * f * 0.95); u.setXY(i, 0.5 + (p.getX(i) * Math.sign(p.getZ(i))) / 0.22, 0.5 + p.getY(i) / 0.24); }
  return g;
};

const collar = (S, p, r, tilt, c, th = 0.09) => S.gloss.add(keep('band' + th, () => new T.TorusGeometry(1, th, seg(6), seg(18)).rotateX(Math.PI / 2).scale(1, 1.6, 1)), 'neck', c, place(p, [tilt, 0, 0], r));
const paw = (n, p, r, c = D) => ({ a: [p[0], r[1] * 0.85, p[2] + r[2] * 0.4], r, c, j: n + '2L', mj: n + '2R', m: true, k: 0.05 });
const smile = (S, p, r, tongue) => { S.fur.add(orb(10, 6), 'head', '#4a161c', place(p, [0.12, 0, 0], r)); S.gloss.add(orb(10, 6), 'jaw', '#ff8f9c', place([0, p[1] + tongue[0], p[2] + tongue[1]], [tongue[2], 0, 0], tongue.slice(3))); };

function dog(c) {
  const H = (x, y, z) => [x, 1.0 + y, 0.46 + z], F = [[0.13, 0.55, 0.24], [0.13, 0.3, 0.26], [0.13, 0.08, 0.24]], K = [[0.12, 0.56, -0.28], [0.135, 0.31, -0.38], [0.13, 0.08, -0.31]], eye = H(0.092, 0.035, 0.135);
  return {
    height: 1.38, shade: [0.35, 0.7], hair: 62, deep: 0.9, legs: 0.55, gait: { rate: 2, step: 0.5, knee: 1.1, hop: 0.34, sway: 1.5, wag: 11, tail: -0.1, pant: 1 },
    bones: joints({ body: [0, 0.6, 0], neck: [0, 0.7, 0.24], head: H(0, -0.09, -0.06), lid: eye, more: [['jaw', 'head', H(0, -0.09, 0.07)], ['earL', 'head', H(0.12, 0.13, -0.02)], ...legJoints('fl', F), ...legJoints('bl', K), ...tailJoints([0, 0.7, -0.42], [0, 0.85, -0.58], [0, 1.03, -0.63])] }),
    clay: [{ cell: 0.055, blend: 0.07, parts: [
      { a: [0, 0.6, 0.14], r: [0.185, 0.2, 0.24], c: A, j: 'body' }, { a: [0, 0.62, -0.2], r: [0.155, 0.165, 0.27], c: A, j: 'body', k: 0.14 }, { a: [0, 0.57, 0.3], r: [0.14, 0.19, 0.12], c: B, j: 'body', k: 0.06 }, { a: [0, 0.52, 0.05], r: [0.12, 0.13, 0.26], c: B, j: 'body', k: 0.05 },
      { a: [0, 0.68, 0.2], b: H(0, -0.06, -0.04), r: 0.165, r2: 0.13, c: A, j: 'neck', k: 0.12 }, { a: [0, 0.62, 0.32], b: H(0, -0.12, 0.02), r: 0.12, r2: 0.09, c: B, j: 'neck', k: 0.05 },
      ...leg('fl', F, [0.088, 0.058, 0.052], 0.08), ...leg('bl', K, [0.115, 0.06, 0.05], 0.08), paw('fl', F[2], [0.066, 0.052, 0.088]), paw('bl', K[2], [0.066, 0.052, 0.088]),
      { a: [0, 0.7, -0.42], b: [0, 0.86, -0.58], r: 0.05, r2: 0.082, c: A, j: 't1' }, { a: [0, 0.86, -0.58], b: [0, 1.05, -0.63], r: 0.085, r2: 0.08, c: A, j: 't2' }, { a: [0, 1.05, -0.63], b: [0, 1.25, -0.56], r: 0.078, r2: 0.012, c: B, j: 't3' },
    ] }, { cell: 0.037, blend: 0.05, parts: [
      { a: [0, 0.82, 0.3], b: H(0, -0.06, -0.04), r: 0.1, r2: 0.13, c: A, j: 'neck', k: 0.1 }, { a: H(0, 0.03, 0), r: [0.195, 0.17, 0.17], c: A, j: 'head' }, { a: H(0.1, -0.06, 0.03), r: [0.095, 0.095, 0.1], c: A, j: 'head', m: true, k: 0.07 },
      { a: H(0, 0.15, 0.1), b: H(0, 0, 0.18), r: 0.045, r2: 0.07, c: B, j: 'head', k: 0.05 }, { a: H(0, -0.05, 0.15), b: H(0, -0.055, 0.28), r: 0.09, r2: 0.07, c: B, j: 'head', k: 0.06 }, { a: H(0.045, -0.085, 0.25), r: [0.055, 0.045, 0.075], c: B, j: 'head', m: true, k: 0.03 },
      { a: H(0.08, 0.135, 0.12), r: [0.04, 0.024, 0.03], c: C, j: 'head', m: true, k: 0.02 }, { a: H(0.13, -0.09, 0.1), r: [0.05, 0.05, 0.05], c: C, j: 'head', m: true, k: 0.04 }, { a: H(0, -0.165, 0.16), r: [0.06, 0.03, 0.11], rot: [0.15, 0, 0], c: B, j: 'jaw', k: 0.02 },
    ] }],
    more(S) {
      eyes(S, eye, 0.064, { sheet: 'brown', lid: c.coat, yaw: 0.3, lash: null }); S.gloss.add(orb(12, 8), 'head', '#241c20', place(H(0, -0.015, 0.332), [-0.2, 0, 0], [0.05, 0.037, 0.034]));
      smile(S, H(0, -0.118, 0.17), [0.068, 0.034, 0.12], [-0.022, 0.14, 0.75, 0.042, 0.013, 0.085]);
      S.fur.both(leaf(0.25, 0.19, { cup: 0.4, thick: 0.035, bend: -0.6, stem: 0.95, fat: 0.15, tip: 0.9, out: c.coat, inn: c.ear }), 'earL', '#ffffff', place(H(0.1, 0.12, -0.02), [0, 0.2, 0.95]));
      collar(S, [0, 0.79, 0.315], 0.178, 0.6, '#e23b3b', 0.13); S.gloss.add(leaf(0.24, 0.32, { cup: -0.4, thick: 0.02, bend: 0.25, stem: 1, fat: 0.05, tip: 1, out: '#e23b3b' }), 'neck', '#ffffff', place([0, 0.735, 0.47], [-0.25, 0, -Math.PI / 2]));
    },
    locks: [{ at: [0, 0.52, 0.36], r: [0.13, 0.14, 0.12], n: 9, len: 0.15, wid: 0.06, flow: [0, -1, 0], lift: 0.25 }],
  };
}
function cat(c) {
  const H = (x, y, z) => [x, 0.72 + y, 0.3 + z], F = [[0.085, 0.37, 0.15], [0.085, 0.2, 0.17], [0.085, 0.06, 0.16]], K = [[0.09, 0.38, -0.2], [0.095, 0.21, -0.26], [0.09, 0.06, -0.21]], eye = H(0.084, 0.015, 0.11);
  return {
    height: 1.0, shade: [0.25, 0.5], hair: 74, deep: 0.8, legs: 0.36, gait: { rate: 1.7, step: 0.45, knee: 1, hop: 0.3, sway: 0.9, wag: 1.6, tail: -0.1 },
    bones: joints({ body: [0, 0.42, 0], neck: [0, 0.5, 0.14], head: H(0, -0.09, -0.04), lid: eye, more: [['earL', 'head', H(0.11, 0.12, -0.01)], ...legJoints('fl', F), ...legJoints('bl', K), ...tailJoints([0, 0.48, -0.32], [0, 0.66, -0.43], [0, 0.86, -0.42])] }),
    clay: [{ cell: 0.043, blend: 0.05, parts: [
      { a: [0, 0.42, 0.06], r: [0.13, 0.135, 0.2], c: A, j: 'body' }, { a: [0, 0.42, -0.16], r: [0.13, 0.13, 0.18], c: A, j: 'body', k: 0.1 }, { a: [0, 0.4, 0.18], r: [0.09, 0.12, 0.08], c: B, j: 'body', k: 0.04 }, { a: [0, 0.47, 0.14], b: H(0, -0.08, -0.03), r: 0.11, r2: 0.09, c: A, j: 'neck', k: 0.08 },
      ...leg('fl', F, [0.06, 0.044, 0.042], 0.06), ...leg('bl', K, [0.085, 0.046, 0.042], 0.06), paw('fl', F[2], [0.052, 0.042, 0.068]), paw('bl', K[2], [0.052, 0.042, 0.068]),
      { a: [0, 0.48, -0.31], b: [0, 0.64, -0.43], r: 0.04, r2: 0.044, c: A, j: 't1' }, { a: [0, 0.64, -0.43], b: [0, 0.86, -0.42], r: 0.044, r2: 0.045, c: A, j: 't2' }, { a: [0, 0.86, -0.42], b: [0, 1.0, -0.33], r: 0.046, r2: 0.038, c: B, j: 't3' },
    ] }, { cell: 0.034, blend: 0.05, parts: [
      { a: H(0, 0, 0), r: [0.185, 0.155, 0.15], c: A, j: 'head' }, { a: H(0.1, -0.05, 0.03), r: [0.09, 0.08, 0.09], c: A, j: 'head', m: true }, { a: H(0.033, -0.062, 0.135), r: [0.046, 0.038, 0.042], c: B, j: 'head', m: true, k: 0.02 }, { a: H(0, -0.095, 0.115), r: [0.036, 0.024, 0.036], c: B, j: 'head', k: 0.02 },
    ] }],
    more(S) {
      eyes(S, eye, 0.058, { sheet: 'green', lid: c.coat, yaw: 0.32, lash: null }); S.gloss.add(orb(8, 5), 'head', '#ff7f92', place(H(0, -0.036, 0.178), [0, 0, 0], [0.023, 0.016, 0.014]));
      S.fur.both(leaf(0.19, 0.17, { cup: 0.35, thick: 0.03, bend: 0.05, stem: 1, fat: 0.05, tip: 0.85, out: c.coat, inn: '#ffb3a8' }), 'earL', '#ffffff', place(H(0.105, 0.085, -0.01), [0, 0.1, 1.2]));
      for (const [y, a] of [[0, 0.12], [-0.02, -0.08], [-0.035, -0.28]]) S.gloss.both(keep('whisker', () => new T.ConeGeometry(0.004, 0.2, 3, 1, true).translate(0, 0.1, 0)), 'head', '#fffaf0', place(H(0.06, -0.055 + y, 0.16), [0.35, 0, -Math.PI / 2 + a]));
      collar(S, [0, 0.585, 0.22], 0.118, 0.6, '#2f7bff', 0.12); S.gloss.add(orb(8, 6), 'neck', '#ffc22e', place([0, 0.52, 0.325], [0, 0, 0], 0.03));
    },
  };
}
function pig(c) {
  const H = (x, y, z) => [x, 0.72 + y, 0.46 + z], F = [[0.17, 0.44, 0.24], [0.17, 0.25, 0.26], [0.17, 0.08, 0.25]], K = [[0.17, 0.46, -0.28], [0.18, 0.26, -0.33], [0.17, 0.08, -0.29]], eye = H(0.125, 0.045, 0.165);
  return {
    height: 1.12, shade: [0.35, 0.7], hair: 60, deep: 0.35, legs: 0.42, gait: { rate: 1.9, step: 0.42, knee: 0.9, hop: 0.3, sway: 0.8, wag: 5, tail: 0 },
    bones: joints({ body: [0, 0.56, 0], neck: [0, 0.62, 0.22], head: H(0, -0.06, -0.08), lid: eye, more: [['jaw', 'head', H(0, -0.13, 0.05)], ['earL', 'head', H(0.15, 0.17, 0)], ...legJoints('fl', F), ...legJoints('bl', K), ...tailJoints([0, 0.68, -0.5], [0, 0.72, -0.58], [0, 0.72, -0.64])] }),
    clay: [{ cell: 0.07, blend: 0.1, parts: [
      { a: [0, 0.59, -0.04], r: [0.32, 0.3, 0.46], c: A, j: 'body' }, { a: [0, 0.62, -0.26], r: [0.28, 0.27, 0.25], c: A, j: 'body' }, { a: [0, 0.62, 0.2], b: H(0, -0.04, -0.08), r: 0.26, r2: 0.2, c: A, j: 'neck', k: 0.15 }, ...leg('fl', F, [0.115, 0.082, 0.072], 0.08), ...leg('bl', K, [0.135, 0.085, 0.072], 0.08),
    ] }, { cell: 0.046, blend: 0.07, parts: [
      { a: H(0, 0.01, 0), r: [0.245, 0.225, 0.21], c: A, j: 'head' }, { a: H(0.13, -0.1, 0.06), r: [0.12, 0.11, 0.13], c: A, j: 'head', m: true }, { a: H(0, -0.03, 0.13), b: H(0, -0.045, 0.27), r: 0.12, r2: 0.09, c: A, j: 'head', k: 0.05 }, { a: H(0, -0.04, 0.3), r: [0.122, 0.1, 0.034], rot: [-0.12, 0, 0], c: B, j: 'head', k: 0.012 }, { a: H(0, -0.195, 0.14), r: [0.09, 0.045, 0.12], rot: [0.12, 0, 0], c: A, j: 'jaw', k: 0.03 },
    ] }],
    more(S) {
      eyes(S, eye, 0.066, { sheet: 'brown', lid: c.coat, yaw: 0.35 }); S.fur.both(orb(10, 6), 'head', '#6d2b38', place(H(0.043, -0.036, 0.331), [-0.12, 0, 0.2], [0.021, 0.034, 0.014]));
      smile(S, H(0, -0.155, 0.14), [0.092, 0.026, 0.11], [-0.006, 0.07, 0.25, 0.055, 0.015, 0.075]);
      S.fur.both(leaf(0.27, 0.24, { cup: 0.3, thick: 0.035, bend: -0.75, stem: 0.9, fat: 0.25, tip: 0.8, out: c.coat, inn: c.ear }), 'earL', '#ffffff', place(H(0.12, 0.16, 0), [0.7, -0.1, 0.75]));
      tail(S.fur, Array.from({ length: 13 }, (_, i) => [Math.sin(i * 0.95) * 0.055 * Math.min(1, i / 3), 0.69 + Math.cos(i * 0.95) * 0.055 * Math.min(1, i / 3), -0.48 - i * 0.014]), 0.034, 0.014, c.second, 6);
      hoof(S, 'fl2L', c.hoof, F[2], 0.85); hoof(S, 'bl2L', c.hoof, K[2], 0.85);
    },
  };
}
function horse(c) {
  const H = (x, y, z) => [x, 2.28 + y, 0.98 + z], F = [[0.2, 1.24, 0.5], [0.2, 0.68, 0.54], [0.2, 0.14, 0.5]], K = [[0.2, 1.3, -0.54], [0.21, 0.72, -0.68], [0.21, 0.14, -0.58]], eye = H(0.172, 0.04, 0.13);
  const mane = Array.from({ length: 7 }, (_, i) => { const t = i / 6, y = mix(2.5, 1.86, t), z = mix(0.84, 0.3, t); return { a: [0.02, y, z], b: [0.28 + t * 0.03, y - 0.42 + t * 0.14 + (i % 2) * 0.05, z + 0.09], r: 0.1, r2: 0.055, c: B, j: i < 2 ? 'head' : 'neck', k: 0.05 }; });
  return {
    height: 2.78, shade: [0.9, 1.5], hair: 40, deep: 0.55, legs: 1.25, gait: { rate: 1.25, step: 0.4, knee: 1.15, hop: 0.32, sway: 1 },
    bones: joints({ body: [0, 1.42, 0], neck: [0, 1.56, 0.42], head: H(0, -0.12, -0.12), lid: eye, more: [['jaw', 'head', H(0, -0.28, 0.2)], ['earL', 'head', H(0.1, 0.2, -0.04)], ...legJoints('fl', F), ...legJoints('bl', K), ...tailJoints([0, 1.64, -0.82], [0, 1.4, -1.0], [0, 1.0, -1.04])] }),
    clay: [{ cell: 0.1, low: 0.129, blend: 0.12, parts: [
      { a: [0, 1.42, -0.05], r: [0.34, 0.33, 0.64], c: A, j: 'body' }, { a: [0, 1.4, 0.42], r: [0.28, 0.33, 0.27], c: A, j: 'body', k: 0.2 }, { a: [0, 1.5, -0.5], r: [0.32, 0.32, 0.32], c: A, j: 'body', k: 0.2 }, { a: [0, 1.5, 0.48], b: [0, 2.16, 0.86], r: 0.28, r2: 0.17, c: A, j: 'neck', k: 0.22 },
      ...leg('fl', F, [0.17, 0.1, 0.092], 0.12), ...leg('bl', K, [0.23, 0.105, 0.092], 0.12),
      { a: [0, 1.64, -0.8], b: [0, 1.42, -1.0], r: 0.08, r2: 0.13, c: B, j: 't1', k: 0.05 }, { a: [0, 1.42, -1.0], b: [0, 1.0, -1.04], r: 0.14, r2: 0.13, c: B, j: 't2', k: 0.05 }, { a: [0, 1.0, -1.04], b: [0, 0.55, -0.98], r: 0.13, r2: 0.02, c: B, j: 't3', k: 0.05 },
    ] }, { cell: 0.056, blend: 0.08, parts: [
      { a: [0, 1.9, 0.7], b: [0, 2.16, 0.86], r: 0.16, r2: 0.175, c: A, j: 'neck', k: 0.14 }, { a: H(0, 0.03, 0), r: [0.205, 0.21, 0.225], c: A, j: 'head' }, { a: H(0.08, -0.1, 0.04), r: [0.11, 0.17, 0.18], c: A, j: 'head', m: true }, { a: H(0, -0.03, 0.13), b: H(0, -0.27, 0.4), r: 0.16, r2: 0.125, c: A, j: 'head' }, { a: H(0, 0.09, 0.2), b: H(0, -0.18, 0.46), r: 0.045, r2: 0.05, c: B, j: 'head', k: 0.05 },
      { a: H(0, -0.3, 0.44), r: [0.15, 0.125, 0.14], c: C, j: 'head', k: 0.08 }, { a: H(0, -0.45, 0.34), r: [0.095, 0.05, 0.12], rot: [0.6, 0, 0], c: C, j: 'jaw', k: 0.03 }, ...mane,
      { a: H(0, 0.24, -0.02), b: H(0.05, 0.05, 0.24), r: 0.075, r2: 0.02, c: B, j: 'head', k: 0.025 }, { a: H(0, 0.24, -0.02), b: H(-0.08, 0.09, 0.2), r: 0.07, r2: 0.02, c: B, j: 'head', k: 0.025 },
    ] }],
    more(S) {
      eyes(S, eye, 0.085, { sheet: 'brown', lid: c.coat, yaw: 0.62 }); S.fur.both(orb(10, 6), 'head', '#2b1a18', place(H(0.072, -0.265, 0.555), [0.2, 0.45, 0.7], [0.036, 0.02, 0.022]));
      smile(S, H(0, -0.405, 0.38), [0.1, 0.04, 0.12], [-0.01, 0.06, 0.6, 0.06, 0.018, 0.09]);
      S.fur.both(leaf(0.25, 0.15, { cup: 0.7, thick: 0.035, bend: -0.1, stem: 0.8, fat: 0.35, tip: 0.8, out: c.coat, inn: c.ear }), 'earL', '#ffffff', place(H(0.09, 0.18, -0.03), [0, 0.2, 1.25]));
      const strap = c.halter; S.gloss.add(keep('noseband', () => new T.TorusGeometry(1, 0.13, seg(6), seg(20)).scale(1, 1, 1.4)), 'head', strap, place(H(0, -0.17, 0.27), [0.86, 0, 0], [0.165, 0.185, 0.165]));
      S.gloss.both(new T.TubeGeometry(new T.CatmullRomCurve3([H(0.165, -0.17, 0.25), H(0.2, -0.1, 0.1), H(0.215, 0.02, -0.04), H(0.15, 0.19, -0.1)].map(p => V(...p))), seg(8), 0.02, 5), 'head', strap, new T.Matrix4()); S.gloss.both(orb(8, 6), 'head', '#ffc22e', place(H(0.17, -0.17, 0.25), [0, 0, 0], 0.036));
      hoof(S, 'fl2L', c.hoof, F[2], 1.35); hoof(S, 'bl2L', c.hoof, K[2], 1.35);
    },
  };
}
// Plump folded wing, shoulder at the front, thinning to a point behind. Two shades, like short feathers over long ones.
const wingShape = () => keep('wing', () => { const g = new T.SphereGeometry(1, seg(10), seg(8)).rotateX(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) * 0.5 - 0.42, b = clamp(-z); p.setXYZ(i, p.getX(i) * (1 - b * 0.35), p.getY(i) * (1 - 0.35 * b) - b * b * 0.35, z); } g.computeVertexNormals(); return paint(g, (x, y, z) => (z > -0.38 ? '#ffffff' : z > -0.6 ? '#c9bdb8' : '#8f8280')); });
// Hen, rooster and chick. Wings rest folded along the body and open out for a flap.
function fowl(c, age) {
  const cock = age === 'rooster', chick = age === 'chick', H = chick ? (x, y, z) => [x, 0.37 + y, 0.06 + z] : cock ? (x, y, z) => [x, 1.02 + y, 0.28 + z] : (x, y, z) => [x, 0.84 + y, 0.27 + z];
  const hip = chick ? [0.055, 0.12, 0] : [0.1, cock ? 0.36 : 0.32, 0], knee = [hip[0], hip[1] * 0.62, 0.01], w = chick ? [0.118, 0.225, 0.05] : [0.188, cock ? 0.63 : 0.52, 0.12], eye = chick ? H(0.058, 0.012, 0.066) : H(0.058, 0.018, 0.056), up = cock ? 0.12 : 0, legC = '#f2a03a';
  return {
    height: chick ? 0.5 : cock ? 1.3 : 1.05, shade: chick ? [0.05, 0.25] : [0.3, 0.6], hair: chick ? 95 : 55, deep: 0.8, legs: hip[1], gait: { like: 'fowl', rate: chick ? 3 : 2, step: 0.55, hop: chick ? 0.16 : 0.24 },
    bones: joints({ body: [0, chick ? 0.2 : 0.46 + up, 0], neck: chick ? [0, 0.27, 0.03] : [0, 0.56 + up, 0.14], head: H(0, -0.05, -0.02), lid: eye, more: [['wingL', 'body', w], ...legJoints('fl', [hip, knee])] }),
    clay: [{ cell: chick ? 0.034 : cock ? 0.07 : 0.0695, blend: chick ? 0.03 : 0.08, parts: chick ? [
      { a: [0, 0.2, -0.01], r: [0.13, 0.115, 0.14], c: A, j: 'body' }, { a: [0, 0.24, -0.1], b: [0, 0.29, -0.17], r: 0.05, r2: 0.012, c: A, j: 'body' }, { a: H(0, 0, 0), r: [0.108, 0.102, 0.1], c: A, j: 'head' },
    ] : [
      { a: [0, 0.46 + up, -0.02], r: [0.215, 0.2, 0.26], c: A, j: 'body' }, { a: [0, 0.46 + up, 0.13], r: [0.175, 0.19, 0.16], c: A, j: 'body' }, { a: [0, 0.33 + up * 0.6, -0.03], r: [0.17, 0.13, 0.18], c: B, j: 'body' }, { a: [0, 0.54 + up, -0.18], b: [0, 0.7 + up, -0.33], r: 0.13, r2: 0.05, c: D, j: 'body' },
      { a: [0, 0.54 + up, 0.13], b: H(0, -0.05, -0.03), r: 0.15, r2: 0.082, c: C, j: 'neck' }, { a: H(0, 0, 0), r: [0.1, 0.096, 0.1], c: C, j: 'head', k: 0.04 }, { a: hip, b: [hip[0], hip[1] - 0.1, 0], r: 0.075, r2: 0.04, c: B, j: 'flL', mj: 'flR', m: true, k: 0.04 },
    ] }],
    more(S) {
      const k = chick ? 0.75 : 1; eyes(S, eye, chick ? 0.034 : 0.037, { sheet: 'bead', lid: chick ? c.coat : c.skin, yaw: chick ? 0.45 : 0.62, lash: null, open: 1.05, w: 12 });
      S.gloss.add(keep('beak', () => new T.ConeGeometry(0.034, 0.085, 6).rotateX(Math.PI / 2)), 'head', '#ffb02e', place(H(0, -0.012, chick ? 0.112 : 0.122), [0.12, 0, 0], [k, k * 0.8, k])); S.gloss.add(keep('beak', null), 'head', '#e58a1f', place(H(0, -0.032, chick ? 0.1 : 0.112), [0.35, 0, 0], [k * 0.7, k * 0.5, k * 0.75]));
      S.fur.both(wingShape(), 'wingL', c.wing, place([w[0], w[1] - 0.02 * k, w[2]], [0.18, -0.06, chick ? 0.25 : 0.12], chick ? [0.035, 0.06, 0.13] : [0.06, 0.13, 0.36]));
      const shank = hip[1] * 0.62; S.gloss.both(keep('shank', () => new T.CylinderGeometry(0.016, 0.014, 1, 5, 1, true).translate(0, 0.5, 0)), 'fl2L', legC, place([hip[0], 0.02, 0.01], [0, 0, 0], [k, shank + (chick ? 0.02 : 0.08), k])); for (const a of [-0.5, 0, 0.5, Math.PI]) S.gloss.both(keep('toe', () => new T.ConeGeometry(0.018, 0.12, 4, 1).translate(0, 0.05, 0).rotateX(Math.PI / 2)), 'fl2L', legC, place([hip[0], 0.018, 0.01], [0, a, 0], a > 1 ? [k, k, k * 0.5] : [k, k, k * (chick ? 0.75 : 1)]));
      if (chick) return;
      const red = '#e8323c'; for (const [y, z, r] of cock ? [[0.115, 0.075, 0.045], [0.15, 0.025, 0.055], [0.14, -0.035, 0.052], [0.1, -0.085, 0.042]] : [[0.1, 0.05, 0.034], [0.115, 0, 0.038], [0.095, -0.045, 0.032]]) S.gloss.add(orb(7, 5), 'head', red, place(H(0, y, z), [0.2, 0, 0], [0.018, r * 1.25, r])); S.gloss.both(orb(7, 5), 'head', red, place(H(0.022, cock ? -0.1 : -0.085, 0.095), [0, 0.3, 0], [0.014, cock ? 0.052 : 0.036, 0.028]));
      const fan = cock ? [[0, 0.66, 1.45, '#1f7a5c'], [0.05, 0.62, 1.25, '#176a70'], [-0.05, 0.62, 1.25, '#176a70'], [0.1, 0.56, 1.0, '#1f7a5c'], [-0.1, 0.56, 1.0, '#1f7a5c'], [0.13, 0.44, 0.7, '#e0952c'], [-0.13, 0.44, 0.7, '#e0952c']] : [[0, 0.24, 1.1], [0.05, 0.23, 1.0], [-0.05, 0.23, 1.0], [0.09, 0.2, 0.85], [-0.09, 0.2, 0.85]];
      for (const [x, l, a, tint] of fan) S[cock ? 'gloss' : 'fur'].add(leaf(l, cock ? 0.2 : 0.13, { cup: 0.25, thick: 0.012, bend: cock ? -1 : 0.1, stem: 0.5, fat: 0.6, tip: 0.6, n: cock ? 6 : 3, m: 2 }), 'body', tint || c.sock, place([x * 0.6, 0.6 + up, -0.24], [0, Math.PI / 2 - x * 3, a, 'YZX']).multiply(place([0, 0, 0], [Math.PI / 2, 0, 0])));
    },
    locks: chick ? [{ at: H(0, 0.1, 0), r: 0.05, n: 4, len: 0.06, wid: 0.022, flow: [0, 0.6, -1], fan: 9, lift: 0.5, tip: 0 }] : [{ at: [0, 0.6 + up, 0.16], r: [0.18, 0.13, 0.16], n: cock ? 18 : 9, len: cock ? 0.14 : 0.12, wid: 0.06, flow: [0, -1, 0], fan: 1, lift: 0.1, tip: 0.3 }],
  };
}
function bird(c) {
  const H = (x, y, z) => [x, 0.36 + y, 0.1 + z], w = [0.092, 0.265, 0.05], eye = H(0.051, 0.01, 0.052), hip = [0.045, 0.12, 0];
  return {
    height: 0.48, shade: [0.05, 0.25], hair: 90, deep: 0.6, legs: 0.12, gait: { like: 'fly', rate: 2, hop: 0.2 },
    bones: joints({ body: [0, 0.24, 0], neck: [0, 0.29, 0.06], head: H(0, -0.03, -0.01), lid: eye, more: [['wingL', 'body', w], ...legJoints('fl', [hip, [0.045, 0.07, 0]])] }),
    clay: [{ cell: 0.034, blend: 0.05, parts: [{ a: [0, 0.23, -0.02], r: [0.105, 0.1, 0.16], rot: [-0.45, 0, 0], c: A, j: 'body' }, { a: [0, 0.225, 0.045], r: [0.085, 0.09, 0.09], c: B, j: 'body', k: 0.03 }, { a: [0, 0.165, -0.03], r: [0.07, 0.05, 0.09], c: C, j: 'body', k: 0.03 }, { a: H(0, 0, 0), r: [0.095, 0.09, 0.09], c: A, j: 'head', k: 0.04 }] }],
    more(S) {
      eyes(S, eye, 0.031, { sheet: 'bead', lid: c.coat, yaw: 0.5, lash: null, open: 1.05, w: 12 }); S.gloss.add(keep('bill', () => new T.ConeGeometry(0.022, 0.07, 6).rotateX(Math.PI / 2)), 'head', '#3a3036', place(H(0, -0.01, 0.112)));
      S.fur.both(wingShape(), 'wingL', c.wing, place([w[0] - 0.008, w[1] - 0.01, w[2] + 0.02], [-0.32, 0, 0.16], [0.03, 0.068, 0.3]));
      for (const x of [-0.1, 0.1]) S.fur.add(leaf(0.26, 0.09, { cup: 0.1, thick: 0.012, bend: 0, stem: 0.8, fat: 0.6, out: c.wing, n: 3, m: 2 }), 'body', '#ffffff', place([0, 0.2, -0.13], [0, Math.PI / 2 + x, -0.35, 'YZX']).multiply(place([0, 0, 0], [Math.PI / 2, 0, 0])));
      for (const a of [-0.4, 0.4, Math.PI]) S.gloss.both(keep('claw', () => new T.ConeGeometry(0.009, 0.06, 4, 1).translate(0, 0.03, 0).rotateX(Math.PI / 2)), 'fl2L', '#4a3b3b', place([hip[0], 0.01, 0], [0, a, 0])); S.gloss.both(keep('shin', () => new T.CylinderGeometry(0.009, 0.009, 0.13, 4, 1, true).translate(0, 0.07, 0)), 'fl2L', '#4a3b3b', place([hip[0], 0, 0]));
    },
  };
}
function butterfly() {
  const y = 0.2;
  return {
    height: 0.4, shade: [0, 0.1], hair: 90, gait: { like: 'flutter', rate: 1 }, bones: joints({ body: [0, y, 0], neck: [0, y, 0.1], head: [0, y, 0.13], lid: [0.03, y + 0.02, 0.19], more: [['wingL', 'body', [0.015, y + 0.03, 0.03]], ['wing2L', 'body', [0.015, y + 0.03, 0]]] }),
    clay: [{ cell: 0.024, blend: 0.02, parts: [{ a: [0, y, 0.08], b: [0, y, -0.02], r: 0.042, r2: 0.036, c: A, j: 'body' }, { a: [0, y, -0.03], b: [0, y - 0.02, -0.2], r: 0.032, r2: 0.014, c: B, j: 'body' }, { a: [0, y + 0.01, 0.15], r: 0.046, c: A, j: 'head' }] }],
    more(S) {
      eyes(S, [0.026, y + 0.022, 0.176], 0.024, { sheet: 'bead', lid: '#4a3040', yaw: 0.5, lash: null, w: 10 }); S.gloss.both(new T.TubeGeometry(new T.CatmullRomCurve3([[0.012, y + 0.05, 0.17], [0.03, y + 0.11, 0.23], [0.06, y + 0.12, 0.29]].map(p => V(...p))), 5, 0.005, 4), 'head', '#33202a', new T.Matrix4()); S.gloss.both(orb(6, 4), 'head', '#33202a', place([0.06, y + 0.12, 0.29], [0, 0, 0], 0.011));
      const flat = place([0, 0, 0], [-Math.PI / 2, 0, 0]); S.gloss.both(leaf(0.4, 0.36, { cup: 0.08, thick: 0.004, bend: 0, stem: 0.12, fat: 0.72, tip: 0.5, n: 8 }), 'wingL', '#ffffff', place([0.02, y + 0.035, 0.04], [0, 0.42, 0]).multiply(flat), 'wing'); S.gloss.both(leaf(0.3, 0.27, { cup: 0.08, thick: 0.004, bend: 0, stem: 0.12, fat: 0.62, tip: 0.5, n: 7 }), 'wing2L', '#ffe3a8', place([0.02, y + 0.028, 0], [0, -0.62, 0]).multiply(flat), 'wing');
    },
  };
}

/* ---------- coats ---------- */
const blobs = // patches: balls of color [x, y, z, size] with wobbly edges; returns how far inside a point is
  (...l) => (x, y, z) => l.reduce((m, [a, b, c, r]) => Math.max(m, r - Math.hypot(x - a, y - b, z - c)), -1) + 0.045 * Math.sin(x * 11 + z * 7) * Math.cos(y * 9 + z * 5);
const HOOF = '#4a3a34', KINDS = {
  shadow: [bovine, false, { coat: '#3b373f', skin: '#413c44', ear: '#6b4c4e', nose: '#3a363e', tag: 'tagA', hoof: '#2f2a30' }],
  sprout: [bovine, false, { coat: '#a14f2c', skin: '#ffd9c4', ear: '#e8a893', nose: '#f08f8f', lid: '#fff1de', sock: '#fff1de', hoof: HOOF, spots: ['#fff1de', blobs([0, 1.2, 0.88, 0.33], [0, 1.45, 0.72, 0.2], [0, 0.6, 0.5, 0.2])] }],
  stormy: [bovine, false, { coat: '#9aa1b0', second: '#c9ced8', skin: '#d6d9e0', ear: '#d9aeb0', nose: '#6d6f7e', sock: '#c9ced8', hoof: '#4b4a55' }],
  calf: [bovine, false, { coat: '#d99b58', second: '#eec794', skin: '#f8e0bf', ear: '#eab59b', nose: '#8a5b4c', sock: '#f3d6ab', hoof: HOOF, tag: 'tagB', grow: 1.14 }],
  cowRed: [bovine, true, { coat: '#a3492a', skin: '#ffd9c4', ear: '#e8a893', nose: '#f08f8f', lid: '#fff1de', sock: '#fff1de', brush: '#fff1de', hoof: HOOF, tag: 'tagB', spots: ['#fff1de', blobs([0, 1.74, 1.5, 0.39], [0, 2.02, 1.3, 0.22], [0, 1.0, 0.8, 0.32])] }],
  cowCream: [bovine, true, { coat: '#f6e4c4', second: '#fff3dc', skin: '#f9c6b4', ear: '#f5b8a6', nose: '#f0968f', hoof: '#a98868', bell: '#e23b3b' }],
  cowSpot: [bovine, true, { coat: '#fffaf0', skin: '#ffc4b8', ear: '#ffb3a8', nose: '#f59a98', brush: '#37333a', hoof: HOOF, bell: '#2f7bff', spots: ['#37333a', blobs([0.3, 1.84, 1.24, 0.27], [-0.4, 1.5, 0.45, 0.4], [0.42, 1.42, -0.25, 0.42], [-0.3, 1.6, -0.72, 0.38], [0.36, 0.98, 0.74, 0.3], [0.25, 0.85, -0.85, 0.22], [0, 1.9, 0.75, 0.22])] }],
  cowBlack: [bovine, true, { coat: '#3b373f', second: '#fffaf0', skin: '#6a5c62', ear: '#7d5a5c', nose: '#3a363e', hoof: '#2f2a30', tag: 'tagA' }],
  hen: [fowl, 'hen', { coat: '#c8642e', second: '#e89a52', skin: '#d9762f', sock: '#8a3b22', wing: '#a94a24' }],
  rooster: [fowl, 'rooster', { coat: '#b8382a', second: '#7a2620', skin: '#ffb02e', sock: '#b8382a', wing: '#8f2c22' }],
  chick: [fowl, 'chick', { coat: '#ffd83d', wing: '#ffc928' }],
  dog: [dog, 0, { coat: '#35323b', second: '#fffaf0', sock: '#fffaf0', skin: '#c8793a', ear: '#5b4a50' }],
  cat: [cat, 0, { coat: '#f09a3c', second: '#fff6e6', sock: '#fff6e6', spots: ['#c9662a', (x, y, z) => Math.min((Math.sin((z + Math.abs(x) * 0.5) * 34) - 0.45) * 0.04, (y - 0.42) * 0.3, z > 0.36 ? (y - 0.8) * 0.3 : z < -0.3 ? (0.84 - y) * 0.3 : 1)] }],
  pig: [pig, 0, { coat: '#ffaeb4', second: '#ff8f9e', ear: '#ff9aa8', hoof: '#8a5a55' }],
  horse: [horse, 0, { coat: '#b8672f', second: '#fff0d2', skin: '#8a5a46', ear: '#d99a78', sock: '#fff6e6', hoof: HOOF, halter: '#2f7bff' }],
  bird: [bird, 0, { coat: '#3d8bff', second: '#ff9a4a', skin: '#fff6e6', wing: '#2766d8' }],
  butterfly: [butterfly, 0, { coat: '#4a3040', second: '#33202a' }],
};

/* ---------- putting one together ---------- */
const dressed = new Map();
function dress(kind) {
  const key = kind + quality(); if (dressed.has(key)) return dressed.get(key);
  const [make, arg, c] = KINDS[kind], s = make(c, arg), J = Object.fromEntries(s.bones.map(([n], i) => [n, i])), names = s.bones.map(o => o[0]), S = { fur: skin(J), gloss: skin(J) }, [y0, y1] = s.shade;
  const patch = c.spots && ((x, y, z) => clamp(c.spots[1](x, y, z), -0.15, 0.15));
  const coats = [c.coat, c.second || c.coat, c.skin || c.coat, c.sock || c.coat, c.spots?.[0] || c.coat].map(h => new T.Color(h));
  for (const g of keep(make.name + arg, () => s.clay.map(o => sculpt(o.parts.map(e => ({ ...e, j: J[e.j], mj: e.mj && J[e.mj] })), { cell: isLow() ? o.low || o.cell * 1.42 : o.cell, blend: o.blend })))) {
    const { position: p, normal: n, color: k, skinIndex: si, skinWeight: sw } = g.attributes;
    S.fur.add(g, i => [0, 1, 2, 3].map(x => [names[si.array[i * 4 + x]], sw.array[i * 4 + x]]), i => { const l = 0.72 + 0.28 * smooth(-0.95, 0.3, n.getY(i)) * smooth(y0 - 0.4, y1, p.getY(i) + 0.4); return [l, l, l]; }, undefined, 'white',
      i => { const w = [k.getX(i), k.getY(i), k.getZ(i)]; return [...w, Math.max(0, 1 - w[0] - w[1] - w[2]), patch ? patch(p.getX(i), p.getY(i), p.getZ(i)) : -1]; });
  }
  locks(S.fur, s.locks || [], isLow(), patch); s.more(S); const d = { ...s, grow: c.grow, fur: S.fur.done(true), gloss: S.gloss.done(), coat: fur(coats, s.hair, s.deep ?? 1) }; dressed.set(key, d); return d;
}

/* ---------- moving ---------- */
const s = Math.sin, gaits = {
  four(d, m) { // four-legged: walk, bounce, look about, chew, swish
    const { t, turn, I, W, P, ph, a } = m, look = s(t * 0.43) * s(t * 0.31 + 1); let up = I * s(t * 2) * 0.006;
    turn('neck', I * (s(t * 2) * 0.015 + s(t * 0.5) * 0.04), I * look * 0.25); turn('head', I * s(t * 0.7) * 0.05, I * look * 0.3, I * s(t * 0.37) * 0.08);
    if (W) {
      for (const [n, o] of [['blL', 0], ['flL', 0.25], ['blR', 0.5], ['flR', 0.75]]) { const u = (ph + o) % 1, v = (u - 0.6) / 0.4, k = u < 0.6 ? mix(1, -1, u / 0.6) : mix(-1, 1, ease(v)), f = u < 0.6 ? 0 : s(Math.PI * v); turn(n, (-k * a.step - f * 0.25) * W); turn(n.slice(0, 2) + '2' + n[2], f * a.knee * W); } // on the ground 60% of the step, then swing through
      up += W * Math.abs(s(ph * TAU)) * 0.03 * d.legs; turn('body', 0, 0, W * s(ph * TAU) * 0.03); turn('neck', W * s(ph * TAU * 2) * 0.07); turn('head', W * s(ph * TAU * 2 + 0.6) * -0.05);
    }
    if (P) {
      const u = (t * 1.9) % 1, air = s(u * Math.PI), tip = s(u * TAU); up += P * air * a.hop; turn('body', -P * tip * 0.16); turn('neck', P * tip * 0.1 - P * 0.12); turn('t1', P * (a.tail ?? 0.9)); turn('jaw', P * 0.12);
      for (const e of 'LR') { turn('fl' + e, P * (0.1 - air * 0.55)); turn('fl2' + e, P * air * 1.1); turn('bl' + e, P * (air * 0.5 - 0.1)); turn('bl2' + e, P * air * 0.3); turn('ear' + e, 0, 0, (e === 'L' ? 1 : -1) * P * (0.5 * s(u * TAU - 1.2) + 0.1)); }
    }
    const sw = (0.25 + 0.2 * W + 0.3 * P) * a.sway, f = a.wag ? a.wag * (1 + P) : 1.7; for (const [i, k] of [1, 1.3, 1.5].entries()) turn('t' + (i + 1), 0, 0, s(t * f - i * 0.8) * sw * k);
    if (a.chew) { const c = I * smooth(0.1, 0.4, s(t * 0.33 + 1)); turn('jaw', -c * (0.06 + 0.06 * s(t * 6.5)), c * s(t * 6.5 + 1.2) * 0.13); }
    if (a.pant) turn('jaw', (0.5 + 0.5 * s(t * 9)) * 0.08);
    return up;
  },
  fowl(d, m) { // birds on foot: quick head turns, pecking, head-bob walk, flapping hop
    const { t, turn, I, W, P, ph, a } = m, n = Math.floor(t * 1.1), hold = k => s(k * 12.9) * 0.6, peck = I * smooth(0.6, 0.85, s(t * 0.55)), u = (t * 2.4) % 1, air = P * s(u * Math.PI);
    turn('head', peck * 0.5, (1 - peck) * mix(hold(n - 1), hold(n), smooth(0, 0.22, (t * 1.1) % 1)) * (1 - W * 0.8), 0); turn('neck', peck * (1.25 + 0.3 * s(t * 10)) + W * 0.22 * s(ph * TAU * 2)); turn('body', peck * 0.42 - P * 0.1, 0, W * s(ph * TAU) * 0.07);
    for (const [e, o, k] of [['L', 0, 1], ['R', 0.5, -1]]) { const v = (ph + o) % 1, g = v < 0.55 ? mix(1, -1, v / 0.55) : mix(-1, 1, ease((v - 0.55) / 0.45)), f = v < 0.55 ? 0 : s(((v - 0.55) / 0.45) * Math.PI); turn('fl' + e, -peck * 0.42 + W * (-g * a.step - f * 0.3) - air * 0.4); turn('fl2' + e, W * f * 1.1 + air * 0.9); wing(turn, e, k, P * 0.85, s(t * 26) * 0.55); turn('wing' + e, 0, 0, k * I * Math.max(0, s(t * 0.9 + 2) - 0.92) * 3); }
    return air * a.hop;
  },
  fly(d, m) { // walk and happy are both flying; idle sits on its feet
    const { t, turn, I, W, P } = m, F = Math.max(W, P), n = Math.floor(t * 1.4), hold = k => s(k * 12.9) * 0.7, fast = 20 + P * 6;
    turn('head', -F * 0.2, I * mix(hold(n - 1), hold(n), smooth(0, 0.2, (t * 1.4) % 1)), 0); turn('body', F * 0.38 + I * Math.max(0, s(t * 1.3)) * 0.12, 0, P * s(t * 5) * 0.3); for (const [e, k] of [['L', 1], ['R', -1]]) { wing(turn, e, k, F, s(t * fast) * 0.75 + 0.1); turn('fl' + e, F * 1.2); }
    return F * (0.05 * s(t * fast + 2) + 0.06 * s(t * 3)) + I * Math.max(0, s(t * 1.9) - 0.9) * 0.6;
  },
  flutter(d, m) { // wings always moving: slow open and shut at rest, quick when it travels
    const { t, turn, I, W, P } = m, open = I * (0.75 + 0.55 * s(t * 2.2)) + (1 - I) * (0.45 + 0.85 * s(t * (22 + P * 8))); for (const [e, k] of [['L', 1], ['R', -1]]) { turn('wing' + e, 0, 0, k * open); turn('wing2' + e, 0, 0, k * open * 0.85); }
    turn('body', -0.25 * (1 - I), 0, P * s(t * 4) * 0.5); return (1 - I) * (0.1 * s(t * 5) + 0.06 * s(t * 8.3)) + I * 0.02 * s(t * 2.2);
  },
};
// Folded wings lie flat against the side. This turns them out level and flaps them.
const wing = (turn, e, k, open, flap) => turn('wing' + e, (-Math.PI / 2) * open, 0, k * open * (Math.PI / 2 + flap));
export function makeCritter(kind) {
  const d = dress(kind), g = new T.Group(), B0 = {}, home = Object.fromEntries(d.bones.map(o => [o[0], o[2]])), bones = d.bones.map(([n, up, p]) => { const b = new T.Bone(); b.rotation.order = 'ZYX'; b.position.set(...p.map((v, i) => v - (up ? home[up][i] : 0))); (up ? B0[up] : g).add(b); return (B0[n] = b); });
  g.updateMatrixWorld(true); const sk = new T.Skeleton(bones);
  for (const [geo, m] of [[d.fur, d.coat], [d.gloss, gloss()]]) { const o = new T.SkinnedMesh(geo, m); o.castShadow = o.receiveShadow = true; o.bind(sk, new T.Matrix4()); o.boundingSphere = new T.Sphere(V(0, d.height / 2, 0), d.height); g.add(o); }
  const ground = d.legs && contact(1), wide = d.height * (d.gait.sway ? 0.42 : 0.3); if (ground) g.add(ground); // soft shadow under the feet, smaller while it is in the air
  const top = new T.Group(), grow = d.grow || 1; top.add(g); g.scale.setScalar(grow);
  const show = { idle: 1, walk: 0, happy: 0 }, at = {}, turn = (n, x = 0, y = 0, z = 0) => { const o = (at[n] ||= [0, 0, 0]); o[0] += x; o[1] += y; o[2] += z; }, move = gaits[d.gait.like || 'four'], y0 = bones[0].position.y; let now = 'idle', t = Math.random() * 9, blink = 1 + Math.random() * 3, flick = 2, ear = 'earL', ph = Math.random();
  return {
    group: top, height: d.height * grow,
    play(n) { if (n in show) now = n; },
    update(dt) {
      t += dt; ph += dt * d.gait.rate; for (const k in show) show[k] = clamp(show[k] + (k === now ? dt : -dt) * 4); for (const k in at) at[k].fill(0);
      const up = move(d, { t, ph, turn, I: show.idle, W: show.walk, P: show.happy, a: d.gait });
      if ((flick -= dt) < -0.35) { flick = 1.2 + Math.random() * 3.5; ear = Math.random() < 0.5 ? 'earL' : 'earR'; } if (flick < 0) turn(ear, 0, 0, s((-flick / 0.35) * TAU) * 0.35);
      if ((blink -= dt) < -0.2) blink = Math.random() < 0.2 ? 0.12 : 1.6 + Math.random() * 3.4; const shut = blink < 0 ? s((-blink / 0.2) * Math.PI) : 0; for (const e of 'LR') turn('lid' + e, shut * 1.55 + show.happy * 0.12);
      for (const k in at) B0[k]?.rotation.set(...at[k]); bones[0].position.y = y0 + up; if (ground) { const k = wide * (1 - clamp(up * 0.9, 0, 0.5)); ground.scale.set(k, 1, k * (d.gait.sway ? 1.5 : 1.1)); }
    },
    dispose() { drop(top); },
  };
}
