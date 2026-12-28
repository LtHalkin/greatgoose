import {
  FOREVER, T_EMPTY, T_PLAT, T_SOLID, T_SPIKE, TILE,
  type EnemyKind, type LevelDef, type PowerKind, type ThemeName,
} from '../types.ts';

/** Levels are written in tile units. `y` for anything that stands is the row of the ground it stands on. */
export class Builder {
  d: LevelDef;
  private n = 0;
  constructor(o: { id: number; name: string; tagline: string; w: number; h: number; liquid: number; zones: [number, ThemeName][] }) {
    this.d = {
      id: o.id, name: o.name, tagline: o.tagline, w: o.w, h: o.h, grid: new Uint8Array(o.w * o.h),
      zones: o.zones.map(([x, theme]) => ({ x: x * TILE, theme })), start: { x: 0, y: 0 }, liquid: o.liquid * TILE,
      movers: [], cracks: [], gates: [], plates: [], crystals: [], crumbles: [], springs: [], enemies: [], items: [],
      checkpoints: [], npcs: [], triggers: [], arenas: [], secrets: [], decos: [], exit: { x: 0, y: 0, kind: 'none' }, seed: 1000 + o.id * 77,
    };
  }
  private id(p: string) { return p + this.n++; }
  private cx(x: number) { return (x + 0.5) * TILE; }
  fill(x: number, y: number, w: number, h: number, t = T_SOLID) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.d.w && j < this.d.h) this.d.grid[j * this.d.w + i] = t;
    return this;
  }
  start(x: number, y: number) { this.d.start = { x: this.cx(x), y: y * TILE }; return this; }
  ground(x0: number, x1: number, y: number) { return this.fill(x0, y, x1 - x0 + 1, this.d.h - y); }
  block(x: number, y: number, w: number, h: number) { return this.fill(x, y, w, h); }
  carve(x: number, y: number, w: number, h: number) { return this.fill(x, y, w, h, T_EMPTY); }
  plat(x0: number, x1: number, y: number) { return this.fill(x0, y, x1 - x0 + 1, 1, T_PLAT); }
  spikes(x0: number, x1: number, ground: number) { return this.fill(x0, ground - 1, x1 - x0 + 1, 1, T_SPIKE); }
  crack(x: number, y: number, w: number, h: number) { this.d.cracks.push({ id: this.id('k'), x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE }); return this; }
  /** Solid wall from the ceiling down to a door that fills rows y..y+h-1. */
  gate(x: number, y: number, h: number, chs: string[], latch = false, ceiling = 0) {
    this.block(x, ceiling, 1, y - ceiling);
    this.d.gates.push({ id: this.id('g'), x: x * TILE, y: y * TILE, w: TILE, h: h * TILE, chs, latch });
    return this;
  }
  plate(x: number, y: number, ch: string, latch = false, showCh?: string) { this.d.plates.push({ id: this.id('q'), x: this.cx(x), y: y * TILE, ch, latch, showCh }); return this; }
  crystal(x: number, y: number, ch: string, dur = FOREVER) { this.d.crystals.push({ id: this.id('y'), x: this.cx(x), y: this.cx(y), ch, dur }); return this; }
  mover(x: number, y: number, w: number, dx: number, dy: number, period: number, phase = 0, ch?: string) {
    this.d.movers.push({ id: this.id('m'), x: x * TILE, y: y * TILE, w: w * TILE, dx: dx * TILE, dy: dy * TILE, period, phase, ch }); return this;
  }
  crumble(x: number, y: number, w: number) { this.d.crumbles.push({ id: this.id('c'), x: x * TILE, y: y * TILE, w: w * TILE }); return this; }
  spring(x: number, y: number, v = 19) { this.d.springs.push({ id: this.id('z'), x: this.cx(x), y: y * TILE, v }); return this; }
  enemy(k: EnemyKind, x: number, y: number, f: 1 | -1 = -1) { this.d.enemies.push({ id: this.id('e'), k, x: this.cx(x), y: y * TILE, f }); return this; }
  coins(x: number, y: number, n: number, arc = 0) {
    for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0; this.d.items.push({ id: this.id('i'), k: 'coin', x: this.cx(x + i), y: this.cx(y - Math.sin(u * Math.PI) * arc) }); }
    return this;
  }
  power(k: PowerKind | 'golden', x: number, y: number) { this.d.items.push({ id: this.id('i'), k, x: this.cx(x), y: this.cx(y) }); return this; }
  checkpoint(x: number, y: number) { this.d.checkpoints.push({ id: this.id('p'), x: this.cx(x), y: y * TILE }); return this; }
  npc(who: 'fredo' | 'gooise' | 'pengiu' | 'sign', x: number, y: number, text: string, mood?: string, until?: string) { this.d.npcs.push({ id: this.id('n'), who, x: this.cx(x), y: y * TILE, text, mood, until }); return this; }
  trigger(id: string, x: number, o: { scene?: string; ooze?: boolean; both?: boolean; y0?: number; y1?: number }) { this.d.triggers.push({ id, x: x * TILE, ...o, y0: o.y0 !== undefined ? o.y0 * TILE : undefined, y1: o.y1 !== undefined ? o.y1 * TILE : undefined }); return this; }
  arena(id: string, x0: number, x1: number, floor: number, waves: [EnemyKind, number, number][][], title: string, scene?: string) {
    this.d.arenas.push({ id, x0: x0 * TILE, x1: x1 * TILE, floor: floor * TILE, ch: id, title, scene, waves: waves.map((w) => w.map(([k, x, y]) => ({ k, x: this.cx(x), y: y * TILE }))) }); return this;
  }
  secret(x: number, y: number, w: number, h: number) { this.d.secrets.push({ x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE }); return this; }
  deco(k: string, x: number, y: number, s = 1, t?: string, front = false) { this.d.decos.push({ k, x: this.cx(x), y: y * TILE, s, t, front }); return this; }
  decos(k: string, y: number, xs: number[], s = 1) { xs.forEach((x, i) => this.deco(k, x, y, s * (0.85 + ((i * 37) % 30) / 100))); return this; }
  exit(x: number, y: number, kind: 'pearl' | 'door' | 'none') { this.d.exit = { x: this.cx(x), y: y * TILE, kind }; return this; }
}
