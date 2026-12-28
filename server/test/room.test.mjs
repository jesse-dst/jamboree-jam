// The rooms, on a real local Worker with real sockets: node --test test/room.test.mjs (about half a minute, most of it waiting for a phone to count as offline)
// WRANGLER=/path/to/wrangler uses one from another folder. Nothing here talks to Cloudflare.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { DatabaseSync } from 'node:sqlite';
import { deserialize } from 'node:v8';

const PORT = +process.env.PORT || 8812, HOST = `127.0.0.1:${PORT}`, GAME = 'https://jesse-dst.github.io', dir = mkdtempSync(path(tmpdir(), 'jam-')), DB = path(dir, 'kept/v3/do/jamboree-jam-Room');
let server;
async function up() {
  let said = ''; server = spawn(process.env.WRANGLER || 'wrangler', ['dev', '--ip', '127.0.0.1', '--port', PORT, '--inspector-port', PORT + 1000, '--persist-to', path(dir, 'kept')], { cwd: dir, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const s of [server.stdout, server.stderr]) s.on('data', d => { said += d; });
  for (let i = 0; !said.includes('Ready on'); i++) { assert.ok(i < 200 && server.exitCode === null, 'wrangler did not start:\n' + said); await sleep(100); }
}
const down = () => new Promise(done => { server.once('exit', done); server.kill('SIGINT'); });

let homes = 0; const home = () => `10.0.${homes >> 8}.${homes++ & 255}`; // every request from another address, or the limit would stop the tests
async function api(way, body, { ip = home(), origin = GAME, method = body ? 'POST' : 'GET' } = {}) {
  const res = await fetch(`http://${HOST}/api/rooms${way}`, { method, headers: { 'CF-Connecting-IP': ip, ...(origin && { Origin: origin }) }, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) });
  return { status: res.status, headers: res.headers, ...(res.status === 204 ? {} : await res.json()) };
}
const make = (name, more) => api('', { name, v: 1, ...more }), join = (code, name, more) => api(`/${code}/join`, { name, v: 1, ...more });

