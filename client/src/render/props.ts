import type { ItemDef, LevelDef, PowerKind, Shot, ThemeName } from '../../../shared/types.ts';
import { BRIDGE_LIFE, BRIDGE_W } from '../../../shared/physics.ts';
import { INK, at, blob, curve, ell, line, poly, rr, shape, star, type Ctx } from '../art/draw.ts';
import { halo, sprite } from '../art/sprites.ts';
import { THEMES, hash } from './theme.ts';

/** Slow turning beams of light behind treasure. */
export function rays(c: Ctx, x: number, y: number, r: number, col: string, t: number, a: number) {
  const al = c.globalAlpha; c.globalAlpha = al * a; c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const q = t * 0.5 + (i * Math.PI) / 4, w = 0.13, l = r * (i % 2 ? 0.78 : 1); c.moveTo(x, y); c.lineTo(x + Math.cos(q - w) * l, y + Math.sin(q - w) * l); c.lineTo(x + Math.cos(q + w) * l, y + Math.sin(q + w) * l); c.closePath(); } c.fill(); c.globalAlpha = al;
}
/** Scenery that never changes shape is painted once. [x, y, width, height, how far it leans in the wind] */
const STILL: Record<string, [number, number, number, number, number]> = { tree: [-80, -190, 160, 200, 0.02], bush: [-56, -56, 114, 66, 0.012], mushroom: [-36, -52, 76, 60, 0], pine: [-66, -176, 132, 186, 0.022], snowpine: [-66, -176, 132, 186, 0.014], snowman: [-54, -86, 108, 96, 0], deadtree: [-62, -176, 122, 186, 0.006], cafe: [-162, -206, 324, 214, 0], cafetable: [-72, -72, 144, 80, 0], sign: [-38, -78, 76, 86, 0], poster: [-32, -86, 64, 76, 0], throne: [-98, -266, 196, 276, 0], reed: [-32, -102, 66, 110, 0.07] };

const CH_COL = ['#ff6b8b', '#4fc3f7', '#ffb42e', '#a78bfa', '#5fd68a'];
/** Plates, crystals and doors that belong together share a colour. */
export const chColor = (l: LevelDef, ch: string) => { const all = [...new Set([...l.plates.map((p) => p.ch), ...l.crystals.map((p) => p.ch)])]; return CH_COL[Math.max(0, all.indexOf(ch)) % CH_COL.length]; };

export function drawItem(c: Ctx, k: ItemDef['k'], x: number, y: number, t: number) {
  c.save(); c.translate(x, y + Math.sin(t * 2.6 + x * 0.02) * 3.5);
  if (k === 'coin') {
    const w = Math.abs(Math.cos(t * 3.2 + x * 0.01)) * 0.86 + 0.14;
    c.scale(w, 1); shape(c, '#ffc52e', ell(0, 0, 13), 3); c.fillStyle = '#ffe58a'; c.beginPath(); c.ellipse(0, 0, 8.4, 8.4, 0, 0, 7); c.fill(); shape(c, '#e79a16', (q) => { q.moveTo(-5, 3); q.quadraticCurveTo(-5, -5, 0, -5.4); q.quadraticCurveTo(6, -4, 6.6, 0); q.quadraticCurveTo(2, 0, 1.4, 3.4); q.closePath(); }, 0);
  } else if (k === 'golden') { rays(c, 0, 0, 58, '#ffe27a', t, 0.34); halo(c, 0, 0, 62, '#ffc93a', 0.75);  c.rotate(Math.sin(t * 2) * 0.14 + 0.4); c.scale(1.15, 1.15); shape(c, '#ffc52e', (q) => { q.moveTo(0, 24); q.quadraticCurveTo(-15, 8, -11, -10); q.quadraticCurveTo(-6, -23, 4, -27); q.quadraticCurveTo(14, -14, 11, 3); q.quadraticCurveTo(8, 14, 0, 24); q.closePath(); }, 3); curve(c, [1, 26], [-3, 0], [3, -19], 2.4, '#a86a08'); for (const [a, b, d] of [[-2, 8, -9], [-1, -2, -9], [0, 6, 8], [1, -5, 9]]) line(c, [[a, b], [a + d * 0.7, b - 5]], 1.8, '#d18f14'); curve(c, [-7, 2], [-8, -9], [-1, -18], 2.6, '#fff0b0'); }
  else drawPower(c, k as PowerKind, t);
  c.restore();
}
export function drawPower(c: Ctx, k: PowerKind, t: number) {
  if (k === 'heart') { const s = 1 + Math.sin(t * 5) * 0.07; c.scale(s, s); shape(c, '#f0466a', (q) => { q.moveTo(0, 16); q.bezierCurveTo(-26, -2, -16, -20, 0, -9); q.bezierCurveTo(16, -20, 26, -2, 0, 16); q.closePath(); }, 3); curve(c, [-10, -3], [-10, -10], [-5, -10], 3, '#ffb3c4'); return; }
  const col = { shield: '#7fd9ff', feather: '#ffffff', egg: '#ffc52e', life: '#ffffff' }[k as 'shield'];
  halo(c, 0, 0, 56, col, 0.5 + Math.sin(t * 3) * 0.12); c.globalAlpha = 0.5; shape(c, '#eafcff', ell(0, 0, 23), 2.6); c.globalAlpha = 1;
  if (k === 'shield') shape(c, '#3aa9ea', (q) => { q.moveTo(0, -14); q.quadraticCurveTo(8, -9, 13, -10); q.quadraticCurveTo(13, 9, 0, 16); q.quadraticCurveTo(-13, 9, -13, -10); q.quadraticCurveTo(-8, -9, 0, -14); q.closePath(); }, 2.8);
  if (k === 'shield') shape(c, '#fff3b0', (q) => star(q, 0, 0, 7), 1.8);
  if (k === 'feather') { shape(c, '#1fa3a3', (q) => { q.moveTo(-9, -12); q.lineTo(0, -12); q.lineTo(1, 0); q.quadraticCurveTo(13, 1, 13, 10); q.lineTo(-9, 10); q.closePath(); }, 2.6); shape(c, '#fff', (q) => { q.moveTo(-6, -4); q.quadraticCurveTo(-18, -16, -21, -6); q.quadraticCurveTo(-20, 2, -7, 3); q.closePath(); }, 2.2); }
  if (k === 'egg') { shape(c, '#ffc52e', (q) => { q.moveTo(0, -16); q.bezierCurveTo(12, -14, 15, 14, 0, 15); q.bezierCurveTo(-15, 14, -12, -14, 0, -16); q.closePath(); }, 2.8); curve(c, [-6, 2], [-6, -8], [0, -11], 3, '#fff0b0'); }
  if (k === 'life') { shape(c, '#ffffff', ell(-1, -1, 11, 10), 2.6); shape(c, '#ff8a1f', (q) => poly(q, [[7, -4], [18, 1], [7, 5]]), 2.2); c.fillStyle = INK; c.beginPath(); c.arc(3, -3, 2, 0, 7); c.fill(); }
}

