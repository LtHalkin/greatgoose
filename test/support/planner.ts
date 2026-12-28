/**
 * Proves levels can be finished. A search drives the real simulation, one hero at a time, through a
 * list of authored waypoints (the intended solution). The result is a tick-by-tick input log for both
 * heroes that can be replayed against the simulation or a live server.
 */
import { BTN, type Hero, type WorldState, HEROES, other } from '../../shared/types.ts';
import { World, clone } from '../../shared/world.ts';
import { bossOpen } from '../../shared/boss.ts';
import { getLevel } from '../../shared/levels/index.ts';

const { L, R, J, D, A, S } = BTN;
export type Leg =
  | { who: Hero; x: number; y: number; r?: number; hold?: number }
  | { both: [number, number, number, number] }
  | { act: [Hero, number, number] }
  /** Sarah jumps and shoots a crystal, trying again if something gets in the way. */
  | { light: [number, number] }
  | { wait: number }
  | { fight: string };

/** What a waiting hero does: stand still, but turn and swing at anything that comes close. */
function guard(s: WorldState, h: Hero): number {
  const p = s.p[h];
  if (p.dead) return 0;
  let bd = h === 'cian' ? 105 : 300, dir = 0;
  for (const k in s.e) { const e = s.e[k]; if (h === 'cian' && e.k === 'wisp') continue; const dx = e.x - p.x; if (Math.abs(e.y - p.y) < 70 && Math.abs(dx) < bd) { bd = Math.abs(dx); dir = Math.sign(dx) || 1; } }
  if (!dir) return 0;
  return dir === p.f ? A : dir > 0 ? R : L;
}

export class Pilot {
  w: World;
  log: number[] = [];
  /** Buttons a hero should keep holding while the other one moves. */
  levelId: number;
  constructor(levelId: number, state?: WorldState) { this.levelId = levelId; this.w = new World(getLevel(levelId), state); }

  tick(c: number, s: number) {
    this.w.step({ cian: c, sarah: s }); this.log.push(c | (s << 8));
    // Play stops for a cutscene here. Stand still afterwards, so a replay has time to reconnect its inputs.
    if (this.w.s.m.scene) { this.w.s.m.scene = ''; for (let i = 0; i < 40; i++) this.tick(0, 0); }
  }
  one(who: Hero, m: number) { const o = guard(this.w.s, other(who)); if (who === 'cian') this.tick(m, o); else this.tick(o, m); }

  run(legs: Leg[]) {
    legs.forEach((leg, i) => {
      if ('wait' in leg) for (let k = 0; k < leg.wait; k++) this.tick(guard(this.w.s, 'cian'), guard(this.w.s, 'sarah'));
      else if ('act' in leg) for (let k = 0; k < leg.act[2]; k++) this.one(leg.act[0], leg.act[1]);
      else if ('light' in leg) this.light(leg.light[0], leg.light[1]);
      else if ('fight' in leg) this.fight(leg.fight);
      else if ('both' in leg) { this.goto('cian', leg.both[0], leg.both[1], 30, i); this.goto('sarah', leg.both[2], leg.both[3], 30, i); }
      else this.goto(leg.who, leg.x, leg.y, leg.r ?? 30, i);
    });
  }

  light(dir: number, jump: number) {
    let lit = false; const hit = () => { if (this.w.events.some((e) => e.k === 'crystal')) lit = true; this.w.events = []; };
    this.w.events = [];
    for (let go = 0; go < 6 && !lit; go++) {
      const x = this.w.s.p.sarah.x;
      for (let k = 0; k < jump + 69 && !lit; k++) { this.one('sarah', k < 3 ? dir : k < 3 + jump ? J : k < 9 + jump ? J | A : this.w.s.p.sarah.x > x + 8 ? L : this.w.s.p.sarah.x < x - 8 ? R : 0); hit(); }
    }
    if (!lit) throw new Error(`L${this.levelId}: Sarah could not light the crystal`);
  }

