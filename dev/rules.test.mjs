// The rules on their own, no screen: node --test dev/rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBoard, createGame, rollOrder, takeTurn, arrows, award, miniPrize, canUse, pickMini, standings, RULES, ALLIES, VEHICLES, LOCS } from '../farm/core.js';

const board = buildBoard();
const seeded = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; // same games every run, so a failure can be played again
const family = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'P' + (i + 1) }));

function legal(G, was) {
  for (const p of G.players) {
    const say = `${was}, round ${G.round}: ${JSON.stringify(p)}`;
    assert.ok(Number.isInteger(p.coins) && p.coins >= 0, 'coins ' + say);
    assert.ok(Number.isInteger(p.stars) && p.stars >= 0, 'stars ' + say);
    assert.ok(p.energy >= 0 && p.energy <= 100, 'energy ' + say);
    assert.ok(Number.isInteger(p.snacks) && p.snacks >= 0 && p.snacks <= RULES.maxSnacks, 'snacks ' + say);
    assert.ok(board.nodes[p.node], 'place ' + say);
    assert.ok(!p.vehicle || VEHICLES[p.vehicle], 'ride ' + say);
    assert.ok(!p.ally || (ALLIES[p.ally.key] && p.ally.turns >= 0 && !(p.vehicle && ALLIES[p.ally.key].cow)), 'helper ' + say);
  }
  assert.equal(new Set(G.stars.map(s => s.loc)).size, 2, 'two stars in two places');
}

// Somebody who taps at random. Every question the rules ask has to be answerable.
function randomHost(G) {
  const pick = l => l[Math.floor(G.rng() * l.length)], seen = {};
  const host = new Proxy({
    choose(p, q) {
      assert.ok(q.title && q.text && q.options.length > 1 && q.options.length <= 9, 'a card with 2 to 9 choices, so number keys reach them all: ' + q.title);
      assert.equal(new Set(q.options.map(o => o.id)).size, q.options.length); for (const o of q.options) assert.ok(!(o.cost > p.coins), `${p.name} cannot pay for ${o.label}`);
      return pick(q.options).id;
    },
    direction(p, ways, left) {
      assert.ok(ways.length > 1 && left > 0); for (const w of ways) assert.ok(canUse(p, w.road));
      return pick(ways).to;
    },
    minigame() { award(G, [pick(G.players).id], miniPrize(G)); G.lastMini = pickMini(G); },
  }, { get: (own, k) => async (...a) => { seen[k] = (seen[k] || 0) + 1; legal(G, k); return own[k]?.(...a); } });
  return { host, seen };
}

test('300 random games stay legal and end', async () => {
  const all = {};
  for (let g = 0; g < 300; g++) {
    const rounds = [10, 15, 20, 25][g % 4], G = createGame({ players: family(5 + (g % 4)), rounds, rng: seeded(g * 7919 + 11), board }), { host, seen } = randomHost(G);
    await rollOrder(G, host);
    let turns = 0; while (!G.over) { assert.ok(turns++ < rounds * 8, 'game never ends'); await takeTurn(G, host); legal(G, 'turn'); }
    assert.equal(turns, rounds * G.players.length); assert.equal(seen.minigame, rounds); assert.equal(standings(G).length, G.players.length);
    for (const k in seen) all[k] = (all[k] || 0) + seen[k];
  }
  for (const k of ['choose', 'direction', 'starBought', 'starMoved', 'event', 'teleport', 'duel', 'round', 'space', 'note']) assert.ok(all[k] > 20, `${k} came up ${all[k]} times`);
});

test('no two arrows say the same, and the star count is right', () => {
  const G = createGame({ players: family(5), rng: seeded(5), board }), p = G.players[0];
  for (let gear = 0; gear < 8; gear++) {
    Object.assign(p, { vehicle: gear & 1 ? 'cart' : null, tractor: !!(gear & 2), truck: !!(gear & 4) });
    for (const n of board.nodes) for (const star of ['H', 'FM', 'Y', 'SH', 'B', 'MT']) { // a turn can start in the middle of a road too, with two ways to go
      p.node = n.id; const edges = n.nb.filter(e => canUse(p, e.road)); if (edges.length < 2 || n.loc === star) continue;
      G.stars = [{ loc: star, value: 1, age: 0 }]; const ways = arrows(G, p, edges), names = ways.map(w => w.toward), way = ways.find(w => w.star);
      assert.equal(new Set(names).size, names.length, `${n.key || n.id}, gear ${gear}: ${names}`); assert.ok(names.every(l => LOCS[l]), `${n.key || n.id}, gear ${gear}: ${names}`);
      assert.ok(ways.filter(w => w.star || w.cart).length <= 1); if (gear === 7) assert.ok(way, `${n.key || n.id} to ${star}`);
      if (!way) continue;
      // Walk it: from the arrow, some route really gets there in that many spaces.
      let here = new Set([way.to]); for (let i = 1; i < way.star; i++) here = new Set([...here].flatMap(id => board.nodes[id].nb.filter(e => canUse(p, e.road) && e.to !== p.node).map(e => e.to)));
      assert.ok(here.has(board.byKey[star].id), `${n.key || n.id} to ${star} in ${way.star}`);
    }
  }
});
