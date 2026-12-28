// Rooms for Jamboree Jam. The server knows nothing about the rules: it hands out a seed, numbers the answers and passes them on.
// The messages are written down in dev/PLAN.md, "server/: the rooms".
import { DurableObject } from 'cloudflare:workers';

const HOUR = 36e5, DAY = 24 * HOUR, QUIET = 1.5e4; // phones ping every 5 seconds
const PLAYERS = 8, PEOPLE = 24, SOCKETS = 100, ROUNDS = [10, 15, 20, 25], GAMES = ['quick', 'superstars', 'jamboree', 'smp'];
const LETTERS = 'BCDFGHJKLMNPQRSTVWXYZ'; // no I or O, they look like 1 and 0. No other vowels either, so a code never spells a word
const HOME = /^https:\/\/jesse-dst\.github\.io$|^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const CORS = { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
const NO_ROOM = 'No room with that code.', VERSION = 'This phone has a different version of the game. Refresh the page on every phone, then start a new room.';

const no = (status, error) => ({ status, error });
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const obj = v => (v && typeof v === 'object' ? v : {});
const random = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const clean = v => (typeof v === 'string' ? [...v.replace(/(?!\s)\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 10).join('').trim() : '');
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const version = v => (isInt(v, 0, 1e9) || (typeof v === 'string' && v && v.length <= 20) ? v : null), clash = (a, b) => a !== null && b !== null && `${a}` !== `${b}`;
const json = (v, most) => { const s = JSON.stringify(v); return s?.length <= most ? s : null; };
const newKey = () => crypto.getRandomValues(new Uint8Array(16)).toHex();
const utf = new TextEncoder(), sameKey = (a, b) => crypto.subtle.timingSafeEqual(utf.encode(a), utf.encode(b));
const isKey = k => typeof k === 'string' && /^[0-9a-f]{32}$/.test(k);
const send = (ws, text) => { try { ws.send(text); } catch {} }; // the phone is gone; its close event tells everybody
const gone = (ws, why) => { ws.serializeAttachment({ ...ws.deserializeAttachment(), id: 0 }); send(ws, JSON.stringify({ t: 'gone', why })); try { ws.close(4001, why); } catch {} };

// One per code. What a socket is stays with the socket (its attachment), because the room is put to sleep between messages:
// {id: the member, 0 before 'hi'; at: last message; from, n: how many messages since when; on: who was online in the last room message it got}
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const kept = ctx.storage.kv.get('room'); // only reads, so asking for a code nobody has leaves nothing behind
    this.room = kept?.room ?? null; this.saved = JSON.stringify(this.room);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.due = (await ctx.storage.getAlarm()) ?? 0;
      this.at = Math.max(kept?.at ?? 0, this.due - DAY - HOUR, ...ctx.getWebSockets().map(ws => ws.deserializeAttachment()).filter(a => a.id).map(a => a.at));
    });
  }

  /* ---------- who is here ---------- */
  awake(ws) { // a phone that was shut off can leave its socket looking open, so its last ping counts
    return ws.readyState === 1 && Date.now() - Math.max(ws.deserializeAttachment().at, this.ctx.getWebSocketAutoResponseTimestamp(ws) ?? 0) < QUIET;
  }
  online() { return new Set(this.ctx.getWebSockets().filter(ws => this.awake(ws)).map(ws => ws.deserializeAttachment().id).filter(Boolean)); }
  // Whoever made the room (always member 1), then whoever plays, in the order they came. A TV that only watches leads when nobody else is there.
  leader(on) { const all = this.room.members, up = all.filter(m => on.has(m.id)); return (up.find(m => m.id === 1 || this.plays(m.id)) ?? up[0] ?? all[0])?.id; }
  member(key) { return isKey(key) ? this.room.members.find(m => sameKey(m.key, key)) : undefined; }
  plays(id) { return this.room.players.some(p => p.by === id); }
  lobby() { const r = this.room; r.phase = 'lobby'; r.players = r.players.filter(p => p.by !== null); } // nobody is left to play the others

  /* ---------- telling the phones ---------- */
  tell(text, except) { for (const ws of this.ctx.getWebSockets()) if (ws !== except && ws.deserializeAttachment().id) send(ws, text); }
  share(changed) {
    const { code, v, phase, g, seed, rounds, game, count, members, players } = this.room, on = this.online(), key = [...on].sort().join();
    const text = JSON.stringify({ t: 'room', code, v, phase, g, seed, rounds, game, count, leader: this.leader(on), members: members.map(({ id, name }) => ({ id, name, online: on.has(id), watch: !this.plays(id) })), players });
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment(); if (!a.id || (!changed && a.on === key)) continue;
      ws.serializeAttachment({ ...a, on: key }); send(ws, text);
    }
  }
  // After everything that happens. Rows written are scarce on the free plan: the room is kept only when it changed, and the alarm moves once an hour.
  done() {
    this.at = Date.now();
    const now = JSON.stringify(this.room), changed = now !== this.saved;
    if (changed) { this.ctx.storage.kv.put('room', { at: this.at, room: this.room }); this.saved = now; }
    if (this.due < this.at + DAY) { this.due = this.at + DAY + HOUR; this.ctx.storage.setAlarm(this.due); }
    this.share(changed);
  }

  /* ---------- making, joining, leaving ---------- */
  make(code, body) {
    if (this.room) return null;
    this.room = { code, v: version(body.v), phase: 'lobby', g: 0, seed: 0, rounds: 10, game: 'quick', count: 0, next: 1, members: [], players: [], old: [] };
    const res = this.join(body); if (res.error) this.room = null;
    return res;
  }
  join(body) {
    const r = this.room; if (!r) return no(404, NO_ROOM);
    if (clash(version(body.v), r.v)) return no(409, VERSION);
    let me = this.member(body.key), back = !!me;
    if (!me) {
      const name = clean(body.name); if (!name) return no(400, 'Type a name first.');
      const on = this.online(), p = r.players.find(q => same(q.name, name)); me = r.members.find(m => same(m.name, name));
      if (on.has(me ? me.id : p?.by)) return no(409, `${(me ?? p).name} is already playing. Use another name, or close the game on the other phone.`);
      if (me) { back = true; this.lock(me, 'moved'); me.key = newKey(); }
      else if (r.members.length >= PEOPLE) return no(409, 'This room is full.');
      else r.members.push(me = { id: r.next++, name, key: newKey() });
      if (body.watch !== true) {
        if (p && p.by !== me.id && !on.has(p.by)) { p.by = me.id; back = true; } // left behind by a phone that was kicked or went dark
        else if (!back && r.phase === 'lobby') this.sit(me.id, name, body.seat);
      }
      this.done();
    }
    return { code: r.code, key: me.key, id: me.id, back, watch: !this.plays(me.id) };
  }
  // The key somebody has now stops working, and their phones hear why, also a phone that is off and only comes back later.
  lock(m, why) {
    this.room.old = [...this.room.old, [m.key, why]].slice(-50);
    for (const ws of this.ctx.getWebSockets()) if (ws.deserializeAttachment().id === m.id) gone(ws, why);
  }
  remove(m, why) {
    const r = this.room; this.lock(m, why); r.members = r.members.filter(q => q !== m);
    if (r.phase === 'lobby') r.players = r.players.filter(p => p.by !== m.id); else for (const p of r.players) if (p.by === m.id) p.by = null;
  }
  info() {
    const r = this.room; if (!r) return no(404, NO_ROOM);
    return { code: r.code, phase: r.phase, players: r.players.length, online: this.online().size, at: this.at };
  }
  async alarm() {
    for (const ws of this.ctx.getWebSockets()) gone(ws, 'closed');
    this.room = null; this.saved = 'null'; this.due = 0;
    await this.ctx.storage.deleteAll();
  }

  /* ---------- players ---------- */
  sit(by, name, want) {
    if (this.room.players.length >= PLAYERS) return;
    const p = { id: this.room.next++, by, name, who: null, guest: null, look: 0 }; this.dress(p, obj(want)); this.room.players.push(p);
  }
  // Nobody has the same color or is the same family character: a clash gets the next free color, and plays as a guest.
  dress(p, { who, guest, look }) {
    const others = this.room.players.filter(q => q !== p);
    if (isInt(look, 0, 7)) p.look = look;
    while (others.some(q => q.look === p.look)) p.look = (p.look + 1) % 8;
    if (who !== undefined) p.who = typeof who === 'string' && /^[a-z]{1,12}$/i.test(who) && !(who in {}) ? who : null; // in {}: a phone looks this up in a plain object
    if (others.some(q => q.who === p.who)) p.who = null;
    if (isInt(guest, 0, 7)) p.guest = guest; else p.guest ??= p.look;
  }
  taken(name, owner, p) { return this.room.players.some(q => q !== p && same(q.name, name)) || this.room.members.some(m => m !== owner && same(m.name, name)); }
  seat(me, leads, m) {
    const r = this.room, p = r.players.find(q => q.id === m.id);
    if (m.do === 'add') { const name = clean(m.name); if (name && !this.taken(name, me)) this.sit(me.id, name, m.seat); return; }
    if (!p || (p.by !== me.id && !leads)) return;
    if (m.do === 'drop') r.players = r.players.filter(q => q !== p);
    else if (m.do === 'edit') {
      const owner = r.members.find(q => q.id === p.by), name = m.name === undefined ? p.name : clean(m.name);
      if (!name || this.taken(name, owner, p)) return;
      if (same(owner.name, p.name)) owner.name = name; // so they get back in under the name they see
      p.name = name; this.dress(p, m);
    }
  }

  /* ---------- sockets ---------- */
  fetch() {
    const all = this.ctx.getWebSockets().filter(ws => this.awake(ws));
    if (all.length >= SOCKETS) { // who never said who they are makes room, or a stranger with the code could keep the family out. The list starts with the newest
      const odd = all.findLast(ws => !ws.deserializeAttachment().id); if (!odd) return new Response(null, { status: 503 });
      odd.close(1013, 'too many');
    }
    const [phone, ws] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ws); ws.serializeAttachment({ id: 0, at: Date.now(), from: 0, n: 0, on: '' });
    return new Response(null, { status: 101, webSocket: phone });
  }
  webSocketMessage(ws, text) {
    if (ws.readyState !== 1) return; // told to go, still talking
    const a = ws.deserializeAttachment(), now = a.at = Date.now();
    if (now - a.from >= 1000) { a.from = now; a.n = 0; }
    a.n++; ws.serializeAttachment(a);
    if (a.n > 100) return ws.close(1008, 'too many messages'); // no phone does this, and every message counts for the free plan
    if (a.n > 20 || typeof text !== 'string' || text.length > 1000) return;
    let m; try { m = obj(JSON.parse(text)); } catch { return; }
    if (!a.id) { if (m.t === 'hi') this.hi(ws, a, m); return; }
    this.act(ws, this.room.members.find(q => q.id === a.id), m); this.done();
  }
  webSocketClose(ws) {
    try { ws.close(); } catch {} // without an answer the phone waits ten seconds before it believes it
    const a = ws.deserializeAttachment(); if (a.id) { ws.serializeAttachment({ ...a, id: 0 }); this.share(); }
  }
  webSocketError(ws) { this.webSocketClose(ws); }

  hi(ws, a, m) {
    const r = this.room, me = r && this.member(m.key), v = version(m.v);
    if (!me) return gone(ws, (isKey(m.key) && r?.old.find(([k]) => sameKey(k, m.key))?.[1]) || 'closed');
    if (clash(v, r.v)) { // when nobody is here a newer version takes the room along, or every update of the game would shut out a family that keeps its room
      if (!(+v > +r.v) || this.online().size) return gone(ws, 'version');
      r.v = v; this.lobby();
    }
    r.v ??= v; ws.serializeAttachment({ ...a, id: me.id }); this.done();
    const have = m.g === r.g && isInt(m.have, 0, 1e5) ? m.have : 0, list = r.g ? this.ctx.storage.sql.exec('SELECT n, v FROM log WHERE n > ? ORDER BY n', have).toArray() : [];
    send(ws, `{"t":"log","g":${r.g},"list":[${list.map(x => `[${x.n},${x.v}]`)}]}`); // the answers are kept as JSON
  }
  act(ws, me, m) {
    const r = this.room, sql = this.ctx.storage.sql, lobby = r.phase === 'lobby', leads = this.leader(this.online()) === me.id;
    if (m.t === 'in') {
      if (!r.g || m.g !== r.g || !isInt(m.n, 1, 1e5) || !(leads || this.plays(me.id))) return; // in the lobby too: a phone says it again and again until it is said back
      const say = v => `{"t":"in","g":${r.g},"n":${m.n},"v":${v}}`, [had] = sql.exec('SELECT v FROM log WHERE n = ?', m.n), v = json(m.v, 200);
      if (had) return send(ws, say(had.v)); // somebody was first
      // Two people at most are asked at once, so only the first answer that is missing and the one after it can come. Then the last two numbers tell whether one is missing.
      const [last = { n: 0 }, before = { n: 0 }] = sql.exec('SELECT n FROM log ORDER BY n DESC LIMIT 2').toArray(), missing = before.n < last.n - 1 ? last.n - 1 : last.n + 1; if (m.n > missing + 1) return;
      if (v) { sql.exec('INSERT INTO log VALUES (?, ?)', m.n, v); this.tell(say(v)); }
    }
    else if (m.t === 'leave') this.remove(me, 'closed');
    else if (m.t === 'seat') { if (lobby) this.seat(me, leads, m); }
    else if (!leads) return;
    else if (m.t === 'show') { const v = json(m.v, 600); if (v) this.tell(`{"t":"show","v":${v}}`, ws); }
    else if (m.t === 'kick') { const q = r.members.find(o => o.id === m.id); if (q && q !== me) this.remove(q, 'kicked'); }
    else if (m.t === 'set') { if (lobby) { if (ROUNDS.includes(m.rounds)) r.rounds = m.rounds; if (GAMES.includes(m.game)) r.game = m.game; if (isInt(m.count, 2, PLAYERS)) r.count = m.count; } }
    else if (m.t === 'lobby') this.lobby();
    else if (m.t === 'start' && r.players.length >= 2) {
      r.phase = 'play'; r.g++; r.seed = 1 + random(2147483646); // what lcg() in farm/core.js can start from
      sql.exec('DROP TABLE IF EXISTS log; CREATE TABLE log (n INTEGER PRIMARY KEY, v TEXT NOT NULL)'); // deleting row by row would count every row again
    }
  }
}

