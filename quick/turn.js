// The quick games where you pick something: rock paper scissors, highest card, fences, tic-tac-toe, greedy pig and barn pairs.
// A view draws m.s and nothing else decides anything. What happened is read from the state, never from the answers: the rules may have replaced one that was not allowed.
import { PEN, SIDES, GOAL } from './rules.js';

/* ---------- drawings ---------- */
const svg = (inner, box = '0 0 100 100', cls = '') => `<svg class="${cls}" viewBox="${box}" aria-hidden="true"><g stroke="#3b1f0e" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;
const eyes = (x, y, r = 7.5) => `<g stroke="none">${[50 - x, 50 + x].map(e => `<ellipse cx="${e}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="#fff"/><circle cx="${e + (50 - e) * 0.08}" cy="${y + 1}" r="${r * 0.68}" fill="#2a1a12"/><circle cx="${e + 1.6}" cy="${y - 2}" r="${r * 0.25}" fill="#fff"/>`).join('')}</g>`;
const blush = (x, y) => `<g stroke="none" fill="#ff7f8a" opacity=".5"><ellipse cx="${50 - x}" cy="${y}" rx="7" ry="4.5"/><ellipse cx="${50 + x}" cy="${y}" rx="7" ry="4.5"/></g>`;
const smile = (y, w = 9) => `<path d="M${50 - w} ${y}q${w} ${w * 0.9} ${w * 2} 0" fill="none"/>`;
const ANIMALS = [
  // cow, black like the ones at home, with an ear tag
  svg(`<path d="M8 104c0-22 16-32 42-32s42 10 42 32z" fill="#2b2833"/><path d="M27 36C12 24 2 30 4 42c5 9 17 8 24 2zM73 36c15-12 25-6 23 6-5 9-17 8-24 2z" fill="#4a4553"/><path d="M5 45l13 3-3 15-13-3z" fill="#ffd21f"/><path d="M50 12c19 0 29 12 28 28-1 12-4 18-6 28-3 13-12 22-22 22s-19-9-22-22c-2-10-5-16-6-28-1-16 9-28 28-28z" fill="#39353f"/><path d="M33 26c4-9 12-12 20-11-7 2-13 6-16 13z" fill="#6d6778" stroke="none"/><path d="M38 14c4-8 12-9 16-4 5-2 9 2 8 7-7 5-18 5-24-3z" fill="#4a4553"/><ellipse cx="50" cy="72" rx="26" ry="18" fill="#e3bdb3"/><g stroke="none" fill="#5b3733"><ellipse cx="40" cy="68" rx="3.6" ry="4.6"/><ellipse cx="60" cy="68" rx="3.6" ry="4.6"/></g>${smile(78)}${eyes(14, 42)}`),
  // pig
  svg(`<path d="M8 104c0-22 16-32 42-32s42 10 42 32z" fill="#f291a5"/><path d="M22 34C12 22 14 10 20 8c10 0 20 8 22 16zM78 34c10-12 8-24 2-26-10 0-20 8-22 16z" fill="#f07f97"/><path d="M50 16c24 0 36 16 36 36S70 90 50 90 14 72 14 52s12-36 36-36z" fill="#ffb3c1"/><path d="M26 34c6-8 14-12 24-12-9 4-16 9-20 17z" fill="#ffd6dd" stroke="none"/><ellipse cx="50" cy="60" rx="18" ry="13.5" fill="#f58ba1"/><g stroke="none" fill="#8c3148"><ellipse cx="43.5" cy="60" rx="3.6" ry="5.4"/><ellipse cx="56.5" cy="60" rx="3.6" ry="5.4"/></g>${smile(77, 8)}${eyes(18, 42)}${blush(30, 60)}`),
  // chick
  svg(`<path d="M6 104c0-24 18-36 44-36s44 12 44 36z" fill="#ffd23c"/><path d="M12 92c-6-6-6-14-2-20 8 4 12 10 13 18zM88 92c6-6 6-14 2-20-8 4-12 10-13 18z" fill="#f5b81f"/><path d="M44 14c-3-8 2-12 5-9 3-5 9-3 7 3 5-1 6 4 0 8z" fill="#f5b81f"/><path d="M50 12c24 0 36 16 36 37S71 86 50 86 14 70 14 49s12-37 36-37z" fill="#ffdc52"/><path d="M26 32c6-9 14-13 25-13-10 4-17 9-21 18z" fill="#fff0a8" stroke="none"/><path d="M50 50l15 9-15 13-15-13z" fill="#ff9a2b"/><path d="M36 59q14 5 28 0" fill="none"/>${eyes(18, 42)}${blush(29, 60)}`),
  // sheep
  svg(`<path d="M2 104c-2-22 14-36 48-36s50 14 48 36z" fill="#f4ead6"/><path d="M26 44C10 38 2 46 6 56c7 6 17 3 22-3zM74 44c16-6 24 2 20 12-7 6-17 3-22-3z" fill="#8a6a58"/><path d="M50 26c15 0 23 10 22 24-1 18-10 38-22 38S29 68 28 50c-1-14 7-24 22-24z" fill="#a58270"/><path d="M50 6c6-5 14-2 15 4 8-2 14 4 12 10 7 2 8 10 3 14 1 6-5 9-10 7-3 5-10 5-13 1-4 4-10 4-13 0-4 4-11 3-13-2-6 1-11-3-9-8-5-4-3-11 3-13-2-7 5-12 11-9 2-6 10-8 14-4z" fill="#fffaf0"/><path d="M34 18c3-4 8-5 12-3M56 14c4-1 8 1 9 5" fill="none" stroke="#d9c7a6"/><path d="M44 72q6-5 12 0l-6 6z" fill="#5b3733"/><path d="M50 78v3" fill="none"/>${smile(81, 7)}${eyes(12, 53, 7)}`),
  // horse
  svg(`<path d="M10 104c0-22 14-34 40-34s40 12 40 34z" fill="#b8692f"/><path d="M30 30C22 18 24 6 29 3c8 3 13 12 13 20zM70 30c8-12 6-24 1-27-8 3-13 12-13 20z" fill="#b8692f"/><path d="M50 12c17 0 25 12 24 28-1 12-5 18-5 28 0 14-7 24-19 24s-19-10-19-24c0-10-4-16-5-28-1-16 7-28 24-28z" fill="#cf7d3c"/><path d="M50 22c6 0 8 8 7 20-1 10 3 16 3 26 0 8-20 8-20 0 0-10 4-16 3-26-1-12 1-20 7-20z" fill="#fff6e6" stroke="none"/><path d="M50 62c12 0 19 6 19 15s-8 16-19 16-19-7-19-16 7-15 19-15z" fill="#f0c9a4"/><g stroke="none" fill="#5b2f1a"><ellipse cx="41" cy="74" rx="3.4" ry="4.6"/><ellipse cx="59" cy="74" rx="3.4" ry="4.6"/></g>${smile(82, 8)}<path d="M36 10c6-8 22-10 28 0 2 8-2 20-10 26 1-6-1-9-4-12-1 6-4 9-8 11 1-9-6-14-6-25z" fill="#5a2d14"/>${eyes(17, 46)}`),
  // hen
  svg(`<path d="M4 104c0-24 18-38 46-38s46 14 46 38z" fill="#fff8ea"/><path d="M34 20C28 8 36 2 42 8c1-9 12-9 13 0 7-5 14 1 9 12z" fill="#e23b2e"/><path d="M50 16c20 0 31 14 31 32S69 84 50 84 19 66 19 48s11-32 31-32z" fill="#fffdf6"/><path d="M42 68c-1 10 3 16 8 16s9-6 8-16z" fill="#e23b2e"/><path d="M50 48l15 9-15 12-15-12z" fill="#ffb02e"/><path d="M36 57q14 5 28 0" fill="none"/>${eyes(17, 42)}${blush(26, 58)}`),
];
const ITEMS = [ // what the glove turns into: a field rock, a feed bill, the garden shears
  svg('<path d="M10 70C4 54 12 42 24 36c4-16 24-24 40-14 14-2 26 12 26 28 8 14 2 32-12 36-18 6-42 6-56 2-8-2-12-10-12-18z" fill="#a39c90"/><path d="M24 36c4-16 24-24 40-14-6 10-4 14-18 18-10 3-16 0-22-4z" fill="#cfc8ba" stroke="none"/><path d="M90 50c8 14 2 32-12 36-18 6-42 6-56 2 22-2 58-6 68-38z" fill="#7f786d" stroke="none"/><path d="M46 40c-4 8 2 12-4 20M64 22c-4 8-8 12-18 18" fill="none" stroke="#6b645a"/><path d="M10 70C4 54 12 42 24 36c4-16 24-24 40-14 14-2 26 12 26 28 8 14 2 32-12 36-18 6-42 6-56 2-8-2-12-10-12-18z" fill="none"/><path d="M14 82c2-8 8-10 12-6 4-6 12-4 13 2 6-2 9 4 7 10-10 3-26 2-32-6z" fill="#6fae3c"/><path d="M70 36l10 6M60 60l12 4" stroke="#6b645a"/>'),
  svg('<g transform="rotate(-7 50 50)"><path d="M20 10h44l18 18v62H20z" fill="#fffaf0"/><path d="M64 10l18 18H64z" fill="#e6d3aa"/><path d="M30 26h24" stroke="#c2362b" stroke-width="5"/><path d="M30 40h42M30 51h42" stroke="#9fc3da" stroke-width="3.4"/><g stroke="none" fill="#e0a021"><path d="M49 86V64h3v22z" fill="#6fae3c"/><ellipse cx="44" cy="78" rx="4" ry="7" transform="rotate(-35 44 78)"/><ellipse cx="57" cy="78" rx="4" ry="7" transform="rotate(35 57 78)"/><ellipse cx="44" cy="69" rx="4" ry="7" transform="rotate(-35 44 69)"/><ellipse cx="57" cy="69" rx="4" ry="7" transform="rotate(35 57 69)"/><ellipse cx="50.5" cy="62" rx="4" ry="7"/></g></g>'),
  svg('<path d="M58 60 24 8c-6 2-8 12-4 20l28 42z" fill="#dfe6ea"/><path d="M42 60 76 8c6 2 8 12 4 20L52 70z" fill="#c3ced5"/><path d="M27 15l25 41M73 15l-8 13" stroke="#fff" stroke-width="3"/><g fill="none" stroke-width="13"><ellipse cx="29" cy="79" rx="13" ry="12"/><ellipse cx="71" cy="79" rx="13" ry="12"/></g><g fill="none" stroke="#dc4031" stroke-width="7.5"><ellipse cx="29" cy="79" rx="13" ry="12"/><ellipse cx="71" cy="79" rx="13" ry="12"/></g><circle cx="50" cy="58" r="5.5" fill="#ffd257"/>'),
];
const ITEM_NAME = ['Rock', 'Paper', 'Scissors'], BEATS = ['Rock breaks scissors!', 'Paper covers rock!', 'Scissors cut paper!'];
// A leather work glove, thumb up, fingers curled. It points right; the other side is turned round.
const BLIND = svg('<path d="M84 40l15-11-2 13 9 9-17 1z" fill="#a82a20"/><path d="M3 38q47 9 94 0l1 21q-48 10-96 0z" fill="#dc4031"/><g fill="#fff3d6" stroke="none"><circle cx="18" cy="50" r="4"/><circle cx="39" cy="54" r="4"/><circle cx="61" cy="53" r="4"/><circle cx="82" cy="50" r="4"/></g>', '0 0 100 100', 'qk-blind');
const GLOVE = svg('<path d="M2 36h24v44H2z" fill="#fff3d6"/><path d="M2 47h24M2 58h24M2 69h24" stroke="#d3ac6c"/><path d="M24 34c10-10 26-14 40-10l18 6v54H40c-10 0-16-4-16-10z" fill="var(--c)"/><path d="M28 40c10-10 24-12 36-8" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5"/><g fill="var(--c)"><rect x="60" y="27" width="33" height="16" rx="8"/><rect x="62" y="42" width="35" height="16" rx="8"/><rect x="61" y="57" width="34" height="16" rx="8"/><rect x="58" y="71" width="31" height="15" rx="7.5"/></g><path d="M34 30c4-14 16-18 26-15l14 4c8 3 6 14-3 14l-16-1c-6 6-14 6-21-2z" fill="var(--c)"/><path d="M46 21c6-3 12-2 20 1" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4"/>');
const CROSS = svg('<g fill="var(--c)"><path d="M6 27 27 6 94 73 73 94z"/><path d="M73 6 94 27 27 94 6 73z"/></g><path d="M29 14l56 56M73 14 54 33M33 54 14 73" stroke="#fff" stroke-opacity=".5" stroke-width="5"/><g fill="#6b5c4e" stroke-width="2"><circle cx="24" cy="24" r="3"/><circle cx="76" cy="24" r="3"/><circle cx="24" cy="76" r="3"/><circle cx="76" cy="76" r="3"/></g>');
const WHEEL = svg('<path d="M50 20v60M20 50h60M29 29l42 42M71 29 29 71" stroke="#3b1f0e" stroke-width="9"/><path d="M50 20v60M20 50h60M29 29l42 42M71 29 29 71" stroke="#d9a866" stroke-width="4.5"/><circle cx="50" cy="50" r="36" fill="none" stroke-width="20"/><circle cx="50" cy="50" r="36" fill="none" stroke="var(--c)" stroke-width="14"/><path d="M22 34a33 33 0 0 1 20-17" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4"/><circle cx="50" cy="50" r="9" fill="#ffd257"/>');
const RAIL = '<svg viewBox="0 0 100 28" aria-hidden="true"><g stroke="#3b1f0e" stroke-width="2.4" stroke-linejoin="round"><path d="M-4 3h108v9H-4zM-4 16h108v9H-4z" fill="var(--c)"/><path d="M43 1.5h14v25H43z" fill="#c98f4e"/></g><path d="M2 6h38M60 6h38M2 19h38M60 19h38" stroke="#fff" stroke-opacity=".6" stroke-width="2.4"/><path d="M10 9.5h22M68 9.5h24M6 22.5h20M72 22.5h18" stroke="#3b1f0e" stroke-opacity=".3" stroke-width="1.4"/><circle cx="50" cy="7.5" r="1.8" fill="#5b3310"/><circle cx="50" cy="20.5" r="1.8" fill="#5b3310"/></svg>';
const PIPS = [[], [[50, 50]], [[28, 28], [72, 72]], [[26, 26], [50, 50], [74, 74]], [[28, 28], [72, 28], [28, 72], [72, 72]], [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], [[29, 24], [71, 24], [29, 50], [71, 50], [29, 76], [71, 76]]];
const die = n => svg(`<rect x="4" y="4" width="92" height="92" rx="16" fill="#a9672f"/><rect x="13" y="13" width="74" height="74" rx="8" fill="#ffe9bf"/><path d="M14 38h72M14 62h72" stroke="#dba75f" stroke-width="2.5"/><g fill="${n === 1 ? '#d3321f' : '#3b1f0e'}" stroke="none">${PIPS[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${n === 1 ? 15 : 9.5}"/>`).join('')}</g>`);
const PIG = `<svg class="qk-pig" viewBox="0 0 220 170" aria-hidden="true"><ellipse cx="108" cy="158" rx="84" ry="9" fill="#3b1f0e" opacity=".22"/><g stroke="#3b1f0e" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
<g class="legs" fill="#ee8198"><g class="g2"><path d="M82 120h22v32q0 5-5 5h-12q-5 0-5-5z"/><path d="M82 145h22v7q0 5-5 5h-12q-5 0-5-5z" fill="#8c4a5c"/></g><g class="g2"><path d="M124 119h22v32q0 5-5 5h-12q-5 0-5-5z"/><path d="M124 144h22v7q0 5-5 5h-12q-5 0-5-5z" fill="#8c4a5c"/></g><g class="g1"><path d="M56 117h22v32q0 5-5 5h-12q-5 0-5-5z"/><path d="M56 142h22v7q0 5-5 5h-12q-5 0-5-5z" fill="#8c4a5c"/></g><g class="g1"><path d="M148 115h22v32q0 5-5 5h-12q-5 0-5-5z"/><path d="M148 140h22v7q0 5-5 5h-12q-5 0-5-5z" fill="#8c4a5c"/></g></g>
<g class="fat"><path d="M38 84c-16 2-24-8-18-18 7-8 18 0 12 8-5 5-12 0-9-6" fill="none"/><ellipse cx="102" cy="92" rx="66" ry="46" fill="#ffb3c1"/><path d="M50 74c10-18 32-26 58-24" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="7"/></g>
<g class="head"><path d="M144 40c-6-14-2-24 6-26 10 2 18 12 18 22zM182 38c2-14 10-20 18-18 4 8 0 20-8 26z" fill="#f07f97"/><path d="M168 30c22 0 36 14 36 32s-14 34-36 34-36-14-36-33 14-33 36-33z" fill="#ffc2cd"/><ellipse cx="184" cy="70" rx="19" ry="14" fill="#f58ba1"/><g stroke="none"><ellipse cx="179" cy="70" rx="3.6" ry="5.5" fill="#8c3148"/><ellipse cx="190" cy="70" rx="3.6" ry="5.5" fill="#8c3148"/><ellipse cx="159" cy="54" rx="7" ry="8" fill="#fff"/><ellipse cx="188" cy="49" rx="6.5" ry="7.5" fill="#fff"/><circle cx="161" cy="55" r="4.8" fill="#2a1a12"/><circle cx="189" cy="50" r="4.6" fill="#2a1a12"/><circle cx="162.5" cy="53" r="1.6" fill="#fff"/><circle cx="190.5" cy="48" r="1.6" fill="#fff"/><ellipse cx="150" cy="72" rx="7" ry="4.5" fill="#ff7f8a" opacity=".6"/></g><path d="M164 87q10 7 20 1" fill="none"/></g></g></svg>`;

/* ---------- the views ---------- */
// Buttons that stay on the board and only work while somebody here is asked.
function picker(btns, ok) {
  let cb = null; const set = () => btns.forEach((b, i) => { b.disabled = !cb || !ok(i); }), off = () => { cb = null; set(); };
  btns.forEach((b, i) => b.addEventListener('click', () => { const f = cb; off(); f?.(i); })); set();
  return done => { cb = done; set(); return off; };
}
const button = (o, cls, label) => { const b = o.el('button', 'qm ' + cls); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; };
const pop = (e, cls) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };

function rps(o) {
  const { s } = o.m, el = o.el('div', 'qk-view qk-rps'), arena = o.el('div', 'qk-arena');
  const hands = [0, 1].map(i => { const h = o.el('div'); arena.append(h); return h; });
  const rest = () => { hands.forEach((h, i) => { h.className = 'qk-hand s' + i; h.innerHTML = GLOVE; }); el.replaceChildren(arena); }; rest();
  return {
    el, todo: 'pick one',
    ask(seat, done) {
      const off = () => rest();
      const choose = () => { const b = ITEMS.map((x, i) => { const b = button(o, 'qk-pick', ITEM_NAME[i]); b.innerHTML = x; b.append(o.el('span', '', ITEM_NAME[i])); b.addEventListener('click', () => { o.sfx.pop(); done(i); }); return b; }), row = o.el('div', 'qk-picks'); row.append(...b); el.replaceChildren(row); };
      if (o.local[0] && o.local[1]) { // one screen for both: nobody may see the other pick
        const c = o.el('div', 'qk-cover'), go = button(o, 'btn primary'), two = o.el('div', 'qk-two'), shy = o.el('div'); shy.append(o.face(1 - seat)); shy.insertAdjacentHTML('beforeend', BLIND); two.append(o.face(seat), shy); go.textContent = "I'm ready"; go.addEventListener('click', () => { o.sfx.pop(); choose(); });
        c.append(two, o.el('b', '', `${o.who[seat].name} picks`), o.el('span', '', `${o.who[1 - seat].name}, look away!`), go); el.replaceChildren(c); go.focus({ preventScroll: true });
      } else choose();
      return off;
    },
    async moved() {
      const p = s.last, d = (p[0] - p[1] + 3) % 3, w = d === 1 ? 0 : 1; rest();
      for (const word of ITEM_NAME) { hands.forEach(h => pop(h, 'shake')); o.say(word + '...'); o.sfx.tick(); await o.wait(250); }
      hands.forEach((h, i) => { h.classList.remove('shake'); h.innerHTML = ITEMS[p[i]]; h.classList.add('show'); }); o.sfx.pop(); await o.wait(380);
      if (d) { hands[w].classList.add('won'); hands[1 - w].classList.add('lost'); o.say(BEATS[p[w]], w); o.sfx.land(); o.score(); } else { hands.forEach(h => h.classList.add('same')); o.say('Same! Go again'); o.sfx.undo(); }
      await o.wait(1000); if (s.win == null) rest(); // the next pick is a new one, also for somebody who only watches
    },
  };
}

const RANK = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }, PIC = { 11: 5, 12: 0, 13: 4 }, CALL = { 8: 'an 8', 11: 'a jack', 12: 'a queen', 13: 'a king', 14: 'an ace' };
function card(o) {
  const { s } = o.m, el = o.el('div', 'qk-view qk-cards'), table = o.el('div', 'qk-table'), spots = [0, 1].map(i => o.el('div', `qk-spot s${i}`));
  const deck = s.cards.map((_, i) => { const b = button(o, 'qk-card', `Card ${i + 1}`); b.innerHTML = '<i class="qk-cb"></i>'; table.append(b); return b; }), used = i => s.gone.includes(i) || s.up.includes(i);
  const front = v => { const c = o.el('div', 'qk-card up'); c.innerHTML = `<i class="qk-cb"></i><span class="qk-cf${v > 10 ? ' pic' : ''}"><b>${RANK[v] || v}</b>${v === 14 ? '<i class="ace"></i>' : PIC[v] !== undefined ? ANIMALS[PIC[v]] : `<span class="ears${v > 5 ? ' many' : ''}">${'<i></i>'.repeat(v)}</span>`}${v === 12 || v === 13 ? '<i class="crown"></i>' : ''}</span>`; return c; };
  const fly = (e, a, turn = '') => { const b = e.getBoundingClientRect(); if (!o.reduced) e.animate([{ transform: `translate(${a.x + a.width / 2 - b.x - b.width / 2}px,${a.y + a.height / 2 - b.y - b.height / 2}px) scale(${a.width / b.width}) ${turn}` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.3,.9,.4,1)' }); };
  const lay = () => deck.forEach((b, i) => b.classList.toggle('gone', used(i)));
  el.append(spots[0], table, spots[1]); lay(); s.up.forEach((i, seat) => { if (i !== null) spots[seat].append(front(s.cards[i])); });
  const ask = picker(deck, i => !used(i));
  return {
    el, todo: 'pick a card', ask: (seat, done) => ask(done),
    async moved([seat]) { // the first card waits by its player; when the second one is there, both grow and meet in the middle
      const last = s.up[seat] === null, i = last ? s.last[seat] : s.up[seat], c = front(s.cards[i]), first = spots[1 - seat].firstChild, from = [deck[i], first].map(e => e?.getBoundingClientRect());
      spots[seat].append(c); lay(); el.classList.toggle('show', last); o.sfx.pop(); o.say(`${o.who[seat].name} gets ${CALL[s.cards[i]] || 'a ' + s.cards[i]}`); fly(c, from[0], 'rotateY(180deg)'); if (first) fly(first, from[1]);
      await o.wait(last ? 750 : 600); if (!last) return;
      const w = s.cards[s.last[0]] > s.cards[s.last[1]] ? 0 : 1; spots[w].firstChild.classList.add('won'); spots[1 - w].firstChild.classList.add('lost'); o.say(`${o.who[w].name} is higher!`, w); o.sfx.coin(); o.score(); await o.wait(1250);
      if (s.win == null) { el.classList.remove('show'); spots.forEach(p => { p.textContent = ''; }); }
    },
  };
}

const GAP = 27.4, EDGE = 8.9; // fences: from post to post and the grass around it, in hundredths of the field
function fences(o) {
  const { s } = o.m, el = o.el('div', 'qk-view'), field = o.el('div', 'qk-sq qk-field'), pens = [], rails = []; el.append(field);
  const at = (e, x, y) => { e.style.left = EDGE + x * GAP + '%'; e.style.top = EDGE + y * GAP + '%'; field.append(e); return e; };
  for (let p = 0; p < PEN * PEN; p++) pens.push(at(o.el('div', 'qk-pen'), p % PEN + 0.5, Math.floor(p / PEN) + 0.5));
  const gaps = Array.from({ length: SIDES }, (_, i) => {
    const flat = i < 12, k = i - 12, x = flat ? i % 3 + 0.5 : k % 4, y = flat ? Math.floor(i / 3) : Math.floor(k / 4) + 0.5, b = at(button(o, 'qk-gap', `Side ${i + 1}`), x, y), r = at(o.el('div', 'qk-rail' + (flat ? '' : ' up')), x, y);
    r.innerHTML = RAIL; rails.push(r); return b;
  });
  for (let i = 0; i < 16; i++) at(o.el('i', 'qk-post'), i % 4, Math.floor(i / 4));
  function draw() { // gives back how many pens were closed just now
    rails.forEach((r, i) => { if (s.sides[i] !== '.') r.classList.add('on', 's' + s.sides[i]); r.classList.toggle('last', i === s.last); });
    return pens.filter((e, p) => { if (s.pens[p] === '.' || e.firstChild) return false; e.classList.add('on', 's' + s.pens[p]); e.innerHTML = ANIMALS[p % ANIMALS.length]; e.append(o.face(+s.pens[p])); return true; }).length;
  }
  draw(); const ask = picker(gaps, i => s.sides[i] === '.');
  return {
    el, todo: 'put up a fence', ask(seat, done) { field.dataset.s = seat; return ask(done); },
    async moved([seat]) {
      o.sfx.land(); const got = draw(); if (!got) { await o.wait(520); return; }
      o.score(); o.wait(160).then(o.sfx.win); o.say(s.win != null ? 'All the pens are full!' : got > 1 ? 'Two pens! Go again' : 'Closed a pen! Go again', seat); await o.wait(s.win != null ? 1500 : 1000);
    },
  };
}

function ttt(o) {
  const { s } = o.m, el = o.el('div', 'qk-view'), tray = o.el('div', 'qk-sq qk-tray'), MARK = [CROSS, WHEEL]; el.append(tray);
  const cells = Array.from({ length: 9 }, (_, i) => { const b = button(o, 'qk-cell', `Square ${i + 1}`); tray.append(b); return b; });
  const draw = () => cells.forEach((b, i) => { const c = s.b[i]; if (c !== '.' && !b.firstChild) { b.classList.add('s' + c); b.innerHTML = MARK[c]; } b.classList.toggle('last', i === s.last); });
  o.slots.forEach((e, i) => { e.innerHTML = MARK[i]; e.classList.add('s' + i); }); draw(); const ask = picker(cells, i => s.b[i] === '.');
  return {
    el, ask(seat, done) { tray.dataset.s = seat; return ask(done); },
    async moved([seat]) {
      draw(); o.sfx.land(); await o.wait(480);
      if (s.line) { s.line.forEach((i, k) => { cells[i].style.setProperty('--n', k); cells[i].classList.add('win'); }); o.say('Three in a row!', seat); o.sfx.coin(); await o.wait(1300); } else if (s.flip) { o.say('Full! Nobody has three'); await o.wait(900); }
    },
  };
}

function pig(o) {
  const { s } = o.m, el = o.el('div', 'qk-view qk-pigs'), sty = o.el('div', 'qk-sty'), hog = o.el('div', 'qk-hog'), pot = o.el('b', 'qk-pot'), dice = o.el('div', 'qk-die'), row = o.el('div', 'qk-row');
  const roll = button(o, 'btn primary'), bank = button(o, 'btn tied'); roll.textContent = 'Roll'; row.append(roll, bank); row.hidden = !o.local.includes(true); // somebody who only watches needs no room for buttons
  hog.innerHTML = PIG; hog.append(pot); sty.append(hog, dice); el.append(sty, row);
  o.slots.forEach(e => { e.dataset.of = `of ${GOAL}`; });
  const fill = n => { hog.style.setProperty('--fat', Math.min(1, n / 18)); pot.textContent = n || ''; bank.textContent = n ? `Bank ${n}` : 'Bank'; }, face = n => { dice.innerHTML = die(n); };
  fill(s.pot); face(s.die || 6); let cb = null; const off = () => { cb = null; roll.disabled = bank.disabled = true; row.classList.remove('on'); }; off();
  for (const [b, mv] of [[roll, 'roll'], [bank, 'bank']]) b.addEventListener('click', () => { const f = cb; off(); o.sfx.pop(); f?.(mv); });
  return {
    el,
    ask(seat, done) { cb = done; roll.disabled = false; bank.disabled = !s.pot; row.hidden = false; row.classList.add('on'); roll.focus({ preventScroll: true }); return off; },
    async moved([seat]) {
      if (s.last?.kept) { // the corn goes to the one who banked it
        o.say(`${o.who[seat].name} banks ${s.last.kept}!`, seat); hog.dataset.to = seat; hog.classList.add('bank'); o.sfx.coin(); await o.wait(520); fill(0); o.score(); await o.wait(780); hog.classList.remove('bank'); return;
      }
      dice.classList.add('roll'); for (let k = 0; k < 5; k++) { face(1 + Math.floor(Math.random() * 6)); o.sfx.tick(); await o.wait(85); }
      dice.classList.remove('roll'); face(s.die); pop(dice, 'got'); o.sfx.land();
      if (s.die > 1) { await o.wait(260); fill(s.pot); pop(hog, 'gulp'); o.tone(150 + s.pot * 6, 0, 0.16, 'sawtooth', 0.07, 95); o.say(`${s.die} more in the pot`, seat); await o.wait(560); return; }
      o.say(s.last.lost ? `A one! The pig takes all ${s.last.lost}` : 'A one! Nothing to lose', seat); await o.wait(420);
      hog.classList.add('run'); for (let k = 0; k < 4; k++) o.tone(420 - k * 40, k * 0.13, 0.11, 'sawtooth', 0.06, 210); await o.wait(850); // off it goes with the pot
      hog.classList.remove('run'); fill(0); hog.classList.add('back'); await o.wait(420); hog.classList.remove('back');
    },
  };
}

function pairs(o) {
  const { s } = o.m, el = o.el('div', 'qk-view'), barn = o.el('div', 'qk-barn'); el.append(barn);
  const doors = s.deck.map((k, i) => { const b = button(o, 'qk-door', `Door ${i + 1}`); b.innerHTML = `<span class="in">${ANIMALS[k]}</span><i class="lf"></i><i class="lf r"></i>`; barn.append(b); return b; });
  const draw = () => doors.forEach((b, i) => { const g = s.got[i]; b.classList.toggle('open', g !== '.' || s.up.includes(i)); if (g !== '.' && !b.classList.contains('got')) { b.classList.add('got', 's' + g); b.firstChild.append(o.face(+g)); } }); // the face: two colors can look alike
  draw(); const ask = picker(doors, i => s.got[i] === '.' && !(s.up.length === 1 && s.up[0] === i));
  return {
    el, get todo() { return s.up.length === 1 ? 'one more' : 'open two doors'; }, ask: (seat, done) => ask(done),
    async moved([seat]) {
      const [a, b] = s.up, shut = b === undefined && doors.some((d, i) => d.classList.contains('open') && s.got[i] === '.' && i !== a);
      doors.forEach(d => d.classList.remove('no')); if (shut) { doors.forEach((d, i) => { if (i !== a && s.got[i] === '.') d.classList.remove('open'); }); o.sfx.tick(); await o.wait(120); }
      if (b === undefined) { draw(); o.sfx.pop(); await o.wait(520); return; }
      doors[b].classList.add('open'); o.sfx.pop(); await o.wait(560); // see it first, then hear if it is a match
      if (s.deck[a] === s.deck[b]) { draw(); o.score(); o.sfx.win(); o.say(s.win != null ? 'Every door is open!' : 'A match! Go again', seat); await o.wait(1050); } else { doors[a].classList.add('no'); doors[b].classList.add('no'); o.sfx.undo(); o.say('No match'); await o.wait(850); }
    },
  };
}

export const TURN = { rps, card, fences, ttt, pig, pairs };