  /** Best-first search from the current state until `who` stands within r of tile (tx, ty). */
  goto(who: Hero, tx: number, ty: number, r: number, label: unknown = '', until?: (s: WorldState) => boolean, limit = 25000) {
    const gx = (tx + 0.5) * 48, gy = ty * 48;
    const ACTS = [R, L, R | J, L | J, 0, J, R | S, L | S, S, R | A, L | A, J | A, D, D | J, R | J | S];
    type Node = { s: WorldState; m: number; p: Node | null; g: number; h: number; steps: number };
    const start = clone(this.w.s);
    const mate = other(who);
    const hpSum = (s: WorldState) => s.p[who].hp + s.p[who].sh;
    const dist = (s: WorldState) => { const p = s.p[who]; return Math.abs(p.x - gx) + Math.abs(p.y - gy) * 1.5; };
    const open: Node[][] = [];
    let count = 0;
    const push = (n: Node) => { const f = Math.max(0, Math.floor((n.g + n.h * 1.25) / 4)); (open[f] ??= []).push(n); count++; };
    push({ s: start, m: 0, p: null, g: 0, h: dist(start) / 5, steps: 0 });
    const seen = new Set<string>();
    const sim = new World(this.w.level, start);
    let expanded = 0, bestH = 1e9, bestAt = '';
    while (count > 0) {
      let f = 0; while (!open[f]?.length) f++;
      const n = open[f].pop()!; count--;
      const p = n.s.p[who];
      if (n.h < bestH) { bestH = n.h; bestAt = `${(p.x / 48).toFixed(1)},${(p.y / 48).toFixed(1)}`; }
      if (until ? until(n.s) && !p.dead : Math.abs(p.x - gx) < r && Math.abs(p.y - gy) < 6 && p.g && !p.dead) {
        const chain: Node[] = [];
        for (let q: Node | null = n; q && q.p; q = q.p) chain.push(q);
        chain.reverse().forEach((c) => { for (let k = 0; k < c.steps; k++) this.one(who, c.m); });
        for (let k = 0; k < 10; k++) this.one(who, 0);
        return;
      }
      if (++expanded > limit) break;
      for (const m of ACTS) {
        sim.s = clone(n.s); sim.events = [];
        const steps = 7, before = hpSum(n.s);
        let bad = false;
        for (let k = 0; k < steps; k++) { const o = guard(sim.s, other(who)); sim.step(who === 'cian' ? { cian: m, sarah: o } : { cian: o, sarah: m }); sim.s.m.scene = ''; }
        if (hpSum(sim.s) < before || sim.s.p[who].dead || (sim.s.p[mate].dead && !n.s.p[mate].dead)) bad = true;
        if (bad) continue;
        const q = sim.s.p[who];
        const key = [q.x >> 4, q.y >> 4, Math.round(q.vx / 2.5), Math.round(q.vy / 4), q.g, q.sc, q.scd > 0 ? 1 : 0, Object.keys(sim.s.b).length, Object.keys(sim.s.e).length, q.ride ? sim.s.t >> 4 : 0, Object.values(sim.s.sig).length].join();
        if (seen.has(key)) continue;
        seen.add(key);
        push({ s: sim.s, m, p: n, g: n.g + steps, h: dist(sim.s) / 5, steps });
      }
    }
    throw new Error(`L${this.levelId} leg ${label}: ${who} cannot reach ${tx},${ty}. Closest ${bestAt} (searched ${expanded}). From ${(start.p[who].x / 48).toFixed(1)},${(start.p[who].y / 48).toFixed(1)}`);
  }

  /** Closed-loop co-op fighters for arenas and bosses, using only the information a player can see. */
  fight(arenaId: string) {
    const a = this.w.level.arenas.find((q) => q.id === arenaId)!;
    let n = 0;
    while ((this.w.s.th['A' + arenaId] ?? 0) !== 2 && !this.w.s.m.done) {
      if (n++ > 60 * 60 * 8) throw new Error(`fight ${arenaId} took too long; boss hp ${this.w.s.e[this.w.s.m.boss]?.hp}`);
      if (this.w.s.m.over) throw new Error(`fight ${arenaId} ended in game over`);
      this.tick(this.think('cian', a), this.think('sarah', a));
    }
  }

