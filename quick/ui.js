// The frame around every quick game: two painted boards with a face each, whose turn it is, the score, the entrance and the winner.
// What happens in the middle comes from turn.js and skill.js.
import { QUICK } from './rules.js';
import { TURN } from './turn.js';
import { SKILL } from './skill.js';

const VIEW = { ...TURN, ...SKILL };
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg>', DOTS = '<i></i><i></i><i></i>';
const ROSETTE = '<svg class="qk-rose" viewBox="0 0 60 84" aria-hidden="true"><path d="M20 42 10 80l10-6 7 8 6-34zM40 42l10 38-10-6-7 8-6-34z" fill="#1c5c93" stroke="#0f3a60" stroke-width="2" stroke-linejoin="round"/><path d="' +
  Array.from({ length: 32 }, (_, i) => { const a = i * Math.PI / 16, r = i % 2 ? 24.5 : 29; return `${i ? 'L' : 'M'}${(30 + r * Math.sin(a)).toFixed(1)} ${(30 - r * Math.cos(a)).toFixed(1)}`; }).join('') +
  'z" fill="#2f86c9" stroke="#0f3a60" stroke-width="2" stroke-linejoin="round"/><circle cx="30" cy="30" r="18" fill="#fff6df" stroke="#0f3a60" stroke-width="2"/><path d="M30 17l3.8 8.2 9 .9-6.8 6 2 8.8-8-4.6-8 4.6 2-8.8-6.8-6 9-.9z" fill="#ffc52e" stroke="#8a5206" stroke-width="1.6" stroke-linejoin="round"/></svg>';

