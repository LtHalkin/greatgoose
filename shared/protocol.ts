import type { GameEvent, Hero, LevelStats, WorldState } from './types.ts';

export const PROTOCOL = 2;
export const ROOM_CODE = /^[BCDFGHJKLMNPQRSTVWXZ2-9]{5}$/;
export const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ23456789';

export type Stage = 'lobby' | 'scene' | 'level' | 'results' | 'gameover' | 'victory';
export type PauseWhy = 'menu' | 'away' | 'disconnect' | 'countdown';

export interface SeatView { char: Hero | null; ready: boolean; online: boolean }
export interface RoomView {
  code: string; you: 0 | 1; host: 0 | 1; seats: [SeatView | null, SeatView | null];
  stage: Stage; level: number; unlocked: number;
  /** You are an admin, and whether an admin is playing without a partner right now. */ admin: boolean; solo: boolean;
  scene?: { id: string; line: number; votes: number; skips: number };
  paused?: { why: PauseWhy; by: 0 | 1 | null };
  results?: LevelStats & { cont: number };
  totals: { score: number; golden: number[]; time: number; deaths: number };
}

export type ClientMsg =
  | { t: 'hello'; v: number; token: string }
  | { t: 'pick'; char: Hero | null }
  | { t: 'ready'; on: boolean }
  | { t: 'start'; level: number }
  | { t: 'in'; e: number; k: number; b: number[] }
  | { t: 'next' } | { t: 'skip' } | { t: 'cont' } | { t: 'retry' } | { t: 'lobby' }
  | { t: 'pause'; why: 'menu' | 'away' } | { t: 'resume' } | { t: 'warp' } | { t: 'leave' }
  | { t: 'admin'; do: 'fly' | 'god' | 'skip' } | { t: 'admin'; do: 'level'; level: number }
  | { t: 'ping'; c: number };

export type ServerMsg =
  | { t: 'room'; r: RoomView }
  | { t: 'snap'; e: number; k: number; full?: WorldState; d?: Patch; ev?: GameEvent[]; a: [number, number] }
  | { t: 'pong'; c: number }
  | { t: 'toast'; m: string }
  | { t: 'err'; code: 'missing' | 'full' | 'version' | 'replaced'; m: string };

/** Close codes the client treats as final (no automatic reconnect). */
export const CLOSE = { missing: 4404, full: 4409, replaced: 4001, left: 4000, bad: 4400 } as const;

// ------------------------------------------------------------------ delta sync
/** group -> { key: value } with removed keys listed under `-group`. */
export type Patch = Record<string, unknown>;
const DICTS = ['p', 'e', 's', 'b', 'dr', 'sig', 'th', 'got'] as const;
type Seen = Record<string, Record<string, string | number>>;

/** Sends only entries that changed since the previous snapshot. The socket is ordered, so this is lossless. */
export class DeltaEncoder {
  private seen: Seen | null = null;
  reset() { this.seen = null; }
  encode(s: WorldState): { full?: WorldState; d?: Patch } {
    const first = !this.seen;
    const seen: Seen = (this.seen ??= Object.fromEntries(DICTS.map((k) => [k, {}])) as Seen);
    seen.m ??= {};
    const d: Patch = { rng: s.rng, n: s.n };
    for (const g of DICTS) {
      const cur = s[g] as Record<string, unknown>, old = seen[g];
      let ch: Record<string, unknown> | null = null;
      for (const k in cur) {
        const v = cur[k], sig = typeof v === 'number' ? v : JSON.stringify(v);
        if (old[k] !== sig) { old[k] = sig; (ch ??= {})[k] = v; }
      }
      const gone: string[] = [];
      for (const k in old) if (!(k in cur)) { gone.push(k); delete old[k]; }
      if (ch) d[g] = ch;
      if (gone.length) d['-' + g] = gone;
    }
    const m = JSON.stringify(s.m);
    if (seen.m.all !== m) { seen.m.all = m; d.m = s.m; }
    return first ? { full: s } : { d };
  }
}

export function applyPatch(s: WorldState, tick: number, d: Patch) {
  s.t = tick; s.rng = d.rng as number; s.n = d.n as number;
  for (const g of DICTS) {
    const cur = s[g] as Record<string, unknown>;
    for (const k of (d['-' + g] as string[] | undefined) ?? []) delete cur[k];
    const ch = d[g] as Record<string, unknown> | undefined;
    if (ch) for (const k in ch) cur[k] = ch[k];
  }
  if (d.m) s.m = d.m as WorldState['m'];
}
