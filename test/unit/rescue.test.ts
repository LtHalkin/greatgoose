import { describe, expect, it } from 'vitest';
import { HEROES, MAX_HP } from '../../shared/types.ts';
import { World } from '../../shared/world.ts';
import { RESCUE_HP } from '../../shared/boss.ts';
import { getLevel } from '../../shared/levels/index.ts';

const nearlyWon = () => {
  const w = new World(getLevel(5)), a = w.level.arenas[0]; w.s.m.arena = a.id; w.s.m.boss = 'b';
  w.s.e = { b: { ...w.makeEnemy('fredo', 98 * 48, a.floor), st: 'frozen', ph: 3, hp: RESCUE_HP + 1, arm: 0, pr: [], ch: 0, n: 1 } };
  HEROES.forEach((h, i) => Object.assign(w.s.p[h], { x: a.x0 + 150 + i * 60, y: a.floor })); return w;
};
const idle = { cian: 0, sarah: 0 };

describe('the rescue by Martin, Cora and Bowie', () => {
  it('leaves both heroes on one heart, then the pets arrive and heal them', () => {
    const w = nearlyWon(); w.damage('b', 40, 'oar', 'cian', 1); let low = false, t = 0;
    for (; t < 400 && !w.s.m.scene; t++) { w.step(idle); low ||= HEROES.every((h) => w.s.p[h].hp === 1 && !w.s.p[h].dead); }
    expect(low).toBe(true); expect(w.s.m.scene).toBe('rescue'); expect(w.s.e.b.st).toBe('pinned'); expect(w.s.e.b.hp).toBe(RESCUE_HP);
    for (const h of HEROES) expect(w.s.p[h].hp).toBe(MAX_HP); expect(w.s.m.deaths).toBe(0);
  });
  it('is won even if nobody swings again, and happens once', () => {
    const w = nearlyWon(); w.s.e.b.hp = 1; let scenes = 0;
    for (let i = 0; i < 2400 && !w.s.m.done; i++) { w.step(idle); if (w.s.m.scene) { scenes++; w.s.m.scene = ''; } }
    expect(scenes).toBe(1); expect(w.s.m.done).toBeGreaterThan(0); expect(w.s.m.deaths).toBe(0);
  });
  it('cannot be beaten or skipped while he is charging up', () => {
    const w = nearlyWon(); w.damage('b', 40, 'oar', 'cian', 1); w.step(idle); expect(w.s.e.b.st).toBe('doom');
    w.damage('b', 40, 'oar', 'cian', 1); expect(w.s.e.b.hp).toBe(RESCUE_HP);
  });
});
