import { HEROES, TICK_MS, other, type GameEvent, type Hero, type WorldState } from '../../shared/types.ts';
import { World, clone } from '../../shared/world.ts';
import { getLevel } from '../../shared/levels/index.ts';
import { applyPatch, type ServerMsg } from '../../shared/protocol.ts';
import type { Net } from './net.ts';

type Snap = Extract<ServerMsg, { t: 'snap' }>;
type V = { x: number; y: number };
/** The server decides these; showing a wrong guess would be confusing. */
const SERVER_ONLY = new Set(['die', 'gameover', 'hurt', 'checkpoint', 'exit', 'bossko', 'bosspoof', 'arena', 'arenaclear', 'respawn', 'splash', 'life', 'rage1', 'rage2', 'doom', 'doomblast', 'friendblast', 'shieldpop', 'ooze', 'oozeend', 'plates']);
/** A hero's own actions: predicted for me, taken from the server for my partner. */
const ACTIONS = new Set(['jump', 'djump', 'land', 'swing', 'spark', 'charge', 'bridge', 'spring', 'emote', 'stomp']);

/**
 * Client-side prediction. The same simulation runs here a few ticks ahead of the server. Every
 * snapshot rewinds to the server's truth and replays the inputs it has not seen yet, and any
 * difference is blended away so corrections are not visible.
 */
export class Game {
  world: World; me: Hero; level: number; epoch = -1; alpha = 0; running = false;
  private base: WorldState | null = null; private hist = new Map<number, number>(); private out: number[] = []; private outFrom = 0;
  private acc = 0; private catchup = 0; private ahead: number[] = []; private prev = new Map<string, V>(); private off = new Map<string, V>(); private heard = new Map<string, number>();
  onEvent: (e: GameEvent) => void = () => {}; onFull: () => void = () => {};
  net: Net; sample: () => number;
  constructor(level: number, me: Hero, net: Net, sample: () => number) { this.level = level; this.me = me; this.net = net; this.sample = sample; this.world = new World(getLevel(level)); this.remember(); }

  private each(f: (id: string, v: V) => void) { const s = this.world.s; for (const h of HEROES) f(h, s.p[h]); for (const k in s.e) f(k, s.e[k]); for (const k in s.s) f(k, s.s[k]); }
  private remember() { this.prev.clear(); this.each((id, v) => this.prev.set(id, { x: v.x, y: v.y })); }
  /** Smoothed on-screen position. */
  pos(id: string, v: V): V {
    const p = this.prev.get(id), o = this.off.get(id); let x = v.x, y = v.y;
    if (p && Math.abs(p.x - v.x) < 60 && Math.abs(p.y - v.y) < 60) { x = p.x + (v.x - p.x) * this.alpha; y = p.y + (v.y - p.y) * this.alpha; }
    return o ? { x: x + o.x, y: y + o.y } : { x, y };
  }

  snap(m: Snap) {
    if (m.full) this.base = m.full; else if (this.base && m.d && m.e === this.epoch) applyPatch(this.base, m.k, m.d); else return;
    const seat = this.seat, a = m.a[seat]; this.ahead.push(a); if (this.ahead.length > 14) this.ahead.shift();
    if (m.e !== this.epoch) {
      // New level, retry or resume: start clean and run ahead by the time inputs need to arrive.
      this.epoch = m.e; this.hist.clear(); this.out = []; this.ahead = []; this.off.clear(); this.world.s = clone(this.base!); this.acc = 0; this.remember();
      this.catchup = Math.min(40, Math.round(this.net.rtt / TICK_MS) + 5); this.onFull();
    } else {
      const now = this.world.s.t, old = new Map<string, V>(); this.each((id, v) => old.set(id, this.pos(id, v)));
      this.world.s = clone(this.base!);
      for (let t = this.base!.t + 1; t <= now; t++) { if (t === now) this.remember(); this.one(this.hist.get(t) ?? 0); }
      if (now <= this.base!.t) this.remember();
      this.world.events = [];
      this.off.clear();
      this.each((id, v) => { const o = old.get(id); if (!o) return; const n = this.pos(id, v), x = o.x - n.x, y = o.y - n.y, d = Math.abs(x) + Math.abs(y); if (d > 0.4 && d < 170) this.off.set(id, { x, y }); });
      for (const t of this.hist.keys()) if (t <= this.base!.t) this.hist.delete(t);
    }
    if (m.ev) for (const e of m.ev) this.hear(e, true);
  }
  seat: 0 | 1 = 0;

  private hear(e: GameEvent, server: boolean) {
    if (ACTIONS.has(e.k)) { if (server === (e.who !== this.me)) this.onEvent(e); return; }
    if (SERVER_ONLY.has(e.k)) { if (server) this.onEvent(e); return; }
    const k = e.k + e.id, now = performance.now(), last = this.heard.get(k); this.heard.set(k, server ? -1e9 : now);
    if (!server && last !== undefined && now - last < 250) return;
    if (server && last !== undefined && now - last < 700) return; // already shown when it was predicted
    this.onEvent(e); if (this.heard.size > 400) this.heard.clear();
  }
  private one(mask: number) { const m = other(this.me), r = this.world.s.p[m].pb; this.world.step(this.me === 'cian' ? { cian: mask, sarah: r } : { cian: r, sarah: mask }); this.world.s.m.scene = ''; }

  frame(dt: number) {
    const k = Math.exp(-dt * 11); for (const [id, o] of this.off) { o.x *= k; o.y *= k; if (Math.abs(o.x) + Math.abs(o.y) < 0.3) this.off.delete(id); }
    if (!this.running || !this.base) return;
    let rate = 1; if (this.ahead.length > 5) { const lo = Math.min(...this.ahead); if (lo < 2) rate = 1.05; else if (lo > 5) rate = 0.96; if (lo < -12 || lo > 30) { const want = this.base.t + Math.min(40, Math.round(this.net.rtt / TICK_MS) + 5); if (this.world.s.t < want) this.catchup = want - this.world.s.t; this.ahead = []; } }
    this.acc += Math.min(dt * 1000, 200) * rate;
    let n = Math.floor(this.acc / TICK_MS); this.acc -= n * TICK_MS; n += this.catchup; this.catchup = 0;
    while (n-- > 0) {
      if (this.world.s.t - this.base.t > 75) { this.acc = 0; break; } // the server has gone quiet; wait for it
      this.remember(); const mask = this.sample(), t = this.world.s.t + 1; this.hist.set(t, mask);
      if (!this.out.length) this.outFrom = t; this.out.push(mask);
      this.one(mask); const ev = this.world.events; this.world.events = []; for (const e of ev) this.hear(e, false);
    }
    this.alpha = this.acc / TICK_MS;
    if (this.out.length) { this.net.send({ t: 'in', e: this.epoch, k: this.outFrom, b: this.out }); this.out = []; }
  }
}
