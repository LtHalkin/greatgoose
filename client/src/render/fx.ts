import { R, halo } from '../art/sprites.ts';
import { INK, ell, line, poly, shape, star, type Ctx } from '../art/draw.ts';

interface P { x: number; y: number; vx: number; vy: number; g: number; l: number; m: number; r: number; c: string; k: 'dot' | 'star' | 'ring' | 'puff' | 'text' | 'chip' | 'feather' | 'conf' | 'glow' | 'streak' | 'wave'; rot: number; vr: number; t?: string }
/** Particles, screen shake and flashes. Purely cosmetic. */
export class Fx {
  ps: P[] = []; shake = 0; flash = 0; flashCol = '#fff';
  calm = false;
  add(k: P['k'], x: number, y: number, o: Partial<P> = {}) { if (this.ps.length < (R.fx === 2 ? 480 : R.fx ? 260 : 130)) this.ps.push({ k, x, y, vx: 0, vy: 0, g: 0, l: 0, m: 0.6, r: 6, c: '#fff', rot: Math.random() * 6, vr: 0, ...o }); }
  burst(k: P['k'], x: number, y: number, n: number, sp: number, cols: string[], o: Partial<P> = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.4 + Math.random() * 0.6); this.add(k, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: cols[i % cols.length], vr: (Math.random() - 0.5) * 10, ...o, r: (o.r ?? 6) * (0.6 + Math.random() * 0.7), m: (o.m ?? 0.6) * (0.7 + Math.random() * 0.6) }); } }
  text(x: number, y: number, t: string, c = '#fff', r = 22) { this.add('text', x, y, { t, c, r, vy: -70, m: 0.95 }); }
  bump(n: number) { if (!this.calm) this.shake = Math.max(this.shake, n); }
  blink(col: string, n: number) { this.flashCol = col; this.flash = Math.max(this.flash, this.calm ? n * 0.3 : n); }
  /** The sharp flash of something connecting: a glow, a ring and lines flying out. */
  impact(x: number, y: number, size: number, col: string) { this.add('glow', x, y, { r: size * 2.4, c: col, m: 0.2 }); this.add('ring', x, y, { r: size * 1.3, c: '#ffffff', m: 0.22 }); if (R.fx) this.burst('streak', x, y, Math.round(5 + size / 9), size * 13, ['#ffffff', col], { r: size / 9, m: 0.24 }); }
  /** A tiny drifting light, for trails. */
  mote(x: number, y: number, col: string, r = 9, m = 0.4, o: Partial<P> = {}) { if (R.fx) this.add('glow', x, y, { c: col, r, m, ...o }); }
  update(dt: number) {
    this.shake *= Math.exp(-dt * 7); this.flash = Math.max(0, this.flash - dt * 2.4);
    for (let i = this.ps.length - 1; i >= 0; i--) { const p = this.ps[i]; p.l += dt; if (p.l > p.m) { this.ps[i] = this.ps[this.ps.length - 1]; this.ps.pop(); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.k === 'streak') { const f = Math.exp(-dt * 7); p.vx *= f; p.vy *= f; } if (p.k === 'puff') { p.vx *= 0.94; p.vy *= 0.94; } if (p.k === 'conf' || p.k === 'feather') { p.vx *= 0.985; p.vy = Math.min(p.vy, 130); } }
  }
  draw(c: Ctx) {
    for (const p of this.ps) {
      const q = p.l / p.m, a = 1 - q * q; c.globalAlpha = Math.max(0, a);
      if (p.k === 'glow') { halo(c, p.x, p.y, p.r * (1 - q * 0.4), p.c, 0.95); continue; }
      if (p.k === 'streak') { const v = Math.hypot(p.vx, p.vy) || 1, n = Math.min(44, v * 0.07) + 3; line(c, [[p.x, p.y], [p.x - (p.vx / v) * n, p.y - (p.vy / v) * n]], p.r * (1 - q * 0.6), p.c); continue; }
      if (p.k === 'wave') { c.globalAlpha = a * 0.5; c.beginPath(); c.ellipse(p.x, p.y, p.r * (0.2 + Math.sqrt(q)), p.r * (0.2 + Math.sqrt(q)) * 0.2, 0, 0, 7); c.lineWidth = 9 * (1 - q) + 1; c.strokeStyle = p.c; c.stroke(); continue; }
      if (p.k === 'dot') { c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * (1 - q * 0.6), 0, 7); c.fill(); }
      else if (p.k === 'star') shape(c, p.c, (z) => star(z, p.x, p.y, p.r * (1.2 - q * 0.7), p.rot), 2);
      else if (p.k === 'ring') { c.beginPath(); c.arc(p.x, p.y, p.r * (0.3 + Math.sqrt(q)), 0, 7); c.lineWidth = 8 * (1 - q) + 1; c.strokeStyle = p.c; c.stroke(); }
      else if (p.k === 'puff') shape(c, p.c, ell(p.x, p.y, p.r * (0.6 + q * 0.8)), 2.4 * (1 - q));
      else if (p.k === 'chip') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); shape(c, p.c, (z) => poly(z, [[-p.r, -p.r * 0.6], [p.r * 0.8, -p.r], [p.r, p.r * 0.7], [-p.r * 0.7, p.r]]), 2.4); c.restore(); }
      else if (p.k === 'conf') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.cos(p.rot * 2)); c.fillStyle = p.c; c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); c.restore(); }
      else if (p.k === 'feather') { c.save(); c.translate(p.x + Math.sin(p.l * 5) * 8, p.y); c.rotate(Math.sin(p.l * 4 + p.rot) * 0.8); shape(c, p.c, (z) => { z.moveTo(0, p.r * 1.5); z.quadraticCurveTo(-p.r, 0, 0, -p.r * 1.5); z.quadraticCurveTo(p.r, 0, 0, p.r * 1.5); }, 1.8); line(c, [[0, p.r * 1.7], [0, -p.r * 0.6]], 1.4); c.restore(); }
      else { c.font = `${p.r}px Bagel, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(p.t!, p.x, p.y); c.fillStyle = p.c; c.fillText(p.t!, p.x, p.y); }
    }
    c.globalAlpha = 1;
  }
}
