import { pickMiniName, resetMiniDecks } from './minigames.js';
import { loadImage, cropFace } from './avatar.js';
import { FAMILY } from './family.js';
import { LOOKS, guestLook, portrait } from './cast.js';
import { createLobby } from './lobby.js';
import { QUICK } from './quick/rules.js';
import { matchup, nextQuick } from './farm/core.js';
import { quickHost } from './quick/play.js';
// Jamboree Jam: party scoreboard logic. Game state lives in memory; the roster (names, looks, photos) is saved on this device.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = n => Math.floor(Math.random() * n);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches, FAST = new URLSearchParams(location.search).has('fast'); // fast is for tests: no waiting

const COLORS = ['#ff4fa3', '#ffb703', '#9b5cff', '#ff7a3d', '#2fd08a', '#2bb5ff', '#ff5266', '#e07bf0'];
const COLOR_NAMES = ['pink', 'gold', 'purple', 'orange', 'green', 'blue', 'red', 'lilac'];
// Who a guest can be: the number in cast.js and a name, grown-ups first.
const GUESTS = [[3, 'Man'], [2, 'Woman'], [7, 'Grandpa'], [6, 'Grandma'], [1, 'Girl, braids'], [4, 'Girl, glasses'], [0, 'Boy, curls'], [5, 'Boy, short hair']];
const DARK_TEXT = [false, true, false, false, true, false, false, false];
const MODES = {
  ffa: { name: 'Random 4', help: 'Four players each round. Everyone plays the same amount.' },
  '1v3': { name: '1 vs 3', help: 'Everyone takes one turn as the solo star before anyone goes twice.' },
  '2v2': { name: '2 vs 2', help: 'Teams get mixed up so every pair of players ends up facing off.' },
  '1v1': { name: 'Head to head', help: 'Two players and one quick game each round. Everyone plays the same amount.' },
  mix: { name: 'Mix', help: 'A surprise round type every round: Random 4, 1 vs 3 or 2 vs 2.' },
};
const GAMES = { // quick is built in; the others are played on a Switch
  quick: { short: 'Quick games', name: 'Quick games' },
  superstars: { short: 'Superstars', name: 'Mario Party Superstars' },
  jamboree: { short: 'Jamboree', name: 'Super Mario Party Jamboree' },
  smp: { short: 'Mario Party', name: 'Super Mario Party' },
};
const GAME_IDS = Object.keys(GAMES), SWITCH_IDS = GAME_IDS.slice(1), SWITCH_MIN = 4, TYPES = ['ffa', '1v3', '2v2'];
const ICONS = {
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  sound: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  restart: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7.6l1.3 2.8 3 .4-2.2 2.1.6 3-2.7-1.5-2.7 1.5.6-3-2.2-2.1 3-.4z"/>',
  tv: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  next: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  pen: '<path d="M2 22l1.6-6.4L13 6.2l4.8 4.8-9.4 9.4zM14.8 4.4l1.9-1.9a1.7 1.7 0 0 1 2.4 0l2.4 2.4a1.7 1.7 0 0 1 0 2.4l-1.9 1.9z"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r=".6"/><circle cx="15.5" cy="8.5" r=".6"/><circle cx="12" cy="12" r=".6"/><circle cx="8.5" cy="15.5" r=".6"/><circle cx="15.5" cy="15.5" r=".6"/>',
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const setIcon = (b, n) => { const old = b.querySelector('svg'); if (old) old.remove(); b.insertAdjacentHTML('afterbegin', svg(n)); };
$$('[data-i]').forEach(b => setIcon(b, b.dataset.i));

const app = $('#app');
const quickDeck = { rng: Math.random, deck: [], vs: {}, players: [] };
const pickMini = type => (type === '1v1' ? QUICK[S.quick = nextQuick(quickDeck)].name : pickMiniName(S.game, type));
function setMatch(m) { match.close(); S.matchup = m; S.mini = pickMini(m.type); }
function rerollMini() { if (!S.matchup || S.busy || S.winners.length) return; S.mini = pickMini(S.matchup.type); sfx.pop(); updateChrome(); banner(S.mini, MODES[S.matchup.type].name); }
const newHist = () => ({ played: {}, last: {}, soloDone: [], opp: {}, mate: {}, mix: [], rounds: 0 });
const GAME_KEY = 'jamboree.game', kept = (() => { try { return localStorage.getItem(GAME_KEY); } catch (_) { return null; } })();
const S = { phase: 'setup', play: 'farm', on: 'one', count: 0, rounds: 10, players: [], out: [], game: Object.hasOwn(GAMES, kept) ? kept : 'quick', mode: 'ffa', round: 1, matchup: null, winners: [], hist: newHist(), nextId: 1, undo: [], busy: false, sound: true, coin: null };
let stage = flatStage(), FLAT = false, farm = null; // the 3D stage takes over when it is built; until then taps on the player list just work
const labels = new Map(); // id -> { nm, sc, last }

const byId = id => S.players.find(p => p.id === id);
const color = p => COLORS[p.look];
const nameOf = p => p.name.trim() || 'Player';
// A player is a family member (who), always as themselves, or a guest who picked one of the GUESTS, with skin and hair taken from their photo if they have one.
const person = p => LOOKS[p.who] || guestLook(p.guest, p.tone || undefined);
const personKey = p => p.who || 'guest' + p.guest + JSON.stringify(p.tone);
const icons = new Map(); let drawn = false; // the player list shows first, plain colors; drawIcons() adds the pictures
function icon(p) { // round picture: their own photo, or a portrait of their 3D character
  if (p.photo) return p.photo; const k = personKey(p) + p.look;
  if (!icons.has(k) && drawn) { let u = null; try { u = portrait(person(p), 192, shadeOf(color(p))); } catch (_) { /* no 3D here: the colored dot stays */ } icons.set(k, u); }
  return icons.get(k);
}
const shadeOf = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.55 + 255 * 0.45).toString(16).padStart(2, '0')).join('');
const face = (e, p) => { const u = icon(p); if (u) { e.style.backgroundImage = `url(${u})`; e.classList.add('ph'); } return e; };
async function drawIcons() { // one at a time, so the page never freezes for long
  drawn = true; for (const p of S.players) { await sleep(0); const b = $$('#setupRoster .look')[S.players.indexOf(p)]; if (b) face(b, p); else icon(p); }
}
const ROSTER_KEY = 'jamboree.roster.v5', OLD_KEY = 'jamboree.roster.v4', OUT_KEY = 'jamboree.out.v1'; // out: people who sit out keep their picture, color and character
const plain = p => ({ name: p.name, look: p.look, who: p.who, guest: p.guest, photo: p.photo, tone: p.tone });
function saveRoster() { if (lobby?.inside()) return; try { localStorage.setItem(ROSTER_KEY, JSON.stringify(S.players.map(plain))); localStorage.setItem(OUT_KEY, JSON.stringify(S.out.map(plain))); } catch (_) { toast('Could not save the players on this device'); } }
function loadRoster() { // the last version kept the family as picture cut-outs; turn those into their 3D characters
  const read = k => { try { const a = JSON.parse(localStorage.getItem(k)); return Array.isArray(a) && a.length >= 2 && a.length <= 8 && a.every(q => q && typeof q === 'object') ? a : null; } catch (_) { return null; } };
  return read(ROSTER_KEY) || read(OLD_KEY)?.map(q => { const m = /family\/([a-z]+)/.exec(q.cut?.src || q.photo || ''); return m ? { ...q, who: m[1], photo: null } : q; });
}
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const pairKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ranked = () => S.players.slice().sort((a, b) => b.score - a.score);
function leaders() { const m = Math.max(0, ...S.players.map(p => p.score)); return m > 0 ? S.players.filter(p => p.score === m).map(p => p.id) : []; }

function freshName() { let n = S.players.length + 1; while (S.players.some(p => p.name === `Player ${n}`)) n++; return `Player ${n}`; }
const playing = who => S.players.some(p => p.who === who);
function addPlayer(f) { // f: someone from the family who is back; without it, a guest
  const used = new Set(S.players.map(p => p.look)); let look = f && !used.has(f.look) ? f.look : 0; while (used.has(look)) look++;
  let guest = look; while (S.players.some(q => !q.who && q.guest === guest)) guest = (guest + 1) % 8; // two guests start out as two different people
  const p = { id: S.nextId++, name: f?.name ?? freshName(), look, guest, who: f?.who ?? null, photo: null, tone: null, score: 0 };
  S.players.push(p); return p;
}
function adopt(p) { // a guest with a family name is that person, unless they are playing already
  const f = !p.who && FAMILY.find(q => q.name.toLowerCase() === p.name.toLowerCase() && !playing(q.who)); if (f) p.who = f.who; return !!f;
}