export function drawMover(c: Ctx, x: number, y: number, w: number, theme: ThemeName, on: boolean, t: number) {
  const T = THEMES[theme]; c.save(); c.translate(x, y);
  if (theme === 'meadow' || theme === 'marsh') { shape(c, on ? '#3f9b4f' : '#6b7a72', (q) => q.ellipse(w / 2, 9, w / 2 + 4, 13, 0, 0, 7), 3.4); shape(c, on ? '#6cc861' : '#93a298', (q) => q.ellipse(w / 2, 5, w / 2 - 3, 8, 0, 0, 7), 0); line(c, [[w / 2, 5], [w - 12, 3]], 2.4, on ? '#3f9b4f' : '#6b7a72'); shape(c, on ? '#ffb3cf' : '#b8b0b8', (q) => { q.moveTo(8, 3); q.quadraticCurveTo(4, -9, 12, -13); q.quadraticCurveTo(20, -9, 16, 3); q.closePath(); }, 2.4); }
  else { shape(c, T.plat, (q) => rr(q, 0, 0, w, 18, 6), 3.4); c.fillStyle = T.platL; c.fillRect(5, 2, w - 10, 5); for (const q of [14, w - 14]) { shape(c, '#ffc52e', ell(q, 11, 4), 2.2); } const s = on ? t * 5 : 0; for (const q of [w * 0.3, w * 0.7]) at(c, q, 22, s, 1, 1, () => { shape(c, '#c9cede', ell(0, 0, 7), 2.6); line(c, [[-5, 0], [5, 0]], 2); line(c, [[0, -5], [0, 5]], 2); }); }
  c.restore();
}
export function drawCrumble(c: Ctx, x: number, y: number, w: number, v: number, theme: ThemeName) {
  if (v >= 34) { if (v < 54) c.globalAlpha = 1 - (v - 34) / 20; else if (v > 200) c.globalAlpha = (v - 200) / 40; else return; }
  const T = THEMES[theme], sh = v > 0 && v < 34 ? Math.sin(v * 2.4) * 2.4 : 0, fall = v >= 34 && v < 54 ? (v - 34) ** 2 * 0.4 : 0;
  c.save(); c.translate(x + sh, y + fall); const n = Math.round(w / 32);
  for (let i = 0; i < n; i++) at(c, (i + 0.5) * (w / n), 10, v > 0 ? Math.sin(v + i) * 0.05 : 0, 1, 1, () => { shape(c, i % 2 ? T.platL : T.plat, (q) => rr(q, -w / n / 2 + 1, -10, w / n - 2, 19, 5), 2.8); line(c, [[-6, -8], [-2, -1], [-7, 5]], 2); });
  c.restore(); c.globalAlpha = 1;
}
export function drawBridge(c: Ctx, x: number, y: number, l: number, t: number) {
  const a = l < 70 ? 0.35 + Math.abs(Math.sin(l * 0.22)) * 0.6 : 1, born = Math.min(1, (BRIDGE_LIFE - l) / 10), w = BRIDGE_W * born;
  c.save(); c.globalAlpha = a; c.translate(x, y);
  halo(c, 0, 5, w * 0.62, '#ffd34e', 0.4); { const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#ffd34e'); g.addColorStop(0.5, '#fff8d2'); g.addColorStop(1, '#ffd34e'); shape(c, g, (q) => rr(q, -w / 2, 0, w, 11, 5.5), 2.8); }
  for (let i = 0; i < 5; i++) { const q = -w / 2 + (w / 4) * i; shape(c, '#fff3b0', (z) => star(z, q, 5 + Math.sin(t * 4 + i) * 2, i % 4 ? 7 : 10, t + i), 2); }
  c.restore();
}
export function drawPlate(c: Ctx, x: number, y: number, down: boolean, latch: boolean, col: string, t: number) {
  c.save(); c.translate(x, y); shape(c, '#6a6f86', (q) => rr(q, -38, -5, 76, 8, 3), 2.8);
  const h = down ? 4 : 13; if (down) halo(c, 0, -8, 78, col, 0.8); shape(c, col, (q) => { q.moveTo(-31, -4); q.quadraticCurveTo(-29, -4 - h, 0, -4 - h); q.quadraticCurveTo(29, -4 - h, 31, -4); q.closePath(); }, 2.8);
  if (!down) { curve(c, [-20, -9], [-12, -14], [0, -14.4], 2.4, 'rgba(255,255,255,.65)'); const b = Math.abs(Math.sin(t * 3)) * 6; if (!latch) { c.globalAlpha = 0.9; shape(c, col, (q) => poly(q, [[-8, -40 - b], [8, -40 - b], [0, -29 - b]]), 2.4); c.globalAlpha = 1; } else shape(c, '#fff', (q) => star(q, 0, -36 - b, 7.5, 0), 2.2); }
  c.restore();
}
export function drawCrystal(c: Ctx, x: number, y: number, on: boolean, left: number, col: string, t: number) {
  c.save(); c.translate(x, y + Math.sin(t * 2) * 3);
  if (on) rays(c, 0, 0, 66, col, t, 0.3); halo(c, 0, 0, on ? 92 : 48, col, on ? 0.85 : 0.3); { shape(c, on ? '#ffffff' : '#a9b2c8', (q) => poly(q, [[0, -28], [15, -8], [9, 22], [-9, 22], [-15, -8]]), 3); shape(c, on ? col : '#8089a6', (q) => poly(q, [[0, -28], [15, -8], [2, -4]]), 1.6); shape(c, on ? col : '#949db8', (q) => poly(q, [[2, -4], [15, -8], [9, 22]]), 1.6); }
  if (on && left > 0 && left < 100000) { c.beginPath(); c.arc(0, 0, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left / 170)); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = col; c.stroke(); }
  if (!on) { c.setLineDash([7, 7]); c.lineDashOffset = -t * 14; c.beginPath(); c.arc(0, -2, 37, 0, 7); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke(); c.setLineDash([]); }
  c.restore();
}
export function drawGate(c: Ctx, g: { x: number; y: number; w: number; h: number }, open: number, cols: [string, boolean][]) {
  const h = g.h * (1 - open / 40); 
  if (h > 3) { c.save(); c.beginPath(); c.rect(g.x - 4, g.y, g.w + 8, h + 3); c.clip(); c.translate(g.x, g.y + h - g.h); shape(c, '#7b5a9c', (q) => rr(q, 3, -12, g.w - 6, g.h + 11, 6), 3.4); c.fillStyle = '#9a78bd'; c.fillRect(8, 0, 6, g.h - 6); for (let y = 16; y < g.h; y += 44) { shape(c, '#c9cede', (q) => rr(q, 2, y, g.w - 4, 9, 3), 2.4); } c.restore(); }
  cols.forEach(([col, on], i) => { const X = g.x + g.w / 2 + (i - (cols.length - 1) / 2) * 24; if (on) halo(c, X, g.y - 20, 40, col, 0.9); shape(c, on ? '#fff' : col, ell(X, g.y - 20, 9), 3); });
}
export function drawCrack(c: Ctx, r: { x: number; y: number; w: number; h: number }, theme: ThemeName, t: number) {
  const T = THEMES[theme]; shape(c, T.dirtL, (q) => q.rect(r.x, r.y, r.w, r.h), 4);
  c.save(); c.beginPath(); c.rect(r.x + 2, r.y + 2, r.w - 4, r.h - 4); c.clip(); c.translate(r.x, r.y);
  const n = Math.round(r.h / 48);
  for (let i = 0; i < n; i++) { const y = i * 48, w = r.w; line(c, [[w * 0.5, y - 2], [w * 0.36, y + 16], [w * 0.62, y + 27], [w * 0.46, y + 50]], 3.4); line(c, [[w * 0.36, y + 16], [w * 0.05, y + 25]], 2.8); line(c, [[w * 0.62, y + 27], [w * 0.96, y + 15]], 2.8); }
  c.globalAlpha = 0.18 + Math.sin(t * 3) * 0.1; c.fillStyle = '#fff'; c.fillRect(0, 0, r.w, r.h); c.restore();
}
export function drawSpring(c: Ctx, x: number, y: number, since: number) {
  const k = since < 26 ? Math.exp(-since / 8) * Math.cos(since * 0.7) : 0, h = 26 + k * 20;
  c.save(); c.translate(x, y); shape(c, '#f6ead2', (q) => { q.moveTo(-11, 0); q.quadraticCurveTo(-7, -h / 2, -10, -h + 6); q.lineTo(10, -h + 6); q.quadraticCurveTo(7, -h / 2, 11, 0); q.closePath(); }, 3);
  shape(c, '#f0466a', (q) => { q.moveTo(-33, -h + 8); q.quadraticCurveTo(-28, -h - 17 + k * 6, 0, -h - 17 + k * 6); q.quadraticCurveTo(28, -h - 17 + k * 6, 33, -h + 8); q.quadraticCurveTo(0, -h + 15, -33, -h + 8); q.closePath(); }, 3.2); c.fillStyle = '#fff'; for (const [a, b, r] of [[-15, -3, 5], [2, -9, 5.4], [18, -2, 4]]) { c.beginPath(); c.ellipse(a, -h + b, r, r * 0.7, 0, 0, 7); c.fill(); } c.restore();
}
export function drawCheckpoint(c: Ctx, x: number, y: number, on: boolean, current: boolean, t: number) {
  c.save(); c.translate(x, y); line(c, [[0, 0], [0, -84]], 9); line(c, [[0, 0], [0, -84]], 4.6, '#c98d4e'); shape(c, '#8a5031', (q) => rr(q, -15, -7, 30, 9, 4), 2.8);
  const w = Math.sin(t * 4) * 4; if (on) { if (current) halo(c, 28, -66, 74, '#ffc93a', 0.5 + Math.sin(t * 2.4) * 0.1); shape(c, '#ff9a2e', (q) => { q.moveTo(2, -84); q.quadraticCurveTo(24, -92 + w, 54, -78 + w); q.quadraticCurveTo(46, -66, 54, -50 + w); q.quadraticCurveTo(24, -60 + w, 2, -48); q.closePath(); }, 3); c.save(); c.translate(24, -68 + w * 0.6); shape(c, '#fff', (q) => { q.moveTo(-11, 1); q.quadraticCurveTo(-3, -1, 2, -4); q.quadraticCurveTo(1, -11, 6, -11); q.quadraticCurveTo(11, -10, 9, -5); q.quadraticCurveTo(11, 6, 0, 7); q.quadraticCurveTo(-7, 7, -11, 1); q.closePath(); }, 2); shape(c, '#ff8a1f', (q) => poly(q, [[9.4, -9], [15, -7], [9.6, -5]]), 1.4); c.restore(); }
  else shape(c, '#a9b2c8', (q) => { q.moveTo(1, -84); q.quadraticCurveTo(12, -74, 6, -46); q.lineTo(1, -44); q.closePath(); }, 2.8);
  shape(c, on ? '#ffd34e' : '#c9cede', ell(0, -88, 6.4), 2.8); c.restore();
}
export function drawShot(c: Ctx, s: Shot, t: number) {
  c.save(); c.translate(s.x, s.y);
  if (s.k === 'spark') { halo(c, 0, 0, 44, '#ffcf3f', 0.85); c.globalAlpha = 0.45; c.fillStyle = '#ffe27a'; c.beginPath(); c.ellipse(-Math.sign(s.vx) * 13, -s.vy * 1.2, 18, 5, Math.atan2(s.vy, s.vx), 0, 7); c.fill(); c.globalAlpha = 1; shape(c, '#fff3b0', (q) => star(q, 0, 0, 12, t * 14), 2.4); }
  else if (s.k === 'ball' || s.k === 'rball') { const r = s.k === 'rball'; halo(c, 0, 0, 36, r ? '#ffb347' : '#a8e05a', 0.55); shape(c, r ? '#ff9a2e' : '#9adf4f', blob([[-11, -7], [2, -13], [12, -5], [11, 8], [-2, 12], [-12, 6]]), 2.8); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(-4, -4, 3, 0, 7); c.fill(); }
  else if (s.k === 'drop') shape(c, '#9adf4f', (q) => { q.moveTo(0, -20); q.quadraticCurveTo(13, 1, 0, 11); q.quadraticCurveTo(-13, 1, 0, -20); q.closePath(); }, 2.8);
  else if (s.k === 'ice') shape(c, '#d4f3ff', (q) => poly(q, [[-11, -20], [11, -20], [0, 17]]), 2.8);
  else { const d = Math.sign(s.vx), h = 44 + Math.sin(t * 24) * 5; c.scale(d, 1); halo(c, 0, -20, 58, '#b07dff', 0.6); shape(c, '#e6d4ff', (q) => { q.moveTo(-24, 0); q.quadraticCurveTo(-8, -h * 0.5, 8, -h); q.quadraticCurveTo(26, -h * 0.75, 16, -h * 0.45); q.quadraticCurveTo(11, -h * 0.55, 9, -h * 0.4); q.quadraticCurveTo(14, -10, 24, 0); q.closePath(); }, 2.8); }
  c.restore();
}
export function drawPearl(c: Ctx, x: number, y: number, hp: number, t: number) { halo(c, x, y, 74, '#8fd6ff', 0.6 + Math.sin(t * 3 + x) * 0.12); shape(c, '#e4f8ff', ell(x, y, 21), 3); c.fillStyle = '#b3dcf2'; c.beginPath(); c.ellipse(x + 3, y + 7, 13, 8, -0.3, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - 6, y - 8, 6, 4, -0.6, 0, 7); c.fill(); if (hp < 3) line(c, [[x - 9, y - 13], [x - 2, y - 3], [x - 9, y + 5]], 2.4); if (hp < 2) line(c, [[x + 12, y - 10], [x + 4, y], [x + 11, y + 10]], 2.4); void t; }

