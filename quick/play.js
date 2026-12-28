// Puts a quick match on the screen: matchup() in farm/core.js asks, quick/ui.js draws, and the answers come from this device or from the phones in the room.
import { quickScreen } from './ui.js';

// o = { box, el, sfx, tone, reduced, fast, wait, who(id) -> {name, color, icon}, room() -> true when everybody is on their own phone,
//       may(id) -> this device answers for them, others() -> how many more could play, questions(ids, put, idle) -> Promise of answers (see farm/ui.js) }
export function quickHost(o) {
  let m = null, q = null, on = false; const local = [true, true];
  const look = () => m.ids.forEach((id, i) => { local[i] = o.may(id); });
  const open = x => { m = x; on = false; look(); q = quickScreen({ m, who: m.ids.map(o.who), local, el: o.el, sfx: o.sfx, tone: o.tone, reduced: o.reduced, fast: o.fast, wait: o.wait }); o.box.replaceChildren(q.el); o.box.hidden = false; };
  const btn = (text, cls, press) => { const b = o.el('button', 'btn ' + cls, text); b.type = 'button'; b.addEventListener('click', () => { o.sfx.pop(); press(); }, { once: true }); return b; };
  // seats: who was asked. Shows who everybody waits for and who is done.
  const others = seats => (wait, ready) => { look(); q.waiting(wait.map(i => seats[i])); ready.forEach(i => q.ready(seats[i])); };
  return {
    async intro(x) {
      open(x);
      if (!o.room()) return (await o.questions([x.ids[0]], (i, done) => {
        const go = btn('Play', 'primary qm', () => done('play')); q.intro([btn('Different game', 'sm', () => done('game')), !x.duel && o.others() > 0 && btn('Other players', 'sm', () => done('who')), go].filter(Boolean)); go.focus({ preventScroll: true });
      }))[0];
      q.intro([]);
      await o.questions(x.ids, (i, done) => { const go = btn(o.many() ? `${o.who(x.ids[i]).name} is ready` : "I'm ready", 'primary qm', () => done(1)); q.intro([go]); go.focus({ preventScroll: true }); return () => q?.intro([]); }, others([0, 1]));
      return 'play';
    },
    move(x, seats) {
      if (m !== x) open(x); if (!on) { on = true; q.play(); } // a phone that came back in the middle of a match starts here
      return o.questions(seats.map(s => x.ids[s]), (i, done) => q.ask(seats[i], done), others(seats));
    },
    async moved(x, seats, mv) { if (m === x) await q.moved(seats, mv); },
    async matched(x) { if (m !== x) return; await q.matched(); if (m === x) this.close(); },
    close() { if (!m) return; m = q = null; o.box.hidden = true; o.box.textContent = ''; },
  };
}