/* ---------- sound ---------- */
let ac = null;
function tone(f, at, dur, type = 'sine', vol = 0.15, f2 = null) {
  if (!S.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.03);
  } catch (_) { /* no audio available */ }
}
const sfx = {
  tick: () => tone(820 + Math.random() * 260, 0, 0.05, 'square', 0.045),
  pop: () => tone(480, 0, 0.1, 'sine', 0.17, 920),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.085, 0.24, 'triangle', 0.15)),
  coin: () => { for (let i = 0; i < 12; i++) tone(1300 + (i % 2) * 380, i * 0.11 + i * i * 0.004, 0.05, 'square', 0.035); },
  land: () => tone(180, 0, 0.18, 'sine', 0.24, 70),
  undo: () => tone(620, 0, 0.13, 'triangle', 0.12, 380),
};

/* ---------- fair matchups ---------- */
const H = () => S.hist;
function order(ids, chaos = 0) {
  const h = H();
  return ids.map(id => ({ id, k: (h.played[id] || 0) * 10 + (h.rounds > 0 && h.last[id] === h.rounds ? 2.5 : 0) + Math.random() * (1.5 + chaos) }))
    .sort((a, b) => a.k - b.k).map(o => o.id);
}
function genOnce(type, chaos) {
  const ids = S.players.map(p => p.id), h = H();
  if (type === '1v1') { const a = order(ids, chaos).slice(0, 2); return { type, a: [a[0]], b: [a[1]], bench: ids.filter(i => !a.includes(i)) }; }
  if (type === 'ffa') { const a = order(ids, chaos).slice(0, 4); return { type, a: shuffled(a), b: [], bench: ids.filter(i => !a.includes(i)) }; }
  if (type === '1v3') {
    h.soloDone = h.soloDone.filter(byId);
    let cands = ids.filter(i => !h.soloDone.includes(i));
    if (!cands.length) { h.soloDone = []; cands = ids; }
    const solo = order(cands, 6 + chaos)[0];
    const trio = order(ids.filter(i => i !== solo), chaos).slice(0, 3);
    return { type, a: [solo], b: shuffled(trio), bench: ids.filter(i => i !== solo && !trio.includes(i)) };
  }
  let best = null, bc = Infinity; const n = ids.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
    const four = [ids[a], ids[b], ids[c], ids[d]];
    const base = four.reduce((s, i) => s + (h.played[i] || 0) * 100 + (h.rounds > 0 && h.last[i] === h.rounds ? 20 : 0), 0);
    for (const [p, q] of [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]]) {
      const A = p.map(i => four[i]), B = q.map(i => four[i]);
      let cost = base + 4 * ((h.mate[pairKey(A[0], A[1])] || 0) + (h.mate[pairKey(B[0], B[1])] || 0)) + Math.random() * (3 + chaos * 8);
      for (const x of A) for (const y of B) cost += 6 * (h.opp[pairKey(x, y)] || 0);
      if (cost < bc) { bc = cost; best = [A, B]; }
    }
  }
  if (Math.random() < 0.5) best.reverse();
  const act = best[0].concat(best[1]);
  return { type, a: best[0], b: best[1], bench: ids.filter(i => !act.includes(i)) };
}
const sig = m => (m ? m.type + ':' + [m.a.slice().sort().join(','), m.b.slice().sort().join(',')].sort().join('|') : '');
function gen(type, avoid = '', chaos = 0) { let m; for (let i = 0; i < 14; i++) { m = genOnce(type, chaos + i); if (sig(m) !== avoid) break; } return m; }
// In Mix the app picks the round type: least-used first, a little luck, no long streaks.
function typeFor(mode, prev) {
  if (S.game === 'quick') return '1v1'; if (mode !== 'mix') return mode;
  const recent = (H().mix || []).slice(-6), c = {};
  recent.forEach(t => { c[t] = (c[t] || 0) + 1; });
  return TYPES.map(t => ({ t, k: (c[t] || 0) + Math.random() * 1.6 + (t === prev ? 0.9 : 0) })).sort((a, b) => a.k - b.k)[0].t;
}
function commitRound(m = S.matchup, mix = S.mode === 'mix') {
  const h = H(); if (!m) return;
  h.rounds++; if (mix) (h.mix = h.mix || []).push(m.type);
  for (const id of m.a.concat(m.b)) { h.played[id] = (h.played[id] || 0) + 1; h.last[id] = h.rounds; }
  if (m.type === '1v3') h.soloDone.push(m.a[0]);
  if (m.type === '2v2') {
    for (const x of m.a) for (const y of m.b) { const k = pairKey(x, y); h.opp[k] = (h.opp[k] || 0) + 1; }
    for (const t of [m.a, m.b]) { const k = pairKey(t[0], t[1]); h.mate[k] = (h.mate[k] || 0) + 1; }
  }
}

/* ---------- undo ---------- */
const snapshot = () => JSON.stringify({ phase: S.phase, players: S.players, mode: S.mode, round: S.round, matchup: S.matchup, winners: S.winners, hist: S.hist, nextId: S.nextId });
function pushUndo(snap) { S.undo.push(snap || snapshot()); if (S.undo.length > 30) S.undo.shift(); }
function undo() {
  if (S.busy || S.coin || !S.undo.length) return;
  Object.assign(S, JSON.parse(S.undo.pop()));
  sfx.undo(); sync(); saveRoster(); toast('Undone');
}

/* ---------- board layout ---------- */
const tall = matchMedia('(orientation:portrait)'); tall.addEventListener('change', () => sync());
function buildLayout() {
  const slots = {}, pads = [], anchors = [], tags = $('#tags');
  tags.textContent = '';
  const tag = (txt, cls, x, z) => { const t = el('div', 'tag ' + cls, txt); tags.append(t); anchors.push({ el: t, x, y: 0, z: z + 0.92 }); return t; };
  if (S.phase === 'setup' || !S.matchup) {
    const ids = S.players.map(p => p.id), n = ids.length, f = Math.ceil(n / 2), b = n - f, SP = 2.05, sh = b === f ? SP / 4 : 0;
    ids.forEach((id, i) => {
      slots[id] = i < f ? { x: (i - (f - 1) / 2) * SP - sh, z: 2.2, s: 1, role: 'lobby', top: false }
        : { x: (i - f - (b - 1) / 2) * SP + sh, z: -0.5, s: 1, role: 'lobby', top: true, lift: 1.15 };
    });
    return { slots, pads, anchors, el: 0.3, padX: 1.3, crown: false };
  }
  const m = S.matchup, Z = tall.matches ? 0 : 2, won = side => S.winners.length && sameSet(S.winners, side);
  if (m.type === 'ffa') {
    const sp = tall.matches ? 2.2 : 2.7; m.a.forEach((id, i) => { slots[id] = { x: (i - 1.5) * sp, z: Z, s: 1, role: 'ffa' }; }); // room for a whole name under everybody
    pads.push({ x0: -1.5 * sp - 1.2, x1: 1.5 * sp + 1.2, z: Z, color: '#ffffff', o: 0.3 });
  } else {
    const one = m.type === '1v1', xa = one ? [-2.4] : m.type === '2v2' ? [-4.9, -2.3] : [-4.9], xb = one ? [2.4] : m.type === '2v2' ? [2.3, 4.9] : [-0.3, 2.3, 4.9];
    m.a.forEach((id, i) => { slots[id] = { x: xa[i], z: Z, s: 1, role: 'a' }; });
    m.b.forEach((id, i) => { slots[id] = { x: xb[i], z: Z, s: 1, role: 'b' }; });
    pads.push({ x0: xa[0] - 1.3, x1: xa[xa.length - 1] + 1.3, z: Z, color: '#4be1d6', o: 0.5 }, { x0: xb[0] - 1.3, x1: xb[xb.length - 1] + 1.3, z: Z, color: '#ffc93c', o: 0.5 });
    const ca = (xa[0] + xa[xa.length - 1]) / 2, cb = (xb[0] + xb[xb.length - 1]) / 2;
    if (!one) tag(m.type === '2v2' ? 'Team A' : 'Solo star', 'a' + (won(m.a) ? ' won' : ''), ca, Z);
    if (!one) tag(m.type === '2v2' ? 'Team B' : 'The trio', 'b' + (won(m.b) ? ' won' : ''), cb, Z);
    const vs = el('div', 'vs', 'VS'); tags.append(vs);
    anchors.push({ el: vs, x: (xa[xa.length - 1] + xb[0]) / 2, y: 1.5, z: Z, center: true });
  }
  if (tall.matches) { // upright phone: whoever sits out stands in a second row in front, so everybody can be bigger
    const n = m.bench.length, z = 8.2; m.bench.forEach((id, i) => { slots[id] = { x: (i - (n - 1) / 2) * 1.9, z, s: 0.68, role: 'bench' }; });
    if (n) { pads.push({ x0: -n * 0.95, x1: n * 0.95, z, d: 1.9, color: '#3a2470', o: 0.45 }); tag('Sitting out', 'bench', 0, z - 0.3); }
    return { slots, pads, anchors, el: 0.56, padX: 0.6, crown: true };
  }
  const sides = { '-1': [], 1: [] };
  m.bench.forEach((id, i) => { const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), x = side * (6.3 + (m.bench.length > 2 ? 2.15 : 1.75) * k); slots[id] = { x, z: 1.5, s: 0.68, role: 'bench' }; sides[side].push(x); });
  for (const s of [-1, 1]) if (sides[s].length) {
    const lo = Math.min(...sides[s]), hi = Math.max(...sides[s]);
    pads.push({ x0: lo - 0.95, x1: hi + 0.95, z: 1.5, d: 1.9, color: '#3a2470', o: 0.45 });
    tag('Sitting out', 'bench', (lo + hi) / 2, 1.5 - 0.3);
  }
  return { slots, pads, anchors, el: 0.2, padX: 1.2, crown: true };
}