export function quickScreen(o) {
  const { m, who, el, sfx } = o, g = QUICK[m.key], card = el('div', 'fcard qk'), box = el('div', 'qk-in at-intro'); card.append(box);
  const put = (tag, cls, text) => { const e = el(tag, cls, text); box.append(e); return e; };
  const face = i => { const f = el('i', 'qk-face', who[i].icon ? '' : who[i].name[0]); if (who[i].icon) f.style.backgroundImage = `url("${who[i].icon}")`; f.style.setProperty('--c', who[i].color); return f; };
  who.forEach((w, i) => { card.style.setProperty('--c' + i, w.color); card.classList.toggle('long' + i, w.name.length > 8); });
  const sides = who.map((w, i) => {
    const e = put('div', `qk-side qk-s${i}`), f = el('div', 'qk-fbox'), mark = el('span', 'qk-mark'), slot = el('div', 'qk-slot');
    f.append(face(i), mark); e.append(f, el('b', 'qk-nm', w.name), slot); return { e, f, mark, slot, was: 0 };
  });
  const sign = put('h3', 'qk-name', g.name), vs = put('div', 'qk-vs', 'vs'), how = put('div', 'qk-how'), foot = put('div', 'qk-foot'), line = put('div', 'qk-say'), mid = put('div', 'qk-mid');
  let tapped = -1e4; // the second half of a double tap must not answer the next question (keys and scripts have no detail)
  card.addEventListener('click', e => { if (e.detail && e.timeStamp - tapped < 350) e.stopPropagation(); else tapped = e.timeStamp; }, true);
  foot.addEventListener('click', e => { if (e.target.closest('.btn')) buttons([]); }, true); // answered: the buttons go before the next ones come
  line.setAttribute('aria-live', 'polite'); how.append(el('p', '', g.how));
  if (m.prize) { const p = el('p', 'qk-prize'); p.append(el('i', 'ic coin'), `${m.duel ? 'Loser pays' : 'Win'} ${m.prize} coins`); how.append(p); }

  let view = null, asked = null, wait = [], ready = [], entered = false;
  const buttons = l => { foot.replaceChildren(...l); card.classList.toggle('nofoot', !l.length); };
  const lit = l => sides.forEach((d, i) => d.e.classList.toggle('lit', l.includes(i)));
  const say = (text, seat) => { line.textContent = text; if (seat != null) lit([seat]); }; // about one of them: that side lights up
  function show() { // from what is known right now: who is asked here, who we wait for, who is done
    sides.forEach((d, i) => {
      d.mark.className = 'qk-mark' + (ready.includes(i) ? ' ok' : wait.includes(i) ? ' dots' : ''); d.mark.innerHTML = ready.includes(i) ? CHECK : wait.includes(i) ? DOTS : '';
    });
    if (asked !== null) say(view.todo ? `${who[asked].name}, ${view.todo}` : g.kind === 'skill' ? '' : `${who[asked].name}'s turn`);
    else if (wait.length) say(`Waiting for ${wait.length === 1 ? who[wait[0]].name : 'both players'}`);
    lit(asked === null ? wait : [asked, ...wait]);
  }
  function score() {
    sides.forEach((d, i) => {
      const v = m.s.score?.[i]; if (v == null) return;
      if (m.s.to) d.slot.replaceChildren(...Array.from({ length: m.s.to }, (_, k) => el('i', 'qk-star' + (k < v ? ' on' : '')))); else { d.num ||= d.slot.appendChild(el('b', 'qk-num')); d.num.textContent = v; }
      if (v !== d.was) { d.was = v; d.slot.classList.remove('bump'); void d.slot.offsetWidth; d.slot.classList.add('bump'); }
    });
  }
  // The faces fly from where they were to where they are now.
  function shift(change) {
    const fs = sides.map(d => d.f.firstChild), was = fs.map(f => f.getBoundingClientRect()); change(); if (o.reduced) return;
    fs.forEach((f, i) => { const a = was[i], b = f.getBoundingClientRect(); if (a.width && b.width) f.animate([{ transform: `translate(${a.x + a.width / 2 - b.x - b.width / 2}px,${a.y + a.height / 2 - b.y - b.height / 2}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,1.2,.5,1)' }); });
  }

  return {
    el: card,
    intro(l) {
      buttons(l);
      if (entered) { foot.style.animation = 'none'; return; } entered = true; o.wait(300).then(sfx.land); o.wait(560).then(sfx.pop); // the two boards meet, then the sign drops
    },
    play() {
      wait = []; ready = []; asked = null; line.textContent = '';
      shift(() => { box.className = 'qk-in at-play'; card.dataset.kind = g.kind; sign.remove(); vs.remove(); how.remove(); foot.remove(); });
      view = VIEW[m.key]({ ...o, say, score, face, slots: sides.map(d => d.slot) }); mid.append(view.el); score(); show();
    },
    ask(seat, done) {
      let off = null, over = false; const end = () => { if (over) return false; over = true; off?.(); if (asked === seat) { asked = null; show(); } return true; };
      asked = seat; show(); off = view.ask(seat, mv => { if (end()) done(mv); }); if (over) off(); // answered on the spot
      return end;
    },
    waiting(seats) { wait = seats; ready = ready.filter(i => !seats.includes(i)); show(); },
    ready(seat) { wait = wait.filter(i => i !== seat); if (!ready.includes(seat)) ready.push(seat); show(); },
    async moved(seats, moves) {
      wait = []; ready = []; asked = null; show(); lit(seats);
      await view.moved(seats, moves); score();
    },
    async matched() {
      const w = m.s.win, end = el('div', 'qk-end'), star = face(w), other = face(1 - w); end.style.setProperty('--c', who[w].color);
      if (m.s.flip) { // a coin with a face on each side
        const f = el('div', 'fcoin qk-coin'), c = el('div', 'c2'), a = face(0), b = face(1); a.classList.add('c2f'); b.classList.add('c2f', 't'); c.append(a, b); f.append(c);
        const t = el('div', 'qk-tie'); t.append(el('h3', 'qk-name', "It's a tie. Coin flip!"), f); box.className = 'qk-in at-end'; box.replaceChildren(t); void c.offsetWidth; sfx.coin();
        c.style.transition = o.reduced ? 'none' : 'transform 1.2s cubic-bezier(.2,.7,.2,1)'; c.style.transform = `rotateX(${1440 + w * 180}deg)`; await o.wait(1600);
      }
      const big = el('div', 'qk-big'), text = el('h3', 'qk-name', `${who[w].name} wins!`), l = el('div', 'qk-lose'); star.classList.add('qk-first'); big.append(star); big.insertAdjacentHTML('beforeend', ROSETTE); l.append(other, el('span', '', 'Good game!'));
      end.append(el('div', 'qk-rays'), big);
      for (let i = 0; i < 26; i++) { const c = el('i', 'qk-bit'); c.style.cssText = `left:${Math.random() * 100}%;--d:${Math.random() * 0.7}s;--r:${Math.random() * 720 - 360}deg;--k:${['#ffc933', '#fff6df', '#c2362b', '#4f9a35', who[w].color][i % 5]}`; end.append(c); }
      end.append(text);
      if (m.prize && !m.duel) { const p = el('p', 'qk-prize'); p.append(el('i', 'ic coin'), `+${m.prize} coins`); end.append(p); }
      end.append(l);
      box.className = 'qk-in at-end'; box.replaceChildren(end); sfx.win(); await o.wait(2300);
    },
  };
}
