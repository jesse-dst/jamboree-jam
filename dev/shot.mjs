// Picture of any page in real Chrome: node dev/shot.mjs "dev/kit.html?x=1" out.png [--size 1200x800] [--wait 300] [--click "#btnStart"] [--dpr 1] [--slow 4]
// Serves the project itself on a free port. A page may set window.ready = true when drawn and window.info = {...} to print numbers.
import { createRequire } from 'node:module';
import { globSync, readFile } from 'node:fs';
import { homedir } from 'node:os';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
const root = new URL('..', import.meta.url).pathname, TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
export const serve = () => new Promise(ok => { const s = createServer((q, r) => { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); readFile(join(root, p.endsWith('/') ? p + 'index.html' : p), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[extname(p)] || 'text/html', 'cache-control': 'no-store' }); r.end(d); }); }); s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() })); });
const core = globSync(homedir() + '/.npm/_npx/*/node_modules/playwright-core/package.json')[0];
export const { chromium } = createRequire(import.meta.url)(core.replace('/package.json', ''));
export const launch = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [path, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1]; };
  const s = await serve(), b = await launch(), [width, height] = opt('size', '1200x800').split('x').map(Number), page = await b.newPage({ viewport: { width, height }, deviceScaleFactor: +opt('dpr', 1) });
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(m.type() + ':', m.text().slice(0, 900)); }); page.on('pageerror', e => console.log('page error:', e.stack?.slice(0, 900)));
  if (+opt('slow', 0)) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +opt('slow') });
  await page.goto(s.url + path.replace(/^\//, ''));
  if (path.startsWith('dev/')) await page.waitForFunction(() => window.ready === true, null, { timeout: 40000 }).catch(() => console.log('page never set window.ready'));
  for (const c of rest.flatMap((v, i) => (v === '--click' ? [rest[i + 1]] : []))) { await page.waitForTimeout(700); await page.click(c); }
  await page.waitForTimeout(+opt('wait', 200)); await page.screenshot({ path: out }); const info = await page.evaluate(() => window.info); if (info) console.log(JSON.stringify(info));
  await b.close(); s.close();
}
