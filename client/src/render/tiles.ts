import { T_PLAT, T_SOLID, T_SPIKE, TILE, type LevelDef, type ThemeName } from '../../../shared/types.ts';
import { INK, poly, type Ctx } from '../art/draw.ts';
import { THEMES, hash, type Theme } from './theme.ts';

const CH = 8, PAD = 14; // chunk size in tiles, and room around it for grass that hangs over the edge
/** Level terrain is painted once into chunk canvases, then blitted. */
export class TileLayer {
  private chunks = new Map<number, HTMLCanvasElement | null>();
  l: LevelDef; res: number;
  constructor(l: LevelDef) { this.l = l; this.res = 0; }
  private lastX = 0;
  theme(tx: number): ThemeName { let t = this.l.zones[0].theme; for (const z of this.l.zones) if (tx * TILE >= z.x) t = z.theme; return t; }
  private at(x: number, y: number) { const l = this.l; if (x < 0 || x >= l.w) return T_SOLID; if (y >= l.h) return l.grid[(l.h - 1) * l.w + x] === T_SOLID ? T_SOLID : 0; if (y < 0) return l.grid[x] === T_SOLID ? T_SOLID : 0; return l.grid[y * l.w + x]; }
  private span(x0: number, y0: number, vw: number, vh: number) { const s = CH * TILE; return { i0: Math.max(0, Math.floor(x0 / s)), i1: Math.min(Math.ceil(this.l.w / CH) - 1, Math.floor((x0 + vw) / s)), j0: Math.max(0, Math.floor(y0 / s)), j1: Math.min(Math.ceil((this.l.h + 18) / CH) - 1, Math.floor((y0 + vh) / s)) }; }
  private get(i: number, j: number) { const k = j * 1000 + i; let q = this.chunks.get(k); if (q === undefined) { q = this.paint(i * CH, j * CH); this.chunks.set(k, q); } return q; }
  private scale(sc: number) { const res = Math.min(2, sc); if (Math.abs(res - this.res) > 0.001) { this.res = res; this.chunks.clear(); } }
  /** Paints one missing chunk around a view. Returns false once there is nothing left to do. */
  prepare(sc: number, x0: number, y0: number, vw: number, vh: number) { this.scale(sc); const v = this.span(x0, y0, vw, vh); for (let j = v.j0; j <= v.j1; j++) for (let i = v.i0; i <= v.i1; i++) if (!this.chunks.has(j * 1000 + i)) { this.get(i, j); return true; } return false; }
  draw(c: Ctx, x0: number, y0: number, vw: number, vh: number) {
    const m = c.getTransform(), sc = m.a, s = CH * TILE; this.scale(sc); const v = this.span(x0, y0, vw, vh), exact = this.res === sc;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (let j = v.j0; j <= v.j1; j++) for (let i = v.i0; i <= v.i1; i++) { const q = this.get(i, j); if (!q) continue; const X = Math.round((i * s - PAD) * sc + m.e), Y = Math.round((j * s - PAD) * sc + m.f); if (exact) c.drawImage(q, X, Y); else c.drawImage(q, X, Y, (q.width / this.res) * sc, (q.height / this.res) * sc); }
    c.restore();
    // get the next piece ready before it is on screen, one per frame, and forget pieces that are far behind
    const ahead = x0 - this.lastX; this.lastX = x0; const dir = ahead < 0 ? -1 : 1; this.prepare(sc, x0 + dir * s * 0.8, y0 - s * 0.4, vw, vh + s * 0.8);
    if (this.chunks.size > 60) for (const k of this.chunks.keys()) { const i = k % 1000, j = Math.floor(k / 1000); if (i < v.i0 - 3 || i > v.i1 + 3 || j < v.j0 - 2 || j > v.j1 + 2) this.chunks.delete(k); }
  }
  private paint(cx: number, cy: number) {
    let any = false;
    for (let y = cy; y < cy + CH; y++) for (let x = cx; x < cx + CH; x++) if (x < this.l.w && y < this.l.h + 18 && this.at(x, y)) any = true;
    if (!any) return null;
    const k = document.createElement('canvas'); k.width = k.height = Math.ceil((CH * TILE + PAD * 2) * this.res);
    const c = k.getContext('2d')!; c.scale(this.res, this.res); c.translate(PAD - cx * TILE, PAD - cy * TILE);
    const each = (f: (x: number, y: number, t: number, T: Theme) => void) => { for (let y = cy; y < cy + CH; y++) for (let x = cx; x < cx + CH; x++) if (x < this.l.w && y < this.l.h + 18) { const t = this.at(x, y); if (t) f(x, y, t, THEMES[this.theme(x)]); } };
    const S = (x: number, y: number) => this.at(x, y) === T_SOLID;
    each((x, y, t, T) => { if (t === T_SOLID) this.body(c, x, y, T, S); else if (t === T_SPIKE) this.spike(c, x, y); });
    each((x, y, t, T) => { if (t === T_SOLID) this.edges(c, x, y, T, S); else if (t === T_PLAT) this.plat(c, x, y, T); });
    return k;
  }
  private body(c: Ctx, x: number, y: number, T: Theme, S: (x: number, y: number) => boolean) {
    const X = x * TILE, Y = y * TILE;
    c.fillStyle = T.dirt; c.fillRect(X - 0.5, Y - 0.5, TILE + 1, TILE + 1);
    if (T.stone) {
      const off = (y % 2) * 24; c.fillStyle = T.dirtL; 
      for (let r = 0; r < 2; r++) for (let q = -1; q < 2; q++) { const bx = q * 48 + (r ? 24 : 0) + (off ? 12 : 0), h = hash(x * 2 + q, y * 2 + r); const a = Math.max(0, bx + 2), b = Math.min(48, bx + 46); if (b <= a) continue; c.fillStyle = h > 0.72 ? T.dirtL : h < 0.25 ? T.dirtD : T.dirt; c.fillRect(X + a, Y + r * 24 + 2, b - a, 20); }
      c.fillStyle = T.dirtD; c.globalAlpha = 0.8; c.fillRect(X, Y + 22.5, 48, 2.5); c.fillRect(X, Y + 46.5, 48, 2); for (let r = 0; r < 2; r++) { const jx = ((r ? 24 : 0) + (off ? 12 : 0) + 47) % 48; c.fillRect(X + jx, Y + r * 24, 2.5, 24); } c.globalAlpha = 1;
    } else {
      for (let i = 0; i < 3; i++) { const h = hash(x * 7 + i, y * 13); if (h > 0.62) continue; const px = X + 8 + hash(x + i * 31, y) * 32, py = Y + 10 + hash(x, y + i * 17) * 30, r = 2.5 + h * 6; c.fillStyle = h < 0.3 ? T.dirtL : T.dirtD; c.globalAlpha = 0.75; c.beginPath(); c.ellipse(px, py, r * 1.35, r * 0.85, h * 3, 0, 7); c.fill(); c.globalAlpha = 1; }
    }
  }
  private edges(c: Ctx, x: number, y: number, T: Theme, S: (x: number, y: number) => boolean) {
    const X = x * TILE, Y = y * TILE, u = !S(x, y - 1), d = !S(x, y + 1), l = !S(x - 1, y), r = !S(x + 1, y);
    c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round';
    const ln = (a: number, b: number, e: number, f: number) => { c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); };
    if (l) { c.fillStyle = T.dirtL; c.globalAlpha = 0.5; c.fillRect(X + 2, Y, 5, TILE); c.globalAlpha = 1; ln(X, Y, X, Y + TILE); }
    if (r) { c.fillStyle = T.dirtD; c.globalAlpha = 0.6; c.fillRect(X + TILE - 8, Y, 7, TILE); c.globalAlpha = 1; ln(X + TILE, Y, X + TILE, Y + TILE); }
    if (d) { c.fillStyle = T.dirtD; c.globalAlpha = 0.7; c.fillRect(X, Y + TILE - 9, TILE, 8); c.globalAlpha = 1; ln(X, Y + TILE, X + TILE, Y + TILE); }
    if (!u || y === 0) return;
    if (T.stone) {
      c.fillStyle = T.top; c.fillRect(X, Y, TILE, 13); c.fillStyle = T.topL; c.fillRect(X, Y + 1, TILE, 4.5); c.fillStyle = T.topD; c.fillRect(X, Y + 11, TILE, 3); c.fillRect(X + (x % 2 ? 23 : 47), Y + 2, 2.4, 11);
      ln(X, Y, X + TILE, Y); c.lineWidth = 2.4; ln(X, Y + 14, X + TILE, Y + 14); return;
    }
    // grass or snow cap with a scalloped fringe
    const x0 = l ? X - 5 : X, x1 = r ? X + TILE + 5 : X + TILE;
    const fringe = () => { c.beginPath(); c.moveTo(x0, Y - 1); c.lineTo(x0, Y + 9); const n = 4, w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const h = 8 + hash(x * 4 + i, 3) * 11; c.quadraticCurveTo(x0 + w * (i + 0.5), Y + 9 + h, x0 + w * (i + 1), Y + 9); } c.lineTo(x1, Y - 1); };
    fringe(); c.closePath(); c.fillStyle = T.top; c.fill(); c.save(); c.clip(); c.fillStyle = T.topD; c.globalAlpha = 0.55; for (let i = 0; i < 4; i++) { const w = (x1 - x0) / 4; c.beginPath(); c.ellipse(x0 + w * (i + 0.5), Y + 17, w * 0.34, 5, 0, 0, 7); c.fill(); } c.globalAlpha = 1; c.fillStyle = T.topL; c.fillRect(x0, Y, x1 - x0, 5.5); c.restore();
    fringe(); c.lineWidth = 2.4; c.stroke(); c.lineWidth = 4; ln(x0, Y, x1, Y);
    if (T.top !== '#f6fbff') for (let i = 0; i < 2; i++) { const h = hash(x * 5 + i, y + 40); if (h > 0.5) { const gx = X + 6 + h * 34; c.lineWidth = 2.6; c.strokeStyle = T.topD; ln(gx, Y - 1, gx - 3, Y - 8); ln(gx, Y - 1, gx + 3, Y - 10); c.strokeStyle = INK; } }
  }
  private plat(c: Ctx, x: number, y: number, T: Theme) {
    const X = x * TILE, Y = y * TILE, l = this.at(x - 1, y) !== T_PLAT, r = this.at(x + 1, y) !== T_PLAT;
    const a = X + (l ? 1 : 0), b = X + TILE - (r ? 1 : 0);
    c.fillStyle = INK; c.fillRect(a - (l ? 2 : 0), Y - 2, b - a + (l ? 2 : 0) + (r ? 2 : 0), 19);
    c.fillStyle = T.plat; c.fillRect(a, Y, b - a, 14); c.fillStyle = T.platL; c.fillRect(a, Y, b - a, 5);
    c.fillStyle = INK; c.globalAlpha = 0.5; c.fillRect(X + 24 + (hash(x, y) - 0.5) * 16, Y + 5, 2, 9); c.globalAlpha = 1;
    if (l || r) { const px = l ? X + 9 : X + TILE - 9; c.fillStyle = INK; poly2(c, [[px - 7, Y + 16], [px + 7, Y + 16], [px, Y + 28]]); c.fillStyle = T.plat; poly2(c, [[px - 3.4, Y + 16], [px + 3.4, Y + 16], [px, Y + 22]]); }
  }
  private spike(c: Ctx, x: number, y: number) {
    const X = x * TILE, Y = y * TILE + TILE;
    for (let i = 0; i < 3; i++) { const q = X + i * 16; c.beginPath(); poly(c, [[q + 0.5, Y + 2], [q + 8, Y - 27], [q + 15.5, Y + 2]]); c.fillStyle = '#c9cede'; c.fill(); c.lineWidth = 2.8; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.fillStyle = '#fff'; poly2(c, [[q + 5, Y - 5], [q + 8, Y - 20], [q + 8, Y - 5]]); }
  }
}
function poly2(c: Ctx, p: [number, number][]) { c.beginPath(); poly(c, p); c.fill(); }
