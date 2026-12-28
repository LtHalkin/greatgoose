import { T_PLAT, T_SOLID, TILE, type LevelDef, type MoverDef, type Rect } from './types.ts';

export const FLY = 10;
export const RUN = 5, ACC = 0.85, AIR_ACC = 0.6, FRICTION = 0.72, AIR_FRICTION = 0.94;
export const GRAV = 0.58, FALL_GRAV = 0.7, CUT_GRAV = 1.5, MAX_FALL = 13, JUMP = 13.4;
export const PLAYER_HW = 15, PLAYER_H = 58;
export const CHARGE_SPEED = 10.5, CHARGE_TICKS = 16, CHARGE_CD = 58;
export const BRIDGE_W = 150, BRIDGE_LIFE = 380, BRIDGE_CD = 34, BRIDGE_CHARGES = 2;

/** A one-way surface that players can stand on and that may move. */
export interface Plat { id: string; x: number; y: number; w: number; px: number; py: number }
export interface Body { x: number; y: number; vx: number; vy: number }
export interface MoveResult { ground: boolean; wall: number; ceil: boolean; plat: string; oneway: boolean }

export const r2 = (n: number) => Math.round(n * 100) / 100;

export function tileAt(l: LevelDef, tx: number, ty: number): number {
  if (tx < 0 || tx >= l.w) return T_SOLID;
  if (ty < 0) return l.grid[tx] === T_SOLID ? T_SOLID : 0; // walls reaching the top row extend upward
  if (ty >= l.h) return 0;
  return l.grid[ty * l.w + tx];
}

export function moverPos(m: MoverDef, ticks: number): { x: number; y: number } {
  const s = (1 - Math.cos((ticks / m.period + m.phase) * Math.PI * 2)) / 2;
  return { x: r2(m.x + m.dx * s), y: r2(m.y + m.dy * s) };
}

export const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Moves a feet-anchored box (centre x, feet y) through the level, resolving X then Y. */
export function moveBody(l: LevelDef, o: Body, hw: number, h: number, solids: Rect[], plats: Plat[], dropThrough: boolean): MoveResult {
  const res: MoveResult = { ground: false, wall: 0, ceil: false, plat: '', oneway: false };
  // --- X
  if (o.vx !== 0) {
    let nx = o.x + o.vx;
    const dir = Math.sign(o.vx);
    const edge = nx + dir * hw;
    const tx = Math.floor((dir > 0 ? edge - 0.001 : edge) / TILE);
    const ty0 = Math.floor((o.y - h + 1) / TILE), ty1 = Math.floor((o.y - 1) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      if (tileAt(l, tx, ty) === T_SOLID) {
        nx = dir > 0 ? tx * TILE - hw : (tx + 1) * TILE + hw;
        res.wall = dir; break;
      }
    }
    for (const s of solids) {
      if (nx + hw > s.x && nx - hw < s.x + s.w && o.y > s.y + 1 && o.y - h < s.y + s.h - 1) {
        if (dir > 0 && o.x + hw <= s.x + 12) { nx = s.x - hw; res.wall = dir; }
        else if (dir < 0 && o.x - hw >= s.x + s.w - 12) { nx = s.x + s.w + hw; res.wall = dir; }
      }
    }
    o.x = nx;
    if (res.wall) o.vx = 0;
  }
  // --- Y
  const prevY = o.y;
  let ny = o.y + o.vy;
  const tx0 = Math.floor((o.x - hw + 0.5) / TILE), tx1 = Math.floor((o.x + hw - 0.5) / TILE);
  if (o.vy >= 0) {
    let best = Infinity, bestPlat = '', bestOne = false;
    const r0 = Math.floor((prevY - 0.01) / TILE), r1 = Math.floor(ny / TILE);
    for (let ty = r0; ty <= r1; ty++) {
      const top = ty * TILE;
      if (top < prevY - 0.5 || top > ny) continue;
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = tileAt(l, tx, ty);
        if (t === T_SOLID && top <= best) { best = top; bestPlat = ''; bestOne = false; }
        else if (t === T_PLAT && !dropThrough && top < best) { best = top; bestPlat = ''; bestOne = true; }
      }
    }
    for (const s of solids) {
      if (o.x + hw > s.x && o.x - hw < s.x + s.w && s.y >= prevY - 1 && s.y <= ny && s.y < best) { best = s.y; bestPlat = ''; bestOne = false; }
    }
    if (!dropThrough) for (const p of plats) {
      if (o.x + hw > p.x && o.x - hw < p.x + p.w && p.y >= prevY - 1 - Math.max(0, p.py - p.y) && p.y <= ny + 0.5 && p.y < best) { best = p.y; bestPlat = p.id; bestOne = true; }
    }
    if (best < Infinity) { ny = best; res.ground = true; res.plat = bestPlat; res.oneway = bestOne; o.vy = 0; }
  } else {
    const ty = Math.floor((ny - h) / TILE);
    for (let tx = tx0; tx <= tx1; tx++) if (tileAt(l, tx, ty) === T_SOLID) { ny = (ty + 1) * TILE + h; o.vy = 0; res.ceil = true; break; }
    for (const s of solids) {
      if (o.x + hw > s.x && o.x - hw < s.x + s.w && ny - h < s.y + s.h && prevY - h >= s.y + s.h - 14) { ny = s.y + s.h + h; o.vy = 0; res.ceil = true; }
    }
  }
  o.y = ny;
  return res;
}
