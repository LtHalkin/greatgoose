/** A headless player that speaks the real protocol over a real WebSocket. */
import WebSocket from 'ws';
import { randomUUID } from 'node:crypto';
import { applyPatch, PROTOCOL } from '../../shared/protocol.ts';

export async function login(srv, passcode = srv.passcode) {
  const r = await fetch(srv.base + '/login', { method: 'POST', redirect: 'manual', headers: { Origin: srv.base }, body: new URLSearchParams({ passcode, next: '/' }) });
  return { status: r.status, cookie: (r.headers.get('set-cookie') ?? '').split(';')[0], header: r.headers.get('set-cookie') ?? '', body: await r.text() };
}
/** Asks for admin powers with an existing session. */
export async function becomeAdmin(srv, cookie, passcode = srv.admin, headers = {}) {
  const r = await fetch(srv.base + '/api/admin', { method: 'POST', headers: { Cookie: cookie, Origin: srv.base, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ on: true, passcode }) });
  return { status: r.status, cookie: (r.headers.get('set-cookie') ?? '').split(';')[0], body: await r.json() };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Player {
  room = null; state = null; epoch = -1; ahead = 0; toasts = []; errors = []; events = []; closed = null; snaps = 0; onSnap = null; bytes = 0;
  constructor(srv, cookie, code, token = randomUUID()) { Object.assign(this, { srv, cookie, code, token }); }
  async connect(headers = {}) {
    this.closed = null;
    const ws = new WebSocket(`${this.srv.base.replace(/^http/, 'ws')}/api/rooms/${this.code}/ws`, { headers: { Cookie: this.cookie, Origin: this.srv.base, ...headers } });
    this.ws = ws;
    ws.on('close', (c) => { if (ws === this.ws) this.closed = c; });
    ws.on('message', (d) => { if (ws === this.ws) this.take(JSON.parse(d.toString()), d.length); });
    await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); ws.on('unexpected-response', (_q, r) => no(new Error('HTTP ' + r.statusCode))); });
    ws.on('error', () => {});
    this.pinger = setInterval(() => this.send({ t: 'ping', c: 1 }), 2000); this.pinger.unref();
    this.send({ t: 'hello', v: PROTOCOL, token: this.token });
    return this;
  }
  take(m, n) {
    if (m.t === 'room') this.room = m.r; else if (m.t === 'toast') this.toasts.push(m.m); else if (m.t === 'err') this.errors.push(m.code);
    else if (m.t === 'snap') {
      if (m.full) { this.state = m.full; this.epoch = m.e; } else if (this.state && m.e === this.epoch) applyPatch(this.state, m.k, m.d); else return;
      this.snaps++; this.bytes += n; this.ahead = m.a[this.room.you]; for (const e of m.ev ?? []) this.events.push(e.k); this.onSnap?.();
    }
  }
  send(m) { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  /** Hold these buttons for the next n ticks. */
  hold(mask, n) { this.send({ t: 'in', e: this.epoch, k: this.state.t + 4, b: Array(n).fill(mask) }); }
  async until(what, fn, ms = 8000) { const end = Date.now() + ms; while (!fn(this)) { if (Date.now() > end) throw new Error(`timed out waiting for ${what}; stage ${this.room?.stage}, paused ${JSON.stringify(this.room?.paused)}, closed ${this.closed}, errors ${this.errors}`); await sleep(15); } return this; }
  drop() { clearInterval(this.pinger); this.ws.terminate(); }
  close() { clearInterval(this.pinger); this.ws?.close(); }
}

export async function newRoom(srv, cookie) { const r = await fetch(srv.base + '/api/rooms', { method: 'POST', headers: { Cookie: cookie, Origin: srv.base } }); if (!r.ok) throw new Error('create room: HTTP ' + r.status); return (await r.json()).code; }
/** Two connected players who have picked Cian and Sarah. */
export async function pair(srv, cookie) {
  const code = await newRoom(srv, cookie), a = await new Player(srv, cookie, code).connect(); await a.until('lobby', (p) => p.room);
  const b = await new Player(srv, cookie, code).connect(); await b.until('lobby', (p) => p.room);
  a.send({ t: 'pick', char: 'cian' }); b.send({ t: 'pick', char: 'sarah' }); await a.until('both heroes', (p) => p.room.seats[0]?.char === 'cian' && p.room.seats[1]?.char === 'sarah');
  return { code, a, b };
}
export async function begin(a, b, level = 1) {
  a.send({ t: 'ready', on: true }); b.send({ t: 'ready', on: true }); await a.until('ready', (p) => p.room.seats.every((s) => s?.ready));
  a.send({ t: 'start', level }); await skip(a, b); await b.until('snapshot', (p) => p.state && p.room.stage === 'level');
}
export async function skip(a, b) { await a.until('scene', (p) => p.room.stage === 'scene'); a.send({ t: 'skip' }); b.send({ t: 'skip' }); const id = a.room.scene.id; await a.until('scene to end', (p) => p.room.stage !== 'scene' || p.room.scene.id !== id); }
