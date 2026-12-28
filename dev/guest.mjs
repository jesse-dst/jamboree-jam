// Checks the guest character picker in real Chrome: node dev/guest.mjs [outFolder] [--size 1280x720] [--url https://...] [--query "?flat"]
import { serve, launch } from './shot.mjs';
import assert from 'node:assert/strict';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; }, out = args[0] && !args[0].startsWith('--') ? args[0] : null;
const s = args.includes('--url') ? { url: opt('url'), close() {} } : await serve(), b = await launch(), [width, height] = opt('size', '1280x720').split('x').map(Number), page = await b.newPage({ viewport: { width, height } }), errors = [];
page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.stack?.slice(0, 500)));
const open = async () => { await page.goto(s.url + opt('query', '')); await page.waitForFunction(() => window.__jam, null, { timeout: 40000 }); }, players = () => page.evaluate(() => window.__jam.S.players.map(p => [p.name, p.who || p.guest, p.look].join(' ')));
const tall = (id, where) => page.evaluate(([id, where]) => { const p = (where === 'farm' ? window.__jam.farm.stage : window.__jam.stage)._debug?.pawns.get(id); return p && +(p.who || p.p || p.person).height.toFixed(2); }, [id, where]);
const more = async () => { const n = await page.locator('.prow').count(); await page.click('#btnCount'); await page.click(`#countNums button >> nth=${n - 1}`); assert.equal(await page.locator('#countDone').isDisabled(), true, 'one more to pick'); await page.locator('#countWho .gpick', { hasText: 'Somebody else' }).click(); await page.waitForTimeout(450); await page.click('#countDone'); assert.equal(await page.locator('.prow').count(), n + 1); };
const add = async name => { await more(); await page.keyboard.type(name); await page.keyboard.press('Enter'); }, row = n => page.locator('.prow .look').nth(n), fits = async () => assert.equal(await page.evaluate(() => { const g = document.querySelector('#lookWho'), over = [...g.children].some(b => b.firstChild.offsetWidth > b.clientWidth); return over || g.scrollHeight > g.clientHeight + 1; }), false, 'all eight fit without scrolling'), snap = n => out && page.screenshot({ path: `${out}/${n}.png` });
try {
  await open(); await add('Bob'); await more(); await page.keyboard.type('Sam');
  const at = await page.locator('.prow .look svg').nth(1).boundingBox(); await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2); // straight from typing the name to the pencil
  assert.equal(await page.textContent('#dlgLook[open] h2'), "Pick Sam's character"); await page.keyboard.press('Escape'); assert.equal(await row(7).getAttribute('aria-label'), 'Pick a character for Sam');
  assert.deepEqual((await players()).slice(6), ['Bob 1 1', 'Sam 6 6'], 'two guests, two different people');
  await row(6).click(); await page.click('#dlgLook .gpick[title=Grandpa]'); await page.waitForTimeout(900); await snap('picker');
  assert.equal(await page.locator('#dlgLook .gpick[aria-pressed=true]').textContent(), 'Grandpa'); assert.equal(await page.locator('.gcol:visible').count(), 0, 'no colors left to offer');
  if (!opt('query', '')) assert.equal(await page.locator('#dlgLook .gpic.ph').count(), 8, 'eight pictures');
  await fits();
  await page.click('#dlgLook .primary'); await snap('lobby');
  assert.equal((await players())[6], 'Bob 7 1', 'Grandpa, same color'); await page.waitForFunction(() => document.activeElement.classList.contains('look')); // the close event puts the keyboard back on the row a moment later
  await row(7).click(); await page.click('#dlgLook .gpick[title=Man]'); await page.keyboard.press('Escape');
  await row(0).click(); assert.equal(await page.locator('dialog[open]').count(), 0, 'family keep their own look');
  await page.click('.prow .rm >> nth=5'); await row(5).click(); assert.equal(await page.locator('.gcol:enabled').count(), 2, 'their own color and the free one'); await page.waitForTimeout(900); await fits(); await snap('colors'); await page.click('.gcol[title=pink]'); await page.keyboard.press('Escape');
  await open(); const now = (await players()).slice(5); assert.deepEqual(now, ['Bob 7 0', 'Sam 3 6'], 'saved with the new color');
  if (!opt('query', '')) {
    const ids = await page.evaluate(() => window.__jam.S.players.slice(5).map(p => p.id)); assert.deepEqual([await tall(ids[0]), await tall(ids[1])], [2.51, 2.52], 'the grown-ups stand in the barnyard');
    await page.click('#btnStart'); await page.waitForFunction(() => window.__jam.farm?.game, null, { timeout: 40000 }); assert.deepEqual([await tall(ids[0], 'farm'), await tall(ids[1], 'farm')], [2.51, 2.52], 'and on the farm'); await page.waitForTimeout(2500); await snap('farm');
  }
  await page.evaluate(() => { const k = 'jamboree.roster.v5', a = JSON.parse(localStorage.getItem(k)); a.forEach(q => delete q.guest); a[6].guest = 99; localStorage.setItem(k, JSON.stringify(a)); });
  await open(); assert.deepEqual((await players()).slice(5), ['Bob 0 0', 'Sam 6 6'], 'players saved before guests could pick stay as they were');
  // How many: two sit out, Mario Party still works with four, and with three it is Quick games again.
  await page.evaluate(() => localStorage.clear()); await open(); const out = async (n, ...names) => { await page.click('#btnCount'); await page.click(`#countNums button >> nth=${n - 2}`); for (const name of names) { assert.equal(await page.locator('#countDone').isDisabled(), true); await page.locator('#countWho .gpick', { hasText: name }).click(); await page.waitForTimeout(420); } await page.click('#countDone'); return page.evaluate(() => [window.__jam.S.players.map(p => p.name).join(), window.__jam.S.game]); };
  assert.deepEqual(await out(4, 'Mom', 'Ky'), ['Dad,Kinleigh,Haizley,Charley', 'quick']); await page.click('[data-game=superstars]'); assert.equal(await page.evaluate(() => window.__jam.S.game), 'superstars'); assert.equal(await page.locator('.prow .rm:enabled').count(), 0, 'no fewer than four for Mario Party');
  assert.deepEqual(await out(3, 'Dad'), ['Kinleigh,Haizley,Charley', 'quick']); assert.deepEqual(await out(5, 'Dad', 'Mom'), ['Kinleigh,Haizley,Charley,Dad,Mom', 'quick']); await open(); assert.equal(await page.locator('.prow').count(), 5, 'and it is remembered');
  // Whoever sits out keeps their picture and name, also after closing the page, and the number follows the faces when nobody picked one first.
  await page.evaluate(() => { const { S } = window.__jam, m = S.players.find(p => p.name === 'Mom'); m.photo = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; }); await add('Bob'); const bob = await page.evaluate(() => { const p = window.__jam.S.players.at(-1); return [p.name, p.guest, p.look].join(); });
  const tap = async name => { await page.locator('#countWho .gpick', { hasText: name }).click(); await page.waitForTimeout(420); }; await page.click('#btnCount'); await tap('Mom'); await tap('Bob'); assert.equal(await page.locator('#countNums [aria-pressed=true]').textContent(), '4'); assert.equal(await page.textContent('#countSay'), 'All set!'); await page.click('#countDone'); assert.equal(await page.locator('.prow').count(), 4);
  await open(); await page.click('#btnCount'); await tap('Bob'); await tap('Mom'); await page.click('#countDone'); assert.deepEqual(await page.evaluate(() => { const l = window.__jam.S.players, b = l.find(p => p.name === 'Bob'); return [l.length, [b.name, b.guest, b.look].join(), !!l.find(p => p.name === 'Mom').photo]; }), [6, bob, true]);
} catch (e) { errors.push(e.message); await page.screenshot({ path: `${out || '/tmp'}/guest-failed.png` }); }
await b.close(); s.close(); if (errors.length) { console.log(errors.join('\n')); process.exit(1); } console.log('ok');