function ensureLabels() {
  const box = $('#labels');
  for (const [id, l] of labels) if (!byId(id)) { l.nm.remove(); l.sc.remove(); labels.delete(id); }
  for (const p of S.players) if (!labels.has(p.id)) {
    const nm = el('button', 'nm'); nm.type = 'button'; nm.append(el('i'), el('span'));
    nm.addEventListener('click', () => tap(p.id));
    const sc = el('div', 'sc'); nm.style.transform = sc.style.transform = 'translate(-99rem)'; // out of sight until the 3D puts them in place
    box.append(nm, sc); labels.set(p.id, { nm, sc, last: null });
  }
}
function updateLabels() {
  const lead = leaders(), m = S.matchup;
  for (const p of S.players) {
    const l = labels.get(p.id); if (!l) continue;
    const bench = S.phase === 'play' && m && m.bench.includes(p.id), win = S.winners.includes(p.id);
    l.nm.lastChild.textContent = nameOf(p);
    l.nm.className = 'nm' + (bench ? ' bench' : '') + (win ? ' win' : '');
    l.nm.style.setProperty('--c', color(p));
    l.nm.setAttribute('aria-label', `${nameOf(p)}, ${p.score} point${p.score === 1 ? '' : 's'}${bench ? ', sitting out' : ''}`);
    l.sc.style.setProperty('--c', color(p)); l.sc.style.setProperty('--t', DARK_TEXT[p.look] ? '#24103f' : '#fff');
    l.sc.className = 'sc' + (bench ? ' bench' : '') + (lead.includes(p.id) ? ' lead' : '');
    if (l.last !== p.score) { l.sc.textContent = p.score; if (l.last != null && !REDUCED) { void l.sc.offsetWidth; l.sc.classList.add('bump'); } l.last = p.score; }
  }
}

function renderFlat() {
  const f = $('#flat'), lead = leaders(); f.textContent = '';
  const card = id => {
    const p = byId(id), b = el('button', 'fc' + (S.winners.includes(id) ? ' win' : '') + (lead.includes(id) ? ' lead' : ''));
    b.type = 'button'; b.dataset.id = id; b.style.setProperty('--c', color(p)); b.style.setProperty('--t', DARK_TEXT[p.look] ? '#24103f' : '#fff');
    b.append(face(el('span', 'fa', icon(p) ? '' : nameOf(p).slice(0, 1).toUpperCase()), p), el('span', 'fn', nameOf(p)));
    if (S.phase === 'play') b.append(el('span', 'fs', p.score));
    b.addEventListener('click', () => tap(id)); return b;
  };
  const group = (title, ids, cls) => { const g = el('div', 'fg ' + cls), r = el('div', 'fr'); ids.forEach(i => r.append(card(i))); g.append(el('div', 'ft', title), r); return g; };
  if (S.phase === 'setup' || !S.matchup) { f.append(group("Tonight's players", S.players.map(p => p.id), 'lobby')); return; }
  const m = S.matchup, row = el('div', 'frow');
  if (m.type === 'ffa') row.append(group('Free-for-all', m.a, ''));
  else { const names = { '2v2': ['Team A', 'Team B'], '1v3': ['Solo star', 'The trio'], '1v1': ['', ''] }[m.type]; row.append(group(names[0], m.a, 'a'), el('div', 'fvs', 'VS'), group(names[1], m.b, 'b')); }
  f.append(row); if (m.bench.length) f.append(group('Sitting out', m.bench, 'bench'));
}

