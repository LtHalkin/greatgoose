/** Shared vocabulary for the simulation. Everything in WorldState is plain JSON. */

export const TILE = 48;
export const TPS = 60;
export const TICK_MS = 1000 / TPS;

/** Input bitmask. This is the only gameplay data a client is ever allowed to send. */
export const BTN = { L: 1, R: 2, J: 4, D: 8, A: 16, S: 32, E: 64 } as const;
export const BTN_ALL = 127;

export type Hero = 'cian' | 'sarah';
export const HEROES: Hero[] = ['cian', 'sarah'];
export const other = (h: Hero): Hero => (h === 'cian' ? 'sarah' : 'cian');

export const MAX_HP = 5;
export const START_LIVES = 5;
export const FOREVER = 1e9;

/** Tile codes in LevelDef.grid */
export const T_EMPTY = 0;
export const T_SOLID = 1;
export const T_PLAT = 2;
export const T_SPIKE = 3;

export type ThemeName = 'meadow' | 'forest' | 'snow' | 'marsh' | 'castle' | 'throne';
export type EnemyKind = 'mud' | 'buzz' | 'spit' | 'shell' | 'wisp' | 'frog' | 'clank' | 'fredo';
export type PowerKind = 'heart' | 'shield' | 'feather' | 'egg' | 'life';
export type Rect = { x: number; y: number; w: number; h: number };

export interface MoverDef { id: string; x: number; y: number; w: number; dx: number; dy: number; period: number; phase: number; ch?: string }
export interface CrackDef extends Rect { id: string }
export interface GateDef extends Rect { id: string; chs: string[]; latch: boolean }
export interface PlateDef { id: string; x: number; y: number; ch: string; latch: boolean; showCh?: string }
export interface CrystalDef { id: string; x: number; y: number; ch: string; dur: number }
export interface CrumbleDef { id: string; x: number; y: number; w: number }
export interface SpringDef { id: string; x: number; y: number; v: number }
export interface EnemyDef { id: string; k: EnemyKind; x: number; y: number; f: 1 | -1 }
export interface ItemDef { id: string; k: 'coin' | 'golden' | PowerKind; x: number; y: number }
export interface CheckpointDef { id: string; x: number; y: number }
export interface NpcDef { id: string; who: 'fredo' | 'gooise' | 'pengiu' | 'sign'; x: number; y: number; text: string; mood?: string; f?: 1 | -1; until?: string }
export interface TriggerDef { id: string; x: number; y0?: number; y1?: number; scene?: string; ooze?: boolean; both?: boolean }
export interface ArenaDef { id: string; x0: number; x1: number; floor: number; ch: string; waves: { k: EnemyKind; x: number; y: number }[][]; title?: string; scene?: string }
export interface DecoDef { k: string; x: number; y: number; s?: number; t?: string; front?: boolean }
export interface OozeDef { from: number; to: number; speed: number; x0: number; x1: number }

export interface LevelDef {
  id: number; name: string; tagline: string; w: number; h: number; grid: Uint8Array;
  zones: { x: number; theme: ThemeName }[];
  start: { x: number; y: number };
  liquid: number;
  movers: MoverDef[]; cracks: CrackDef[]; gates: GateDef[]; plates: PlateDef[]; crystals: CrystalDef[];
  crumbles: CrumbleDef[]; springs: SpringDef[]; enemies: EnemyDef[]; items: ItemDef[];
  checkpoints: CheckpointDef[]; npcs: NpcDef[]; triggers: TriggerDef[]; arenas: ArenaDef[];
  secrets: Rect[]; decos: DecoDef[];
  exit: { x: number; y: number; kind: 'pearl' | 'door' | 'none' };
  ooze?: OozeDef;
  seed: number;
}

export interface Player {
  x: number; y: number; vx: number; vy: number; f: 1 | -1;
  /** grounded */ g: 0 | 1;
  hp: number; inv: number; coy: number; jb: number; pb: number;
  /** ticks left in the basic attack, and its cooldown */ atk: number; acd: number;
  /** ticks left in the special, its cooldown, and air charges left */ sp: number; scd: number; sc: number;
  ride: string; drop: number; dead: number;
  sh: number; fea: number; dj: number; egg: number; emo: number; hurt: number;
  /** last safe ground */ sx: number; sy: number;
  coins: number; ko: number;
  /** bounced: jump height is not cut by releasing jump */ bo: number;
  /** Admin powers, and whether this hero is sitting out because an admin plays alone. Set only by the server. */
  fly: 0 | 1; god: 0 | 1; out: 0 | 1;
}

export interface Enemy {
  k: EnemyKind; x: number; y: number; vx: number; vy: number; f: 1 | -1;
  hp: number; arm: number; fl: number; st: string; tm: number; hx: number; hy: number;
  /** Boss extras */ ph?: number; pr?: number[]; tx?: number; ch?: number; n?: number; mx?: number;
}

export interface Shot { k: 'spark' | 'ball' | 'rball' | 'wave' | 'drop' | 'ice'; x: number; y: number; vx: number; vy: number; l: number }
export interface Bridge { x: number; y: number; l: number }
export interface Drop { k: PowerKind; x: number; y: number; vy: number; l: number }

export interface WorldState {
  t: number; rng: number; n: number;
  p: Record<Hero, Player>;
  e: Record<string, Enemy>;
  s: Record<string, Shot>;
  b: Record<string, Bridge>;
  dr: Record<string, Drop>;
  /** channel -> tick until which it is on */ sig: Record<string, number>;
  /** per-object dynamic state: gate openness, broken cracks, mover phase, crumble timers */ th: Record<string, number>;
  got: Record<string, 1>;
  m: { lives: number; score: number; golden: number; cp: string; ooze: number; arena: string; wave: number; over: number; done: number; boss: string; kills: number; deaths: number; scene: string };
}

/** Things that happened, for sound and particles. `id` lets clients de-duplicate predictions. */
export interface GameEvent { k: string; x: number; y: number; id: string; n?: number; who?: Hero }

export interface LevelStats { score: number; golden: number; goldenTotal: number; coins: Record<Hero, number>; kos: Record<Hero, number>; coinsTotal: number; time: number; deaths: number }