  private think(who: Hero, a: { x0: number; x1: number; floor: number }): number {
    const { s } = this.w, p = s.p[who];
    if (p.dead) return 0;
    if (!s.m.arena) return p.x < a.x0 + 120 ? R : 0;
    const boss = s.e[s.m.boss];
    let m = 0;
    const pulse = (b: number) => { if (!(p.pb & b)) m |= b; };
    const run = (x: number) => { if (x > p.x + 10) m |= R; else if (x < p.x - 10) m |= L; };
    // dodge
    let danger = false;
    for (const k in s.s) {
      const b = s.s[k];
      if (b.k === 'spark' || b.k === 'rball') continue;
      const dx = b.x - p.x;
      if (b.k === 'wave' && Math.abs(dx) < 95 && Math.sign(dx) !== Math.sign(b.vx) && p.g) { m |= J; danger = true; }
      if ((b.k === 'drop' || b.k === 'ice') && Math.abs(dx) < 42 && b.y < p.y) { run(p.x - (Math.sign(dx) || 1) * 90); danger = true; }
      if (b.k === 'ball' && Math.abs(dx) < 95 && Math.abs(b.y - p.y + 30) < 90) { if (who === 'cian') { p.f === Math.sign(dx) ? pulse(A) : run(b.x); } else run(p.x - Math.sign(dx) * 100); danger = true; }
    }
    if (p.vy < 0 && !p.g) m |= J;
    if (danger) return m;
    if (boss) {
      const dx = boss.x - p.x, ad = Math.abs(dx);
      if (bossOpen(boss)) {
        const want = who === 'cian' ? 110 : 190;
        if (ad > want) run(boss.x); else if (ad < want - 50) run(p.x - Math.sign(dx) * 60); else { if (Math.sign(dx) !== p.f) run(boss.x); m |= A; }
        return m;
      }
      if (boss.k === 'fredo' && boss.ph === 3) {
        const plate = this.w.level.plates.find((q) => q.ch === (who === 'cian' ? 'honk' : 'frost'))!;
        if (Math.abs(p.x - plate.x) > 14) run(plate.x);
        if (boss.st === 'tongue' || (boss.st === 'tell' && boss.tm > 22)) { if (p.g) m |= J; }
        return m;
      }
      if (boss.st === 'charge' || (boss.k === 'clank' && boss.st === 'tell')) {
        if (ad < 230 && boss.st === 'charge' && Math.sign(-dx) === boss.f) { if (who === 'cian' && ad < 190) { if (Math.sign(dx) !== p.f) run(boss.x); else pulse(S); } else if (p.g) m |= J; else m |= J | (dx > 0 ? R : L); }
        return m;
      }
      if (boss.k === 'fredo' && (boss.st === 'tell' || boss.st === 'tongue')) { if (ad < 520 && p.g && boss.tm > (boss.st === 'tell' ? 28 : 0)) m |= J; if (ad < 300) run(p.x - Math.sign(dx) * 60); return m; }
      if (boss.k === 'fredo' && boss.st === 'hop') { if (ad < 150) run(p.x - Math.sign(dx) * 100); return m; }
      if (who === 'cian' && (boss.arm > 0) && (boss.k === 'clank' || boss.ph === 1)) {
        if (ad > 190) run(boss.x); else if (ad < 120) run(p.x - Math.sign(dx) * 60); else if (Math.sign(dx) !== p.f) run(boss.x); else if (p.scd === 0) pulse(S);
        return m;
      }
      const frog = Object.values(s.e).find((e) => e.k === 'frog');
      if (who === 'cian' && frog) { const fx = frog.x - p.x; if (Math.abs(fx) > 75) run(frog.x); else { if (Math.sign(fx) !== p.f) run(frog.x); pulse(A); } return m; }
      if (who === 'sarah' && boss.k === 'fredo' && boss.ph === 2) {
        const w = 300; if (ad > w + 40) run(boss.x); else if (ad < w - 90) run(p.x - Math.sign(dx) * 60 > a.x1 - 40 || p.x - Math.sign(dx) * 60 < a.x0 + 40 ? boss.x : p.x - Math.sign(dx) * 60); else if (Math.sign(dx) !== p.f) run(boss.x);
        if (p.g && s.t % 40 < 3) m |= J; m |= A; return m;
      }
      if (ad < 220) run(p.x - Math.sign(dx) * 80);
      return m;
    }
    // minions
    let best = null as null | { x: number; y: number; k: string; arm: number }, bd = 1e9;
    for (const k in s.e) { const e = s.e[k]; if (e.x < a.x0 - 50 || e.x > a.x1 + 50) continue; if (e.k === 'wisp' && who === 'cian') continue; const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y); if (d < bd) { bd = d; best = e; } }
    if (!best) return m;
    const dx = best.x - p.x, ad = Math.abs(dx);
    if (who === 'cian') { if (ad > 72) run(best.x); else { if (Math.sign(dx) !== p.f) run(best.x); else if (ad < 45) run(p.x - Math.sign(dx) * 60); pulse(A); } if (best.y < p.y - 90 && ad < 160 && p.g) m |= J; }
    else { if (ad < 170) { run(p.x - Math.sign(dx) * 100); if ((p.x < a.x0 + 60 || p.x > a.x1 - 60) && p.g) { m = J; } } else if (ad > 380) run(best.x); else if (Math.sign(dx) !== p.f) run(best.x); if (ad >= 60 && Math.sign(dx) === p.f) m |= A; }
    return m;
  }
}

