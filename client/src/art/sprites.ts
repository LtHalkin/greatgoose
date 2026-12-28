import type { Ctx } from './draw.ts';

/** Shared drawing state. `scale` is device pixels per game unit; `fx` is the effects level (2 full, 1 light, 0 off). */
export const R = { scale: 1, fx: 2 };

const canvas = (w: number, h: number) => { const k = document.createElement('canvas'); k.width = Math.max(1, Math.ceil(w)); k.height = Math.max(1, Math.ceil(h)); return k; };
const halos = new Map<string, HTMLCanvasElement>(), sprites = new Map<string, HTMLCanvasElement>();

/** A soft ball of light. Drawn once per colour, because canvas shadows are by far the slowest thing a browser can be asked to do. */
export function haloSprite(col: string) {
  let k = halos.get(col); if (k) return k;
  k = canvas(96, 96); const c = k.getContext('2d')!, g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, col + 'ff'); g.addColorStop(0.22, col + 'a8'); g.addColorStop(0.5, col + '48'); g.addColorStop(0.78, col + '12'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(0, 0, 96, 96);
  halos.set(col, k); return k;
}
export function halo(c: Ctx, x: number, y: number, r: number, col: string, a = 0.6) {
  if (a <= 0.01) return; const was = c.globalCompositeOperation, al = c.globalAlpha; c.globalCompositeOperation = 'lighter'; c.globalAlpha = al * Math.min(1, a);
  c.drawImage(haloSprite(col), x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = was; c.globalAlpha = al;
}
/** Draws scenery from a picture made the first time it is needed. The box is in the caller's units; `s` is how much the caller has scaled by. */
export function sprite(c: Ctx, key: string, s: number, x: number, y: number, w: number, h: number, draw: (c: Ctx) => void) {
  const q = Math.min(4, Math.max(0.5, Math.ceil(R.scale * s * 4) / 4)), id = key + '@' + q; let k = sprites.get(id);
  if (!k) { if (sprites.size > 140) sprites.clear(); k = canvas(w * q, h * q); const z = k.getContext('2d')!; z.scale(q, q); z.translate(-x, -y); draw(z); sprites.set(id, k); }
  c.drawImage(k, x, y, k.width / q, k.height / q);
}
let scratch: HTMLCanvasElement | null = null;
/** Draws something whited out for a moment, for hits. */
export function flashed(c: Ctx, s: number, x: number, y: number, w: number, h: number, a: number, draw: (c: Ctx) => void) {
  const q = Math.min(2, R.scale * s), W = Math.ceil(w * q), H = Math.ceil(h * q); if (!scratch || scratch.width < W || scratch.height < H) scratch = canvas(Math.max(W, scratch?.width ?? 0), Math.max(H, scratch?.height ?? 0));
  const z = scratch.getContext('2d')!; z.setTransform(1, 0, 0, 1, 0, 0); z.globalCompositeOperation = 'source-over'; z.globalAlpha = 1; z.clearRect(0, 0, W, H); z.setTransform(q, 0, 0, q, -x * q, -y * q); draw(z);
  z.setTransform(1, 0, 0, 1, 0, 0); z.globalCompositeOperation = 'source-atop'; z.globalAlpha = a; z.fillStyle = '#fff'; z.fillRect(0, 0, W, H); c.drawImage(scratch, 0, 0, W, H, x, y, W / q, H / q);
}
// Signs have writing on them. Anything painted before the fonts arrived is painted again.
if (typeof document !== 'undefined') document.fonts?.addEventListener('loadingdone', () => sprites.clear());
