// Quick head to head games: the rules only, no screen. Two seats, 0 and 1.
// Every phone in a room plays the same rules with the same moves, so nothing in here may use Math.random, the clock or the page.
// start(rng, one) -> s    one = a single point wins (somebody landed on somebody), else two
// todo(s) -> seats that move now. Two seats move at the same time, and neither sees the other's move until both are in.
// move(s, seat, mv, rng) -> false when it is not allowed. s.win is 0 or 1 when it is over; s.flip = it was a tie and a coin decided.
// auto(s, seat, rng) -> a move that is always allowed
const int = (rng, n) => Math.floor(rng() * n), other = seat => 1 - seat;
const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = int(rng, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const put = (s, i, c) => s.slice(0, i) + c + s.slice(i + 1), any = (l, rng) => l[int(rng, l.length)];
const flip = (s, rng) => { s.flip = true; s.win = int(rng, 2); };
const open = (str, c = '.') => [...str].flatMap((x, i) => (x === c ? [i] : []));
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

// Both do the same thing on their own, and the results are compared. The same result means another go; a third tie goes to the coin.
// seed: what each of them gets to see, so on one screen the second player learns nothing from watching the first.
const skill = (name, how, more, max, say, auto) => ({
  name, how, kind: 'skill', say, auto: (s, seat, rng) => auto(rng), start: rng => ({ go: 1, seed: [int(rng, 1e6), int(rng, 1e6)], got: [null, null], was: null }),
  todo: s => [0, 1].filter(i => s.got[i] === null),
  move(s, seat, v, rng) {
    if (s.got[seat] !== null || !isInt(v, 0, max)) return false;
    s.got[seat] = v; if (s.got.includes(null)) return true;
    const [a, b] = s.was = s.got;
    if (a !== b) s.win = (a > b) === more ? 0 : 1; else if (s.go === 3) flip(s, rng); else { s.go++; s.got = [null, null]; s.seed = [int(rng, 1e6), int(rng, 1e6)]; }
    return true;
  },
});

export const PEN = 3, SIDES = 2 * PEN * (PEN + 1); // fences: a field of 3 by 3 pens. Sides 0-11 lie flat (row by row), 12-23 stand up
export const penSides = i => { const r = Math.floor(i / PEN), c = i % PEN; return [r * PEN + c, (r + 1) * PEN + c, PEN * (PEN + 1) + r * (PEN + 1) + c, PEN * (PEN + 1) + r * (PEN + 1) + c + 1]; };
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const TOO_SOON = 5000, OFF = 10000; // quick draw: tapped before the signal. Count the cows: how far off times OFF, plus how long it took
export const GOAL = 20; // greedy pig

export const QUICK = {
  rps: {
    name: 'Rock, paper, scissors', how: 'Rock breaks scissors, scissors cut paper, paper covers rock.', kind: 'both', short: true,
    start: (rng, one) => ({ to: one ? 1 : 2, score: [0, 0], pick: [null, null], last: null }), // 0 rock, 1 paper, 2 scissors
    todo: s => [0, 1].filter(i => s.pick[i] === null), auto: (s, seat, rng) => int(rng, 3),
    move(s, seat, mv) {
      if (s.pick[seat] !== null || !isInt(mv, 0, 2)) return false;
      s.pick[seat] = mv; if (s.pick.includes(null)) return true;
      const [a, b] = s.last = s.pick, d = (a - b + 3) % 3; s.pick = [null, null];
      if (d) { const w = d === 1 ? 0 : 1; if (++s.score[w] === s.to) s.win = w; } return true;
    },
  },
  card: {
    name: 'Highest card', how: 'Pick a card. The higher one wins.', kind: 'turn', short: true,
    start: (rng, one) => ({ to: one ? 1 : 2, score: [0, 0], cards: shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], rng).slice(0, 9), gone: [], up: [null, null], first: int(rng, 2), last: null }), // 11 to 14: jack, queen, king, ace
    todo: s => [s.up[s.first] === null ? s.first : other(s.first)], auto: (s, seat, rng) => any(s.cards.map((c, i) => i).filter(i => !s.gone.includes(i) && !s.up.includes(i)), rng),
    move(s, seat, i) {
      if (seat !== this.todo(s)[0] || !isInt(i, 0, 8) || s.gone.includes(i) || s.up.includes(i)) return false;
      s.up[seat] = i; if (s.up.includes(null)) return true;
      const w = s.cards[s.up[0]] > s.cards[s.up[1]] ? 0 : 1; s.last = s.up; s.gone.push(...s.up); s.up = [null, null]; s.first = other(s.first);
      if (++s.score[w] === s.to) s.win = w; return true;
    },
  },
  fences: {
    name: 'Fences', how: 'Put up one side at a time. Close a pen and it is yours, and you go again.', kind: 'turn',
    start: rng => ({ sides: '.'.repeat(SIDES), pens: '.'.repeat(PEN * PEN), turn: int(rng, 2), last: null, score: [0, 0] }),
    todo: s => [s.turn], auto: (s, seat, rng) => any(open(s.sides), rng),
    move(s, seat, i) {
      if (seat !== s.turn || !isInt(i, 0, SIDES - 1) || s.sides[i] !== '.') return false;
      s.sides = put(s.sides, i, String(seat)); s.last = i; let got = 0;
      for (let p = 0; p < PEN * PEN; p++) if (s.pens[p] === '.' && penSides(p).every(x => s.sides[x] !== '.')) { s.pens = put(s.pens, p, String(seat)); got++; }
      s.score[seat] += got; if (!got) s.turn = other(seat); if (!s.pens.includes('.')) s.win = s.score[0] > s.score[1] ? 0 : 1; return true; // nine pens, so never a tie
    },
  },
  ttt: {
    name: 'Tic-tac-toe', how: 'Three in a row wins. A tie goes to a coin flip.', kind: 'turn',
    start: rng => ({ b: '.'.repeat(9), turn: int(rng, 2), last: null, line: null }), todo: s => [s.turn], auto: (s, seat, rng) => any(open(s.b), rng),
    move(s, seat, i, rng) {
      if (seat !== s.turn || !isInt(i, 0, 8) || s.b[i] !== '.') return false;
      s.b = put(s.b, i, String(seat)); s.last = i; s.turn = other(seat); s.line = LINES.find(l => l.every(k => s.b[k] === String(seat))) || null;
      if (s.line) s.win = seat; else if (!s.b.includes('.')) flip(s, rng); return true;
    },
  },
  pig: {
    name: 'Greedy pig', how: `Keep rolling to fill the pot, or bank it. A one loses the pot. First to ${GOAL}.`, kind: 'turn',
    start: rng => ({ score: [0, 0], pot: 0, die: null, turn: int(rng, 2), last: null }), todo: s => [s.turn], auto: s => (s.pot && (s.pot > 7 || s.score[s.turn] + s.pot >= GOAL) ? 'bank' : 'roll'),
    move(s, seat, mv, rng) {
      if (seat !== s.turn) return false;
      if (mv === 'roll') { s.die = 1 + int(rng, 6); if (s.die > 1) { s.pot += s.die; s.last = null; } else { s.last = { seat, lost: s.pot }; s.pot = 0; s.turn = other(seat); } return true; }
      if (mv !== 'bank' || !s.pot) return false;
      s.score[seat] += s.pot; s.last = { seat, kept: s.pot }; s.pot = 0; s.die = null; if (s.score[seat] >= GOAL) s.win = seat; else s.turn = other(seat); return true;
    },
  },
  pairs: {
    name: 'Barn pairs', how: 'Turn over two. A match is yours, and you go again.', kind: 'turn', // the two that did not match stay up until the next card, so both get to see them
    start: rng => ({ deck: shuffle([0, 0, 1, 1, 2, 2, 3, 3, 4, 4], rng), got: '.'.repeat(10), up: [], turn: int(rng, 2), score: [0, 0] }),
    todo: s => [s.turn], auto: (s, seat, rng) => any(open(s.got).filter(i => s.up.length !== 1 || s.up[0] !== i), rng),
    move(s, seat, i) {
      if (seat !== s.turn || !isInt(i, 0, 9) || s.got[i] !== '.' || (s.up.length === 1 && s.up[0] === i)) return false;
      if (s.up.length !== 1) { s.up = [i]; return true; }
      const a = s.up[0]; s.up = [a, i]; if (s.deck[a] !== s.deck[i]) { s.turn = other(seat); return true; }
      s.got = put(put(s.got, a, String(seat)), i, String(seat)); s.score[seat]++; if (!s.got.includes('.')) s.win = s.score[0] > s.score[1] ? 0 : 1; return true; // five pairs, so never a tie
    },
  },
  draw: { ...skill('Quick draw', 'Wait for the rooster, then tap as fast as you can. Too soon loses.', false, TOO_SOON, v => (v === TOO_SOON ? 'Too soon!' : `${(v / 1000).toFixed(2)} seconds`), rng => 200 + int(rng, 500)), short: true },
  taps: { ...skill('Milk race', 'Tap as fast as you can to fill the bucket.', true, 200, v => `${v} tap${v === 1 ? '' : 's'}`, rng => 15 + int(rng, 30)), short: true },
  stop: { ...skill('Park the tractor', 'Tap to stop the tractor right on the line.', false, 1000, v => (v < 10 ? 'Right on the line!' : `${Math.round(v / 10)} inch${Math.round(v / 10) === 1 ? '' : 'es'} off`), rng => int(rng, 400)), short: true }, // tenths of an inch
  count: skill('Count the cows', 'Look fast! How many cows ran by? The closest wins, then the quickest.', false, 99 * OFF, v => (v < OFF ? `Just right, ${(v / 1000).toFixed(1)} seconds` : `Off by ${Math.floor(v / OFF)}`), rng => int(rng, 4) * OFF + 500 + int(rng, 3000)),
  odd: skill('Odd one out', 'One animal does not match. Tap it first.', false, 60000, v => `${(v / 1000).toFixed(1)} seconds`, rng => 800 + int(rng, 5000)),
};
export const QUICK_IDS = Object.keys(QUICK);