/* ---------- the way in ---------- */
async function read(request) { // only as far as a real message goes, whatever length it says it has
  let text = '';
  for await (const part of request.body?.pipeThrough(new TextDecoderStream()) ?? []) if ((text += part).length > 2000) break;
  try { return obj(JSON.parse(text)); } catch { return {}; }
}
async function answer(request, env) {
  const [, api, rooms, code, what, more] = new URL(request.url).pathname.split('/'), way = [request.method, what].join(' ').trim(), make = way === 'POST' && code === undefined;
  if (api !== 'api' || rooms !== 'rooms' || more !== undefined) return no(404, 'Not found.');
  // Another Worker of the family has no address. An IPv6 home has countless addresses in one network, so only the network counts.
  // shortcut: a network with zeros in it (2001:db8::) is not cut short right, spell the address out in full if one ever floods the rooms
  const key = (request.headers.get('CF-Connecting-IP') || 'worker').split(':', 4).join(':');
  if (!(await env.LIMIT.limit({ key, delta: make ? 6 : 1 })).success) return no(429, 'Too many tries. Wait a minute and try again.'); // a new room costs more: ten a minute
  if (make) {
    const body = await read(request);
    for (let i = 0; i < 8; i++) {
      const c = Array.from({ length: 4 }, () => LETTERS[random(LETTERS.length)]).join(''), res = await env.ROOMS.getByName(c).make(c, body);
      if (res) return res;
    }
    throw new Error('no free code');
  }
  const c = (code ?? '').toUpperCase(); if (c.length !== 4 || [...c].some(l => !LETTERS.includes(l))) return no(404, NO_ROOM);
  const room = env.ROOMS.getByName(c);
  if (way === 'GET') return room.info();
  if (way === 'POST join') return room.join(await read(request));
  if (way === 'GET ws' && request.headers.get('Upgrade') === 'websocket') return room.fetch(request);
  return no(404, 'Not found.');
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin'), headers = { ...CORS, 'Cache-Control': 'no-store' };
    if (origin !== null) { if (!HOME.test(origin)) return Response.json({ error: 'This page cannot use the game rooms.' }, { status: 403 }); headers['Access-Control-Allow-Origin'] = origin; }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    let res; try { res = await answer(request, env); } catch (e) { console.error(e); res = no(500, 'Something went wrong. Try again.'); }
    if (res instanceof Response) return res;
    const { status = 200, ...body } = res; return Response.json(body, { status, headers });
  },
};
