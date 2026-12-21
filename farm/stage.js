// Farm Party: the 3D cartoon farm board. Draws the map, spaces, places, pawns and stars.
import * as THREE from '../vendor/three.module.min.js';
import { buildCharacter, buildStandee } from '../avatar.js';
import { MAPW, MAPH, LOCS } from './core.js';

const TAU = Math.PI * 2, K = 0.1;
const wx = x => (x - MAPW / 2) * K, wz = y => (y - MAPH / 2) * K;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeIO = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const ROAD = { walk: '#4fb4ff', pen: '#4fb4ff', drive: '#ffd23f', field: '#35c964', truck: '#ff8a3d' };
const SPACE = { blue: '#2f6bff', red: '#ff3d5a', event: '#19b765', bad: '#3a2358', loc: '#ffffff' };
const CODES = { FM: 'F', RL: 'R&L', HE: 'HEHE', BARN: 'Hay' };
const GS = 1260, GX0 = (MAPW - GS) / 2, GY0 = (MAPH - GS) / 2; // painted ground square, in map pixels
const LOT = [[552, 905], [556, 822], [600, 787], [658, 786], [690, 812], [740, 846], [752, 902]];

function zones(board) {
  const seg = (a, b) => { const r = board.roads.find(q => q.a === a && q.b === b); if (r) return r.pts; return board.roads.find(q => q.a === b && q.b === a).pts.slice().reverse(); };
  const poly = (...k) => { const out = []; for (let i = 0; i < k.length - 1; i++) out.push(...seg(k[i], k[i + 1])); return out; };
  return {
    field: poly('W', 'GW', 'J1', 'JER', 'GE', 'E', 'JR', 'JNS', 'W'),
    yard: poly('HF', 'JG', 'JN', 'JPMT', 'JPMB', 'E', 'JR', 'JNS', 'W', 'JCP', 'HF'),
    pen: poly('GT', 'CP', 'GB', 'GT'),
    rl: poly('GR1', 'RL', 'GR2'),
    lotT: poly('TNW', 'T', 'TSE', 'JC0', 'FT', 'TNW'),
    con: poly('JCD', 'C', 'JS', 'JSH', 'JE', 'MT', 'TSE', 'JC0', 'JCD'),
    shop: poly('JSH', 'JE', 'JSHD', 'JSH'),
    year: poly('CL', 'Y', 'BARN'),
    lot: LOT,
  };
}
function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

