import { DurableObject } from 'cloudflare:workers';
import { BTN_ALL, HEROES, START_LIVES, TICK_MS, other, type GameEvent, type Hero, type WorldState } from '../shared/types.ts';
import { World, clone } from '../shared/world.ts';
import { LEVEL_COUNT, getLevel } from '../shared/levels/index.ts';
import { PRE_SCENE, SCENES, lineMs } from '../shared/story.ts';
import { CLOSE, DeltaEncoder, PROTOCOL, type ClientMsg, type PauseWhy, type RoomView, type ServerMsg, type Stage } from '../shared/protocol.ts';
import type { Env } from './index.ts';

type Seat = 0 | 1;
const SEATS: Seat[] = [0, 1];
interface SeatRec { token: string; char: Hero | null; ready: boolean; /** Admin powers switched on */ fly?: boolean; god?: boolean }
interface Tag { seat?: Seat; admin?: boolean }
/** Set by the Worker on every room connection from the signed session. */
export const ADMIN_HEADER = 'X-Goose-Admin';
/** Everything that must survive the object being moved or restarted. */
interface Rec {
  code: string; host: Seat; seats: [SeatRec | null, SeatRec | null];
  stage: Stage; level: number; unlocked: number;
  /** Scene to play, and whether it interrupts a level. */ scene: string; midLevel: boolean;
  cp: WorldState | null; lives: number;
  totals: { score: number; golden: number[]; time: number; deaths: number };
}

const EXPIRE_MS = 7 * 24 * 3600 * 1000;
const LOOP_MS = 33;
const SILENT_TICKS = 15;
const MAX_AHEAD = 90;
const MSG_BUDGET = 150; // messages per second per player

