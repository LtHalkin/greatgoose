import { flashed, halo } from './sprites.ts';
import { INK, at, blob, clamp, curve, ell, limb, line, poly, rr, shape, star, type Ctx } from './draw.ts';
import type { Enemy } from '../../../shared/types.ts';
import { drawFredo } from './friends.ts';

function pips(c: Ctx, x: number, y: number, r: number, dx = 1.5, angry = true, t = 0) {
  shape(c, '#fff', ell(x, y, r, r * 1.1), 2.2);
  c.fillStyle = INK; c.beginPath(); c.arc(x + dx, y + 0.6, r * 0.48, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x + dx - 1, y - 0.8, r * 0.17, 0, 7); c.fill();
  if (angry) line(c, [[x - r - 1, y - r - 1.5], [x + r, y - r * 0.55]], 2.6);
  void t;
}

/** Every regular enemy: feet at the origin, facing right. */
export function drawFoe(c: Ctx, e: Enemy, t: number) {
  if (e.fl > 6 && e.fl & 2) { flashed(c, 1, -70, -110, 140, 140, 0.6, (z) => drawFoe(z, { ...e, fl: 0 }, t)); return; }
  switch (e.k) {
    case 'mud': {
      const s = Math.sin(t * 8 + e.hx), sq = 1 + s * 0.06;
      c.scale(sq, 2 - sq);
      shape(c, '#a8643a', (q) => { q.moveTo(-26, 0); q.quadraticCurveTo(-27, -22, -13, -33); q.quadraticCurveTo(0, -42, 13, -33); q.quadraticCurveTo(27, -22, 26, 0); q.quadraticCurveTo(20, 4, 13, 0); q.quadraticCurveTo(6, -4, 0, 0); q.quadraticCurveTo(-7, 4, -13, 0); q.quadraticCurveTo(-20, -4, -26, 0); q.closePath(); }, 3);
      curve(c, [-18, -18], [-16, -28], [-7, -32], 3.4, '#cb8a5a'); c.fillStyle = '#84492a'; for (const [x, y] of [[-14, -9], [-5, -5], [18, -7]]) { c.beginPath(); c.ellipse(x, y, 3.4, 2.4, 0, 0, 7); c.fill(); }
      curve(c, [0, -37], [-2, -46], [2, -50], 3, '#46962f'); shape(c, '#7ed052', (q) => { q.moveTo(2, -49); q.quadraticCurveTo(7, -60, 18, -54); q.quadraticCurveTo(12, -46, 2, -49); q.closePath(); }, 2.2); shape(c, '#5fb53d', (q) => { q.moveTo(1, -48); q.quadraticCurveTo(-7, -57, -15, -50); q.quadraticCurveTo(-8, -44, 1, -48); q.closePath(); }, 2.2);
      pips(c, 2, -21, 5.6); pips(c, 14, -21, 5); curve(c, [2, -9], [9, -13], [16, -9], 2.4); break;
    }
    case 'buzz': {
      const w = Math.sin(t * 60) * 0.5;
      for (const s of [-1, 1]) at(c, -2, -29, s * 0.5 + w * s - 0.3, 1, 1, () => { c.globalAlpha = 0.8; shape(c, '#d8f3ff', ell(-4, -13, 7, 14), 2); c.globalAlpha = 1; });
      shape(c, '#6b4a9e', (q) => poly(q, [[-19, -20], [-31, -15], [-18, -11]]), 2.4);
      const body = ell(0, -17, 21, 15); shape(c, '#ff9fc0', body, 3); c.save(); c.beginPath(); body(c); c.clip(); c.fillStyle = '#6b4a9e'; c.fillRect(-16, -34, 7, 34); c.fillRect(-3, -34, 6, 34); c.restore(); c.beginPath(); body(c); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
      pips(c, 8, -21, 5.4); pips(c, 18, -21, 4.6); curve(c, [9, -10], [14, -13], [18, -10], 2.2);
      curve(c, [10, -31], [12, -41], [19, -41], 2.4); curve(c, [4, -32], [3, -42], [9, -45], 2.4); break;
    }
    case 'spit': {
      const aim = e.st === 'aim', s = aim ? clamp(e.tm / 26) : 0, sway = Math.sin(t * 2.2) * 2;
      for (const x of [-1, 1]) shape(c, '#3f9b4a', (q) => { q.moveTo(0, 0); q.quadraticCurveTo(x * 16, -17, x * 32, -8); q.quadraticCurveTo(x * 20, 1, 0, 0); q.closePath(); }, 2.6);
      limb(c, [0, -2], [-9 + sway, -18], [-2 - s * 6 + sway, -32], 8, '#5cbb52');
      at(c, -2 - s * 6 + sway, -42, -0.3 - s * 0.3, 1 + s * 0.14, 1 + s * 0.14, () => {
        shape(c, '#e14f86', blob([[-20, -2], [-15, -18], [4, -20], [18, -12], [18, 8], [2, 17], [-15, 13]]), 3);
        c.fillStyle = '#ffb3d0'; for (const [x, y, r] of [[-9, -11, 3.4], [2, -14, 2.4], [-13, 3, 2.6], [-3, 11, 2.4]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
        shape(c, '#5b1236', ell(16, -1, 6 + s * 2, 10 + s * 2), 2.8); c.strokeStyle = '#ffd34e'; c.lineWidth = 3; c.beginPath(); c.ellipse(16, -1, 8 + s * 2, 12 + s * 2, 0, 0, 7); c.stroke();
        pips(c, 0, -5, 5, 1.8);
      }); break;
    }
    case 'shell': {
      const w = Math.sin(t * 9 + e.hx) * 4;
      for (const x of [-15, 0, 14]) limb(c, [x, -10], [x + 3, -5], [x + (x ? w : -w), 0], 4, '#5a3d86', 4);
      shape(c, '#7d5ab0', ell(25, -15, 11, 11), 2.8); pips(c, 26, -18, 4.8); curve(c, [31, -25], [37, -31], [35, -36], 2.4); curve(c, [25, -9], [30, -11], [33, -8], 2.2);
      const dome = (q: Ctx) => { q.moveTo(-31, -8); q.bezierCurveTo(-31, -52, 23, -52, 24, -8); q.quadraticCurveTo(-3, -1, -31, -8); q.closePath(); };
      if (e.arm > 0) {
        shape(c, '#3bb3c4', dome, 3); c.save(); c.beginPath(); dome(c); c.clip(); c.fillStyle = '#7fe0e4'; c.beginPath(); c.ellipse(-12, -34, 13, 5, -0.4, 0, 7); c.fill(); c.strokeStyle = '#1e7f95'; c.lineWidth = 3; for (const x of [-16, -2, 12]) { c.beginPath(); c.moveTo(x, -50); c.quadraticCurveTo(x - 3, -28, x - 2, -4); c.stroke(); } c.restore();
        shape(c, '#ffd34e', (q) => poly(q, [[-7, -40], [-2, -54], [4, -40]]), 2.6); c.beginPath(); dome(c); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
        if (e.arm === 1) line(c, [[-14, -42], [-9, -32], [-15, -24], [-7, -16]], 2.6);
      } else { shape(c, '#f0a6b8', (q) => { q.moveTo(-28, -8); q.bezierCurveTo(-28, -34, 18, -34, 22, -8); q.quadraticCurveTo(-3, -2, -28, -8); q.closePath(); }, 3); for (const x of [-15, -4, 7]) curve(c, [x, -26], [x + 3, -17], [x, -8], 2, '#cf7590'); }
      break;
    }
    case 'wisp': {
      const w = Math.sin(t * 5) * 3; c.save(); halo(c, 0, -22, 62, '#7af0ff', 0.6);
      c.globalAlpha = 0.94; shape(c, '#9ff2f4', (q) => { q.moveTo(-17, -20); q.quadraticCurveTo(-17, -38, 0, -39); q.quadraticCurveTo(8, -50 + w, 3, -56 + w); q.quadraticCurveTo(20, -48, 17, -24); q.quadraticCurveTo(18, -6, 12, 2 + w); q.quadraticCurveTo(8, -7, 3, 1 - w); q.quadraticCurveTo(-2, -8, -7, 2 + w); q.quadraticCurveTo(-17, -6, -17, -20); q.closePath(); }, 2.8, '#22607c'); c.restore();
      c.fillStyle = '#e8ffff'; c.beginPath(); c.ellipse(1, -20, 9, 11, 0, 0, 7); c.fill();
      c.fillStyle = '#173a52'; c.beginPath(); c.ellipse(-1, -24, 3.4, 5.4, 0.15, 0, 7); c.ellipse(10, -24, 3.2, 5.2, -0.15, 0, 7); c.fill(); shape(c, '#173a52', ell(5, -13, 3, 3.6 + Math.sin(t * 4)), 0); break;
    }
    case 'frog': {
      const air = e.st === 'air', s = air ? 1.14 : e.tm > 38 ? 0.86 : 1 + Math.sin(t * 5) * 0.03; c.scale(2 - s, s);
      for (const x of [-1, 1]) { shape(c, '#2f8f9e', (q) => q.ellipse(x * 15, -8 + (air ? 4 : 0), 9, 7, x * 0.4, 0, 7), 2.4); line(c, [[x * 15, -1 + (air ? 8 : 0)], [x * 15 + 9, 0 + (air ? 8 : 0)]], 5); }
      shape(c, '#43b6c4', (q) => { q.moveTo(-19, -10); q.quadraticCurveTo(-20, -28, 0, -29); q.quadraticCurveTo(22, -28, 21, -10); q.quadraticCurveTo(12, 0, 0, 0); q.quadraticCurveTo(-13, 0, -19, -10); q.closePath(); }, 2.8);
      shape(c, '#c9f0dc', ell(3, -6, 12, 5), 0); for (const x of [-7, 10]) { shape(c, '#43b6c4', ell(x, -27, 7.6), 2.6); pips(c, x, -27, 5, 1.6, false); }
      line(c, [[-13, -35], [-2, -31]], 2.8); line(c, [[5, -31], [17, -35]], 2.8); curve(c, [-7, -13], [3, -18], [13, -13], 2.4);
      at(c, 1, -33, 0, 1, 1, () => { shape(c, '#8a90a8', (q) => { q.moveTo(-13, 0); q.quadraticCurveTo(-13, -13, 0, -13); q.quadraticCurveTo(13, -13, 13, 0); q.closePath(); }, 2.6); shape(c, '#c9cede', (q) => poly(q, [[-4, -12], [0, -21], [4, -12]]), 2.2); }); break;
    }
  }
}

/** Old Clankshell: a barn-sized armoured beetle. */
export function drawClank(c: Ctx, e: Enemy, t: number) {
  const flip = e.st === 'flip' || e.st === 'ko', charge = e.st === 'charge', tell = e.st === 'tell';
  if (e.fl > 6 && e.fl & 2) { flashed(c, 1, -130, -200, 290, 230, 0.55, (z) => drawClank(z, { ...e, fl: 0 }, t)); return; }
  c.save();
  if (tell) c.translate(Math.sin(t * 70) * 2.5, 0);
  if (flip) { c.translate(0, -96); c.scale(1, -1); c.rotate(Math.sin(t * 4) * 0.05); }
  const v = charge ? 30 : flip ? 16 : 7;
  for (const [x, o] of [[-38, 0], [-10, 2], [20, 4]]) { const w = Math.sin(t * v + o) * (flip ? 10 : 7); limb(c, [x, -24], [x + 6, -12], [x + w, flip ? -2 : 0], 9, '#4b3566'); }
  shape(c, '#6c4d94', blob([[42, -52], [68, -56], [84, -38], [80, -14], [58, -8], [42, -16]]), 3.4);
  shape(c, '#e9dfae', (q) => { q.moveTo(70, -52); q.quadraticCurveTo(84, -88, 110, -84); q.quadraticCurveTo(96, -72, 88, -44); q.closePath(); }, 3.2);
  if (flip) { for (const x of [60, 75]) { shape(c, '#fff', ell(x, -34, 7), 2.6); line(c, [[x - 4, -38], [x + 4, -30]], 2.6); line(c, [[x + 4, -38], [x - 4, -30]], 2.6); } }
  else { c.save(); if (charge || tell) halo(c, 67, -34, 40, '#ff4a3a', 0.9); for (const x of [60, 75]) { shape(c, charge || tell ? '#ff6b4a' : '#ffe27a', ell(x, -34, 7, 6.4), 2.6); c.fillStyle = INK; c.beginPath(); c.arc(x + 2, -34, 2.6, 0, 7); c.fill(); } c.restore(); line(c, [[50, -45], [66, -39]], 4); line(c, [[70, -39], [84, -44]], 4); }
  line(c, [[58, -18], [64, -21], [70, -17], [76, -21]], 3);
  const dome = (q: Ctx) => { q.moveTo(-66, -16); q.bezierCurveTo(-68, -112, 50, -116, 54, -18); q.quadraticCurveTo(-6, -4, -66, -16); q.closePath(); };
  shape(c, '#c4622d', dome, 4); c.save(); c.beginPath(); dome(c); c.clip();
  c.fillStyle = '#e78a45'; c.beginPath(); c.ellipse(-26, -78, 32, 11, -0.35, 0, 7); c.fill(); c.strokeStyle = '#84381a'; c.lineWidth = 4; for (const x of [-38, -6, 26]) { c.beginPath(); c.moveTo(x, -110); c.quadraticCurveTo(x - 6, -60, x - 4, -8); c.stroke(); }
  // iron plates fall off as armour cracks
  const plates: [number, number, number][] = [[-34, -46, -0.1], [2, -66, 0.12], [30, -40, 0.2]];
  plates.forEach(([x, y, r], i) => { if (e.arm > i) at(c, x, y, r, 1, 1, () => { shape(c, '#8d95ad', (q) => rr(q, -17, -17, 34, 34, 7), 3); c.fillStyle = '#c9cede'; c.fillRect(-11, -12, 16, 4); c.fillStyle = INK; for (const [a, b] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) { c.beginPath(); c.arc(a, b, 2.2, 0, 7); c.fill(); } }); });
  c.restore(); c.beginPath(); dome(c); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  c.restore();
  if (flip && e.st !== 'ko') dizzyStars(c, 10, -120, t);
}

export function dizzyStars(c: Ctx, x: number, y: number, t: number, rx = 42) { for (let i = 0; i < 4; i++) { const a = t * 4 + (i * Math.PI) / 2; shape(c, '#ffd34e', (q) => star(q, x + Math.cos(a) * rx, y + Math.sin(a) * 11, 9 + Math.sin(a) * 2, a), 2.2); } }

export function drawBossFredo(c: Ctx, e: Enemy, t: number, vy: number) {
  const S = 1.72;
  if (e.fl > 6 && e.fl & 2) { flashed(c, 1, -210, -260, 420, 330, 0.45, (z) => drawBossFredo(z, { ...e, fl: 0 }, t, vy)); return; }
  c.save();
  if (e.st === 'tell' || e.st === 'rage' || e.st === 'doom' || e.st === 'pinned') c.translate(Math.sin(t * 60) * 2, 0);
  const hovering = ['hover', 'rain', 'volley', 'call', 'rise'].includes(e.st) && e.ph === 2;
  if (hovering) { // flying lily throne
    const w = Math.sin(t * 3) * 3; shape(c, '#2f8f55', (q) => q.ellipse(0, 7 + w, 92, 17, 0, 0, 7), 4); shape(c, '#58bf72', (q) => q.ellipse(0, 3 + w, 84, 12, 0, 0, 7), 0); for (let i = 0; i < 5; i++) { const q = (t * 1.6 + i * 0.2) % 1; c.globalAlpha = 0.5 * (1 - q); c.fillStyle = '#c9a8ff'; c.beginPath(); c.ellipse(-60 + i * 30, 20 + q * 44, 9 * (1 - q) + 2, 5, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
  }
  c.scale(S, S);
  const map: Record<string, [string, string]> = { intro: ['idle', 'sly'], idle: ['idle', 'angry'], crouch: ['crouch', 'angry'], hop: [vy < 0 ? 'jump' : 'fall', 'angry'], land: ['crouch', 'angry'], tell: ['crouch', 'sly'], tongue: ['tongue', 'angry'], puff: ['puff', 'angry'], spit: ['roar', 'angry'], rain: ['roar', 'angry'], dizzy: ['dizzy', 'sad'], rage: ['roar', 'angry'], rise: ['idle', 'laugh'], hover: ['idle', 'sly'], volley: ['puff', 'angry'], call: ['roar', 'laugh'], fall: ['fall', 'surprised'], frozen: ['dizzy', 'surprised'], doom: ['roar', 'laugh'], pinned: ['dizzy', 'surprised'], ko: ['ko', 'sad'] };
  const [anim, mood] = map[e.st] ?? ['idle', 'angry'];
  drawFredo(c, { t: e.st === 'frozen' ? 0.3 : t, anim: anim as never, mood, evil: true, armour: e.ph === 1 ? e.arm : 0 });
  c.restore();
  if (e.st === 'dizzy') dizzyStars(c, 4, -178, t, 58);
  if (e.st === 'frozen') { c.globalAlpha = 0.55; shape(c, '#bdeeff', (q) => poly(q, [[-88, 4], [-94, -96], [-62, -168], [10, -186], [74, -160], [94, -84], [86, 4]]), 5, '#5fb4e0'); c.globalAlpha = 0.9; line(c, [[-70, -118], [-46, -150]], 8, '#fff'); line(c, [[-74, -92], [-66, -106]], 7, '#fff'); c.globalAlpha = 1; }
  if (e.ph === 3 && !['frozen', 'ko', 'rage', 'pinned'].includes(e.st)) { const a = 0.3 + Math.sin(t * 6) * 0.08; halo(c, 0, -80, 210, '#a24dff', a); c.save(); c.strokeStyle = '#c77dff'; c.globalAlpha = a * 0.5; c.lineWidth = 17; c.beginPath(); c.ellipse(0, -80, 104, 112, 0, 0, 7); c.stroke(); c.globalAlpha = a; c.strokeStyle = '#f0d4ff'; c.lineWidth = 5; c.stroke(); c.restore(); }
}