function paintGround(ctx, size, board, Z) {
  const s = size / GS; ctx.save(); ctx.scale(s, s); ctx.translate(-GX0, -GY0);
  let seed = 11; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.fillStyle = '#7ccb58'; ctx.fillRect(GX0, GY0, GS, GS);
  for (let i = 0; i < 620; i++) {
    const x = GX0 + rand() * GS, y = GY0 + rand() * GS, r = 12 + rand() * 44;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,160,.08)' : 'rgba(15,105,45,.08)';
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, rand() * 3, 0, TAU); ctx.fill();
  }
  const path = pts => { ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); };
  const fill = (pts, color) => { path(pts); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); };
  fill(Z.yard, '#96de6c'); fill(Z.con, '#96de6c'); fill(Z.year, '#a9e27c');
  fill(Z.pen, '#e6d39a'); fill(Z.rl, '#e6d39a'); fill(Z.lotT, '#d9d0bb'); fill(Z.shop, '#d9d0bb'); fill(Z.lot, '#d2b07e');
  // farm ground: tilled rows with sprouts
  fill(Z.field, '#c8935a'); ctx.save(); path(Z.field); ctx.closePath(); ctx.clip();
  ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(110,62,22,.3)';
  for (let y = 170; y < 480; y += 9) { ctx.beginPath(); ctx.moveTo(90, y); ctx.lineTo(570, y + 5); ctx.stroke(); }
  ctx.fillStyle = 'rgba(70,170,60,.85)';
  for (let y = 174.5; y < 480; y += 9) for (let x = 96 + (y % 2) * 5; x < 570; x += 11) { ctx.beginPath(); ctx.arc(x + rand() * 2, y + (x - 90) * 0.0104, 1.5, 0, TAU); ctx.fill(); }
  ctx.restore();
  for (const z of [Z.pen, Z.rl, Z.lot]) {
    ctx.save(); path(z); ctx.closePath(); ctx.clip();
    const xs = z.map(p => p[0]), ys = z.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let i = 0; i < 46; i++) { ctx.fillStyle = rand() < 0.5 ? 'rgba(150,100,50,.16)' : 'rgba(255,240,170,.3)'; ctx.beginPath(); ctx.ellipse(x0 + rand() * (x1 - x0), y0 + rand() * (y1 - y0), 4 + rand() * 9, 3 + rand() * 4, rand() * 3, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // roads
  ctx.lineJoin = ctx.lineCap = 'round';
  const stroke = (pts, w, color) => { path(pts); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke(); };
  for (let pass = 0; pass < 3; pass++) for (const r of board.roads) {
    const w = r.road === 'walk' || r.road === 'pen' ? 13 : 15;
    if (pass === 0) stroke(r.pts, w + 6, 'rgba(45,30,70,.38)');
    else if (pass === 1) stroke(r.pts, w, ROAD[r.road]);
    else stroke(r.pts, w * 0.3, 'rgba(255,255,255,.3)');
  }
  ctx.restore();
}

function paintSpace(ctx, S, type) {
  const c = S / 2;
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(c, c, c, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(c * 0.8, c * 0.7, c * 0.1, c, c, c * 0.86);
  g.addColorStop(0, type === 'loc' ? '#fff' : 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = type === 'loc' ? '#ffc93c' : SPACE[type]; ctx.beginPath(); ctx.arc(c, c, c * 0.84, 0, TAU); ctx.fill();
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, c * 0.84, 0, TAU); ctx.fill();
  ctx.lineCap = 'round'; ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = S * 0.1;
  if (type === 'blue') { ctx.fillStyle = '#ffd84d'; ctx.beginPath(); ctx.arc(c, c, c * 0.42, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = S * 0.05; ctx.stroke(); }
  else if (type === 'red') { ctx.beginPath(); ctx.moveTo(c * 0.58, c); ctx.lineTo(c * 1.42, c); ctx.stroke(); }
  else if (type === 'event') { ctx.beginPath(); ctx.moveTo(c, c * 0.5); ctx.lineTo(c, c * 1.08); ctx.stroke(); ctx.beginPath(); ctx.arc(c, c * 1.45, S * 0.055, 0, TAU); ctx.fill(); }
  else if (type === 'bad') { ctx.beginPath(); ctx.moveTo(c * 0.64, c * 0.64); ctx.lineTo(c * 1.36, c * 1.36); ctx.moveTo(c * 1.36, c * 0.64); ctx.lineTo(c * 0.64, c * 1.36); ctx.stroke(); }
  else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(c, c, c * 0.5, 0, TAU); ctx.fill(); }
}

export function createFarmStage({ canvas, host, labels, board, reduced = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#79c556');
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 600), scratch = new THREE.PerspectiveCamera(32, 1, 1, 600);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8ecb6a, 2.1));
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.2);
  sun.position.set(34, 70, 26); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 62, bottom: -62, near: 10, far: 180 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2.5; scene.add(sun, sun.target);

  /* ----- materials + shape helpers ----- */
  const mats = new Map();
  const mat = (color, o) => { const k = color + (o ? JSON.stringify(o) : ''); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...o })); return mats.get(k); };
  const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 18), wheel: new THREE.CylinderGeometry(1, 1, 1, 16).rotateZ(Math.PI / 2),
    roof: new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4), cone: new THREE.ConeGeometry(1, 1, 12), ball: new THREE.SphereGeometry(1, 16, 12),
    blob: new THREE.IcosahedronGeometry(1, 1), torus: new THREE.TorusGeometry(1, 0.1, 8, 28).rotateX(Math.PI / 2),
    body: new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.56, 0.06], [0.56, 0.14], [0.46, 0.5], [0.3, 0.9], [0.24, 1.04], [0.27, 1.1], [0, 1.12]].map(p => new THREE.Vector2(p[0], p[1])), 24),
    head: new THREE.SphereGeometry(0.42, 24, 16), hair: new THREE.SphereGeometry(0.445, 24, 12, 0, TAU, 0, Math.PI * 0.5),
    smile: new THREE.TorusGeometry(0.075, 0.017, 6, 14, Math.PI), ring: new THREE.RingGeometry(0.95, 1.25, 40).rotateX(-Math.PI / 2),
  };
  const starShape = (R, r) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; };
  const heart = new THREE.Shape(); heart.moveTo(0, -0.17); heart.bezierCurveTo(-0.34, 0.04, -0.2, 0.3, 0, 0.1); heart.bezierCurveTo(0.2, 0.3, 0.34, 0.04, 0, -0.17);
  const extrude = (shape, depth) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }); g.translate(0, 0, -depth / 2); return g; };
  GEO.star = extrude(starShape(1, 0.46), 0.3); GEO.miniStar = extrude(starShape(0.21, 0.095), 0.07); GEO.heart = extrude(heart, 0.09);
  const P = (geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color) : color); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m; };
  const B = (w, h, d, color, x = 0, y = 0, z = 0) => P(GEO.box, color, x, y, z, w, h, d);
  const grp = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
  const wheels = (r, w, xs, zs, hub = '#d9dde3') => { const g = new THREE.Group(); for (const x of [-xs, xs]) for (const z of zs) g.add(P(GEO.wheel, '#2b2b33', x, r, z, w, r, r), P(GEO.wheel, hub, x, r, z, w * 1.08, r * 0.45, r * 0.45)); return g; };

  function house(w, d, wall, roof) {
    const g = grp(B(w, 1.5, d, wall, 0, 0.75, 0), P(GEO.roof, roof, 0, 2.05, 0, w * 0.8, 1.1, d * 0.8), B(0.55, 0.95, 0.1, '#8a5630', 0, 0.48, d / 2 + 0.02), B(0.38, 0.9, 0.38, '#d9756a', w * 0.26, 2.2, -d * 0.1));
    for (const s of [-1, 1]) g.add(B(0.55, 0.5, 0.08, '#bfe9ff', s * w * 0.3, 0.95, d / 2 + 0.02));
    return g;
  }
  function carport(color, kids) {
    const g = grp(B(3.2, 0.16, 2.6, color, 0, 1.9, 0));
    for (const x of [-1.45, 1.45]) for (const z of [-1.15, 1.15]) g.add(B(0.14, 1.9, 0.14, '#ffffff', x, 0.95, z));
    kids.forEach((k, i) => { const v = ride(k).g; v.scale.setScalar(0.72); v.position.set((i - (kids.length - 1) / 2) * 1.45, 0, 0.1); g.add(v); });
    return g;
  }
  function cow(body, spot, s = 1) {
    const g = grp(B(1.3, 0.7, 0.62, body, 0, 0.78, 0), B(0.44, 0.44, 0.48, body, 0.8, 0.98, 0), B(0.14, 0.22, 0.36, '#ffb3c7', 1.06, 0.9, 0),
      B(0.42, 0.72, 0.3, spot, -0.2, 0.78, 0.18), B(0.3, 0.72, 0.26, spot, 0.3, 0.79, -0.2), B(0.06, 0.4, 0.06, spot, -0.68, 0.8, 0));
    for (const x of [-0.48, 0.48]) for (const z of [-0.2, 0.2]) g.add(B(0.16, 0.5, 0.16, body, x, 0.25, z));
    for (const z of [-0.27, 0.27]) g.add(B(0.1, 0.14, 0.16, spot, 0.72, 1.2, z));
    g.scale.setScalar(s); return g;
  }
  function buddy(color) {
    return grp(P(GEO.cyl, color, 0, 0.42, 0, 0.36, 0.84, 0.36), P(GEO.ball, '#ffe8d8', 0, 1.08, 0, 0.3), P(GEO.hair, color, 0, 1.1, 0, 0.72),
      P(GEO.ball, '#2b1345', -0.1, 1.1, 0.27, 0.04), P(GEO.ball, '#2b1345', 0.1, 1.1, 0.27, 0.04));
  }
  function tree(s = 1, leaf = '#3fae52', berries = false) {
    const g = grp(P(GEO.cyl, '#8a5a34', 0, 0.7 * s, 0, 0.22 * s, 1.4 * s, 0.22 * s), P(GEO.blob, mat(leaf, { flatShading: true }), 0, 1.9 * s, 0, 1.15 * s), P(GEO.blob, mat(leaf, { flatShading: true }), 0.5 * s, 2.5 * s, 0.2 * s, 0.8 * s));
    if (berries) for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 1.05 * s; g.add(P(GEO.ball, '#8e3bb8', Math.cos(a) * r * 0.85, (1.5 + (i % 4) * 0.3) * s, Math.sin(a) * r * 0.85, 0.11 * s)); }
    return g;
  }
  // Vehicles are built around the rider's seat at the origin, nose toward +z.
  function ride(kind) {
    if (kind === 'tractor' || kind === 'tractorRed') {
      const c = kind === 'tractor' ? '#2faa4a' : '#e2483d';
      return { seat: 0.78, g: grp(B(0.8, 0.3, 0.9, c, 0, 0.63, 0), B(0.72, 0.58, 1.05, c, 0, 0.8, 0.8), B(0.74, 0.1, 0.4, '#2b2b33', 0, 1.12, 1.1), P(GEO.cyl, '#3a3a44', 0.2, 1.45, 0.95, 0.06, 0.75, 0.06), wheels(0.62, 0.32, 0.56, [-0.12], '#ffd84d'), wheels(0.34, 0.24, 0.46, [1.08], '#ffd84d')) };
    }
    if (kind === 'truck') {
      return { seat: 0.7, g: grp(B(1.4, 0.26, 2.9, '#d7dbe0', 0, 0.56, 0.1), B(1.34, 0.85, 0.8, '#ffffff', 0, 1.0, 1.1), B(1.2, 0.36, 0.06, '#9fd8ff', 0, 1.14, 1.52), B(1.2, 0.7, 0.95, '#c98b3a', 0, 1.04, -0.9), B(1.0, 0.1, 0.8, '#f2d27a', 0, 1.42, -0.9), wheels(0.33, 0.24, 0.7, [-0.85, 1.05])) };
    }
    if (kind === 'canam') {
      return { seat: 0.62, g: grp(B(1.38, 0.3, 2.05, '#e2334d', 0, 0.52, 0), B(1.2, 0.34, 0.6, '#e2334d', 0, 0.8, 0.82), B(1.3, 0.12, 0.2, '#2b2b33', 0, 0.5, 1.12), B(0.09, 1.55, 0.09, '#2b2b33', -0.6, 1.35, -0.55), B(0.09, 1.55, 0.09, '#2b2b33', 0.6, 1.35, -0.55), B(1.3, 0.09, 0.09, '#2b2b33', 0, 2.1, -0.55), wheels(0.37, 0.3, 0.72, [-0.68, 0.72], '#ffd84d')) };
    }
    const mule = kind === 'mule', c = mule ? '#3f8f4a' : '#ffffff';
    return { seat: 0.54, g: grp(B(1.15, 0.28, 1.9, c, 0, 0.44, 0), B(1.05, 0.3, 0.5, c, 0, 0.7, 0.72), mule ? B(1.12, 0.5, 0.72, '#55683f', 0, 0.78, -0.78) : B(1.05, 0.34, 0.32, '#ff7bb5', 0, 0.72, -0.82), B(1.17, 0.07, 1.92, mule ? '#2f6c38' : '#ff7bb5', 0, 0.3, 0), wheels(0.28, 0.2, 0.6, [-0.62, 0.62])) };
  }

  /* ----- ground ----- */
  const Z = zones(board);
  const gc = document.createElement('canvas'); gc.width = gc.height = 2048; paintGround(gc.getContext('2d'), 2048, board, Z);
  const gtex = new THREE.CanvasTexture(gc); gtex.colorSpace = THREE.SRGBColorSpace; gtex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GS * K, GS * K).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 }));
  ground.receiveShadow = true; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7ccb58', roughness: 1 })); outer.position.y = -0.05; scene.add(outer);

  /* ----- spaces ----- */
  const dummy = new THREE.Object3D();
  const discGeo = new THREE.CylinderGeometry(0.84, 0.92, 0.24, 28).translate(0, 0.12, 0);
  for (const type of Object.keys(SPACE)) {
    const list = board.nodes.filter(n => n.type === type); if (!list.length) continue;
    const c = document.createElement('canvas'); c.width = c.height = 128; paintSpace(c.getContext('2d'), 128, type);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const side = new THREE.MeshStandardMaterial({ color: type === 'loc' ? '#e6a700' : '#ffffff', roughness: 0.6 });
    const im = new THREE.InstancedMesh(discGeo, [side, new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }), side], list.length);
    list.forEach((n, i) => { dummy.position.set(wx(n.x), 0.02, wz(n.y)); dummy.scale.setScalar(type === 'loc' ? 1.32 : 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.receiveShadow = true; scene.add(im);
  }
  const pos = id => { const n = board.nodes[id]; return [wx(n.x), wz(n.y)]; };

  /* ----- places ----- */
  const facers = [], face = o => { facers.push(o); return o; };   // buildings turn their front to the camera
  const add = (obj, x, y, rot = 0) => { obj.position.set(wx(x), 0, wz(y)); obj.rotation.y = rot; scene.add(obj); return obj; };
  face(add(house(6.4, 2.5, '#fff3e0', '#ea5f7c'), 268, 14));
  face(add(carport('#7cc8ee', ['cart', 'canam']), 338, 92));
  add(grp(P(GEO.cyl, mat('#3ec9ff', { roughness: 0.2 }), 0, 0.1, 0, 1.5, 0.16, 1.1), P(GEO.torus, '#ffffff', 0, 0.2, 0, 1.52, 1.4, 1.12), P(GEO.ball, '#ff7bb5', 0.4, 0.35, 0.2, 0.24), P(GEO.torus, '#ffd84d', -0.5, 0.26, -0.2, 0.3, 1.2, 0.3)), 325, 127);
  face(add(house(5, 2.9, '#ffe8f3', '#9b5cff'), 395, 148));
  face(add(carport('#b9e27c', ['mule']), 453, 119));
  const sw = grp(B(2.3, 0.1, 0.1, '#ff8a3d', 0, 1.9, 0)); for (const x of [-1.1, 1.1]) for (const z of [-0.45, 0.45]) { const leg = B(0.1, 2, 0.1, '#ff8a3d', x, 0.95, z); leg.rotation.x = -z * 0.5; sw.add(leg); }
  for (const x of [-0.5, 0.5]) sw.add(B(0.42, 0.07, 0.22, '#ff4fa3', x, 0.6, 0), B(0.03, 1.3, 0.03, '#ffffff', x - 0.18, 1.25, 0), B(0.03, 1.3, 0.03, '#ffffff', x + 0.18, 1.25, 0));
  add(sw, 440, 181);
  add(buddy('#ff8a3d'), 437, 207);
  add(cow('#3d3a45', '#1f1d26', 0.72), 150, 82, 0.4); add(cow('#b9763f', '#fff4e0', 0.62), 180, 106, -0.5); add(cow('#c9ccd4', '#8d919c', 0.55), 150, 118, 2.4);
  add(grp(P(GEO.wheel, '#f2d27a', 0, 0.45, 0, 0.9, 0.45, 0.45), P(GEO.wheel, '#e5bf5c', 0.1, 0.45, 0.95, 0.9, 0.45, 0.45)), 198, 78, 0.5);
  add(ride('tractor').g, 396, 524, 0.3); add(ride('tractorRed').g, 422, 566, -0.5); add(ride('truck').g, 338, 580, 0.1); add(ride('truck').g, 822, 843, -0.9);
  add(cow('#8a5a34', '#5e3b20', 0.85), 268, 664, 0.6); add(cow('#f3e3c4', '#b9763f', 0.85), 272, 702, 2.6);
  face(add(house(4.2, 3.2, '#ffffff', '#31b5a6'), 373, 668));
  add(tree(1.55, '#2f9b4a', true), 457, 643);
  const shop = grp(B(4, 1.9, 2.6, '#9fb4c8', 0, 0.95, 0), B(4.3, 0.2, 2.9, '#5f7389', 0, 2, 0), B(1.5, 1.35, 0.1, '#51627a', -0.7, 0.68, 1.32), B(1.3, 0.5, 0.08, '#ffd84d', 1.0, 1.35, 1.32),
    P(GEO.ball, '#ffffff', 1.2, 2.42, 0, 0.3, 0.36, 0.3), P(GEO.ball, '#ffffff', 1.2, 2.86, 0.1, 0.18), P(GEO.cone, '#ff8a3d', 1.2, 2.84, 0.3, 0.07, 0.16, 0.07), B(0.06, 0.2, 0.2, '#e2334d', 1.2, 3.08, 0.06));
  shop.children[shop.children.length - 2].rotation.x = Math.PI / 2; face(add(shop, 436, 790));
  const barn = grp(B(3, 2, 3, '#d8423a', 0, 1, 0), P(GEO.roof, '#7a2a25', 0, 2.55, 0, 2.55, 1.1, 2.55), B(1.2, 1.3, 0.1, '#ffffff', 0, 0.65, 1.52), B(0.9, 1.0, 0.12, '#d8423a', 0, 0.6, 1.54));
  for (const [x, z, y] of [[2.3, 0.6, 0.4], [2.5, -0.4, 0.4], [2.4, 0.1, 1.15]]) barn.add(P(GEO.wheel, '#f2d27a', x, y, z, 0.8, 0.4, 0.4));
  face(add(barn, 603, 676));
  face(add(house(5, 3.6, '#fdf0c8', '#ff8a3d'), 797, 782));
  for (const [x, y, r] of [[602, 848, 0.3], [650, 866, 2], [694, 850, 4], [628, 812, 1.2]]) add(cow('#ffffff', '#26242c', 0.8), x, y, r);
  for (const [x, y, r] of [[606, 520, 0.5], [632, 590, 2.5], [600, 628, 4.2]]) add(cow('#d9a066', '#fff4e0', 0.5), x, y, r);
  add(grp(P(GEO.wheel, '#f2d27a', 0, 0.45, 0, 0.9, 0.45, 0.45), P(GEO.wheel, '#e5bf5c', 0.2, 0.45, 1, 0.9, 0.45, 0.45), P(GEO.wheel, '#f2d27a', 0.1, 1.2, 0.5, 0.9, 0.45, 0.45)), 576, 898, 0.2);

  // gates: a red arch over the path
  for (const n of board.nodes.filter(q => q.gate)) {
    const e = n.nb.find(q => q.road === 'pen' || q.road === 'field' || q.road === 'truck') || n.nb[0], m = board.nodes[e.to];
    const a = Math.atan2(m.x - n.x, m.y - n.y);
    add(grp(B(0.22, 3.1, 0.22, '#ff3d5a', -1.35, 1.55, 0), B(0.22, 3.1, 0.22, '#ff3d5a', 1.35, 1.55, 0), B(3.1, 0.3, 0.26, '#ff3d5a', 0, 3.1, 0), B(1.3, 0.34, 0.3, '#ffffff', 0, 3.1, 0)), n.x, n.y, a);
  }

  // fences
  const posts = [];
  const fence = (poly, k) => {
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    const pts = poly.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]); pts.push(pts[0]);
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(len / 16));
      for (let j = 0; j < n; j++) { const t0 = j / n, t1 = (j + 1) / n; posts.push([ax + (bx - ax) * t0, ay + (by - ay) * t0, ax + (bx - ax) * t1, ay + (by - ay) * t1]); }
    }
  };
  fence(Z.pen, 0.66); fence(Z.rl, 0.6); fence(Z.lot, 0.9); fence(Z.year, 0.7);
  const postM = new THREE.InstancedMesh(GEO.box, mat('#fff8ea'), posts.length), railM = new THREE.InstancedMesh(GEO.box, mat('#fff8ea'), posts.length * 2);
  posts.forEach(([ax, ay, bx, by], i) => {
    dummy.rotation.set(0, 0, 0); dummy.position.set(wx(ax), 0.45, wz(ay)); dummy.scale.set(0.16, 0.9, 0.16); dummy.updateMatrix(); postM.setMatrixAt(i, dummy.matrix);
    const len = Math.hypot(bx - ax, by - ay) * K;
    for (let r = 0; r < 2; r++) { dummy.position.set(wx((ax + bx) / 2), 0.36 + r * 0.34, wz((ay + by) / 2)); dummy.rotation.set(0, Math.atan2(bx - ax, by - ay), 0); dummy.scale.set(0.07, 0.1, len); dummy.updateMatrix(); railM.setMatrixAt(i * 2 + r, dummy.matrix); }
  });
  postM.castShadow = railM.castShadow = true; scene.add(postM, railM);

  // scattered trees, kept off the paths and out of the pens and fields
  let seed = 4242; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blocks = [[268, 14, 46], [338, 92, 26], [325, 127, 22], [395, 148, 38], [453, 119, 24], [440, 181, 22], [373, 668, 34], [436, 790, 34], [603, 676, 30], [797, 782, 40], [338, 580, 22], [822, 843, 22], [576, 898, 26]];
  const spots = [];
  for (let i = 0; i < 2600 && spots.length < 150; i++) {
    const x = GX0 + 30 + rand() * (GS - 60), y = GY0 + 30 + rand() * (GS - 60), p = [x, y];
    if (board.nodes.some(n => Math.hypot(n.x - x, n.y - y) < 24) || blocks.some(b => Math.hypot(b[0] - x, b[1] - y) < b[2]) || spots.some(s => Math.hypot(s[0] - x, s[1] - y) < 26)) continue;
    if (['field', 'pen', 'rl', 'lot', 'year', 'lotT', 'shop'].some(k => inside(p, Z[k]))) continue;
    const onMap = x > 60 && x < MAPW - 40 && y > 0 && y < MAPH;
    if (onMap && rand() < 0.45) continue;
    spots.push([x, y, 0.8 + rand() * 0.7, rand()]);
  }
  const trunkM = new THREE.InstancedMesh(GEO.cyl, mat('#8a5a34'), spots.length), leafM = new THREE.InstancedMesh(GEO.blob, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }), spots.length * 2);
  const col = new THREE.Color(), greens = ['#3fae52', '#2f9b4a', '#58c063', '#7fd06a', '#2c8f5a'];
  spots.forEach(([x, y, s, r], i) => {
    dummy.rotation.set(0, r * 6, 0);
    dummy.position.set(wx(x), 0.6 * s, wz(y)); dummy.scale.set(0.2 * s, 1.2 * s, 0.2 * s); dummy.updateMatrix(); trunkM.setMatrixAt(i, dummy.matrix);
    dummy.position.set(wx(x), 1.75 * s, wz(y)); dummy.scale.setScalar(1.05 * s); dummy.updateMatrix(); leafM.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(wx(x) + 0.4 * s, 2.35 * s, wz(y) + 0.2 * s); dummy.scale.setScalar(0.7 * s); dummy.updateMatrix(); leafM.setMatrixAt(i * 2 + 1, dummy.matrix);
    col.set(greens[Math.floor(r * 5)]); leafM.setColorAt(i * 2, col); leafM.setColorAt(i * 2 + 1, col);
  });
  trunkM.castShadow = leafM.castShadow = true; scene.add(trunkM, leafM);

  /* ----- place labels ----- */
  const tags = [];
  for (const n of board.nodes.filter(q => q.loc)) {
    const d = document.createElement('div'); d.className = 'fl'; d.dataset.k = n.loc;
    const a = document.createElement('span'); a.className = 'n'; a.textContent = LOCS[n.loc].short;
    const b = document.createElement('span'); b.className = 'c'; b.textContent = CODES[n.loc] || n.loc;
    d.append(a, b); labels.append(d); tags.push({ el: d, x: wx(n.x), y: 0, z: wz(n.y) + 1.25, shift: '0%' });
  }

  /* ----- stars ----- */
  const starMat = new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.25, metalness: 0.3, emissive: '#b86e00', emissiveIntensity: 0.55 });
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff2a8', transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });
  const beamGeo = new THREE.CylinderGeometry(0.7, 1.5, 7, 20, 1, true).translate(0, 3.5, 0);
  const stars = new Map();
  function setStars(list) {
    for (const [loc, s] of stars) if (!list.some(q => q.loc === loc && q.value === s.value)) { scene.remove(s.g); s.tag.remove(); tags.splice(tags.indexOf(s.t), 1); stars.delete(loc); }
    for (const q of list) if (!stars.has(q.loc)) {
      const n = board.byKey[q.loc], g = new THREE.Group(), spin = new THREE.Group();
      if (q.value > 1) spin.add(P(GEO.star, starMat, -0.75, 0, 0, 0.8), P(GEO.star, starMat, 0.75, 0, 0, 0.8)); else spin.add(P(GEO.star, starMat));
      spin.position.y = 4.6; g.add(spin, new THREE.Mesh(beamGeo, beamMat)); g.position.set(wx(n.x), 0, wz(n.y)); g.userData = { spin, born: time }; scene.add(g);
      const tag = document.createElement('div'); tag.className = 'fstar'; tag.textContent = q.value > 1 ? '2 stars · 20' : 'Star · 20'; labels.append(tag);
      const t = { el: tag, x: wx(n.x), y: 6.2, z: wz(n.y), shift: '-100%' }; tags.push(t);
      stars.set(q.loc, { g, tag, t, value: q.value });
    }
  }

  /* ----- pawns ----- */
  const skin = mat('#ffe8d8'), dark = mat('#2b1345'), white = mat('#ffffff'), cheek = mat('#ff8fb4');
  function accessory(look, cm) {
    const g = new THREE.Group();
    if (look === 0) { const b = grp(P(GEO.ball, white, -0.17, 0, 0, 0.17, 0.12, 0.08), P(GEO.ball, white, 0.17, 0, 0, 0.17, 0.12, 0.08), P(GEO.ball, '#ff4fa3', 0, 0, 0.02, 0.075)); b.position.set(0.2, 1.86, 0.12); b.rotation.z = -0.3; g.add(b); }
    else if (look === 1) g.add(P(GEO.miniStar, starMat, 0, 2.02, 0));
    else if (look === 2) { const l = P(GEO.cone, cm, -0.24, 1.86, 0, 0.15, 0.3, 0.1), r = P(GEO.cone, cm, 0.24, 1.86, 0, 0.15, 0.3, 0.1); l.rotation.z = 0.32; r.rotation.z = -0.32; g.add(l, r); }
    else if (look === 3) { const f = new THREE.Group(); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; f.add(P(GEO.ball, white, Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0, 0.085, 0.085, 0.05)); } f.add(P(GEO.ball, '#ffd84d', 0, 0, 0.03, 0.07)); f.position.set(0.27, 1.74, 0.27); f.rotation.set(-0.35, 0.5, 0); g.add(f); }
    else if (look === 4) g.add(P(GEO.heart, '#ff4d6d', 0, 2.14, 0));
    else if (look === 5) g.add(P(GEO.ball, cm, -0.37, 1.8, -0.04, 0.2), P(GEO.ball, cm, 0.37, 1.8, -0.04, 0.2));
    else if (look === 6) g.add(P(GEO.cyl, white, 0, 2.02, 0, 0.018, 0.34, 0.018), P(GEO.ball, '#4be1d6', 0, 2.24, 0, 0.095));
    else { const h = grp(P(GEO.cone, starMat, 0, 0.23, 0, 0.21, 0.46, 0.21), P(GEO.ball, '#ff4fa3', 0, 0.48, 0, 0.07)); h.position.set(0.05, 1.8, 0); h.rotation.z = -0.14; g.add(h); }
    return g;
  }
  function figure(color, look, photo, cut) {
    const cm = new THREE.MeshStandardMaterial({ color, roughness: 0.42 });
    if (cut || photo) { const f = (cut ? buildStandee(THREE, cut, color) : buildCharacter(THREE, photo, color)).fig; f.scale.setScalar(0.92); return f; }
    const f = grp(P(GEO.body, cm), P(GEO.head, skin, 0, 1.45, 0), P(GEO.hair, cm, 0, 1.45, 0), accessory(look, cm));
    f.children[2].rotation.x = -0.42;
    for (const s of [-1, 1]) f.add(P(GEO.ball, dark, s * 0.15, 1.5, 0.385, 0.052, 0.068, 0.04), P(GEO.ball, white, s * 0.15 + 0.02, 1.525, 0.42, 0.018), P(GEO.ball, cheek, s * 0.265, 1.385, 0.325, 0.06, 0.042, 0.02));
    const sm = P(GEO.smile, dark, 0, 1.39, 0.41); sm.rotation.z = Math.PI; f.add(sm);
    f.scale.setScalar(0.92); return f;
  }
  const ALLY_LOOK = { shadow: () => cow('#3d3a45', '#1f1d26', 0.5), sprout: () => cow('#b9763f', '#fff4e0', 0.46), stormy: () => cow('#c9ccd4', '#8d919c', 0.42), ryder: () => buddy('#ff8a3d'), concon: () => buddy('#31b5a6'), rooster: () => buddy('#e2334d'), hehe: () => buddy('#ffb703'), flip: () => buddy('#7a6cff'), kale: () => buddy('#58c063') };
  const pawns = new Map();
  let active = null;
  function setPlayers(list) {
    for (const p of pawns.values()) { scene.remove(p.root); p.tag.remove(); tags.splice(tags.indexOf(p.t), 1); }
    pawns.clear(); active = null;
    for (const q of list) {
      const root = new THREE.Group(), fig = figure(q.color, q.look, q.photo, q.cut), rideH = new THREE.Group(), allyH = new THREE.Group();
      const ring = new THREE.Mesh(GEO.ring, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false })); ring.position.y = 0.3; ring.visible = false;
      root.add(fig, rideH, allyH, ring); scene.add(root);
      const tag = document.createElement('div'); tag.className = 'ptag'; tag.textContent = q.name; tag.style.setProperty('--c', q.color); labels.append(tag);
      const t = { el: tag, x: 0, y: 2.6, z: 0, shift: '-100%' }; tags.push(t);
      pawns.set(q.id, { id: q.id, root, fig, rideH, allyH, ring, tag, t, node: null, x: 0, z: 0, tx: 0, tz: 0, y: 0, face: 0, tface: 0, anim: null, rideKind: null, allyKey: null, seat: 0, pop: 0 });
    }
  }
  function layout(nodeId) {
    const here = [...pawns.values()].filter(p => p.node === nodeId), [x, z] = pos(nodeId), r = here.length < 2 ? 0 : here.length < 4 ? 0.75 : 1.05;
    here.forEach((p, i) => { const a = (i / here.length) * TAU + 0.6; p.tx = x + Math.cos(a) * r; p.tz = z + Math.sin(a) * r; });
  }
  function place(id, nodeId) {
    const p = pawns.get(id); if (!p) return; const old = p.node; p.node = nodeId; if (old != null) layout(old); layout(nodeId);
    p.x = p.tx; p.z = p.tz; p.anim = null;
  }
  const finish = p => { if (p.anim) { const a = p.anim; p.anim = null; p.x = a.x1; p.z = a.z1; p.y = 0; a.done(); } };
  function moveTo(id, nodeId, ms, fly) {
    const p = pawns.get(id); if (!p) return Promise.resolve();
    finish(p);
    const old = p.node; p.node = nodeId; if (old != null) layout(old); layout(nodeId);
    if (reduced || !running) { p.x = p.tx; p.z = p.tz; return Promise.resolve(); }
    return new Promise(done => { p.anim = { t: 0, dur: ms / 1000, x0: p.x, z0: p.z, x1: p.tx, z1: p.tz, fly, done }; if (!fly) p.tface = Math.atan2(p.tx - p.x, p.tz - p.z); });
  }
  function setGear(id, rideKind, allyKey) {
    const p = pawns.get(id); if (!p) return;
    if (p.rideKind !== rideKind) { p.rideKind = rideKind; p.rideH.clear(); p.seat = 0; if (rideKind) { const r = ride(rideKind); p.rideH.add(r.g); p.seat = r.seat; p.pop = 1; } }
    if (p.allyKey !== allyKey) { p.allyKey = allyKey; p.allyH.clear(); if (allyKey && ALLY_LOOK[allyKey]) { const a = ALLY_LOOK[allyKey](); a.position.set(-1.25, 0, -0.35); a.rotation.y = a.children.length > 8 ? -Math.PI / 2 : 0; p.allyH.add(a); p.pop = 1; } }
  }
  function setActive(id) { active = id; for (const p of pawns.values()) { p.ring.visible = p.id === id; p.tag.classList.toggle('act', p.id === id); } free = false; }

  /* ----- particles ----- */
  const PN = 160, parts = Array.from({ length: PN }, () => ({ life: 0 }));
  const partM = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PN);
  partM.frustumCulled = false; dummy.scale.setScalar(0); dummy.updateMatrix();
  for (let i = 0; i < PN; i++) { partM.setMatrixAt(i, dummy.matrix); partM.setColorAt(i, col.set('#ffffff')); }
  scene.add(partM); let pp = 0, live = 0;
  const KINDS = { coin: ['#ffd23f', '#fff3b0'], bad: ['#ff3d5a', '#3a2358'], star: ['#ffd23f', '#ff4fa3', '#4be1d6', '#ffffff', '#b592ff'], good: ['#35c964', '#ffffff', '#ffd23f'] };
  function burst(id, kind = 'coin', n = 14) {
    const p = pawns.get(id); if (!p || reduced) return; const cols = KINDS[kind] || KINDS.coin;
    for (let i = 0; i < n; i++) {
      const q = parts[pp]; const a = Math.random() * TAU, sp = 1.5 + Math.random() * 3;
      Object.assign(q, { life: 1, x: p.x, y: 1.6, z: p.z, vx: Math.cos(a) * sp, vy: 5 + Math.random() * 5, vz: Math.sin(a) * sp, r: Math.random() * 6 });
      partM.setColorAt(pp, col.set(cols[i % cols.length])); pp = (pp + 1) % PN;
    }
    partM.instanceColor.needsUpdate = true; live = 1.6;
  }

  /* ----- camera ----- */
  let W = 0, H = 0, view = 'follow', free = false, zoom = 1, time = 0, last = 0, running = false, raf = 0, frameCb = null;
  const xs = board.nodes.map(n => wx(n.x)), zs = board.nodes.map(n => wz(n.y));
  const box = { x0: Math.min(...xs) - 3, x1: Math.max(...xs) + 3, z0: Math.min(...zs) - 5, z1: Math.max(...zs) + 3 };
  const cam = { x: 0, z: 0, d: 60, el: 0.95 }, camT = { x: 0, z: 0, d: 60, el: 0.95 }, mapFit = { x: 0, z: 0, d: 120 };
  const v = new THREE.Vector3(), rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  // hd is the camera heading: 0 looks north, -PI/2 looks east (used on wide screens so the long farm fills the TV)
  let hd = 0, fx = 0, fz = -1, rx = 1, rz = 0;
  const setHd = h => { hd = h; fx = -Math.sin(h); fz = -Math.cos(h); rx = Math.cos(h); rz = -Math.sin(h); for (const o of facers) o.rotation.y = h; };
  const aim = (c, o) => { const g = o.d * Math.cos(o.el); c.position.set(o.x - fx * g, o.d * Math.sin(o.el), o.z - fz * g); c.lookAt(o.x, 0, o.z); };
  function fitMap() {
    if (!W || !H) return;
    scratch.aspect = W / H; scratch.updateProjectionMatrix();
    const el = 1.2, tan = Math.tan((16 * Math.PI) / 180), corners = [[box.x0, box.z0], [box.x1, box.z0], [box.x0, box.z1], [box.x1, box.z1]];
    const pt = Math.min(0.2, (2 * 0.8 * rem()) / H), pb = Math.min(0.3, (2 * 2.6 * rem()) / H), mid = (pb - pt) / 2;
    const test = d => {
      let x = (box.x0 + box.x1) / 2, z = (box.z0 + box.z1) / 2, ok = false;
      for (let i = 0; i < 10; i++) {
        aim(scratch, { x, z, d, el }); scratch.updateMatrixWorld(true);
        let a0 = 9, a1 = -9, b0 = 9, b1 = -9;
        for (const c of corners) { v.set(c[0], 0, c[1]).project(scratch); a0 = Math.min(a0, v.x); a1 = Math.max(a1, v.x); b0 = Math.min(b0, v.y); b1 = Math.max(b1, v.y); }
        ok = a1 - a0 <= 1.92 && b1 - b0 <= 2 - pt - pb;
        const ox = (a0 + a1) / 2, oy = (b0 + b1) / 2 - mid;
        if (Math.abs(ox) < 0.004 && Math.abs(oy) < 0.004) break;
        const sx = ox * d * tan * scratch.aspect, sy = (oy * d * tan) / Math.sin(el);
        x += rx * sx + fx * sy; z += rz * sx + fz * sy;
      }
      return { ok, x, z };
    };
    let lo = 20, hi = 420;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, r = test(m); if (r.ok) { hi = m; mapFit.x = r.x; mapFit.z = r.z; } else lo = m; }
    mapFit.d = hi;
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (w === W && h === H) return;
    W = w; H = h; if (!W || !H) return; setHd(W > H * 1.15 ? -Math.PI / 2 : 0);
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); fitMap();
  }
  new ResizeObserver(resize).observe(host);
  function setView(vw) { view = vw; free = false; zoom = 1; labels.classList.toggle('far', vw === 'map'); }
  const screen = (x, y, z) => { v.set(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; };

  // drag to look around, pinch or scroll to zoom; the camera snaps back to the player on the next move
  const ptrs = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) {
      const u = (2 * cam.d * Math.tan((16 * Math.PI) / 180)) / H;
      if (!free) { free = true; camT.x = cam.x; camT.z = cam.z; }
      const mx = -dx * u, my = (dy * u) / Math.sin(cam.el);
      camT.x = clamp(camT.x + rx * mx + fx * my, box.x0, box.x1); camT.z = clamp(camT.z + rz * mx + fz * my, box.z0, box.z1);
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) zoom = clamp(zoom * (d / pinch), 0.45, 2.4); pinch = d;
    }
  });
  const up = e => { ptrs.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.45, 2.4); }, { passive: false });

  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; time += dt;
    if (!W || !H) { resize(); return; }

    for (const p of pawns.values()) {
      if (p.anim) {
        const a = p.anim; a.t += dt / a.dur;
        if (a.t >= 1) finish(p);
        else {
          const e = easeIO(a.t); p.x = a.x0 + (a.x1 - a.x0) * e; p.z = a.z0 + (a.z1 - a.z0) * e;
          p.y = a.fly ? Math.sin(Math.PI * a.t) * 9 : p.rideKind ? Math.abs(Math.sin(a.t * TAU)) * 0.08 : Math.sin(Math.PI * a.t) * 0.9;
        }
      } else { const k = 1 - Math.exp(-10 * dt); p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k; let dh = hd - p.tface; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); p.tface += dh * (1 - Math.exp(-2.5 * dt)); }
      let df = p.tface - p.face; df = Math.atan2(Math.sin(df), Math.cos(df)); p.face += df * (1 - Math.exp(-14 * dt));
      p.pop = Math.max(0, p.pop - dt * 2.2);
      const act = p.id === active, bob = act && !p.anim ? Math.abs(Math.sin(time * 4.2)) * 0.22 : 0, s = 1 + Math.sin(p.pop * Math.PI) * 0.25;
      p.root.position.set(p.x, p.y, p.z); p.root.rotation.y = p.face; p.root.scale.setScalar(s);
      p.fig.position.y = p.seat + bob;
      if (act) { p.ring.rotation.y = -p.face + time; p.ring.scale.setScalar(1.15 + Math.sin(time * 5) * 0.12); p.ring.position.y = 0.3 - p.y; }
      p.t.x = p.x; p.t.z = p.z; p.t.y = p.y + p.seat + 2.45;
    }
    for (const s of stars.values()) { const u = s.g.userData, k = Math.min(1, (time - u.born) * 2); u.spin.rotation.y = time * 2.2; u.spin.position.y = 4.6 + Math.sin(time * 2.4) * 0.35; u.spin.scale.setScalar((view === 'map' ? 2.3 : 1.25) * (0.3 + 0.7 * k)); }
    if (live > 0) {
      live -= dt;
      for (let i = 0; i < PN; i++) {
        const q = parts[i]; if (q.life <= 0) continue;
        q.life -= dt * 0.9; q.vy -= 16 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        dummy.position.set(q.x, Math.max(0.2, q.y), q.z); dummy.rotation.set(q.r + time * 6, q.r * 2 + time * 4, 0); dummy.scale.setScalar(q.life > 0 && q.y > 0.2 ? Math.min(1, q.life * 2.2) : 0); dummy.updateMatrix(); partM.setMatrixAt(i, dummy.matrix);
      }
      partM.instanceMatrix.needsUpdate = true;
    }

    // camera
    const ap = pawns.get(active);
    if (view === 'map') { if (!free) { camT.x = mapFit.x; camT.z = mapFit.z; } camT.d = mapFit.d / zoom; camT.el = 1.2; }
    else { if (!free && ap) { camT.x = ap.x + fx * 1.2; camT.z = ap.z + fz * 1.2; } camT.d = clamp((H < 460 ? 30 : 36) / zoom, 12, 150); camT.el = 0.93; }
    const k = reduced ? 1 : 1 - Math.exp(-5 * dt);
    cam.x += (camT.x - cam.x) * k; cam.z += (camT.z - cam.z) * k; cam.d += (camT.d - cam.d) * k; cam.el += (camT.el - cam.el) * k;
    aim(camera, cam); camera.updateMatrixWorld(true);
    renderer.render(scene, camera);

    for (const t of tags) {
      const s = screen(t.x, t.y, t.z);
      t.el.style.transform = s.on ? `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0) translate(-50%,${t.shift})` : 'translate3d(-999px,-999px,0)';
    }
    if (frameCb) frameCb();
  }

  return {
    setPlayers, place, moveTo, setGear, setActive, setStars, setView, burst, resize,
    get view() { return view; },
    focus() { free = false; },
    onFrame(cb) { frameCb = cb; },
    nodeScreen(id) { const [x, z] = pos(id); return screen(x, 0.3, z); },
    pawnScreen(id) { const p = pawns.get(id); return p ? screen(p.x, 0.3, p.z) : null; },
    snap() { const ap = pawns.get(active); if (ap && view === 'follow') { cam.x = camT.x = ap.x + fx * 1.2; cam.z = camT.z = ap.z + fz * 1.2; } },
    start() { if (running) return; running = true; last = performance.now(); resize(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); for (const p of pawns.values()) finish(p); },
  };
}
