import {
  BTN, FOREVER, HEROES, MAX_HP, START_LIVES, T_PLAT, T_SOLID, T_SPIKE, TILE, other,
  type ArenaDef, type Enemy, type EnemyKind, type GameEvent, type Hero, type LevelDef, type LevelStats,
  type Player, type PowerKind, type Rect, type Shot, type WorldState,
} from './types.ts';
import {
  ACC, AIR_ACC, AIR_FRICTION, BRIDGE_CD, BRIDGE_CHARGES, BRIDGE_LIFE, BRIDGE_W, CHARGE_CD, CHARGE_SPEED, CHARGE_TICKS,
  CUT_GRAV, FALL_GRAV, FLY, FRICTION, GRAV, JUMP, MAX_FALL, PLAYER_H, PLAYER_HW, RUN,
  moveBody, moverPos, overlap, r2, tileAt, type MoveResult, type Plat,
} from './physics.ts';
import { stepBoss, bossDefend, bossTouch, isBoss } from './boss.ts';

export const ENEMY: Record<EnemyKind, { hw: number; h: number; hp: number; score: number; fly?: boolean; arm?: number }> = {
  mud: { hw: 22, h: 36, hp: 2, score: 50 },
  buzz: { hw: 20, h: 34, hp: 1, score: 60, fly: true },
  spit: { hw: 22, h: 52, hp: 3, score: 80 },
  shell: { hw: 28, h: 42, hp: 3, score: 100, arm: 2 },
  wisp: { hw: 20, h: 42, hp: 2, score: 90, fly: true },
  frog: { hw: 20, h: 34, hp: 2, score: 60 },
  clank: { hw: 62, h: 88, hp: 44, score: 2000, arm: 3 },
  fredo: { hw: 62, h: 150, hp: 150, score: 5000, arm: 3 },
};

export type DamageSrc = 'oar' | 'charge' | 'spark' | 'stomp' | 'reflect' | 'egg';

/** Fast deep clone for plain JSON state. */
export function clone<T>(v: T): T {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(clone) as T;
  const o: Record<string, unknown> = {};
  for (const k in v) { const x = v[k]; o[k] = typeof x === 'object' && x !== null ? clone(x) : x; }
  return o as T;
}

const newPlayer = (x: number, y: number): Player => ({
  x, y, vx: 0, vy: 0, f: 1, g: 1, hp: MAX_HP, inv: 0, coy: 0, jb: 0, pb: 0, atk: 0, acd: 0, sp: 0, scd: 0, sc: BRIDGE_CHARGES,
  ride: '', drop: 0, dead: 0, sh: 0, fea: 0, dj: 0, egg: 0, emo: 0, hurt: 0, sx: x, sy: y, coins: 0, ko: 0, bo: 0, fly: 0, god: 0, out: 0,
});

export class World {
  level: LevelDef;
  s: WorldState;
  events: GameEvent[] = [];
  /** Solid dynamic rectangles and one-way platforms for the current tick. */
  solids: Rect[] = [];
  plats: Plat[] = [];
  private enemyDefs: Map<string, LevelDef['enemies'][number]>;

  constructor(level: LevelDef, state?: WorldState) {
    this.level = level;
    this.enemyDefs = new Map(level.enemies.map((e) => [e.id, e]));
    this.s = state ?? this.initial();
  }

  private initial(): WorldState {
    const { start, enemies, seed } = this.level;
    const s: WorldState = {
      t: 0, rng: seed, n: 1,
      p: { cian: newPlayer(start.x, start.y), sarah: newPlayer(start.x + 70, start.y) },
      e: {}, s: {}, b: {}, dr: {}, sig: {}, th: {}, got: {},
      m: { lives: START_LIVES, score: 0, golden: 0, cp: '', ooze: 0, arena: '', wave: 0, over: 0, done: 0, boss: '', kills: 0, deaths: 0, scene: '' },
    };
    for (const d of enemies) s.e[d.id] = this.makeEnemy(d.k, d.x, d.y, d.f);
    return s;
  }

  makeEnemy(k: EnemyKind, x: number, y: number, f: 1 | -1 = -1): Enemy {
    const d = ENEMY[k];
    const e: Enemy = { k, x, y, vx: 0, vy: 0, f, hp: d.hp, arm: d.arm ?? 0, fl: 0, st: 'idle', tm: 0, hx: x, hy: y };
    if (isBoss(k)) { e.ph = 1; e.pr = []; e.tx = x; e.ch = 0; e.n = 0; e.mx = d.hp; }
    return e;
  }

