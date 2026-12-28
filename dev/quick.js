// See quick.html.
import { matchup, lcg } from '../farm/core.js';
import { QUICK, QUICK_IDS } from '../quick/rules.js';
import { quickScreen } from '../quick/ui.js';

const P = new URLSearchParams(location.search), key = P.get('game') || 'rps', fast = P.has('fast'), bot = P.has('bot'), local = [...(P.get('local') || '11')].map(c => c === '1'), names = (P.get('names') || 'Kinleigh,Dad').split(',');
const COLORS = { Kinleigh: '#ff7a3d', Dad: '#2bb5ff', Mom: '#e07bf0', Ky: '#9b5cff', Haizley: '#ff5266', Charley: '#ff4fa3' }, ids = [1, 2];
const shade = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.55 + 255 * 0.45).toString(16).padStart(2, '0')).join(''); // as in app.js
let pic = () => null; if (P.get('icons') !== '0') { const c = await import('../cast.js'); pic = (n, i) => c.portrait(c.LOOKS[n.toLowerCase()] || c.guestLook(i + 2), 256, shade(COLORS[n] || '#2fd08a')); }
const who = names.map((n, i) => ({ name: n, color: COLORS[n] || ['#2fd08a', '#ffb703'][i], icon: pic(n, i) }));
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }, sleep = ms => new Promise(r => setTimeout(r, ms));
const wait = ms => sleep(fast ? Math.min(ms, 20) : ms), quiet = () => {}, sfx = { tick: quiet, pop: quiet, win: quiet, coin: quiet, land: quiet, undo: quiet }, chance = lcg(+(P.get('seed') || 5) + 1000), box = document.querySelector('#fOver');
const start = +(P.get('seed') || 5) * 7919 + 13, G = { rng: lcg(start), deck: [key], vs: {}, lastPair: null, players: ids.map((id, i) => ({ id, name: names[i] })) }; for (let i = 0; i < 5; i++) G.rng();

let q = null; const open = m => { q = quickScreen({ m, who, local, el, sfx, tone: quiet, reduced: matchMedia('(prefers-reduced-motion:reduce)').matches, fast, wait }); box.replaceChildren(q.el); window.match = m; };
const btn = (text, cls) => { const b = el('button', 'btn ' + cls, text); b.type = 'button'; return b; };
window.log = [];
const host = {
  async intro(m) {
    open(m); if (P.has('intro')) window.ready = true;
    return new Promise(res => { const b = [btn('Different game', 'sm'), btn('Other players', 'sm'), btn('Play', 'primary qm')]; ['game', 'who', 'play'].forEach((a, i) => b[i].addEventListener('click', () => res(a))); q.intro(m.duel ? [b[0], b[2]] : b); b[2].focus({ preventScroll: true }); });
  },
  async move(m, seats) {
    if (!q.on) { q.on = true; q.play(); }
    const out = [], left = seats.filter(s => !local[s]); let here = seats.some(s => local[s]);
    q.waiting(left.slice());
    const far = Promise.all(left.slice().map(async s => { await wait(700 + chance() * 900); out[seats.indexOf(s)] = QUICK[m.key].auto(m.s, s, chance); left.splice(left.indexOf(s), 1); if (here || left.length) q.ready(s); }));
    for (const s of seats) if (local[s]) out[seats.indexOf(s)] = await new Promise(done => q.ask(s, done));
    here = false; if (left.length) q.waiting(left.slice()); await far; return out;
  },
  async moved(m, seats, mv) { const t = performance.now(); await q.moved(seats, mv); window.log.push([m.key, JSON.stringify(mv), Math.round(performance.now() - t)]); },
  async matched() { await q.matched(); },
};
const seen = b => b.checkVisibility({ visibilityProperty: true }) && !b.disabled;
if (bot && !P.has('intro')) (async () => { for (;;) { await sleep(fast ? 5 : 350); if (window.hold) continue; const b = [...document.querySelectorAll('.qm')].filter(seen); if (b.length) b[Math.floor(chance() * b.length)].click(); } })();
if (!bot) window.ready = true;
await matchup(G, host, { ids: P.has('who') ? null : ids, prize: P.has('duel') ? 3 : 10, duel: P.has('duel') });
window.over = true; window.ready = true;
if (!QUICK_IDS.includes(key)) throw new Error('no such game: ' + key);
