import { describe, expect, it } from 'vitest';
import { BTN, MAX_HP, TILE, type LevelDef } from '../../shared/types.ts';
import { World, clone } from '../../shared/world.ts';
import { DeltaEncoder, applyPatch } from '../../shared/protocol.ts';
import { getLevel } from '../../shared/levels/index.ts';
import { SCENES } from '../../shared/story.ts';

const { L, R, J, A, S } = BTN;
/** A flat test floor with nothing on it. */
function flat(over: Partial<LevelDef> = {}): LevelDef {
  const w = 60, h = 16, grid = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) for (let y = 12; y < h; y++) grid[y * w + x] = 1;
  return { ...getLevel(1), w, h, grid, start: { x: 10 * TILE, y: 12 * TILE }, liquid: 9999, movers: [], cracks: [], gates: [], plates: [], crystals: [], crumbles: [], springs: [], enemies: [], items: [], checkpoints: [], npcs: [], triggers: [], arenas: [], secrets: [], exit: { x: 58 * TILE, y: 12 * TILE, kind: 'door' }, ooze: undefined, ...over };
}
const run = (w: World, n: number, c = 0, s = 0) => { const ev: string[] = []; for (let i = 0; i < n; i++) { w.step({ cian: c, sarah: s }); ev.push(...w.events.map((e) => e.k)); w.events = []; } return ev; };

describe('movement and collision', () => {
  it('runs, stops and stands on the ground', () => {
    const w = new World(flat()); run(w, 20); const x = w.s.p.cian.x;
    expect(w.s.p.cian.y).toBe(12 * TILE);
    run(w, 30, R); expect(w.s.p.cian.x).toBeGreaterThan(x + 100);
    run(w, 40); expect(w.s.p.cian.vx).toBe(0);
  });
  it('is stopped by walls', () => {
    const l = flat(); for (let y = 0; y < 12; y++) l.grid[y * l.w + 14] = 1;
    const w = new World(l); run(w, 120, R, R);
    for (const h of ['cian', 'sarah'] as const) { expect(w.s.p[h].x).toBeLessThan(14 * TILE); expect(w.s.p[h].x).toBeGreaterThan(13 * TILE); }
  });
  it('jumps higher when jump is held', () => {
    const peak = (hold: number) => { const w = new World(flat()); run(w, 20); let top = 1e9; for (let i = 0; i < 70; i++) { w.step({ cian: i < hold ? J : 0, sarah: 0 }); top = Math.min(top, w.s.p.cian.y); } return 12 * TILE - top; };
    expect(peak(40)).toBeGreaterThan(peak(3) + 30);
    expect(peak(40)).toBeGreaterThan(2 * TILE);
  });
  it('falling in water costs a heart, not the level', () => {
    const l = flat({ liquid: 13 * TILE }); for (let x = 14; x < 20; x++) for (let y = 12; y < 16; y++) l.grid[y * l.w + x] = 0;
    const w = new World(l), ev = run(w, 160, R); expect(ev).toContain('splash'); expect(w.s.p.cian.hp).toBeLessThan(MAX_HP);
  });
});

describe('abilities', () => {
  const crack = { id: 'k1', x: 14 * TILE, y: 10 * TILE, w: TILE, h: 2 * TILE };
  it("only Cian's charge breaks cracked walls", () => {
    const a = new World(flat({ cracks: [crack] })); run(a, 20); run(a, 1, R | S); expect(run(a, 60, R)).toContain('crack');
    const b = new World(flat({ cracks: [crack] })); run(b, 20); expect(run(b, 200, R | A, R | A)).not.toContain('crack'); expect(b.s.p.cian.x).toBeLessThan(crack.x);
  });
  it("only Sarah's stars wake crystals", () => {
    const l = { crystals: [{ id: 'c1', x: 16 * TILE, y: 11.4 * TILE, ch: 'go', dur: 100 }] };
    const a = new World(flat(l)); run(a, 20); expect(run(a, 80, 0, A | R)).toContain('crystal'); expect(a.on('go')).toBeTruthy();
    const b = new World(flat(l)); run(b, 20); expect(run(b, 150, A | R)).not.toContain('crystal');
  });
  it('a star bridge holds both heroes over a gap', () => {
    const l = flat(); for (let x = 13; x < 16; x++) for (let y = 12; y < 16; y++) l.grid[y * l.w + x] = 0;
    const w = new World(l); run(w, 20);
    while (w.s.p.sarah.x < 12.6 * TILE) w.step({ cian: 0, sarah: R });
    expect(run(w, 2, 0, S)).toContain('bridge'); expect(Object.keys(w.s.b)).toHaveLength(1);
    const b = Object.values(w.s.b)[0]; w.s.p.cian.x = w.s.p.sarah.x = b.x; w.s.p.cian.y = w.s.p.sarah.y = b.y - 20; run(w, 30);
    expect(w.s.p.cian.g).toBe(1); expect(w.s.p.sarah.g).toBe(1);
  });
  it('both abilities are limited by a cooldown', () => {
    const w = new World(flat()); run(w, 20); const ev: string[] = []; for (let i = 0; i < 40; i++) ev.push(...run(w, 1, i % 2 ? S : 0, i % 2 ? S : 0));
    expect(ev.filter((k) => k === 'charge')).toHaveLength(1); expect(ev.filter((k) => k === 'bridge').length).toBeLessThanOrEqual(2);
  });
});

