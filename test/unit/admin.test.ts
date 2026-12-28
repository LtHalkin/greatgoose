import { describe, expect, it } from 'vitest';
import { BTN, HEROES, MAX_HP, TILE, other, type Hero } from '../../shared/types.ts';
import { World } from '../../shared/world.ts';
import { getLevel } from '../../shared/levels/index.ts';

const { L, R, J, D, A } = BTN;
const alone = (level: number, me: Hero, fly = true) => { const w = new World(getLevel(level)); w.power(me, { fly, god: true, out: false }); w.power(other(me), { fly: false, god: false, out: true }); return w; };
const step = (w: World, me: Hero, mask: number) => { w.step({ cian: me === 'cian' ? mask : 0, sarah: me === 'sarah' ? mask : 0 }); const ev = w.events.map((e) => e.k); w.events = []; w.s.m.scene = ''; return ev; };

/** Flies at whatever needs doing: enemies while locked in a fight, otherwise the exit. */
function finish(level: number, me: Hero) {
  const w = alone(level, me), l = w.level, events = new Set<string>(); let t = 0;
  for (; t < 60 * 60 * 6 && !w.s.m.done; t++) {
    const p = w.s.p[me], a = w.arena(), left = l.arenas.find((q) => w.s.th['A' + q.id] !== 2); let x: number, y: number, hit = false;
    if (a) {
      const e = Object.values(w.s.e).filter((q) => q.x > a.x0 && q.x < a.x1).sort((q, z) => Math.abs(q.x - p.x) - Math.abs(z.x - p.x))[0];
      if (e) { const gap = me === 'cian' ? 50 : 160, side = e.x - gap < a.x0 + 30 ? 1 : p.x < e.x || e.x + gap > a.x1 - 30 ? -1 : 1; x = e.x + side * gap; y = Math.min(a.floor, e.y); hit = Math.abs(x - p.x) < 30 && Math.abs(y - p.y) < 40; if (hit) { for (const k of step(w, me, (side < 0 ? R : L) | A)) events.add(k); continue; } } else { x = (a.x0 + a.x1) / 2; y = a.floor - 100; }
    } else if (left) { x = (left.x0 + left.x1) / 2; y = left.floor - 40; } else { x = l.exit.x; y = l.exit.y - 20; }
    for (const k of step(w, me, (x > p.x + 9 ? R : x < p.x - 9 ? L : 0) | (y < p.y - 9 ? J : y > p.y + 9 ? D : 0))) events.add(k);
  }
  return { w, t, events };
}

describe('playing alone as an admin', () => {
  for (const level of [1, 2, 3, 4, 5]) for (const me of HEROES) it(`${me} can finish level ${level} without a partner`, () => {
    const { w, events } = finish(level, me);
    expect(w.s.m.done).toBeGreaterThan(0); expect(w.s.p[me].hp).toBe(MAX_HP); expect(w.s.m.deaths).toBe(0);
    if (level === 5) expect([...events]).toEqual(expect.arrayContaining(['rage1', 'rage2', 'doom', 'rescue', 'bossko']));
  });
  it('leaves the missing hero out of the world', () => {
    const w = alone(1, 'cian'), x = w.s.p.sarah.x; for (let i = 0; i < 200; i++) w.step({ cian: R, sarah: R | A });
    expect(w.s.p.sarah.x).toBe(x); expect(w.alive('sarah')).toBe(false);
  });
  it('brings a joining partner in next to the player', () => {
    const w = alone(1, 'cian', false); for (let i = 0; i < 90; i++) step(w, 'cian', R);
    w.power('sarah', { fly: false, god: false, out: false }); const { cian, sarah } = w.s.p;
    expect(w.alive('sarah')).toBe(true); expect(sarah.hp).toBe(MAX_HP); expect(Math.abs(sarah.x - cian.x)).toBeLessThan(200);
  });
});

describe('admin powers', () => {
  it('flies up, sinks and hovers', () => {
    const w = alone(1, 'sarah'), y = w.s.p.sarah.y; for (let i = 0; i < 30; i++) step(w, 'sarah', J);
    const top = w.s.p.sarah.y; expect(top).toBeLessThan(y - 250); for (let i = 0; i < 60; i++) step(w, 'sarah', 0); expect(w.s.p.sarah.y).toBe(top);
    for (let i = 0; i < 10; i++) step(w, 'sarah', D); expect(w.s.p.sarah.y).toBeGreaterThan(top + 60);
  });
  it('never leaves you stuck in a wall when you stop flying', () => {
    for (const me of HEROES) for (const level of [1, 3, 5]) {
      const w = alone(level, me), p = w.s.p[me]; p.y = w.level.h * TILE - 40;
      w.power(me, { fly: false, god: true, out: false }); const x = p.x; for (let i = 0; i < 60; i++) step(w, me, 0);
      let moved = 0; for (let i = 0; i < 90; i++) { step(w, me, i < 45 ? R | J : L | J); moved = Math.max(moved, Math.abs(p.x - x)); }
      expect(moved).toBeGreaterThan(20);
    }
  });
  it('infinite health stops every kind of damage, and only for the admin', () => {
    const w = new World(getLevel(1)); w.power('cian', { fly: false, god: true, out: false });
    expect(w.hurt('cian', 1)).toBe(false); expect(w.hurt('sarah', 1)).toBe(true); expect(w.s.p.cian.hp).toBe(MAX_HP); expect(w.s.p.sarah.hp).toBe(MAX_HP - 1);
    w.s.p.cian.y = w.level.liquid + 100; w.step({ cian: 0, sarah: 0 }); expect(w.s.p.cian.hp).toBe(MAX_HP);
  });
  it('keeps boss defences when two people play', () => {
    const w = new World(getLevel(5)); w.power('sarah', { fly: true, god: true, out: false }); w.s.e = { b: { ...w.makeEnemy('fredo', 500, 500), st: 'idle' } };
    w.damage('b', 1, 'spark', 'sarah', 1); expect(w.s.e.b.hp).toBe(150); w.power('cian', { fly: false, god: false, out: true }); w.damage('b', 1, 'spark', 'sarah', 1); expect(w.s.e.b.hp).toBe(149);
  });
});
