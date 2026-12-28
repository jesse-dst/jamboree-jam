// Lobby and scoreboard: the players on feed-crate podiums in the barnyard. Drag to look around, tap to pick winners.
import { T as THREE, TAU, clamp, quality, rng, tex, lights, skyDome, mat, painted, paint, join, group, at, rbox, clad, uvBox, PAL } from './toon.js';
import { makePerson } from './cast.js';
import { makeCritter } from './critters.js';
import { makeProp } from './props.js';

const easeIO = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeBack = t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const BIG = 1.22, FIG_H = 2.65 * BIG; // people stand a bit larger than life here; room for the tallest player and hat

// The same barn star and ear of wheat as the coin on the farm (style.css, --i-star and .c2f.t), as points on a 32 and a 40 unit square.
const STAR = [[16, 2], [19.6, 12], [30.3, 12.4], [21.9, 18.9], [24.8, 29.1], [16, 23.2], [7.2, 29.1], [10.1, 18.9], [1.7, 12.4], [12.4, 12]], FACETS = ['#d98d12', '#ffcf48', '#b56d08', '#b56d08', '#d98d12', '#b56d08', '#ffe68a', '#f3b127', '#ffe68a', '#ffe68a'];
const GRAINS = [[14, 30], [14, 23], [14, 16], [26, 30], [26, 23], [26, 16], [20, 9]];
function drawCoin(ctx, S, heads) {
  const disc = (r, color, w) => { ctx.beginPath(); ctx.arc(S / 2, S / 2, S * r, 0, TAU); if (w) { ctx.strokeStyle = color; ctx.lineWidth = S * w; ctx.stroke(); } else { ctx.fillStyle = color; ctx.fill(); } };
  const g = ctx.createRadialGradient(S * 0.36, S * 0.28, 0, S * 0.42, S * 0.4, S * 0.62);
  g.addColorStop(0, '#fff6c4'); g.addColorStop(0.55, '#ffd04a'); g.addColorStop(1, '#e9a11c');
  disc(0.5, g); disc(0.49, '#a86604', 0.02); disc(0.465, '#ffe38a', 0.03); disc(0.42, 'rgba(138,75,0,.55)', 0.014);
  ctx.save(); ctx.translate(S / 2, S * 0.41); ctx.lineJoin = 'round';
  if (heads) {
    ctx.scale(S * 0.016, S * 0.016); ctx.translate(-16, -16.5);
    ctx.fillStyle = ctx.strokeStyle = '#7a4406'; ctx.lineWidth = 1.6; ctx.beginPath(); STAR.forEach(p => ctx.lineTo(...p)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 0.2; STAR.forEach((p, i) => { ctx.fillStyle = ctx.strokeStyle = FACETS[i]; ctx.beginPath(); ctx.moveTo(16, 17); ctx.lineTo(...p); ctx.lineTo(...STAR[(i + 1) % 10]); ctx.closePath(); ctx.fill(); ctx.stroke(); });
  } else {
    ctx.scale(S * 0.0125, S * 0.0125); ctx.translate(-20, -19.5); ctx.fillStyle = '#8a4b00'; ctx.fillRect(19, 16, 2, 21);
    for (const [x, y] of GRAINS) { ctx.beginPath(); ctx.ellipse(x, y, 3, 6, Math.sign(x - 20) * 0.66, 0, TAU); ctx.fill(); }
  }
  ctx.restore(); ctx.fillStyle = '#5c3000'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(S * 0.115)}px Fredoka, system-ui, sans-serif`; ctx.fillText(heads ? 'HEADS' : 'TAILS', S / 2, S * 0.77);
}

const breathe = () => new Promise(r => setTimeout(r)); // lets the page draw and answer taps between two pieces
export async function createStage({ canvas, host, onTap, reduced = false }) {
  const q = quality(), renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== 'low' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : 1.5));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 900), scratch = new THREE.PerspectiveCamera(30, 1, 0.1, 900);
  scene.add(camera, skyDome()); scene.fog = new THREE.Fog('#d3ecfa', 70, 420);
  const rig = lights(renderer, scene, { q }); rig.aim(0, 0, 17);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...o });
  const GOLD = { rough: 0.28, metal: 0.5, glow: '#7a4a00', power: 0.35 }, gold = mat(PAL.gold, GOLD), wood = clad('planks', PAL.woodLight);

  const G = {
    podium: uvBox(rbox(1.5, 1, 1.4, 0.09)).translate(0, 0.5, 0),
    cap: rbox(1.64, 0.16, 1.54, 0.07),
    ring: new THREE.RingGeometry(1.16, 1.32, 64).rotateX(-Math.PI / 2),
    beam: new THREE.CylinderGeometry(0.5, 1.12, 5.5, 32, 1, true).translate(0, 2.75, 0),
    ball: new THREE.SphereGeometry(1, 16, 12), cone: new THREE.ConeGeometry(1, 1, 16),
    crownBand: new THREE.CylinderGeometry(0.27, 0.22, 0.17, 24, 1, true),
  };

  function part(geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
    return m;
  }

  function buildCrown() {
    const g = new THREE.Group(); g.add(part(G.crownBand, mat(PAL.gold, { ...GOLD, both: true })));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, x = Math.cos(a) * 0.255, z = Math.sin(a) * 0.255; g.add(part(G.cone, gold, x, 0.16, z, 0.075, 0.17, 0.075), part(G.ball, mat(PAL.barn, { rough: 0.3 }), x, 0.26, z, 0.036)); }
    return g;
  }

  // the barnyard behind them
  const r = rng(12), blot = (g, n, color, x, y, w, h, big) => { g.fillStyle = color; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(x + (r() - 0.5) * w, y + (r() - 0.5) * h, big * (0.4 + r()), big * (0.25 + r() * 0.5), r() * 3, 0, TAU); g.fill(); } };
  const yard = tex(1024, 1024, (g, S) => { // 64 units across: grass, a worn dirt yard with a soft edge, and loose straw
    g.fillStyle = PAL.grass; g.fillRect(0, 0, S, S); blot(g, 420, 'rgba(190,225,90,.13)', S / 2, S / 2, S, S, 34); blot(g, 420, 'rgba(40,120,45,.12)', S / 2, S / 2, S, S, 30);
    for (const [k, c] of [[1.07, 'rgba(176,128,70,.35)'], [1, PAL.dirtLight]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU, w = 1 + 0.035 * Math.sin(a * 9) + 0.03 * Math.sin(a * 17 + 2); g.lineTo(S / 2 + Math.cos(a) * 206 * k * w, S / 2 + 10 + Math.sin(a) * 132 * k * w); } g.fill(); }
    blot(g, 170, 'rgba(154,98,54,.1)', S / 2, S / 2, 340, 210, 26); blot(g, 120, 'rgba(255,240,200,.14)', S / 2, S / 2, 340, 210, 20);
    g.lineCap = 'round'; for (let i = 0; i < 420; i++) { const x = S / 2 + (r() - 0.5) * 420, y = S / 2 + (r() - 0.5) * 270, a = r() * 3; g.strokeStyle = r() < 0.5 ? 'rgba(240,196,84,.75)' : 'rgba(190,140,60,.45)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); }
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(64, 64).rotateX(-Math.PI / 2), mat('#ffffff', { rough: 1, rim: 0, map: yard })), field = new THREE.Mesh(new THREE.CircleGeometry(320, 48).rotateX(-Math.PI / 2), mat(PAL.grass, { rough: 1, rim: 0 }));
  ground.receiveShadow = field.receiveShadow = true; field.position.y = -0.03; scene.add(ground, field);
  for (const [x, z, w, h, c] of [[-70, -120, 90, 17, '#8fca55'], [30, -150, 120, 22, '#79b94a'], [110, -110, 80, 15, '#a3d35f'], [-150, -100, 80, 20, '#79b94a']]) { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), mat(c, { rough: 1, rim: 0 })); o.position.set(x, -1, z); o.scale.set(w, h, 50); scene.add(o); }
  const blades = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, h = 0.35 + r() * 0.3; const b = paint(new THREE.ConeGeometry(0.05, h, 4).translate(0, h / 2, 0), i % 2 ? PAL.leafLight : PAL.leaf); blades.push([b, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45)).setPosition(Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08)]); }
  const tufts = new THREE.InstancedMesh(join(blades), painted({ rough: 0.9 }), 260), m4 = new THREE.Object3D(); for (let i = 0; i < 260; i++) { const a = r() * TAU, d = 1.12 + r() * 1.1; m4.position.set(Math.cos(a) * 12.9 * d, 0, 0.6 + Math.sin(a) * 8.3 * d); m4.rotation.y = r() * 6; m4.scale.setScalar(0.6 + r() * 0.9); m4.updateMatrix(); tufts.setMatrixAt(i, m4.matrix); } tufts.receiveShadow = true; scene.add(tufts);
  const padGroup = new THREE.Group(); scene.add(padGroup);
  const moving = [];
  const put = (o, x, z, ry = 0, s = 1) => { at(o.group, x, 0, z, ry); o.group.scale.setScalar(s); scene.add(o.group); if (o.update) moving.push(o); if (o.play) o.play('idle'); return o; };
  for (const [kind, ...p] of [['barn', -1.5, -13.5, 0.06, 1.5], ['silos', 9.5, -17, -0.2, 1.25], ['windmill', -13.5, -16, 0.3, 1.15], ['mulberry', 15.5, -9.5, 0, 1.2], ['mulberry', -20, -9, 1.2, 1.3], ['bales', 9.2, -5.6, -0.4, 1.15], ['haybale', -9.4, -4.6, 0.5, 1.2]]) { await breathe(); put(makeProp(kind), ...p); }
  for (const [kind, ...p] of [['shadow', -11.6, -3.4, 0.7, 1.1], ['hen', 9.8, -2.6, -0.7], ['ryder', 11.6, -3.8, -0.5]]) { await breathe(); put(makeCritter(kind), ...p); }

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
  const [coinTexH, coinTexT] = [true, false].map(heads => { const t = tex(512, 512, (c, S) => drawCoin(c, S, heads)); document.fonts.load('700 60px Fredoka').then(() => { drawCoin(t.image.getContext('2d'), 512, heads); t.needsUpdate = true; }, () => {}); return t; }); // drawn again when the round font is here
  const coin = new THREE.Group(); coin.position.set(0, 0, -6); coin.visible = false; camera.add(coin);
  const coinSpin = new THREE.Group(); coin.add(coinSpin);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 64, 1, true), std(0xf2a91a, { roughness: 0.35, metalness: 0.3, emissive: 0x5a3600, emissiveIntensity: 0.4 }));
  edge.rotation.x = Math.PI / 2; coinSpin.add(edge);
  const faceH = new THREE.Mesh(new THREE.CircleGeometry(0.75, 64), std(0xffffff, { map: coinTexH, roughness: 0.4, emissive: 0x402800, emissiveIntensity: 0.25 }));
  faceH.position.z = 0.06; coinSpin.add(faceH);
  const faceT = new THREE.Mesh(new THREE.CircleGeometry(0.75, 64), std(0xffffff, { map: coinTexT, roughness: 0.4, emissive: 0x402800, emissiveIntensity: 0.25 }));
  faceT.position.z = -0.06; faceT.rotation.x = Math.PI; coinSpin.add(faceT);
  const scrim = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshBasicMaterial({ color: 0x3a1d08, transparent: true, opacity: 0, depthWrite: false }));
  scrim.position.z = -8; scrim.visible = false; scrim.renderOrder = 50; camera.add(scrim);
  let coinAnim = null, scrimT = 0, coinRest = 0;

  // state
  const pawns = new Map();
  let L = { el: 0.2, padX: 2.2, anchors: [] };
  let W = 0, H = 0, raf = 0, time = 0, last = performance.now();
  const cam = { cx: 0, ty: 1.6, cz: 1.2, d: 26 }, camT = { ...cam };
  let camReady = false, az = 0, elOff = 0, dragging = false, releasedAt = -99;

  const mood = p => { p.who.play(p.win ? 'cheer' : 'idle'); p.who.face(p.win ? 'joy' : 'happy'); };
  function setPlayers(list) {
    const keep = new Set(list.map(p => p.id));
    for (const [id, p] of pawns) if (!keep.has(id)) { scene.remove(p.root); p.who.dispose(); p.cap.material.dispose(); p.ring.material.dispose(); p.beam.material.dispose(); pawns.delete(id); }
    for (const d of list) {
      let p = pawns.get(d.id);
      if (!p) {
        const root = new THREE.Group();
        const podium = part(G.podium, wood); podium.receiveShadow = true;
        const cap = part(G.cap, std(0xffffff, { roughness: 0.45 })); cap.receiveShadow = true;
        const ring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); ring.position.y = 0.03;
        const beam = new THREE.Mesh(G.beam, new THREE.MeshBasicMaterial({ color: 0xffe58a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.visible = false;
        const crown = buildCrown(), fig = group(crown); crown.visible = false;
        root.add(podium, cap, ring, beam, fig); scene.add(root);
        p = { id: d.id, root, podium, cap, ring, beam, fig, color: null, key: null, who: null, crown, x: 0, z: 0, s: 1, tx: 0, tz: 0, ts: 1, h: 0.45, th: 0.45, lift: 0, hop: 0, move: null, jumpT: 0, pulse: 0, spawn: reduced ? 1 : 0, fresh: true, phase: Math.random() * TAU, role: 'lobby', win: false, lead: false, top: false, ringO: 0, beamO: 0 };
        pawns.set(d.id, p);
      }
      p.nameEl = d.nameEl; p.scoreEl = d.scoreEl;
      if (p.key !== d.key) { p.who?.dispose(); p.who = makePerson(d.person, { q }); p.fig.add(p.who.group); mood(p); p.key = d.key; p.pulse = Math.max(p.pulse, 0.6); }
      if (p.color !== d.color) { p.cap.material.color.set(d.color); p.color = d.color; p.pulse = Math.max(p.pulse, 0.6); }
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

  function setWinners(ids) { for (const p of pawns.values()) { const win = ids.includes(p.id); if (win !== p.win) { p.win = win; mood(p); } } }
  function pulse(id) { const p = pawns.get(id); if (p) { p.pulse = 1; if (!p.win && !reduced) p.who.play('wave', { once: true }); } }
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
    const cs = getComputedStyle(host), css = k => parseFloat(cs.getPropertyValue(k)) || 0; let padT = css('--ft') + (L.crown ? 2.4 : 1) * rem, padB = css('--fb') + 2 * rem; const padX = L.padX * rem + Math.max(css('--fl'), css('--fr'));
    const most = H * (L.crown ? 0.6 : 0.5), k = Math.min(1, most / (padT + padB)); padT *= k; padB *= k; // with scores up, keep the leader's number clear of the strip above and the names clear of the buttons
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
    raf ||= requestAnimationFrame(frame);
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
    raf = W && H ? requestAnimationFrame(frame) : 0; if (!raf) return; // hidden behind the farm: rest until resize() sees it again
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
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
      p.fig.scale.set((1 + 0.17 * q) * BIG, (1 - 0.1 * q) * BIG, (1 + 0.17 * q) * BIG);
      p.fig.rotation.y = spin + Math.sin(time * 0.7 + p.phase) * 0.12 * idle;
      p.who.update(dt); p.crown.visible = p.lead; p.crown.rotation.y = time * 1.6; p.crown.position.y = p.who.height + 0.3 + Math.sin(time * 2.4 + p.phase) * 0.04;
      const ro = p.win ? 1 : ROLE[p.role][1] + q * 0.4;
      p.ringO += (ro - p.ringO) * (1 - Math.exp(-8 * dt));
      p.ring.material.opacity = Math.min(1, p.ringO);
      if (p.win) p.ring.material.color.set(0xffd54a);
      else p.ring.material.color.set(ROLE[p.role][0]);
      p.ring.scale.setScalar(p.win ? 1.05 + Math.sin(time * 5) * 0.05 : 1);
      p.beamO += ((p.win ? 0.2 : 0) - p.beamO) * (1 - Math.exp(-6 * dt));
      p.beam.visible = p.beamO > 0.01; p.beam.material.opacity = p.beamO;
    }

    if (!reduced) for (const o of moving) o.update(o.play ? dt : time);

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