export class GameRoom extends DurableObject<Env> {
  private rec: Rec | null = null;
  private world: World | null = null;
  private epoch = 1;
  private enc = new DeltaEncoder();
  private events: GameEvent[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private last = 0;
  private acc = 0;
  private inputs = [new Map<number, number>(), new Map<number, number>()];
  private held = [0, 0];
  private lastIn = [0, 0];
  private carry = [0, 0];
  private seen = [0, 0];
  private paused: { why: PauseWhy; by: Seat | null } | null = null;
  private sceneLine = 0;
  private votes = new Set<Seat>();
  private skips = new Set<Seat>();
  private cont = new Set<Seat>();
  private lineTimer: ReturnType<typeof setTimeout> | null = null;
  private resumeTimer: ReturnType<typeof setTimeout> | null = null;
  private results: RoomView['results'] | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.rec = (await ctx.storage.get<Rec>('room')) ?? null;
      const r = this.rec;
      if (!r) return;
      // Woken after a restart: pick up from the last checkpoint and wait for both players.
      this.epoch = 1 + Math.floor(Date.now() / 1000) % 1e6;
      if (r.stage === 'level') { this.restoreWorld(); this.paused = { why: 'disconnect', by: null }; }
      if (r.stage === 'scene') { if (r.midLevel) this.restoreWorld(); this.armLine(); }
      if (r.stage === 'results') this.finishResults();
      if (this.paused) this.afterPresence();
    });
  }

  // ---------------------------------------------------------------- called by the Worker
  async create(code: string): Promise<boolean> {
    if (this.rec) return false;
    this.rec = {
      code, host: 0, seats: [null, null], stage: 'lobby', level: 1, unlocked: 1, scene: '', midLevel: false, cp: null, lives: START_LIVES,
      totals: { score: 0, golden: Array(LEVEL_COUNT).fill(0), time: 0, deaths: 0 },
    };
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + EXPIRE_MS);
    return true;
  }

  info() {
    const r = this.rec;
    if (!r) return { exists: false };
    return { exists: true, online: SEATS.filter((s) => this.socket(s)).length, full: SEATS.every((s) => r.seats[s] && this.socket(s)), stage: r.stage };
  }

  async fetch(req: Request): Promise<Response> {
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ admin: req.headers.get(ADMIN_HEADER) === '1' } satisfies Tag);
    if (!this.rec) { this.send(pair[1], { t: 'err', code: 'missing', m: 'That room does not exist any more.' }); pair[1].close(CLOSE.missing, 'missing'); }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async alarm() {
    if (this.ctx.getWebSockets().length) { await this.ctx.storage.setAlarm(Date.now() + EXPIRE_MS); return; }
    this.rec = null; this.world = null;
    await this.ctx.storage.deleteAll();
  }

  // ---------------------------------------------------------------- sockets
  private tag(ws: WebSocket) { return ws.deserializeAttachment() as Tag | null; }
  private seatOf(ws: WebSocket): Seat | null { return this.tag(ws)?.seat ?? null; }
  private admin(s: Seat) { const ws = this.socket(s); return !!ws && !!this.tag(ws)?.admin; }
  /** Enough people to play: both of them, or an admin, who may play alone. */
  private enough() { return SEATS.every((s) => this.socket(s)) || SEATS.some((s) => this.admin(s)); }
  private solo() { return this.enough() && !SEATS.every((s) => this.socket(s)); }
  /** Everyone who has to agree has done so. An admin does not wait for a missing partner. */
  private agreed(v: Set<Seat>) { return v.size > 0 && SEATS.every((s) => v.has(s) || (this.solo() && !this.socket(s))); }
  /** Copies admin powers, and who is sitting out, into the simulation. */
  private powers() {
    const w = this.world, r = this.rec!;
    if (!w) return;
    const solo = this.solo(), at = (h: Hero) => SEATS.find((s) => r.seats[s]?.char === h);
    const out = (h: Hero) => { const s = at(h); return solo && (s === undefined || !this.socket(s)); };
    // Whoever is playing goes first, so a returning partner appears next to them.
    for (const h of [...HEROES].sort((a, b) => Number(out(a)) - Number(out(b)))) { const s = at(h), q = s === undefined ? null : r.seats[s]; w.power(h, { fly: !!q?.fly, god: !!q?.god, out: out(h) }); }
  }
  private socket(s: Seat): WebSocket | null {
    for (const ws of this.ctx.getWebSockets()) if (ws.readyState === WebSocket.OPEN && this.seatOf(ws) === s) return ws;
    return null;
  }
  private send(ws: WebSocket, m: ServerMsg) { try { ws.send(JSON.stringify(m)); } catch { /* the close handler deals with it */ } }
  private toast(m: string) { for (const s of SEATS) { const ws = this.socket(s); if (ws) this.send(ws, { t: 'toast', m }); } }
  private save() { return this.ctx.storage.put('room', this.rec!); }

  private budget = new WeakMap<WebSocket, { at: number; n: number }>();
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const now = Date.now(), b = this.budget.get(ws) ?? { at: now, n: 0 };
    if (now - b.at > 1000) { b.at = now; b.n = 0; }
    this.budget.set(ws, b);
    if (++b.n > MSG_BUDGET) { if (b.n > MSG_BUDGET * 4) ws.close(CLOSE.bad, 'too many messages'); return; }
    if (typeof raw !== 'string' || raw.length > 2048) return;
    let m: ClientMsg;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object' || !this.rec) return;
    if (m.t === 'ping') { const s = this.seatOf(ws); if (s !== null) this.seen[s] = now; this.send(ws, { t: 'pong', c: Number(m.c) || 0 }); return; }
    if (m.t === 'hello') { await this.hello(ws, m); return; }
    const seat = this.seatOf(ws);
    if (seat === null || !this.rec.seats[seat]) return;
    this.seen[seat] = now;
    if (m.t === 'in') this.input(seat, m); else await this.command(seat, m);
  }
  async webSocketClose(ws: WebSocket) { await this.dropped(ws); }
  async webSocketError(ws: WebSocket) { await this.dropped(ws); }

  private async dropped(ws: WebSocket) {
    const seat = this.seatOf(ws);
    ws.serializeAttachment(null);
    try { ws.close(); } catch { /* already closed */ }
    if (seat === null || !this.rec?.seats[seat] || this.socket(seat)) return;
    this.rec.seats[seat]!.ready = false;
    await this.offline();
  }

  private async offline() {
    const r = this.rec!;
    if (!SEATS.some((s) => this.socket(s))) {
      // Nobody left: stop ticking so the object can sleep.
      this.stop(); this.clearLine();
      if (r.stage === 'level') this.paused = { why: 'disconnect', by: null };
      await this.ctx.storage.setAlarm(Date.now() + EXPIRE_MS);
    } else {
      if (!this.socket(r.host)) r.host = r.host ? 0 : 1;
      if (this.solo()) {
        // An admin carries on alone, and nothing may keep waiting for the partner's vote.
        if (r.stage === 'level') this.powers();
        if (r.stage !== 'lobby') this.toast('Your partner dropped out. Carrying on without them.');
        if (r.stage === 'scene' && this.agreed(this.skips)) { await this.endScene(); return; }
        if (r.stage === 'scene' && this.agreed(this.votes)) { await this.nextLine(); return; }
        if (r.stage === 'results' && this.agreed(this.cont)) { await this.afterResults(); return; }
      } else if (r.stage === 'level') this.pause('disconnect', null);
      if (r.stage === 'scene' && !this.solo()) this.clearLine();
      if (!this.solo() && (r.stage === 'results' || r.stage === 'scene')) this.toast('Your partner lost connection. Waiting for them to come back.');
    }
    await this.save();
    this.room();
  }

  private async hello(ws: WebSocket, m: { v: number; token: string }) {
    const r = this.rec!;
    if (m.v !== PROTOCOL) { this.send(ws, { t: 'err', code: 'version', m: 'The game was updated. Reload the page.' }); return; }
    const token = String(m.token ?? '');
    if (!/^[A-Za-z0-9-]{16,64}$/.test(token)) { ws.close(CLOSE.bad, 'bad token'); return; }
    let seat = SEATS.find((s) => r.seats[s]?.token === token);
    if (seat === undefined) seat = SEATS.find((s) => !r.seats[s]);
    // A disconnected player may come back on another device with just the room code.
    if (seat === undefined) seat = SEATS.find((s) => !this.socket(s));
    if (seat === undefined) { this.send(ws, { t: 'err', code: 'full', m: 'That room already has two players.' }); ws.close(CLOSE.full, 'full'); return; }
    const old = this.socket(seat);
    if (old && old !== ws) { old.serializeAttachment(null); this.send(old, { t: 'err', code: 'replaced', m: 'You opened the game somewhere else.' }); old.close(CLOSE.replaced, 'replaced'); }
    const prev = r.seats[seat];
    const admin = !!this.tag(ws)?.admin, mate = r.seats[seat ? 0 : 1];
    let char = prev?.char ?? null;
    // Someone joining an admin's game that is already running takes the hero nobody is playing.
    if (!char && r.stage !== 'lobby') char = mate?.char ? other(mate.char) : 'cian';
    r.seats[seat] = { token, char, ready: false, ...(admin ? { fly: !!prev?.fly, god: prev?.god ?? true } : {}) };
    ws.serializeAttachment({ seat, admin } satisfies Tag);
    this.seen[seat] = Date.now();
    if (!this.socket(r.host)) r.host = seat;
    await this.save();
    this.enc.reset();
    // A partner dropping into a running game needs a fresh start for both screens.
    if (r.stage === 'level' && this.timer) this.play();
    this.afterPresence();
    this.room();
    if (this.world && r.stage !== 'lobby') this.broadcast();
  }

  /** Resumes whatever was waiting once enough players are connected. */
  private afterPresence() {
    const r = this.rec!;
    if (!this.enough()) return;
    if (r.stage === 'level' && this.paused?.why === 'disconnect') {
      this.paused = { why: 'countdown', by: null };
      if (this.resumeTimer) clearTimeout(this.resumeTimer);
      this.resumeTimer = setTimeout(() => { if (this.paused?.why === 'countdown') this.resume(); }, 3000);
    }
    if (r.stage === 'scene' && !this.lineTimer) this.armLine();
  }

  // ---------------------------------------------------------------- lobby and flow
  private async command(seat: Seat, m: ClientMsg) {
    const r = this.rec!, me = r.seats[seat]!, mate = r.seats[seat ? 0 : 1];
    switch (m.t) {
      case 'pick': {
        if (r.stage !== 'lobby') return;
        const c = m.char === null ? null : HEROES.includes(m.char) ? m.char : undefined;
        if (c === undefined) return;
        if (c && mate?.char === c) {
          // An empty chair does not reserve a hero.
          if (this.socket(seat ? 0 : 1)) { this.send(this.socket(seat)!, { t: 'toast', m: `${c === 'cian' ? 'Cian' : 'Sarah'} is already taken.` }); this.room(); return; }
          mate.char = null;
        }
        me.char = c; me.ready = false; break;
      }
      case 'ready': if (r.stage !== 'lobby' || !me.char) return; me.ready = m.on === true; break;
      case 'start': {
        if (r.stage !== 'lobby' || seat !== r.host) return;
        const boss = this.admin(seat);
        // An admin may start alone, but never over the head of a partner who is here and not ready.
        if (!me.char || !SEATS.every((s) => (this.socket(s) ? r.seats[s]?.char && (r.seats[s]?.ready || (boss && s === seat)) : boss))) return;
        const lv = Number.isInteger(m.level) ? Math.max(1, Math.min(boss ? LEVEL_COUNT : r.unlocked, m.level)) : 1;
        if (lv === 1) r.totals = { score: 0, golden: Array(LEVEL_COUNT).fill(0), time: 0, deaths: 0 };
        r.lives = START_LIVES;
        await this.enterLevel(lv); return;
      }
      case 'next': if (r.stage === 'scene') { this.votes.add(seat); if (this.agreed(this.votes)) await this.nextLine(); else this.room(); } return;
      case 'skip': if (r.stage === 'scene') { this.skips.add(seat); if (this.agreed(this.skips)) await this.endScene(); else this.room(); } return;
      case 'cont': if (r.stage === 'results' || r.stage === 'victory') { this.cont.add(seat); if (this.agreed(this.cont)) await this.afterResults(); else { if (this.results) this.results.cont = this.bits(this.cont); this.room(); } } return;
      case 'pause': if (r.stage === 'level' && !this.paused) this.pause(m.why === 'away' ? 'away' : 'menu', seat); return;
      case 'resume': if (this.paused && (this.paused.why === 'menu' || this.paused.why === 'away')) this.resume(); return;
      case 'warp': {
        if (r.stage !== 'level' || !this.world || !me.char) return;
        if (this.world.warp(me.char)) { if (this.paused?.why === 'menu') this.resume(); } else { const ws = this.socket(seat); if (ws) this.send(ws, { t: 'toast', m: 'You cannot warp in the middle of a fight.' }); }
        return;
      }
      case 'retry': if (r.stage === 'gameover') { r.stage = 'level'; r.lives = START_LIVES; this.restoreWorld(); await this.save(); this.play(); } return;
      case 'lobby': if (r.stage !== 'lobby') await this.toLobby(); return;
      case 'leave': {
        r.seats[seat] = null;
        const ws = this.socket(seat);
        if (ws) { ws.serializeAttachment(null); ws.close(CLOSE.left, 'left'); }
        if (r.host === seat) r.host = seat ? 0 : 1;
        if (r.stage !== 'lobby' && this.solo()) { await this.offline(); return; }
        if (r.stage !== 'lobby') await this.toLobby();
        this.toast('Your partner left the room.');
        if (!SEATS.some((s) => this.socket(s))) await this.offline(); else { await this.save(); this.room(); }
        return;
      }
      case 'admin': {
        if (!this.admin(seat) || r.stage === 'lobby') return;
        if (m.do === 'fly' || m.do === 'god') {
          if (r.stage !== 'level') return;
          me[m.do] = !me[m.do]; this.powers();
          if (this.paused) this.broadcast();
          break;
        }
        const lv = m.do === 'skip' ? r.level + 1 : m.do === 'level' && Number.isInteger(m.level) ? m.level : 0;
        if (lv < 1 || (m.do === 'level' && lv > LEVEL_COUNT) || r.stage === 'victory' || r.scene === 'ending' && r.stage === 'scene') return;
        this.clearLine(); this.paused = null; this.over = 0; r.lives = START_LIVES;
        if (lv > LEVEL_COUNT) { this.results = null; r.cp = null; await this.playScene('ending', false); } else await this.enterLevel(lv);
        return;
      }
      default: return;
    }
    await this.save();
    this.room();
  }

  private async toLobby() {
    const r = this.rec!;
    this.stop(); this.clearLine(); this.paused = null; this.world = null; this.results = null;
    r.stage = 'lobby'; r.cp = null; r.scene = ''; r.midLevel = false;
    for (const s of SEATS) if (r.seats[s]) r.seats[s]!.ready = false;
    await this.save(); this.room();
  }

  private async enterLevel(lv: number) {
    const r = this.rec!;
    r.level = lv; r.cp = null; this.results = null; this.world = null;
    await this.playScene(PRE_SCENE[lv], false);
  }

  private async playScene(id: string, midLevel: boolean) {
    const r = this.rec!;
    this.stop();
    r.stage = 'scene'; r.scene = id; r.midLevel = midLevel;
    this.sceneLine = 0; this.votes.clear(); this.skips.clear();
    await this.save(); this.armLine(); this.room();
  }
  private clearLine() { if (this.lineTimer) clearTimeout(this.lineTimer); this.lineTimer = null; }
  private armLine() {
    this.clearLine();
    const line = SCENES[this.rec!.scene]?.lines[this.sceneLine];
    if (line && SEATS.some((s) => this.socket(s))) this.lineTimer = setTimeout(() => { this.lineTimer = null; void this.nextLine(); }, lineMs(line.text));
  }
  private async nextLine() {
    if (this.rec?.stage !== 'scene') return;
    this.votes.clear(); this.sceneLine++;
    if (this.sceneLine >= SCENES[this.rec.scene].lines.length) { await this.endScene(); return; }
    this.armLine(); this.room();
  }
  private async endScene() {
    const r = this.rec!;
    this.clearLine();
    if (r.scene === 'ending') { r.stage = 'victory'; this.cont.clear(); await this.save(); this.room(); return; }
    r.stage = 'level';
    if (!r.midLevel || !this.world) {
      if (r.cp) this.restoreWorld();
      else { this.world = new World(getLevel(r.level)); this.world.s.m.lives = r.lives; }
    }
    r.midLevel = false;
    await this.save();
    if (this.enough()) this.play(); else { this.paused = { why: 'disconnect', by: null }; this.room(); }
  }

  private restoreWorld() {
    const r = this.rec!;
    this.world = new World(getLevel(r.level), r.cp ? clone(r.cp) : undefined);
    const s = this.world.s;
    s.m.over = 0; s.m.done = 0; s.m.scene = ''; s.m.lives = r.cp ? Math.max(START_LIVES, s.m.lives) : START_LIVES; s.s = {}; s.b = {};
    if (r.cp) for (const h of HEROES) this.world.respawn(h);
    this.world.events = [];
  }

  private finishResults() {
    const r = this.rec!;
    this.cont.clear();
    if (!this.world && r.cp) this.world = new World(getLevel(r.level), clone(r.cp));
    if (this.world) this.results = { ...this.world.stats(), cont: 0 };
  }

  private async levelDone() {
    const r = this.rec!, w = this.world!;
    this.stop();
    const st = w.stats();
    r.totals.score += st.score; r.totals.time += st.time; r.totals.deaths += st.deaths;
    r.totals.golden[r.level - 1] = Math.max(r.totals.golden[r.level - 1], st.golden);
    r.lives = Math.max(START_LIVES, w.s.m.lives);
    r.unlocked = Math.min(LEVEL_COUNT, Math.max(r.unlocked, r.level + 1));
    r.cp = clone(w.s);
    if (r.level === LEVEL_COUNT) { await this.playScene('ending', false); return; }
    r.stage = 'results'; this.finishResults();
    await this.save(); this.room();
  }
  private async afterResults() {
    const r = this.rec!;
    if (r.stage === 'victory') { await this.toLobby(); return; }
    await this.enterLevel(r.level + 1);
  }

  // ---------------------------------------------------------------- simulation loop
  private play() {
    this.powers();
    this.paused = null; this.epoch++; this.enc.reset(); this.events = [];
    for (const s of SEATS) { this.inputs[s].clear(); this.held[s] = 0; this.carry[s] = 0; this.lastIn[s] = this.world!.s.t; }
    this.last = Date.now(); this.acc = 0;
    if (!this.timer) this.timer = setInterval(() => this.loop(), LOOP_MS);
    this.room(); this.broadcast();
  }
  private stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }
  private pause(why: PauseWhy, by: Seat | null) { this.stop(); this.paused = { why, by }; this.room(); this.broadcast(); }
  private resume() {
    if (!this.world || this.rec!.stage !== 'level') return;
    if (!this.enough()) { this.paused = { why: 'disconnect', by: null }; this.room(); return; }
    this.play();
  }

  /** Clients send only button states tagged with the tick they are for. Everything else is decided here. */
  private input(seat: Seat, m: { e: number; k: number; b: number[] }) {
    if (!this.timer || !this.world || m.e !== this.epoch || !Array.isArray(m.b) || m.b.length > 60 || !Number.isInteger(m.k)) return;
    const now = this.world.s.t;
    for (let i = 0; i < m.b.length; i++) {
      const tick = m.k + i, v = m.b[i];
      if (!Number.isInteger(v) || v < 0 || v > BTN_ALL || tick > now + MAX_AHEAD) continue;
      const mask = v;
      if (tick <= now) { this.carry[seat] |= mask & ~this.held[seat]; if (tick > this.lastIn[seat]) this.held[seat] = mask; }
      else this.inputs[seat].set(tick, mask);
      if (tick > this.lastIn[seat]) this.lastIn[seat] = tick;
    }
  }

  private loop() {
    const w = this.world;
    if (!w || !this.timer) return;
    const now = Date.now();
    this.acc += Math.min(250, now - this.last); this.last = now;
    const line: Partial<Record<Hero, number>> = {};
    let stepped = false, save = false;
    while (this.acc >= TICK_MS) {
      this.acc -= TICK_MS; stepped = true;
      const t = w.s.t + 1;
      for (const s of SEATS) {
        const char = this.rec!.seats[s]?.char;
        const q = this.inputs[s];
        let v = q.get(t);
        if (v === undefined) v = t - this.lastIn[s] > SILENT_TICKS ? 0 : this.held[s]; else { this.held[s] = v; q.delete(t); }
        v |= this.carry[s]; this.carry[s] = 0;
        if (char) line[char] = v;
      }
      w.step({ cian: line.cian ?? 0, sarah: line.sarah ?? 0 });
      for (const e of w.events) { this.events.push(e); if (e.k === 'checkpoint' || e.k === 'arenaclear' || e.k === 'oozeend' || e.k === 'rescue') save = true; }
      w.events = [];
      if (w.s.m.scene) break;
    }
    if (!stepped) return;
    if (save) { const cp = clone(w.s); cp.m.scene = ''; this.rec!.cp = cp; void this.save(); }
    this.broadcast();
    if (w.s.m.scene) { const id = w.s.m.scene; w.s.m.scene = ''; void this.playScene(id, true); return; }
    if (w.s.m.over && w.s.t - w.s.m.over > 0) {
      this.over = (this.over || now);
      if (now - this.over > 1500) { this.over = 0; this.stop(); this.rec!.stage = 'gameover'; void this.save(); this.room(); return; }
    }
    if (w.s.m.done && w.s.t - w.s.m.done > 130) { void this.levelDone(); return; }
    for (const s of SEATS) if (now - this.seen[s] > 9000) { const ws = this.socket(s); if (ws) { void this.dropped(ws); return; } }
  }
  private over = 0;

  private broadcast() {
    if (!this.world) return;
    const { full, d } = this.enc.encode(this.world.s);
    const t = this.world.s.t;
    const m = JSON.stringify({ t: 'snap', e: this.epoch, k: t, full, d, ev: this.events.length ? this.events : undefined, a: [this.lastIn[0] - t, this.lastIn[1] - t] } satisfies ServerMsg);
    this.events = [];
    for (const s of SEATS) { const ws = this.socket(s); if (ws) try { ws.send(m); } catch { /* closing */ } }
  }

  private bits(s: Set<Seat>) { return (s.has(0) ? 1 : 0) | (s.has(1) ? 2 : 0); }
  private room() {
    const r = this.rec;
    if (!r) return;
    const view = (s: Seat) => { const q = r.seats[s]; return q ? { char: q.char, ready: q.ready, online: !!this.socket(s) } : null; };
    for (const you of SEATS) {
      const ws = this.socket(you);
      if (!ws) continue;
      this.send(ws, { t: 'room', r: {
        code: r.code, you, host: r.host, seats: [view(0), view(1)], stage: r.stage, level: r.level, unlocked: this.admin(you) ? LEVEL_COUNT : r.unlocked, admin: this.admin(you), solo: this.solo(),
        scene: r.stage === 'scene' ? { id: r.scene, line: this.sceneLine, votes: this.bits(this.votes), skips: this.bits(this.skips) } : undefined,
        paused: r.stage === 'level' && this.paused ? this.paused : undefined,
        results: r.stage === 'results' && this.results ? this.results : undefined, totals: r.totals,
      } });
    }
  }
}
