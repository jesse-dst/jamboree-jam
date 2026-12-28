// Farm Party: board data and rules. No DOM in here so the rules can be tested on their own.
import { QUICK, QUICK_IDS } from '../quick/rules.js';
// Coordinates are pixels on the family's labeled farm map (908 x 936).
export const MAPW = 908, MAPH = 936;

const PTS = {
  H: [262, 62], HF: [303, 80], JG: [332, 55], G: [333, 76], JN: [362, 56], JP: [362, 108], P: [343, 116], N: [363, 143],
  JPMT: [450, 86], PM: [431, 115], JPMB: [483, 140], E: [485, 222], JR: [424, 228], R: [423, 207], SW: [422, 186], JNS: [362, 208],
  W: [298, 184], JCP: [296, 128], GB: [235, 135], GT: [197, 33], CP: [170, 153],
  GW: [127, 303], FM: [320, 303], GE: [514, 306], J1: [383, 452], JER: [522, 433],
  TNW: [365, 482], T: [410, 482], TSE: [455, 612], FT: [365, 575], JC0: [368, 629], JCD: [347, 630],
  GR1: [298, 623], RL: [229, 690], GR2: [288, 736], JS: [372, 735], C: [343, 672], JSH: [400, 738], JE: [490, 718], MT: [484, 634],
  JSHD: [470, 822], SH: [438, 822], B: [585, 921], JH: [752, 830], HE: [790, 825], CL: [678, 793], Y: [638, 445], BARN: [588, 701],
};
// [from, to, road, via points]. road: walk (blue), pen (cow pen, walk), drive (yellow), field (green), truck (orange)
const SEGS = [
  ['HF', 'JG', 'walk', [[305, 66], [308, 57], [318, 54]]],
  ['JG', 'JN', 'walk', []],
  ['JN', 'JPMT', 'walk', [[400, 60], [430, 72]]],
  ['JPMT', 'JPMB', 'walk', [[465, 100], [477, 122]]],
  ['JPMB', 'E', 'walk', [[484, 170], [486, 200]]],
  ['E', 'JR', 'walk', [[460, 225], [440, 228]]],
  ['JR', 'JNS', 'walk', [[400, 222], [380, 212]]],
  ['JNS', 'W', 'walk', [[340, 206], [320, 200], [306, 192]]],
  ['W', 'JCP', 'walk', [[294, 160]]],
  ['JCP', 'HF', 'walk', [[299, 105]]],
  ['HF', 'H', 'walk', [[290, 74]]],
  ['JG', 'G', 'walk', []],
  ['JN', 'JP', 'walk', []],
  ['JP', 'P', 'walk', [[352, 109]]],
  ['JP', 'N', 'walk', []],
  ['N', 'JNS', 'walk', [[362, 180]]],
  ['JPMT', 'PM', 'walk', [[440, 96]]],
  ['PM', 'JPMB', 'walk', [[431, 126], [440, 135], [460, 140]]],
  ['JR', 'R', 'walk', []],
  ['R', 'SW', 'walk', []],
  ['JCP', 'GB', 'walk', [[270, 130]]],
  ['H', 'GT', 'walk', [[238, 50], [236, 34], [215, 32]]],
  ['GT', 'CP', 'pen', [[170, 30], [140, 30], [115, 38], [108, 60], [110, 90], [113, 120], [120, 143], [145, 151]]],
  ['CP', 'GB', 'pen', [[200, 155], [225, 152]]],
  ['GT', 'GB', 'pen', [[200, 60], [203, 85], [215, 98], [236, 105], [238, 120]]],
  ['W', 'GW', 'drive', [[285, 194], [260, 199], [230, 201], [200, 202], [175, 208], [152, 221], [137, 238], [131, 262], [128, 285]]],
  ['GW', 'J1', 'drive', [[127, 350], [129, 400], [131, 440], [134, 458], [160, 463], [200, 463], [240, 460], [272, 453], [310, 451], [350, 450]]],
  ['J1', 'JER', 'drive', [[400, 455], [420, 455], [442, 450], [470, 448], [492, 441], [508, 434]]],
  ['JER', 'GE', 'drive', [[523, 410], [523, 380], [521, 345], [516, 320]]],
  ['GE', 'E', 'drive', [[512, 280], [510, 255], [504, 238], [495, 226]]],
  ['GW', 'FM', 'field', [[200, 301]]],
  ['FM', 'GE', 'field', [[400, 305]]],
  ['J1', 'TNW', 'drive', [[372, 465]]],
  ['TNW', 'T', 'drive', []],
  ['T', 'TSE', 'drive', [[445, 484], [451, 500], [453, 540], [455, 580]]],
  ['TNW', 'FT', 'drive', [[365, 520]]],
  ['FT', 'JC0', 'drive', [[366, 605]]],
  ['TSE', 'JC0', 'drive', [[430, 616], [405, 621], [385, 626]]],
  ['JC0', 'JCD', 'drive', []],
  ['JCD', 'GR1', 'drive', []],
  ['GR1', 'RL', 'drive', [[280, 625], [256, 630], [241, 645], [232, 666]]],
  ['RL', 'GR2', 'drive', [[232, 714], [245, 729], [265, 735]]],
  ['GR2', 'JS', 'drive', [[310, 733], [340, 732]]],
  ['JCD', 'C', 'drive', [[346, 650]]],
  ['C', 'JS', 'drive', [[344, 690], [354, 708], [364, 723]]],
  ['JS', 'JSH', 'drive', []],
  ['JSH', 'JE', 'drive', [[430, 738], [460, 733], [478, 726]]],
  ['TSE', 'MT', 'drive', [[470, 612], [480, 620]]],
  ['MT', 'JE', 'drive', [[489, 665], [491, 700]]],
  ['JE', 'JSHD', 'drive', [[483, 735], [478, 762], [472, 792]]],
  ['JSHD', 'SH', 'drive', []],
  ['JSHD', 'JSH', 'drive', [[470, 842], [461, 860], [445, 875], [425, 880], [400, 872], [381, 860], [369, 840], [362, 815], [366, 790], [376, 770], [389, 752]]],
  ['JER', 'B', 'drive', [[526, 455], [528, 490], [528, 530], [526, 570], [523, 610], [521, 650], [520, 690], [519, 730], [517, 770], [515, 810], [515, 850], [515, 885], [519, 906], [532, 918], [558, 921]]],
  ['B', 'JH', 'drive', [[620, 921], [660, 921], [700, 920], [735, 920], [755, 917], [765, 904], [767, 884], [762, 864], [756, 848]]],
  ['JH', 'HE', 'drive', [[770, 828]]],
  ['JH', 'CL', 'drive', [[735, 826], [712, 816], [693, 802]]],
  ['CL', 'Y', 'truck', [[676, 770], [668, 750], [662, 722], [660, 700], [662, 670], [666, 640], [672, 610], [675, 580], [675, 540], [672, 502], [667, 480], [659, 461], [652, 449]]],
  ['Y', 'BARN', 'truck', [[612, 445], [587, 450], [569, 465], [559, 490], [555, 520], [557, 560], [560, 600], [562, 640], [562, 680], [566, 695]]],
];
const SPACING = { walk: 23.5, pen: 26, drive: 31, field: 32, truck: 31 };
const GATES = ['GT', 'GB', 'GW', 'GE', 'GR1', 'GR2', 'CL', 'Y'];

