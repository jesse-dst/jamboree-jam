// Farm Party: the 3D board. Puts the land, buildings, people and animals together, moves the camera, and shows dice, stars and coins.
import { T, TAU, clamp, ease, mix, quality, lights, skyDome, contact, mat, mesh, group, at, rbox, cyl, clad, tex, dispose, PAL } from '../toon.js';
import { LOOKS, makePerson } from '../cast.js';
import { makeCritter } from '../critters.js';
import { makeRide } from '../rides.js';
import { makeProp, makeSign, makeStar } from '../props.js';
import { LOCS } from './core.js';
import { K, EDGE, PLACES, world, height } from './map.js';
import { landJob, STAND } from './land.js';

export const ROAD = { walk: '#4fb4ff', pen: '#4fb4ff', drive: '#ffd23f', field: '#35c964', truck: '#ff8a3d' };
const CODES = { FM: 'F', RL: 'R&L', HE: 'HEHE', BARN: 'Hay' };
const COWS = ['shadow', 'sprout', 'stormy'];
const FAST = new URLSearchParams(location.search).has('fast'); // test flag: nobody is watching, so nothing waits
const FOV = 30, angle = a => Math.atan2(Math.sin(a), Math.cos(a));

// One texture with every number, so a die changes its number by sliding the picture.
const CELLS = ['?', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
let digits = null;
const digitTex = () => (digits ||= tex(1024, 768, g => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  CELLS.forEach((n, i) => { const x = (i % 4) * 256 + 128, y = Math.floor(i / 4) * 256 + 136; g.font = `700 ${n === 10 ? 168 : 200}px Fredoka, system-ui, sans-serif`; g.lineWidth = 34; g.strokeStyle = '#5b2a12'; g.strokeText(n, x, y); g.fillStyle = '#fff6da'; g.fillText(n, x, y); });
}));

// Where a tag sits against its point: ax, ay in percent of its own size, rx, ry in rem.
const OVER = { ax: -50, ay: -100, rx: 0, ry: 0 };
// On the whole-farm view a name hangs below its place, clear of the round picture of whoever stands there. Places that nearly touch use other sides.
const BELOW = { ax: -50, ay: 0, rx: 0, ry: 1 }, ABOVE = { ax: -50, ay: -100, rx: 0, ry: -1 }, LEFT = { ax: -100, ay: -50, rx: -1, ry: 0 }, RIGHT = { ax: 0, ay: -50, rx: 1, ry: 0 };
const SIDE = { H: LEFT, PM: LEFT, SW: ABOVE, R: RIGHT, N: RIGHT, G: ABOVE, FT: ABOVE, MT: LEFT };

