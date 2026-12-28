// Everybody on their own phone: starting a room, joining one, the QR code, getting back in, and taking people out. The line to the server is room.js.
import { createNet, roomLink } from './room.js';
import { FAMILY } from './family.js';

// app = what app.js lends: { $, el, svg, sfx, toast, S, icon(p), draw(), players(list), start(room), setup(), home(), farm() }
export function createLobby(app) {
  const { $, el, svg, sfx, toast, S } = app, net = createNet({ room, show: v => app.farm()?.showing(v), gone, line });
  let me = null, busy = false, playing = 0, back = false; // me: who is picked on the way in. playing: the game that is on the screen
  const code = $('#joinCode'), nameBox = $('#joinName'), leader = () => net.room?.members.find(m => m.id === net.room.leader)?.name || 'The leader';
  const lead = f => () => { if (net.leads()) f(); };

  /* ---------- the way in ---------- */
  const people = [...FAMILY, { name: 'Somebody else', guest: true }, { name: 'TV, just watching', watch: true }];
  const faces = people.map(f => {
    const b = el('button', 'jwho'), pic = el('span', 'jpic'); b.type = 'button'; b.append(pic, el('span', '', f.name));
    if (f.watch) pic.innerHTML = svg('tv'); else if (f.guest) pic.innerHTML = svg('users');
    b.addEventListener('click', () => { me = f; sfx.pop(); show(); if (f.guest) nameBox.focus(); }); return b;
  });
  $('#joinWho').append(...faces);
  async function go(how) {
    if (busy) return; const guest = me?.guest, name = guest ? nameBox.value.trim() : me?.watch ? 'TV' : me?.name, c = code.value.trim().toUpperCase();
    if (!me) return toast('Tap who you are first'); if (guest && !name) { nameBox.focus(); return toast('Type your name first'); }
    if (how === 'join' && !/^[A-Z]{4}$/.test(c)) { code.focus(); return toast('Type the 4 letters of the room'); }
    busy = true; show();
    try {
      for (let n = 1; ; n++) { // a second TV is TV 2
        const who = me.watch ? { name: n > 1 ? `TV ${n}` : name, watch: true } : { name, seat: { who: me.who || null, look: me.look ?? 0, guest: 0 } };
        try { await (how === 'join' ? net.join(c, who) : net.make(who)); break; } catch (err) { if (!(me.watch && err.status === 409 && n < 4)) throw err; }
      }
      playing = 0; sfx.win();
    } catch (err) { toast(err.message); }
    busy = false; show();
  }
  $('#joinGo').addEventListener('click', () => go('join')); $('#joinNew').addEventListener('click', () => go('new'));
  code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, ''); show(); }); code.addEventListener('keydown', e => { if (e.key === 'Enter') go('join'); });
  $('#joinBack').addEventListener('click', () => { const s = net.saved(); if (s) { playing = 0; net.enter(s); show(); } });
  // The panel for this moment: one screen, on the way in, or in a room.
  function show() {
    const inside = !!net.code, phones = S.on === 'phones', was = net.saved(); if (phones) app.pictures(faces.map(b => b.firstChild), people);
    $('#app').dataset.room = inside ? (net.leads() ? 'lead' : 'in') : ''; $('#app').dataset.on = S.on;
    $('#rowOn').hidden = inside; $('#joinBox').hidden = !phones || inside; $('#roomBar').hidden = !inside; $('#setupRoster').hidden = phones && !inside;
    faces.forEach((b, i) => b.setAttribute('aria-pressed', people[i] === me)); nameBox.hidden = !me?.guest;
    const b = $('#joinBack'); b.hidden = inside || !was || (code.value.length === 4 && code.value !== was.code); if (was) b.textContent = `Get back in${was.name && !/^TV/.test(was.name) ? ' as ' + was.name : ''}`;
    $('#joinGo').disabled = busy; $('#joinNew').disabled = busy; $('#joinGo').classList.toggle('primary', code.value.length === 4); $('#joinNew').classList.toggle('primary', code.value.length !== 4);
    $('#roomCode').textContent = net.code || '';
  }

  /* ---------- in the room ---------- */
  function room(r) {
    try { sessionStorage.removeItem('jamboree.fresh'); } catch (_) { /* no storage here */ }
    Object.assign(S, { rounds: r.rounds, game: r.game, count: r.count || 0, play: 'farm', on: 'phones' }); app.players(r.players);
    if (r.phase === 'play') { if (playing !== r.g) { playing = r.g; for (const d of document.querySelectorAll('dialog[open]')) d.close(); app.start(r, net.room.members.find(m => m.id === net.me)); } else app.farm()?.room(); }
    else if (playing || S.phase === 'farm') { playing = 0; app.setup(); }
    show(); app.draw(); if ($('#dlgRoom').open) card();
  }
  function gone(why) {
    playing = 0; app.home(); show(); $('#dlgRoom').close(); $('#dlgCount').close();
    if (why === 'version') { // one fresh page usually helps; never more than one by itself
      let again = true; try { again = !!sessionStorage.getItem('jamboree.fresh'); sessionStorage.setItem('jamboree.fresh', '1'); } catch (_) { /* no storage: say it, do not reload */ }
      if (again) toast('The phones have different versions of the game. Refresh the page on every phone.'); else location.reload(); return;
    }
    toast(why === 'kicked' ? 'The leader took you out of the room' : why === 'moved' ? 'You are playing on another device now' : 'That room is closed');
  }
  function line(ok) { $('#noLine').hidden = ok; }
  function leave() { net.leave(); playing = 0; me = null; $('#noLine').hidden = true; app.home(); show(); }
  function card() {
    const r = net.room; if (!r) return; const link = roomLink(r.code), box = $('#roomQr'), list = $('#roomList');
    $('#dlgRoomT').textContent = `Room ${r.code}`; $('#roomLink').textContent = link.replace(/^https?:\/\//, ''); $('#roomBack').hidden = !back;
    if (box.dataset.for !== link) { const q = qrcode(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`; box.dataset.for = link; box.innerHTML = `<svg viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="QR code to join"><path fill="#fff" d="M0 0h${n + 4}v${n + 4}H0z"/><path fill="#22120a" d="${d}"/></svg>`; }
    list.replaceChildren(...r.members.map(m => {
      const li = el('li', m.online ? '' : 'away'), plays = r.players.filter(p => p.by === m.id).map(p => p.name); li.append(el('b', '', m.watch && !plays.length ? `${m.name}, watching` : plays.join(', ') || m.name), el('span', '', m.id === r.leader ? 'Leader' : m.online ? '' : 'Away'));
      if (net.leads() && m.id !== net.me) { const x = el('button', 'btn sm', 'Take out'); x.type = 'button'; x.addEventListener('click', () => kick(m.id, plays.join(' and ') || m.name)); li.append(x); } return li;
    }));
  }
  function kick(id, name) { app.sure(`Take ${name} out of the room?`, net.room.phase === 'play' ? 'You play for them until they come back.' : 'They can join again with the code.', 'Take out', lead(() => net.send({ t: 'kick', id }))); }
  const open = () => { if (!net.room) return; card(); $('#dlgRoom').showModal(); };
  $('#roomShow').addEventListener('click', open); $('#btnRoom').addEventListener('click', open); $('#roomBack').addEventListener('click', () => history.back());
  $('#roomLeave').addEventListener('click', () => app.sure('Leave the room?', net.room?.phase === 'play' ? 'The leader plays for you. You can come back with the same name.' : 'You can come back with the code.', 'Leave', () => { $('#dlgRoom').close(); leave(); }));
  $('#roomShare').hidden = !navigator.share; $('#roomShare').addEventListener('click', () => navigator.share({ title: 'Jamboree Jam', text: `Join my game. The room is ${net.code}.`, url: roomLink(net.code) }).catch(() => {}));

  return {
    net, show, leader, kick, again() { setTimeout(() => { if (net.room) room(net.room); }, 900); }, inside: () => !!net.code,
    // Where this page was opened from: a QR code, the family app, or a reload in the middle of a game.
    arrive() {
      const h = new URLSearchParams(location.hash.slice(1)), at = /^[A-Z]{4}$/i.test(h.get('join') || h.get('room') || '') ? (h.get('join') || h.get('room')).toUpperCase() : null, was = net.saved(); if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      try { if (h.get('from')) sessionStorage.setItem('jamboree.back', '1'); back = !!sessionStorage.getItem('jamboree.back'); } catch (_) { /* no way back then */ }
      if (at && h.get('key')) { S.on = 'phones'; net.enter({ code: at, key: h.get('key'), id: +h.get('id'), name: '' }); }
      else if (was && (!at || at === was.code) && Date.now() - was.at < 45 * 60000) { S.on = 'phones'; net.enter(was); }
      else if (at) { S.on = 'phones'; code.value = at; }
      else if (was && Date.now() - was.at < 24 * 36e5) S.on = 'phones'; // the room may still be there: show the way back in first
      addEventListener('hashchange', () => location.reload()); // the address of a room typed into a page that is already open
      show();
    },
  };
}