export const LOCS = {
  H: { name: 'Home', short: 'Home' },
  N: { name: "Nanny's", short: "Nanny's" },
  G: { name: 'Garage', short: 'Garage', the: true },
  P: { name: 'Pool', short: 'Pool' },
  PM: { name: "Pappy's Mule", short: 'Mule' },
  SW: { name: 'Swings', short: 'Swings' },
  R: { name: 'Ryder', short: 'Ryder' },
  CP: { name: 'Cow Pen', short: 'Cow Pen', the: true },
  FM: { name: 'Farm Ground', short: 'Farm', the: true },
  T: { name: 'Tractors', short: 'Tractors', the: true },
  FT: { name: 'Feed Truck', short: 'Feed Truck', the: true },
  RL: { name: 'Ridgemont & Lucky', short: 'R & L' },
  C: { name: "Con Con's", short: "Con Con's" },
  MT: { name: 'Mulberry Tree', short: 'Mulberry', the: true },
  SH: { name: 'Shop', short: 'Shop', the: true },
  B: { name: 'The Boys', short: 'The Boys' },
  CL: { name: 'Cattle Lot', short: 'Cattle Lot', the: true },
  HE: { name: "Hehe's", short: "Hehe's" },
  Y: { name: 'Yearlings', short: 'Yearlings', the: true },
  BARN: { name: 'Hay Barn', short: 'Hay Barn' },
};
export const placeName = loc => (LOCS[loc].the ? 'the ' : '') + LOCS[loc].name; // for the middle of a sentence
// extra: the dice a ride adds to your own. The more it costs, the higher they go.
export const VEHICLES = {
  quad: { name: '4-Wheeler', cost: 10, extra: [6] },
  cart: { name: 'Golf Cart', cost: 15, extra: [8] },
  mule: { name: "Pappy's Mule", cost: 20, extra: [10] },
  canam: { name: 'Can-Am', cost: 30, extra: [10, 10] },
};
const OWN = 10, reach = key => VEHICLES[key].extra.reduce((s, n) => s + n, OWN); // the most one roll can bring with it
// turns 0 = stays for the whole game.
export const ALLIES = {
  shadow: { name: 'Shadow', cost: 10, sides: 10, cow: true, turns: 3 },
  sprout: { name: 'Sprout', cost: 5, sides: 7, cow: true, turns: 3 },
  stormy: { name: 'Stormy', cost: 4, sides: 5, cow: true, turns: 3 },
  ryder: { name: 'Ryder', cost: 20, sides: 5, turns: 0 },
  concon: { name: 'Con Con', cost: 10, sides: 4, turns: 3 },
  rooster: { name: 'Rooster', cost: 10, sides: 4, turns: 3 },
  hehe: { name: 'Hehe', cost: 15, sides: 8, turns: 3 },
  flip: { name: 'Uncle Flip', cost: 10, sides: 5, turns: 3 },
  kale: { name: 'Kale', cost: 10, sides: 5, turns: 3 },
};
export const RULES = {
  startCoins: 20, startSnacks: 1, maxSnacks: 6, snackDie: 6, // a snack is one more die for one turn
  star: 20, shopStar: 50, shopStarRound: 6, stealStar: 50, stealCoins: 10,
  blue: 3, rich: 6, red: 3, duel: 3, starMaxAge: 4, feed: 6, // feed: what Ridgemont and Lucky are worth for each snack
};
// near: close enough to walk to from Home. Only the first star of a game stands there; from then on nearly all of them are out on the farm, two at once in the places farthest away.
const STAR_SPOTS = [
  { loc: 'H', w: 0.4, near: true }, { loc: 'CP', w: 0.4, near: true }, { loc: 'N', w: 0.4, near: true },
  { loc: 'RL', w: 3 }, { loc: 'C', w: 3 }, { loc: 'SH', w: 3 }, { loc: 'T', w: 3 }, { loc: 'MT', w: 3 }, { loc: 'HE', w: 2 }, { loc: 'FM', w: 1 },
  { loc: 'CL', w: 2, value: 2 }, { loc: 'B', w: 2, value: 2 }, { loc: 'Y', w: 1, value: 2 },
];
const HOUSES = ['H', 'N', 'C', 'HE'];

