// Plays a whole farm game in real Chrome like a family would, and fails on any page error, stuck turn or bad score.
// A few turns in it starts over with New game, and checks that the first game is really gone.
// node dev/play.mjs [outFolder] [--game quick|superstars|jamboree|smp] [--size 1280x720] [--fast] [--rounds 2 (stop early)] [--shots 6] [--url https://...] [--phone] [--flat (no 3D)] [--players 4]
import { serve, launch } from './shot.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; }, out = args[0] && !args[0].startsWith('--') ? args[0] : null;
const fast = args.includes('--fast'), s = args.includes('--url') ? { url: opt('url'), close() {} } : await serve(), b = await launch(), [width, height] = opt('size', '1280x720').split('x').map(Number), errors = [];
const page = await b.newPage({ viewport: { width, height }, ...(args.includes('--phone') ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
page.on('pageerror', e => errors.push('page error: ' + e.stack?.slice(0, 600))); page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push('console: ' + m.text().slice(0, 400)); });
const url = new URL(s.url); if (args.includes('--flat')) url.searchParams.set('flat', ''); if (fast) url.searchParams.set('fast', ''); // very short waits, see farm/ui.js
await page.goto(url.href); await page.waitForFunction(() => window.__jam, null, { timeout: 60000 }); await page.waitForTimeout(1500);
let shots = 0; const max = +opt('shots', 6), snap = async name => { if (out && shots < max) { shots++; await page.screenshot({ path: `${out}/${name}.png` }); } };
if (opt('players')) { await page.click('#btnCount'); await page.click(`#countNums button >> nth=${opt('players') - 2}`); while (await page.locator('#countDone').isDisabled()) { await page.locator(/more/.test(await page.textContent('#countSay')) ? '#countWho .gpick:last-child' : '#countWho .gpick[aria-pressed=true]').last().click(); await page.waitForTimeout(420); } await page.click('#countDone'); await page.waitForTimeout(420); }
await page.click(`[data-game=${opt('game', 'quick')}]`); await snap('setup'); await page.click('#btnStart');
let steps = 0, again = false, same = 0, was = '', minis = 0, ties = 0; const t0 = Date.now(), seen = new Set();
const look = () => page.evaluate(() => { const G = window.__jam.farm.game, n = c => document.querySelectorAll('#fLabels ' + c).length; window.__old ||= G; return { fresh: G !== window.__old, round: G.round, players: G.players.length, names: n('.ptag'), places: n('.fl'), figures: window.__jam.farm.stage._debug.pawns.size, was: JSON.stringify([window.__old.round, window.__old.turn, window.__old.players]) }; });
let first = null;
for (;;) {
  const r = await page.evaluate(([n, max]) => {
    const G = window.__jam.farm?.game; if (!G) return { wait: 1 };
    const vis = e => e && e.checkVisibility({ visibilityProperty: true }) && !e.disabled, q = c => [...document.querySelectorAll(c)].filter(vis);
    const bad = G.players.find(p => p.coins < 0 || p.stars < 0 || p.snacks < 0 || !Number.isInteger(p.coins)); if (bad) return { bad: JSON.stringify(bad) };
    const state = [G.round, G.turn, G.players.map(p => p.node + ':' + p.coins + ':' + p.stars).join()].join('|'), pick = l => l[Math.floor(Math.random() * l.length)], hit = (e, what) => { e.click(); return { what, state }; };
    if (G.round > max) return { over: 1, state, winner: 'stopped early', players: G.players.length };
    if (q('.fcard.fin').length) return { over: 1, state, winner: document.querySelector('.fcard.fin h3').textContent, players: G.players.length };
    const qm = q('.qm'); if (qm.length) return hit(pick(qm), 'quick ' + (document.querySelector('.qk-name')?.textContent || 'move')); if (q('.fcard.qk').length) return { state: state + document.querySelector('.fcard.qk').innerHTML.length };
    if (q('.fcard.mg').length) {
      const done = q('.mgf .primary')[0]; if (done) { const w = document.querySelectorAll('.mg .mgp.win').length; if (w !== 1) return { bad: w + ' mini-game winners' }; return hit(done, 'mini'); }
      const flip = q('.mg button').find(e => /^Flip/.test(e.textContent) && !/Flip 7/.test(e.textContent)), chips = q('.mg .mgp:not(.win)'), tie = q('.mg button').find(e => e.textContent === "It's a tie");
      if (flip) return hit(flip, 'tie'); if (tie && n % 7 === 0) { tie.click(); q('.mg .mgp').slice(0, 2).forEach(e => e.click()); return { what: 'tie start', state }; } if (chips.length) return hit(pick(chips), 'chip'); return { state };
    }
    const o = q('.fopt'); if (o.length) return hit(Math.random() < 0.75 ? o[0] : pick(o), 'choice');
    const a = q('.farr'); if (a.length) return hit(pick(a), 'road');
    const eat = q('.fsnack[aria-pressed=false]')[0]; if (eat && Math.random() < 0.4) return hit(eat, 'snack'); const roll = q('.froll')[0]; if (roll) return hit(roll, 'roll');
    return { state };
  }, [steps, +opt('rounds', 99)]);
  if (r.bad) { errors.push('rules: ' + r.bad); break; }
  if (r.what) { if (r.what === 'mini') minis++; if (r.what === 'tie start') ties++; if (!seen.has(r.what)) { seen.add(r.what); await page.waitForTimeout(500); await snap(r.what.replace(' ', '-')); } }
  if (!again && steps > 25 && r.what === 'roll') { // right in the middle of a roll
    again = true; const a = await look(); await page.click('#btnNew'); await page.click('#newSame'); await page.waitForFunction(() => window.__jam.farm.game !== window.__old); await page.waitForTimeout(1500); const b = first = await look();
    if (!b.fresh || b.round !== 1 || b.names !== b.players || b.figures !== b.players || b.places !== a.places) { errors.push('second game: ' + JSON.stringify([a, b])); break; }
  }
  if (r.over) { await page.waitForTimeout(1500); await snap('final'); console.log(JSON.stringify({ winner: r.winner, players: r.players, minis, ties, startedOver: again, seconds: Math.round((Date.now() - t0) / 1000) })); break; }
  same = r.state === was && !r.what ? same + 1 : 0; was = r.state; if (same > 160) { errors.push('stuck at ' + was); await page.screenshot({ path: `${out || '/tmp'}/stuck.png` }); break; }
  if (steps++ > 60000 || errors.length > 5) { errors.push('gave up'); break; }
  await page.waitForTimeout(fast ? 30 : 160);
}
if (again && (await look()).was !== first.was) errors.push('the first game kept playing after New game');
await b.close(); s.close(); if (errors.length) { console.log(errors.join('\n')); process.exit(1); } console.log('ok');
