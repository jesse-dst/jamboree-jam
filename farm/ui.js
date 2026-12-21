// Farm Party: screens around the 3D board. Runs the rules in core.js and shows every step.
import { buildBoard, createGame, rollOrder, takeTurn, current, standings, doubled, pickMini, miniPrize, award, player, needFor, LOCS, VEHICLES, ALLIES } from './core.js';
import { createFarmStage, ROAD } from './stage.js';

const STAR = '<svg class="ic st" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z"/></svg>';
const BOLT = '<svg class="ic bolt" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>';
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h14M12 5l7 7-7 7"/></svg>';
const ROAD_WORD = { drive: 'Yellow', field: 'Green', truck: 'Orange' };
const KIND_NAME = { mario: 'Mario Party', flip7: 'Flip 7', coin: 'Coin Flip Challenge' };
const TYPE_NAME = { ffa: 'Free-for-all', '1v3': '1 vs 3', '2v2': '2 vs 2' };
const hang = new Promise(() => {});

export function createFarm(api) {
  const { $, el, sfx, reduced } = api;
  const board = buildBoard();
  const stage = createFarmStage({ canvas: $('#fgl'), host: $('#fBoard'), labels: $('#fLabels'), board, reduced });
  const wait = ms => new Promise(r => setTimeout(r, reduced ? Math.min(ms, 20) : ms));
  const meta = new Map();
  let G = null, tok = 0, arrows = null, keyFn = null, rem = 16;
  const btn = (txt, cls = '') => { const b = el('button', 'btn ' + cls, txt); b.type = 'button'; return b; };
  const dot = id => { const d = el('i', 'dot'), q = meta.get(id); d.style.setProperty('--c', q.color); if (q.photo) { d.style.backgroundImage = `url(${q.photo})`; d.classList.add('ph'); } return d; };
  const coins = n => `${n} coin${n === 1 ? '' : 's'}`;

  /* ---------- player cards ---------- */
  function rideOf(p) {
    const n = board.nodes[p.node];
    if (!n.key && n.nb.every(e => e.road === 'field')) return 'tractor';
    if (!n.key && n.nb.every(e => e.road === 'truck')) return 'truck';
    return p.vehicle;
  }
  const allyOf = p => (p.ally && !(ALLIES[p.ally.key].cow && p.vehicle) ? p.ally.key : null);
  function sync() {
    if (!G) return;
    const box = $('#fPlayers'), cur = G.over ? null : current(G), lead = standings(G)[0];
    box.textContent = ''; box.dataset.n = G.players.length;
    for (const id of G.order) {
      const p = player(G, id), c = el('div', 'fp' + (p === cur ? ' cur' : ''));
      c.style.setProperty('--c', meta.get(id).color);
      const top = el('div', 'fp1'), s = el('span', 'fst' + (p === lead && p.stars > 0 ? ' lead' : '')), co = el('span', 'fco');
      s.innerHTML = STAR; s.append(String(p.stars)); co.append(el('i', 'ic coin'), String(p.coins));
      top.append(dot(id), el('span', 'fnm', p.name), s, co);
      const bot = el('div', 'fp2'), bar = el('span', 'en' + (p.energy < 35 ? ' low' : p.energy < 65 ? ' mid' : '')), f = el('i');
      f.style.width = Math.round(p.energy) + '%'; bar.append(f); bar.title = `Energy ${Math.round(p.energy)}`;
      const sn = el('span', 'fsn'); sn.append(el('i', 'ic snack'), String(p.snacks));
      bot.insertAdjacentHTML('beforeend', BOLT); bot.append(bar, sn);
      if (p.vehicle) bot.append(el('span', 'gear', p.vehicle === 'cart' ? 'Cart' : VEHICLES[p.vehicle].name.replace("Pappy's ", '')));
      if (p.tractor) bot.append(el('span', 'gear g', 'Tractor'));
      if (p.truck) bot.append(el('span', 'gear o', 'Truck'));
      if (p.ally) bot.append(el('span', 'gear a', ALLIES[p.ally.key].name + (p.ally.turns ? ' ' + p.ally.turns : '')));
      c.append(top, bot); box.append(c);
      c.setAttribute('aria-label', `${p.name}: ${p.stars} stars, ${p.coins} coins, energy ${Math.round(p.energy)}`);
      stage.setGear(id, rideOf(p), allyOf(p));
    }
    stage.setStars(G.stars);
    if (!G.over) api.status(`Round ${Math.min(G.round, G.rounds)}/${G.rounds}`, null);
  }

  /* ---------- little helpers on the board ---------- */
  function toast(text, kind = 'info', id = null) {
    const box = $('#fToasts'), t = el('div', 'ftoast ' + kind);
    if (id != null && meta.has(id)) t.append(dot(id));
    t.append(text); box.append(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), 3200);
  }
  function banner(title, text, kind) {
    const b = $('#fBanner'); b.textContent = title; b.append(el('small', '', text));
    b.className = 'fbanner ' + (kind || ''); void b.offsetWidth; b.classList.add('go');
  }
  function popText(id, text, kind) {
    const s = stage.pawnScreen(id); if (!s) return;
    const t = el('div', 'fpop ' + kind, text); t.style.left = s.x + 'px'; t.style.top = s.y + 'px';
    $('#fArrows').append(t); setTimeout(() => t.remove(), 1100);
  }
  function setView(v) { stage.setView(v); $('#fView').textContent = v === 'map' ? 'Follow player' : 'Whole farm'; }
  function turn(p, o = {}) {
    const box = $('#fTurn'); box.textContent = ''; box.hidden = false;
    if (!p) { box.hidden = true; return {}; }
    const who = el('div', 'fwho'); who.append(dot(p.id), el('b', '', p.name)); who.style.setProperty('--c', meta.get(p.id).color);
    box.append(who);
    const out = {};
    if (o.dice) {
      const row = el('div', 'fdice');
      out.dice = o.dice.map(d => { const w = el('div', 'dw'), f = el('div', 'die' + (d.ally ? ' ally' : d.who !== 'You' ? ' veh' : ''), d.value != null ? String(d.value) : '?'); w.append(f, el('small', '', d.who === 'You' ? `1-${d.sides}` : d.who)); row.append(w); return f; });
      box.append(row);
    }
    if (o.msg) { const m = el('div', 'fmsg'); m.append(el('b', '', o.msg)); if (o.sub) m.append(el('small', '', o.sub)); box.append(m); out.msg = m.firstChild; }
    if (o.roll) { out.roll = btn('Roll', 'primary froll'); box.append(out.roll); }
    return out;
  }
  function overlay(cls) {
    const o = $('#fOver'); o.textContent = ''; o.hidden = false;
    const card = el('div', 'fcard ' + (cls || '')); o.append(card); return card;
  }
  function closeOverlay() { const o = $('#fOver'); o.hidden = true; o.textContent = ''; keyFn = null; }
  function coin(small) {
    const w = el('div', 'fcoin' + (small ? ' sm' : '')), c = el('div', 'c2');
    c.innerHTML = '<div class="c2f h"><span>&#9733;</span><small>HEADS</small></div><div class="c2f t"><span>&#9670;</span><small>TAILS</small></div>';
    w.append(c); let rot = 0;
    return { el: w, async flip(heads) { rot = Math.ceil(rot / 360) * 360 + 1440 + (heads ? 0 : 180); c.style.transition = reduced ? 'none' : 'transform 1.2s cubic-bezier(.2,.7,.2,1)'; c.style.transform = `rotateX(${rot}deg)`; sfx.coin(); await wait(1250); } };
  }
  const chip = (id, cls = '') => { const b = el('button', 'mgp ' + cls); b.type = 'button'; b.append(dot(id), el('span', '', player(G, id).name)); return b; };

  /* ---------- what the rules ask the screen to do ---------- */
  const H = {
    async note(p, text, kind) { toast(text, kind, p ? p.id : null); if (kind === 'good') sfx.pop(); sync(); await wait(520); },
    async order(rolls) {
      api.status(`Round 1/${G.rounds}`, 'Rolling for who goes first');
      const card = overlay('ord'); card.append(el('h3', '', 'Who goes first?'));
      const list = el('div', 'ordl'); card.append(list);
      const cells = rolls.map((r, i) => { const row = el('div', 'ordr'), n = el('b', 'die', '?'); row.append(el('span', 'pl', String(i + 1)), dot(r.id), el('span', 'fnm', player(G, r.id).name), n); row.style.setProperty('--c', meta.get(r.id).color); list.append(row); return n; });
      for (let k = 0; k < 9; k++) { cells.forEach(c => { c.textContent = 1 + Math.floor(Math.random() * 10); }); sfx.tick(); await wait(70 + k * 12); }
      cells.forEach((c, i) => { c.textContent = rolls[i].roll; }); sfx.land(); sync();
      await wait(1700); closeOverlay();
    },
    async ready(p, dice) {
      stage.setActive(p.id); sync();
      api.status(null, `${p.name}'s turn`);
      const t = turn(p, { dice, roll: true });
      await new Promise(res => { const go = () => { keyFn = null; res(); }; t.roll.addEventListener('click', go, { once: true }); keyFn = k => { if (k === ' ' || k === 'enter') go(); }; t.roll.focus({ preventScroll: true }); });
    },
    async rolled(p, dice, total) {
      const t = turn(p, { dice: dice.map(d => ({ ...d, value: null })), msg: 'Rolling' });
      t.dice.forEach(d => d.classList.add('roll'));
      for (let k = 0; k < 8; k++) { t.dice.forEach((d, i) => { d.textContent = 1 + Math.floor(Math.random() * dice[i].sides); }); sfx.tick(); await wait(65); }
      t.dice.forEach((d, i) => { d.classList.remove('roll'); d.textContent = dice[i].value; }); t.msg.textContent = `Move ${total}`; sfx.land();
      await wait(420);
      turn(p, { dice, msg: `${total} to go` });
    },
    direction(p, opts, left, blockedRoads) {
      return new Promise(res => {
        if (stage.view === 'map') setView('follow');
        stage.focus();
        const t = turn(p, { msg: `Which way? ${left} to go`, sub: blockedRoads.length ? `${ROAD_WORD[blockedRoads[0]]} roads need ${needFor(blockedRoads[0])}` : 'Tap an arrow on the board' });
        const box = $('#fArrows'); box.querySelectorAll('.farr').forEach(a => a.remove());
        const done = to => { arrows = null; keyFn = null; box.querySelectorAll('.farr').forEach(a => a.remove()); sfx.pop(); t.msg.textContent = `${left} to go`; res(to); };
        const items = opts.map((o, i) => {
          const b = el('button', 'farr'); b.type = 'button'; b.style.setProperty('--c', ROAD[o.road]);
          const ic = el('span', 'ai'); ic.innerHTML = ARROW;
          const name = o.toward ? LOCS[o.toward].short : 'Onward';
          b.append(ic, el('span', 'al', name)); b.setAttribute('aria-label', `Go toward ${name}`);
          b.addEventListener('click', () => done(o.to)); box.append(b);
          return { o, b, ic, key: String(i + 1) };
        });
        arrows = { items, pid: p.id };
        keyFn = k => { const it = items.find(q => q.key === k); if (it) done(it.o.to); };
      });
    },
    async step(p, from, to, left, pushBack) {
      const e = board.nodes[from].nb.find(q => q.to === to), road = e ? e.road : 'walk';
      const kind = road === 'field' ? 'tractor' : road === 'truck' ? 'truck' : p.vehicle;
      stage.setGear(p.id, kind, allyOf(p));
      if (!pushBack) stage.focus();
      await stage.moveTo(p.id, to, kind ? 165 : 225);
      sfx.tick();
      if (pushBack) { toast(`${p.name} moves back a space`, 'bad', p.id); await wait(350); }
      else { const m = $('#fTurn .fmsg b'); if (m) m.textContent = left ? `${left} to go` : 'Landed'; }
    },
    choose(p, q) {
      return new Promise(res => {
        const card = overlay('ch'); card.style.setProperty('--c', meta.get(p.id).color);
        const head = el('div', 'chh'); head.append(dot(p.id), el('b', '', p.name), el('span', 'fco')); head.lastChild.append(el('i', 'ic coin'), String(p.coins));
        const opts = el('div', 'fopts');
        const done = id => { closeOverlay(); sfx.pop(); res(id); };
        q.options.forEach((o, i) => {
          const b = el('button', 'fopt' + (o.best ? ' best' : '') + (o.id === 'skip' ? ' skip' : '')); b.type = 'button';
          b.append(el('b', '', o.label)); if (o.sub) b.append(el('small', '', o.sub));
          b.addEventListener('click', () => done(o.id)); opts.append(b); o.key = String(i + 1);
        });
        card.append(head, el('h3', '', q.title), el('p', '', q.text), opts);
        keyFn = k => { const o = q.options.find(x => x.key === k); if (o) done(o.id); };
      });
    },
    async starBought(p, value, from) {
      banner(value > 1 ? 'Two stars' : 'Star', from ? `${p.name} takes it from ${from.name}` : `${p.name} buys ${value > 1 ? 'a double star' : 'a star'}`, 'star');
      stage.burst(p.id, 'star', 44); sfx.win(); sync(); await wait(1500);
    },
    async starMoved(star) { stage.setStars(G.stars); toast(`${star.value > 1 ? 'A double star' : 'A star'} is waiting at ${LOCS[star.loc].name}`, 'star'); await wait(380); },
    async event(p, title, text, kind) { banner(title, text, kind); if (kind === 'good') sfx.win(); else sfx.undo(); stage.burst(p.id, kind === 'good' ? 'good' : 'bad', 18); sync(); await wait(1900); },
    async teleport(list) { stage.focus(); await Promise.all(list.map(q => stage.moveTo(q.id, q.node, 850, true))); sfx.land(); sync(); await wait(250); },
    async space(p, kind, text) { popText(p.id, text, kind); stage.burst(p.id, kind === 'blue' ? 'coin' : 'bad', kind === 'blue' ? 12 : 8); if (kind === 'blue') sfx.pop(); else sfx.undo(); sync(); await wait(480); },
    async duel(p, q, winner, c) {
      const card = overlay('duel'), row = el('div', 'dvs'), cn = coin();
      row.append(chip(p.id, 'h'), el('span', 'vs2', 'vs'), chip(q.id, 't'));
      const msg = el('p', '', `${p.name} landed on ${q.name}. Heads ${p.name}, tails ${q.name}.`);
      card.append(el('h3', '', 'Coin flip'), row, cn.el, msg);
      await wait(350); await cn.flip(winner === p);
      const loser = winner === p ? q : p;
      msg.textContent = `${winner.name} wins${c ? ' ' + coins(c) : ''}. ${loser.name} moves back a space.`;
      row.children[winner === p ? 0 : 2].classList.add('win'); sfx.win(); sync();
      await wait(1500); closeOverlay();
    },
    minigame,
  };

  /* ---------- end-of-round mini-game ---------- */
  function minigame() {
    return new Promise(resolve => {
      turn(null); api.status(null, 'Mini-game time');
      const card = overlay('mg'), head = el('div', 'mgh'), kinds = el('div', 'mgk'), body = el('div', 'mgb'), info = el('p', 'mgi'), foot = el('div', 'mgf');
      head.append(el('h3', '', `Round ${G.round} mini-game`)); if (doubled(G)) head.append(el('span', 'dbl', 'Double coins'));
      const spin = btn('Spin again'), skip = btn('No winner'), done = btn('Give the coins', 'primary');
      foot.append(spin, skip, done); card.append(head, kinds, body, info, foot);
      const tiles = {}; let kind = null, winners = [], prize = 0, m = null, busy = false, tie = null;
      for (const k of ['mario', 'flip7']) {
        const b = el('button', 'mgt'); b.type = 'button'; b.append(el('b', '', KIND_NAME[k]), el('small', '', k === 'mario' ? 'mini-game' : 'card game'));
        b.addEventListener('click', () => { if (!busy) { sfx.pop(); setKind(k); } }); tiles[k] = b; kinds.append(b);
      }
      const light = k => { for (const t in tiles) tiles[t].classList.toggle('on', t === k); };
      const setWin = (ids, amount, text) => { winners = ids; prize = amount; done.disabled = !ids.length; info.textContent = text; body.querySelectorAll('.mgp').forEach(b => b.classList.toggle('win', ids.includes(+b.dataset.id))); if (ids.length) sfx.win(); };
      const pchip = (id, onTap) => { const b = chip(id); b.dataset.id = id; b.addEventListener('click', () => (tie ? tieTap(id, b) : onTap())); return b; };
      const tieBtn = btn("It's a tie", 'sm');
      function tieTap(id, b) { tie.ids = tie.ids.includes(id) ? tie.ids.filter(x => x !== id) : [...tie.ids, id]; b.classList.toggle('win', tie.ids.includes(id)); tieBtn.disabled = tie.ids.length < 2; sfx.pop(); }
      tieBtn.addEventListener('click', () => {
        if (busy) return;
        if (!tie) { tie = { ids: [], key: kind === 'flip7' ? 'flip7' : 'ffa' }; setWin([], 0, 'Tap everyone who tied, then flip'); tieBtn.textContent = 'Flip for it'; tieBtn.disabled = true; return; }
        const t = tie; tie = null; showCoin(t.ids, t.key);
      });
      const tieRow = () => { tie = null; tieBtn.textContent = "It's a tie"; tieBtn.disabled = false; const r = el('div', 'mgr'); r.append(tieBtn); return r; };

      function showMario(type) {
        m = api.fair.pick(type); body.textContent = '';
        const top = el('div', 'mgr'), g = btn(api.game().name, 'gchip2'), again = btn('New players', 'sm');
        g.addEventListener('click', () => { api.nextGame(); g.textContent = api.game().name; pickName(); });
        again.addEventListener('click', () => { sfx.pop(); showMario(m.type); });
        top.append(g, el('b', 'mty', TYPE_NAME[m.type]), again); body.append(top);
        const nm = el('div', 'mgname'), other = btn('Different mini-game', 'sm');
        const pickName = () => { nm.textContent = api.mini(m.type); nm.classList.remove('pop'); void nm.offsetWidth; nm.classList.add('pop'); };
        other.addEventListener('click', () => { sfx.pop(); pickName(); });
        const nrow = el('div', 'mgr'); nrow.append(nm, other); body.append(nrow); pickName();
        const row = el('div', 'mgs');
        const side = (ids, label, cls, amount, text) => { const s = el('div', 'mgside ' + cls); s.append(el('small', '', label)); const r = el('div', 'mgps'); ids.forEach(id => r.append(pchip(id, () => setWin(ids, amount, text)))); s.append(r); return s; };
        if (m.type === 'ffa') { const s = el('div', 'mgside'), r = el('div', 'mgps'); m.a.forEach(id => r.append(pchip(id, () => setWin([id], miniPrize(G, 'ffa'), `${player(G, id).name} wins ${coins(miniPrize(G, 'ffa'))}`)))); s.append(r); row.append(s); }
        else if (m.type === '1v3') row.append(side(m.a, 'Solo', 'a', miniPrize(G, '1v3', 'solo'), `${player(G, m.a[0]).name} wins ${coins(miniPrize(G, '1v3', 'solo'))}`), el('span', 'vs2', 'vs'), side(m.b, 'The trio', 'b', miniPrize(G, '1v3', 'trio'), `The trio wins ${coins(miniPrize(G, '1v3', 'trio'))} each`));
        else row.append(side(m.a, 'Team A', 'a', miniPrize(G, '2v2'), `Team A wins ${coins(miniPrize(G, '2v2'))} each`), el('span', 'vs2', 'vs'), side(m.b, 'Team B', 'b', miniPrize(G, '2v2'), `Team B wins ${coins(miniPrize(G, '2v2'))} each`));
        body.append(row);
        if (m.type === 'ffa') body.append(tieRow());
        if (m.bench.length) body.append(el('p', 'mgbench', 'Sitting out: ' + m.bench.map(id => player(G, id).name).join(', ')));
        setWin([], 0, m.type === 'ffa' ? `Play it, then tap the winner. ${coins(miniPrize(G, 'ffa'))} to win.` : 'Play it, then tap the winning side.');
      }
      function showFlip7() {
        body.textContent = ''; const r = el('div', 'mgps all');
        G.players.forEach(p => r.append(pchip(p.id, () => setWin([p.id], miniPrize(G, 'flip7'), `${p.name} wins ${coins(miniPrize(G, 'flip7'))}`))));
        body.append(el('p', 'mgbench', 'Everybody plays a hand of Flip 7.'), r, tieRow());
        setWin([], 0, `Tap the winner. ${coins(miniPrize(G, 'flip7'))} to win.`);
      }
      function showCoin(ids, key) {
        body.textContent = ''; body.append(el('p', 'mgbench', 'Tie! A coin flip decides the winner.'));
        let queue = ids.slice().sort(() => Math.random() - 0.5);
        const r = el('div', 'mgps all'), cn = coin(true), flip = btn('Flip', 'primary sm'), line = el('div', 'mgr');
        const chips = {}; queue.forEach(id => { chips[id] = chip(id); chips[id].dataset.id = id; chips[id].disabled = true; r.append(chips[id]); });
        line.append(cn.el, flip); body.append(r, line);
        const next = () => { for (const id in chips) chips[id].classList.toggle('up', queue.length > 1 && (+id === queue[0] || +id === queue[1])); info.textContent = queue.length > 1 ? `${player(G, queue[0]).name} is heads, ${player(G, queue[1]).name} is tails.` : info.textContent; };
        flip.addEventListener('click', async () => {
          if (busy || queue.length < 2) return; busy = true; flip.disabled = true;
          const heads = Math.random() < 0.5, a = queue.shift(), b = queue.shift(), w = heads ? a : b, l = heads ? b : a;
          await cn.flip(heads); if (!body.contains(r)) { busy = false; return; }
          chips[l].classList.add('out'); queue.push(w); busy = false;
          if (queue.length === 1) { flip.hidden = true; for (const id in chips) chips[id].classList.remove('up'); setWin([w], miniPrize(G, key), `${player(G, w).name} wins the coin flip and ${coins(miniPrize(G, key))}`); }
          else { flip.disabled = false; sfx.pop(); next(); }
        });
        setWin([], 0, ''); next();
      }
      function setKind(k) { kind = k; light(k); if (k === 'mario') showMario(); else showFlip7(); }
      async function roll() {
        if (busy) return; busy = true; spin.disabled = skip.disabled = done.disabled = true; body.textContent = ''; info.textContent = 'Picking the game';
        const pick = pickMini(G), order = ['mario', 'flip7'];
        let i = Math.floor(Math.random() * 2); const steps = 9 + ((order.indexOf(pick) - i - 9) % 2 + 2) % 2;
        let delay = 70;
        for (let k = 0; k < steps; k++) { i = (i + 1) % 2; light(order[i]); sfx.tick(); await wait(delay); delay *= 1.17; }
        busy = false; spin.disabled = skip.disabled = false; sfx.land(); setKind(pick);
      }
      const finish = give => {
        if (busy) return;
        if (give && winners.length) { award(G, winners, prize); winners.forEach(id => stage.burst(id, 'coin', 16)); toast(info.textContent, 'good'); }
        if (kind === 'mario' && m) api.fair.commit(m);
        G.lastMini = kind; kind = null; closeOverlay(); sync(); resolve();
      };
      spin.addEventListener('click', roll); skip.addEventListener('click', () => finish(false)); done.addEventListener('click', () => finish(true));
      roll();
    });
  }

  /* ---------- the end ---------- */
  function fillStandings(list) {
    list.textContent = ''; if (!G) return null;
    const rk = standings(G); list.style.gridTemplateRows = `repeat(${Math.ceil(rk.length / 2)}, auto)`;
    let place = 0, prev = '';
    rk.forEach((p, i) => {
      const k = p.stars + ':' + p.coins; if (k !== prev) { place = i + 1; prev = k; }
      const li = el('li', place === 1 ? 'first' : ''), sc = el('span', 'rp fsc');
      sc.innerHTML = `${STAR}${p.stars}<i class="ic coin"></i>${p.coins}`;
      li.append(el('span', 'pl', String(place)), dot(p.id), el('span', 'rn', p.name), sc); list.append(li);
    });
    return rk.filter(p => p.stars === rk[0].stars && p.coins === rk[0].coins);
  }
  function final() {
    turn(null); stage.setActive(null); setView('map');
    const card = overlay('fin'), title = el('h3'), list = el('ol', 'rank'), foot = el('div', 'mgf');
    const tied = fillStandings(list), flip = btn('Flip for the win', 'primary'), look = btn('See the farm'), again = btn('New game', tied.length > 1 ? '' : 'primary');
    const crown = w => { title.textContent = `${w.name} wins the farm`; api.status('Game over', `${w.name} wins`); stage.burst(w.id, 'star', 60); sfx.win(); };
    card.append(title, list, foot); foot.append(look, again);
    if (tied.length > 1) {
      title.textContent = "It's a tie at the top"; api.status('Game over', 'Tie at the top'); foot.prepend(flip);
      const cn = coin(true); let q = tied.map(p => p.id), busy = false;
      const msg = el('p', 'mgi', `${player(G, q[0]).name} is heads, ${player(G, q[1]).name} is tails.`);
      flip.addEventListener('click', async () => {
        if (busy) return; busy = true; if (!cn.el.isConnected) card.insertBefore(cn.el, foot), card.insertBefore(msg, foot);
        const heads = Math.random() < 0.5, a = q.shift(), b = q.shift(); await cn.flip(heads); q.push(heads ? a : b); busy = false;
        if (q.length === 1) { flip.remove(); msg.textContent = ''; crown(player(G, q[0])); } else msg.textContent = `${player(G, q[0]).name} is heads, ${player(G, q[1]).name} is tails.`;
      });
    } else crown(tied[0]);
    look.addEventListener('click', closeOverlay);
    again.addEventListener('click', () => api.newGame());
  }

  /* ---------- wiring ---------- */
  stage.onFrame(() => {
    if (!arrows) return;
    const c = stage.pawnScreen(arrows.pid); if (!c) return;
    const R = 3.5 * rem, ang = arrows.items.map(it => { const q = stage.nodeScreen(it.o.to); return Math.atan2(q.y - c.y, q.x - c.x); });
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < ang.length; i++) for (let j = i + 1; j < ang.length; j++) {
      const d = Math.atan2(Math.sin(ang[j] - ang[i]), Math.cos(ang[j] - ang[i]));
      if (Math.abs(d) < 0.8) { const push = ((0.8 - Math.abs(d)) / 2) * (d >= 0 ? 1 : -1); ang[i] -= push; ang[j] += push; }
    }
    arrows.items.forEach((it, i) => {
      it.b.style.transform = `translate3d(${(c.x + Math.cos(ang[i]) * R).toFixed(1)}px,${(c.y + Math.sin(ang[i]) * R).toFixed(1)}px,0) translate(-50%,-50%)`;
      it.ic.style.transform = `rotate(${ang[i].toFixed(3)}rad)`;
    });
  });
  $('#fView').addEventListener('click', () => { setView(stage.view === 'map' ? 'follow' : 'map'); sfx.pop(); });
  $('#fKeyBtn').addEventListener('click', () => { const k = $('#fKey'); k.hidden = !k.hidden; $('#fKeyBtn').setAttribute('aria-expanded', !k.hidden); });
  document.addEventListener('keydown', e => {
    if (!G || api.phase() !== 'farm' || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (k === 'm') { setView(stage.view === 'map' ? 'follow' : 'map'); return; }
    if (keyFn && (k === ' ' || k === 'enter' || /^[1-9]$/.test(k))) { e.preventDefault(); keyFn(k); }
  });
  const measure = () => { rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; };
  addEventListener('resize', measure); measure();

  async function run(my) {
    const host = { sync: () => { if (my === tok) sync(); } };
    for (const k of Object.keys(H)) host[k] = async (...a) => { if (my !== tok) await hang; const r = await H[k](...a); if (my !== tok) await hang; return r; };
    await rollOrder(G, host);
    while (!G.over && my === tok) await takeTurn(G, host);
    if (my === tok) { sync(); final(); }
  }
  function clear() { arrows = null; keyFn = null; closeOverlay(); turn(null); $('#fArrows').textContent = ''; $('#fToasts').textContent = ''; $('#fKey').hidden = true; }

  return {
    start({ players, rounds }) {
      tok++; clear(); measure(); meta.clear(); players.forEach(p => meta.set(p.id, p));
      G = createGame({ players, rounds, board });
      stage.setPlayers(players); G.players.forEach(p => stage.place(p.id, p.node));
      setView('follow'); stage.setActive(G.players[0].id); stage.start(); stage.snap(); sync();
      run(tok).catch(err => { console.error('Farm game stopped:', err); toast('Something went wrong. Start a new game.', 'bad'); });
    },
    stop() { tok++; clear(); stage.stop(); G = null; },
    toast, fillStandings,
    get game() { return G; },
    stage,
  };
}
