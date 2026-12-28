// The rules on their own, no screen: node --test dev/rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBoard, createGame, rollOrder, takeTurn, diceFor, arrows, award, miniPrize, canUse, pickMini, standings, matchup, lcg, RULES, ALLIES, VEHICLES, LOCS } from '../farm/core.js';
import { QUICK, QUICK_IDS } from '../quick/rules.js';

const board = buildBoard();
const seeded = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; // same games every run, so a failure can be played again
const far = i => (i * 1103515245 + 12345) % 2147483646 + 1; // seeds far apart, like the random ones a room gets
const family = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'P' + (i + 1) }));

function legal(G, was) {
  for (const p of G.players) {
    const say = `${was}, round ${G.round}: ${JSON.stringify(p)}`;
    assert.ok(Number.isInteger(p.coins) && p.coins >= 0, 'coins ' + say);
    assert.ok(Number.isInteger(p.stars) && p.stars >= 0, 'stars ' + say);
    assert.ok(Number.isInteger(p.snacks) && p.snacks >= 0 && p.snacks <= RULES.maxSnacks, 'snacks ' + say);
    assert.ok(board.nodes[p.node], 'place ' + say);
    assert.ok(!p.vehicle || VEHICLES[p.vehicle], 'ride ' + say);
    assert.ok(!p.ally || (ALLIES[p.ally.key] && p.ally.turns >= 0 && !(p.vehicle && ALLIES[p.ally.key].cow)), 'helper ' + say);
  }
  assert.equal(new Set(G.stars.map(s => s.loc)).size, 2, 'two stars in two places');
  assert.ok(G.stars.filter(s => s.near).length < 2, 'never both stars on the walking side');
}

// Somebody who taps at random. Every question the rules ask has to be answerable.
function randomHost(G) {
  const pick = l => l[Math.floor(G.rng() * l.length)], seen = {}, cows = () => G.players.filter(p => p.ally && ALLIES[p.ally.key].cow); let pen = null;
  const host = new Proxy({
    choose(p, q) {
      assert.ok(q.title && q.text && q.options.length > 1 && q.options.length <= 9, 'a card with 2 to 9 choices, so number keys reach them all: ' + q.title);
      assert.equal(new Set(q.options.map(o => o.id)).size, q.options.length); for (const o of q.options) assert.ok(!(o.cost > p.coins), `${p.name} cannot pay for ${o.label}`);
      for (const o of q.options) if (o.id.startsWith('v:')) assert.ok(!p.vehicle || o.cost > VEHICLES[p.vehicle].cost, 'only a better ride is for sale');
      return pick(q.options).id;
    },
    event(p, title) { if (title === 'Shadow got out') assert.equal(cows().length, 0); if (title === 'Cow roundup') { pen = cows(); assert.ok(pen.length); seen.roundup = (seen.roundup || 0) + 1; } },
    teleport(list) { if (!pen) return; assert.deepEqual(list, pen, 'everybody with a cow goes, nobody else'); for (const p of pen) assert.ok(p.node === board.byKey.CP.id && !p.ally); pen = null; },
    direction(p, ways, left) {
      assert.ok(ways.length > 1 && left > 0); for (const w of ways) assert.ok(canUse(p, w.road));
      return pick(ways).to;
    },
    ready(p, dice) { assert.ok(dice.length); return pick([1, 'snack', 'junk']); }, // junk and a snack nobody has count as a plain roll
    snack(p, dice) { assert.ok(dice.at(-1).snack && dice.filter(d => d.snack).length === 1); },
    minigame() { award(G, [pick(G.players).id], miniPrize(G)); G.lastMini = pickMini(G); },
    intro(m) { assert.ok(QUICK[m.key] && m.ids.length === 2 && m.ids[0] !== m.ids[1] && (!m.duel || QUICK[m.key].short)); seen['quick ' + m.key] = (seen['quick ' + m.key] || 0) + 1; return pick(['play', 'play', 'play', 'game', 'who']); },
    move(m, seats) { assert.ok(seats.length); const was = JSON.stringify(m.s); const l = seats.map(seat => (G.rng() < 0.03 ? 'junk' : QUICK[m.key].auto(m.s, seat, G.rng))); assert.equal(JSON.stringify(m.s), was, m.key + ' changed before a move'); return l; },
  }, { get: (own, k) => async (...a) => { seen[k] = (seen[k] || 0) + 1; legal(G, k); return own[k]?.(...a); } });
  return { host, seen };
}