/** Authored walkthroughs: the intended solution to every level. Coordinates are tiles; y is the ground row. */
export const WALKTHROUGH: Record<number, Leg[]> = {
  1: [
    { wait: 30 }, { both: [21, 10, 20, 10] }, { both: [28, 12, 27, 12] }, { who: 'cian', x: 44, y: 12 }, { who: 'cian', x: 49, y: 12 }, { who: 'sarah', x: 48, y: 12 },
    { both: [57, 12, 58, 12] }, { who: 'sarah', x: 68, y: 12 }, { who: 'sarah', x: 58, y: 12 }, { act: ['sarah', R, 6] }, { act: ['sarah', S, 4] }, { who: 'cian', x: 69, y: 12 }, { who: 'sarah', x: 70, y: 12 },
    { who: 'sarah', x: 78, y: 12, r: 24 }, { who: 'cian', x: 86, y: 12 }, { who: 'sarah', x: 90, y: 12 },
    { both: [100, 12, 99, 12] }, { who: 'cian', x: 110, y: 12 }, { who: 'sarah', x: 110, y: 12 }, { who: 'cian', x: 119, y: 9 }, { who: 'sarah', x: 118, y: 9 },
    { both: [140, 9, 139, 9] }, { wait: 60 }, { who: 'cian', x: 150, y: 11 }, { wait: 230 }, { who: 'sarah', x: 151, y: 11 },
    { who: 'cian', x: 161, y: 11, r: 24 }, { who: 'sarah', x: 156, y: 11, r: 24 }, { wait: 40 }, { both: [181, 11, 179, 11] }, { who: 'cian', x: 180, y: 11 },
  ],
  2: [
    { wait: 30 }, { both: [24, 15, 23, 15] }, { both: [43, 15, 42, 15] }, { who: 'sarah', x: 45, y: 15 }, { light: [R, 16] }, { wait: 20 },
    { who: 'cian', x: 56, y: 15 }, { who: 'sarah', x: 56, y: 15 }, { both: [70, 15, 69, 15] }, { who: 'cian', x: 84, y: 13 }, { who: 'sarah', x: 84, y: 13 },
    { who: 'cian', x: 94, y: 13 }, { who: 'sarah', x: 90, y: 7 }, { who: 'sarah', x: 103, y: 7 }, { who: 'cian', x: 108, y: 13 }, { who: 'sarah', x: 108, y: 13 },
    { both: [128, 10, 127, 10] }, { who: 'cian', x: 138, y: 9 }, { wait: 230 }, { who: 'sarah', x: 138, y: 9 }, { both: [151, 9, 150, 9] }, { who: 'cian', x: 161, y: 5 }, { who: 'sarah', x: 161, y: 5 },
    { who: 'cian', x: 170, y: 5 }, { who: 'sarah', x: 160, y: 5 }, { light: [R, 15] }, { wait: 20 }, { who: 'cian', x: 175, y: 5 }, { who: 'sarah', x: 178, y: 5 },
    { both: [201, 13, 200, 13] }, { who: 'cian', x: 208, y: 13 }, { who: 'sarah', x: 208, y: 13 }, { fight: 'clank' }, { both: [243, 13, 242, 13] },
  ],
  3: [
    { wait: 30 }, { both: [18, 15, 17, 15] }, { both: [30, 15, 29, 15] }, { both: [40, 12, 39, 12] }, { who: 'cian', x: 46, y: 14 }, { wait: 230 }, { who: 'sarah', x: 46, y: 14 }, { both: [55, 11, 56, 11] }, { both: [63, 11, 62, 11] }, { both: [70, 15, 69, 15] },
    { who: 'cian', x: 85, y: 15, r: 24 }, { who: 'sarah', x: 77, y: 15 }, { light: [R, 16] }, { wait: 20 }, { who: 'cian', x: 91, y: 15 }, { who: 'sarah', x: 94, y: 15, r: 24 },
    { who: 'cian', x: 120, y: 15, r: 24 }, { who: 'sarah', x: 122, y: 15 }, { both: [137, 15, 136, 15] }, { who: 'cian', x: 150, y: 15, r: 24 }, { who: 'sarah', x: 139, y: 9 }, { who: 'sarah', x: 152, y: 9, r: 24 }, { who: 'sarah', x: 162, y: 15 },
    { both: [170, 15, 169, 15] }, { who: 'cian', x: 180, y: 15 }, { who: 'sarah', x: 180, y: 15 }, { fight: 'ambush' }, { both: [208, 15, 207, 15] }, { both: [226, 15, 225, 15] },
  ],
  4: [
    { wait: 30 }, { both: [19, 56, 18, 56] }, { both: [33, 56, 32, 56] }, { who: 'sarah', x: 43, y: 56, r: 40 }, { who: 'cian', x: 47, y: 53 }, { who: 'sarah', x: 46, y: 53 },
    { who: 'sarah', x: 59, y: 47 }, { who: 'cian', x: 60, y: 47 }, { who: 'sarah', x: 65, y: 45 }, { who: 'cian', x: 64, y: 45 },
    { who: 'sarah', x: 60, y: 39 }, { who: 'cian', x: 60, y: 39 }, { who: 'cian', x: 43, y: 33 }, { who: 'sarah', x: 44, y: 33 }, { who: 'cian', x: 58, y: 30 }, { who: 'sarah', x: 57, y: 30 },
    { who: 'sarah', x: 69, y: 24 }, { who: 'cian', x: 68, y: 24 }, { who: 'sarah', x: 62, y: 21 }, { light: [L, 13] }, { wait: 20 },
    { who: 'cian', x: 50, y: 21 }, { who: 'sarah', x: 51, y: 21 }, { who: 'sarah', x: 46, y: 15 }, { who: 'cian', x: 47, y: 15 }, { who: 'sarah', x: 66, y: 10 }, { who: 'cian', x: 67, y: 10 }, { both: [77, 10, 76, 10] },
    { both: [90, 10, 89, 10] }, { who: 'cian', x: 102, y: 10 }, { who: 'sarah', x: 102, y: 10 }, { who: 'cian', x: 110, y: 10, r: 24 }, { who: 'sarah', x: 105, y: 10, r: 24 }, { wait: 40 },
    { who: 'cian', x: 117.5, y: 10 }, { who: 'sarah', x: 117.5, y: 10 }, { fight: 'guard' }, { both: [149, 10, 148, 10] },
  ],
  5: [
    { wait: 30 }, { both: [16, 14, 15, 14] }, { who: 'cian', x: 28, y: 14 }, { who: 'sarah', x: 28, y: 14 }, { who: 'cian', x: 45, y: 14 }, { who: 'sarah', x: 45, y: 14 },
    { who: 'cian', x: 51, y: 14, r: 24 }, { who: 'sarah', x: 45, y: 14 }, { light: [R, 16] }, { wait: 20 }, { both: [57, 14, 56, 14] },
    { who: 'cian', x: 68, y: 14 }, { wait: 230 }, { who: 'sarah', x: 68, y: 14 }, { both: [76, 14, 75, 14] }, { who: 'cian', x: 81, y: 14 }, { who: 'sarah', x: 81, y: 14 }, { fight: 'boss' },
  ],
};

