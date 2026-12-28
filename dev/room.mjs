// Several real browsers in one room: a leader, two more phones and a TV that only watches play a whole game together.
// One phone loses its signal, one reloads in the middle, one is taken out and comes back, and the leader goes away. In the end all of them must hold the same game.
// node dev/room.mjs [outFolder] [--rounds 10] [--game superstars] [--server https://...  (default: a local copy of server/)] [--url https://...] [--only signal,reload,out,leader (which trouble; none = just play)]
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { serve, launch } from './shot.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; }, out = args[0] && !args[0].startsWith('--') ? args[0] : null, rest = ms => new Promise(r => setTimeout(r, ms));
const live = args.includes('--url'), port = 10000 + process.pid % 4000 /* two tests at once do not meet */, root = new URL('..', import.meta.url).pathname, wrangler = process.env.WRANGLER || root + 'server/node_modules/.bin/wrangler'; // npm install in server/ first
let worker = null, server = opt('server', live ? '' : `http://localhost:${port}`);
if (!live && !args.includes('--server')) {
  worker = spawn(wrangler, ['dev', '--port', port, '--inspector-port', port + 5000, '--persist-to', mkdtempSync(join(tmpdir(), 'jam-')), '--show-interactive-dev-session=false'], { cwd: root + 'server', detached: true, stdio: 'ignore', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  for (let i = 0; ; i++) { try { await fetch(server + '/api/rooms/ZZZZ'); break; } catch { assert.ok(i < 150, 'the room server did not start'); await rest(200); } }
}
process.on('uncaughtException', e => { console.log('the test itself broke:', e.message); stop(2); });
const s = live ? { url: opt('url'), close() {} } : await serve(), b = await launch(), errors = [], home = new URL(s.url); home.searchParams.set('fast', ''); if (server) home.searchParams.set('server', server);
setTimeout(() => { console.log('out of time'); stop(1); }, 1000 * opt('limit', 170)); // never leaves a server or a browser behind
const stop = async code => { await b.close().catch(() => {}); s.close(); try { if (worker) process.kill(-worker.pid, 'SIGTERM'); } catch { console.log('the room server had stopped by itself'); code ||= 1; } process.exit(code); };
const phone = async (name, size, flat) => {
  const ctx = await b.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: size[0] < 1000 }), page = await ctx.newPage(), url = new URL(home); if (flat) url.searchParams.set('flat', '');
  page.setDefaultTimeout(20000); page.on('pageerror', e => errors.push(`${name}: ${e.stack?.slice(0, 500)}`)); page.on('console', m => { if (m.type() === 'error' && !/favicon|WebSocket|ERR_INTERNET|Failed to load resource/.test(m.text())) errors.push(`${name}: ${m.text().slice(0, 300)}`); });
  const p = { name, ctx, page, url: url.href, async open(hash = '') { await page.goto(url.href + hash); await page.waitForFunction(() => window.__jam, null, { timeout: 60000 }); } }; return p;
};
const enter = async (p, who, code) => { const { page } = p; if (!await page.locator('#joinBox').isVisible()) await page.click('[data-on=phones]'); await page.locator('.jwho', { hasText: who }).click(); if (who === 'Somebody else') await page.fill('#joinName', p.name); await rest(450); /* the app ignores a second tap on the same spot sooner than that */ if (code) await page.fill('#joinCode', code); const inside = page.waitForFunction(() => window.__jam.net.room, null, { timeout: 15000 }) /* during a game the board opens at once */, tap = () => page.click(code ? '#joinGo' : '#joinNew', { timeout: 2000 }).catch(() => {}); let there = false; inside.then(() => { there = true; }, () => {}); await tap(); for (let i = 0; i < 40 && !there; i++) await rest(100); if (!there) await tap(); await inside.catch(async () => { throw new Error(`${p.name} could not get in: ${await page.textContent('#toast')}`); }); return page.evaluate(() => window.__jam.net.code); };
const snap = async (p, name) => { if (out) await p.page.screenshot({ path: `${out}/${name}-${p.name}.png` }); };
// Presses whatever this phone may press, like somebody in a hurry.
const robot = p => p.page.evaluate(() => {
  const vis = e => e.checkVisibility({ visibilityProperty: true }) && !e.disabled, q = c => [...document.querySelectorAll(c)].filter(vis), l = [...q('.fcard .qm'), ...q('.fopt'), ...q('.farr'), ...q('.froll'), ...q('.fsnack[aria-pressed=false]'), ...q('.mg .mgf .primary')]; const e = l[Math.floor(Math.random() * l.length)] || q('.mg .mgp')[0]; if (e) e.click();
  const { net, farm } = window.__jam, G = farm?.game; return { pressed: e?.className || '', round: G?.round, over: !!document.querySelector('.fcard.fin') };
}).catch(() => ({}));
const print = p => p.page.evaluate(() => { const { net, farm } = window.__jam, G = farm?.game; return G && { asked: net.asked, state: JSON.stringify([G.round, G.turn, G.order, G.players, G.stars, G.vs, G.deck, G.winner]) }; });
const t0 = Date.now(), note = s => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${s}`);
async function same(list, when) { // hands off, then everybody must stand at the same question with the same game
  let l; for (let i = 0; i < 120; i++) { l = await Promise.all(list.map(print)); if (l.every(x => x && x.asked === l[0].asked && x.state === l[0].state)) return note(`${when}: all the same, ${l[0].asked} answers`); await rest(100); }
  await Promise.all(list.map(p => snap(p, 'apart'))); throw new Error(`${when}: the phones do not show the same game\n${l.map((x, i) => list[i].name + ' ' + x?.asked + ' ' + x?.state.slice(0, 700)).join('\n')}`);
}
const play = async (list, until) => { let t = Date.now(); for (;;) { const l = await Promise.all(list.map(robot)); if (until(l)) return l; if (l.some(x => x.pressed)) t = Date.now(); if (Date.now() - t > 30000) { // long enough for the room to notice that a phone is gone
    await Promise.all(list.map(p => snap(p, 'stuck'))); throw new Error('stuck: ' + JSON.stringify(await Promise.all(list.map(p => p.page.evaluate(() => { const { net } = window.__jam, r = net.room; return [net.asked, net.ahead(), net.got(net.asked - 1) ?? '-', net.got(net.asked) ?? '-', net.leads(), r?.leader, r?.players.map(q => q.name + ':' + q.by + (net.may(q.id) ? '!' : '')).join(' '), document.querySelector('.qk-foot')?.innerHTML.slice(0, 200)]; }))) ) + JSON.stringify(l) + JSON.stringify(await Promise.all(list.map(print))).slice(0, 900)); } await rest(25); } };
const inGame = p => p.page.waitForFunction(() => window.__jam.farm?.game, null, { timeout: 30000 }).catch(async () => { await snap(p, 'no-game'); throw new Error(`${p.name}: the game did not start. ${JSON.stringify(await p.page.evaluate(() => { const { S, net } = window.__jam; return [S.phase, S.play, net.code, net.connected(), net.room?.phase, net.room?.g, document.querySelector('#toast').textContent]; }))}`); });
const round = n => l => l.some(x => x.round >= n || x.over);
try {
  const dad = await phone('Dad', [844, 390]), kin = await phone('Kinleigh', [390, 844]), cuz = await phone('Cousin', [240, 320], true), tv = await phone('TV', [1280, 720]), all = [dad, kin, cuz, tv]; await Promise.all(all.map(p => p.open()));
  const code = await enter(dad, 'Dad'); assert.match(code, /^[A-Z]{4}$/); await kin.open('#join=' + code); await Promise.all([enter(kin, 'Kinleigh', code), enter(cuz, 'Somebody else', code), enter(tv, 'TV', code)]);
  await dad.page.waitForFunction(() => window.__jam.S.players.length === 3); assert.deepEqual((await dad.page.evaluate(() => window.__jam.S.players.map(p => p.name))).sort(), ['Cousin', 'Dad', 'Kinleigh']);
  assert.equal(await kin.page.locator('#btnStart').isVisible(), false, 'only the leader starts'); await rest(600); await Promise.all(all.map(p => snap(p, 'lobby')));
  const many = async n => { await dad.page.click('#btnCount'); await dad.page.click(`#countNums button >> nth=${n - 2}`); await rest(450); await dad.page.click('#countDone'); }, says = t => Promise.all([dad, kin].map(p => p.page.waitForFunction(t => document.querySelector('#countText').textContent === t, t)));
  await many(5); await says('3 of 5 players are in'); assert.equal(await kin.page.locator('#btnCount').isDisabled(), true); await snap(dad, 'count'); await many(3); await says('3 players'); await rest(450);
  await dad.page.click('#roomShow'); await rest(300); await snap(dad, 'invite'); await dad.page.keyboard.press('Escape');
  let people = 3; if (opt('game', 'quick') !== 'quick') { // Mario Party needs four: a kid without a phone plays on Dad's
    for (; people < 4; people++) { await dad.page.click('.addp'); await dad.page.waitForFunction(n => window.__jam.S.players.length > n, people); await rest(450); } await dad.page.click(`[data-game=${opt('game')}]`); await tv.page.waitForFunction(g => window.__jam.S.game === g, opt('game')); }
  if (+opt('rounds', 10) > 10) await dad.page.click(`[data-rounds="${opt('rounds')}"]`); await dad.page.click('#btnStart');
  await Promise.all(all.map(inGame)); await play(all, round(2)); await same(all, 'after a round'); await Promise.all(all.map(p => snap(p, 'round2')));
  let n = 2; const next = () => round(++n);
  const trouble = {
    async signal() { await cuz.ctx.setOffline(true); await play([dad, kin, tv], next()); await same([dad, kin, tv], 'one phone without signal'); await cuz.ctx.setOffline(false); await play(all, next()); await same(all, 'signal is back'); },
    async reload() { await kin.open(); await inGame(kin); await play(all, next()); await same(all, 'after a reload'); },
    async out() {
      await dad.page.click('#btnRoom'); await dad.page.locator('#roomList li', { hasText: 'Cousin' }).locator('button').click(); await dad.page.click('#sureYes'); await dad.page.keyboard.press('Escape'); await cuz.page.waitForFunction(() => window.__jam.S.phase === 'setup' && !window.__jam.net.code);
      await play([dad, kin, tv], next()); await same([dad, kin, tv], 'one was taken out'); await enter(cuz, 'Somebody else', code); await inGame(cuz); await play(all, next()); await same(all, 'and came back');
    },
    async leader() { await dad.page.goto('about:blank'); await Promise.any([kin, cuz].map(p => p.page.waitForFunction(() => window.__jam.net.leads(), null, { timeout: 30000 }))); await play([kin, cuz, tv], next()); await same([kin, cuz, tv], 'the leader is gone'); await dad.open(); await inGame(dad); await dad.page.waitForFunction(() => window.__jam.net.leads()); await play(all, next()); await same(all, 'the leader is back'); },
  };
  for (const k of opt('only', 'signal,reload,out,leader').split(',')) await trouble[k]?.();
  await play(all, l => l.every(x => x.over)); await same(all, 'at the end'); await Promise.all(all.map(p => snap(p, 'end')));
  await dad.page.locator('.fcard.fin .primary').click(); await dad.page.click('#newPlayers'); await Promise.all(all.map(p => p.page.waitForFunction(() => window.__jam.S.phase === 'setup' && window.__jam.net.code))); assert.equal(await kin.page.evaluate(() => window.__jam.S.players.length), people);
  if (errors.length) throw new Error(errors.slice(0, 6).join('\n')); console.log('ok'); await stop(0);
} catch (e) { console.log(e.message, errors.slice(0, 5).join('\n')); await stop(1); }