  // ---------------------------------------------------------------- helpers
  ev(k: string, x: number, y: number, id: string, n?: number, who?: Hero) { this.events.push({ k, x: Math.round(x), y: Math.round(y), id, n, who }); }
  rand(): number {
    let a = (this.s.rng = (this.s.rng + 0x6d2b79f5) | 0);
    a = Math.imul(a ^ (a >>> 15), 1 | a);
    a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }
  on(ch: string) { return (this.s.sig[ch] ?? -1) >= this.s.t; }
  /** True when this hero's partner is sitting out, so one player must be able to do both jobs. */
  solo(h: Hero) { return !!this.s.p[other(h)].out; }
  /** Every hero who is taking part. */
  private both(f: (h: Hero) => boolean) { return HEROES.every((h) => this.s.p[h].out || f(h)); }
  alive(h: Hero) { return this.s.p[h].dead === 0; }
  nearest(x: number, y: number): Player | null {
    let best: Player | null = null, bd = Infinity;
    for (const h of HEROES) {
      const p = this.s.p[h];
      if (p.dead) continue;
      const d = Math.abs(p.x - x) + Math.abs(p.y - y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  shoot(k: Shot['k'], x: number, y: number, vx: number, vy: number, l: number) { this.s.s['s' + this.s.n++] = { k, x: r2(x), y: r2(y), vx: r2(vx), vy: r2(vy), l }; }
  spawnDrop(k: PowerKind, x: number, y: number) { this.s.dr['d' + this.s.n++] = { k, x: r2(x), y: r2(y), vy: -6, l: 900 }; }
  arena(): ArenaDef | undefined { return this.s.m.arena ? this.level.arenas.find((a) => a.id === this.s.m.arena) : undefined; }
  moverTicks(id: string, ch?: string) { return ch ? this.s.th[id] ?? 0 : this.s.t; }
  gateRect(g: Rect & { id: string }): Rect | null {
    const o = this.s.th[g.id] ?? 0; // 0 closed .. 40 open
    if (o >= 38) return null;
    return { x: g.x, y: g.y, w: g.w, h: g.h * (1 - o / 40) };
  }

  /** Dynamic collision geometry for tick t (after moverTicks advanced). */
  rebuild() {
    const { level: l, s } = this;
    this.solids = [];
    this.plats = [];
    for (const c of l.cracks) if (!s.th[c.id]) this.solids.push(c);
    for (const g of l.gates) { const r = this.gateRect(g); if (r) this.solids.push(r); }
    const a = this.arena();
    if (a) this.solids.push({ x: a.x0 - TILE, y: a.floor - 16 * TILE, w: TILE, h: 16 * TILE }, { x: a.x1, y: a.floor - 16 * TILE, w: TILE, h: 16 * TILE });
    for (const m of l.movers) {
      const on = !m.ch || this.on(m.ch);
      const tk = this.moverTicks(m.id, m.ch);
      const c = moverPos(m, tk), p = on ? moverPos(m, tk - 1) : c;
      this.plats.push({ id: m.id, x: c.x, y: c.y, w: m.w, px: p.x, py: p.y });
    }
    for (const c of l.crumbles) if ((s.th[c.id] ?? 0) < 34) this.plats.push({ id: c.id, x: c.x, y: c.y, w: c.w, px: c.x, py: c.y });
    for (const id in s.b) { const b = s.b[id]; this.plats.push({ id, x: b.x - BRIDGE_W / 2, y: b.y, w: BRIDGE_W, px: b.x - BRIDGE_W / 2, py: b.y }); }
  }

  // ---------------------------------------------------------------- main step
  step(input: Record<Hero, number>) {
    const s = this.s;
    if (s.m.done && s.t > s.m.done + 600) return;
    s.t++;
    for (const m of this.level.movers) if (m.ch && this.on(m.ch)) s.th[m.id] = (s.th[m.id] ?? 0) + 1;
    this.stepGates();
    this.rebuild();
    for (const h of HEROES) this.stepPlayer(h, input[h] | 0);
    this.stepBridges();
    this.stepShots();
    this.stepEnemies();
    this.stepPuzzles();
    this.stepPickups();
    this.stepTriggers();
    this.stepArena();
    this.stepOoze();
    this.stepExit();
  }

  private stepGates() {
    const { s } = this;
    for (const g of this.level.gates) {
      const all = g.chs.every((c) => this.on(c));
      if (all && g.latch) s.sig['L' + g.id] = FOREVER;
      const want = all || this.on('L' + g.id);
      const cur = s.th[g.id] ?? 0;
      if (want && cur < 40) {
        if (cur === 0) this.ev('gate', g.x + g.w / 2, g.y + g.h, g.id);
        s.th[g.id] = Math.min(40, cur + 2);
      } else if (!want && cur > 0) {
        const blocked = HEROES.some((h) => { const p = s.p[h]; return p.x + PLAYER_HW + 4 > g.x && p.x - PLAYER_HW - 4 < g.x + g.w && p.y > g.y && p.y - PLAYER_H < g.y + g.h; });
        if (!blocked) s.th[g.id] = Math.max(0, cur - 2);
      }
    }
  }

  // ---------------------------------------------------------------- players
  private stepPlayer(h: Hero, mask: number) {
    const { s, level: l } = this;
    const p = s.p[h];
    if (p.out) return;
    const pressed = mask & ~p.pb;
    p.pb = mask;
    if (p.dead > 0) {
      if (!s.m.over && --p.dead === 0) this.respawn(h);
      return;
    }
    if (s.m.done) mask &= 0;
    for (const k of ['inv', 'acd', 'scd', 'drop', 'fea', 'egg', 'emo', 'hurt', 'jb', 'atk'] as const) if (p[k] > 0) p[k]--;
    if (p.coy > 0) p.coy--;

    // carried by a platform
    if (p.ride) {
      const pl = this.plats.find((q) => q.id === p.ride);
      if (pl) {
        const dx = pl.x - pl.px;
        if (dx) { const b = { x: p.x, y: p.y - 1, vx: dx, vy: 0 }; moveBody(l, b, PLAYER_HW, PLAYER_H, this.solids, [], true); p.x = b.x; }
        p.y = pl.y;
      }
    }

    const stun = p.hurt > 10;
    const speed = RUN * (p.egg > 0 ? 1.25 : 1);
    let dir = 0;
    if (!stun) dir = (mask & BTN.R ? 1 : 0) - (mask & BTN.L ? 1 : 0);
    if (dir && p.sp === 0 && !(h === 'cian' && p.atk > 6)) p.f = dir as 1 | -1;

    // special
    if (pressed & BTN.S && !stun && p.scd === 0 && !s.m.done) {
      if (h === 'cian' && p.sp === 0 && (p.g || p.sc > 0)) {
        p.sp = CHARGE_TICKS; p.scd = CHARGE_CD; if (!p.g) p.sc = 0; p.ride = ''; p.bo = 0;
        this.ev('charge', p.x, p.y, 'charge' + h, p.f, h);
      } else if (h === 'sarah' && p.sc > 0) {
        p.sc--; p.scd = BRIDGE_CD; p.sp = 14;
        const bx = p.g ? p.x + p.f * 104 : p.x + p.f * 12;
        const ids = Object.keys(s.b);
        if (ids.length >= 3) delete s.b[ids[0]];
        s.b['b' + s.n++] = { x: r2(bx), y: r2(p.y + (p.g ? 0 : 2)), l: BRIDGE_LIFE };
        this.ev('bridge', bx, p.y, 'bridge' + h, 0, h);
      }
    }
    const charging = h === 'cian' && p.sp > 0;
    if (p.sp > 0) p.sp--;

    // basic attack
    if (mask & BTN.A && !stun && p.acd === 0 && !charging && !s.m.done) {
      if (h === 'cian') { p.atk = 15; p.acd = 23; this.ev('swing', p.x + p.f * 40, p.y - 34, 'swing', 0, h); }
      else { p.atk = 12; p.acd = 16; this.shoot('spark', p.x + p.f * 22, p.y - 34, p.f * 11.5, 0, 44); this.ev('spark', p.x + p.f * 24, p.y - 34, 'spark', 0, h); }
    }

    // horizontal
    if (charging) { p.vx = p.f * CHARGE_SPEED; p.vy = 0; }
    else if (p.fly) { p.vx = dir * FLY; p.vy = ((mask & BTN.D ? 1 : 0) - (mask & BTN.J ? 1 : 0)) * FLY; }
    else {
      const a = p.g ? ACC : AIR_ACC;
      if (dir) p.vx += Math.max(-a * (Math.sign(p.vx) !== dir ? 1.7 : 1), Math.min(a * (Math.sign(p.vx) !== dir ? 1.7 : 1), dir * speed - p.vx));
      else p.vx *= p.g ? FRICTION : AIR_FRICTION;
      if (Math.abs(p.vx) < 0.05) p.vx = 0;
    }

    // jump
    if (pressed & BTN.J && !stun) p.jb = 8;
    if (p.jb > 0 && !charging && !p.fly && !s.m.done) {
      if (mask & BTN.D && p.g && this.onOneway(p)) { p.drop = 10; p.jb = 0; p.ride = ''; p.g = 0; p.coy = 0; p.y += 1; }
      else if (p.coy > 0) { p.vy = -JUMP; p.jb = 0; p.coy = 0; p.g = 0; p.ride = ''; p.bo = 0; this.ev('jump', p.x, p.y, 'jump' + h, 0, h); }
      else if (pressed & BTN.J && p.fea > 0 && !p.dj) { p.vy = -JUMP * 0.92; p.dj = 1; p.jb = 0; p.bo = 0; this.ev('djump', p.x, p.y, 'djump' + h, 0, h); }
    }
    if (!charging && !p.fly) {
      const cut = p.vy < -4 && !(mask & BTN.J) && !p.bo;
      p.vy += p.vy < 0 ? (cut ? CUT_GRAV : GRAV) : FALL_GRAV;
      const cap = p.fea > 0 && mask & BTN.J ? 3 : MAX_FALL;
      if (p.vy > cap) p.vy = cap;
    }

    const wasG = p.g, fallV = p.vy;
    const res = p.fly ? this.glide(p) : moveBody(l, p, PLAYER_HW, PLAYER_H, this.solids, this.plats, p.drop > 0);
    p.g = res.ground ? 1 : 0;
    p.ride = res.ground ? res.plat : '';
    if (res.ground) {
      p.coy = 7; p.dj = 0; p.bo = 0;
      if (!p.ride.startsWith('b')) p.sc = BRIDGE_CHARGES;
      if (!wasG && fallV > 5) this.ev('land', p.x, p.y, 'land' + h, 0, h);
      if (p.ride && l.crumbles.some((c) => c.id === p.ride) && !s.th[p.ride]) { s.th[p.ride] = 1; this.ev('crumble', p.x, p.y, p.ride); }
      if (!res.plat && !res.oneway && this.safe(p.x, p.y)) { p.sx = p.x; p.sy = p.y; }
    }
    if (charging) {
      const box = { x: p.x + (p.f > 0 ? 0 : -44), y: p.y - PLAYER_H, w: 44, h: PLAYER_H - 4 };
      for (const c of l.cracks) if (!s.th[c.id] && overlap(box, c)) { s.th[c.id] = 1; s.m.score += 50; this.ev('crack', c.x + c.w / 2, c.y + c.h / 2, c.id, c.h); }
      this.strike(box, 3, 'charge', h);
    }
    if (h === 'cian' && p.atk > 3 && p.atk < 13) {
      const box = { x: p.x + (p.f > 0 ? 0 : -78), y: p.y - 78, w: 78, h: 82 };
      this.strike(box, 2, 'oar', h);
      for (const id in s.s) {
        const b = s.s[id];
        if ((b.k === 'ball' || b.k === 'drop') && overlap(box, { x: b.x - 10, y: b.y - 10, w: 20, h: 20 })) {
          b.k = 'rball'; b.vx = p.f * 9; b.vy = -4.5; b.l = 150; this.ev('reflect', b.x, b.y, id, 0, h);
        }
      }
    }

    // springs
    if (!p.fly) for (const sp of l.springs) if (p.vy >= 0 && Math.abs(p.x - sp.x) < 30 && p.y >= sp.y - 22 && p.y <= sp.y + 4) {
      p.vy = -sp.v; p.g = 0; p.ride = ''; p.coy = 0; p.bo = 1; p.sc = BRIDGE_CHARGES; p.dj = 0; s.th[sp.id] = s.t; this.ev('spring', sp.x, sp.y, sp.id, 0, h);
    }
    // spikes
    const tx0 = Math.floor((p.x - PLAYER_HW + 4) / TILE), tx1 = Math.floor((p.x + PLAYER_HW - 4) / TILE), ty = Math.floor((p.y - 1) / TILE);
    if (!p.fly && (p.y - 1) % TILE > 22) for (let tx = tx0; tx <= tx1; tx++) if (tileAt(l, tx, ty) === T_SPIKE) { if (this.hurt(h, p.f * -1)) p.vy = -10; break; }
    // falling into water or out of the world
    if (!p.fly && p.y > l.liquid + 46 && !(s.m.ooze > 0 && l.ooze)) this.splash(h);
    if (pressed & BTN.E && p.emo === 0) { p.emo = 80; this.ev('emote', p.x, p.y - 70, 'emote' + h, 0, h); }

    p.x = r2(p.x); p.y = r2(p.y); p.vx = r2(p.vx); p.vy = r2(p.vy);
  }

  /** Admin flight: passes through walls, so no two-player puzzle can block someone playing alone. */
  private glide(p: Player): MoveResult {
    const l = this.level, a = this.arena();
    p.x = Math.max(a ? a.x0 + PLAYER_HW : PLAYER_HW, Math.min(a ? a.x1 - PLAYER_HW : l.w * TILE - PLAYER_HW, p.x + p.vx));
    p.y = Math.max(PLAYER_H, Math.min(a ? a.floor : Math.min(l.liquid, l.h * TILE), p.y + p.vy));
    p.sc = BRIDGE_CHARGES; p.coy = 0; p.dj = 0; p.bo = 0; p.jb = 0;
    return { ground: false, wall: 0, ceil: false, plat: '', oneway: false };
  }

  private free(x: number, y: number) {
    const box = { x: x - PLAYER_HW, y: y - PLAYER_H, w: PLAYER_HW * 2, h: PLAYER_H };
    if (y < PLAYER_H || y > Math.min(this.level.liquid, this.level.h * TILE) || box.x < 0 || box.x + box.w > this.level.w * TILE) return false;
    for (let ty = Math.floor(box.y / TILE); ty <= Math.floor((y - 1) / TILE); ty++) for (let tx = Math.floor(box.x / TILE); tx <= Math.floor((box.x + box.w - 1) / TILE); tx++) if (tileAt(this.level, tx, ty) === T_SOLID) return false;
    return !this.solids.some((r) => overlap(box, r));
  }

  /** Changes a hero's admin powers. Called by the server only; clients learn of it through the state. */
  power(h: Hero, v: { fly: boolean; god: boolean; out: boolean }) {
    const p = this.s.p[h], q = this.s.p[other(h)];
    if (v.out) { Object.assign(p, { out: 1, dead: 1, fly: 0, god: 0, vx: 0, vy: 0, ride: '', pb: 0 }); return; }
    if (p.out) Object.assign(p, newPlayer(q.sx, q.sy), { coins: p.coins, ko: p.ko, inv: 150 });
    p.god = v.god ? 1 : 0;
    if (v.god && !p.dead) p.hp = MAX_HP;
    if (p.fly && !v.fly) {
      // Landing inside a wall would trap them, so step out to the nearest open space.
      this.rebuild();
      find: for (let r = 0; r < 60; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !this.free(p.x + dx * 16, p.y + dy * 16)) continue;
        p.x += dx * 16; p.y += dy * 16; break find;
      }
      p.vx = 0; p.vy = 0;
    }
    if (v.fly && !p.fly) { p.g = 0; p.ride = ''; p.vy = 0; }
    p.fly = v.fly ? 1 : 0;
  }

  private onOneway(p: Player) {
    if (p.ride) return true;
    const ty = Math.round(p.y / TILE);
    const a = tileAt(this.level, Math.floor((p.x - PLAYER_HW + 1) / TILE), ty), b = tileAt(this.level, Math.floor((p.x + PLAYER_HW - 1) / TILE), ty);
    return (a === T_PLAT || b === T_PLAT) && a !== T_SOLID && b !== T_SOLID;
  }

  private safe(x: number, y: number) {
    const ty = Math.round(y / TILE);
    for (const dx of [-34, 34]) {
      const tx = Math.floor((x + dx) / TILE);
      if (tileAt(this.level, tx, ty) !== T_SOLID || tileAt(this.level, tx, ty - 1) === T_SPIKE) return false;
    }
    return true;
  }

  /** Hits every enemy in the box. */
  private strike(box: Rect, dmg: number, src: DamageSrc, who: Hero) {
    for (const id in this.s.e) {
      const e = this.s.e[id];
      if (e.fl > 0) continue;
      const d = ENEMY[e.k];
      if (overlap(box, { x: e.x - d.hw, y: e.y - d.h, w: d.hw * 2, h: d.h })) this.damage(id, dmg, src, who, Math.sign(e.x - this.s.p[who].x) || 1);
    }
  }

  damage(id: string, dmg: number, src: DamageSrc, who: Hero, dir: number) {
    const { s } = this;
    const e = s.e[id];
    if (!e) return;
    const top = e.y - ENEMY[e.k].h / 2;
    if (e.k === 'wisp' && !this.solo(who) && (src === 'oar' || src === 'charge')) { e.fl = 12; this.ev('whiff', e.x, top, id); return; }
    if (isBoss(e.k)) {
      if (!bossDefend(this, id, e, src, this.solo(who))) return;
    } else if (e.arm > 0 && !this.solo(who)) {
      if (src === 'charge' || src === 'egg' || src === 'reflect') e.arm = 0;
      else if (src === 'oar') e.arm--;
      else { if (src !== 'spark') e.fl = 12; this.ev('clink', e.x, top, id); return; }
      e.fl = 16; e.vx = dir * 3;
      this.ev(e.arm ? 'clink' : 'armor', e.x, top, id);
      return;
    }
    e.hp -= dmg;
    e.fl = src === 'spark' ? 5 : 13;
    if (!isBoss(e.k) && !ENEMY[e.k].fly && e.k !== 'spit') { e.vx = dir * (src === 'charge' ? 6 : 3.2); if (src !== 'spark') e.vy = -4; }
    this.ev('hit', e.x, top, id, dmg, who);
    if (e.hp <= 0 && !isBoss(e.k)) {
      delete s.e[id];
      s.m.kills++; s.p[who].ko++;
      s.m.score += ENEMY[e.k].score;
      this.ev('poof', e.x, top, id, ENEMY[e.k].score, who);
      if (this.rand() < 0.1) this.spawnDrop('heart', e.x, e.y - 20);
    }
  }

  /** Damages a player by one heart. Returns whether it landed. */
  hurt(h: Hero, dir: number): boolean {
    const p = this.s.p[h];
    if (p.god || p.inv > 0 || p.egg > 0 || p.dead || this.s.m.done || (h === 'cian' && p.sp > 0)) return false;
    p.inv = 95; p.hurt = 24; p.vx = dir * 5.5; p.vy = -7.5; p.ride = ''; p.g = 0; p.coy = 0; p.bo = 1; p.sp = 0;
    if (p.sh) { p.sh = 0; p.hurt = 10; this.ev('shieldpop', p.x, p.y - 30, 'sp' + h, 0, h); return true; }
    p.hp--;
    this.ev('hurt', p.x, p.y - 30, 'hurt' + h, 0, h);
    if (p.hp <= 0) this.die(h);
    return true;
  }

  private die(h: Hero) {
    const { s } = this, p = s.p[h];
    p.hp = 0; p.dead = 120; p.sh = 0; p.fea = 0; p.egg = 0; p.atk = 0; p.sp = 0; p.vx = 0; p.vy = 0;
    s.m.lives--; s.m.deaths++;
    this.ev('die', p.x, p.y - 30, 'die' + h, 0, h);
    if (s.m.lives <= 0) { s.m.lives = 0; s.m.over = s.t; this.ev('gameover', p.x, p.y, 'gameover'); }
  }

  private splash(h: Hero) {
    const { s } = this, p = s.p[h];
    this.ev('splash', p.x, this.level.liquid, 'splash' + h, 0, h);
    if (p.egg === 0 && !p.god) { if (p.sh) p.sh = 0; else p.hp--; }
    if (p.hp <= 0) { this.die(h); return; }
    p.x = p.sx; p.y = p.sy; p.vx = p.vy = 0; p.inv = 110; p.sp = 0; p.ride = ''; p.g = 1;
  }

  checkpointPos(): { x: number; y: number } {
    const c = this.level.checkpoints.find((k) => k.id === this.s.m.cp);
    return c ? { x: c.x, y: c.y } : this.level.start;
  }

  respawn(h: Hero) {
    const { s } = this;
    const p = s.p[h], q = s.p[other(h)], a = this.arena();
    let at = this.checkpointPos();
    if ((a || s.m.ooze > 0) && !q.dead) at = { x: q.sx, y: q.sy };
    else if (a) at = { x: a.x0 + 130, y: a.floor };
    else if (s.m.ooze > 0 && this.level.ooze) s.m.ooze = Math.max(s.m.ooze, at.y + 260);
    if (a && (at.x < a.x0 || at.x > a.x1)) at = { x: a.x0 + 130, y: a.floor };
    const keep = { coins: p.coins, ko: p.ko, pb: p.pb, fly: p.fly, god: p.god, out: p.out, dead: p.out };
    Object.assign(p, newPlayer(at.x, at.y), keep, { inv: 150 });
    this.ev('respawn', p.x, p.y - 30, 'respawn' + h, 0, h);
  }

  /** Teleport to the newest shared checkpoint. Used by the pause menu so nobody can get stuck. */
  warp(h: Hero) {
    const { s } = this, p = s.p[h];
    if (p.dead || s.m.arena || s.m.ooze > 0 || s.m.done || s.m.over) return false;
    const at = this.checkpointPos();
    Object.assign(p, { x: at.x, y: at.y, vx: 0, vy: 0, ride: '', sx: at.x, sy: at.y, inv: 60 });
    this.ev('respawn', p.x, p.y - 30, 'respawn' + h, 0, h);
    return true;
  }

  // ---------------------------------------------------------------- bridges and shots
  private stepBridges() { const b = this.s.b; for (const id in b) if (--b[id].l <= 0) delete b[id]; }

  private stepShots() {
    const { s, level: l } = this;
    for (const id in s.s) {
      const b = s.s[id];
      if (--b.l <= 0) { delete s.s[id]; continue; }
      if (b.k === 'ball' || b.k === 'rball') b.vy += 0.3;
      if (b.k === 'drop' || b.k === 'ice') b.vy = Math.min(9, b.vy + 0.22);
      if (b.k === 'spark') this.home(b);
      b.x = r2(b.x + b.vx); b.y = r2(b.y + b.vy); b.vy = r2(b.vy);
      const tx = Math.floor(b.x / TILE), ty = Math.floor(b.y / TILE);
      let gone = false;
      if (b.k === 'wave') {
        const a = this.arena();
        if ((a && (b.x < a.x0 + 16 || b.x > a.x1 - 16)) || tileAt(l, tx, Math.floor((b.y - 10) / TILE)) === T_SOLID) gone = true;
      } else if (tileAt(l, tx, ty) === T_SOLID && b.y > 0) gone = true;
      else for (const r of this.solids) if (b.x > r.x && b.x < r.x + r.w && b.y > r.y && b.y < r.y + r.h) { gone = true; break; }
      if (gone) { this.ev(b.k === 'spark' ? 'fizz' : 'splat', b.x, b.y, id); delete s.s[id]; continue; }

      if (b.k === 'spark' || b.k === 'rball') {
        const r = b.k === 'spark' ? 11 : 15;
        const box = { x: b.x - r, y: b.y - r, w: r * 2, h: r * 2 };
        for (const c of l.crystals) if (b.k === 'spark' && Math.abs(c.x - b.x) < 30 && Math.abs(c.y - b.y) < 34) {
          if (!this.on(c.ch)) this.ev('crystal', c.x, c.y, c.id);
          s.sig[c.ch] = c.dur >= FOREVER ? FOREVER : s.t + c.dur;
          gone = true; break;
        }
        if (!gone) for (const eid in s.e) {
          const e = s.e[eid], d = ENEMY[e.k];
          if (e.k === 'fredo' && e.pr!.some((v) => v > 0)) {
            const hit = bossPearlHit(s.t, e, b.x, b.y, r);
            if (hit >= 0) {
              e.pr![hit] -= b.k === 'spark' ? 1 : 2;
              if (e.pr![hit] <= 0) { e.pr![hit] = 0; this.ev('pearlbreak', b.x, b.y, 'pearl' + hit); s.m.score += 150; } else this.ev('hit', b.x, b.y, 'pearl' + hit, 1, 'sarah');
              gone = true; break;
            }
          }
          if (overlap(box, { x: e.x - d.hw, y: e.y - d.h, w: d.hw * 2, h: d.h })) {
            this.damage(eid, b.k === 'spark' ? 1 : 3, b.k === 'spark' ? 'spark' : 'reflect', b.k === 'spark' ? 'sarah' : 'cian', Math.sign(b.vx) || 1);
            gone = true; break;
          }
        }
        if (gone) { if (b.k === 'spark') this.ev('fizz', b.x, b.y, id); delete s.s[id]; }
      } else {
        const hw = b.k === 'wave' ? 15 : 10, hh = b.k === 'wave' ? 26 : 20;
        for (const h of HEROES) {
          const p = s.p[h];
          if (p.dead) continue;
          const by = b.k === 'wave' ? b.y - 26 : b.y - 10;
          if (overlap({ x: b.x - hw, y: by, w: hw * 2, h: hh }, { x: p.x - PLAYER_HW, y: p.y - PLAYER_H, w: PLAYER_HW * 2, h: PLAYER_H })) {
            if (this.hurt(h, Math.sign(b.vx) || 1) && b.k !== 'wave') { this.ev('splat', b.x, b.y, id); delete s.s[id]; }
            break;
          }
        }
      }
    }
  }

  /** Gentle vertical aim assist so Sarah's stars feel good on touch screens. */
  private home(b: Shot) {
    let bd = 340, ty = 0, found = false;
    const look = (x: number, y: number) => { const dx = (x - b.x) * Math.sign(b.vx); if (dx > 0 && dx < bd && Math.abs(y - b.y) < dx * 0.9 + 30) { bd = dx; ty = y; found = true; } };
    for (const c of this.level.crystals) if (!this.on(c.ch)) look(c.x, c.y);
    for (const id in this.s.e) {
      const e = this.s.e[id];
      if (e.k === 'fredo' && e.pr!.some((v) => v > 0)) { for (let i = 0; i < e.pr!.length; i++) if (e.pr![i] > 0) { const q = pearlPos(this.s.t, e, i); look(q.x, q.y); } }
      else look(e.x, e.y - ENEMY[e.k].h / 2);
    }
    if (found) { const want = ((ty - b.y) / Math.max(20, bd)) * 11.5; b.vy = r2(b.vy + Math.max(-1.1, Math.min(1.1, want - b.vy))); }
  }

  // ---------------------------------------------------------------- enemies
  private stepEnemies() {
    const { s, level: l } = this;
    for (const id in s.e) {
      const e = s.e[id], d = ENEMY[e.k];
      const near = this.nearest(e.x, e.y);
      const boss = isBoss(e.k);
      if (!boss && (!near || Math.abs(near.x - e.x) > 860 || Math.abs(near.y - e.y) > 760)) continue;
      if (e.fl > 0) e.fl--;
      e.tm++;
      if (boss) stepBoss(this, id, e);
      else if (e.k === 'buzz') {
        const a = (s.t + e.hx) / 48;
        const nx = e.hx + Math.sin(a) * 120;
        e.f = nx > e.x ? 1 : -1; e.x = nx; e.y = e.hy + Math.sin(a * 2.3) * 26;
      } else if (e.k === 'wisp') {
        if (near && Math.hypot(near.x - e.x, near.y - 30 - e.y) < 440) {
          const dx = near.x - e.x, dy = near.y - 6 - e.y, q = Math.hypot(dx, dy) || 1;
          e.vx += (dx / q) * 0.06; e.vy += (dy / q) * 0.06;
          e.f = dx > 0 ? 1 : -1;
        } else { e.vx += (e.hx - e.x) * 0.0006; e.vy += (e.hy - e.y) * 0.0006; }
        const q = Math.hypot(e.vx, e.vy); if (q > 1.7) { e.vx *= 1.7 / q; e.vy *= 1.7 / q; }
        e.x += e.vx; e.y += e.vy + Math.sin(s.t / 20) * 0.5;
      } else {
        if (e.k === 'spit') {
          if (near) e.f = near.x > e.x ? 1 : -1;
          if (e.st === 'idle' && e.tm > 95 && near && Math.abs(near.x - e.x) < 540) { e.st = 'aim'; e.tm = 0; }
          else if (e.st === 'aim' && e.tm > 26) {
            if (near) { const T = 52; this.shoot('ball', e.x + e.f * 14, e.y - 50, Math.max(-9, Math.min(9, (near.x - e.x) / T)), (near.y - 30 - (e.y - 50)) / T - 0.15 * T, 240); this.ev('spit', e.x, e.y - 50, id); }
            e.st = 'idle'; e.tm = 0;
          }
          e.vx = 0;
        } else if (e.k === 'frog') {
          const g = Math.abs(e.vy) < 0.01 && e.st !== 'air';
          if (g) { e.vx *= 0.7; if (near) e.f = near.x > e.x ? 1 : -1; if (e.tm > 52) { e.vy = -10.5; e.vx = e.f * 3.4; e.st = 'air'; e.tm = 0; this.ev('ribbit', e.x, e.y, id); } }
          else if (e.st === 'air') e.vx = e.f * 3.4;
        } else if (e.fl === 0) e.vx = e.f * (e.k === 'shell' ? 0.95 : 1.25);
        e.vy = Math.min(MAX_FALL, e.vy + 0.6);
        // turn at ledges
        const footY = Math.round(e.y / TILE);
        const r = moveBody(l, e, d.hw - 2, d.h, this.solids, this.plats, false);
        if (r.ground && e.k === 'frog' && e.st === 'air' && e.tm > 3) { e.st = 'idle'; e.tm = 0; }
        if (r.wall && e.k !== 'spit') e.f = -r.wall as 1 | -1;
        if (r.ground && e.fl === 0 && (e.k === 'mud' || e.k === 'shell')) {
          const ahead = tileAt(l, Math.floor((e.x + e.f * (d.hw + 4)) / TILE), footY), up = tileAt(l, Math.floor((e.x + e.f * (d.hw + 4)) / TILE), footY - 1);
          if ((ahead !== T_SOLID && ahead !== T_PLAT) || up === T_SPIKE) e.f = -e.f as 1 | -1;
        }
        if (e.y > l.liquid + 60) { delete s.e[id]; this.ev('splash', e.x, l.liquid, id); continue; }
      }
      e.x = r2(e.x); e.y = r2(e.y); e.vx = r2(e.vx); e.vy = r2(e.vy);

      for (const h of HEROES) {
        const p = s.p[h];
        if (p.dead || !s.e[id]) continue;
        const pb = { x: p.x - PLAYER_HW, y: p.y - PLAYER_H, w: PLAYER_HW * 2, h: PLAYER_H };
        if (!overlap(pb, { x: e.x - d.hw + 4, y: e.y - d.h + 4, w: d.hw * 2 - 8, h: d.h - 6 })) continue;
        if (boss && !bossTouch(e)) {
          if (p.vy > 2 && p.y < e.y - d.h * 0.5 && e.fl === 0) { this.damage(id, 2, 'stomp', h, 1); p.vy = -11; p.bo = 1; this.ev('stomp', p.x, p.y, id, 0, h); }
          continue;
        }
        if (p.vy > 1 && p.y < e.y - d.h * 0.45 && e.k !== 'wisp' && !boss) {
          if (e.fl === 0) { this.ev('stomp', p.x, p.y, id, 0, h); this.damage(id, 2, 'stomp', h, p.x < e.x ? 1 : -1); }
          p.vy = p.pb & BTN.J ? -13 : -9.5; p.bo = 1; p.dj = 0;
        } else if (p.egg > 0) { if (e.fl === 0) this.damage(id, boss ? 0 : 5, 'egg', h, p.x < e.x ? 1 : -1); }
        else if (e.fl < 8) this.hurt(h, p.x < e.x ? -1 : 1);
      }
    }
  }

  // ---------------------------------------------------------------- puzzles, pickups, triggers
  private stepPuzzles() {
    const { s, level: l } = this;
    for (const pl of l.plates) {
      if (pl.showCh && !this.on(pl.showCh)) continue;
      const down = HEROES.some((h) => { const p = s.p[h]; return !p.dead && p.g && Math.abs(p.x - pl.x) < 36 && Math.abs(p.y - pl.y) < 6; });
      if (!down) continue;
      if (!this.on(pl.ch)) this.ev('plate', pl.x, pl.y, pl.id);
      if (s.sig[pl.ch] !== FOREVER) s.sig[pl.ch] = pl.latch ? FOREVER : s.t + 14;
    }
    for (const c of l.crumbles) { const v = s.th[c.id]; if (v) { if (v === 33) this.ev('crumbled', c.x + c.w / 2, c.y, c.id); if (v >= 220) delete s.th[c.id]; else s.th[c.id] = v + 1; } }
    for (const c of l.checkpoints) {
      if (s.m.cp === c.id || s.got[c.id]) continue;
      if (HEROES.some((h) => !s.p[h].dead && Math.abs(s.p[h].x - c.x) < 50 && Math.abs(s.p[h].y - c.y) < 90)) {
        s.m.cp = c.id; s.got[c.id] = 1; s.m.score += 100;
        for (const h of HEROES) if (!s.p[h].dead) s.p[h].hp = Math.min(MAX_HP, s.p[h].hp + 1);
        this.ev('checkpoint', c.x, c.y - 60, c.id);
      }
    }
  }

  private take(k: string, h: Hero, x: number, y: number, id: string) {
    const { s } = this, p = s.p[h];
    if (k === 'coin') {
      p.coins++; s.m.score += 10; this.ev('coin', x, y, id, 0, h);
      if ((s.p.cian.coins + s.p.sarah.coins) % 100 === 0) { s.m.lives++; this.ev('life', x, y, 'life' + id); }
      return;
    }
    if (k === 'golden') { s.m.golden++; s.m.score += 500; this.ev('golden', x, y, id, s.m.golden, h); return; }
    if (k === 'heart') for (const q of HEROES) { if (!s.p[q].dead) s.p[q].hp = Math.min(MAX_HP, s.p[q].hp + 1); }
    if (k === 'shield') p.sh = 1;
    if (k === 'feather') p.fea = 20 * 60;
    if (k === 'egg') p.egg = 9 * 60;
    if (k === 'life') s.m.lives++;
    s.m.score += 50;
    this.ev(k === 'life' ? 'life' : 'power', x, y, id, 0, h);
    this.ev('got_' + k, x, y, id, 0, h);
  }

  private stepPickups() {
    const { s, level: l } = this;
    for (const h of HEROES) {
      const p = s.p[h];
      if (p.dead) continue;
      const cy = p.y - 30;
      for (const it of l.items) if (Math.abs(it.x - p.x) < 36 && Math.abs(it.y - cy) < 48 && !s.got[it.id]) { s.got[it.id] = 1; this.take(it.k, h, it.x, it.y, it.id); }
      for (const id in s.dr) { const it = s.dr[id]; if (Math.abs(it.x - p.x) < 36 && Math.abs(it.y - 16 - cy) < 50 && it.l < 880) { delete s.dr[id]; this.take(it.k, h, it.x, it.y, id); } }
    }
    for (const id in s.dr) {
      const it = s.dr[id];
      if (--it.l <= 0 || it.y > l.liquid + 60) { delete s.dr[id]; continue; }
      it.vy = Math.min(9, it.vy + 0.4);
      const b = { x: it.x, y: it.y, vx: 0, vy: it.vy };
      moveBody(l, b, 12, 24, this.solids, this.plats, false);
      it.y = r2(b.y); it.vy = r2(b.vy);
    }
  }

  private stepTriggers() {
    const { s, level: l } = this;
    for (const t of l.triggers) {
      if (s.th[t.id]) continue;
      const inside = (h: Hero) => { const p = s.p[h]; return !p.dead && p.x > t.x && p.y > (t.y0 ?? -1e9) && p.y < (t.y1 ?? 1e9); };
      if (t.both ? this.both(inside) : HEROES.some(inside)) {
        s.th[t.id] = 1;
        if (t.scene) s.m.scene = t.scene;
        if (t.id === 'T6') { s.m.ooze = -1; this.ev('oozeend', t.x, p0(s), t.id); }
        if (t.ooze && l.ooze) { s.m.ooze = l.ooze.from; this.ev('ooze', t.x, l.ooze.from, t.id); }
      }
    }
  }

  private stepArena() {
    const { s, level: l } = this;
    const a = this.arena();
    if (!a) {
      for (const d of l.arenas) {
        if (s.th['A' + d.id]) continue;
        if (this.both((h) => { const p = s.p[h]; return !p.dead && p.x > d.x0 + 40 && p.x < d.x1 - 40 && Math.abs(p.y - d.floor) < 9 * TILE; })) {
          s.th['A' + d.id] = 1; s.m.arena = d.id; s.m.wave = 0;
          if (d.scene) s.m.scene = d.scene;
          this.spawnWave(d, 0);
          this.ev('arena', (d.x0 + d.x1) / 2, d.floor, d.id);
        }
      }
      return;
    }
    if (s.m.done) return;
    const left = Object.keys(s.e).some((id) => id.startsWith(a.id + 'w'));
    if (left) { s.th['W' + a.id] = 0; return; }
    const wait = (s.th['W' + a.id] ?? 0) + 1;
    s.th['W' + a.id] = wait;
    if (wait < 55) return;
    s.m.wave++;
    if (s.m.wave < a.waves.length) { this.spawnWave(a, s.m.wave); return; }
    s.m.arena = ''; s.m.boss = ''; s.sig[a.ch] = FOREVER; s.th['A' + a.id] = 2;
    this.ev('arenaclear', (a.x0 + a.x1) / 2, a.floor - 120, a.id);
  }

  private spawnWave(a: ArenaDef, n: number) {
    a.waves[n].forEach((w, i) => {
      const id = `${a.id}w${n}_${i}`;
      this.s.e[id] = this.makeEnemy(w.k, w.x, w.y, w.x > (a.x0 + a.x1) / 2 ? -1 : 1);
      if (isBoss(w.k)) this.s.m.boss = id;
      this.ev('spawn', w.x, w.y - 30, id);
    });
  }

  private stepOoze() {
    const { s, level: l } = this;
    if (!l.ooze || s.m.ooze <= 0) return;
    const low = Math.max(...HEROES.map((h) => (s.p[h].dead ? -1e9 : s.p[h].y)));
    if (s.m.ooze > l.ooze.to) {
      s.m.ooze -= l.ooze.speed;
      if (low > -1e8 && s.m.ooze - low > 520) s.m.ooze -= (s.m.ooze - low - 520) * 0.02;
      s.m.ooze = r2(Math.max(l.ooze.to, s.m.ooze));
    }
    for (const h of HEROES) {
      const p = s.p[h];
      if (p.dead || (p.fly && p.god) || p.y < s.m.ooze + 8 || p.x < l.ooze.x0 || p.x > l.ooze.x1) continue;
      this.ev('splat', p.x, s.m.ooze, 'ooze' + h);
      const inv = p.inv; p.inv = 0;
      if (inv === 0) this.hurt(h, 0); else p.inv = inv;
      if (!p.dead) { p.vy = -17; p.bo = 1; p.g = 0; p.y = Math.min(p.y, s.m.ooze); p.sc = BRIDGE_CHARGES; }
    }
  }

  private stepExit() {
    const { s, level: l } = this;
    if (s.m.done || l.exit.kind === 'none') return;
    if (this.both((h) => { const p = s.p[h]; return !p.dead && Math.abs(p.x - l.exit.x) < 90 && Math.abs(p.y - l.exit.y) < 120; })) {
      s.m.done = s.t; s.m.score += 1000;
      this.ev('exit', l.exit.x, l.exit.y - 60, 'exit');
    }
  }

  stats(): LevelStats {
    const { s, level: l } = this;
    return {
      score: s.m.score, golden: s.m.golden, goldenTotal: l.items.filter((i) => i.k === 'golden').length,
      coins: { cian: s.p.cian.coins, sarah: s.p.sarah.coins }, kos: { cian: s.p.cian.ko, sarah: s.p.sarah.ko },
      coinsTotal: l.items.filter((i) => i.k === 'coin').length, time: Math.round(s.t / 60), deaths: s.m.deaths,
    };
  }
}

const p0 = (s: WorldState) => s.p.cian.y;

export function pearlPos(t: number, e: Enemy, i: number) {
  const a = t / 38 + (i * Math.PI * 2) / 3;
  return { x: e.x + Math.cos(a) * 128, y: e.y - 76 + Math.sin(a) * 92 };
}
export function bossPearlHit(t: number, e: Enemy, x: number, y: number, r: number): number {
  for (let i = 0; i < e.pr!.length; i++) if (e.pr![i] > 0) { const q = pearlPos(t, e, i); if (Math.hypot(q.x - x, q.y - y) < 26 + r) return i; }
  return -1;
}
