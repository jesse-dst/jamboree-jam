// Farm Party: screens around the 3D board. Runs the rules in core.js and shows every step.
import { buildBoard, createGame, rollOrder, takeTurn, current, standings, doubled, pickMini, miniPrize, award, player, needFor, placeName, LOCS, VEHICLES, ALLIES, RULES } from './core.js';
import { createFarmStage, ROAD } from './stage.js';
import { LOOKS, portrait } from '../cast.js';

const STAR = '<svg class="ic st" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z"/></svg>';
const BOLT = '<svg class="ic bolt" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>';
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h14M12 5l7 7-7 7"/></svg>';
const ROAD_WORD = { drive: 'Yellow', field: 'Green', truck: 'Orange' };
const KIND_NAME = { mario: 'Mario Party', flip7: 'Flip 7' };
const FAST = new URLSearchParams(location.search).has('fast'); // for tests: no waiting
const hang = new Promise(() => {});
// Little faces for the three calves (each with its own ear tag color) and Ryder the dog. The other helpers are people and use their own picture.
const CALF = { shadow: '#ffd21f', sprout: '#7be06a', stormy: '#79c4ff' }, face = svg => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path fill="#bfe6fa" d="M0 0h40v40H0z"/>${svg}</svg>`)}`;
const helperPic = key => (key === 'ryder' ? face('<path d="M12 12C9 5 5 5 2 8c0 6 3 9 7 11zM28 12c3-7 7-7 10-4 0 6-3 9-7 11z" fill="#1b1a1f"/><path d="M10 27c-2 5 0 10 3 13h14c3-3 5-8 3-13z" fill="#fffaf0"/><path d="M20 6c8 0 12 6 11 13-1 7-5 12-11 12S10 26 9 19C8 12 12 6 20 6z" fill="#2b292f"/><path d="M20 6c3 0 3 6 4 11 1 3 4 5 4 9 0 5-4 7-8 7s-8-2-8-7c0-4 3-6 4-9 1-5 1-11 4-11z" fill="#fffaf0"/><g fill="#d98a35"><circle cx="13.8" cy="18" r="2.7"/><circle cx="26.2" cy="18" r="2.7"/></g><g fill="#14100f"><circle cx="13.8" cy="18" r="1.5"/><circle cx="26.2" cy="18" r="1.5"/><ellipse cx="20" cy="25" rx="3.4" ry="2.5"/></g>')
  : CALF[key] ? face(`<path d="M11 13C5 9 2 13 3 17c3 3 7 2 9 0zM29 13c6-4 9 0 8 4-3 3-7 2-9 0zM20 7c8 0 11 6 10 13-1 8-4 14-10 14S11 28 10 20C9 13 12 7 20 7z" fill="#2a272d"/><path d="M3 14l6 1-1 7-6-1z" fill="${CALF[key]}"/><ellipse cx="20" cy="28" rx="8.5" ry="6.5" fill="#45404a"/><g fill="#141216"><circle cx="16.5" cy="28" r="1.5"/><circle cx="23.5" cy="28" r="1.5"/></g><g fill="#fff"><circle cx="14" cy="18" r="2.9"/><circle cx="26" cy="18" r="2.9"/></g><g fill="#16233f"><circle cx="14.3" cy="18.3" r="2"/><circle cx="25.7" cy="18.3" r="2"/></g>`) : portrait(LOOKS[key], 96, '#bfe6fa'));