const breathe = () => new Promise(r => setTimeout(r)); // lets the page draw and answer taps between two pieces of the farm
export async function createFarmStage({ canvas, host, labels, board, reduced = false }) {
  const q = quality(), dpr = window.devicePixelRatio || 1, renderer = new T.WebGLRenderer({ canvas, antialias: q !== 'low', powerPreference: 'high-performance' });
  // What a slow device gives up, one step at a time: dots, then shadows, then a few more dots.
  const steps = [...new Set([2, 1.5, 1.25, 1].filter(r => r <= { high: 2, mid: 1.5, low: 1 }[q]).map(r => Math.min(r, dpr)))].map(r => ({ r, sun: q !== 'low' })); if (q !== 'low') steps.push({ r: steps.at(-1).r, sun: false }); steps.push({ r: 0.8 * Math.min(1, dpr), sun: false }); let level = 0;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 0.5, 900), scratch = new T.PerspectiveCamera(FOV, 1, 0.5, 900), rig = lights(renderer, scene, { q });
  renderer.shadowMap.autoUpdate = false; // frame() says when
  const sky = skyDome(); scene.add(sky);
  const job = landJob({ board, q }); let piece; while (!(piece = job.next()).done) await breathe();
  const land = piece.value; scene.add(land.group);
  const spot = id => { const n = board.nodes[id], [x, z] = world(n.x, n.y); return { x, z, y: height(x, z) + STAND }; };
  const spots = board.nodes.map(n => spot(n.id));

  /* ----- buildings, parked rides, animals and neighbors ----- */
  // blockers can hide a player and can turn see-through. wood and clutter only matter when the close-up picks its side.
  const residents = [], movers = [], blockers = [], clutter = [], extra = { q: q === 'high' ? q : 'low' }; // only the players themselves need full detail on a phone
  const wood = land.trees.map(t => ({ x: t.x, z: t.z, r: 2.2 * t.s, y: t.y + 5.6 * t.s }));
  const make = { prop: k => makeProp(k), ride: k => makeRide(k), critter: k => makeCritter(k), friend: k => makePerson(LOOKS[k], extra) };
  for (const p of PLACES) {
    await breathe();
    const o = make[p.is](p.kind), [x, z] = world(...p.at); at(o.group, x, height(x, z), z, p.ry || 0); scene.add(o.group);
    if (o.play) { o.play('idle'); o.group.add(contact(p.is === 'friend' ? 0.7 : 1)); }
    const r = { ...p, o, x, z }; if (p.is === 'friend' || p.is === 'critter') residents.push(r); else if (o.update && p.is === 'prop') movers.push(r);
    if (p.kind === 'pivot') continue;
    const b = new T.Box3().setFromObject(o.group), s = b.getSize(new T.Vector3()), it = { x, z, y: b.max.y, r: Math.min(s.x, s.z) / 2 };
    if (p.is === 'prop' && !['pool', 'trough', 'bales'].includes(p.kind)) blockers.push({ ...it, x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, hx: s.x / 2, hz: s.z / 2, loc: p.loc, group: o.group }); else if (p.is === 'ride' || p.kind === 'pool') blockers.push({ ...it, ...(p.kind === 'pool' && { y: height(x, z) + 1.4 }), loc: p.loc, group: o.group }); // the pool counts as its tub, not its umbrella
     else clutter.push(it);
  }
  for (const g of land.gates) { await breathe(); const o = makeProp('gate'); at(o.group, g.x, height(g.x, g.z), g.z, g.ry); scene.add(o.group); const y = height(g.x, g.z) + 4.4, post = k => ({ x: g.x + Math.cos(g.ry) * k, z: g.z - Math.sin(g.ry) * k, r: k ? 0.7 : 1.9, y }); blockers.push({ ...post(0), posts: [post(-1.8), post(0), post(1.8)], group: o.group }); }

  // What stands between the camera and the player turns see-through, nearly all the way in a close-up.
  let faint = 0.18; const fade = k => { faint = k; for (const g of ghosts.values()) g.opacity = k; };
  const ghosts = new Map(), ghostOf = m => { if (!ghosts.has(m)) { const g = m.clone(); g.onBeforeCompile = m.onBeforeCompile; g.customProgramCacheKey = m.customProgramCacheKey; g.transparent = true; g.opacity = faint; g.depthWrite = false; ghosts.set(m, g); } return ghosts.get(m); };
  function setGhost(b, on) {
    if (!!b.ghost === on) return; b.ghost = on;
    if (!b.meshes) { b.meshes = []; b.group.traverse(o => { if (o.isMesh) b.meshes.push([o, o.material]); }); }
    for (const [o, m] of b.meshes) o.material = on ? (Array.isArray(m) ? m.map(ghostOf) : ghostOf(m)) : m;
  }
  const between = (b, a, c, y) => { // is it on the line from a (the player) to c (the camera), and tall enough to matter there?
    if (b.posts) return b.posts.some(q => between(q, a, c, y));
    const dx = c.x - a.x, dz = c.z - a.z; let t = 0.03;
    if (b.hx) { // a building fills its whole box
      const x0 = (b.x - b.hx - 0.3 - a.x) / dx, x1 = (b.x + b.hx + 0.3 - a.x) / dx, z0 = (b.z - b.hz - 0.3 - a.z) / dz, z1 = (b.z + b.hz + 0.3 - a.z) / dz;
      t = Math.max(t, Math.min(x0, x1), Math.min(z0, z1)); if (t > Math.min(0.97, Math.max(x0, x1), Math.max(z0, z1))) return false;
    } else { t = clamp(((b.x - a.x) * dx + (b.z - a.z) * dz) / (dx * dx + dz * dz || 1)); if (t < 0.03 || t > 0.97 || Math.hypot(a.x + dx * t - b.x, a.z + dz * t - b.z) > b.r + 0.6) return false; }
    return mix(y, c.y, t) < b.y;
  };
  const inside = (b, c) => c.y < b.y + 0.5 && Math.hypot(b.x - c.x, b.z - c.z) < b.r + 1;

  /* ----- place names: wooden signs up close, small labels on the whole-farm view ----- */
  const tags = [], tag = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; labels.append(d); return d; };
  const signs = new Map();
  for (const n of board.nodes.filter(m => m.loc)) {
    await breathe(); const s = spots[n.id], sign = makeSign(LOCS[n.loc].name), side = new T.Box3().setFromObject(sign.group).max.x + 0.75; let best = null; // far enough out that nobody standing here covers the words
    for (const [dx, dz] of [[-side, -1.1], [side, -1.1], [-side, -2.1], [side, -2.1], [-side - 0.6, -1.6], [side + 0.6, -1.6], [-side, 0], [side, 0]]) {
      const x = s.x + dx, z = s.z + dz, d = Math.min(...spots.filter(o => o !== s).map(o => Math.hypot(o.x - x, o.z - z)), ...land.gates.map(g => Math.hypot(g.x - x, g.z - z) - 0.9), ...PLACES.map(p => { const [a, b] = world(...p.at); return Math.hypot(a - x, b - z) - p.clear * K * 0.75 + 1.6; }));
      if (!best || d - (dz > -0.5 ? 0.8 : 0) > best.d + 0.3) best = { x, z, d };
    }
    if (n.loc === 'H') best = { x: s.x + 3.7, z: s.z + 0.4 }; // the whole family stands here at the start
    signs.set(n.id, { x: best.x - s.x, z: best.z - s.z, side }); blockers.push({ x: best.x, z: best.z, r: side - 0.75, y: s.y + 1.7, group: sign.group }); at(sign.group, best.x, height(best.x, best.z), best.z, clamp((s.x - best.x) * 0.08, -0.25, 0.25)); scene.add(sign.group);
    const d = tag('fl', ''), a = document.createElement('span'), b = document.createElement('span'); d.dataset.k = n.loc; a.className = 'n'; a.textContent = LOCS[n.loc].short; b.className = 'c'; b.textContent = CODES[n.loc] || n.loc; d.append(a, b);
    tags.push({ el: d, ...s, ...(SIDE[n.loc] || BELOW), map: true });
  }

  /* ----- stars ----- */
  const stars = new Map(), beamMat = new T.MeshBasicMaterial({ color: '#ffe38a', map: tex(4, 128, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, 'rgba(255,255,255,0)'); a.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = a; g.fillRect(0, 0, w, h); }), transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide }), beamGeo = new T.CylinderGeometry(0.5, 1.5, 9, 24, 1, true).translate(0, 4.5, 0);
  beamMat.userData.shared = beamGeo.userData.shared = true; // every star uses them, so dispose() leaves them alone
  // Up close it says what it costs. From far away the big star shows itself and only needs the price.
  const starText = (el, n) => { el.textContent = view === 'map' ? '20 ' : n > 1 ? '2 stars: 20 coins' : 'Star: 20 coins'; if (view === 'map') el.append(Object.assign(document.createElement('i'), { className: 'ic coin', style: 'vertical-align:-.15em' })); };
  let time = 0;
  function setStars(list) {
    for (const [loc, s] of stars) if (!list.some(w => w.loc === loc && w.value === s.value)) { dispose(s.g); s.tag.remove(); tags.splice(tags.indexOf(s.t), 1); stars.delete(loc); }
    for (const w of list) if (!stars.has(w.loc)) {
      const s = spots[board.byKey[w.loc].id], g = new T.Group(), turn = new T.Group();
      for (let i = 0; i < w.value; i++) turn.add(at(makeStar().group, w.value > 1 ? (i - 0.5) * 1.7 : 0, 0, 0));
      const beam = new T.Mesh(beamGeo, beamMat); g.add(turn, beam); g.position.set(s.x, s.y, s.z); scene.add(g);
      const el = tag('fstar', ''), t = { el, x: s.x, y: s.y + 6.4, z: s.z, ...OVER }; tags.push(t);
      starText(el, w.value); stars.set(w.loc, { g, turn, beam, tag: el, t, value: w.value, born: time, node: board.byKey[w.loc].id, x: s.x, z: s.z, r: 1, y: s.y + 8, up: 0 });
    }
  }

  /* ----- players ----- */
  const ringGeo = new T.RingGeometry(0.62, 0.78, 40).rotateX(-Math.PI / 2), glowGeo = new T.RingGeometry(0.86, 1.06, 40).rotateX(-Math.PI / 2), pawns = new Map();
  let active = null;
  function setPlayers(list) {
    for (const p of pawns.values()) { clearTimeout(p.moodT); setGhost(p.veil, false); p.veil.meshes?.forEach(([, m]) => { if (!m.userData.shared) { ghosts.get(m)?.dispose(); ghosts.delete(m); } }); p.who.dispose(); p.ride?.dispose(); p.pal?.o.dispose(); p.dice.forEach(d => dispose(d.g)); dispose(p.root); for (const t of [p.t, p.dot]) { t.el.remove(); tags.splice(tags.indexOf(t), 1); } }
    pawns.clear(); active = null; for (const x of residents) x.o.group.visible = true; // helpers hired last time are home again
    for (const d of list) {
      const root = new T.Group(), who = makePerson(d.person, { q }), body = group(who.group), ring = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.95, depthWrite: false })), glow = new T.Mesh(glowGeo, new T.MeshBasicMaterial({ color: '#fff3b8', transparent: true, depthWrite: false }));
      ring.position.y = glow.position.y = 0.04; ring.renderOrder = glow.renderOrder = 2; glow.visible = false; root.add(body, ring, glow, contact(0.8)); scene.add(root); who.play('idle');
      const el = tag('ptag', d.name); el.style.setProperty('--c', d.color); const t = { el, x: 0, y: 3, z: 0, ...OVER };
      const face = tag('pdot', ''); face.style.setProperty('--c', d.color); if (d.icon) face.style.backgroundImage = `url(${d.icon})`; const dot = { el: face, x: 0, y: 3, z: 0, ...OVER, ay: -50, map: true }; tags.push(t, dot);
      pawns.set(d.id, { id: d.id, root, who, body, ring, glow, tag: el, t, dot, veil: { group: root }, node: null, x: 0, y: 0, z: 0, tx: 0, tz: 0, ox: 0, oz: 0, face: 0, tface: 0, anim: null, ride: null, rideKind: null, pal: null, palKey: null, dice: [], grip: 1, hold: 1, mood: null, pop: 0 });
    }
  }
  function layout(node) { // whoever's turn it is stands out front, everybody else on the space fans out behind
    const here = [...pawns.values()].filter(p => p.node === node), s = spots[node], lead = here.find(p => p.id === active), rest = here.filter(p => p !== lead), n = rest.length; for (const p of here) p.crowd = here.length > 2;
    const wide = p => (p.ride ? 1.7 : 1);
    if (lead) { lead.tx = s.x; lead.tz = s.z + (n ? 0.95 : 0); }
    rest.forEach((p, i) => { const a = n === 1 ? (lead ? 0.8 : 0) : (i / (n - 1) - 0.5) * Math.min(3, n * 0.62); p.tx = s.x + Math.sin(a) * 2.2 * wide(p); p.tz = s.z + (!lead && n === 1 ? 0 : 0.35 - Math.cos(a) * 1.45 * wide(p)); });
    const size = p => (p.ride ? 1.4 : 0.6);
    if (here.length > 1) for (let k = 0; k < 12; k++) for (const p of rest) { // step out of walls and out of each other, mostly sideways so nobody ends up in front
      for (const b of blockers) if (b.hx) { const dx = p.tx - b.x, dz = p.tz - b.z, ox = b.hx + size(p) - Math.abs(dx), oz = b.hz + size(p) - Math.abs(dz); if (ox > 0 && oz > 0) { if (oz < ox) p.tz += oz * (Math.sign(dz) || 1); else p.tx += ox * (Math.sign(dx) || 1); } }
      for (const o of here) if (o !== p) { const dx = p.tx - o.tx || 0.01, dz = (p.tz - o.tz) * 0.5, gap = size(p) + size(o) - Math.hypot(p.tx - o.tx, p.tz - o.tz); if (gap > 0) { const l = Math.hypot(dx, dz); p.tx += (dx / l) * gap * 0.5; p.tz += (dz / l) * gap * 0.5; } }
    }
    // On the whole-farm view the same crowd is a fan of round pictures, in rows with the active player on top. They stack upward, but down at Home, where the next places sit right above.
    const down = board.nodes[node].loc === 'H'; (down ? [lead, ...rest] : [...rest, lead]).filter(Boolean).forEach((p, i, l) => { const c = W < H ? 3 : 4, row = Math.floor(i / c), m = Math.min(c, l.length - row * c); p.dot.rx = (i % c - (m - 1) / 2) * 1.5; p.dot.ry = (down ? row : -row) * 1.5; });
  }
  function place(id, node) { const p = pawns.get(id); if (!p) return; const old = p.node; p.node = node; if (old != null) layout(old); layout(node); p.x = p.tx; p.z = p.tz; p.ox = p.tx - spots[node].x; p.oz = p.tz - spots[node].z; p.anim = null; }
  const settle = p => { clearTimeout(p.moodT); p.mood = null; p.who.face('happy'); };
  const rest = p => { if (!p.mood) p.who.play(p.ride ? 'sit' : 'idle'); };
  const finish = p => { const a = p.anim; if (!a) return; p.anim = null; p.x = a.x1; p.z = a.z1; if (a.fly) rest(p); a.done(); };
  function moveTo(id, node, ms, fly) {
    const p = pawns.get(id); if (!p) return Promise.resolve();
    finish(p); const old = p.node; p.node = node; if (old != null) layout(old); layout(node);
    follow(); settle(p);
    if (FAST || reduced || !running) { p.x = p.tx; p.z = p.tz; rest(p); return running ? pause(140) : Promise.resolve(); } // without motion still one space at a time, so the count can be followed
    if (fly) p.who.play('jump', { speed: 0.8 }); else if (!p.ride) p.who.play('hop', { speed: 300 / ms }); else p.who.play('sit');
    return new Promise(done => { p.anim = { t: 0, dur: ms / 1000, x0: p.x, z0: p.z, x1: p.tx, z1: p.tz, fly, done }; if (!fly) p.tface = Math.atan2(p.tx - p.x, p.tz - p.z); });
  }
  function setGear(id, rideKind, palKey) {
    const p = pawns.get(id); if (!p) return;
    if (p.rideKind !== rideKind) {
      setGhost(p.veil, false); p.veil.meshes = null; p.rideKind = rideKind; p.ride?.dispose(); p.ride = rideKind ? makeRide(rideKind) : null; p.pop = 1; p.mood = null;
      if (p.ride) { p.ride.top = new T.Box3().setFromObject(p.ride.group).max.y - 0.35; p.root.add(p.ride.group); const s = p.ride.seat; p.body.position.set(s.x, s.y - p.who.hip, s.z); p.who.play('sit'); } else { p.body.position.set(0, 0, 0); p.who.play('idle'); }
      if (p.node != null) layout(p.node);
    }
    if (p.palKey !== palKey) {
      p.pal?.o.dispose(); p.pal = null; p.palKey = palKey;
      if (palKey) { const o = COWS.includes(palKey) ? makeCritter(palKey) : makePerson(LOOKS[palKey], extra); o.group.add(contact(0.7)); scene.add(o.group); o.play('idle'); p.pal = { o, x: p.x - 1.6, z: p.z - 0.6, face: 0, going: false }; }
      for (const r of residents) if (r.kind in LOOKS || COWS.includes(r.kind)) r.o.group.visible = ![...pawns.values()].some(w => w.palKey === r.kind);
    }
  }
  function setActive(id) { if (active !== id) soften(); active = id; for (const p of pawns.values()) if (p.node != null) layout(p.node); for (const p of pawns.values()) { p.glow.visible = p.id === id; p.tag.classList.toggle('act', p.id === id); } free = false; remeasure(); }
  const moodMs = { cheer: 1900, sad: 1700, dizzy: 1700, wave: 1500 };
  function react(id, mood) { // a short feeling, then back to standing
    const p = pawns.get(id); if (!p || reduced) return; clearTimeout(p.moodT); p.mood = mood; p.who.face(mood === 'cheer' ? 'joy' : mood === 'wave' ? 'happy' : mood); if (!p.ride) p.who.play(mood);
    p.moodT = setTimeout(() => { settle(p); if (!p.anim) rest(p); }, moodMs[mood] || 1500);
  }

  /* ----- dice: feed-crate dice that spin over the player's head ----- */
  const dieGeo = rbox(1, 1, 1, 0.12), faceGeo = new T.PlaneGeometry(0.78, 0.78);
  function setFace(d, n) { const i = CELLS.indexOf(n); d.map.offset.set((i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 3); }
  function showDice(id, list) {
    const p = pawns.get(id); if (!p) return; clearDice(p); p.grip = p.hold = 1; const cols = W < H ? 2 : 4; // a phone held upright has room for two side by side
    list.forEach((e, i) => {
      const map = digitTex().clone(); map.repeat.set(0.25, 1 / 3); map.needsUpdate = true;
      const m = new T.MeshBasicMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 }), g = new T.Group(), turn = group(mesh(dieGeo, clad('planks', e.ally ? '#5fc7ba' : i ? '#ffb24d' : '#e0543f')));
      for (const [x, y, z, rx, ry] of [[0, 0, 0.505, 0, 0], [0, 0, -0.505, 0, Math.PI], [0.505, 0, 0, 0, Math.PI / 2], [-0.505, 0, 0, 0, -Math.PI / 2], [0, 0.505, 0, -Math.PI / 2, 0], [0, -0.505, 0, Math.PI / 2, 0]]) { const f = new T.Mesh(faceGeo, m); f.position.set(x, y, z); f.rotation.set(rx, ry, 0); turn.add(f); }
      g.add(turn); g.scale.setScalar(0.01); scene.add(g); const d = { g, turn, map, sides: e.sides, value: null, size: e.ally ? 0.8 : 1, ox: (i % cols - (Math.min(cols, list.length - i + i % cols) - 1) / 2) * 1.55, oy: (Math.ceil(list.length / cols) - 1 - Math.floor(i / cols)) * 1.45, next: 0, hit: 0, gone: 0 }; setFace(d, '?'); p.dice.push(d);
    });
  }
  const clearDice = p => { p.dice.forEach(d => { d.g.removeFromParent(); d.map.dispose(); d.turn.children[1].material.dispose(); }); p.dice = []; };
  const pause = ms => new Promise(r => setTimeout(r, FAST ? Math.min(ms, 20) : ms));
  async function hitDice(id, values, onHit) {
    const p = pawns.get(id); if (!p || !p.dice.length) { values.forEach((v, i) => onHit(i)); return; }
    for (let i = 0; i < 30 && !FAST && running && view !== 'map' && shot === 'hero' && Math.hypot(want.x - cam.x, want.z - cam.z) > 4; i++) await pause(50); // Roll was pressed early: let the camera arrive first
    if (pawns.get(id) !== p) return; settle(p); p.mood = 'bonk'; // the wave from the start of the turn must not cut the jump short
    for (let i = 0; i < p.dice.length; i++) {
      const d = p.dice[i]; if (!p.ride) p.who.play('bonk', { once: true, speed: 1.25 }); await pause(p.ride ? 260 : 380); if (pawns.get(id) !== p) return;
      d.value = values[i]; d.hit = 1; setFace(d, d.value); burst(id, 'wood', 9, d.g.position.y); onHit(i); if (i === p.dice.length - 1) p.hold = 0.68; await pause(i === p.dice.length - 1 ? 700 : 260); // the last hit pulls them together
    }
    if (pawns.get(id) !== p) return; p.dice.forEach(d => { d.gone = 0.001; }); p.hold = 0; settle(p); rest(p); await pause(240); clearDice(p);
  }

  /* ----- bits that fly: coins, confetti, splinters ----- */
  const PN = 220, dummy = new T.Object3D(), col = new T.Color(), pool = (geo, m) => { const im = new T.InstancedMesh(geo, m, PN); im.frustumCulled = false; dummy.scale.setScalar(0); dummy.updateMatrix(); for (let i = 0; i < PN; i++) { im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, col.set('#ffffff')); } scene.add(im); return { im, next: 0, live: 0, bits: Array.from({ length: PN }, () => ({ life: 0 })) }; };
  const COIN = pool(cyl(0.26, 0.26, 0.08, 20), mat('#ffffff', { rough: 0.25, metal: 0.55, glow: '#8a5200', power: 0.35 })), PAPER = pool(new T.PlaneGeometry(0.24, 0.34), new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const KINDS = { coin: ['#ffcf3f', '#ffe27a'], bad: ['#f0394d', '#5a3a78', '#7d8894'], star: ['#ffcf3f', '#f0394d', '#2f7bff', '#ffffff', '#58b03c', '#ff8a2b'], good: ['#58b03c', '#ffffff', '#ffcf3f'], wood: ['#d9a066', '#b5763f', '#ffe2a8'] };
  function burst(id, kind = 'coin', n = 14, y = null) {
    const p = pawns.get(id); if (!p || reduced) return; const set = kind === 'coin' ? COIN : PAPER, cols = KINDS[kind] || KINDS.good, y0 = y ?? p.y + 1.8;
    for (let i = 0; i < n; i++) { const b = set.bits[set.next], a = Math.random() * TAU, s = 1.5 + Math.random() * 3; Object.assign(b, { life: 1, x: p.x, y: y0, z: p.z, vx: Math.cos(a) * s, vy: 5 + Math.random() * (kind === 'star' ? 8 : 5), vz: Math.sin(a) * s, r: Math.random() * 6 }); set.im.setColorAt(set.next, col.set(cols[i % cols.length])); set.next = (set.next + 1) % PN; }
    set.im.instanceColor.needsUpdate = true; set.live = 2;
  }
  function flyBits(set, dt) {
    if (set.live <= 0) return; set.live -= dt;
    set.bits.forEach((b, i) => { if (b.life <= 0) return; b.life -= dt * 0.75; b.vy -= 15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const g = height(b.x, b.z) + 0.3; if (b.y < g && b.vy < 0) { b.y = g; b.vy *= -0.35; b.vx *= 0.6; b.vz *= 0.6; }
      dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(b.r + time * 7, b.r * 2 + time * 5, 0); dummy.scale.setScalar(b.life > 0 ? Math.min(1, b.life * 3) : 0); dummy.updateMatrix(); set.im.setMatrixAt(i, dummy.matrix); });
    set.im.instanceMatrix.needsUpdate = true;
  }

  /* ----- a storm: dark sky, rain, two soft flashes, then sun again ----- */
  const day = { sun: rig.sun.intensity, hemi: rig.hemi.intensity, env: scene.environmentIntensity, sky: Object.entries({ top: '#2b3647', mid: '#5b6a7c', low: '#46563f' }).map(([k, dark]) => { const c = sky.material.uniforms[k].value; return [c, c.clone(), new T.Color(dark)]; }) }, white = new T.Color('#ffffff');
  const RAIN = 24, drops = []; for (let i = 0, n = q === 'low' ? 300 : 800; i < n; i++) { const x = (Math.random() - 0.5) * 56, y = Math.random() * RAIN, z = (Math.random() - 0.6) * 36, l = 1.1 + Math.random(); for (const h of [y, y + RAIN]) drops.push(x, h, z, x + 0.06, h, z, x + 0.06 + l * 0.14, h + l, z, x, h, z, x + 0.06 + l * 0.14, h + l, z, x + l * 0.14, h + l, z); } // two copies on top of each other, so the fall can loop
  const rain = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(drops, 3)), new T.MeshBasicMaterial({ color: '#dcebf7', transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
  let gale = null;
  function storm(ms = 2600) { calmDown(); if (!running) return Promise.resolve(); return new Promise(done => { gale = { t: 0, dur: (FAST ? 40 : ms) / 1000, done }; }); }
  function sunlight(g, f) { // g: how dark it is, f: how much of a flash
    rig.sun.intensity = mix(day.sun, 0.45, g) + f; rig.hemi.intensity = mix(day.hemi, 0.75, g) + f * 1.8; scene.environmentIntensity = mix(day.env, 0.3, g) + f * 0.3;
    for (const [c, clear, dark] of day.sky) c.lerpColors(clear, dark, g).lerp(white, f * 0.45); land.dim(mix(1, 0.4, g) + f * 0.35);
  }
  function calmDown() { if (!gale) return; const { done } = gale; gale = null; rain.visible = false; sunlight(0, 0); done(); }
  function blow(dt) {
    if (!gale) return; const t = (gale.t += dt), g = ease(clamp(Math.min(t / 0.45, (gale.dur - t) / 0.6))), flash = reduced ? 0 : Math.max(...[0.85, 1.45].map(a => (t < a ? 0 : Math.min(1, (t - a) / 0.08) * Math.exp((a - t) * 6))));
    if (t >= gale.dur) { calmDown(); return; }
    sunlight(g, flash * g * 0.8); rain.visible = !reduced; rain.material.opacity = 0.6 * g; rain.scale.setScalar(cam.d / 31); rain.position.set(cam.x, cam.y - 2 - ((t * 34) % RAIN) * rain.scale.y, cam.z);
  }

  /* ----- camera ----- */
  // shot: follow = over the board behind the player, hero = low and close while they roll or win, star = a visit to a star. The whole-farm view wins over all of them.
  // Every number of the camera moves like something heavy: it starts soft and stops soft. pull says how hard: go = to the player, turn = height, distance and angle. A change of shot eases it off, then it builds up again.
  let W = 0, H = 0, rem = 16, view = 'follow', shot = 'follow', free = false, zoom = 1, last = 0, running = false, raf = 0, frameCb = null, pull = { go: 10, turn: 10 }, sign = false, calm = false, drawn = 0, ticks = [], from = null, slow = 0, settled = false, good = 0;
  const cam = { x: 0, y: 0, z: 0, d: 120, el: 1, az: 0 }, want = { ...cam }, vel = { x: 0, y: 0, z: 0, d: 0, el: 0, az: 0 }, mapFit = { x: 0, z: 0, d: 150 }, pad = { l: 0, r: 0, t: 0, b: 0 }, v = new T.Vector3();
  const aim = (c, o) => { const f = Math.cos(o.el) * o.d; c.position.set(o.x + Math.sin(o.az) * f, o.y + Math.sin(o.el) * o.d, o.z + Math.cos(o.az) * f); c.lookAt(o.x, o.y, o.z); };
  const bounds = spots.reduce((b, s) => ({ x0: Math.min(b.x0, s.x), x1: Math.max(b.x1, s.x), z0: Math.min(b.z0, s.z), z1: Math.max(b.z1, s.z) }), { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 });
  // Cards float over the board, so the middle of the picture is the middle of the part you can see.
  const frameTo = c => c.setViewOffset(W, H, (pad.r - pad.l) / 2, (pad.b - pad.t) / 2, W, H);
  const MAP_EL = 0.98;
  function fitMap() {
    scratch.aspect = W / H; frameTo(scratch); scratch.updateProjectionMatrix();
    const L = (2 * pad.l) / W - 1, R = 1 - (2 * pad.r) / W, B = (2 * pad.b) / H - 1, U = 1 - (2 * pad.t) / H, pts = [[bounds.x0 - 5, bounds.z0 - 4], [bounds.x1 + 3, bounds.z0 - 4], [bounds.x0 - 5, bounds.z1 + 2], [bounds.x1 + 3, bounds.z1 + 2]];
    const test = d => { const o = { x: (bounds.x0 + bounds.x1) / 2, y: 0, z: (bounds.z0 + bounds.z1) / 2, d, el: MAP_EL, az: 0 }; let ok = false; for (let i = 0; i < 10; i++) { aim(scratch, o); scratch.updateMatrixWorld(true); let a = 9, b = -9, c = 9, e = -9; for (const q2 of pts) { v.set(q2[0], 0, q2[1]).project(scratch); a = Math.min(a, v.x); b = Math.max(b, v.x); c = Math.min(c, v.y); e = Math.max(e, v.y); } ok = b - a <= (R - L) * 0.97 && e - c <= (U - B) * 0.97; const u = d * Math.tan((FOV * Math.PI) / 360); o.x += ((a + b) / 2 - (L + R) / 2) * u * scratch.aspect; o.z -= (((c + e) / 2 - (B + U) / 2) * u) / Math.sin(MAP_EL); } return { ok, ...o }; };
    let lo = 30, hi = 800; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (test(m).ok) hi = m; else lo = m; } const { x, z, d } = test(hi); Object.assign(mapFit, { x, z, d });
  }
  const remeasure = () => { for (const t of tags) t.w = 0; }; // how wide each tag is, read again when next shown
  function resize() {
    W = host.clientWidth; H = host.clientHeight; if (!W || !H) return;
    const cs = getComputedStyle(host), px = k => parseFloat(cs.getPropertyValue(k)) || 0; pad.l = px('--fl'); pad.r = px('--fr'); pad.t = px('--ft'); pad.b = px('--fb');
    renderer.setPixelRatio(steps[level].r); rig.sun.shadow.intensity = steps[level].sun ? 1 : 0; renderer.setSize(W, H, false); camera.aspect = W / H; frameTo(camera); camera.updateProjectionMatrix(); fitMap(); rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; remeasure();
  }
  new ResizeObserver(() => { if (host.clientWidth !== W || host.clientHeight !== H) resize(); }).observe(host);
  function setView(vw) { if (view !== vw) soften(); view = vw; free = false; zoom = 1; labels.classList.toggle('far', vw === 'map'); for (const s of stars.values()) starText(s.tag, s.value); remeasure(); }
  const soften = () => { for (const k in pull) pull[k] = Math.min(pull[k], 3); };
  function follow() { if (shot !== 'follow') { const go = pull.go; soften(); if (shot === 'hero' && heroId === active) pull.go = go; } shot = 'follow'; fade(0.18); } // same player: keep hold of them, they are about to drive off
  const roomy = () => Math.max(1, 1.25 - (W - pad.l - pad.r) / H * 0.12); // a narrow picture needs a step back
  // The close-up stands far enough back for wheels, dice and all to fit between the bars.
  const near = p => ({ y: p.y + (p.ride ? 3 : 2.3), d: (p.ride ? 16 : 13) * Math.max(roomy(), (0.76 * H) / (H - pad.t - pad.b)), el: 0.13, az: heroAz });
  function hero(id) { // go to the low side with the least in the way
    const p = pawns.get(id); if (!p || view === 'map') return; if (shot !== 'hero' || heroId !== id) soften(); shot = 'hero'; free = false; zoom = 1; heroId = id; fade(0.09);
    const eye = { x: p.tx, y: height(p.tx, p.tz) + STAND, z: p.tz, ride: p.ride }, s = near(eye), f = Math.cos(s.el) * s.d, low = eye.y - 0.5, soft = [...clutter, ...[...pawns.values()].filter(o => o !== p && o.node != null).map(o => ({ x: o.tx, z: o.tz, r: o.ride ? 1.8 : 0.7, y: eye.y + 3 }))], name = signs.get(p.node); let best = 1e9;
    [0.38, -0.38, 0.05, 0.75, -0.75, 1.1, -1.1].forEach((az, i) => { // trees cannot turn see-through, buildings can, small things and a covered name sign only spoil the picture
      const c = { x: eye.x + Math.sin(az) * f, y: s.y + Math.sin(s.el) * s.d, z: eye.z + Math.cos(az) * f }, bad = list => list.filter(b => between(b, eye, c, low) || inside(b, c)).length, n = bad(wood) * 20 + bad(blockers) * 6 + bad(soft) + (name && Math.abs(name.x * Math.cos(az) - name.z * Math.sin(az)) < name.side ? 0.5 : 0) + i * 0.1; if (n < best) { best = n; heroAz = az; }
    });
  }
  let heroId = null, heroAz = 0.38, target = null; // target: the star being visited
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; };

  // drag to look around, pinch or scroll to zoom; the camera goes back to the player on the next move
  const ptrs = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) { const u = (2 * cam.d * Math.tan((FOV * Math.PI) / 360)) / H; if (!free) { free = true; follow(); want.x = cam.x; want.z = cam.z; } want.x = clamp(want.x - dx * u, bounds.x0, bounds.x1); want.z = clamp(want.z - (dy * u) / Math.sin(cam.el), bounds.z0, bounds.z1); }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom = clamp(zoom * (d / pinch), 0.45, 2.2); pinch = d; }
  });
  const up = e => { ptrs.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.45, 2.2); }, { passive: false });

  /* ----- every frame ----- */
  function stepPawn(p, dt) {
    let hop = 0, speed = 0;
    if (p.anim) {
      const a = p.anim; a.t += dt / a.dur; const t = Math.min(1, a.t), e = a.fly ? ease(t) : t; speed = Math.hypot(a.x1 - a.x0, a.z1 - a.z0) / a.dur;
      p.x = mix(a.x0, a.x1, e); p.z = mix(a.z0, a.z1, e); hop = a.fly ? Math.sin(Math.PI * t) * 11 : p.ride ? 0 : Math.sin(Math.PI * t) * 0.75; if (a.t >= 1) finish(p);
    } else { const k = 1 - Math.exp(-9 * dt); p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k; p.tface = angle(p.tface) * Math.exp(-2.2 * dt); }
    if (p.node != null) { const s = spots[p.node], k = 1 - Math.exp(-9 * dt); p.ox += (p.tx - s.x - p.ox) * k; p.oz += (p.tz - s.z - p.oz) * k; } // how far it stands from the middle of its space
    if (p.ride) p.ride.update(dt, speed); else if (!p.anim && !p.mood && p.wasMoving) p.who.play('idle');
    p.wasMoving = !!p.anim;
    p.face += angle(p.tface - p.face) * (1 - Math.exp(-13 * dt)); p.y = height(p.x, p.z) + STAND; p.pop = Math.max(0, p.pop - dt * 2.4);
    p.root.position.set(p.x, p.y + hop, p.z); p.root.rotation.y = p.face; p.root.scale.setScalar(1 + Math.sin(p.pop * Math.PI) * 0.16);
    p.ring.position.y = p.glow.position.y = 0.04 - hop; p.ring.scale.setScalar(p.ride ? 2 : 1); if (p.glow.visible) { p.glow.scale.setScalar((p.ride ? 2 : 1) * (1.06 + Math.sin(time * 4.5) * 0.08)); p.glow.material.opacity = 0.65 + Math.sin(time * 4.5) * 0.25; }
    const top = p.y + hop + (p.ride ? Math.max(p.ride.top, p.body.position.y + p.who.height) : p.who.height), mine = p.id === active, far = view === 'map'; Object.assign(p.veil, { x: p.x, z: p.z, r: p.ride ? 1.8 : 0.7, y: top });
    p.t.x = p.x; p.t.z = p.z; p.t.y = top + 0.25; p.t.rx = p.t.ry = 0; p.t.hide = far ? !mine : mine ? shot === 'hero' && p.dice.length > 0 : shot === 'hero' || p.crowd; // names in a crowd would only cover each other
    if (far) { p.dot.x = p.x - p.ox; p.dot.z = p.z - p.oz; p.dot.y = p.y + hop; if (mine) { Object.assign(p.t, { x: p.dot.x, y: p.dot.y, z: p.dot.z }); p.t.rx = p.dot.rx; p.t.ry = p.dot.ry - 1; } }
    p.grip += (p.hold - p.grip) * (1 - Math.exp(-9 * dt));
    p.dice.forEach((d, i) => {
      const spin = d.value == null && !reduced; d.hit = Math.max(0, d.hit - dt * 3.2); if (d.gone) d.gone = Math.min(1, d.gone + dt * 5);
      if (spin) { d.next -= dt; if (d.next <= 0) { d.next = 0.075; setFace(d, 1 + Math.floor(Math.random() * d.sides)); } d.turn.rotation.y += dt * 5.5; d.turn.rotation.x = Math.sin(time * 3 + i) * 0.35; } else { d.turn.rotation.y = angle(d.turn.rotation.y) * Math.exp(-16 * dt); d.turn.rotation.x *= Math.exp(-16 * dt); }
      d.g.position.set(p.x + Math.cos(cam.az) * d.ox * p.grip, top + 1.15 + d.oy * p.grip + Math.sin(time * 2.6 + i) * 0.06 + Math.sin(d.hit * Math.PI) * 0.55, p.z - Math.sin(cam.az) * d.ox * p.grip); d.g.rotation.y = cam.az;
      d.g.scale.setScalar(mix(d.g.scale.x, d.size, 1 - Math.exp(-10 * dt)) * (1 - (d.gone || 0)) + 0.001);
    });
    if (p.pal) { // the helper trots along a step behind
      const a = p.pal, tx = p.x - Math.cos(p.face) * 1.6 - Math.sin(p.face) * 0.7, tz = p.z + Math.sin(p.face) * 1.6 - Math.cos(p.face) * 0.7, dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), k = 1 - Math.exp(-7 * dt);
      if (d > 14) { a.x = tx; a.z = tz; } else { a.x += dx * k; a.z += dz * k; } const go = d > 0.5; if (go !== a.going) { a.going = go; a.o.play(go ? 'walk' : 'idle', { speed: 1.6 }); }
      a.face += angle((go ? Math.atan2(dx, dz) : 0) - a.face) * (1 - Math.exp(-8 * dt)); a.o.group.position.set(a.x, height(a.x, a.z) + 0.06, a.z); a.o.group.rotation.y = a.face; a.o.update(dt);
    }
    p.who.update(dt);
  }
  // The middle one of 90 frames decides, so a single freeze never counts. Two steps down that did not help are taken back, because then the dots are not what is slow. After half a minute of smooth running the last step is tried again.
  function judge() {
    const m = ticks.sort((a, b) => a - b)[45], last = steps.length - 1, step = d => { level += d; resize(); }; ticks = [];
    if (from !== null && m > slow * 0.9) { if (level - from < 2 && level < last) step(1); else { step(from - level); from = null; settled = true; } }
    else if (m > 0.024 && !settled && level < last) { from = level; slow = m; good = 0; step(1); }
    else { from = null; if (m < 0.019 && level && ++good > 20) { good = -60; settled = false; step(-1); } }
  }
  const ahead = board.nodes.map(n => [...new Set(n.nb.flatMap(e => [e.to, ...board.nodes[e.to].nb.map(f => f.to)]))].map(i => spots[i])); // the spaces one and two steps from each
  const frustum = new T.Frustum(), pv = new T.Matrix4(), ballS = new T.Sphere();
  const inView = (x, y, z, r) => { ballS.center.set(x, y, z); ballS.radius = r; return frustum.intersectsSphere(ballS); };
  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame); if (calm && now - last < 48) return; // a card covers the board: 20 pictures a second is plenty
    const raw = (now - last) / 1000 || 0.016, dt = Math.min(0.05, raw); last = now; time += dt; if (!W || !H) { resize(); return; }
    if (!calm && raw < 0.4 && ticks.push(raw) >= 90) judge();

    for (const p of pawns.values()) stepPawn(p, dt);
    const map = view === 'map', ap = pawns.get(shot === 'hero' ? heroId : active), eye = shot === 'star' ? target : ap, c = camera.position;
    if (map) { if (!free) { want.x = mapFit.x; want.z = mapFit.z; } want.y = 0; want.d = mapFit.d / zoom; want.el = MAP_EL; want.az = 0; }
    else {
      if (shot === 'hero' && ap) Object.assign(want, near(ap), { x: ap.x, z: ap.z });
      else if (shot === 'star') Object.assign(want, { x: target.x, y: target.y + 2.5, z: target.z - 1, d: 25 * roomy(), el: 0.5, az: 0 });
      else { if (!free && ap) { want.x = ap.x; want.z = ap.z - 1.2; } want.y = (ap ? ap.y : 0) + 0.8; want.d = 31 * roomy(); want.el = 0.66; want.az = 0; }
      want.d /= zoom; if (sign) want.y += want.d * 0.1; // aim higher, so the player slides down from under the big sign
      const trip = reduced ? 0 : ease(clamp((Math.hypot(want.x - cam.x, want.z - cam.z) - 9) / 50)); want.d = mix(want.d, 62, trip); want.el = mix(want.el, 0.8, trip); // a long way goes up and over the trees
    }
    for (const k in pull) pull[k] = Math.min(10, pull[k] + dt * 3.5);
    for (const k in cam) { if (reduced) { cam[k] = want[k]; continue; } const w = Math.max(0.2, k === 'x' || k === 'z' ? pull.go : pull.turn), off = cam[k] - want[k], push = (vel[k] + w * off) * dt, e = Math.exp(-w * dt); cam[k] = want[k] + (off + push) * e; vel[k] = (vel[k] - w * push) * e; }
    aim(camera, cam); const floor = height(c.x, c.z) + 1; if (c.y < floor) { c.y = floor; camera.lookAt(cam.x, cam.y, cam.z); }
    camera.updateMatrixWorld(true); sky.position.copy(c); frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    rig.aim(cam.x, cam.z - cam.d * 0.12, cam.d > 60 ? Math.max(EDGE.x, EDGE.z) + 6 : cam.d > 20 ? 30 : 18);

    // See through what hides the player or the next two spaces, but keep the building of the place they stand on. It stays that way a moment, so nothing flickers.
    const home = eye && eye.node != null ? board.nodes[eye.node].loc : null, next = shot === 'follow' && eye && eye.node != null ? ahead[eye.node] : [];
    for (const b of blockers) { if (!map && eye && (between(b, eye, c, eye.y + 0.6) || inside(b, c) || (b.hx && (!b.loc || b.loc !== home) && next.some(s => between(b, s, c, s.y - 1))))) b.until = time + 0.35; setGhost(b, time < b.until); }
    for (const p of pawns.values()) setGhost(p.veil, !map && shot === 'hero' && !!ap && p !== ap && between(p.veil, ap, c, ap.y + 0.3));
    for (const s of stars.values()) {
      const k = ease(clamp((time - s.born) * 1.6)), taken = [...pawns.values()].some(p => p.node === s.node && !p.anim); s.up += ((taken ? 1 : 0) - s.up) * (1 - Math.exp(-6 * dt)); // it moves over for whoever stands here, so it stays in the picture beside the dice
      // Seen from above it is big, leans back and never turns its thin side.
      s.turn.rotation.set(map ? -0.9 : 0, reduced ? 0 : map ? Math.sin(time * 1.7) * 0.5 : time * 1.7, 0); s.turn.scale.setScalar(0.85 * (map ? 4 : eye === target ? 1.6 : 1) * k + 0.001);
      s.turn.position.set(s.up * 3, 4.6 - s.up + (1 - k) * 6 + (reduced ? 0 : Math.sin(time * 2.2) * 0.25), -s.up);
      s.t.x = s.x + s.up * 3; s.t.z = s.z - s.up; s.t.y = s.g.position.y + (map ? 9 : 6.2 - s.up); s.beam.visible = map || (s.up < 0.2 && !(eye && between(s, eye, c, eye.y + 0.5))); // the light would wash out whoever stands in or behind it
    }

    blow(dt); land.update(time, dt); if (!reduced) for (const m of movers) m.o.update(time);
    if (!map) for (const r of residents) if (r.o.group.visible && inView(r.x, 1, r.z, 2)) r.o.update(dt);
    flyBits(COIN, dt); flyBits(PAPER, dt);
    if (steps[level].sun) { const moving = [...pawns.values()].some(p => p.anim); renderer.shadowMap.needsUpdate = ++drawn % ((map ? 6 : 2) / (moving ? 2 : 1)) === 0; } // shadows of still things do not need a new picture every time
    renderer.render(scene, camera);

    for (const t of tags) {
      const s = project(t.x, t.y, t.z); let css = 'translate3d(-999px,-999px,0)';
      if (s.on && !t.hide && (map || !t.map)) { t.w ||= t.el.offsetWidth; const x = s.x + (t.w * t.ax) / 100 + t.rx * rem; css = `translate3d(${(map ? clamp(x, 3, W - t.w - 3) : x).toFixed(1)}px,${(s.y + t.ry * rem).toFixed(1)}px,0) translateY(${t.ay}%)`; }
      if (css !== t.css) t.el.style.transform = t.css = css;
    }
    if (frameCb) frameCb();
  }

  // Get every shader ready now, also the see-through ones, so the game never stops in the middle of a move.
  const compile = async list => { list.forEach(b => setGhost(b, true)); if (list.length) await renderer.compileAsync(scene, camera); list.forEach(b => setGhost(b, false)); await renderer.compileAsync(scene, camera); };
  resize(); await compile(blockers);

  return {
    setPlayers, place, moveTo, setGear, setActive, setStars, setView, burst, resize, hero, react, showDice, hitDice, storm,
    get view() { return view; },
    focus() { free = false; follow(); },
    visitStar(loc, ms = 1700) { // glide to the star at this place and stay there until focus() or hero()
      const n = board.byKey[loc], s = stars.get(loc); target = { ...spots[n.id], node: n.id }; shot = 'star'; fade(0.18); free = false; zoom = 1; soften(); if (s && time - s.born < 0.5) s.born = time + 0.7; // a new star drops in when the camera gets there
      return pause(ms);
    },
    signUp(on) { sign = on; },
    rest(on) { calm = on; ticks = []; },
    count(id, n) { const el = pawns.get(id)?.tag, b = el?.querySelector('.cnt'); if (!el) return; if (n == null) b?.remove(); else if (b) b.textContent = n; else el.append(Object.assign(document.createElement('b'), { className: 'cnt', textContent: n })); pawns.get(id).t.w = 0; },
    pulse(node) { land.pulse(node); },
    onFrame(cb) { frameCb = cb; },
    nodeScreen(id) { const s = spots[id]; return project(s.x, s.y, s.z); },
    pawnScreen(id) { const p = pawns.get(id); return p ? project(p.x, p.y, p.z) : null; },
    // Just above the name tag, or above the head or roof while the tag is hidden.
    tagScreen(id) { const p = pawns.get(id); if (!p) return null; const s = project(p.t.x, p.t.y, p.t.z); return p.t.hide || !s.on ? s : { ...s, y: p.tag.getBoundingClientRect().top - host.getBoundingClientRect().top }; },
    async warm() { resize(); const l = [...pawns.values()]; showDice(l[0].id, [{ sides: 10 }]); await compile(l.map(p => p.veil)); clearDice(l[0]); },
    // Start high over the whole farm, look a moment, then glide down to the first player.
    open() { calmDown(); resize(); follow(); Object.assign(cam, { x: mapFit.x, y: 0, z: mapFit.z, d: mapFit.d, el: MAP_EL, az: 0 }); for (const k in vel) vel[k] = 0; pull.go = pull.turn = -2; },
    start() { if (running) return; running = true; calm = sign = settled = false; ticks = []; from = null; good = 0; last = performance.now(); resize(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); calmDown(); for (const p of pawns.values()) { finish(p); clearDice(p); } },
    _debug: { renderer, scene, camera, cam, pawns, steps, get level() { return level; } },
  };
}