function hintText() {
  if (S.phase === 'setup' || !S.matchup) return "Who's playing tonight?";
  const m = S.matchup, h = H(), w = S.winners;
  if (w.length) {
    if (m.type === 'ffa' || m.type === '1v1') return `${nameOf(byId(w[0]))} wins this round`;
    if (m.type === '2v2') return `${sameSet(w, m.a) ? 'Team A' : 'Team B'} wins this round`;
    return sameSet(w, m.a) ? `${nameOf(byId(m.a[0]))} beats the trio` : 'The trio wins this round';
  }
  if (m.type === 'ffa') return 'Tap whoever wins'; if (m.type === '1v1') return 'Press Play when you are both ready';
  if (m.type === '1v3') return `Solo turn ${h.soloDone.filter(byId).length + 1} of ${S.players.length} · tap the winning side`;
  const n = S.players.length, seen = new Set(Object.keys(h.opp).filter(k => k.split('-').every(i => byId(+i))));
  for (const x of m.a) for (const y of m.b) seen.add(pairKey(x, y));
  return `Face-offs ${seen.size} of ${(n * (n - 1)) / 2} · tap the winning team`;
}
function updateChrome() {
  if (S.phase !== 'farm') { $('#roundChip').textContent = `Round ${S.round}`; $('#hint').textContent = hintText(); }
  const isFarm = S.play === 'farm';
  $$('#setupPlay button').forEach(b => { const on = b.dataset.play === S.play; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $$('#setupRounds button').forEach(b => { const on = +b.dataset.rounds === S.rounds; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const room = lobby?.inside(), may = !room || lobby.net.leads(), quick = S.game === 'quick';
  const here = S.players.length, want = room ? Math.max(S.count, here) : here; // in a room the leader says how many to wait for
  $('#rowCount').hidden = S.on === 'phones' && !room; $('#btnCount').disabled = !may; $('#countText').textContent = room && want > here ? `${here} of ${want} players are in` : `${here} player${here === 1 ? '' : 's'}`;
  $('#rowRounds').hidden = !isFarm; $('#setupPlay').parentNode.hidden = S.on === 'phones';
  $$('#setupOn button').forEach(b => { const on = b.dataset.on === S.on; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#btnStart').lastChild.textContent = isFarm ? 'Start the game' : 'Start the party'; $('#btnStart').hidden = S.on === 'phones' && !(room && may); $('#btnStart').disabled = S.players.length < 2;
  $('#modeHelp').textContent = S.on === 'phones' && !room ? 'Everybody opens this page and plays from their own phone.' : room && here < 2 ? 'Tap Invite, so the others can scan the code.' : room && want > here ? `Waiting for ${want - here} more. Tap Invite to show the code.` : !may ? `${lobby.leader()} starts the game` : isFarm ? `Roll around the farm for stars. A ${quick ? 'quick match-up' : 'mini-game'} ends every round.` : MODES[quick ? '1v1' : S.mode].help;
  $$('#setupGames [data-game]').forEach(b => { const on = b.dataset.game === S.game; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.disabled = !may; });
  $$('#setupRounds button').forEach(b => { b.disabled = !may; }); $('#gameDice').hidden = quick || !may; $('#setupGames').parentNode.hidden = S.on === 'phones' && !room; if (S.on === 'phones' && !room) $('#rowRounds').hidden = true;
  const toPlay = S.phase === 'play' && S.matchup?.type === '1v1' && !S.winners.length; $('#btnMatch').hidden = !toPlay; $('#btnMatch').disabled = S.busy || !$('#qOver').hidden; $('#btnNext').classList.toggle('primary', !toPlay);
  const mc = $('#miniChip'); if (mc) { mc.textContent = S.mini || ''; mc.hidden = !(S.phase === 'play' && S.mini); }
  const gc = $('#gameChip'); gc.textContent = GAMES[S.game].short; gc.setAttribute('aria-label', `Game: ${GAMES[S.game].name}. Tap to change`);
  $('#btnShuffle').disabled = S.busy || S.winners.length > 0;
  $('#btnUndo').disabled = S.busy || !S.undo.length;
  $('#btnNext').disabled = S.busy;
  const tied = leaders().length > 1; $('#btnCoin').classList.toggle('tied', tied); $('#coinTxt').textContent = tied ? 'Tie! Flip' : 'Tie? Flip';
}

function sync() {
  app.dataset.phase = S.phase; app.dataset.n = S.players.length;
  ensureLabels();
  const max = Math.max(5, ...S.players.map(p => p.score)), hs = {};
  S.players.forEach(p => { hs[p.id] = 0.45 + (1.15 * p.score) / max; });
  stage.setPlayers(S.players.map(p => ({ id: p.id, color: color(p), key: personKey(p), person: person(p), nameEl: labels.get(p.id).nm, scoreEl: labels.get(p.id).sc })));
  if (S.phase !== 'play' && $('#qOver').hidden === false) match.close();
  const manyB = S.matchup && S.matchup.bench.length > 2; app.style.setProperty('--bw', manyB ? 2.08 : 2.5); app.style.setProperty('--bf', manyB ? '.6rem' : '.7rem');
  stage.setLayout(buildLayout());
  stage.setScores(hs, S.phase === 'play' ? leaders() : []);
  stage.setWinners(S.winners);
  updateLabels(); updateChrome();
  if (FLAT) renderFlat();
}

/* ---------- round flow ---------- */
let drawTok = 0;
async function draw(steps, title) {
  const tok = ++drawTok;
  if (!REDUCED) {
    S.busy = true; updateChrome();
    const ids = S.players.map(p => p.id); let delay = 55;
    for (let i = 0; i < steps; i++) {
      const id = ids[rnd(ids.length)]; stage.pulse(id); flash(id); sfx.tick();
      await sleep(delay); if (tok !== drawTok) return; delay *= 1.22;
    }
    S.busy = false;
  }
  sync(); sfx.land();
  if (title) banner(S.mini || title, `${GAMES[S.game].short} · ${MODES[S.matchup.type].name}`);
}
function flash(id) { const l = labels.get(id); if (!l) return; l.nm.classList.remove('flash'); void l.nm.offsetWidth; l.nm.classList.add('flash'); }
function banner(big, small) {
  const b = $('#banner'); b.textContent = big; b.append(el('small', '', small));
  b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
}
let toastT = 0;
function toast(msg) { if (S.phase === 'farm' && farm) { farm.toast(msg); return; } const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }

function award(ids, n) { ids.forEach(id => { const p = byId(id); if (p) p.score = Math.max(0, p.score + n); }); }

const fair = {
  m: null,
  pick(type) { const m = gen(type || 'ffa', sig(fair.m), type ? 8 : 0); fair.m = m; return m; },
  commit(m) { commitRound(m, true); },
};
const farmApi = {
  $, el, sfx, tone, reduced: REDUCED, fair,
  phase: () => S.phase,
  game: () => GAMES[S.game],
  mini: type => pickMiniName(S.game, type),
  nextGame: () => { S.game = SWITCH_IDS[(SWITCH_IDS.indexOf(S.game) + 1) % SWITCH_IDS.length]; updateChrome(); }, // for this mini-game and the next, not a new setting
  status(round, hint) { if (round != null) $('#roundChip').textContent = round; if (hint != null) $('#hint').textContent = hint; },
  newGame: () => $('#dlgNew').showModal(),
  flat: () => FLAT, leader: () => lobby.leader(),
};
// The farm is built in small steps while the family picks names, so Start is quick.
let farmJob = null;
const getFarm = () => (farmJob ||= import('./farm/ui.js?v=56').then(m => m.createFarm(farmApi)).then(f => (farm = f)).catch(err => { farmJob = null; throw err; }));
const loading = on => { $('#fLoad').hidden = !on; $('#btnNew').disabled = on; }; // the sign covers the buttons, but a keyboard could still reach New game
async function startFarm(room, own) { // room: everybody on their own phone, with the seed they all share. own = this phone in that room
  farm?.stop(); // the old game must not ask or answer anything once the numbers start again
  S.players.forEach(p => { p.name = nameOf(p); p.score = 0; });
  Object.assign(S, { phase: 'farm', round: 1, hist: newHist(), winners: [], undo: [], matchup: null, busy: false });
  fair.m = null; resetMiniDecks();
  app.dataset.phase = 'farm'; wakeLock(); sfx.pop(); updateChrome(); loading(true);
  try {
    await sleep(60); // let the loading sign show first
    await Promise.all([getFarm(), drawIcons()]); if (S.phase !== 'farm') return;
    await farm.start({ players: S.players.map(p => ({ id: p.id, name: p.name, color: color(p), icon: icon(p), person: person(p) })), rounds: S.rounds, mini: S.game === 'quick' || S.players.length < SWITCH_MIN ? 'quick' : 'mario', seed: room?.seed, room: room && lobby.net });
    if (watcher(own)) toast('You are watching. To play the next game, ask the leader for New game, then Change setup.');
  } catch (err) {
    console.warn('Farm board unavailable:', err && err.message);
    S.phase = 'setup'; if (!room) S.play = 'score'; sync(); toast(room ? 'The farm could not load. Refresh the page to try again.' : 'The farm board could not load here, so this is scoreboard only');
  }
  loading(false);
}
let asked = -1e9;
function startGame() {
  if (lobby.inside() && S.game !== 'quick' && S.players.length < SWITCH_MIN) { setGame('quick', true); toast(`Mario Party needs ${SWITCH_MIN} players. Tap Start for Quick games.`); return; }
  if (lobby.inside()) { if (performance.now() - asked > 3000) { asked = performance.now(); lobby.net.send({ t: 'start' }); } return; } // every phone starts when the room says so; a double tap must not start two games
  if (S.play === 'farm') { startFarm(); return; }
  S.players.forEach(p => { p.name = nameOf(p); p.score = 0; });
  resetMiniDecks();
  Object.assign(S, { phase: 'play', round: 1, hist: newHist(), winners: [], undo: [], matchup: null });
  setMatch(gen(typeFor(S.mode)));
  app.dataset.phase = 'play';
  wakeLock(); sfx.pop();
  draw(9, GAMES[S.game].short);
}
function nextRound(mode) {
  if (S.busy || S.coin || S.phase !== 'play') return;
  pushUndo(); commitRound();
  const prev = sig(S.matchup);
  if (mode) S.mode = mode;
  S.round++; S.winners = [];
  setMatch(gen(typeFor(S.mode, S.matchup.type), prev));
  draw(9, `Round ${S.round}`);
}
function reshuffle() {
  if (S.busy || S.coin || S.phase !== 'play' || S.winners.length) return;
  pushUndo();
  setMatch(gen(S.matchup.type, sig(S.matchup), 10));
  draw(5);
}
function tap(id) {
  const p = byId(id); if (!p || S.coin) return;
  if (S.phase !== 'play') { stage.pulse(id); sfx.pop(); return; }
  if (S.busy) return;
  const m = S.matchup;
  if (m.bench.includes(id)) { stage.pulse(id); toast(`${nameOf(p)} is sitting out this round`); return; }
  const side = m.type === 'ffa' ? [id] : m.a.includes(id) ? m.a : m.b;
  pushUndo();
  const same = sameSet(S.winners, side);
  award(S.winners, -1);
  if (same) { S.winners = []; sfx.undo(); } else { S.winners = side.slice(); award(side, 1); sfx.win(); }
  sync();
  if (!same) stage.celebrate(side);
}

/* ---------- players ---------- */
const watcher = own => (own?.watch && !/^TV( \d)?$/.test(own.name) ? own.name : null); // somebody who came during a game, not a TV
const mayEdit = p => !lobby.inside() || lobby.net.owns(p.id) || lobby.net.leads();
const tell = p => { // the room decides: a name somebody else has comes back as it was
  if (!lobby.inside()) return; const same = q => q !== p && nameOf(q).toLowerCase() === nameOf(p).toLowerCase(); if (S.players.some(same)) toast(`${nameOf(p)} is taken`); lobby.again(); lobby.net.send({ t: 'seat', do: 'edit', id: p.id, name: nameOf(p), who: p.who, guest: p.guest, look: p.look }); };
function rosterRow(p, inGame) {
  const row = el('div', 'prow'), room = lobby.inside(), away = room && lobby.net.away(p.id); row.style.setProperty('--c', color(p)); if (away) row.classList.add('away');
  const look = el('button', 'look'); look.type = 'button';
  const label = () => { // a guest's picture carries a pencil and opens the characters
    look.innerHTML = p.who ? '' : svg('pen'); look.title = p.who ? `Change color (now ${COLOR_NAMES[p.look]})` : 'Pick a character'; look.setAttribute('aria-label', p.who ? `Change color for ${nameOf(p)}, now ${COLOR_NAMES[p.look]}` : `Pick a character for ${nameOf(p)}`);
  };
  label();
  look.disabled = !mayEdit(p);
  look.addEventListener('click', () => {
    if (!p.who) { openLook(p); return; }
    const used = new Set(S.players.filter(q => q !== p).map(q => q.look)); let n = p.look;
    for (let i = 0; i < 8; i++) { n = (n + 1) % 8; if (!used.has(n)) break; }
    if (n === p.look || used.has(n)) { toast('All 8 colors are taken'); return; }
    p.look = n; tell(p); sfx.pop(); renderRosters(); sync(); stage.pulse(p.id);
  });
  face(look, p);
  const cam = el('button', 'cam'); cam.type = 'button'; cam.innerHTML = svg('camera');
  cam.title = p.photo ? 'Change face' : 'Add a face'; cam.setAttribute('aria-label', `${p.photo ? 'Change' : 'Add'} face for ${nameOf(p)}`);
  cam.addEventListener('click', () => openFace(p));
  const inp = el('input'); inp.type = 'text'; inp.value = p.name; inp.maxLength = 10; inp.autocomplete = 'off'; inp.spellcheck = false; inp.enterKeyHint = 'done';
  inp.setAttribute('aria-label', away ? 'Player name, away' : 'Player name'); inp.readOnly = !mayEdit(p);
  inp.addEventListener('input', () => { p.name = inp.value; updateLabels(); if (FLAT) renderFlat(); });
  inp.addEventListener('blur', () => { if (inp.readOnly) return; p.name = inp.value.trim() || freshName(); inp.value = p.name; if (adopt(p)) { face(look, p); $(`.addp[data-who=${p.who}]`)?.remove(); } label(); tell(p); saveRoster(); sync(); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  row.append(look, ...(room ? [] : [cam]), inp); // pictures never leave the phone they were taken on
  if (inGame) {
    const pts = el('div', 'pts'), val = el('b', '', p.score), mk = (ic, d, lab) => {
      const b = el('button'); b.type = 'button'; b.innerHTML = svg(ic); b.setAttribute('aria-label', `${lab} for ${nameOf(p)}`);
      b.addEventListener('click', () => { award([p.id], d); val.textContent = p.score; sfx.tick(); sync(); }); return b;
    };
    pts.append(mk('minus', -1, 'Take away a point'), val, mk('plus', 1, 'Add a point')); row.append(pts);
  }
  const rm = el('button', 'rm'); rm.type = 'button'; rm.innerHTML = svg('x'); rm.setAttribute('aria-label', `Remove ${nameOf(p)}`);
  const least = S.game === 'quick' ? 2 : SWITCH_MIN; rm.disabled = !room && S.players.length <= least; rm.title = rm.disabled ? (least > 2 ? `Mario Party needs ${SWITCH_MIN} players. Quick games can be played by 2.` : 'At least 2 players are needed') : 'Remove player';
  rm.addEventListener('click', () => { if (!room) { removePlayer(p); return; } const all = lobby.net.room?.players || [], by = all.find(q => q.id === p.id)?.by; if (by === lobby.net.me || by == null || all.filter(q => q.by === by).length > 1) lobby.net.send({ t: 'seat', do: 'drop', id: p.id }); else lobby.kick(by, nameOf(p)); });
  if (mayEdit(p)) row.append(rm);
  return row;
}
function renderRosters() {
  const inGame = S.phase === 'play', box = inGame ? $('#dlgRoster') : $('#setupRoster');
  saveRoster();
  $('#setupRoster').textContent = ''; $('#dlgRoster').textContent = '';
  S.players.forEach(p => box.append(rosterRow(p, inGame)));
  if (lobby.inside()) { if (S.players.length < 8) { const a = el('button', 'addp'); a.type = 'button'; a.innerHTML = svg('plus'); const own = watcher(lobby.net.room?.members.find(m => m.id === lobby.net.me)); a.append(own ? `Play as ${own}` : 'Add somebody here'); if (!own) a.title = 'For somebody without a phone: they play on yours'; a.addEventListener('click', () => { sfx.pop(); lobby.net.send({ t: 'seat', do: 'add', name: own || freshName() }); }); box.append(a); } }
  else if (inGame && S.players.length < 8) for (const f of [...FAMILY.filter(q => !playing(q.who)).slice(0, 7 - S.players.length), null]) { // family who sat out get a button of their own, as far as the 8 places reach
    const a = el('button', 'addp'); a.type = 'button'; a.innerHTML = svg('plus'); a.append(`Add ${f ? f.name : 'player'}`); if (f) a.dataset.who = f.who;
    a.addEventListener('click', () => {
      const p = addPlayer(f);
      if (inGame) { const h = H(); h.played[p.id] = Math.min(...S.players.filter(q => q !== p).map(q => h.played[q.id] || 0)); S.matchup.bench.push(p.id); }
      sfx.pop(); renderRosters(); sync();
      if (!f) $$('input', box).at(-1).select();
    });
    box.append(a);
  }
}
function removePlayer(p) {
  S.players = S.players.filter(q => q !== p); if (S.phase === 'setup') S.out = [...S.out, p].slice(-12);
  if (S.phase === 'play') {
    const m = S.matchup;
    if (m.bench.includes(p.id)) m.bench = m.bench.filter(i => i !== p.id);
    else { award(S.winners.filter(i => i !== p.id), -1); S.winners = []; setMatch(gen(m.type)); }
  }
  sfx.undo(); renderRosters(); sync();
}

/* ---------- how many are playing, and who ---------- */
const countBtns = [2, 3, 4, 5, 6, 7, 8].map(n => { const b = el('button', '', n); b.type = 'button'; b.addEventListener('click', () => { sfx.pop(); CT.n = n; showCount(); }); return b; });
const CT = { n: 0, all: [], on: new Set() }; $('#countNums').append(...countBtns); // all: everybody who could play; on: who does
function openCount() {
  const room = lobby.inside(); CT.n = room ? Math.max(2, S.count, S.players.length) : S.players.length; CT.on = new Set(room ? [] : S.players); CT.all = room ? [] : [...S.players, ...S.out.filter(p => !p.who || !playing(p.who))];
  if (!room) for (const f of FAMILY) if (!CT.all.some(p => p.who === f.who)) CT.all.push({ ...f, away: f, guest: 0, photo: null });
  drawn = true; showCount(); $('#dlgCount').showModal();
}
function showCount() {
  const room = lobby.inside(), more = CT.n - CT.on.size, say = $('#countSay'), here = S.players.length;
  countBtns.forEach((b, i) => { b.setAttribute('aria-pressed', i + 2 === CT.n); b.disabled = room && i + 2 < here; });
  say.textContent = room ? (CT.n > here ? `${here} of ${CT.n} are in. Waiting for ${CT.n - here} more.` : 'Everybody is in!') : more < 0 ? `Tap ${-more === 1 ? 'the one' : `the ${-more}`} sitting out` : more > 0 ? `Tap ${more} more` : 'All set!';
  $('#countDone').disabled = !room && more !== 0; $('#countNote').textContent = CT.n < SWITCH_MIN ? `Mario Party needs ${SWITCH_MIN} players or more.` : '';
  $('#countWho').hidden = room; if (room) return;
  const tile = (name, on, press) => { const b = el('button', 'gpick'), pic = el('span', 'gpic'); b.type = 'button'; b.append(pic, name); if (on != null) b.setAttribute('aria-pressed', on); b.addEventListener('click', () => { sfx.pop(); press(); showCount(); }); return [b, pic]; };
  const flip = p => { const even = CT.on.size === CT.n; if (!CT.on.delete(p)) CT.on.add(p); if (even) CT.n = Math.min(8, Math.max(2, CT.on.size)); }; // nobody picked a number first, so it follows the faces
  const tiles = CT.all.map(p => { const [b, pic] = tile(nameOf(p), CT.on.has(p), () => flip(p)); face(pic, p); return b; });
  if (CT.all.length < 16) { const [b, pic] = tile('Somebody else', null, () => { let n = CT.all.length + 1; while (CT.all.some(q => q.name === `Player ${n}`)) n++; const first = taken => [0, 1, 2, 3, 4, 5, 6, 7].find(i => !CT.all.some(q => taken(q) === i)) ?? 0, look = first(q => q.look), p = { name: `Player ${n}`, look, guest: CT.all.some(q => !q.who && q.guest === look) ? first(q => (q.who ? -1 : q.guest)) : look, photo: null, isNew: true }; CT.all.push(p); flip(p); }); pic.innerHTML = svg('plus'); tiles.push(b); }
  $('#countWho').replaceChildren(...tiles);
}
$('#btnCount').addEventListener('click', () => { sfx.pop(); openCount(); });
$('#countDone').addEventListener('click', () => {
  $('#dlgCount').close(); if (lobby.inside()) { lobby.net.send({ t: 'set', count: CT.n }); return; }
  const now = S.players; S.out = CT.all.filter(p => !CT.on.has(p) && !p.away && !p.isNew).slice(-12); S.players = now.filter(p => CT.on.has(p));
  for (const p of CT.all) if (CT.on.has(p) && !now.includes(p)) {
    if (p.away) { addPlayer(p.away); continue; }
    const q = addPlayer(), free = (k, all = S.players) => !all.some(r => r !== q && r[k] === p[k]); if (free('look')) q.look = p.look; if (p.who || free('guest', S.players.filter(r => !r.who))) q.guest = p.guest; // the same person as on the tile
    if (!p.isNew) Object.assign(q, { name: p.name, who: p.who, photo: p.photo, tone: p.tone });
  }
  const guest = CT.all.some(p => p.isNew && CT.on.has(p));
  if (S.players.length < SWITCH_MIN && S.game !== 'quick') { setGame('quick', true); toast(`Quick games, because Mario Party needs ${SWITCH_MIN}`); }
  renderRosters(); drawIcons(); sync(); if (guest) $$('#setupRoster input').at(-1).select(); // ready to type their name
});

/* ---------- character picker for guests ---------- */
function openLook(p) {
  const taken = new Set(S.players.filter(q => q !== p).map(q => q.look));
  const button = (cls, key, v, name) => { const b = el('button', cls); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.addEventListener('click', () => { p[key] = v; tell(p); sfx.pop(); renderRosters(); sync(); stage.pulse(p.id); show(); }); return b; };
  const people = GUESTS.map(([g, name]) => { const b = button('gpick', 'guest', g, name); b.append(el('span', 'gpic'), name); return b; });
  const colors = COLORS.map((c, i) => { const b = button('gcol', 'look', i, COLOR_NAMES[i] + (taken.has(i) ? ', taken' : '')); b.style.setProperty('--c', c); b.disabled = taken.has(i); return b; });
  const show = async () => { // the pictures come one at a time, so the page never freezes for long
    people.forEach((b, i) => b.setAttribute('aria-pressed', GUESTS[i][0] === p.guest)); colors.forEach((b, i) => b.setAttribute('aria-pressed', i === p.look));
    for (const [i, b] of people.entries()) { await sleep(0); face(b.firstChild, { ...p, guest: GUESTS[i][0], photo: null }); }
  };
  drawn = true; $('#dlgLookT').textContent = `Pick ${nameOf(p)}'s character`; $('#lookWho').replaceChildren(...people); $('#lookColor').replaceChildren(...colors); $('#lookColor').hidden = taken.size > 6; // nothing to choose with 8 players
  $('#dlgLook').onclose = () => $$('.prow .look')[S.players.indexOf(p)]?.focus(); // the row was drawn again meanwhile
  $('#dlgLook').showModal(); show();
}

/* ---------- face picker: one family picture, tap each player's face ---------- */
// The picture stays loaded (in memory only) so the next player's face can be picked from the same photo.
const FP = { img: null, p: null, cx: 0, cy: 0, scale: 1, picked: false };
const fpR = () => +$('#faceSize').value * Math.min(FP.img.naturalWidth, FP.img.naturalHeight);
function openFace(p) {
  FP.p = p; FP.picked = false; $('#dlgFaceT').textContent = `Pick ${nameOf(p)}'s face`; faceClear.hidden = !p.photo;
  $('#dlgFace').showModal(); drawFace();
}
function drawFace() {
  const cv = $('#faceCv'), img = FP.img, has = !!img;
  cv.hidden = !has; $('#faceEmpty').hidden = has; $('#faceUse').disabled = !FP.picked;
  $('#faceFileBtn').firstChild.textContent = has ? 'Other picture' : 'Choose picture';
  if (!has) return;
  const box = $('#facePick'), dlg = $('#dlgFace .dlg'); cv.style.height = '0px';
  const maxW = box.clientWidth || 600, maxH = Math.max(140, innerHeight * 0.92 - (dlg.offsetHeight - box.offsetHeight) - 8);
  FP.scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
  const w = Math.round(img.naturalWidth * FP.scale), h = Math.round(img.naturalHeight * FP.scale), dpr = devicePixelRatio || 1;
  cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr * FP.scale, 0, 0, dpr * FP.scale, 0, 0);
  ctx.drawImage(img, 0, 0);
  if (!FP.picked) return;
  const r = fpR();
  ctx.fillStyle = 'rgba(52,26,8,.55)'; ctx.beginPath(); ctx.rect(0, 0, img.naturalWidth, img.naturalHeight); ctx.arc(FP.cx, FP.cy, r, 0, Math.PI * 2, true); ctx.fill();
  ctx.lineWidth = 3 / FP.scale; ctx.strokeStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(FP.cx, FP.cy, r, 0, Math.PI * 2); ctx.stroke();
}
function facePoint(e) {
  if (!FP.img) return;
  const b = $('#faceCv').getBoundingClientRect();
  FP.cx = (e.clientX - b.left) / FP.scale; FP.cy = (e.clientY - b.top) / FP.scale; FP.picked = true; drawFace();
}
$('#faceCv').addEventListener('pointerdown', e => { e.currentTarget.setPointerCapture(e.pointerId); facePoint(e); });
$('#faceCv').addEventListener('pointermove', e => { if (e.buttons) facePoint(e); });
$('#faceSize').addEventListener('input', drawFace);
$('#faceFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { FP.img = await loadImage(URL.createObjectURL(f)); FP.picked = false; drawFace(); }
  catch (err) { toast(err.message || 'Could not use that picture'); }
});
$('#faceUse').addEventListener('click', () => {
  const p = FP.p; if (!p || !FP.img || !FP.picked) return;
  setFace(p, cropFace(FP.img, FP.cx, FP.cy, fpR()));
});
function setFace(p, o) { Object.assign(p, o); $('#dlgFace').close(); sfx.pop(); renderRosters(); sync(); stage.pulse(p.id); }
const faceClear = el('button', 'btn', 'Remove picture'); faceClear.type = 'button'; $('#faceFileBtn').before(faceClear);
faceClear.addEventListener('click', () => setFace(FP.p, { photo: null, tone: null }));

/* ---------- coin flip ---------- */
function openCoin(pair) {
  if (S.busy || S.phase !== 'play' || S.coin) return;
  const ls = leaders(), pick = pair || (ls.length > 1 ? ls : ranked().map(p => p.id));
  S.coin = { h: pick[0], t: pick[1], flipping: false, result: null, awarded: false };
  for (const s of [$('#coinH'), $('#coinT')]) { s.textContent = ''; S.players.forEach(p => { const o = el('option', '', nameOf(p)); o.value = p.id; s.append(o); }); }
  app.classList.add('coin'); stage.showCoin(); renderCoin();
}
function renderCoin() {
  const c = S.coin; if (!c) return;
  $('#coinH').value = c.h; $('#coinT').value = c.t;
  $('#coinH').disabled = $('#coinT').disabled = c.flipping;
  const w = c.result ? byId(c.result === 'h' ? c.h : c.t) : null;
  $('#coinMsg').textContent = c.flipping ? 'Flipping…' : w ? `${c.result === 'h' ? 'Heads' : 'Tails'}! ${nameOf(w)} wins the flip` : 'Pick who is heads and who is tails';
  $('#coinFlipTxt').textContent = c.result ? 'Flip again' : 'Flip the coin';
  $('#coinFlip').disabled = c.flipping; $('#coinClose').disabled = c.flipping;
  const a = $('#coinAward'); a.hidden = !w; a.disabled = c.awarded;
  if (w) a.textContent = c.awarded ? 'Point added' : `+1 to ${nameOf(w)}`;
}
async function flipCoin() {
  const c = S.coin; if (!c || c.flipping) return;
  c.flipping = true; c.result = null; c.awarded = false; renderCoin(); sfx.coin();
  const heads = Math.random() < 0.5;
  await stage.flipCoin(heads);
  if (S.coin !== c) return;
  c.flipping = false; c.result = heads ? 'h' : 't'; sfx.win(); renderCoin();
}
function closeCoin() { if (!S.coin || S.coin.flipping) return; S.coin = null; app.classList.remove('coin'); stage.hideCoin(); sync(); }
function coinPick(which, id) {
  const c = S.coin, other = which === 'h' ? 't' : 'h'; c[which] = id;
  if (c[other] === id) c[other] = S.players.find(p => p.id !== id).id;
  c.result = null; c.awarded = false; renderCoin();
}

/* ---------- dialogs ---------- */
let dlgSnap = null;
function openPlayers() { if (S.busy || S.coin) return; dlgSnap = snapshot(); renderRosters(); $('#dlgPlayers').showModal(); }
$('#dlgPlayers').addEventListener('close', () => { if (dlgSnap && dlgSnap !== snapshot()) pushUndo(dlgSnap); dlgSnap = null; sync(); });
function openResults() {
  if (S.phase === 'farm') {
    if (!farm || !farm.game) return;
    farm.fillStandings($('#rankList')); $('#dlgResultsT').textContent = 'Standings: stars, then coins'; $('#resFlip').hidden = true;
    $('#dlgResults').showModal(); return;
  }
  if (S.busy || S.coin) return;
  const list = $('#rankList'), ls = leaders(), rk = ranked(); list.textContent = '';
  list.style.gridTemplateRows = `repeat(${Math.ceil(rk.length / 2)}, auto)`;
  let place = 0, prev = null;
  rk.forEach((p, i) => {
    if (p.score !== prev) { place = i + 1; prev = p.score; }
    const li = el('li', ls.includes(p.id) ? 'first' : ''), dot = face(el('span', 'dot'), p); dot.style.setProperty('--c', color(p));
    li.append(el('span', 'pl', place), dot, el('span', 'rn', nameOf(p)), el('span', 'rp', p.score)); list.append(li);
  });
  $('#dlgResultsT').textContent = !ls.length ? 'No points yet' : ls.length === 1 ? `${nameOf(byId(ls[0]))} is in the lead` : "It's a tie at the top";
  $('#resFlip').hidden = ls.length < 2;
  $('#dlgResults').showModal();
  if (ls.length === 1) { stage.celebrate(ls); sfx.win(); }
}
$$('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
$('#resFlip').addEventListener('click', () => { $('#dlgResults').close(); openCoin(leaders()); });
$('#resNew').addEventListener('click', () => { $('#dlgResults').close(); $('#dlgNew').showModal(); });
$('#newSame').addEventListener('click', () => { $('#dlgNew').close(); startGame(); });
$('#newPlayers').addEventListener('click', () => { $('#dlgNew').close(); if (lobby.inside()) lobby.net.send({ t: 'lobby' }); else toSetup(); });
function toSetup() {
  drawTok++; if (farm) farm.stop(); match.close(); loading(false);
  S.players.forEach(p => { p.score = 0; });
  Object.assign(S, { phase: 'setup', matchup: null, winners: [], undo: [], busy: false, hist: newHist(), round: 1 });
  renderRosters(); sync();
}
let onSure = null;
function sure(title, text, yes, f) { $('#dlgSureT').textContent = title; $('#sureText').textContent = text; $('#sureYes').textContent = yes; onSure = f; $('#dlgSure').showModal(); }
$('#sureYes').addEventListener('click', () => { $('#dlgSure').close(); onSure?.(); });

/* ---------- a quick match on the scoreboard ---------- */
const match = quickHost({
  box: $('#qOver'), el, sfx, tone, reduced: REDUCED, fast: FAST, wait: ms => sleep(FAST ? Math.min(ms, 20) : ms), room: () => false, may: () => true, many: () => false, others: () => 0,
  who: id => { const p = byId(id); return { name: nameOf(p), color: color(p), icon: icon(p) || null }; },
  async questions(ids, put) { const out = []; for (const i of ids.keys()) out.push(await new Promise(done => put(i, done))); return out; },
});
async function playMatch() {
  const m = S.matchup, tok = drawTok; if (m?.type !== '1v1' || S.busy || S.winners.length) return; quickDeck.players = S.players;
  const live = Object.fromEntries(['intro', 'move', 'moved', 'matched'].map(k => [k, async (...a) => { const v = S.matchup === m && await match[k](...a); return S.matchup === m ? v : new Promise(() => {}); }])); // a match that was left behind goes quiet
  const id = await matchup(quickDeck, live, { ids: [m.a[0], m.b[0]], prize: 0, key: S.quick }); if (S.matchup === m && tok === drawTok && S.phase === 'play') tap(id); updateChrome();
}
$('#btnMatch').addEventListener('click', () => { playMatch(); updateChrome(); });

/* ---------- everybody on their own phone ---------- */
let homeTeam = null; // the players of this device, kept while it is in a room
const lobby = createLobby({
  $, el, svg, sfx, toast, S, farm: () => farm, sure, setup: toSetup, start: startFarm,
  async pictures(els, people) { drawn = true; for (const [i, f] of people.entries()) if (f.who && !els[i].classList.contains('ph')) { await sleep(0); face(els[i], { ...f, photo: null }); } },
  players(list) { // the room knows best, except for a name that is being typed right now
    homeTeam ||= S.players; const typing = document.activeElement?.closest?.('.prow') && document.activeElement;
    S.players = list.map(q => { const p = S.players !== homeTeam && byId(q.id) || { id: q.id, photo: null, tone: null, score: 0 }; const name = typing && p.name === typing.value ? p.name : q.name; return Object.assign(p, { name, who: Object.hasOwn(LOOKS, q.who || '') ? q.who : null, guest: q.guest, look: q.look }); });
    for (const p of S.players) if (S.phase === 'setup' && lobby.net.owns(p.id) && adopt(p)) { const f = FAMILY.find(q => q.who === p.who); if (!S.players.some(q => q !== p && q.look === f.look)) p.look = f.look; tell(p); }
  },
  draw() { if ($('#dlgCount').open) showCount(); if (S.phase === 'farm') { updateChrome(); return; } if (!document.activeElement?.closest?.('.prow input:not([readonly])')) renderRosters(); drawIcons(); sync(); },
  home() { if (S.phase !== 'setup') toSetup(); if (homeTeam) S.players = homeTeam; homeTeam = null; renderRosters(); drawIcons(); sync(); },
});
$$('#setupOn button').forEach(b => b.addEventListener('click', () => { S.on = b.dataset.on; if (S.on === 'phones') S.play = 'farm'; sfx.pop(); lobby.show(); updateChrome(); }));

/* ---------- wiring ---------- */
$('#btnStart').addEventListener('click', startGame);
$$('#setupPlay button').forEach(b => b.addEventListener('click', () => { S.play = b.dataset.play; sfx.pop(); updateChrome(); }));
$$('#setupRounds button').forEach(b => b.addEventListener('click', () => { S.rounds = +b.dataset.rounds; if (lobby.inside()) lobby.net.send({ t: 'set', rounds: S.rounds, game: S.game }); sfx.pop(); updateChrome(); }));
$('#btnNext').addEventListener('click', () => nextRound());
$('#btnShuffle').addEventListener('click', reshuffle);
$('#btnUndo').addEventListener('click', undo);
$('#btnCoin').addEventListener('click', () => openCoin());
$('#btnPlayers').addEventListener('click', openPlayers);
$('#btnResults').addEventListener('click', openResults);
$('#btnNew').addEventListener('click', () => { if (!S.busy && !S.coin) $('#dlgNew').showModal(); });
function setGame(g, quiet) {
  if (g !== 'quick' && S.players.length < SWITCH_MIN) { toast(`Mario Party needs ${SWITCH_MIN} players or more`); return; }
  if (lobby.inside()) lobby.net.send({ t: 'set', rounds: S.rounds, game: g }); else try { localStorage.setItem(GAME_KEY, g); } catch (_) { /* not kept then */ }
  const other = (S.game === 'quick') !== (g === 'quick'); S.game = g; if (S.matchup && S.phase === 'play') { if (other) { setMatch(gen(typeFor(S.mode))); S.winners = []; sync(); } else S.mini = pickMini(S.matchup.type); } if (S.phase === 'setup') renderRosters(); updateChrome(); if (!quiet) { sfx.pop(); toast(`Playing ${GAMES[g].name}`); }
}
$$('#setupGames [data-game]').forEach(b => b.addEventListener('click', () => { if (!rolling) setGame(b.dataset.game); }));
$('#miniChip').addEventListener('click', rerollMini);
$('#gameChip').addEventListener('click', () => setGame(GAME_IDS[(GAME_IDS.indexOf(S.game) + 1) % GAME_IDS.length]));
let rolling = false;
$('#gameDice').addEventListener('click', async () => {
  if (rolling) return;
  const pick = SWITCH_IDS[rnd(SWITCH_IDS.length)], d = $('#gameDice');
  if (!REDUCED) {
    rolling = true; d.classList.add('roll');
    let i = SWITCH_IDS.indexOf(S.game), delay = 70;
    const steps = 9 + ((SWITCH_IDS.indexOf(pick) - i - 9) % 3 + 3) % 3;
    for (let k = 0; k < steps; k++) { i = (i + 1) % 3; $$('#setupGames [data-game]').forEach(b => b.classList.toggle('on', b.dataset.game === SWITCH_IDS[i])); sfx.tick(); await sleep(delay); delay *= 1.16; }
    rolling = false; d.classList.remove('roll');
  }
  setGame(pick, true); sfx.land(); toast(`Tonight: ${GAMES[pick].name}`);
});
$('#coinFlip').addEventListener('click', flipCoin);
$('#coinClose').addEventListener('click', closeCoin);
$('#coinAward').addEventListener('click', () => { const c = S.coin; if (!c || !c.result || c.awarded) return; pushUndo(); award([c.result === 'h' ? c.h : c.t], 1); c.awarded = true; sfx.pop(); sync(); renderCoin(); });
$('#coinH').addEventListener('change', e => coinPick('h', +e.target.value));
$('#coinT').addEventListener('change', e => coinPick('t', +e.target.value));
$('#btnSound').addEventListener('click', () => {
  S.sound = !S.sound; const b = $('#btnSound'); setIcon(b, S.sound ? 'sound' : 'mute');
  b.setAttribute('aria-pressed', S.sound); b.setAttribute('aria-label', S.sound ? 'Sound on' : 'Sound off'); if (S.sound) sfx.pop();
});
let lock = null;
async function wakeLock() { try { if (navigator.wakeLock && S.phase !== 'setup') lock = await navigator.wakeLock.request('screen'); } catch (_) { /* optional */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wakeLock(); });
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || $('dialog[open]')) return;
  const k = e.key.toLowerCase();
  if (S.coin) { if (k === 'escape') closeCoin(); else if (k === 'c' || k === ' ') { e.preventDefault(); flipCoin(); } return; }
  if (S.phase !== 'play') return;
  if (k === ' ' && S.matchup?.type === '1v1' && $('#qOver').hidden && !document.activeElement?.matches('button')) { e.preventDefault(); playMatch(); updateChrome(); } else if (!$('#qOver').hidden) return; else if (k === 'n') nextRound(); else if (k === 'r') reshuffle(); else if (k === 'u') undo(); else if (k === 'c') openCoin();
});

/* ---------- flat fallback (no WebGL) ---------- */
function flatStage() {
  const c2 = $('#c2'); let rot = 0;
  const pulse = id => { const c = $(`#flat .fc[data-id="${id}"]`); if (c) { c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); } };
  return {
    setPlayers() {}, setScores() {}, setLayout() {}, setWinners() {}, pulse, celebrate: ids => ids.forEach(pulse),
    showCoin() { rot = 0; c2.style.transition = 'none'; c2.style.transform = 'rotateX(0deg)'; $('#coin2d').hidden = false; },
    flipCoin(heads) {
      rot = Math.ceil(rot / 360) * 360 + 1800 + (heads ? 0 : 180);
      c2.style.transition = REDUCED ? 'none' : 'transform 1.9s cubic-bezier(.2,.7,.2,1)'; c2.style.transform = `rotateX(${rot}deg)`;
      return sleep(REDUCED ? 50 : 1950);
    },
    hideCoin() { $('#coin2d').hidden = true; },
  };
}

async function init() {
  const wake = q => { // somebody as they were saved on this device
    const p = addPlayer(), hex = /^#[0-9a-f]{6}$/; p.name = String(q.name || p.name).slice(0, 10);
    if (Number.isInteger(q.look) && q.look >= 0 && q.look < 8) p.look = q.look;
    p.guest = GUESTS.some(g => g[0] === q.guest) ? q.guest : p.look; // before guests could pick, their color decided
    if (typeof q.who === 'string' && Object.hasOwn(LOOKS, q.who)) p.who = q.who;
    if (typeof q.photo === 'string' && q.photo.startsWith('data:image/')) { p.photo = q.photo; p.tone = hex.test(q.tone?.skin) && hex.test(q.tone?.hair) ? q.tone : null; }
  };
  let out = []; try { out = JSON.parse(localStorage.getItem(OUT_KEY)) || []; } catch (_) { /* nobody sat out */ }
  for (const q of Array.isArray(out) ? out.slice(-12) : []) if (q && typeof q === 'object') { S.players = []; wake(q); S.out.push(S.players[0]); }
  S.players = []; (loadRoster() || FAMILY).forEach(wake);
  if (S.players.length < SWITCH_MIN) S.game = 'quick'; S.players.forEach(adopt); lobby.arrive(); renderRosters(); updateChrome();
  await new Promise(ok => requestAnimationFrame(() => setTimeout(ok))); await drawIcons(); // the list shows at once, then the round pictures one by one, then the 3D with its name tags
  try {
    if (new URLSearchParams(location.search).has('flat')) throw new Error('flat mode requested');
    const mod = await import('./stage.js?v=56');
    stage = await mod.createStage({ canvas: $('#gl'), host: $('#stage'), onTap: tap, reduced: REDUCED });
  } catch (err) {
    console.warn('3D board unavailable, using the flat board:', err && err.message);
    FLAT = true; app.classList.add('flat');
  }
  sync();
  window.__jam = { S, stage, net: lobby.net, get farm() { return farm; } };
  setTimeout(() => getFarm().catch(() => {}), 300); // if it fails, Start tries again and says so
}
// The second tap of a quick double tap must not press whatever just came up under the finger.
let tapped = { t: -1e9 };
addEventListener('click', e => {
  if (!e.isTrusted || !e.detail) return;
  const on = e.target.closest('button,dialog,canvas');
  if (e.timeStamp - tapped.t < 400 && on !== tapped.on && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 30) { e.stopPropagation(); e.preventDefault(); }
  else tapped = { t: e.timeStamp, x: e.clientX, y: e.clientY, on };
}, true);

init();
