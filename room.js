// A room: everybody on their own phone. This file only talks to the server (server/worker.js). It knows nothing about the rules or the screens.
// Every phone plays the whole game itself. What people pick are numbered answers: the server keeps them in order and every phone gets the same ones.
export const VERSION = 53; // the same number as ?v= in index.html: phones with different versions would not play the same game
const TEST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('server');
const SERVER = TEST || 'https://jamboree-jam.square-sound-f327.workers.dev', KEY = 'jamboree.room.v1';

// on = { room(r), show(v), gone(why), line(ok) }
export function createNet(on) {
  let ws = null, seat = null, room = null, game = 0, asked = 0, top = 0, tries = 0, retry = 0, heard = 0, beat = 0, up = false;
  const answers = new Map(), waiting = new Map(), mine = new Map(); // mine: sent, but the server has not said it back yet
  const save = () => { try { if (seat) localStorage.setItem(KEY, JSON.stringify({ ...seat, at: Date.now() })); else localStorage.removeItem(KEY); } catch (_) { /* then a reload cannot get back in by itself */ } };
  const saved = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && /^[A-Z]{4}$/.test(s.code) && typeof s.key === 'string' ? s : null; } catch (_) { return null; } };
  const line = ok => { if (ok !== up) { up = ok; on.line(ok); } };
  const raw = m => { if (ws?.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };

  async function call(path, body) {
    let r; try { r = await fetch(`${SERVER}/api/rooms${path}`, { ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, v: VERSION }) } : {}), signal: AbortSignal.timeout?.(12000) }); }
    catch (_) { throw new Error('No connection. Check the internet and try again.'); }
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || 'The room did not answer. Try again.'), { status: r.status }); return d;
  }
  function enter(s) { shut(); seat = s; room = null; game = asked = top = 0; answers.clear(); mine.clear(); waiting.clear(); save(); connect(); return s; }
  const make = who => call('', who).then(d => enter({ code: d.code, key: d.key, id: d.id, name: who.name }));
  const join = (code, who) => call(`/${code}/join`, who).then(d => enter({ code: d.code, key: d.key, id: d.id, name: who.name, watch: !!d.watch }));

  function take(n, v) {
    mine.delete(n); if (answers.has(n)) return; answers.set(n, v); if (n > top) top = n;
    waiting.get(n)?.forEach(f => f(v)); waiting.delete(n);
  }
  const repeat = () => { for (const [n, v] of mine) raw({ t: 'in', g: game, n, v }); }; // a tap must never get lost: say it again until the room says it back
  const have = () => { let n = 0; while (answers.has(n + 1)) n++; return n; };
  const newGame = g => { game = g; asked = top = 0; answers.clear(); mine.clear(); waiting.clear(); };
  function hear(m) {
    if (m.t === 'room') { if (m.g !== game) newGame(m.g); room = m; const own = m.members.find(x => x.id === seat.id); if (own && own.name !== seat.name) { seat.name = own.name; save(); } on.room(m); }
    else if (m.t === 'log') { if (m.g !== game) return; for (const [n, v] of m.list) take(n, v); repeat(); }
    else if (m.t === 'in') { if (m.g === game) take(m.n, m.v); }
    else if (m.t === 'show') on.show(m.v);
    else if (m.t === 'gone') { end(m.why); }
  }
  function end(why) { shut(); seat = room = null; if (why !== 'version') save(); on.gone(why); }
  function shut() { clearTimeout(retry); const s = ws; ws = null; if (s) { s.onclose = s.onmessage = s.onopen = null; s.close(); } }
  function connect() {
    shut(); if (!seat) return; heard = Date.now();
    const s = ws = new WebSocket(`${SERVER.replace(/^http/, 'ws')}/api/rooms/${seat.code}/ws`);
    s.onopen = () => raw({ t: 'hi', key: seat.key, g: game, have: have(), v: VERSION });
    s.onmessage = e => { heard = Date.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch (_) { return; } tries = 0; line(true); hear(m); };
    s.onclose = () => { if (ws !== s) return; ws = null; line(false); again(); };
  }
  // Try again soon, then less often. After a few times ask whether the room is still there at all.
  function again() {
    clearTimeout(retry); if (!seat) return;
    retry = setTimeout(async () => { if (++tries % 4 === 0) { const code = seat.code, dead = await call('/' + code).then(() => false, e => e.status === 404); if (seat?.code !== code) return; if (dead) return end('closed'); } connect(); }, Math.min(8000, 400 * 2 ** Math.min(tries, 5)));
  }
  setInterval(() => { if (!seat || document.hidden) return; if (ws && Date.now() - heard > 14000) { const s = ws; s.onclose(); s.close(); return; } raw('ping'); if (++beat % 6 === 0) raw({ t: 'look' }); save(); }, 5000); // look: is the leader still there? A ping does not wake the room
  setInterval(repeat, 1500);
  // A phone that was locked often has a line that looks open but is dead.
  const wake = () => { if (document.hidden || !seat) return; const was = heard; raw('ping'); setTimeout(() => { if (seat && heard === was) { tries = 0; connect(); } }, 2500); };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', e => { if (e.persisted) wake(); });

  const online = id => !!room?.members.find(m => m.id === id)?.online, player = id => room?.players.find(p => p.id === id), leads = () => !!room && room.leader === seat?.id;
  return {
    make, join, enter, saved, send: raw, connected: () => up,
    forget() { try { localStorage.removeItem(KEY); } catch (_) { /* nothing was kept */ } },
    leave() { raw({ t: 'leave' }); const s = ws; ws = null; if (s) s.onclose = s.onmessage = null; seat = room = null; save(); clearTimeout(retry); setTimeout(() => s?.close(), 300); },
    get room() { return room; }, get me() { return seat?.id; }, get code() { return seat?.code; }, leads,
    owns: id => !!seat && player(id)?.by === seat.id, away: id => { const p = player(id); return !p || p.by == null || !online(p.by); },
    // Who may answer for a player: the phone they play on, or the leader while that phone is away. Without a player it is up to the leader.
    may(id) { return id == null ? leads() : this.owns(id) || (this.away(id) && leads()); },
    get asked() { return asked; }, next: () => ++asked, got: n => answers.get(n), ahead: () => top - asked,
    when: n => (answers.has(n) ? Promise.resolve(answers.get(n)) : new Promise(res => { if (!waiting.has(n)) waiting.set(n, []); waiting.get(n).push(res); })),
    answer(n, v) { if (answers.has(n)) return; mine.set(n, v); raw({ t: 'in', g: game, n, v }); },
  };
}
export const roomLink = code => `${location.origin}${location.pathname}#join=${code}`;
