import { CLOSE, PROTOCOL, type ClientMsg, type ServerMsg } from '../../shared/protocol.ts';

/** One room connection with automatic reconnection. The token identifies this player's seat. */
export class Net {
  private ws: WebSocket | null = null; private tries = 0; private timer = 0; private ping = 0; private closed = false; private lastSeen = 0;
  rtt = 80; onMsg: (m: ServerMsg) => void = () => {}; onState: (s: 'open' | 'retry' | 'dead', why?: string) => void = () => {};
  code: string; token: string;
  constructor(code: string, token: string) { this.code = code; this.token = token; }
  connect() {
    clearTimeout(this.timer);
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/rooms/${this.code}/ws`); this.ws = ws; this.lastSeen = performance.now();
    ws.onopen = () => { this.send({ t: 'hello', v: PROTOCOL, token: this.token }); clearInterval(this.ping); this.ping = window.setInterval(() => { if (performance.now() - this.lastSeen > 8000) { ws.close(); this.lost(ws); return; } this.send({ t: 'ping', c: Math.round(performance.now()) }); }, 1500); this.send({ t: 'ping', c: Math.round(performance.now()) }); };
    ws.onmessage = (e) => { if (ws !== this.ws) return; this.lastSeen = performance.now(); const m = JSON.parse(e.data) as ServerMsg; if (m.t === 'pong') { const r = performance.now() - m.c; this.rtt = this.rtt * 0.8 + r * 0.2; return; } if (m.t === 'room' && this.tries >= 0) { this.tries = 0; this.onState('open'); } if (m.t === 'err') { this.closed = true; this.onState('dead', m.m); } this.onMsg(m); };
    ws.onclose = (e) => { if (ws !== this.ws) return; if ([CLOSE.missing, CLOSE.full, CLOSE.replaced, CLOSE.left, CLOSE.bad].includes(e.code as 4000)) this.closed = true; this.lost(ws); };
  }
  private lost(ws: WebSocket) {
    if (ws !== this.ws) return; this.ws = null; clearInterval(this.ping); if (this.closed) return;
    this.tries++; this.onState('retry');
    if (this.tries > 1) void fetch(`/api/rooms/${this.code}`).then((r) => { if (r.status === 401) location.reload(); else if (r.status === 404) { this.closed = true; clearTimeout(this.timer); this.onState('dead', 'That room does not exist any more.'); } }).catch(() => {});
    this.timer = window.setTimeout(() => this.connect(), Math.min(5000, 300 * 1.7 ** this.tries));
  }
  send(m: ClientMsg) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  /** Used by tests to simulate a dropped connection. */
  drop() { this.ws?.close(); }
  leave() { this.closed = true; this.send({ t: 'leave' }); clearTimeout(this.timer); clearInterval(this.ping); const w = this.ws; this.ws = null; setTimeout(() => w?.close(), 150); }
}
