// Checks the guest character picker in real Chrome: node dev/guest.mjs [outFolder] [--size 1280x720] [--url https://...] [--query "?flat"]
import { serve, launch } from './shot.mjs';
import assert from 'node:assert/strict';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; }, out = args[0] && !args[0].startsWith('--') ? args[0] : null;
const s = args.includes('--url') ? { url: opt('url'), close() {} } : await serve(), b = await launch(), [width, height] = opt('size', '1280x720').split('x').map(Number), page = await b.newPage({ viewport: { width, height } }), errors = [];
page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.stack?.slice(0, 500)));
const open = async () => { await page.goto(s.url + opt('query', '')); await page.waitForFunction(() => window.__jam, null, { timeout: 40000 }); }, players = () => page.evaluate(() => window.__jam.S.players.map(p => [p.name, p.who || p.guest, p.look].join(' ')));
const tall = (id, where) => page.evaluate(([id, where]) => { const p = (where === 'farm' ? window.__jam.farm.stage : window.__jam.stage)._debug?.pawns.get(id); return p && +(p.who || p.p || p.person).height.toFixed(2); }, [id, where]);
const add = async name => { await page.click('.addp:last-child'); await page.keyboard.type(name); await page.keyboard.press('Enter'); }, row = n => page.locator('.prow .look').nth(n), fits = async () => assert.equal(await page.evaluate(() => { const g = document.querySelector('#lookWho'), over = [...g.children].some(b => b.firstChild.offsetWidth > b.clientWidth); return over || g.scrollHeight > g.clientHeight + 1; }), false, 'all eight fit without scrolling'), snap = n => out && page.screenshot({ path: `${out}/${n}.png` });
try {
  await open(); await add('Bob'); await page.click('.addp:last-child'); await page.keyboard.type('Sam');
  const at = await page.locator('.prow .look svg').nth(1).boundingBox(); await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2); // straight from typing the name to the pencil
  assert.equal(await page.textContent('#dlgLook[open] h2'), "Pick Sam's character"); await page.keyboard.press('Escape'); assert.equal(await row(7).getAttribute('aria-label'), 'Pick a character for Sam');
  assert.deepEqual((await players()).slice(6), ['Bob 1 1', 'Sam 6 6'], 'two guests, two different people');
  await row(6).click(); await page.click('.gpick[title=Grandpa]'); await page.waitForTimeout(900); await snap('picker');
  assert.equal(await page.locator('.gpick[aria-pressed=true]').textContent(), 'Grandpa'); assert.equal(await page.locator('.gcol:visible').count(), 0, 'no colors left to offer');
  if (!opt('query', '')) assert.equal(await page.locator('.gpic.ph').count(), 8, 'eight pictures');
  await fits();
  await page.click('#dlgLook .primary'); await snap('lobby');
  assert.equal((await players())[6], 'Bob 7 1', 'Grandpa, same color'); await page.waitForFunction(() => document.activeElement.classList.contains('look')); // the close event puts the keyboard back on the row a moment later
  await row(7).click(); await page.click('.gpick[title=Man]'); await page.keyboard.press('Escape');
  await row(0).click(); assert.equal(await page.locator('dialog[open]').count(), 0, 'family keep their own look');
  await page.click('.prow .rm >> nth=5'); await row(5).click(); assert.equal(await page.locator('.gcol:enabled').count(), 2, 'their own color and the free one'); await page.waitForTimeout(900); await fits(); await snap('colors'); await page.click('.gcol[title=pink]'); await page.keyboard.press('Escape');
  await open(); const now = (await players()).slice(5); assert.deepEqual(now, ['Bob 7 0', 'Sam 3 6'], 'saved with the new color');
  if (!opt('query', '')) {
    const ids = await page.evaluate(() => window.__jam.S.players.slice(5).map(p => p.id)); assert.deepEqual([await tall(ids[0]), await tall(ids[1])], [2.51, 2.52], 'the grown-ups stand in the barnyard');
    await page.click('#btnStart'); await page.waitForFunction(() => window.__jam.farm?.game, null, { timeout: 40000 }); assert.deepEqual([await tall(ids[0], 'farm'), await tall(ids[1], 'farm')], [2.51, 2.52], 'and on the farm'); await page.waitForTimeout(2500); await snap('farm');
  }
  await page.evaluate(() => { const k = 'jamboree.roster.v5', a = JSON.parse(localStorage.getItem(k)); a.forEach(q => delete q.guest); a[6].guest = 99; localStorage.setItem(k, JSON.stringify(a)); });
  await open(); assert.deepEqual((await players()).slice(5), ['Bob 0 0', 'Sam 6 6'], 'players saved before guests could pick stay as they were');
} catch (e) { errors.push(e.message); await page.screenshot({ path: `${out || '/tmp'}/guest-failed.png` }); }
await b.close(); s.close(); if (errors.length) { console.log(errors.join('\n')); process.exit(1); } console.log('ok');