for (const mini of ['mario', 'quick']) test(`300 random games stay legal and end: ${mini}`, async () => {
  const all = {};
  for (let g = 0; g < 300; g++) {
    const rounds = [10, 15, 20, 25][g % 4], n = mini === 'quick' ? 2 + (g % 7) : 5 + (g % 4), G = createGame({ players: family(n), rounds, rng: seeded(g * 7919 + 11), board, mini }), { host, seen } = randomHost(G);
    await rollOrder(G, host);
    let turns = 0; while (!G.over) { assert.ok(turns++ < rounds * 8, 'game never ends'); await takeTurn(G, host); legal(G, 'turn'); }
    assert.equal(turns, rounds * G.players.length); assert.equal(mini === 'quick' ? seen.won : seen.minigame, rounds); assert.equal(standings(G).length, G.players.length);
    if (mini === 'quick') { const n = G.players.map(p => G.vs[p.id] || 0); assert.ok(Math.max(...n) - Math.min(...n) <= 2, 'everybody gets about as many match-ups: ' + n); }
    for (const k in seen) all[k] = (all[k] || 0) + seen[k];
  }
  for (const k of ['choose', 'direction', 'starBought', 'starMoved', 'event', 'teleport', 'duel', 'round', 'space', 'note', 'snack', 'roundup', ...(mini === 'quick' ? QUICK_IDS.map(k => 'quick ' + k) : [])]) assert.ok(all[k] > 20, `${k} came up ${all[k]} times`);
});

test('every quick game: 2,000 random matches end, both seats win about as often, and saying the same moves again gives the same match', async () => {
  for (const key of QUICK_IDS) for (const one of [false, true]) {
    const g = QUICK[key], wins = [0, 0];
    for (let i = 0; i < 1000; i++) {
      const play = said => { const rng = lcg(far(i)), luck = lcg(far(i + 5000)), s = g.start(rng, one), log = []; let n = 0;
        while (s.win == null) { assert.ok(n++ < 400, key + ' never ends'); const seats = g.todo(s); assert.ok(seats.length && seats.length < 3, key); for (const [k, seat] of seats.entries()) { const mv = said ? said[log.length] : g.auto(s, seat, luck); log.push(mv); assert.equal(g.move(s, seat, mv, rng), true, `${key} ${JSON.stringify(mv)} ${JSON.stringify(s)}`); assert.equal(g.move(s, 1 - seat, 'junk', rng), false, key); } }
        return { log, end: JSON.stringify(s), win: s.win }; };
      const a = play(), b = play(a.log); assert.equal(a.end, b.end, key); wins[a.win]++;
    }
    assert.ok(Math.abs(wins[0] - 500) < 90, `${key}: ${wins}`);
  }
});

test('phones in a room: the same seed and the same answers give the same game', async () => {
  for (let g = 0; g < 40; g++) {
    const run = async said => {
      const G = createGame({ players: family(2 + (g % 7)), rounds: 10, rng: lcg(far(g)), board: buildBoard(), mini: 'quick' }), luck = lcg(far(g + 900)), log = [], pick = l => l[Math.floor(luck() * l.length)], ask = f => { log.push(said ? said[log.length] : f()); return log.at(-1); };
      const host = new Proxy({ choose: (p, q) => ask(() => pick(q.options).id), direction: (p, w) => ask(() => pick(w).to), ready: () => ask(() => pick([1, 'snack'])), intro: () => ask(() => 'play'), move: (m, seats) => seats.map(s => ask(() => QUICK[m.key].auto(m.s, s, luck))) }, { get: (o, k) => async (...a) => o[k]?.(...a) });
      await rollOrder(G, host); while (!G.over) await takeTurn(G, host); const { board: b, rng, ...rest } = G; return { log, end: JSON.stringify(rest) };
    };
    const a = await run(), b = await run(a.log); assert.equal(a.end, b.end);
  }
});