export function drawExit(c: Ctx, k: string, x: number, y: number, t: number, done: boolean) {
  if (k === 'pearl') { c.save(); c.translate(x, y);
    shape(c, '#8d8cb0', (q) => rr(q, -78, -10, 156, 12, 4), 3.4); shape(c, '#58bf72', (q) => q.ellipse(0, -13, 58, 11, 0, 0, 7), 3.4); shape(c, '#ffb3cf', (q) => { for (const i of [-2, -1, 0, 1, 2]) { q.moveTo(i * 9, -16); q.quadraticCurveTo(i * 22 - 9, -38, i * 19, -45 + Math.abs(i) * 6); q.quadraticCurveTo(i * 22 + 9, -36, i * 9, -16); } }, 2.8);
    const lift = done ? 34 : 0; c.globalAlpha = 0.25; c.fillStyle = '#e4f8ff'; for (let i = 0; i < 8; i++) { c.save(); c.translate(0, -78 - lift); c.rotate(t * 0.4 + (i * Math.PI) / 4); c.beginPath(); c.moveTo(-7, 24); c.lineTo(0, 92); c.lineTo(7, 24); c.fill(); c.restore(); } c.globalAlpha = 1; drawPearl(c, 0, -78 - lift + Math.sin(t * 2) * 4, 3, t); c.restore(); }
  else if (k === 'door') { c.save(); c.translate(x, y); shape(c, '#6a6890', (q) => { q.moveTo(-66, 0); q.lineTo(-66, -92); q.quadraticCurveTo(-60, -158, 0, -166); q.quadraticCurveTo(60, -158, 66, -92); q.lineTo(66, 0); q.closePath(); }, 4); halo(c, 0, -70, 150, '#8edb4a', 0.5 + Math.sin(t * 2) * 0.1); shape(c, done ? '#d8ff9e' : '#2a123a', (q) => { q.moveTo(-46, 0); q.lineTo(-46, -86); q.quadraticCurveTo(-42, -134, 0, -140); q.quadraticCurveTo(42, -134, 46, -86); q.lineTo(46, 0); q.closePath(); }, 3.6); shape(c, '#58b947', ell(0, -160, 21, 15), 3.2); for (const q of [-11, 11]) { shape(c, '#58b947', ell(q, -173, 8), 2.8); c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(q, -173, 4.4, 0, 7); c.fill(); } shape(c, '#ffc52e', (q) => poly(q, [[-12, -181], [-15, -196], [-6, -188], [0, -200], [6, -188], [15, -196], [12, -181]]), 2.6); c.restore(); }
}

