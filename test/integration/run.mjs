/** Exercises the real Worker and Durable Object over HTTP and WebSockets. `node test/integration/run.mjs` */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { runCases, startServer } from '../support/server.mjs';
import { Player, begin, login, newRoom, pair, sleep } from '../support/player.mjs';
import { BTN, MAX_HP } from '../../shared/types.ts';

const srv = await startServer(8791);
const get = (path, headers = {}, init = {}) => fetch(srv.base + path, { redirect: 'manual', headers, ...init });
const asset = '/assets/' + readdirSync('dist/assets').find((f) => f.endsWith('.js'));
const good = await login(srv), C = good.cookie, H = { Cookie: C };
let bad = 0;
const socketStatus = (headers, code) => new Player({ ...srv }, headers.Cookie ?? '', code).connect(headers).then((p) => { p.close(); return 101; }, (e) => Number(String(e.message).match(/\d{3}/)?.[0]));

try {
  console.log('Login and protection');
  bad += await runCases([
    ['right passcode sets a locked-down signed cookie', async () => { assert.equal(good.status, 303); for (const p of ['HttpOnly', 'Secure', 'SameSite=Lax', '__Host-', 'Max-Age=']) assert.ok(good.header.includes(p), p); }],
    ['wrong passcode shows a friendly error and no cookie', async () => { const r = await login(srv, 'wrong'); assert.equal(r.status, 401); assert.match(r.body, /not the magic word/); assert.equal(r.header, ''); }],
    ['game files, rooms and sockets are blocked without a session', async () => {
      const page = await get('/'); assert.equal(page.status, 401); const html = await page.text(); assert.match(html, /type="password"/); assert.ok(!html.includes('/assets/')); assert.ok(!html.includes(srv.passcode));
      const js = await get(asset); assert.equal(js.status, 401); assert.ok((await js.text()).length < 200);
      for (const p of ['/index.html', '//', asset.toUpperCase(), '/login/..%2fassets/', '/api/rooms/BCDFG']) assert.notEqual((await get(p)).status, 200, p);
      assert.equal((await get('/api/rooms', {}, { method: 'POST' })).status, 401);
      assert.equal(await socketStatus({}, 'BCDFG'), 401);
    }],
    ['a forged cookie is refused', async () => { const f = C.slice(0, -4) + 'AAAA'; assert.equal((await get(asset, { Cookie: f })).status, 401); assert.equal(await socketStatus({ Cookie: f }, 'BCDFG'), 401); }],
    ['a session opens the game, and files are never publicly cached', async () => {
      const r = await get(asset, H); assert.equal(r.status, 200); assert.match(r.headers.get('cache-control'), /private/); const js = await r.text(); assert.ok(js.length > 50000); assert.ok(!new RegExp(`\\b${srv.passcode}\\b`).test(js), 'the passcode is in the JavaScript'); assert.ok(!js.includes('PASSCODE'));
      const p = await get('/', H); assert.equal(p.status, 200); assert.match(p.headers.get('content-security-policy'), /script-src 'self'/);
    }],
    ['other websites cannot post or open sockets with the cookie', async () => {
      assert.equal((await get('/api/rooms', { ...H, Origin: 'https://evil.test' }, { method: 'POST' })).status, 403);
      assert.equal((await get('/login', { Origin: 'https://evil.test' }, { method: 'POST', body: new URLSearchParams({ passcode: srv.passcode }) })).status, 403);
      assert.equal(await socketStatus({ Cookie: C, Origin: 'https://evil.test' }, await newRoom(srv, C)), 403);
    }],
    ['logging out clears the cookie', async () => { const r = await get('/logout', { ...H, Origin: srv.base }, { method: 'POST' }); assert.equal(r.status, 303); assert.match(r.headers.get('set-cookie'), /Max-Age=0/); assert.equal((await get('/logout', H)).status === 303, false); }],
    ['unknown rooms are reported', async () => { assert.equal((await get('/api/rooms/ZZZZZ', H)).status, 404); assert.equal((await get('/api/rooms/aaaaa', H)).status, 404); const p = await new Player(srv, C, 'ZZZZ2').connect(); await p.until('close', (q) => q.closed === 4404); }],
  ]);

  console.log('Rooms, play and connections');
  bad += await runCases([
    ['two players join, heroes cannot be duplicated, a third is refused', async () => {
      const code = await newRoom(srv, C), a = await new Player(srv, C, code).connect(); await a.until('room', (p) => p.room); a.send({ t: 'pick', char: 'sarah' }); await a.until('pick', (p) => p.room.seats[0].char === 'sarah');
      const b = await new Player(srv, C, code).connect(); await b.until('room', (p) => p.room); b.send({ t: 'pick', char: 'sarah' }); await b.until('refusal', (p) => p.toasts.some((t) => /already taken/.test(t))); assert.equal(b.room.seats[1].char, null);
      b.send({ t: 'pick', char: 'fredo' }); b.send({ t: 'ready', on: true }); await sleep(150); assert.equal(b.room.seats[1].char, null); assert.equal(b.room.seats[1].ready, false);
      b.send({ t: 'pick', char: 'cian' }); await a.until('sees partner', (p) => p.room.seats[1].char === 'cian');
      const c = await new Player(srv, C, code).connect(); await c.until('full', (p) => p.closed === 4409); assert.deepEqual(c.errors, ['full']);
      a.close(); b.close();
    }],
    ['only the host can start, and only when both are ready; locked levels stay locked', async () => {
      const { a, b } = await pair(srv, C); a.send({ t: 'start', level: 1 }); b.send({ t: 'ready', on: true }); a.send({ t: 'start', level: 1 }); a.send({ t: 'ready', on: true }); await a.until('ready', (p) => p.room.seats.every((s) => s.ready)); assert.equal(a.room.stage, 'lobby');
      b.send({ t: 'start', level: 1 }); await sleep(200); assert.equal(a.room.stage, 'lobby'); a.send({ t: 'start', level: 5 }); await a.until('scene', (p) => p.room.stage === 'scene'); assert.equal(a.room.level, 1); assert.equal(a.room.scene.id, 'intro');
      a.send({ t: 'next' }); await sleep(100); assert.equal(a.room.scene.line, 0); b.send({ t: 'next' }); await a.until('line 2', (p) => p.room.scene.line === 1); a.close(); b.close();
    }],
    ['both screens stay identical while playing', async () => {
      const { a, b } = await pair(srv, C); await begin(a, b); const x = a.state.p.cian.x;
      for (let i = 0; i < 12; i++) { a.hold(BTN.R | (i % 4 === 3 ? BTN.J : 0), 12); b.hold(i % 3 ? BTN.R : BTN.S, 12); await sleep(150); }
      assert.ok(a.state.p.cian.x > x + 200, 'Cian moved'); assert.ok(b.events.includes('bridge'));
      a.send({ t: 'pause', why: 'menu' }); await b.until('pause', (p) => p.room.paused?.why === 'menu'); await a.until('same tick', (p) => p.state.t === b.state.t); assert.deepEqual(a.state, b.state);
      const t = a.state.t; await sleep(300); assert.equal(a.state.t, t); b.send({ t: 'resume' }); await a.until('moving again', (p) => p.state.t > t + 10); assert.ok(a.bytes / a.snaps < 2500); a.close(); b.close();
    }],
    ['the server runs at full speed with steady updates', async () => {
      const { a, b } = await pair(srv, C); await begin(a, b); await sleep(300); const t = a.state.t, n = a.snaps, at = performance.now(); await sleep(4000); const s = (performance.now() - at) / 1000; const tps = (a.state.t - t) / s, rate = (a.snaps - n) / s; assert.ok(Math.abs(tps - 60) < 3, `ticks ${tps}`); assert.ok(rate > 24, `updates ${rate}`); a.close(); b.close();
    }],
    ['cheating messages are ignored', async () => {
      const { a, b } = await pair(srv, C); await begin(a, b); const before = structuredClone(a.state.p.cian);
      for (const m of ['nonsense', '[]', 'null', '{"t":"in"}', { t: 'state', p: { cian: { hp: 99 } } }, { t: 'in', e: a.epoch, k: a.state.t + 2, b: ['x', 1e9, -1, null] }, { t: 'in', e: a.epoch + 1, k: a.state.t + 2, b: Array(50).fill(2) }, { t: 'in', e: a.epoch, k: a.state.t + 5000, b: Array(50).fill(2) }, { t: 'in', e: a.epoch, k: a.state.t, b: Array(500).fill(2) }, 'x'.repeat(5000), { t: 'cont' }, { t: 'retry' }]) a.send(m);
      await sleep(600); assert.equal(a.room.stage, 'level'); assert.equal(a.state.p.cian.hp, MAX_HP); assert.ok(Math.abs(a.state.p.cian.x - before.x) < 60); assert.equal(a.closed, null); a.close(); b.close();
    }],
    ['a dropped player pauses the game and reconnects to the same seat', async () => {
      const { a, b } = await pair(srv, C); await begin(a, b); a.hold(BTN.R, 40); await sleep(500); const x = a.state.p.cian.x; b.drop(); await a.until('pause', (p) => p.room.paused?.why === 'disconnect'); assert.equal(a.room.seats[1].online, false); const t = a.state.t; await sleep(300); assert.equal(a.state.t, t, 'world waits');
      await b.connect(); await b.until('back', (p) => p.room?.you === 1 && p.room.seats[1].online); await a.until('countdown', (p) => p.room.paused?.why === 'countdown'); await a.until('resumed', (p) => p.state.t > t + 5 && !p.room.paused); assert.ok(b.state.p.cian.x >= x); assert.equal(b.room.seats[1].char, 'sarah'); a.close(); b.close();
    }],
    ['a player can return on another device with the room code', async () => {
      const { a, b, code } = await pair(srv, C); await begin(a, b); b.drop(); await a.until('pause', (p) => p.room.paused); const phone = await new Player(srv, C, code).connect(); await phone.until('seat', (p) => p.room?.you === 1 && p.room.seats[1].char === 'sarah'); await a.until('resumed', (p) => !p.room.paused); a.close(); phone.close();
    }],
    ['the game survives both players leaving, and a new host is chosen', async () => {
      const { a, b } = await pair(srv, C); await begin(a, b); a.drop(); await b.until('host moves', (p) => p.room.host === 1); b.drop(); await sleep(700); await b.connect(); await b.until('waiting', (p) => p.room.stage === 'level' && p.room.paused?.why === 'disconnect'); await a.connect(); await a.until('playing', (p) => p.room.stage === 'level' && !p.room.paused); a.close(); b.close();
    }],
    ['opening the game twice replaces the old window', async () => { const { a, b, code } = await pair(srv, C); const again = await new Player(srv, C, code, a.token).connect(); await a.until('replaced', (p) => p.closed === 4001); await again.until('seat', (p) => p.room?.you === 0); again.close(); b.close(); }],
    ['leaving frees the seat and returns the partner to the room', async () => { const { a, b } = await pair(srv, C); await begin(a, b); a.send({ t: 'leave' }); await b.until('lobby', (p) => p.room.stage === 'lobby' && !p.room.seats[0] && p.room.host === 1); assert.ok(b.toasts.some((t) => /left/.test(t))); b.close(); }],
  ]);

  if (!srv.remote) {
    console.log('Limits');
    bad += await runCases([['guessing is slowed down', async () => { const codes = []; for (let i = 0; i < 16; i++) codes.push((await login(srv, 'guess' + i)).status); assert.ok(codes.includes(429), codes.join()); }]]);
  }
} finally { srv.stop(); }
console.log(bad ? `\n${bad} failed` : '\nAll integration tests passed');
process.exit(bad ? 1 : 0);