const phones = new Set();
class Phone {
  constructor(who, { hello = {}, ping = true } = {}) {
    this.got = []; this.at = 0; this.who = who; phones.add(this);
    this.ws = new WebSocket(`ws://${HOST}/api/rooms/${who.code}/ws`, { headers: { Origin: GAME, 'CF-Connecting-IP': home() } });
    this.ws.onmessage = e => { if (e.data === 'pong') return; const m = JSON.parse(e.data); if (m.t === 'room') this.room = m; this.got.push(m); };
    this.closed = new Promise(done => { this.ws.onclose = e => { clearInterval(this.beat); done(e.code); }; });
    this.ws.onopen = () => { if (hello) this.say({ t: 'hi', key: who.key, v: 1, ...hello }); if (ping) this.beat = setInterval(() => this.ws.send('ping'), 5000); };
  }
  say(m) { this.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  async see(want) { // the next message like this one, or a test
    const fits = typeof want === 'function' ? want : m => Object.entries(want).every(([k, v]) => JSON.stringify(m[k]) === JSON.stringify(v));
    for (let i = 0; i < 300; i++) { while (this.at < this.got.length) { const m = this.got[this.at++]; if (fits(m)) return m; } await sleep(10); }
    assert.fail(`${this.who.code} ${this.who.id}: nothing like ${want} in ${JSON.stringify(this.got.slice(-4))}`);
  }
  async nothing(ms = 250) { const n = this.got.length; await sleep(ms); assert.deepEqual(this.got.slice(n), []); }
  off() { this.ws.close(); return this.closed; }
}
const open = async (who, o) => { const p = new Phone(who, o); await p.see({ t: 'log' }); return p; };
const player = (p, name) => p.room.players.find(q => q.name === name);
const kids = ['Ky', 'Kinleigh', 'Haizley', 'Charley', 'Con Con', 'Rooster', 'Hehe'];
async function party(n = 2) { // a leader, n - 1 more, all connected
  const dad = await make('Dad', { seat: { who: 'dad', guest: 1, look: 5 } }), all = [await open(dad)];
  for (const name of kids.slice(0, n - 1)) all.push(await open(await join(dad.code, name)));
  if (n > 1) await all[0].see(m => m.t === 'room' && m.members.filter(q => q.online).length === n);
  return all;
}
async function game(n) { const all = await party(n); all[0].say({ t: 'start' }); await Promise.all(all.map(p => p.see({ t: 'room', phase: 'play' }))); return all; }
const room = code => { // what is kept on disk; only while the server is down
  for (const f of readdirSync(DB).filter(f => /^[0-9a-f]{64}\.sqlite$/.test(f))) {
    const db = new DatabaseSync(path(DB, f)), has = t => db.prepare('SELECT 1 FROM sqlite_master WHERE name = ?').get(t);
    if (!has('__miniflare_do_name') || db.prepare('SELECT name FROM __miniflare_do_name').get().name !== code) { db.close(); continue; }
    const kept = has('_cf_KV') && db.prepare("SELECT value FROM _cf_KV WHERE key = 'room'").get(), log = has('log') ? db.prepare('SELECT n, v FROM log ORDER BY n').all().map(r => [r.n, r.v]) : null;
    db.close(); return { id: f.slice(0, 64), file: path(DB, f), kept: kept ? deserialize(kept.value) : null, log };
  }
};

before(async () => { for (const f of ['worker.js', 'wrangler.jsonc']) cpSync(new URL('../' + f, import.meta.url), path(dir, f)); await up(); });
after(async () => { for (const p of phones) p.ws.close(); if (server.exitCode === null) await down(); rmSync(dir, { recursive: true, force: true }); });

let slept, dying, missing; // rooms that live on after the restart
describe('rooms', { concurrency: true }, () => {
  test('a new room and somebody who joins it', async () => {
    const dad = await make('  Dad \u0007 ', { seat: { who: 'dad', guest: 2, look: 5 }, v: 53 });
    assert.match(dad.code, /^[A-HJ-NP-Z]{4}$/); assert.match(dad.key, /^[0-9a-f]{32}$/); assert.equal(dad.headers.get('access-control-allow-origin'), GAME);
    const ky = await join(dad.code.toLowerCase(), 'Ky', { v: 53, seat: { who: 'dad', guest: 9, look: 5 } });
    assert.deepEqual([ky.code, ky.back, ky.watch], [dad.code, false, false]); assert.notEqual(ky.key, dad.key);
    const tv = await join(dad.code, 'TV', { v: 53, watch: true }); assert.deepEqual([tv.back, tv.watch], [false, true]);
    const p = new Phone(dad, { hello: { v: 53 } }), r = await p.see({ t: 'room' }); await p.see({ t: 'log', g: 0, list: [] });
    assert.deepEqual([r.code, r.v, r.phase, r.g, r.rounds, r.game, r.leader], [dad.code, 53, 'lobby', 0, 10, 'quick', dad.id]);
    assert.deepEqual(r.members, [{ id: dad.id, name: 'Dad', online: true, watch: false }, { id: ky.id, name: 'Ky', online: false, watch: false }, { id: tv.id, name: 'TV', online: false, watch: true }]);
    assert.deepEqual(r.players.map(({ id, ...q }) => q), [{ by: dad.id, name: 'Dad', who: 'dad', guest: 2, look: 5 }, { by: ky.id, name: 'Ky', who: null, guest: 6, look: 6 }]);
    assert.ok(!JSON.stringify(p.got).includes(ky.key));
    const { status, headers, at, ...info } = await api('/' + dad.code); assert.deepEqual(info, { code: dad.code, phase: 'lobby', players: 2, online: 1 }); assert.ok(Math.abs(Date.now() - at) < 5000);
  });

  test('names are cleaned, and bad ones are refused', async () => {
    const { code } = await make('Grandma\u200b\n Carol'); assert.equal((await api('/' + code)).players, 1); assert.equal((await open(await join(code, 'Eve', { watch: true }))).room.players[0].name, 'Grandma Ca');
    for (const name of [undefined, null, 7, {}, [], '', ' \t ', '\u0000\u202e']) { const r = await join(code, name); assert.equal(r.status, 400); assert.equal(r.error, 'Type a name first.'); }
    for (const body of ['', 'null', '[]', '{', '"x"', JSON.stringify({ name: 'x'.repeat(5000) })]) assert.equal((await api(`/${code}/join`, body, { method: 'POST' })).status, 400);
    assert.equal((await api('/' + code)).players, 1);
  });

  test('hostile seats', async () => {
    const [dad] = await party(1), add = async (name, seat) => { dad.say({ t: 'seat', do: 'add', name, seat }); await dad.see(m => m.players?.some(p => p.name === name)); return player(dad, name); };
    assert.deepEqual((({ who, guest, look }) => ({ who, guest, look }))(await add('A', { who: 'constructor', guest: -1, look: 1.5 })), { who: null, guest: 0, look: 0 });
    assert.equal((await add('B', { who: ['ky'], guest: '3', look: null })).who, null);
    assert.equal((await add('C', '__proto__')).look, 2);
    dad.say('{"t":"seat","do":"add","name":"D","seat":{"__proto__":{"who":"ky"},"who":"mom"}}'); await dad.see(m => m.players?.length === 5); assert.equal(player(dad, 'D').who, 'mom');
  });

  test('answers: the first one for a number counts', async () => {
    const [a, b, c] = await game(3), { g, seed } = a.room, slow = [];
    assert.equal(g, 1); assert.ok(seed > 0 && seed < 2147483647); assert.equal(seed, b.room.seed);
    a.say({ t: 'in', g, n: 1, v: { x: [1, null, 'ü'] } }); for (const p of [a, b, c]) assert.deepEqual((await p.see({ t: 'in', n: 1 })).v, { x: [1, null, 'ü'] });
    for (let n = 2; n < 12; n++) { a.say({ t: 'in', g, n, v: 'a' + n }); b.say({ t: 'in', g, n, v: 'b' + n }); } // at the same moment
    for (let n = 2; n < 12; n++) { const v = (await c.see({ t: 'in', n })).v; for (const p of [a, b]) slow.push([(await p.see({ t: 'in', n })).v, v]); }
    for (const [mine, counted] of slow) assert.equal(mine, counted);
    await c.nothing(); assert.equal(a.got.filter(m => m.t === 'in').length + b.got.filter(m => m.t === 'in').length, 2 * 11 + 10); // whoever was second hears it once more
    b.say({ t: 'in', g, n: 1, v: 'late' }); assert.deepEqual((await b.see({ t: 'in', n: 1 })).v, { x: [1, null, 'ü'] });
    a.say({ t: 'in', g, n: 12, v: null }); assert.equal((await c.see({ t: 'in', n: 12 })).v, null);
    await sleep(1000);
    for (const bad of [{ g: 2, n: 13, v: 1 }, { g, n: 0, v: 1 }, { g, n: 1e5 + 1, v: 1 }, { g, n: 21, v: 1 }, { g, n: '13', v: 1 }, { g, n: 1.5, v: 1 }, { g, n: 13 }, { g, n: 13, v: 'x'.repeat(199) }, { n: 13, v: 1 }]) b.say({ t: 'in', ...bad });
    await c.nothing();
    a.say({ t: 'start' }); const r = await c.see({ t: 'room', g: 2 }); assert.notEqual(r.seed, seed); // the next game starts with no answers
    a.say({ t: 'in', g: 2, n: 1, v: 5 }); assert.equal((await c.see({ t: 'in', g: 2 })).v, 5);
    const d = await open(c.who, { hello: { g: 2, have: 0 } }); assert.deepEqual(d.got.at(-1), { t: 'log', g: 2, list: [[1, 5]] });
  });

  test('a phone that comes back gets exactly what it misses, and what it did meanwhile still counts', async () => {
    const [a, b] = await game(2), g = 1;
    for (let n = 1; n <= 3; n++) a.say({ t: 'in', g, n, v: n }); await b.see({ t: 'in', n: 3 });
    assert.notEqual(await b.off(), 1006); await a.see(m => m.t === 'room' && !m.members[1].online);
    a.say({ t: 'in', g, n: 4, v: 4 }); a.say({ t: 'in', g, n: 5, v: 'dad' }); await a.see({ t: 'in', n: 5 });
    const back = await open(b.who, { hello: { g, have: 3 } }); assert.deepEqual(back.got.find(m => m.t === 'log'), { t: 'log', g, list: [[4, 4], [5, 'dad']] });
    for (const [n, v] of [[5, 'ky'], [6, 'ky']]) back.say({ t: 'in', g, n, v }); // the phone went on alone; one answer is too late, the other is new
    assert.equal((await back.see({ t: 'in', n: 5 })).v, 'dad'); assert.equal((await back.see({ t: 'in', n: 6 })).v, 'ky'); assert.equal((await a.see({ t: 'in', n: 6 })).v, 'ky');
    for (const [hello, n] of [[{ g, have: 6 }, 0], [{ g: 7, have: 6 }, 6], [{}, 6], [{ g, have: -1 }, 6], [{ g, have: '6' }, 6]]) assert.equal((await open(b.who, { hello })).got.find(m => m.t === 'log').list.length, n);
    assert.equal((await api('/' + a.who.code)).online, 2); // many sockets, still one person
  });

  test('back in with the key, or with the name when the other phone is off', async () => {
    const [dad, ky] = await party(2), { code } = dad.who;
    assert.deepEqual((({ id, key, back }) => ({ id, key, back }))(await join(code, undefined, { key: ky.who.key })), { id: ky.who.id, key: ky.who.key, back: true });
    const no = await join(code, 'kY'); assert.equal(no.status, 409); assert.equal(no.error, 'Ky is already playing. Use another name, or close the game on the other phone.');
    await ky.off(); const again = await join(code, 'KY'); assert.deepEqual([again.id, again.back, again.watch], [ky.who.id, true, false]); assert.notEqual(again.key, ky.who.key);
    const old = new Phone(ky.who); await old.see({ t: 'gone', why: 'moved' }); assert.equal(await old.closed, 4001);
    await open(again); assert.equal(dad.room.players.length, 2);
    dad.say({ t: 'seat', do: 'add', name: 'Charley' }); await dad.see(m => m.players?.length === 3); // plays on Dad's phone
    assert.equal((await join(code, 'Charley')).status, 409); await dad.off();
    const cha = await join(code, 'Charley'), p = await open(cha); assert.deepEqual([cha.back, cha.watch], [true, false]); assert.equal(player(p, 'Charley').by, cha.id); assert.equal(player(p, 'Dad').by, dad.who.id);
  });

  test('kicked: the old key is dead, the name still works', async () => {
    const [dad, ky, kin] = await party(3), { code } = dad.who, off = await join(code, 'Haizley');
    ky.say({ t: 'kick', id: kin.who.id }); dad.say({ t: 'kick', id: dad.who.id }); dad.say({ t: 'kick', id: 99 }); await kin.nothing(100);
    for (const [who, p] of [[ky.who, ky], [off, null]]) { dad.say({ t: 'kick', id: who.id }); if (p) { await p.see({ t: 'gone', why: 'kicked' }); assert.equal(await p.closed, 4001); } }
    await dad.see(m => m.members?.length === 2); assert.deepEqual(dad.room.players.map(p => p.name), ['Dad', 'Kinleigh']);
    for (const who of [ky.who, off]) { const p = new Phone(who); await p.see({ t: 'gone', why: 'kicked' }); await p.closed; } // also a phone that was off when it happened
    const again = await join(code, 'Ky', { key: ky.who.key }); assert.deepEqual([again.back, again.watch], [false, false]); assert.notEqual(again.id, ky.who.id);
    const ky2 = await open(again); dad.say({ t: 'start' }); await ky2.see({ t: 'room', phase: 'play' }); const seat = player(ky2, 'Ky').id;
    dad.say({ t: 'kick', id: again.id }); await ky2.see({ t: 'gone', why: 'kicked' }); await dad.see(m => m.members?.length === 2);
    assert.deepEqual([player(dad, 'Ky').id, player(dad, 'Ky').by, dad.room.players.length], [seat, null, 3]); // the player stays, and the leader plays for it
    const zoe = await join(code, 'Zoe'); assert.equal(zoe.watch, true);
    const third = await join(code, 'ky'); assert.deepEqual([third.back, third.watch], [true, false]); await dad.see(m => m.players?.some(p => p.id === seat && p.by === third.id));
    await open(third); assert.equal((await join(code, 'Ky')).status, 409); // somebody owns it now
    kin.say({ t: 'leave' }); await kin.see({ t: 'gone', why: 'closed' }); await dad.see(m => m.players?.some(p => p.name === 'Kinleigh' && p.by === null));
    dad.say({ t: 'lobby' }); await dad.see({ phase: 'lobby' }); assert.deepEqual(dad.room.players.map(p => p.name), ['Dad', 'Ky']);
  });

  test('eight players, a ninth who watches, and no more than 24 people', async () => {
    const [dad, ky] = await party(8), { code } = dad.who;
    assert.equal(new Set(dad.room.players.map(p => p.look)).size, 8);
    dad.say({ t: 'seat', do: 'add', name: 'Nine' }); const nine = await open(await join(code, 'Nine')); assert.equal(nine.who.watch, true); assert.equal(nine.room.players.length, 8);
    dad.say({ t: 'start' }); await nine.see({ phase: 'play' });
    nine.say({ t: 'in', g: 1, n: 1, v: 'cheat' }); await ky.nothing(); ky.say({ t: 'in', g: 1, n: 1, v: 1 }); assert.equal((await nine.see({ t: 'in' })).v, 1);
    const more = await Promise.all(Array.from({ length: 16 }, (_, i) => join(code, 'W' + i))); assert.equal(more.filter(r => r.watch).length, 15); assert.equal(more.find(r => r.status !== 200).error, 'This room is full.');
  });

  test('a TV that made the room leads, and may answer for others', async () => {
    const tv = await open(await make('TV', { watch: true })), { code } = tv.who; assert.equal(tv.who.watch, true);
    const ky = await open(await join(code, 'Ky')); tv.say({ t: 'start' }); await ky.nothing(150); // one player is not enough
    tv.say({ t: 'seat', do: 'add', name: 'Charley', seat: { look: 0 } }); await ky.see(m => m.players?.length === 2); assert.equal(ky.room.members[0].watch, false);
    tv.say({ t: 'seat', do: 'drop', id: player(ky, 'Charley').id }); await ky.see(m => m.players?.length === 1); assert.equal(ky.room.members[0].watch, true);
    const kin = await open(await join(code, 'Kinleigh')); tv.say({ t: 'start' }); await kin.see({ phase: 'play' });
    tv.say({ t: 'in', g: 1, n: 1, v: 1 }); await ky.see({ t: 'in', n: 1 });
    tv.say({ t: 'show', v: { card: 3 } }); assert.deepEqual((await ky.see({ t: 'show' })).v, { card: 3 }); await kin.see({ t: 'show' });
    ky.say({ t: 'show', v: 1 }); tv.say({ t: 'show', v: 'x'.repeat(599) }); tv.say({ t: 'show' }); await kin.nothing(); assert.ok(!tv.got.some(m => m.t === 'show'));
  });

  test('the lobby: who may change what, and nothing during a game', async () => {
    const [dad, ky] = await party(2), id = n => player(dad, n).id;
    ky.say({ t: 'set', rounds: 25, game: 'smp' }); ky.say({ t: 'start' }); ky.say({ t: 'seat', do: 'edit', id: id('Dad'), name: 'Pop' }); ky.say({ t: 'seat', do: 'drop', id: id('Dad') });
    ky.say({ t: 'seat', do: 'edit', id: id('Ky'), name: 'DAD' }); ky.say({ t: 'seat', do: 'add', name: 'dad' }); ky.say({ t: 'seat', do: 'edit', id: id('Ky'), name: ' ' }); await dad.nothing();
    dad.say({ t: 'set', rounds: 25, game: 'smp' }); await ky.see({ t: 'room', rounds: 25, game: 'smp', count: 0 }); ky.say({ t: 'set', count: 3 }); dad.say({ t: 'set', count: 9 }); dad.say({ t: 'set', count: 4 }); await ky.see({ t: 'room', rounds: 25, game: 'smp', count: 4 });
    dad.say({ t: 'set', rounds: 11, game: 'chess' }); dad.say({ t: 'set', rounds: 25, game: 'smp' }); dad.say({ t: 'lobby' }); await ky.nothing(); // nothing new, so nothing is sent or kept
    ky.say({ t: 'seat', do: 'edit', id: id('Ky'), name: 'Kylie', who: 'ky', look: 5, guest: 7 }); await dad.see(m => m.players?.[1].name === 'Kylie');
    assert.deepEqual([dad.room.players[1].who, dad.room.players[1].look, dad.room.players[1].guest, dad.room.members[1].name], ['ky', 6, 7, 'Kylie']);
    dad.say({ t: 'seat', do: 'edit', id: id('Kylie'), who: 'dad' }); await ky.see(m => m.players?.[1].who === null);
    dad.say({ t: 'start' }); await ky.see({ phase: 'play' }); await sleep(1000); const was = JSON.stringify(dad.room);
    for (const m of [{ t: 'set', rounds: 10 }, { t: 'seat', do: 'add', name: 'Zoe' }, { t: 'seat', do: 'edit', id: id('Dad'), name: 'Pop' }, { t: 'seat', do: 'drop', id: id('Kylie') }]) dad.say(m);
    await ky.nothing(); assert.equal(JSON.stringify(dad.room), was);
    ky.say({ t: 'lobby' }); await dad.nothing(); ky.say({ t: 'in', g: 0, n: 1, v: 1 }); dad.say({ t: 'lobby' }); await ky.see({ phase: 'lobby', g: 1 });
    ky.say({ t: 'in', g: 1, n: 1, v: 'late' }); assert.equal((await ky.see({ t: 'in' })).v, 'late'); // answered in that very moment: the phone stops asking once it is said back
  });

  test('a TV that only watches leads when nobody who plays is there', async () => {
    const dad = await open(await make('Dad')), { code } = dad.who, tv = await open(await join(code, 'TV', { watch: true })), mom = await open(await join(code, 'Mom'));
    await dad.off(); await tv.see({ t: 'room', leader: mom.who.id }); await mom.off(); await tv.see({ t: 'room', leader: tv.who.id });
  });
  test('the leader is off, somebody else leads, the leader is back', async () => {
    const [dad, ky, kin] = await party(3); await dad.off(); await kin.see({ t: 'room', leader: ky.who.id });
    ky.say({ t: 'set', rounds: 15 }); await kin.see({ rounds: 15 }); ky.say({ t: 'start' }); await kin.see({ phase: 'play' });
    const back = await open(dad.who); await ky.see({ t: 'room', leader: dad.who.id }); ky.say({ t: 'lobby' }); await kin.nothing(); back.say({ t: 'lobby' }); await kin.see({ phase: 'lobby' });
  });

  test('a phone that goes quiet is off after 15 seconds, while the room sleeps in between', async () => {
    const dad = await make('Dad'), quiet = await open(dad, { ping: false }), { code } = dad, ky = await open(await join(code, 'Ky')), kin = await open(await join(code, 'Kinleigh')), dark = await open(await join(code, 'Charley'), { ping: false });
    await sleep(12500); ky.say({ t: 'look' }); await kin.nothing(); assert.equal(kin.room.leader, dad.id); assert.equal((await join(code, 'Charley')).status, 409);
    await sleep(4000); ky.say({ t: 'look' }); assert.deepEqual((await kin.see({ t: 'room', leader: ky.who.id })).members.map(m => m.online), [false, true, true, false]);
    const cha = await open(await join(code, 'Charley')); assert.deepEqual([cha.who.id, cha.who.back, cha.who.watch], [dark.who.id, true, false]);
    await dark.see({ t: 'gone', why: 'moved' }); assert.equal(await dark.closed, 4001);
    ky.say({ t: 'set', rounds: 15 }); await quiet.see({ rounds: 15 }); // still connected, so it hears everything
    quiet.say('ping'); await sleep(100); ky.at = ky.got.length; ky.say({ t: 'set', rounds: 20 }); assert.equal((await ky.see({ t: 'room', leader: dad.id })).rounds, 15); // awake again, and Ky learns why her tap did nothing
  });

  test('versions', async () => {
    const [dad] = await party(1), { code } = dad.who, r = await join(code, 'Ky', { v: 2 });
    assert.equal(r.status, 409); assert.match(r.error, /^This phone has a different version of the game\./); assert.equal((await join(code, 'Dad', { key: dad.who.key, v: 2 })).status, 409);
    const p = new Phone(dad.who, { hello: { v: 2 } }); await p.see({ t: 'gone', why: 'version' }); assert.equal(await p.closed, 4001);
    const farm = await make('Dad', { v: undefined }), ky = await join(farm.code, 'Ky', { v: 9 }), kin = await join(farm.code, 'Kinleigh', { v: undefined }); assert.equal(ky.status, 200);
    const a = await open(farm, { hello: { v: undefined } }); assert.equal(a.room.v, null);
    await open(kin, { hello: { v: 7 } }); await a.see({ t: 'room', v: 7 }); await new Phone(ky, { hello: { v: 9 } }).see({ t: 'gone', why: 'version' });
    assert.equal((await join(farm.code, 'Zoe', { v: '7' })).status, 200);
  });

  test('after an update the first phone takes an empty room along', async () => {
    const [dad, ky] = await game(2), { code } = dad.who, older = async v => { const p = new Phone(ky.who, { hello: { v } }); await p.see({ t: 'gone', why: 'version' }); };
    await ky.off(); await older(2); await dad.off(); await older(0); assert.equal((await join(code, 'Zoe', { v: 2 })).status, 409); // somebody is still playing, or it is no update
    const back = await open(ky.who, { hello: { v: 2, g: 1 } }); assert.deepEqual([back.room.v, back.room.phase, back.room.players.length], [2, 'lobby', 2]);
    await new Phone(dad.who).see({ t: 'gone', why: 'version' }); await open(dad.who, { hello: { v: 2 } });
  });

  test('only our own pages', async () => {
    const { code } = await make('Dad'), upgrade = origin => new Promise((done, fail) => {
      const r = http.request(`http://${HOST}/api/rooms/${code}/ws`, { headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': 13, 'Sec-WebSocket-Key': 'AAAAAAAAAAAAAAAAAAAAAA==', 'CF-Connecting-IP': home(), ...(origin && { Origin: origin }) } });
      r.on('upgrade', (res, s) => { s.destroy(); done(res.statusCode); }).on('response', res => { res.resume(); done(res.statusCode); }).on('error', fail).end();
    });
    for (const origin of ['https://evil.example', 'https://jesse-dst.github.io.evil.example', 'http://jesse-dst.github.io', 'http://localhost.evil.example', 'http://localhost:80@evil.example', 'null']) {
      const r = await api('/' + code, null, { origin }); assert.equal(r.status, 403); assert.equal(r.headers.get('access-control-allow-origin'), null); assert.equal(await upgrade(origin), 403);
      assert.equal((await api('', null, { origin, method: 'OPTIONS' })).status, 403);
    }
    for (const origin of [GAME, 'http://localhost:8080', 'http://127.0.0.1:5173', null]) { assert.equal((await api('/' + code, null, { origin })).status, 200); assert.equal(await upgrade(origin), 101); }
    const pre = await api(`/${code}/join`, null, { method: 'OPTIONS' }); assert.equal(pre.status, 204); assert.equal(pre.headers.get('access-control-allow-origin'), GAME); assert.equal(pre.headers.get('access-control-allow-headers'), 'Content-Type');
    for (const way of [`/${code}/make`, `/${code}/ws`, `/${code}/join`, `/${code}/ws/x`, '']) assert.equal((await api(way)).status, 404);
    const err = await api('/ZZZZ'); assert.equal(err.status, 404); assert.equal(err.error, 'No room with that code.'); assert.equal(err.headers.get('access-control-allow-origin'), GAME);
  });

  test('junk and floods change nothing', async () => {
    const [dad, ky] = await game(2), stranger = new Phone(dad.who, { hello: null }); await new Promise(done => stranger.ws.addEventListener('open', done));
    for (const m of [{ t: 'in', g: 1, n: 1, v: 1 }, { t: 'start' }, { t: 'kick', id: 1 }, { t: 'look' }]) stranger.say(m); // no hi, so nothing counts and nothing is told
    for (const m of ['', '{', 'null', '7', '[]', '"hi"', '{"t":"toString"}', '{"t":["in"]}', '{"t":"in","g":1,"n":{"valueOf":1},"v":1}', '{"__proto__":{"t":"start"}}', '{"t":"kick","id":"1"}', '{"t":"seat","do":"__proto__"}', JSON.stringify({ t: 'in', g: 1, n: 1, v: 1, pad: 'x'.repeat(1000) }), JSON.stringify({ t: 'hi', key: dad.who.key }), 'Ping']) ky.say(m);
    ky.ws.send(new Uint8Array([1, 2, 3])); await dad.nothing(); assert.equal(stranger.got.length, 0); await sleep(800);
    for (let n = 1; n <= 60; n++) ky.say({ t: 'in', g: 1, n, v: n }); await sleep(400); const n = dad.got.filter(m => m.t === 'in').length; assert.ok(n >= 20 && n <= 40, `${n} answers in one go`); // 20, or 40 when the second turned over
    await sleep(700); for (let i = 0; i < 300; i++) ky.ws.send('x'); assert.equal(await ky.closed, 1008); await dad.see(m => m.t === 'room' && !m.members[1].online);
    for (const key of [undefined, 1, null, {}, '', 'x'.repeat(32), '0'.repeat(32), 'ü'.repeat(32)]) await new Phone(dad.who, { hello: { key } }).see({ t: 'gone', why: 'closed' });
    const again = await open(ky.who); const next = Math.max(...dad.got.filter(m => m.t === 'in').map(m => m.n)) + 1; again.say({ t: 'in', g: 1, n: next + 8, v: 7 }); again.say({ t: 'in', g: 1, n: next, v: 7 }); assert.equal((await dad.see(m => m.t === 'in' && m.n >= next)).n, next, 'nothing from far ahead');
  });

  test('a stranger who opens every line there is does not keep the family out', async () => {
    const [dad] = await party(1), silent = async () => { const p = new Phone(dad.who, { hello: null }); await new Promise(done => p.ws.addEventListener('open', done)); return p; };
    const odd = await Promise.all(Array.from({ length: 105 }, silent)), ky = await open(await join(dad.who.code, 'Ky')), slow = await silent(); await silent(); // one more stranger, before the slow phone has said who it is
    slow.say({ t: 'hi', key: ky.who.key, v: 1 }); await slow.see({ t: 'log' }); dad.say({ t: 'set', rounds: 20 }); await ky.see({ rounds: 20 }); assert.equal(await Promise.race(odd.map(p => p.closed)), 1013);
  });

  test('guessing codes and making rooms in bulk', async () => {
    const ip = home(), all = await Promise.all(Array.from({ length: 70 }, () => api('/ZZZZ', null, { ip }))); assert.equal(all.filter(r => r.status === 404).length, 60); assert.equal(all.find(r => r.status === 429).error, 'Too many tries. Wait a minute and try again.');
    const homes = Array.from({ length: 12 }, (_, i) => api('', { name: 'Dad' }, { ip: `2001:db8:7:7:${i}::1` })), made = await Promise.all(homes); assert.equal(made.filter(r => r.status === 200).length, 10);
    missing = 'QQQQ'; await api('/' + missing); await join(missing, 'Dad'); const p = new Phone({ code: missing, key: '0'.repeat(32) }); await p.see({ t: 'gone', why: 'closed' }); assert.equal(await p.closed, 4001);
  });

  test('two rooms for after the restart', async () => {
    const [a, b] = await game(2); for (let n = 1; n <= 4; n++) a.say({ t: 'in', g: 1, n, v: [n, 'x'] }); await b.see({ t: 'in', n: 4 });
    await sleep(300); const last = Date.now(); a.say({ t: 'in', g: 1, n: 5, v: 5 }); await b.see({ t: 'in', n: 5 }); a.say({ t: 'look' }); await open(b.who, { hello: { g: 1, have: 5 } });
    slept = { a, b, last, room: b.room }; dying = await make('Dad');
  });
});

test('after a restart everything is still there, and a room is gone after its alarm', async () => {
  await down();
  const { kept, log } = room(slept.room.code); assert.deepEqual(log, [[1, '[1,"x"]'], [2, '[2,"x"]'], [3, '[3,"x"]'], [4, '[4,"x"]'], [5, '5']]);
  assert.ok(kept.at < slept.last, 'answers, looking and coming back do not write the room again');
  const none = room(missing); assert.ok(!none?.kept && !none?.log); // a code nobody has leaves nothing behind
  const { id, file, kept: was } = room(dying.code), due = Date.now() + 6000; assert.equal(was.room.code, dying.code);
  const alarms = new DatabaseSync(path(DB, 'metadata.sqlite')), own = new DatabaseSync(file), now = own.prepare('SELECT value FROM _cf_METADATA WHERE key = 1'); now.setReadBigInts(true);
  const left = Number(now.get().value / 1000000n) - was.at; assert.ok(left >= 25 * 36e5 && left < 25 * 36e5 + 5000); // a day, and the hour in which it is not set again
  own.prepare('UPDATE _cf_METADATA SET value = ? WHERE key = 1').run(BigInt(due) * 1000000n); alarms.prepare('UPDATE _cf_ALARM SET scheduled_time = ? WHERE actor_id = ?').run(BigInt(due) * 1000000n, id); own.close(); alarms.close();
  await up();
  const a = await open(slept.a.who, { hello: { g: 1, have: 3 } }); assert.deepEqual(a.got.find(m => m.t === 'log').list, [[4, [4, 'x']], [5, 5]]);
  assert.deepEqual([a.room.seed, a.room.g, a.room.phase, a.room.players], [slept.room.seed, 1, 'play', slept.room.players]); assert.equal((await join(slept.room.code, 'Ky')).back, true);
  const last = new Phone(dying, { hello: { key: '0'.repeat(32) } }); await last.closed; const http = await api('/' + dying.code);
  if (http.status === 200) await sleep(due + 1500 - Date.now()); // it was still there
  assert.equal((await api('/' + dying.code)).status, 404); await new Phone(dying).see({ t: 'gone', why: 'closed' });
  await down(); const end = room(dying.code); assert.ok(!end?.kept && !end?.log);
});