test('the more a ride costs, the higher it rolls', () => {
  const by = Object.entries(VEHICLES).sort((a, b) => a[1].cost - b[1].cost), top = by.map(([vehicle]) => diceFor({ vehicle }).reduce((s, d) => s + d.sides, 0));
  assert.deepEqual(by.map(([k, v]) => [k, v.cost]), [['quad', 10], ['cart', 15], ['mule', 20], ['canam', 30]]); assert.deepEqual(top, [16, 18, 20, 30]); assert.equal(diceFor({}).length, 1);
});

test('no two arrows say the same, and the star count is right', () => {
  const G = createGame({ players: family(5), rng: seeded(5), board }), p = G.players[0];
  for (let gear = 0; gear < 8; gear++) {
    Object.assign(p, { vehicle: gear & 1 ? 'cart' : null, tractor: !!(gear & 2), truck: !!(gear & 4) });
    for (const n of board.nodes) for (const star of ['H', 'FM', 'Y', 'SH', 'B', 'MT']) { // a turn can start in the middle of a road too, with two ways to go
      p.node = n.id; const edges = n.nb.filter(e => canUse(p, e.road)); if (edges.length < 2 || n.loc === star) continue;
      G.stars = [{ loc: star, value: 1, age: 0 }]; const ways = arrows(G, p, edges), names = ways.map(w => w.toward), way = ways.find(w => w.star);
      assert.equal(new Set(names).size, names.length, `${n.key || n.id}, gear ${gear}: ${names}`); assert.ok(names.every(l => LOCS[l]), `${n.key || n.id}, gear ${gear}: ${names}`);
      assert.ok(ways.filter(w => w.star || w.ride).length <= 1); if (gear === 7) assert.ok(way, `${n.key || n.id} to ${star}`);
      if (!way) continue;
      // Walk it: from the arrow, some route really gets there in that many spaces.
      let here = new Set([way.to]); for (let i = 1; i < way.star; i++) here = new Set([...here].flatMap(id => board.nodes[id].nb.filter(e => canUse(p, e.road) && e.to !== p.node).map(e => e.to)));
      assert.ok(here.has(board.byKey[star].id), `${n.key || n.id} to ${star} in ${way.star}`);
    }
  }
});

test('stars pull people out onto the farm', async () => {
  const walk = new Set(['H', 'CP', 'N']); let near = 0, all = 0, double = 0;
  for (let g = 0; g < 200; g++) {
    const G = createGame({ players: family(6), rounds: 10, rng: lcg(far(g)), board }), { host } = randomHost(G); assert.deepEqual(G.stars.map(s => walk.has(s.loc) && s.loc !== 'H'), [true, false], 'the first star is close, the second is not');
    await rollOrder(G, host); while (!G.over) { const was = new Set(G.stars); await takeTurn(G, host); for (const s of G.stars) if (!was.has(s)) { all++; near += walk.has(s.loc); double += s.value > 1; } }
  }
  assert.ok(near / all < 0.12, `${near} of ${all} new stars on the walking side`); assert.ok(double / all > 0.15, `${double} of ${all} are double`);
  const rich = board.nodes.filter(n => n.type === 'rich'); assert.ok(rich.length > 60 && rich.every(n => n.nb.every(e => !canUse({}, e.road)))); assert.ok(board.nodes.some(n => n.type === 'blue') && RULES.rich === 2 * RULES.blue);
});