export async function createFarm(api) {
  const { $, el, sfx, reduced } = api, board = buildBoard();
  const stage = await createFarmStage({ canvas: $('#fgl'), host: $('#fBoard'), labels: $('#fLabels'), board, reduced });
  const meta = new Map();
  let G = null, tok = 0, arrow = null, keyFn = null, rem = 16, area = null, shown = null, movedAt = 0, signT = 0, taught = false;
  // Every wait belongs to the game it started in: after New game, a step of the old game never wakes up again.
  const mine = async p => { const my = tok, v = await p; if (my !== tok) await hang; return v; };
  const wait = ms => mine(new Promise(r => setTimeout(r, FAST ? Math.min(ms, 20) : ms)));
  const tone = api.tone || sfx.pop;
  const btn = (txt, cls = '') => { const b = el('button', 'btn ' + cls, txt); b.type = 'button'; return b; };
  const dot = id => { const d = el('i', 'dot'), q = meta.get(id); d.style.setProperty('--c', q.color); if (q.icon) { d.style.backgroundImage = `url(${q.icon})`; d.classList.add('ph'); } return d; };
  const name = id => player(G, id).name, rnd = n => Math.floor(Math.random() * n);
  const coins = n => `${n} coin${n === 1 ? '' : 's'}`;
  const price = n => { const c = el('span', 'fco'); c.append(el('i', 'ic coin'), String(n)); return c; };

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
    const box = $('#fPlayers'), lead = G.winner != null ? player(G, G.winner) : standings(G)[0];
    box.textContent = ''; box.dataset.n = G.players.length;
    for (const id of G.order) {
      const p = player(G, id), c = el('div', 'fp' + (id === shown ? ' cur' : '')), kit = [];
      c.style.setProperty('--c', meta.get(id).color);
      const top = el('div', 'fp1'), s = el('span', 'fst' + (p === lead && p.stars > 0 ? ' lead' : ''));
      s.innerHTML = STAR; s.append(String(p.stars));
      top.append(dot(id), el('span', 'fnm' + (p.name.length > 8 ? ' long' : ''), p.name), s, price(p.coins));
      const bot = el('div', 'fp2'), bar = el('span', 'en' + (p.energy < 35 ? ' low' : p.energy < 65 ? ' mid' : '')), f = el('i');
      f.style.width = Math.round(p.energy) + '%'; bar.append(f); bar.title = `Energy ${Math.round(p.energy)}`;
      const sn = el('span', 'fsn'); sn.append(el('i', 'ic snack'), String(p.snacks));
      bot.insertAdjacentHTML('beforeend', BOLT); bot.append(bar, sn);
      const gear = (cls, title) => { const g = el('span', 'gear ' + cls); g.title = title; kit.push(title); bot.append(g); return g; };
      if (p.vehicle) gear(p.vehicle, VEHICLES[p.vehicle].name);
      if (p.tractor) gear('tractor', 'Tractor');
      if (p.truck) gear('truck', 'Feed truck');
      if (p.ally) { const { key, turns } = p.ally, g = gear('pal', ALLIES[key].name + (turns ? `, ${turns} more turn${turns > 1 ? 's' : ''}` : '')), i = el('i'); i.style.backgroundImage = `url("${helperPic(key)}")`; g.append(i, turns ? String(turns) : ''); }
      c.append(top, bot); box.append(c);
      c.setAttribute('aria-label', `${p.name}: ${p.stars} stars, ${p.coins} coins, energy ${Math.round(p.energy)}${kit.map(k => ', ' + k).join('')}`);
      stage.setGear(id, rideOf(p), allyOf(p));
    }
    stage.setStars(G.stars);
    if (!G.over) api.status(`Round ${Math.min(G.round, G.rounds)}/${G.rounds}`, null);
  }
  // Whose turn it is: their card lights up and the camera goes to them, before anything else happens to them.
  function spotlight(id) {
    if (id === shown) return; shown = id; movedAt = performance.now();
    if (stage.view === 'map') setView('follow');
    turn(null); stage.setActive(id); stage.focus(); // the last player's bar goes with them
  }

  /* ---------- little helpers on the board ---------- */
  function toast(text, kind = 'info', id = null) {
    const box = $('#fToasts'), t = el('div', 'ftoast ' + kind);
    if (id != null && meta.has(id)) t.append(dot(id));
    t.append(text); box.append(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), 3200);
  }
  // A big sign drops in, stays long enough to read, and goes. The camera keeps the player in the picture below it.
  function sign(title, text, kind, ms = 2300) {
    const b = $('#fBanner'); b.textContent = title; if (text) b.append(el('small', '', text));
    b.className = `fbanner ${kind}${title.length > 18 ? ' long' : ''}`; b.style.setProperty('--ms', ms + 'ms'); void b.offsetWidth; b.classList.add('go');
    stage.signUp(!/star|turn/.test(kind)); clearTimeout(signT); signT = setTimeout(() => stage.signUp(false), ms);
    return wait(ms);
  }
  function signDown() { clearTimeout(signT); $('#fBanner').className = 'fbanner'; stage.signUp(false); }
  function popText(id, text, kind) {
    const s = stage.tagScreen(id); if (!s?.on) return;
    const t = el('div', 'fpop ' + kind, text); t.style.left = s.x + 'px'; t.style.top = s.y + 'px';
    $('#fArrows').append(t); t.addEventListener('animationend', () => t.remove());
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
    if (o.msg) { const m = el('div', 'fmsg'); m.append(el('b', '', o.msg)); if (o.sub) m.append(el('small', '', o.sub)); box.append(m); }
    if (o.roll) { out.roll = btn('Roll', 'primary froll'); box.append(out.roll); }
    return out;
  }
  const say = text => { const m = $('#fTurn .fmsg'); if (m) m.replaceChildren(el('b', '', text)); };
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
  const chip = (id, cls = '') => { const b = el('button', 'mgp ' + cls); b.type = 'button'; b.dataset.id = id; b.append(dot(id), el('span', '', name(id))); return b; };
  // A tie: two at a time flip for it and the winner stays on, until one is left. text = the line that says who has which side.
  function flipOff(ids, text) {
    const q = ids.slice().sort(() => Math.random() - 0.5), row = el('div', 'mgps all'), line = el('div', 'mgr'), cn = coin(true), flip = btn('Flip', 'primary sm');
    const chips = new Map(q.map(id => [id, chip(id)])); for (const c of chips.values()) { c.disabled = true; row.append(c); } line.append(cn.el, flip);
    const next = () => { for (const [id, c] of chips) { c.classList.toggle('h', id === q[0]); c.classList.toggle('t', id === q[1]); } text.textContent = `${name(q[0])} is heads, ${name(q[1])} is tails.`; };
    const won = new Promise(res => flip.addEventListener('click', async () => {
      flip.disabled = true; const heads = Math.random() < 0.5, [a, b] = q.splice(0, 2), w = heads ? a : b;
      await cn.flip(heads); if (!row.isConnected) return; chips.get(heads ? b : a).classList.add('out'); q.push(w);
      if (q.length > 1) { flip.disabled = false; sfx.pop(); next(); return; }
      flip.remove(); chips.get(w).classList.remove('h', 't'); chips.get(w).classList.add('win'); text.textContent = `${name(w)} wins the coin flip`; sfx.win(); res(w);
    }));
    next(); return { parts: [row, line], won };
  }

  /* ---------- what the rules ask the screen to do ---------- */
  const H = {
    async note(p, text, kind) { toast(text, kind, p ? p.id : null); if (kind === 'good') sfx.pop(); sync(); await wait(520); },
    async order(rolls) { // nobody can tell who goes first until the last number stops
      api.status(`Round 1/${G.rounds}`, 'Rolling for who goes first');
      const card = overlay('ord'), title = el('h3', '', 'Who goes first?'), list = el('div', 'ordl'); card.append(title, list);
      list.style.gridTemplateRows = `repeat(${Math.ceil(rolls.length / 2)}, auto)`;
      const rows = G.players.map(p => { const row = el('div', 'ordr'), pl = el('span', 'pl'), die = el('b', 'die', '?'); row.append(pl, dot(p.id), el('span', 'fnm', p.name), die); list.append(row); return { row, pl, die, at: rolls.findIndex(r => r.id === p.id), spin: !reduced }; });
      const spin = async n => { for (let k = 0; k < n; k++) { for (const r of rows) if (r.spin) r.die.textContent = 1 + rnd(10); sfx.tick(); await wait(80); } };
      await spin(11);
      for (const r of rows) { r.spin = false; r.die.textContent = rolls[r.at].roll; r.die.classList.add('got'); sfx.land(); await spin(3); }
      await wait(300);
      const was = rows.map(r => r.row.getBoundingClientRect());
      for (const r of rows) { r.row.style.order = r.at; r.pl.textContent = r.at + 1; }
      if (!reduced) rows.forEach((r, i) => { const b = r.row.getBoundingClientRect(); r.row.animate([{ transform: `translate(${was[i].x - b.x}px,${was[i].y - b.y}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.3,1.2,.5,1)' }); });
      title.textContent = `${name(rolls[0].id)} goes first!`; sfx.win(); sync();
      await wait(1700); closeOverlay();
    },
    async ready(p, dice) {
      spotlight(p.id); sync(); stage.hero(p.id); stage.showDice(p.id, dice); stage.react(p.id, 'wave');
      api.status(null, `${p.name}'s turn`);
      const f = 392 * 2 ** (G.players.indexOf(p) / 6); tone(f, 0, 0.13, 'triangle', 0.13); tone(f * 1.335, 0.12, 0.22, 'triangle', 0.13); // everybody has their own two notes
      $('#fBanner').style.setProperty('--c', meta.get(p.id).color); sign(`${p.name}'s turn`, '', 'turn', 1300);
      const t = turn(p, { dice, roll: true });
      await new Promise(res => { const go = () => { keyFn = null; res(); }; t.roll.addEventListener('click', go, { once: true }); keyFn = k => (k === ' ' || k === 'enter') && (go(), true); t.roll.focus({ preventScroll: true }); });
    },
    async rolled(p, dice, total) {
      signDown(); if (stage.view === 'map') { setView('follow'); stage.hero(p.id); }
      const t = turn(p, { dice: dice.map(d => ({ ...d, value: null })), msg: 'Rolling' });
      await mine(stage.hitDice(p.id, dice.map(d => d.value), i => { t.dice[i].textContent = dice[i].value; t.dice[i].classList.add('got'); sfx.land(); }));
      say(`Move ${total}`); stage.count(p.id, total);
      const big = dice.length === 1 && total > 8;
      if (big || dice.length > 1) { popText(p.id, big ? 'Big roll!' : total, 'big'); sfx.win(); if (big) stage.burst(p.id, 'star', 24); }
      await wait(big || dice.length > 1 ? 900 : 320);
      turn(p, { dice, msg: `${total} to go` });
    },
    direction(p, ways, left, shut) {
      return new Promise(res => {
        if (stage.view === 'map') setView('follow');
        stage.focus(); $('#fLabels').classList.add('asking'); // the name tag makes room for the arrows; the bar has the name
        turn(p, { msg: `Which way? ${left} to go`, sub: shut.length ? `${ROAD_WORD[shut[0]]} roads need ${needFor(shut[0])}` : 'Tap an arrow on the board' });
        const done = to => { dropArrows(); sfx.pop(); turn(p, { msg: `${left} to go` }); res(to); };
        const items = ways.map((o, i) => {
          const b = el('button', 'farr'), ic = el('span', 'ai'), al = el('span', 'al', LOCS[o.toward].short), far = o.star || o.cart; b.type = 'button'; b.dataset.num = i + 1; b.style.setProperty('--c', ROAD[o.road]); ic.innerHTML = ARROW;
          if (far) { const g = el('span', 'as'); g.innerHTML = o.star ? STAR : '<i class="gear cart"></i>'; g.append(String(far)); al.append(g); }
          b.append(ic, al); b.setAttribute('aria-label', `Go toward ${placeName(o.toward)}${far ? `, ${o.star ? 'star' : 'golf cart'} in ${far} spaces` : ''}`);
          b.addEventListener('click', () => done(o.to)); $('#fArrows').append(b);
          return { o, b, ic, w: b.offsetWidth, h: b.offsetHeight, x: 0, y: 0 };
        });
        arrow = { items, pid: p.id }; measure(); items[0].b.focus({ preventScroll: true });
        keyFn = k => { const it = items[k - 1]; if (it) done(it.o.to); return !!it; };
      });
    },
    async step(p, from, to, left, pushBack) {
      const road = board.nodes[from].nb.find(q => q.to === to)?.road, kind = road === 'field' ? 'tractor' : road === 'truck' ? 'truck' : p.vehicle;
      stage.setGear(p.id, kind, allyOf(p));
      if (!pushBack) stage.focus();
      await mine(stage.moveTo(p.id, to, kind ? 190 : 300));
      sfx.tick();
      if (pushBack) { toast(`${p.name} moves back a space`, 'bad', p.id); await wait(350); }
      else { say(left ? `${left} to go` : 'Landed'); stage.count(p.id, left || null); }
    },
    async choose(p, q) {
      await wait(500 - (performance.now() - movedAt)); // at the start of a turn, let the camera reach them first
      return new Promise(res => {
        const card = overlay('ch'); card.style.setProperty('--c', meta.get(p.id).color);
        const head = el('div', 'chh'), opts = el('div', 'fopts' + (q.options[0].who ? ' who' : '')); head.append(dot(p.id), el('b', '', p.name), price(p.coins));
        const done = id => { closeOverlay(); sfx.pop(); res(id); };
        const all = q.options.map((o, i) => {
          const b = el('button', 'fopt' + (o.best ? ' best' : '') + (/^(skip|back)$/.test(o.id) ? ' skip' : '')), t = el('span'); b.type = 'button'; b.dataset.num = i + 1;
          t.append(el('b', '', o.label)); if (o.sub) t.append(el('small', '', o.sub));
          if (o.who) b.append(dot(o.who)); b.append(t); if (o.cost) b.append(price(o.cost));
          b.addEventListener('click', () => done(o.id)); opts.append(b); return b;
        });
        card.append(head, el('h3', '', q.title), el('p', '', q.text), opts); (all[q.options.findIndex(o => o.best)] || all[0]).focus({ preventScroll: true });
        keyFn = k => { const o = q.options[k - 1]; if (o) done(o.id); return !!o; };
      });
    },
    async starBought(p, value, from) {
      sync(); stage.hero(p.id); stage.react(p.id, 'cheer'); if (from) stage.react(from.id, 'sad'); stage.burst(p.id, 'star', 60); sfx.win();
      await sign(value > 1 ? 'Two stars!' : 'Star!', from ? `${p.name} takes it from ${from.name}` : `${p.name} buys ${value > 1 ? 'a double star' : 'a star'}`, 'star', 2300);
    },
    async starMoved(star) { // fly over and show everybody where it is, then come back
      if (stage.view === 'map') setView('follow');
      stage.setStars(G.stars); sfx.pop();
      await mine(Promise.all([stage.visitStar(star.loc, 1700), sign(`${star.value > 1 ? 'Double star' : 'Star'} at ${placeName(star.loc)}`, `Get there with ${RULES.star} coins`, 'gold')]));
      stage.focus();
    },
    async round(title, news) { sync(); sfx.win(); await sign(title, news, 'gold', news ? 2800 : 1000); },
    async event(p, title, text, kind) {
      const good = kind === 'good', storm = kind === 'storm', ms = text.split(' ').length > 7 ? 3000 : 2300;
      stage.pulse(p.node); stage.react(p.id, good ? 'cheer' : 'dizzy'); stage.burst(p.id, good ? 'good' : 'bad', 18); sync();
      if (good) sfx.win(); else if (storm) for (const at of [500, 640, 800, 1500, 1660]) wait(at).then(sfx.land); else sfx.undo(); // thunder rolls after the flashes
      await mine(Promise.all([sign(title, text, good ? 'good' : 'bad', ms), storm && stage.storm(ms)]));
    },
    async teleport(list, treat) { // treat = what everybody gets when they arrive
      stage.focus(); await mine(Promise.all(list.map(q => stage.moveTo(q.id, q.node, 850, true)))); sfx.land(); sync();
      if (!treat) { await wait(500); return; }
      sfx.win(); list.forEach((q, i) => { stage.react(q.id, 'cheer'); wait(i * 110).then(() => { stage.burst(q.id, 'coin', 8); popText(q.id, treat, 'small'); }); });
      await wait(1700);
    },
    async space(p, kind, text) {
      stage.pulse(p.node); sync();
      if (kind === 'loc') { if (text) toast(text, 'info', p.id); await wait(900); return; } // a place with nothing to do still gets its moment
      const good = kind === 'blue'; stage.react(p.id, good ? 'cheer' : 'sad'); popText(p.id, text, kind); stage.burst(p.id, good ? 'coin' : 'bad', good ? 12 : 8); if (good) sfx.pop(); else sfx.undo();
      await wait(1200);
    },
    async duel(p, q, winner, c) {
      const card = overlay('duel'), row = el('div', 'dvs'), cn = coin(), loser = winner === p ? q : p;
      row.append(chip(p.id, 'h'), el('span', 'vs2', 'vs'), chip(q.id, 't'));
      const msg = el('p', '', `${p.name} landed on ${q.name}! The loser pays and moves back.`);
      card.append(el('h3', '', 'Coin flip'), row, cn.el, msg);
      await wait(1500); await cn.flip(winner === p);
      msg.textContent = `${winner.name} wins${c ? ' ' + coins(c) : ''}. ${loser.name} moves back a space.`;
      row.children[winner === p ? 0 : 2].classList.add('win'); sfx.win(); sync(); stage.react(winner.id, 'cheer'); stage.react(loser.id, 'sad');
      await wait(2000); closeOverlay();
    },
    minigame,
  };

  /* ---------- end-of-round mini-game ---------- */
  function minigame() {
    return new Promise(resolve => {
      turn(null); shown = null; sync(); api.status(null, 'Mini-game time'); stage.rest(true);
      const card = overlay('mg'), head = el('div', 'mgh'), kinds = el('div', 'mgk'), body = el('div', 'mgb'), info = el('p', 'mgi'), foot = el('div', 'mgf'), prize = miniPrize(G);
      head.append(el('h3', '', `Round ${G.round} mini-game`)); if (doubled(G)) head.append(el('span', 'dbl', 'Double coins'));
      const spin = btn('Spin again'), skip = btn('No winner'), done = btn('Give the coins', 'primary');
      head.append(kinds); foot.append(spin, skip, done); card.append(head, body, info, foot);
      const tiles = {}; let kind = null, winner = null, m = null, busy = false, tie = null;
      for (const k of ['mario', 'flip7']) {
        const b = el('button', 'mgt'); b.type = 'button'; b.append(el('b', '', KIND_NAME[k]), el('small', '', k === 'mario' ? 'mini-game' : 'card game'));
        b.addEventListener('click', () => { if (!busy) { sfx.pop(); setKind(k); } }); tiles[k] = b; kinds.append(b);
      }
      const light = k => { for (const t in tiles) tiles[t].classList.toggle('on', t === k); };
      const setWin = (id, text) => { winner = id; done.disabled = id == null; info.textContent = text; body.querySelectorAll('.mgp').forEach(b => b.classList.toggle('win', +b.dataset.id === id)); };
      const tieBtn = btn("It's a tie", 'sm');
      const pick = id => { const b = chip(id); b.addEventListener('click', () => {
        if (!tie) { setWin(id, `${name(id)} wins ${coins(prize)}`); sfx.win(); return; }
        tie = tie.includes(id) ? tie.filter(x => x !== id) : [...tie, id]; b.classList.toggle('win', tie.includes(id)); tieBtn.disabled = tie.length < 2; sfx.pop();
      }); return b; };
      tieBtn.addEventListener('click', () => {
        if (!tie) { tie = []; setWin(null, 'Tap everyone who tied, then flip'); tieBtn.textContent = 'Flip for it'; tieBtn.disabled = true; return; }
        const f = flipOff(tie, info); tie = null; body.replaceChildren(...f.parts); f.won.then(id => { if (f.parts[0].isConnected) setWin(id, `${name(id)} wins the flip and ${coins(prize)}`); });
      });
      const who = ids => { tie = null; tieBtn.textContent = "It's a tie"; tieBtn.disabled = false; const r = el('div', 'mgps'); r.append(...ids.map(pick), tieBtn); return r; };

      function showMario() {
        m = api.fair.pick();
        const top = el('div', 'mgr'), g = btn(api.game().name, 'sm'), again = btn('New players', 'sm'), other = btn('Different mini-game', 'sm'), nm = el('div', 'mgname');
        const pickName = () => { nm.textContent = api.mini(m.type); nm.classList.remove('pop'); void nm.offsetWidth; nm.classList.add('pop'); };
        g.addEventListener('click', () => { api.nextGame(); g.textContent = api.game().name; pickName(); });
        again.addEventListener('click', () => { sfx.pop(); showMario(); }); other.addEventListener('click', () => { sfx.pop(); pickName(); });
        top.append(g, other, again); body.replaceChildren(top, nm, who(m.a)); pickName();
        if (m.bench.length) body.append(el('p', 'mgbench', 'Sitting out: ' + m.bench.map(name).join(', ')));
        setWin(null, `Play it, then tap the winner. ${coins(prize)} to win.`);
      }
      function showFlip7() {
        body.replaceChildren(el('p', 'mgbench', 'Everybody plays a hand of Flip 7.'), who(G.players.map(p => p.id)));
        setWin(null, `Tap the winner. ${coins(prize)} to win.`);
      }
      function setKind(k) { kind = k; light(k); if (k === 'mario') showMario(); else showFlip7(); body.querySelector('.mgp').focus({ preventScroll: true }); }
      async function roll() {
        if (busy) return; busy = true; spin.disabled = skip.disabled = done.disabled = true; body.textContent = ''; info.textContent = 'Picking the game';
        const to = pickMini(G), order = ['mario', 'flip7'];
        let i = rnd(2); const steps = reduced ? 0 : 9 + ((order.indexOf(to) - i - 9) % 2 + 2) % 2;
        let delay = 70;
        for (let k = 0; k < steps; k++) { i = (i + 1) % 2; light(order[i]); sfx.tick(); await wait(delay); delay *= 1.17; }
        busy = false; spin.disabled = skip.disabled = false; sfx.land(); setKind(to);
      }
      const finish = async id => {
        if (busy) return; busy = true;
        if (kind === 'mario') api.fair.commit(m);
        G.lastMini = kind; closeOverlay(); stage.rest(false);
        if (id != null) { // the winner gets the whole farm to themselves for a moment
          award(G, [id], prize); spotlight(id); sync(); stage.hero(id); stage.react(id, 'cheer'); sfx.win();
          const up = sign(`${name(id)} wins ${coins(prize)}!`, '', 'good', 2100); stage.burst(id, 'coin', 24); await wait(500); popText(id, `+${prize}`, 'blue'); stage.burst(id, 'coin', 24); await up;
        }
        resolve();
      };
      spin.addEventListener('click', roll); skip.addEventListener('click', () => finish(null)); done.addEventListener('click', () => finish(winner));
      roll();
    });
  }

  /* ---------- the end ---------- */
  function fillStandings(list) {
    list.textContent = ''; if (!G) return;
    const rk = standings(G).sort((a, b) => (b.id === G.winner) - (a.id === G.winner)); list.style.gridTemplateRows = `repeat(${Math.ceil(rk.length / 2)}, auto)`;
    let place = 0, prev = '';
    rk.forEach((p, i) => { // whoever won the flip stands alone at the top, the rest count on from 2
      const k = p.id === G.winner ? 'won' : p.stars + ':' + p.coins; if (k !== prev) { place = i + 1; prev = k; }
      const li = el('li', place === 1 ? 'first' : ''), sc = el('span', 'rp fsc');
      sc.innerHTML = `${STAR}${p.stars}<i class="ic coin"></i>${p.coins}`;
      li.append(el('span', 'pl', String(place)), dot(p.id), el('span', 'rn', p.name), sc); list.append(li);
    });
  }
  // Everybody comes home, the winner gets the gold sign and a shower of confetti, and only then the results.
  async function final() {
    turn(null); $('#fToasts').textContent = ''; $('#fLabels').classList.add('asking'); shown = null; sync(); api.status('Game over', 'Who won?');
    setView('map'); sfx.land(); await sign('Who won?', '', 'gold', 1800); setView('follow'); stage.focus();
    for (const p of G.players) p.node = board.byKey.H.id;
    await H.teleport(G.players); await wait(600);
    const top = standings(G).filter((p, i, a) => p.stars === a[0].stars && p.coins === a[0].coins); let w = top[0];
    if (top.length > 1) {
      const card = overlay('mg'), body = el('div', 'mgb'), text = el('p', 'mgi'), f = flipOff(top.map(p => p.id), text); body.append(...f.parts, text); card.append(el('h3', '', "It's a tie at the top"), body);
      w = player(G, await mine(f.won)); await wait(1500); closeOverlay();
    }
    $('#fLabels').classList.remove('asking'); G.winner = shown = w.id; sync(); api.status('Game over', `${w.name} wins`);
    stage.setActive(w.id); stage.hero(w.id);
    sign(`${w.name} wins!`, `${w.stars} star${w.stars === 1 ? '' : 's'} and ${coins(w.coins)}`, 'star', 3400);
    for (let i = 0; i < 8; i++) { // the sign goes after five bursts, so the last seconds show the whole family
      stage.burst(w.id, 'star', 60); if (i % 2 === 0) stage.react(w.id, 'cheer'); if (i % 4 === 0) { sfx.win(); for (const p of G.players) if (p !== w) stage.react(p.id, 'cheer'); } await wait(700);
    }
    results();
  }
  function results() {
    turn(null); stage.rest(true);
    const card = overlay('fin'), list = el('ol', 'rank'), foot = el('div', 'mgf'), look = btn('See the farm'), again = btn('New game', 'primary');
    fillStandings(list); foot.append(look, again); card.append(el('h3', '', `${name(G.winner)} wins the farm`), list, foot); again.focus({ preventScroll: true });
    look.addEventListener('click', () => { closeOverlay(); stage.rest(false); turn(player(G, G.winner), { msg: 'Winner!' }); const back = btn('Results', 'primary'); back.addEventListener('click', results); $('#fTurn').append(back); });
    again.addEventListener('click', () => api.newGame());
  }

  /* ---------- wiring ---------- */
  function dropArrows() { arrow?.items.forEach(it => it.b.remove()); arrow = null; keyFn = null; $('#fLabels').classList.remove('asking'); }
  // Arrows stand in a ring round the whole player, feet to hat, so nobody's face is covered, and never over each other or the turn bar.
  stage.onFrame(() => {
    if (!arrow) return;
    const foot = stage.pawnScreen(arrow.pid), top = stage.tagScreen(arrow.pid); if (!foot || !top) return;
    const half = Math.max(0, foot.y - top.y) / 2, rx = Math.max(5.2 * rem, half * 1.5), ry = half + 3.1 * rem, at = arrow.items, gap = 1.15;
    for (const it of at) { const n = stage.nodeScreen(it.o.to); it.a = Math.atan2(n.y - foot.y, n.x - foot.x); }
    for (let pass = 0; pass < 4; pass++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const d = Math.atan2(Math.sin(at[j].a - at[i].a), Math.cos(at[j].a - at[i].a));
      if (Math.abs(d) < gap) { const push = ((gap - Math.abs(d)) / 2) * (d >= 0 ? 1 : -1); at[i].a -= push; at[j].a += push; }
    }
    for (const it of at) { it.x = foot.x + Math.cos(it.a) * rx; it.y = foot.y - half + Math.sin(it.a) * ry; }
    const fit = it => { it.x = Math.min(area.r - it.w / 2, Math.max(area.l + it.w / 2, it.x)); it.y = Math.min(area.b - it.h / 2, Math.max(area.t + it.h / 2, it.y)); };
    at.forEach(fit);
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) { // boxes that still touch slide apart sideways
      const a = at[i], b = at[j], over = (a.w + b.w) / 2 + 4 - Math.abs(b.x - a.x); if (over <= 0 || Math.abs(b.y - a.y) >= (a.h + b.h) / 2 + 0.4 * rem) continue;
      const s = b.x >= a.x ? over / 2 : -over / 2; a.x -= s; b.x += s; fit(a); fit(b);
    }
    for (const it of at) {
      it.b.classList.toggle('up', Math.sin(it.a) < -0.3);
      it.b.style.transform = `translate3d(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px,0) translate(-50%,-50%)`;
      it.ic.style.transform = `rotate(${it.a.toFixed(3)}rad)`;
    }
  });
  $('#fView').addEventListener('click', () => { setView(stage.view === 'map' ? 'follow' : 'map'); sfx.pop(); });
  const showKey = on => { $('#fKey').hidden = !on; $('#fKeyBtn').setAttribute('aria-expanded', on); };
  $('#fKeyBtn').addEventListener('click', () => showKey($('#fKey').hidden));
  // After the game the trophy brings the results back instead of the "keep playing" list.
  $('#btnResults').addEventListener('click', e => { if (!G?.over) return; e.stopImmediatePropagation(); if (G.winner != null) results(); }, true);
  document.addEventListener('keydown', e => {
    if (!G || api.phase() !== 'farm' || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase(), press = k === ' ' || k === 'enter', on = document.activeElement;
    $('#farm').classList.add('keys'); // somebody has a keyboard or a remote: show the numbers
    if (press && e.repeat) { e.preventDefault(); return; } // a long press on Roll must not also pick a road
    if (press && on?.matches('button:not(.froll)')) return; // the browser presses the button itself
    if (k === 'm') setView(stage.view === 'map' ? 'follow' : 'map');
    else if ((press || /^[1-9]$/.test(k)) && keyFn?.(k)) e.preventDefault();
  });
  addEventListener('pointerdown', () => $('#farm').classList.remove('keys'));
  function measure() { // how big text is, and the part of the board arrows may use
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const host = $('#fBoard'), cs = getComputedStyle(host), px = k => parseFloat(cs.getPropertyValue(k)) || 0, bar = $('#fTurn').offsetTop || host.clientHeight;
    area = { l: px('--fl') + 0.6 * rem, r: host.clientWidth - 0.6 * rem, t: (px('--fl') ? 0.4 * rem : px('--ft')), b: bar - 0.5 * rem }; // with the cards at the side, the top is free
  }
  addEventListener('resize', measure);

  // The first game starts with the three things everybody needs to know, while the camera flies in.
  async function howTo() {
    if (taught) { await wait(2300); return; } taught = true;
    const card = el('div', 'fhow'), ok = btn('Got it', 'primary'); card.append($('#fKey .how').cloneNode(true), ok); $('#fBoard').append(card); ok.focus({ preventScroll: true });
    await Promise.race([wait(6000), new Promise(res => { ok.addEventListener('click', res); })]);
    card.remove();
  }
  async function run() {
    const host = { sync() { if (!G.over) spotlight(current(G).id); sync(); } };
    for (const k of Object.keys(H)) host[k] = (...a) => mine(H[k](...a));
    await howTo(); await rollOrder(G, host);
    for (const s of G.stars) await H.starMoved(s);
    while (!G.over) await takeTurn(G, host);
    await final();
  }
  function clear() { dropArrows(); closeOverlay(); turn(null); signDown(); stage.rest(false); showKey(false); $('#fBoard .fhow')?.remove(); $('#fArrows').textContent = ''; $('#fToasts').textContent = ''; shown = null; }

  return {
    async start({ players, rounds }) {
      const my = ++tok; clear(); meta.clear(); players.forEach(p => meta.set(p.id, p));
      G = createGame({ players, rounds, board });
      stage.setPlayers(players); G.players.forEach(p => stage.place(p.id, p.node));
      setView('follow'); stage.setActive(G.players[0].id); sync();
      await stage.warm?.(); if (my !== tok) return; stage.start(); stage.open();
      run().catch(err => { console.error('Farm game stopped:', err); toast('Something went wrong. Start a new game.', 'bad'); });
    },
    stop() { tok++; clear(); stage.stop(); G = null; },
    toast, fillStandings,
    get game() { return G; },
    stage,
  };
}