/* ---------- board ---------- */
// Whole numbers only, so every phone in a room gets exactly the same luck from the same seed.
export function lcg(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

export const pt = k => PTS[k];
export function buildBoard() {
  const nodes = [], byKey = {};
  const add = (x, y, extra) => { const n = { id: nodes.length, x, y, type: 'blue', loc: null, gate: false, nb: [], ...extra }; nodes.push(n); return n; };
  for (const k of Object.keys(PTS)) {
    const n = add(PTS[k][0], PTS[k][1], { key: k });
    if (LOCS[k]) { n.loc = k; n.type = 'loc'; }
    if (GATES.includes(k)) n.gate = true;
    byKey[k] = n;
  }
  const roads = [];
  for (const [a, b, road, via] of SEGS) {
    const pts = [PTS[a], ...via, PTS[b]];
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1], count = Math.max(0, Math.round(len / SPACING[road]) - 1);
    const at = d => { let i = 1; while (i < pts.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; };
    let prev = byKey[a];
    for (let i = 1; i <= count; i++) {
      const [x, y] = at((len * i) / (count + 1)); const n = add(x, y, {});
      prev.nb.push({ to: n.id, road }); n.nb.push({ to: prev.id, road }); prev = n;
    }
    prev.nb.push({ to: byKey[b].id, road }); byKey[b].nb.push({ to: prev.id, road });
    roads.push({ road, pts, a, b });
  }
  // Space types: same layout every game. Reds and events are spread out; three "back to Home" spots far from Home.
  const rand = lcg(20260517);
  const near = (x, y) => nodes.filter(n => !n.loc && !n.key).reduce((b, n) => (Math.hypot(n.x - x, n.y - y) < Math.hypot(b.x - x, b.y - y) ? n : b));
  for (const [x, y] of [[180, 463], [425, 880], [521, 650]]) near(x, y).type = 'bad';
  const plain = nodes.filter(n => n.type === 'blue' && !n.key);
  const far = (n, type, d) => !nodes.some(m => m.type === type && m !== n && Math.hypot(m.x - n.x, m.y - n.y) < d);
  const pick = (type, share, gap) => {
    let want = Math.round(plain.length * share), tries = 0;
    while (want > 0 && tries++ < 4000) {
      const n = plain[Math.floor(rand() * plain.length)];
      if (n.type !== 'blue' || !far(n, type, gap) || n.nb.some(e => nodes[e.to].type !== 'blue' && nodes[e.to].type !== 'loc')) continue;
      n.type = type; want--;
    }
  };
  pick('event', 0.18, 45); pick('red', 0.15, 45);
  for (const n of nodes) if (n.type === 'blue' && !n.nb.some(e => canUse({}, e.road))) n.type = 'rich'; // out where nobody can walk, the coins come two by two
  return { nodes, byKey, roads };
}

export function canUse(p, road) {
  if (road === 'walk' || road === 'pen') return true;
  if (road === 'drive') return !!p.vehicle;
  if (road === 'field') return p.tractor;
  return p.truck;
}
const NEED = { drive: 'a ride', field: 'a tractor', truck: 'the feed truck' };
export const needFor = road => NEED[road] || '';

// Fewest spaces from one space to every other. ok(edge) says which roads count.
export function hops(board, from, ok = () => true) {
  const d = new Array(board.nodes.length).fill(Infinity); d[from] = 0; const q = [from];
  for (let i = 0; i < q.length; i++) for (const e of board.nodes[q[i]].nb) if (d[e.to] === Infinity && ok(e)) { d[e.to] = d[q[i]] + 1; q.push(e.to); }
  return d;
}
// What the arrows at a fork say: a named place down each road, never the same one twice and all as near as possible, and how far the closest star is.
// While no star can be reached yet, the closest place that sells a ride is marked instead: the Garage, or Pappy's Mule for somebody who has the coins.
export function arrows(G, p, edges) {
  const B = G.board, all = Object.keys(LOCS), ways = edges.map(e => { const d = hops(B, e.to, q => q.to !== p.node && canUse(p, q.road)); return { ...e, far: loc => 1 + d[B.byKey[loc].id] }; });
  const near = ways.map(w => {
    let far = w.far; if (!all.some(l => far(l) < Infinity)) { const d = hops(B, w.to, q => q.to !== p.node); far = l => 1 + d[B.byKey[l].id]; } // stuck that way for now: still say where the road goes
    return all.map(l => [l, far(l)]).sort((a, b) => a[1] - b[1]).slice(0, ways.length);
  });
  let best = Infinity, names = [];
  (function name(i, used, sum) { if (sum >= best) return; if (i === ways.length) { best = sum; names = used; return; } for (const [l, n] of near[i]) if (!used.includes(l)) name(i + 1, [...used, l], sum + n); })(0, [], 0);
  const list = ways.map((w, i) => ({ to: w.to, road: w.road, toward: names[i] }));
  const mark = (key, locs) => { const n = ways.map(w => Math.min(...locs.map(w.far))), least = Math.min(...n); if (least < Infinity) list[n.indexOf(least)][key] = least; return least < Infinity; };
  if (!mark('star', G.stars.map(s => s.loc)) && !p.vehicle) mark('ride', p.coins < VEHICLES.mule.cost ? ['G'] : ['G', 'PM']);
  return list;
}

/* ---------- game ---------- */
// mini: 'quick' = the built-in head to head games, 'mario' = Mario Party on the Switch, or Flip 7.
export function createGame({ players, rounds = 10, rng = Math.random, board = buildBoard(), mini = 'mario' }) {
  const home = board.byKey.H.id;
  const G = {
    board, rng, rounds, mini, round: 1, turn: 0, over: false, order: [], stars: [], lastMini: null, deck: [], vs: {}, lastPair: null,
    players: players.map(p => ({
      id: p.id, name: p.name, node: home, prev: null, coins: RULES.startCoins, stars: 0, snacks: RULES.startSnacks,
      vehicle: null, tractor: false, truck: false, ally: null, fieldFrom: null,
    })),
  };
  G.order = G.players.map(p => p.id);
  placeStar(G); placeStar(G);
  return G;
}
export const player = (G, id) => G.players.find(p => p.id === id);
export const current = G => player(G, G.order[G.turn]);
export const doubled = G => G.round > G.rounds - 3;
export const standings = G => G.players.slice().sort((a, b) => b.stars - a.stars || b.coins - a.coins);
const ri = (G, n) => Math.floor(G.rng() * n);

function placeStar(G, replace) {
  const taken = G.stars.filter(s => s !== replace).map(s => s.loc);
  const first = !G.stars.length, near = G.stars.some(q => q !== replace && STAR_SPOTS.find(s => s.loc === q.loc).near); // Home cannot be the first one, or whoever starts would just buy it
  const opts = STAR_SPOTS.filter(s => !taken.includes(s.loc) && s.loc !== replace?.loc && (first ? s.near && s.loc !== 'H' : !(s.near && near)));
  let t = G.rng() * opts.reduce((s, o) => s + o.w, 0), pick = opts[opts.length - 1];
  for (const o of opts) { t -= o.w; if (t <= 0) { pick = o; break; } }
  const star = { loc: pick.loc, value: pick.value || 1, near: !!pick.near, age: 0 };
  if (replace) G.stars[G.stars.indexOf(replace)] = star; else G.stars.push(star);
  return star;
}

export function diceFor(p) {
  const list = [{ sides: OWN, who: 'You' }];
  if (p.vehicle) for (const sides of VEHICLES[p.vehicle].extra) list.push({ sides, who: VEHICLES[p.vehicle].name });
  if (p.ally && !(ALLIES[p.ally.key].cow && p.vehicle)) list.push({ sides: ALLIES[p.ally.key].sides, who: ALLIES[p.ally.key].name, ally: true });
  return list;
}
export const snackDie = () => ({ sides: RULES.snackDie, who: 'Snack', snack: true });
const gain = (p, n) => { const before = p.coins; p.coins = Math.max(0, p.coins + n); return p.coins - before; };
const addSnacks = (p, n) => { const before = p.snacks; p.snacks = Math.min(RULES.maxSnacks, p.snacks + n); return p.snacks - before; };

export async function rollOrder(G, host) {
  const rolls = G.players.map(p => ({ id: p.id, roll: 1 + ri(G, 10), tie: G.rng() }));
  rolls.sort((a, b) => b.roll - a.roll || a.tie - b.tie);
  G.order = rolls.map(r => r.id);
  await host.order(rolls);
}

function legal(G, p, from) {
  const node = G.board.nodes[p.node];
  const ok = node.nb.filter(e => canUse(p, e.road));
  const fwd = ok.filter(e => e.to !== from);
  return fwd.length ? fwd : ok;
}
function blocked(G, p) {
  return G.board.nodes[p.node].nb.filter(e => !canUse(p, e.road)).map(e => e.road);
}

export async function takeTurn(G, host) {
  const p = current(G), B = G.board;
  host.sync();
  await arrive(G, host, p, true);
  const dice = diceFor(p);
  if (await host.ready(p, dice) === 'snack' && p.snacks) { p.snacks--; dice.push(snackDie()); await host.snack(p, dice); }
  for (const d of dice) d.value = 1 + ri(G, d.sides);
  let left = dice.reduce((s, d) => s + d.value, 0);
  await host.rolled(p, dice, left);
  let from = null, moved = false, dear = ''; const start = p.node;
  while (left > 0) {
    const opts = legal(G, p, from);
    if (!opts.length) { await host.note(p, `${p.name} needs ${needFor(blocked(G, p)[0])} to go on.`, 'bad'); break; }
    let e = opts[0];
    if (opts.length > 1) {
      const id = await host.direction(p, arrows(G, p, opts), left, blocked(G, p));
      e = opts.find(o => o.to === id) || opts[0];
    }
    const here = B.nodes[p.node], next = B.nodes[e.to];
    if (e.road === 'field' && here.gate) p.fieldFrom = here.key;
    from = p.node; p.prev = from; p.node = e.to; left--; moved = true;
    await host.step(p, from, e.to, left);
    if (e.road === 'field' && next.gate) {
      const crossed = p.fieldFrom && p.fieldFrom !== next.key; p.fieldFrom = null;
      if (crossed) await crossing(G, host, p);
    } else if (e.road !== 'field') p.fieldFrom = null;
    dear = next.loc ? await arrive(G, host, p, false) : '';
  }
  if (moved) await land(G, host, p, start, dear);
  if (p.ally && ALLIES[p.ally.key].turns) {
    p.ally.turns--;
    if (p.ally.turns <= 0) { const nm = ALLIES[p.ally.key].name; p.ally = null; await host.note(p, `${nm} heads back home.`, 'info'); }
  }
  host.sync();
  G.turn++;
  if (G.turn >= G.order.length) {
    G.turn = 0;
    if (G.mini === 'quick') { const prize = miniPrize(G), w = await matchup(G, host, { prize }); award(G, [w], prize); await host.won(w, prize); }
    else { const prize = miniPrize(G), w = await host.minigame(G); if (w != null) { award(G, [w], prize); await host.won(w, prize); } }
    G.round++;
    if (G.round > G.rounds) { G.over = true; host.sync(); return; }
    for (const s of G.stars.slice()) {
      s.age++;
      if (s.age >= RULES.starMaxAge) { const ns = placeStar(G, s); await host.starMoved(ns); }
    }
    const news = [G.round === G.rounds - 2 && 'Blue spaces and mini-games pay double.', G.round === RULES.shopStarRound && 'The Shop now sells stars for 50 coins.'];
    await host.round(G.round === G.rounds - 2 ? 'Last 3 rounds!' : `Round ${G.round}`, news.filter(Boolean).join(' '));
  }
  host.sync();
}

async function buyStar(G, host, p, star) {
  p.coins -= RULES.star; p.stars += star.value;
  const ns = placeStar(G, star);
  await host.starBought(p, star.value);
  await host.starMoved(ns);
}

// Things that happen when you reach a named place. atStart = you began your turn here (shops only, no freebies).
// Gives back a line about what is for sale when there was nothing this player could pay for.
async function arrive(G, host, p, atStart) {
  const node = G.board.nodes[p.node], loc = node.loc; if (!loc) return '';
  const L = LOCS[loc];
  const star = G.stars.find(s => s.loc === loc);
  if (star) {
    if (p.coins >= RULES.star) {
      const a = await host.choose(p, { title: `Star at ${placeName(loc)}`, text: star.value > 1 ? 'A double star! Two for the price of one.' : 'Most stars wins the game.', options: [{ id: 'buy', label: star.value > 1 ? 'Buy 2 stars' : 'Buy the star', cost: RULES.star, best: true }, { id: 'skip', label: 'Not now' }] });
      if (a === 'buy') await buyStar(G, host, p, star);
    } else if (!atStart) await host.note(p, `A star is here, but it costs 20 coins.`, 'info');
  }
  if (!atStart) {
    if (loc === 'H') { if (addSnacks(p, 1)) await host.note(p, 'Home: +1 snack', 'good'); }
    else if (loc === 'N') { if (addSnacks(p, 2)) await host.note(p, "Nanny's: +2 snacks", 'good'); }
    else if (loc === 'C' || loc === 'MT' || loc === 'HE') { if (addSnacks(p, 1)) await host.note(p, `${L.name}: +1 snack`, 'good'); }
    if (loc === 'T' && !p.tractor) { p.tractor = true; await host.note(p, `${p.name} picks up a tractor. Green paths are open.`, 'good'); }
    if ((loc === 'FT' || loc === 'HE') && !p.truck) { p.truck = true; await host.note(p, 'Feed truck! Orange paths are open.', 'good'); }
    if (loc === 'BARN') { gain(p, 8); await host.note(p, 'Hay Barn: +8 coins', 'good'); }
    if (loc === 'B') {
      if (G.rng() < 0.5) { gain(p, 10); await host.note(p, 'The Boys show up. +10 coins', 'good'); }
      else await host.note(p, 'The Boys are not around today.', 'info');
    }
  }
  const o = []; let dear = '';
  const sell = (id, label, cost, sub) => { if (p.coins >= cost) o.push({ id, label, cost, sub }); else dear ||= `${label} costs ${cost} coins`; };
  const veh = key => { if (!p.vehicle || VEHICLES[key].cost > VEHICLES[p.vehicle].cost) sell('v:' + key, VEHICLES[key].name, VEHICLES[key].cost, `${VEHICLES[key].extra.length + 1} dice, up to ${reach(key)} spaces`); }; // only ever a better one
  const ally = key => { const a = ALLIES[key]; if (!(p.ally && p.ally.key === key) && !(a.cow && p.vehicle)) sell('a:' + key, a.name, a.cost, `Up to ${a.sides} more spaces ${a.turns ? `for ${a.turns} turns` : 'all game'}`); };
  if (loc === 'G') { veh('quad'); veh('cart'); veh('canam'); }
  if (loc === 'PM') veh('mule');
  if (loc === 'R') ally('ryder');
  if (loc === 'CP') { ally('shadow'); ally('sprout'); ally('stormy'); }
  if (loc === 'RL' && p.snacks) { o.push({ id: 't:1', label: 'Feed them 1 snack', sub: `+${RULES.feed} coins` }); if (p.snacks > 1) o.push({ id: 't:' + p.snacks, label: `Feed them all ${p.snacks}`, sub: `+${RULES.feed * p.snacks} coins` }); }
  if (loc === 'C') ally('concon');
  if (loc === 'SH') { ally('rooster'); if (G.round >= RULES.shopStarRound && p.coins >= RULES.shopStar) o.push({ id: 'shopstar', label: 'Buy a star', cost: RULES.shopStar, best: true }); }
  if (loc === 'HE') { ally('hehe'); ally('flip'); ally('kale'); }
  if (!o.length) { if (!dear || atStart || p.vehicle || (loc !== 'G' && loc !== 'PM')) return dear; await host.note(p, dear, 'info'); return ''; } // the arrows led here, so say why nothing happens
  const helper = o.some(q => q.id[0] === 'a');
  o.push({ id: 'skip', label: 'Keep going' });
  const a = await host.choose(p, { title: L.name, text: loc === 'RL' ? 'They love snacks, and pay for them.' : helper ? `${loc === 'CP' ? 'A calf' : 'A helper'} rolls one more die with you.` : loc === 'G' || loc === 'PM' ? (p.vehicle ? 'A faster ride goes farther every turn.' : 'Yellow roads lead to more stars and coins.') : 'Want anything here?', options: o });
  if (a.startsWith('v:')) {
    const key = a.slice(2); p.coins -= VEHICLES[key].cost; p.vehicle = key;
    let extra = '';
    if (p.ally && ALLIES[p.ally.key].cow) { extra = ` ${ALLIES[p.ally.key].name} stays behind.`; p.ally = null; }
    await host.note(p, `${p.name} gets ${key === 'mule' ? '' : 'the '}${VEHICLES[key].name}. ${VEHICLES[key].extra.length + 1} dice and yellow roads are open.${extra}`, 'good');
  } else if (a.startsWith('a:')) {
    const key = a.slice(2); p.coins -= ALLIES[key].cost; p.ally = { key, turns: ALLIES[key].turns };
    await host.note(p, `${ALLIES[key].name} joins ${p.name}.`, 'good');
  } else if (a.startsWith('t:')) {
    const n = Math.min(p.snacks, +a.slice(2)), c = n * RULES.feed; p.snacks -= n; gain(p, c);
    await host.note(p, `${p.name} feeds the cows and gets ${c} coins.`, 'good');
  } else if (a === 'shopstar') {
    p.coins -= RULES.shopStar; p.stars += 1; await host.starBought(p, 1);
  }
  host.sync(); return '';
}

// Driving the tractor all the way across the farm ground: first pick what to take, then who from.
async function crossing(G, host, p) {
  const others = G.players.filter(q => q !== p), rich = others.filter(q => q.coins > 0), starry = p.coins >= RULES.stealStar ? others.filter(q => q.stars > 0) : [];
  if (!rich.length && !starry.length) { await host.note(p, 'Farm ground crossed, but nobody has anything to take.', 'info'); return; }
  const what = [{ id: 'skip', label: 'Be nice', sub: 'Take nothing' }];
  if (rich.length) what.unshift({ id: 'coins', label: `Take ${RULES.stealCoins} coins` });
  if (starry.length) what.unshift({ id: 'star', label: 'Take a star', cost: RULES.stealStar, best: true });
  let a, who;
  do {
    a = await host.choose(p, { title: 'Farm ground crossed', text: 'Your reward for the tractor run.', options: what });
    if (a === 'skip') return;
    who = await host.choose(p, { title: a === 'star' ? 'Take a star from' : `Take ${RULES.stealCoins} coins from`, text: 'Tap a player.', options: [...(a === 'star' ? starry : rich).map(q => ({ id: String(q.id), who: q.id, label: q.name, sub: a === 'star' ? `${q.stars} star${q.stars > 1 ? 's' : ''}` : `${q.coins} coin${q.coins > 1 ? 's' : ''}` })), { id: 'back', label: 'Go back' }] });
  } while (who === 'back');
  const q = player(G, +who);
  if (a === 'star') { p.coins -= RULES.stealStar; q.stars--; p.stars++; await host.starBought(p, 1, q); }
  else { const c = Math.min(RULES.stealCoins, q.coins); q.coins -= c; p.coins += c; await host.note(p, `${p.name} takes ${c} coins from ${q.name}.`, 'bad'); }
  host.sync();
}

const EVENTS = [
  { id: 'shadow', w: 2 }, { id: 'cows', w: 8 }, { id: 'pool', w: 2 }, { id: 'storm', w: 2 }, { id: 'coins', w: 3 }, { id: 'lose', w: 2 },
  { id: 'keys', w: 2 }, { id: 'snacks', w: 2 }, { id: 'raccoon', w: 2 },
];
async function event(G, host, p) {
  const B = G.board;
  const cows = G.players.filter(q => q.ally && ALLIES[q.ally.key].cow), all = EVENTS.filter(e => e.id !== (cows.length ? 'shadow' : 'cows')); // the roundup needs somebody with a cow
  let t = G.rng() * all.reduce((s, e) => s + e.w, 0), ev = all[0];
  for (const e of all) { t -= e.w; if (t <= 0) { ev = e; break; } }
  switch (ev.id) {
    case 'shadow':
      await host.event(p, 'Shadow got out', `${p.name} has to go put her back in the cow pen.`, 'bad');
      p.node = B.byKey.CP.id; p.prev = null; p.fieldFrom = null; await host.teleport([p]); return true;
    case 'cows': {
      await host.event(p, 'Cow roundup', `${cows.length < 3 ? cows.map(q => q.name).join(' and ') : 'Everybody with a cow'} must put ${cows.length > 1 ? 'their cows' : 'the cow'} back in the pen and start from there.`, 'bad');
      for (const q of cows) { q.ally = null; q.node = B.byKey.CP.id; q.prev = null; q.fieldFrom = null; }
      await host.teleport(cows); return cows.includes(p);
    }
    case 'pool': {
      const c = 5;
      await host.event(p, 'Pool party', `Everybody heads to the pool. +${c} coins and a snack each.`, 'good');
      for (const q of G.players) { q.node = B.byKey.P.id; q.prev = null; q.fieldFrom = null; gain(q, c); addSnacks(q, 1); }
      await host.teleport(G.players, `+${c}`); return true;
    }
    case 'storm': {
      await host.event(p, 'Thunderstorm', 'Everybody runs to the nearest house and starts from there.', 'storm');
      const dist = HOUSES.map(h => ({ h, d: hops(B, B.byKey[h].id) }));
      for (const q of G.players) { const best = dist.reduce((a, b) => (b.d[q.node] < a.d[q.node] ? b : a)); q.node = B.byKey[best.h].id; q.prev = null; q.fieldFrom = null; }
      await host.teleport(G.players); return true;
    }
    case 'coins': { const c = 5 + ri(G, 6); gain(p, c); await host.event(p, 'Lucky find', `${p.name} finds ${c} coins in the hay.`, 'good'); return false; }
    case 'lose': { const c = -gain(p, -5); await host.event(p, 'Flat tire', c ? `${p.name} pays ${c} coins to fix it.` : `${p.name} has no coins to lose.`, 'bad'); return false; }
    case 'keys': { // a free way off the walking paths
      if (cows.includes(p) || (p.vehicle && p.vehicle !== 'quad')) { gain(p, 6); await host.event(p, 'Lost keys', `${p.name} finds them and gets 6 coins.`, 'good'); return false; }
      const had = p.vehicle; p.vehicle = 'cart'; await host.event(p, 'Free golf cart', `Somebody left the keys in it. ${p.name} ${had ? 'trades in the 4-Wheeler' : 'can drive yellow roads now'}.`, 'good'); return false;
    }
    case 'snacks': addSnacks(p, 2); await host.event(p, 'Snack stash', `${p.name} finds 2 snacks.`, 'good'); return false;
    default: { const had = p.snacks > 0, c = had ? 0 : -gain(p, -3); if (had) p.snacks--; await host.event(p, 'Raccoon', c ? `It runs off with ${c} coins.` : had ? `It runs off with ${p.name}'s snack.` : 'It finds nothing to take.', 'bad'); return false; }
  }
}

async function land(G, host, p, start, dear) {
  const B = G.board, node = B.nodes[p.node];
  let moved = false;
  if (node.type === 'blue' || node.type === 'rich') { const c = RULES[node.type] * (doubled(G) ? 2 : 1); gain(p, c); await host.space(p, node.type, `+${c} coins`); }
  else if (node.type === 'red') { const c = -gain(p, -RULES.red); await host.space(p, 'red', c ? `-${c} coins` : 'No coins to lose'); }
  else if (node.type === 'bad') {
    await host.event(p, 'Back to Home', `${p.name} landed on a bad spot.`, 'bad');
    p.node = B.byKey.H.id; p.prev = null; p.fieldFrom = null; await host.teleport([p]); moved = true;
  } else if (node.type === 'event') moved = await event(G, host, p);
  else await host.space(p, 'loc', dear);
  host.sync();
  if (moved || node.loc || p.node === start) return;
  const there = G.players.filter(q => q !== p && q.node === p.node);
  if (!there.length) return;
  const q = there[ri(G, there.length)];
  const quick = G.mini === 'quick', win = quick ? player(G, await matchup(G, host, { ids: [p.id, q.id], prize: RULES.duel, duel: true })) : G.rng() < 0.5 ? p : q, lose = win === p ? q : p;
  const c = Math.min(RULES.duel, lose.coins); lose.coins -= c; win.coins += c;
  await host.duel(p, q, win, c, quick);
  const back = lose.prev != null && B.nodes[lose.node].nb.some(e => e.to === lose.prev) ? lose.prev
    : (B.nodes[lose.node].nb.find(e => canUse(lose, e.road)) || B.nodes[lose.node].nb[0]).to;
  const fromNode = lose.node; lose.node = back; lose.prev = null; lose.fieldFrom = null;
  await host.step(lose, fromNode, back, 0, true);
  host.sync();
}

/* ---------- mini-games ---------- */
// Which kind of game ends the round: Mario Party most often, Flip 7 fairly often. (The coin flip only settles ties now.)
export function pickMini(G, allow = { mario: true, flip7: true }) {
  const w = [];
  if (allow.mario) w.push(['mario', 60]);
  if (allow.flip7) w.push(['flip7', G.lastMini === 'flip7' ? 14 : 28]);
  if (!w.length) w.push(['mario', 1]);
  let t = G.rng() * w.reduce((s, x) => s + x[1], 0), pick = w[0][0];
  for (const [k, v] of w) { t -= v; if (t <= 0) { pick = k; break; } }
  return pick;
}
// Coins for mini-game winners. Doubles in the last 3 rounds.
export const miniPrize = G => 10 * (doubled(G) ? 2 : 1);
export function award(G, ids, coins) { ids.forEach(id => { const p = player(G, id); if (p) gain(p, coins); }); }

/* ---------- quick head to head games ---------- */
// The next game: nothing comes back until all of them have been played. A duel in the middle of a turn takes a short one.
export function nextQuick(G, duel) {
  const ok = k => !duel || QUICK[k].short;
  if (!G.deck.some(ok)) { G.deck = QUICK_IDS.slice(); for (let i = G.deck.length - 1; i > 0; i--) { const j = ri(G, i + 1); [G.deck[i], G.deck[j]] = [G.deck[j], G.deck[i]]; } }
  return G.deck.splice(G.deck.findIndex(ok), 1)[0];
}
// Who plays: the two who have played the least, and not the same two again.
export function nextPair(G, not = G.lastPair) {
  let best = null, low = Infinity; const n = id => G.vs[id] || 0;
  G.players.forEach((a, i) => G.players.slice(i + 1).forEach(b => {
    const cost = (n(a.id) + n(b.id)) * 10 + (not?.includes(a.id) && not.includes(b.id) ? 100 : 0) + G.rng() * 9; if (cost < low) { low = cost; best = [a.id, b.id]; }
  }));
  return best;
}
// One match from start to end; gives back the winner's id. The screen shows m and asks for moves: m.s is the state of the game in quick/rules.js, m.ids[seat] who plays.
export async function matchup(G, host, { ids, prize, duel = false, key }) {
  const m = { key: key || nextQuick(G, duel), ids: ids || nextPair(G), prize, duel, s: null };
  for (;;) { const a = await host.intro(m); if (a === 'game') m.key = nextQuick(G, duel); else if (a === 'who' && !ids) m.ids = nextPair(G, m.ids); else break; }
  const g = QUICK[m.key]; m.s = g.start(G.rng, duel);
  while (m.s.win == null) {
    const seats = g.todo(m.s), mv = await host.move(m, seats); // both answers are in before either counts
    seats.forEach((seat, i) => { if (!g.move(m.s, seat, mv[i], G.rng)) g.move(m.s, seat, g.auto(m.s, seat, G.rng), G.rng); });
    await host.moved(m, seats, mv);
  }
  if (!duel) { for (const id of m.ids) G.vs[id] = (G.vs[id] || 0) + 1; G.lastPair = m.ids; }
  await host.matched(m); return m.ids[m.s.win];
}
