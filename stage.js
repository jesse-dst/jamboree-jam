// 3D party board: pawns on score podiums, drag to look around, tap to pick winners.
import * as THREE from './vendor/three.module.min.js';
import { buildCharacter, buildStandee } from './avatar.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeIO = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeBack = t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const FIG_H = 2.45; // pawn height including accessory, in pawn units

function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.redraw = () => { draw(c.getContext('2d'), size); t.needsUpdate = true; };
  return t;
}

function starPath(ctx, cx, cy, R, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R;
    ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
  }
  ctx.closePath();
}

function drawCoin(ctx, S, heads) {
  ctx.clearRect(0, 0, S, S);
  const g = ctx.createRadialGradient(S * 0.38, S * 0.3, S * 0.05, S * 0.5, S * 0.5, S * 0.5);
  g.addColorStop(0, '#fff6c2'); g.addColorStop(0.55, '#ffcf3f'); g.addColorStop(1, '#ee9f10');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = S * 0.028;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.43, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(160,90,0,.45)'; ctx.lineWidth = S * 0.012;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.468, 0, TAU); ctx.stroke();
  ctx.lineJoin = 'round';
  if (heads) {
    starPath(ctx, S / 2, S * 0.43, S * 0.23, S * 0.105);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.strokeStyle = '#d98600'; ctx.lineWidth = S * 0.018; ctx.stroke();
  } else {
    const cx = S / 2, cy = S * 0.42, w = S * 0.21, h = S * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.62, cy - h); ctx.lineTo(cx + w * 0.62, cy - h); ctx.lineTo(cx + w, cy - h * 0.35);
    ctx.lineTo(cx, cy + h); ctx.lineTo(cx - w, cy - h * 0.35); ctx.closePath();
    ctx.fillStyle = '#4be1d6'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = S * 0.02; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - w, cy - h * 0.35); ctx.lineTo(cx + w, cy - h * 0.35);
    ctx.moveTo(cx - w * 0.3, cy - h * 0.35); ctx.lineTo(cx, cy + h); ctx.lineTo(cx + w * 0.3, cy - h * 0.35);
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = S * 0.012; ctx.stroke();
  }
  ctx.fillStyle = '#8a4b00'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(S * 0.115)}px Chillax, "General Sans", system-ui, sans-serif`;
  ctx.fillText(heads ? 'HEADS' : 'TAILS', S / 2, S * 0.775);
}

function drawFloor(ctx, S) {
  const c = S / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, 'rgba(255,224,244,.96)');
  g.addColorStop(0.45, 'rgba(226,190,255,.9)');
  g.addColorStop(0.8, 'rgba(150,116,236,.6)');
  g.addColorStop(1, 'rgba(120,90,220,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  for (const [r, w] of [[0.22, 5], [0.46, 4], [0.7, 3]]) {
    ctx.lineWidth = w; ctx.beginPath(); ctx.arc(c, c, c * r, 0, TAU); ctx.stroke();
  }
  const cols = ['#ff7ab8', '#ffd35a', '#62e3d8', '#b79bff'];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    ctx.fillStyle = cols[i % 4]; ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.arc(c + Math.cos(a) * c * 0.58, c + Math.sin(a) * c * 0.58, S * 0.013, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function createStage({ canvas, host, onTap, reduced = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
  scene.add(camera);
  const scratch = new THREE.PerspectiveCamera(30, 1, 0.1, 400);

  scene.add(new THREE.HemisphereLight(0xfff2ff, 0x7a55c8, 1.9));
  const sun = new THREE.DirectionalLight(0xfff3e0, 2.3);
  sun.position.set(5, 13, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 45 });
  sun.shadow.bias = -0.0008; sun.shadow.radius = 3;
  scene.add(sun); scene.add(sun.target); sun.target.position.set(0, 0, 1);
  const rim = new THREE.DirectionalLight(0xff86d2, 1.1);
  rim.position.set(-7, 5, -9); scene.add(rim);

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...o });
  const M = {
    skin: std(0xffe8d8, { roughness: 0.65 }),
    dark: std(0x2b1345, { roughness: 0.35 }),
    white: std(0xffffff, { roughness: 0.4 }),
    cheek: std(0xff8fb4, { roughness: 0.8 }),
    gold: std(0xffc93c, { roughness: 0.3, metalness: 0.35, emissive: 0x6b4300, emissiveIntensity: 0.4 }),
    pink: std(0xff4fa3), aqua: std(0x4be1d6), red: std(0xff4d6d), yellow: std(0xffd84d),
  };

  // shared geometry
  const starShape = (R, r) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; };
  const heartShape = () => { const s = new THREE.Shape(); s.moveTo(0, -0.17); s.bezierCurveTo(-0.34, 0.04, -0.2, 0.3, 0, 0.1); s.bezierCurveTo(0.2, 0.3, 0.34, 0.04, 0, -0.17); return s; };
  const extrude = (shape, depth) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }); g.translate(0, 0, -depth / 2); return g; };
  const G = {
    body: new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.56, 0.06], [0.56, 0.14], [0.46, 0.5], [0.3, 0.9], [0.24, 1.04], [0.27, 1.1], [0, 1.12]].map(p => new THREE.Vector2(p[0], p[1])), 36),
    head: new THREE.SphereGeometry(0.42, 36, 24),
    hair: new THREE.SphereGeometry(0.445, 36, 16, 0, TAU, 0, Math.PI * 0.5),
    ball: new THREE.SphereGeometry(1, 20, 14),
    smile: new THREE.TorusGeometry(0.075, 0.017, 8, 20, Math.PI),
    podium: new THREE.CylinderGeometry(0.9, 0.97, 1, 48).translate(0, 0.5, 0),
    cap: new THREE.CylinderGeometry(0.93, 0.93, 0.07, 48),
    ring: new THREE.RingGeometry(1.08, 1.27, 64).rotateX(-Math.PI / 2),
    beam: new THREE.CylinderGeometry(0.5, 1.12, 5.5, 32, 1, true).translate(0, 2.75, 0),
    cone: new THREE.ConeGeometry(1, 1, 20),
    stick: new THREE.CylinderGeometry(0.018, 0.018, 1, 6),
    star: extrude(starShape(0.21, 0.095), 0.07),
    bigStar: extrude(starShape(0.36, 0.16), 0.1),
    heart: extrude(heartShape(), 0.09),
    crownBand: new THREE.CylinderGeometry(0.27, 0.22, 0.17, 24, 1, true),
  };

  function part(geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
    return m;
  }

  function buildCrown() {
    const g = new THREE.Group();
    const bandMat = M.gold.clone(); bandMat.side = THREE.DoubleSide;
    g.add(part(G.crownBand, bandMat));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU, x = Math.cos(a) * 0.255, z = Math.sin(a) * 0.255;
      g.add(part(G.cone, M.gold, x, 0.16, z, 0.075, 0.17, 0.075));
      g.add(part(G.ball, M.pink, x, 0.26, z, 0.036));
    }
    return g;
  }

  function buildAccessory(look, colMat) {
    const g = new THREE.Group();
    switch (look) {
      case 0: { // bow
        const b = new THREE.Group();
        b.add(part(G.ball, M.white, -0.17, 0, 0, 0.17, 0.12, 0.08), part(G.ball, M.white, 0.17, 0, 0, 0.17, 0.12, 0.08), part(G.ball, M.pink, 0, 0, 0.02, 0.075));
        b.position.set(0.2, 1.86, 0.12); b.rotation.z = -0.3; g.add(b); break;
      }
      case 1: g.add(part(G.star, M.gold, 0, 2.02, 0)); break; // star
      case 2: { // cat ears
        const l = part(G.cone, colMat, -0.24, 1.86, 0, 0.15, 0.3, 0.1); l.rotation.z = 0.32;
        const r = part(G.cone, colMat, 0.24, 1.86, 0, 0.15, 0.3, 0.1); r.rotation.z = -0.32;
        g.add(l, r); break;
      }
      case 3: { // flower
        const f = new THREE.Group();
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; f.add(part(G.ball, M.white, Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0, 0.085, 0.085, 0.05)); }
        f.add(part(G.ball, M.yellow, 0, 0, 0.03, 0.07));
        f.position.set(0.27, 1.74, 0.27); f.rotation.set(-0.35, 0.5, 0); g.add(f); break;
      }
      case 4: { const h = part(G.heart, M.red, 0, 2.14, 0); h.userData.spin = 1.4; g.add(h); break; } // heart
      case 5: g.add(part(G.ball, colMat, -0.37, 1.8, -0.04, 0.2), part(G.ball, colMat, 0.37, 1.8, -0.04, 0.2)); break; // buns
      case 6: { // antenna
        g.add(part(G.stick, M.white, 0, 2.02, 0, 1, 0.34, 1));
        const b = part(G.ball, M.aqua, 0, 2.24, 0, 0.095); b.userData.bob = 1; g.add(b); break;
      }
      default: { // party hat
        const h = new THREE.Group();
        h.add(part(G.cone, M.gold, 0, 0.23, 0, 0.21, 0.46, 0.21), part(G.ball, M.pink, 0, 0.48, 0, 0.07));
        h.position.set(0.05, 1.8, 0); h.rotation.z = -0.14; g.add(h);
      }
    }
    return g;
  }

  function buildFigure(color, look, photo, cut) {
    if (cut || photo) {
      const { fig, shirt } = cut ? (({ fig, base }) => ({ fig, shirt: base }))(buildStandee(THREE, cut, color)) : buildCharacter(THREE, photo, color);
      const acc = new THREE.Group(); fig.add(acc);
      const crown = buildCrown(); crown.position.y = 2.6; crown.visible = false; fig.add(crown);
      fig.userData = { colMat: shirt, acc, crown };
      return fig;
    }
    const fig = new THREE.Group();
    const colMat = std(color, { roughness: 0.42 });
    fig.add(part(G.body, colMat));
    fig.add(part(G.head, M.skin, 0, 1.45, 0));
    const hair = part(G.hair, colMat, 0, 1.45, 0); hair.rotation.x = -0.42; fig.add(hair);
    for (const s of [-1, 1]) {
      fig.add(part(G.ball, M.dark, s * 0.15, 1.5, 0.385, 0.052, 0.068, 0.04));
      fig.add(part(G.ball, M.white, s * 0.15 + 0.02, 1.525, 0.42, 0.018));
      fig.add(part(G.ball, M.cheek, s * 0.265, 1.385, 0.325, 0.06, 0.042, 0.02));
    }
    const smile = part(G.smile, M.dark, 0, 1.39, 0.41); smile.rotation.z = Math.PI; fig.add(smile);
    const acc = buildAccessory(look, colMat); fig.add(acc);
    const crown = buildCrown(); crown.position.y = 2.6; crown.visible = false; fig.add(crown);
    fig.userData = { colMat, acc, crown };
    return fig;
  }

  // floor
  const floorTex = canvasTex(1024, drawFloor);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(15, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floorTex, transparent: true, roughness: 0.95, depthWrite: false }));
  floor.position.set(0, 0, 0.5); floor.receiveShadow = true; floor.renderOrder = -2; scene.add(floor);
  const padGroup = new THREE.Group(); scene.add(padGroup);

  // background decorations
  const decor = [];
  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pastel = [0xff8ac4, 0xffd166, 0x7be8dd, 0xc2a6ff, 0xff9d7a];
  for (let i = 0; i < 9; i++) {
    const m = part(G.bigStar, M.gold, -12 + i * 3 + rand() * 1.4, 1.3 + rand() * 4.2, -3.5 - rand() * 4, 0.7 + rand() * 0.7);
    m.castShadow = false; m.userData = { y: m.position.y, ph: rand() * TAU, spin: 0.4 + rand() * 0.6 }; scene.add(m); decor.push(m);
  }
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Group();
    b.add(part(G.ball, std(pastel[i % 5], { roughness: 0.25 }), 0, 0, 0, 0.5, 0.62, 0.5), part(G.cone, std(pastel[i % 5]), 0, -0.66, 0, 0.09, 0.12, 0.09), part(G.stick, M.white, 0, -1.5, 0, 1, 1.6, 1));
    b.traverse(o => { o.castShadow = false; });
    b.position.set(-11 + i * 3.7 + rand() * 1.5, 2.6 + rand() * 2.6, -5 - rand() * 3);
    b.userData = { y: b.position.y, ph: rand() * TAU, sway: 1 }; scene.add(b); decor.push(b);
  }

  // confetti
  const CN = 260;
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 0.22), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CN);
  conf.frustumCulled = false; scene.add(conf);
  const cp = Array.from({ length: CN }, () => ({ life: 0 }));
  const dummy = new THREE.Object3D(), tmpCol = new THREE.Color();
  const confCols = [0xff4fa3, 0xffc93c, 0x4be1d6, 0xb592ff, 0xffffff, 0xff7a3d];
  dummy.scale.setScalar(0); dummy.updateMatrix();
  for (let i = 0; i < CN; i++) { conf.setMatrixAt(i, dummy.matrix); conf.setColorAt(i, tmpCol.set(confCols[i % 6])); }
  let cPtr = 0, cAlive = 0;
  function burst(x, y, z, n) {
    if (reduced) n = Math.min(n, 12);
    for (let i = 0; i < n; i++) {
      const p = cp[cPtr]; cPtr = (cPtr + 1) % CN;
      Object.assign(p, { life: 1.5 + Math.random() * 0.9, x, y, z, vx: (Math.random() - 0.5) * 5.5, vy: 4 + Math.random() * 5, vz: (Math.random() - 0.5) * 4, rx: Math.random() * TAU, ry: Math.random() * TAU, w: 4 + Math.random() * 8 });
    }
  }

  // coin, attached to the camera so it always flips front and center
  const coinTexH = canvasTex(512, (c, s) => drawCoin(c, s, true));
  const coinTexT = canvasTex(512, (c, s) => drawCoin(c, s, false));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { coinTexH.userData.redraw(); coinTexT.userData.redraw(); });
  const coin = new THREE.Group(); coin.position.set(0, 0, -6); coin.visible = false; camera.add(coin);
  const coinSpin = new THREE.Group(); coin.add(coinSpin);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 64, 1, true), std(0xf2a91a, { roughness: 0.35, metalness: 0.3, emissive: 0x5a3600, emissiveIntensity: 0.4 }));
  edge.rotation.x = Math.PI / 2; coinSpin.add(edge);
  const faceH = new THREE.Mesh(new THREE.CircleGeometry(0.75, 64), std(0xffffff, { map: coinTexH, roughness: 0.4, emissive: 0x402800, emissiveIntensity: 0.25 }));
  faceH.position.z = 0.06; coinSpin.add(faceH);
  const faceT = new THREE.Mesh(new THREE.CircleGeometry(0.75, 64), std(0xffffff, { map: coinTexT, roughness: 0.4, emissive: 0x402800, emissiveIntensity: 0.25 }));
  faceT.position.z = -0.06; faceT.rotation.x = Math.PI; coinSpin.add(faceT);
  const scrim = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshBasicMaterial({ color: 0x150933, transparent: true, opacity: 0, depthWrite: false }));
  scrim.position.z = -8; scrim.visible = false; scrim.renderOrder = 50; camera.add(scrim);
  let coinAnim = null, scrimT = 0, coinRest = 0;

  // state
  const pawns = new Map();
  let L = { el: 0.2, padT: 2.3, padB: 4, padX: 2.2, anchors: [] };
  let W = 0, H = 0, time = 0, last = performance.now();
  const cam = { cx: 0, ty: 1.6, cz: 1.2, d: 26 }, camT = { ...cam };
  let camReady = false, az = 0, elOff = 0, dragging = false, releasedAt = -99;

  function setPlayers(list) {
    const keep = new Set(list.map(p => p.id));
    for (const [id, p] of pawns) if (!keep.has(id)) { scene.remove(p.root); p.fig.userData.colMat.dispose(); p.podium.material.dispose(); p.ring.material.dispose(); p.beam.material.dispose(); pawns.delete(id); }
    for (const d of list) {
      let p = pawns.get(d.id);
      if (!p) {
        const root = new THREE.Group();
        const podium = part(G.podium, std(0xffffff, { roughness: 0.6 })); podium.receiveShadow = true;
        const cap = part(G.cap, M.white); cap.receiveShadow = true;
        const ring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); ring.position.y = 0.03;
        const beam = new THREE.Mesh(G.beam, new THREE.MeshBasicMaterial({ color: 0xffe58a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.visible = false;
        root.add(podium, cap, ring, beam); scene.add(root);
        p = { id: d.id, root, podium, cap, ring, beam, fig: null, color: null, look: -1, x: 0, z: 0, s: 1, tx: 0, tz: 0, ts: 1, h: 0.45, th: 0.45, lift: 0, hop: 0, move: null, jumpT: 0, pulse: 0, spawn: reduced ? 1 : 0, fresh: true, phase: Math.random() * TAU, role: 'lobby', win: false, lead: false, top: false, ringO: 0, beamO: 0 };
        pawns.set(d.id, p);
      }
      p.nameEl = d.nameEl; p.scoreEl = d.scoreEl;
      if (p.color !== d.color || p.look !== d.look || p.photo !== d.photo || p.cut !== d.cut) {
        if (p.fig) { p.root.remove(p.fig); p.fig.userData.colMat.dispose(); }
        p.fig = buildFigure(d.color, d.look, d.photo, d.cut); p.root.add(p.fig);
        p.podium.material.color.set(d.color).lerp(new THREE.Color(0xffffff), 0.42);
        p.color = d.color; p.look = d.look; p.photo = d.photo; p.cut = d.cut; p.pulse = Math.max(p.pulse, 0.6);
      }
    }
  }

  function setScores(heights, leaders) {
    for (const p of pawns.values()) { if (heights[p.id] != null) p.baseH = heights[p.id]; p.th = (p.baseH ?? 0.45) + p.lift; p.lead = leaders.includes(p.id); }
    fit(false);
  }

  const ROLE = { lobby: [0xffffff, 0.3], ffa: [0xffffff, 0.6], a: [0x4be1d6, 0.9], b: [0xffc93c, 0.9], bench: [0xffffff, 0] };

  function setLayout(layout) {
    L = { ...L, ...layout };
    let i = 0;
    for (const p of pawns.values()) {
      const s = layout.slots[p.id]; if (!s) continue;
      p.role = s.role; p.top = !!s.top; p.ts = s.s ?? 1; p.lift = s.lift || 0; p.th = (p.baseH ?? 0.45) + p.lift;
      p.ring.material.color.set(ROLE[s.role][0]);
      const dist = Math.hypot(s.x - p.tx, s.z - p.tz);
      p.tx = s.x; p.tz = s.z;
      if (p.fresh || reduced || layout.snap) { p.x = s.x; p.z = s.z; p.s = p.ts; p.h = p.th; p.move = null; p.fresh = false; }
      else if (dist > 0.01 || p.move) {
        const d2 = Math.hypot(s.x - p.x, s.z - p.z);
        p.move = { fx: p.x, fz: p.z, tx: s.x, tz: s.z, t: -(i++ * 0.045) / 0.6, dur: 0.5 + d2 * 0.028, hh: Math.min(1.5, 0.35 + d2 * 0.13) };
      }
    }
    // team pads
    for (const m of padGroup.children) { m.geometry.dispose(); m.material.dispose(); }
    padGroup.clear();
    (layout.pads || []).forEach((pd, k) => {
      const w = pd.x1 - pd.x0, dz = pd.d || 2.7, r = Math.min(1.25, dz / 2), sh = new THREE.Shape();
      sh.moveTo(-w / 2 + r, -dz / 2); sh.lineTo(w / 2 - r, -dz / 2); sh.absarc(w / 2 - r, -dz / 2 + r, r, -Math.PI / 2, 0);
      sh.lineTo(w / 2, dz / 2 - r); sh.absarc(w / 2 - r, dz / 2 - r, r, 0, Math.PI / 2);
      sh.lineTo(-w / 2 + r, dz / 2); sh.absarc(-w / 2 + r, dz / 2 - r, r, Math.PI / 2, Math.PI);
      sh.lineTo(-w / 2, -dz / 2 + r); sh.absarc(-w / 2 + r, -dz / 2 + r, r, Math.PI, Math.PI * 1.5);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 10).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: pd.color, transparent: true, opacity: pd.o ?? 0.5, roughness: 1, depthWrite: false }));
      m.position.set((pd.x0 + pd.x1) / 2, 0.012 + k * 0.002, pd.z); m.receiveShadow = true; m.renderOrder = -1; padGroup.add(m);
    });
    fit(!camReady || layout.snap);
  }

  function setWinners(ids) { for (const p of pawns.values()) p.win = ids.includes(p.id); }
  function pulse(id) { const p = pawns.get(id); if (p) p.pulse = 1; }
  function celebrate(ids) {
    for (const id of ids) { const p = pawns.get(id); if (!p) continue; if (!reduced) p.jumpT = 1.5; burst(p.x, (p.h + 2.3) * p.s, p.z, 46); }
  }

  // camera
  function place(c, o) {
    const ce = Math.cos(o.el), se = Math.sin(o.el);
    c.position.set(o.cx + o.d * Math.sin(o.az) * ce, o.ty + o.d * se, o.cz + o.d * Math.cos(o.az) * ce);
    c.lookAt(o.cx, o.ty, o.cz);
  }
  const v = new THREE.Vector3();
  function fit(snap) {
    if (!W || !H || !pawns.size) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    let padT = L.padT * rem, padB = L.padB * rem; const padX = L.padX * rem;
    if (padT + padB > H * 0.5) { const k = (H * 0.5) / (padT + padB); padT *= k; padB *= k; }
    const pts = []; let x0 = 1e9, x1 = -1e9, maxH = 0;
    for (const p of pawns.values()) maxH = Math.max(maxH, p.th);
    for (const p of pawns.values()) {
      const s = p.ts, top = (maxH + FIG_H + (L.crown ? 0.7 : 0)) * s;
      pts.push([p.tx - 1.05 * s, 0, p.tz + 0.9 * s], [p.tx + 1.05 * s, 0, p.tz + 0.9 * s], [p.tx - 0.55 * s, top, p.tz], [p.tx + 0.55 * s, top, p.tz]);
      x0 = Math.min(x0, p.tx - 1.05 * s); x1 = Math.max(x1, p.tx + 1.05 * s);
    }
    const cx = (x0 + x1) / 2, cz = 1.2, el = L.el;
    scratch.aspect = W / H; scratch.updateProjectionMatrix();
    const bT = 1 - (2 * padT) / H, bB = -1 + (2 * padB) / H, mx = 1 - (2 * padX) / W;
    const tanH = Math.tan((camera.fov * Math.PI) / 360);
    const test = d => {
      let ty = 1.6, r = null;
      for (let i = 0; i < 7; i++) {
        place(scratch, { cx, ty, cz, d, az: 0, el }); scratch.updateMatrixWorld(true);
        let a0 = 9, a1 = -9, b0 = 9, b1 = -9;
        for (const q of pts) { v.set(q[0], q[1], q[2]).project(scratch); a0 = Math.min(a0, v.x); a1 = Math.max(a1, v.x); b0 = Math.min(b0, v.y); b1 = Math.max(b1, v.y); }
        r = { ok: a0 >= -mx && a1 <= mx && b1 <= bT + 0.004 && b0 >= bB - 0.004, ty };
        const off = (b0 + b1) / 2 - (bT + bB) / 2;
        if (Math.abs(off) < 0.002) break;
        ty += off * d * tanH;
      }
      return r;
    };
    let lo = 8, hi = 220, best = { d: 220, ty: 1.6 };
    for (let i = 0; i < 26; i++) { const mid = (lo + hi) / 2, r = test(mid); if (r.ok) { hi = mid; best = { d: mid, ty: r.ty }; } else lo = mid; }
    camT.cx = cx; camT.cz = cz; camT.d = Math.max(12, best.d); camT.ty = best.ty;
    if (snap || !camReady) { Object.assign(cam, camT); camReady = true; }
    place(scratch, { cx, ty: camT.ty, cz, d: camT.d, az: 0, el }); scratch.updateMatrixWorld(true);
    const a = v.set(cx, 0, 2).project(scratch).x, b = v.set(cx + 1, 0, 2).project(scratch).x;
    host.style.setProperty('--ppu', (((b - a) * W) / 2).toFixed(1));
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (w === W && h === H) return;
    W = w; H = h; if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    fit(true);
  }
  new ResizeObserver(resize).observe(host);

  // pointer: drag to look around, tap a pawn to pick it
  const toScreen = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; };
  function pick(px, py) {
    let best = null, bd = 1e9;
    for (const p of pawns.values()) {
      const [bx, by] = toScreen(p.x, 0, p.z + 0.9 * p.s), [, ty] = toScreen(p.x, (p.h + FIG_H) * p.s, p.z), [ex] = toScreen(p.x + p.s, 0, p.z + 0.9 * p.s);
      const hw = Math.abs(ex - bx) + 6;
      if (px >= bx - hw && px <= bx + hw && py >= ty - 10 && py <= by + 10) { const d = Math.abs(px - bx); if (d < bd) { bd = d; best = p.id; } }
    }
    return best;
  }
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, az, el: elOff, moved: false }; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
  canvas.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) > 8) { down.moved = true; dragging = true; }
    if (down.moved) { az = clamp(down.az - dx * 0.0045, -0.55, 0.55); elOff = clamp(down.el + dy * 0.003, -0.1, 0.22); }
  });
  const up = e => {
    if (!down) return;
    if (!down.moved && e.type === 'pointerup') { const r = canvas.getBoundingClientRect(); const id = pick(e.clientX - r.left, e.clientY - r.top); if (id != null) onTap(id); }
    down = null; dragging = false; releasedAt = time;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  function setEl(el, x, y, shift) { el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,${shift})`; }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    if (!W || !H) { resize(); return; }

    const k = 1 - Math.exp(-4.5 * dt);
    cam.cx += (camT.cx - cam.cx) * k; cam.ty += (camT.ty - cam.ty) * k; cam.cz += (camT.cz - cam.cz) * k; cam.d += (camT.d - cam.d) * k;
    if (!dragging && time - releasedAt > 1.1) { const e = Math.exp(-3 * dt); az *= e; elOff *= e; }
    place(camera, { ...cam, az, el: L.el + elOff });

    for (const p of pawns.values()) {
      p.spawn = Math.min(1, p.spawn + dt * 2.4);
      if (p.move) {
        const m = p.move; m.t += dt / m.dur;
        if (m.t >= 1) { p.x = m.tx; p.z = m.tz; p.hop = 0; p.move = null; p.pulse = Math.max(p.pulse, 0.55); }
        else if (m.t > 0) { const e = easeIO(m.t); p.x = m.fx + (m.tx - m.fx) * e; p.z = m.fz + (m.tz - m.fz) * e; p.hop = Math.sin(Math.PI * m.t) * m.hh; }
      }
      p.s += (p.ts - p.s) * (1 - Math.exp(-7 * dt));
      p.h += (p.th - p.h) * (1 - Math.exp(-4.5 * dt));
      p.pulse *= Math.exp(-6 * dt);
      let jump = 0, spin = 0;
      if (p.jumpT > 0) { p.jumpT -= dt; const u = 1 - clamp(p.jumpT / 1.5, 0, 1); jump = Math.abs(Math.sin(u * Math.PI * 3)) * 0.85 * (1 - u); spin = easeOut(Math.min(1, u * 1.5)) * TAU; }
      p.jump = jump;
      p.root.position.set(p.x, p.hop, p.z);
      p.root.scale.setScalar(Math.max(0.001, p.s * easeBack(p.spawn)));
      p.podium.scale.y = p.h; p.cap.position.y = p.h;
      const idle = reduced ? 0 : 1, q = p.pulse;
      p.fig.position.y = p.h + jump + Math.sin(time * 2.1 + p.phase) * 0.03 * idle;
      p.fig.scale.set(1 + 0.17 * q, 1 - 0.1 * q, 1 + 0.17 * q);
      p.fig.rotation.y = spin + Math.sin(time * 0.7 + p.phase) * 0.12 * idle;
      const ud = p.fig.userData;
      ud.crown.visible = p.lead; ud.crown.rotation.y = time * 1.6; ud.crown.position.y = 2.6 + Math.sin(time * 2.4 + p.phase) * 0.04;
      for (const a of ud.acc.children) { if (a.userData.spin) a.rotation.y = time * a.userData.spin; if (a.userData.bob) a.position.x = Math.sin(time * 3 + p.phase) * 0.03; }
      const ro = p.win ? 1 : ROLE[p.role][1] + q * 0.4;
      p.ringO += (ro - p.ringO) * (1 - Math.exp(-8 * dt));
      p.ring.material.opacity = Math.min(1, p.ringO);
      if (p.win) p.ring.material.color.set(0xffd54a);
      else p.ring.material.color.set(ROLE[p.role][0]);
      p.ring.scale.setScalar(p.win ? 1.05 + Math.sin(time * 5) * 0.05 : 1);
      p.beamO += ((p.win ? 0.2 : 0) - p.beamO) * (1 - Math.exp(-6 * dt));
      p.beam.visible = p.beamO > 0.01; p.beam.material.opacity = p.beamO;
    }

    if (!reduced) for (const m of decor) {
      const u = m.userData; m.position.y = u.y + Math.sin(time * 0.8 + u.ph) * 0.25;
      if (u.spin) m.rotation.y = time * u.spin; if (u.sway) m.rotation.z = Math.sin(time * 0.6 + u.ph) * 0.08;
    }

    // confetti
    let alive = 0;
    for (let i = 0; i < CN; i++) {
      const p = cp[i]; if (p.life <= 0) continue;
      p.life -= dt; p.vy -= 9.5 * dt; p.vx *= 1 - 0.9 * dt; p.vz *= 1 - 0.9 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.w * dt; p.ry += p.w * 0.7 * dt;
      if (p.life <= 0 || p.y < 0) { p.life = 0; dummy.scale.setScalar(0); }
      else { alive++; dummy.scale.setScalar(Math.min(1, p.life * 2)); }
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.rx, p.ry, 0); dummy.updateMatrix(); conf.setMatrixAt(i, dummy.matrix);
    }
    if (alive || cAlive) conf.instanceMatrix.needsUpdate = true;
    cAlive = alive;

    // coin
    const so = scrim.material.opacity + (scrimT - scrim.material.opacity) * (1 - Math.exp(-9 * dt));
    scrim.material.opacity = so; scrim.visible = so > 0.01;
    if (coin.visible) {
      if (coinAnim) {
        const a = coinAnim; a.t += dt / a.dur;
        const t = Math.min(1, a.t), e = easeOut(t);
        coinSpin.rotation.x = a.from + (a.to - a.from) * e;
        coin.position.y = Math.sin(Math.PI * t) * 0.42;
        coinSpin.rotation.y = 0;
        if (a.t >= 1) { coinRest = a.to; coinAnim = null; a.res(); }
      } else {
        coinSpin.rotation.x = coinRest; coin.position.y = 0;
        coinSpin.rotation.y = reduced ? 0 : Math.sin(time * 1.4) * 0.22;
      }
      const sc = coin.scale.x + (1 - coin.scale.x) * (1 - Math.exp(-10 * dt)); coin.scale.setScalar(sc);
    }

    renderer.render(scene, camera);

    // HTML labels follow the pawns
    for (const p of pawns.values()) {
      const lift = (p.hop + (p.jump || 0)) * p.s;
      const topY = (p.h + FIG_H + (p.lead ? 0.66 : 0)) * p.s + lift;
      if (p.nameEl) {
        if (p.top) { const [x, y] = toScreen(p.x, topY, p.z); setEl(p.nameEl, x, y - 3, '-100%'); }
        else { const [x, y] = toScreen(p.x, p.hop, p.z + 0.92 * p.s); setEl(p.nameEl, x, y + 3, '0'); }
      }
      if (p.scoreEl && !p.top) { const [x, y] = toScreen(p.x, topY, p.z); setEl(p.scoreEl, x, y - 2, '-100%'); }
    }
    for (const a of L.anchors) { const [x, y] = toScreen(a.x, a.y, a.z); setEl(a.el, x, y, a.center ? '-50%' : '0'); }
  }
  requestAnimationFrame(frame);

  function showCoin() { coin.visible = true; coin.scale.setScalar(0.3); coinRest = 0; coinAnim = null; scrimT = 0.66; }
  function flipCoin(heads) {
    coin.visible = true; scrimT = 0.66;
    if (reduced) { coinRest = heads ? 0 : Math.PI; return Promise.resolve(); }
    const n = Math.ceil(coinRest / TAU - 1e-6);
    return new Promise(res => { coinAnim = { t: 0, dur: 2.1, from: coinRest, to: (n + 5) * TAU + (heads ? 0 : Math.PI), res }; });
  }
  function hideCoin() { coin.visible = false; coinAnim = null; scrimT = 0; }

  return { setPlayers, setScores, setLayout, setWinners, pulse, celebrate, showCoin, flipCoin, hideCoin, _debug: { camera, cam, camT, pawns, scene, renderer } };
}