export function solve(level: number) { const p = new Pilot(level); for (let i = 0; i < 40; i++) p.tick(0, 0); p.run(WALKTHROUGH[level]); for (let i = 0; i < 5; i++) p.tick(0, 0); return p; }

/** Which golden feathers can be collected by leaving the walkthrough at its closest points. */
export function feathers(level: number): Record<string, string> {
  const items = getLevel(level).items.map((q, i) => ({ q, i })).filter((o) => o.q.k === 'golden'), snaps: WorldState[] = [];
  const p = new Pilot(level);
  for (const leg of WALKTHROUGH[level]) { if ('fight' in leg) snaps.push(clone(p.w.s)); p.run([leg]); if (!p.w.s.m.done) snaps.push(clone(p.w.s)); }
  const out: Record<string, string> = {};
  for (const { q } of items) {
    const tries = snaps.flatMap((s) => HEROES.map((h) => ({ s, h, d: Math.abs(s.p[h].x - q.x) + Math.abs(s.p[h].y - q.y) }))).sort((a, b) => a.d - b.d).slice(0, 6);
    const key = `${Math.floor(q.x / 48)},${Math.floor(q.y / 48)}`; out[key] = 'unreachable';
    for (const t of tries) { const a = new Pilot(level, clone(t.s)), had = a.w.s.m.golden; try { a.goto(t.h, q.x / 48 - 0.5, q.y / 48 + 0.5, 30, 'feather', (s) => s.m.golden > had, 6000); out[key] = `${t.h} in ${a.log.length} ticks`; break; } catch { /* try from the next closest point */ } }
  }
  return out;
}
export { HEROES };