const flower = ['#ff8fb1', '#ffd34e', '#ffffff', '#c9a8ff', '#ff9a5c'];
export function drawDeco(c: Ctx, k: string, x: number, y: number, s: number, t: number, theme: ThemeName) {
  const b = STILL[k]; if (!b) { paintDeco(c, k, x, y, s, t, theme); return; }
  const lean = b[4] ? Math.sin(t * 1.5 + x * 0.01) * b[4] + Math.sin(t * 3.7 + x * 0.03) * b[4] * 0.25 : 0;
  c.save(); c.translate(x, y); c.scale(s, s); if (lean) c.transform(1, 0, -lean, 1, 0, 0); sprite(c, k + (k === 'reed' ? theme : ''), s, b[0], b[1], b[2], b[3], (z) => paintDeco(z, k, 0, 0, 1, 0, theme));
  if (k === 'cafe') { halo(c, -48, -66, 120, '#ffc45a', 0.32); halo(c, 80, -68, 60, '#ffc45a', 0.3); for (const i of [0, 1, 2]) { const q = (t * 0.45 + i / 3) % 1; c.globalAlpha = Math.sin(q * Math.PI) * 0.6; curve(c, [82 + i * 3, -172 - q * 20], [76 + i * 3 + Math.sin(t * 2 + i) * 5, -183 - q * 24], [84 + i * 3, -194 - q * 28], 3, '#fff'); } c.globalAlpha = 1; }
  c.restore();
}
function paintDeco(c: Ctx, k: string, x: number, y: number, s: number, t: number, theme: ThemeName) {
  const T = THEMES[theme], sway = Math.sin(t * 1.5 + x * 0.01); c.save(); c.translate(x, y); c.scale(s, s);
  switch (k) {
    case 'flower': for (const [dx, h, i] of [[-9, 20, 0], [4, 28, 1], [14, 17, 2]]) { const q = dx + sway * 2; curve(c, [dx, 0], [dx, -h / 2], [q, -h], 3, T.topD); const col = flower[Math.floor(hash(x, i) * 5)]; for (let a = 0; a < 5; a++) { const r = a * 1.257; c.fillStyle = col; c.beginPath(); c.arc(q + Math.cos(r) * 5, -h + Math.sin(r) * 5, 4, 0, 7); c.fill(); } c.fillStyle = col === '#ffd34e' ? '#ff8a1f' : '#ffc52e'; c.beginPath(); c.arc(q, -h, 3.2, 0, 7); c.fill(); } break;
    case 'tree': shape(c, '#8a5a38', (q) => { q.moveTo(-14, 2); q.quadraticCurveTo(-8, -40, -10, -84); q.lineTo(10, -84); q.quadraticCurveTo(8, -40, 16, 2); q.closePath(); }, 3.4); c.save(); c.translate(sway * 2, 0); shape(c, '#46a04b', blob([[-62, -92], [-58, -140], [-22, -168], [24, -172], [62, -138], [64, -96], [28, -74], [-26, -72]]), 3.6); shape(c, '#6cc45a', blob([[-42, -118], [-34, -148], [0, -160], [32, -146], [26, -122], [-10, -112]]), 0); for (const [a, b] of [[-34, -96], [28, -100], [44, -128]]) shape(c, '#f0466a', ell(a, b, 6), 2.4); c.restore(); break;
    case 'bush': shape(c, '#4aa850', blob([[-42, 2], [-46, -22], [-22, -38], [4, -44], [30, -34], [46, -16], [40, 3]]), 3.2); shape(c, '#74c95f', blob([[-30, -16], [-18, -30], [6, -34], [10, -24], [-12, -14]]), 0); break;
    case 'mushroom': for (const [a, z] of [[-10, 1], [13, 0.68]]) { shape(c, '#f6ead2', (q) => rr(q, a - 6 * z, -20 * z, 12 * z, 21 * z, 4), 2.6); shape(c, '#e8683f', (q) => { q.moveTo(a - 19 * z, -17 * z); q.quadraticCurveTo(a, -46 * z, a + 19 * z, -17 * z); q.quadraticCurveTo(a, -12 * z, a - 19 * z, -17 * z); q.closePath(); }, 2.8); c.fillStyle = '#ffe9c9'; c.beginPath(); c.arc(a - 5 * z, -25 * z, 3 * z, 0, 7); c.arc(a + 6 * z, -22 * z, 2.4 * z, 0, 7); c.fill(); } break;
    case 'pine': case 'snowpine': { const sn = k === 'snowpine'; shape(c, '#6d4a34', (q) => q.rect(-8, -22, 16, 24), 3); for (let i = 0; i < 3; i++) { const b = -16 - i * 38, w = 54 - i * 13; shape(c, sn ? '#4d86a0' : ['#2f7d58', '#378c60', '#439b68'][i], (q) => { q.moveTo(-w, b); q.quadraticCurveTo(-w * 0.3, b - 22, sway * (i + 1), b - 62); q.quadraticCurveTo(w * 0.3, b - 22, w, b); q.quadraticCurveTo(0, b + 11, -w, b); q.closePath(); }, 3.2); if (sn) shape(c, '#f6fbff', (q) => { q.moveTo(-w * 0.46, b - 21); q.quadraticCurveTo(-w * 0.16, b - 38, sway * (i + 1), b - 62); q.quadraticCurveTo(w * 0.16, b - 38, w * 0.46, b - 21); q.quadraticCurveTo(w * 0.2, b - 28, 0, b - 20); q.quadraticCurveTo(-w * 0.2, b - 29, -w * 0.46, b - 21); q.closePath(); }, 2.2); } break; }
    case 'snowman': shape(c, '#fff', ell(0, -20, 26, 23), 3); shape(c, '#fff', ell(0, -56, 18, 17), 3); shape(c, '#ff8a1f', (q) => poly(q, [[2, -58], [23, -54], [2, -51]]), 2.2); c.fillStyle = INK; for (const [a, b] of [[-4, -62], [7, -62], [2, -26], [2, -14]]) { c.beginPath(); c.arc(a, b, 2.4, 0, 7); c.fill(); } shape(c, '#e8483f', (q) => rr(q, -17, -44, 34, 7, 3), 2.4); line(c, [[22, -28], [42, -44]], 4, '#6d4a34'); line(c, [[-22, -28], [-42, -40]], 4, '#6d4a34'); break;
    case 'reed': for (const [a, h] of [[-12, 52], [0, 72], [11, 44]]) { curve(c, [a, 0], [a, -h / 2], [a + sway * 5, -h], 3.4, T.topD); shape(c, '#8a5a38', (q) => q.ellipse(a + sway * 5, -h - 8, 5, 13, sway * 0.05, 0, 7), 2.4); } break;
    case 'deadtree': shape(c, '#574864', (q) => { q.moveTo(-18, 2); q.quadraticCurveTo(-6, -50, -16, -110); q.lineTo(-46, -142); q.lineTo(-40, -146); q.lineTo(-10, -122); q.lineTo(-4, -166); q.lineTo(3, -166); q.lineTo(5, -112); q.lineTo(38, -138); q.lineTo(42, -132); q.lineTo(12, -92); q.quadraticCurveTo(8, -40, 22, 2); q.closePath(); }, 3.4); shape(c, INK, ell(-1, -62, 6, 9), 0); break;
    case 'lantern': line(c, [[0, 0], [0, -66], [20, -76]], 8); line(c, [[0, 0], [0, -66], [20, -76]], 3.6, '#8a6a4a'); at(c, 20, -74, sway * 0.12, 1, 1, () => { halo(c, 0, 15, 92 + Math.sin(t * 7 + x) * 4, '#ffb84a', 0.75); shape(c, '#ffd98a', (q) => rr(q, -9, 4, 18, 23, 6), 2.8); line(c, [[-10, 5], [10, 5]], 4); }); break;
    case 'torch': shape(c, '#6a6f86', (q) => poly(q, [[-9, -84], [9, -84], [5, -56], [-5, -56]]), 2.8); halo(c, 0, -100, 104 + Math.sin(t * 11 + x) * 7, '#ff8a2a', 0.8); { const f = Math.sin(t * 13 + x) * 4; shape(c, '#ff8a1f', (q) => { q.moveTo(-10, -84); q.quadraticCurveTo(-15, -104, f, -124); q.quadraticCurveTo(15, -104, 10, -84); q.closePath(); }, 2.6); shape(c, '#ffe27a', (q) => { q.moveTo(-5, -84); q.quadraticCurveTo(-7, -96, f * 0.5, -106); q.quadraticCurveTo(7, -96, 5, -84); q.closePath(); }, 0); } break;
    case 'banner': shape(c, '#7a2f8f', (q) => { q.moveTo(-26, 0); q.lineTo(26, 0); q.lineTo(26 + sway, 88); q.lineTo(sway, 70); q.lineTo(-26 + sway, 88); q.closePath(); }, 3.2); line(c, [[-32, 0], [32, 0]], 7); line(c, [[-32, 0], [32, 0]], 3, '#ffc52e'); shape(c, '#8edb4a', ell(0, 40, 14, 10), 2.4); for (const a of [-7, 7]) shape(c, '#8edb4a', ell(a, 30, 5.6), 2.4); shape(c, '#ffc52e', (q) => poly(q, [[-8, 22], [-10, 11], [-4, 17], [0, 9], [4, 17], [10, 11], [8, 22]]), 2); break;
    case 'cafe': {
      const cup = (x: number, y: number, z: number) => { shape(c, '#fffbf2', (q) => poly(q, [[x - 7 * z, y - 16 * z], [x + 7 * z, y - 16 * z], [x + 5 * z, y], [x - 5 * z, y]]), 2); shape(c, '#e8683f', (q) => q.rect(x - 6.4 * z, y - 11 * z, 12.8 * z, 5.6 * z), 0); shape(c, '#fff', (q) => rr(q, x - 8.4 * z, y - 19 * z, 16.8 * z, 4 * z, 1.5), 1.8); };
      shape(c, '#7a4b34', (q) => poly(q, [[-152, -166], [-138, -196], [138, -196], [152, -166]]), 3.6);
      shape(c, '#e9cfa6', (q) => q.rect(-142, -168, 284, 170), 3.6); shape(c, '#b98d6a', (q) => q.rect(-142, -22, 284, 24), 3);
      // big window: warm light, a teacup clock and the book-swap shelf
      shape(c, '#ffe2a0', (q) => rr(q, -126, -98, 156, 68, 5), 3.4); shape(c, '#8a5a38', (q) => q.rect(-120, -52, 144, 5), 1.8);
      ['#b3243f', '#1fa3a3', '#ffc52e', '#7a56c8', '#58b947', '#e8683f', '#3aa9ea'].forEach((col, i) => shape(c, col, (q) => q.rect(-116 + i * 8.5, -52 - 15 - (i % 3) * 3, 7.5, 15 + (i % 3) * 3), 1.6));
      for (const x of [-34, -14, 6]) cup(x, -52, 0.85);
      shape(c, '#fffbf2', (q) => { q.moveTo(-17, -92); q.lineTo(17, -92); q.quadraticCurveTo(16, -76, 0, -75); q.quadraticCurveTo(-16, -76, -17, -92); q.closePath(); }, 0);
      shape(c, '#8a5a38', (q) => rr(q, 48, -102, 62, 104, 5), 3.4); shape(c, '#ffe2a0', (q) => rr(q, 57, -92, 44, 46, 4), 2.6); shape(c, '#ffc52e', ell(101, -38, 3.6), 1.8);
      for (let i = 0; i < 12; i++) shape(c, i % 2 ? '#fffbf2' : '#d9573f', (q) => { const x = -150 + i * 25; q.moveTo(x, -124); q.lineTo(x + 25, -124); q.lineTo(x + 25, -106); q.quadraticCurveTo(x + 12.5, -92, x, -106); q.closePath(); }, 2.6);
      shape(c, INK, (q) => rr(q, -112, -178, 224, 48, 12), 3.6); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '34px Bagel, sans-serif'; c.fillStyle = '#fffbf2'; c.fillText('Insomnia', -14, -153); cup(84, -140, 1.5);
      break;
    }
    case 'cafetable': {
      line(c, [[0, 0], [0, -34]], 9); line(c, [[0, 0], [0, -34]], 4.4, '#8a5a38'); line(c, [[-22, 0], [22, 0]], 8); line(c, [[-22, 0], [22, 0]], 3.6, '#8a5a38'); shape(c, '#c98d4e', ell(0, -36, 58, 7), 3.2);
      for (const x of [-42, 44]) { shape(c, '#fffbf2', (q) => poly(q, [[x - 6, -53], [x + 6, -53], [x + 4.4, -38], [x - 4.4, -38]]), 2.2); shape(c, '#e8683f', (q) => q.rect(x - 5.4, -49, 10.8, 5.4), 0); shape(c, '#fff', (q) => rr(q, x - 7.4, -56, 14.8, 4, 1.5), 2); }
      for (const [a, b] of [[-16, -38], [0, -45], [14, -38]]) { shape(c, '#ffe2ae', (q) => poly(q, [[a - 11, b], [a + 11, b], [a, b - 13]]), 2.4); line(c, [[a - 7, b - 3], [a + 7, b - 3]], 2.4, '#58b947'); }
      break;
    }
    case 'windmill': shape(c, '#f3e3bd', (q) => poly(q, [[-38, 0], [-25, -138], [25, -138], [38, 0]]), 3.6); shape(c, '#d2604e', (q) => { q.moveTo(-32, -136); q.quadraticCurveTo(0, -184, 32, -136); q.closePath(); }, 3.4); shape(c, '#8a5a38', (q) => { q.moveTo(-11, 0); q.lineTo(-11, -27); q.arc(0, -27, 11, Math.PI, 0); q.lineTo(11, 0); q.closePath(); }, 3); at(c, 0, -138, t * 0.7, 1, 1, () => { for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); line(c, [[0, 0], [0, -90]], 6, INK); shape(c, '#fffaf0', (q) => rr(q, 2, -88, 21, 64, 3), 2.8); line(c, [[2, -56], [23, -56]], 1.8); } }); shape(c, '#ffc52e', ell(0, -138, 7), 2.8); break;
    case 'sign': line(c, [[0, 0], [0, -44]], 10); line(c, [[0, 0], [0, -44]], 5, '#a8703e'); shape(c, '#d9a266', (q) => rr(q, -30, -68, 60, 32, 5), 3); line(c, [[-20, -58], [18, -58]], 2.6, '#8a5a38'); line(c, [[-20, -48], [8, -48]], 2.6, '#8a5a38'); break;
    case 'poster': shape(c, '#f6ead2', (q) => poly(q, [[-22, -74], [21, -77], [23, -20], [-20, -17]]), 2.8); shape(c, '#fff', ell(0, -44, 10, 8), 2); shape(c, '#ff8a1f', (q) => poly(q, [[7, -47], [16, -43], [7, -40]]), 1.8); line(c, [[-14, -66], [13, -68]], 4, '#b3243f'); line(c, [[-10, -27], [11, -28]], 2.4); break;
    case 'altar': shape(c, '#8d8cb0', (q) => poly(q, [[-60, 0], [-46, -14], [46, -14], [60, 0]]), 3.4); shape(c, '#77769c', (q) => q.rect(-30, -56, 60, 43), 3.4); shape(c, '#b3b2d0', (q) => rr(q, -44, -68, 88, 13, 4), 3.4); for (const a of [-26, 0, 26]) { halo(c, a, -78, 34, '#8fd6ff', 0.7); shape(c, '#e4f8ff', ell(a, -78, 9), 2.6); } break;
    case 'throne': shape(c, '#7a2f8f', (q) => { q.moveTo(-74, 0); q.lineTo(-74, -160); q.quadraticCurveTo(-78, -226, 0, -236); q.quadraticCurveTo(78, -226, 74, -160); q.lineTo(74, 0); q.closePath(); }, 5); shape(c, '#ffc52e', (q) => { q.moveTo(-86, 0); q.lineTo(-86, -92); q.lineTo(-62, -92); q.lineTo(-62, 0); q.closePath(); q.moveTo(86, 0); q.lineTo(86, -92); q.lineTo(62, -92); q.lineTo(62, 0); q.closePath(); }, 4); shape(c, '#58b947', ell(0, -232, 25, 18), 3.4); for (const a of [-13, 13]) shape(c, '#ffd21f', ell(a, -246, 8.4), 3); c.globalAlpha = 0.25; c.fillStyle = '#000'; c.fillRect(-60, -70, 120, 70); c.globalAlpha = 1; break;
  }
  c.restore();
}