describe('teamwork, health and lives', () => {
  const plates = [{ id: 'p1', x: 12 * TILE, y: 12 * TILE, ch: 'a', latch: false }, { id: 'p2', x: 20 * TILE, y: 12 * TILE, ch: 'b', latch: false }];
  it('a two-plate gate needs both heroes', () => {
    const w = new World(flat({ plates, gates: [{ id: 'g', x: 30 * TILE, y: 9 * TILE, w: TILE, h: 3 * TILE, chs: ['a', 'b'], latch: true }] })); run(w, 10);
    w.s.p.cian.x = plates[0].x; expect(run(w, 30)).not.toContain('gate');
    w.s.p.sarah.x = plates[1].x; expect(run(w, 30)).toContain('gate');
  });
  it('enemies hurt, then give a moment of safety', () => {
    const w = new World(flat({ enemies: [{ id: 'e1', k: 'mud', x: 11 * TILE, y: 12 * TILE, f: -1 }] })); const ev = run(w, 60);
    expect(ev.filter((k) => k === 'hurt').length).toBeGreaterThan(0); for (const h of ['cian', 'sarah'] as const) expect(w.s.p[h].hp).toBeGreaterThanOrEqual(MAX_HP - 1);
  });
  it('running out of hearts costs a shared life and ends the game at zero', () => {
    const w = new World(flat()); run(w, 5); const lives = w.s.m.lives;
    const l = flat({ enemies: [{ id: 'e1', k: 'shell', x: 10 * TILE, y: 12 * TILE, f: -1 }] }), d = new World(l); d.s.p.cian.hp = 1; run(d, 200); expect(d.s.m.lives).toBeLessThan(lives);
    const o = new World(l); o.s.p.cian.hp = 1; o.s.m.lives = 1; expect(run(o, 300)).toContain('gameover'); expect(o.s.m.over).toBeGreaterThan(0);
  });
});

describe('network protocol', () => {
  it('delta snapshots rebuild the exact server state', () => {
    const w = new World(getLevel(2)), enc = new DeltaEncoder(); let copy = clone(enc.encode(w.s).full!), bytes = 0;
    for (let i = 0; i < 1200; i++) {
      w.step({ cian: [R, R | J, R | A, S, L][(i >> 4) % 5], sarah: [R, A, R | J, S, 0][(i >> 5) % 5] }); w.s.m.scene = '';
      if (i % 2) { const { d } = enc.encode(w.s), wire = JSON.stringify(d); bytes += wire.length; applyPatch(copy, w.s.t, JSON.parse(wire)); expect(JSON.stringify(sort(copy))).toBe(JSON.stringify(sort(w.s))); }
    }
    expect(bytes / 600).toBeLessThan(1600); // average snapshot stays small
  });
});
function sort(v: unknown): unknown { return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, q]) => [k, sort(q)])) : v; }

describe('story', () => {
  it('captures the friends in the betrayal and frees them in the ending', () => {
    const b = SCENES.betrayal; expect(b.cast.fredo?.evil).toBeFalsy(); expect(b.lines.some((l) => l.set?.fredo?.evil)).toBe(true); expect(b.lines.some((l) => l.set?.gooise?.caged && l.set?.pengiu?.caged)).toBe(true);
    expect(SCENES.ending.cast.gooise?.caged).toBeFalsy(); expect(SCENES.ending.cast.fredo?.evil).toBeFalsy();
  });
});
