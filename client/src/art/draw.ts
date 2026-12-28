export type Ctx = CanvasRenderingContext2D;
export const INK = '#2b1b3d';
export type Pt = [number, number];

/** Fill then outline a path. The dark plum outline is what ties every character together. */
export function shape(c: Ctx, fill: string | CanvasGradient, path: (c: Ctx) => void, lw = 3, stroke = INK) {
  c.beginPath(); path(c); c.fillStyle = fill; c.fill();
  if (lw) { c.lineWidth = lw; c.strokeStyle = stroke; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
export const ell = (x: number, y: number, rx: number, ry = rx, r = 0) => (c: Ctx) => { c.ellipse(x, y, rx, ry, r, 0, Math.PI * 2); };
export function poly(c: Ctx, pts: Pt[], close = true) { pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); }
/** Smooth closed blob through points. */
export function blob(pts: Pt[]) {
  return (c: Ctx) => {
    const n = pts.length, mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const s = mid(pts[n - 1], pts[0]); c.moveTo(...s);
    for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); c.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
    c.closePath();
  };
}
/** A round-ended tube with an outline, bending through its middle point. */
export function limb(c: Ctx, a: Pt, b: Pt, d: Pt, w: number, color: string, ink = 5) {
  const go = () => { c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(b[0], b[1], d[0], d[1]); c.stroke(); };
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = INK; c.lineWidth = w + ink; go();
  c.strokeStyle = color; c.lineWidth = w; go();
}
export function line(c: Ctx, pts: Pt[], w: number, color = INK) {
  c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = w; c.strokeStyle = color; c.stroke();
}
export function curve(c: Ctx, a: Pt, b: Pt, d: Pt, w: number, color = INK) {
  c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(b[0], b[1], d[0], d[1]); c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = color; c.stroke();
}
export function star(c: Ctx, x: number, y: number, r: number, rot = 0, n = 5, inner = 0.48) {
  for (let i = 0; i < n * 2; i++) { const a = rot - Math.PI / 2 + (i * Math.PI) / n, q = i % 2 ? r * inner : r; const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; i ? c.lineTo(px, py) : c.moveTo(px, py); }
  c.closePath();
}
export function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) { c.roundRect(x, y, w, h, r); }
export function at(c: Ctx, x: number, y: number, rot: number, sx: number, sy: number, f: () => void) { c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy); f(); c.restore(); }
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (t: number) => t * t * (3 - 2 * t);

export type Anim = 'idle' | 'run' | 'jump' | 'fall' | 'attack' | 'special' | 'hurt' | 'dead' | 'cheer' | 'wave' | 'hop' | 'roar' | 'tongue' | 'dizzy' | 'puff' | 'crouch' | 'ko' | 'fly';
export interface Pose {
  /** seconds, for idle motion */ t: number;
  anim: Anim;
  /** run cycle phase in radians */ run?: number;
  /** 0..1 progress through an attack or special */ at?: number;
  mood?: string;
  /** mouth is moving */ talk?: boolean;
}

/** Shared expressive eye. `iris` may be two-tone, which is how Sarah's hazel eyes are done. */
export function eye(c: Ctx, x: number, y: number, rx: number, ry: number, iris: string, inner: string, mood: string, t: number, look = 1.2, white = '#fff') {
  const blink = (t * 0.27 + 0.13) % 1 > 0.965;
  if (blink || mood === 'laugh') { c.beginPath(); c.arc(x, y + 2, rx * 0.95, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = 2.4; c.lineCap = 'round'; c.strokeStyle = INK; c.stroke(); return; }
  if (mood === 'dead') { line(c, [[x - 3, y - 3], [x + 3, y + 3]], 2.4); line(c, [[x + 3, y - 3], [x - 3, y + 3]], 2.4); return; }
  const wide = mood === 'surprised' || mood === 'scared' ? 1.14 : 1;
  shape(c, white, ell(x, y, rx * wide, ry * wide), 0.8, 'rgba(90,50,70,.35)');
  c.save(); c.beginPath(); c.ellipse(x, y, rx * wide, ry * wide, 0, 0, 7); c.clip();
  const ir = rx * (mood === 'scared' ? 0.62 : 0.86), ix = x + look, iy = y + 0.6;
  c.fillStyle = iris; c.beginPath(); c.ellipse(ix, iy, ir, ir * 1.18, 0, 0, 7); c.fill();
  c.fillStyle = inner; c.beginPath(); c.ellipse(ix, iy + ir * 0.35, ir * 0.72, ir * 0.7, 0, 0, 7); c.fill();
  c.fillStyle = '#1b1026'; c.beginPath(); c.arc(ix, iy, ir * 0.46, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(ix - ir * 0.35, iy - ir * 0.5, ir * 0.34, 0, 7); c.fill();
  c.restore();
  c.beginPath(); c.ellipse(x, y, rx * wide, ry * wide, 0, Math.PI * 1.16, Math.PI * 1.86); c.lineWidth = 2.2; c.lineCap = 'round'; c.strokeStyle = INK; c.stroke();
}
