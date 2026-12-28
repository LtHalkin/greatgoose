import { describe, expect, it } from 'vitest';
import { TILE, T_SOLID } from '../../shared/types.ts';
import { getLevel } from '../../shared/levels/index.ts';
import { World } from '../../shared/world.ts';
import { tileAt } from '../../shared/physics.ts';
import { feathers, solve } from './planner.ts';

export function checkLevel(n: number) {
  const l = getLevel(n);
  describe(`level ${n}: ${l.name}`, () => {
    it('is built correctly', () => {
      expect(l.checkpoints.length).toBeGreaterThan(0);
      expect(l.items.filter((i) => i.k === 'golden')).toHaveLength(3);
      // a cracked wall drawn over solid ground would reveal more wall
      for (const c of l.cracks) for (let x = c.x / TILE; x < (c.x + c.w) / TILE; x++) for (let y = c.y / TILE; y < (c.y + c.h) / TILE; y++) expect(tileAt(l, x, y), `crack at ${x},${y}`).not.toBe(T_SOLID);
      const channels = new Set([...l.plates.map((p) => p.ch), ...l.crystals.map((c) => c.ch), ...l.arenas.flatMap((a) => [a.ch, a.id])]);
      for (const g of l.gates) for (const ch of g.chs) expect(channels.has(ch), `gate channel ${ch}`).toBe(true);
    });
    it('can be finished by two players, and a replay gives the same result', () => {
      const p = solve(n);
      expect(p.w.s.m.done).toBeGreaterThan(0);
      expect(p.w.s.m.over).toBe(0);
      const w = new World(l);
      for (const b of p.log) { w.step({ cian: b & 255, sarah: b >> 8 }); w.s.m.scene = ''; }
      expect(JSON.stringify(w.s)).toBe(JSON.stringify(p.w.s));
    });
    it('has three golden feathers that can all be reached', () => {
      expect(Object.values(feathers(n)).filter((r) => r === 'unreachable')).toEqual([]);
    });
  });
}
