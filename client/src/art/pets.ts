import { INK, curve, ell, eye, line, poly, shape, star, type Ctx, type Pose, type Pt } from './draw.ts';

export type Pet = 'cora' | 'martin' | 'bowie';
export const PETS: Pet[] = ['martin', 'cora', 'bowie'];

const BLACK = '#2c2a36', GREY = '#949aa8', GREY_L = '#c3c8d2', BROWN = '#a9683a', BROWN_L = '#c98a55', WHITE = '#fffdf8', PINK = '#f29aa8';

/** Fills a shape, paints markings that stay inside it, then draws the outline on top. */
function coat(c: Ctx, base: string, path: (c: Ctx) => void, marks?: () => void, lw = 3) {
  c.beginPath(); path(c); c.fillStyle = base; c.fill();
  if (marks) { c.save(); c.clip(); marks(); c.restore(); }
  c.beginPath(); path(c); c.lineWidth = lw; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke();
}
const dab = (c: Ctx, col: string, path: (c: Ctx) => void) => { c.fillStyle = col; c.beginPath(); path(c); c.fill(); };

/** Cora: grey and black tabby. Bowie: white, black and brown. Martin: white, brown and black husky. Feet at the origin, facing right. */
export function drawPet(c: Ctx, who: Pet, p: Pose) {
  const t = p.t, m = p.mood ?? 'happy', dog = who === 'martin', r = p.run ?? t * 10;
  let hop = 0, f: number[] = [0, 0, 0, 0], lift: number[] = [0, 0, 0, 0], tilt = Math.sin(t * 1.7) * 0.03, bark = 0;
  if (p.anim === 'run') { hop = Math.abs(Math.sin(r)) * 7; f = [Math.sin(r) * 11, Math.sin(r + 0.7) * 11, -Math.sin(r) * 11, -Math.sin(r + 0.7) * 11]; lift = f.map((v, i) => Math.max(0, Math.cos(r + i)) * 5); tilt = -0.06; }
  if (p.anim === 'cheer' || p.anim === 'hop') hop = Math.abs(Math.sin(t * 6.5)) * 14;
  if (p.anim === 'attack') { const q = Math.sin(t * 19); f = [0, 0, 8 + q * 5, 9 - q * 5]; lift = [0, 0, 4 + q * 4, 4 - q * 4]; tilt = 0.12 + q * 0.05; }
  if (p.talk) bark = Math.abs(Math.sin(t * 13));
  const wag = Math.sin(t * (dog ? (m === 'angry' ? 5 : 13) : 2.6));
  c.save(); if (dog) c.scale(1.34, 1.34); c.translate(0, -hop);
  const legCol = who === 'cora' ? GREY : WHITE;
  const leg = (x: number, i: number, back: boolean) => { const X = x + f[i], Y = -lift[i]; shape(c, who === 'cora' && back ? '#7c8290' : back ? '#e6e3e6' : legCol, (q) => { q.moveTo(x - 5, -20); q.lineTo(X - 5, Y - 5); q.quadraticCurveTo(X - 5, Y, X, Y); q.lineTo(X + 5, Y); q.quadraticCurveTo(X + 8, Y - 1, X + 6, Y - 6); q.lineTo(x + 5, -20); q.closePath(); }, 2.6); if (who === 'cora') line(c, [[(x + X) / 2 - 3, -11 + Y / 2], [(x + X) / 2 + 3, -11 + Y / 2]], 2.4, BLACK); };
  // tail
  if (dog) {
    c.save(); c.translate(-24, -30); c.rotate(wag * 0.13);
    coat(c, WHITE, (q) => { q.moveTo(3, 6); q.bezierCurveTo(-20, 2, -25, -26, -6, -31); q.bezierCurveTo(8, -33, 10, -17, 0, -16); q.bezierCurveTo(-7, -15, -3, -6, 8, -4); q.closePath(); }, () => { dab(c, BROWN, ell(-13, -8, 13, 17)); dab(c, BLACK, ell(-17, -7, 11, 17)); });
    c.restore();
  } else {
    const a: Pt = [-23, -23], b: Pt = [-44, -30], d: Pt = [-34 + wag * 5, -60]; curve(c, a, b, d, 12); curve(c, a, b, d, 7, who === 'cora' ? GREY : BLACK);
    const on = (q: number): Pt => [(1 - q) ** 2 * a[0] + 2 * q * (1 - q) * b[0] + q * q * d[0], (1 - q) ** 2 * a[1] + 2 * q * (1 - q) * b[1] + q * q * d[1]];
    if (who === 'cora') for (const q of [0.35, 0.58, 0.8, 1]) { const [x, y] = on(q); dab(c, BLACK, ell(x, y, 3.5, 2.4)); } else { const [x, y] = on(0.98); dab(c, WHITE, ell(x, y, 3.5, 4.5)); }
  }
  leg(-13, 1, true); leg(13, 2, true);
  // body
  coat(c, who === 'cora' ? GREY : WHITE, (q) => { q.moveTo(-28, -23); q.bezierCurveTo(-29, -40, -8, -40, 2, -38); q.bezierCurveTo(16, -40, 25, -34, 23, -21); q.bezierCurveTo(21, -9, 8, -10, -4, -10); q.bezierCurveTo(-18, -9, -28, -11, -28, -23); q.closePath(); }, () => {
    if (who === 'cora') { dab(c, GREY_L, ell(2, -9, 20, 5)); for (const x of [-22, -13, -4, 5]) curve(c, [x, -42], [x - 4, -30], [x + 1, -21], 3.6, BLACK); }
    if (who === 'bowie') { dab(c, BLACK, ell(-17, -36, 14, 13, 0.3)); dab(c, BROWN_L, ell(4, -38, 11, 11)); dab(c, BROWN_L, ell(-24, -17, 6, 6)); }
    if (dog) { dab(c, BROWN, (q) => { q.moveTo(-34, -13); q.quadraticCurveTo(-10, -27, 14, -20); q.lineTo(26, -46); q.lineTo(-34, -46); q.closePath(); }); dab(c, BLACK, (q) => { q.moveTo(-34, -20); q.quadraticCurveTo(-10, -33, 12, -26); q.lineTo(24, -46); q.lineTo(-34, -46); q.closePath(); }); dab(c, WHITE, ell(22, -20, 9, 14)); }
  });
  leg(-20, 0, false); leg(18, 3, false);
  // head
  c.save(); c.translate(18, -46 - bark * 2); c.rotate(tilt - bark * 0.1 + (m === 'sad' ? 0.15 : 0));
  const flat = m === 'angry' ? 0.35 : 0;
  for (const s of [-1, 1]) {
    const col = who === 'cora' ? GREY : who === 'bowie' ? (s < 0 ? BLACK : BROWN_L) : BLACK; c.save(); c.translate(s * 10.5, -10); c.rotate(s * flat);
    shape(c, col, (q) => { q.moveTo(-7.5, 4); q.quadraticCurveTo(-3 + s * 3, -12, s * 4.5, -16); q.quadraticCurveTo(8, -6, 7.5, 5); q.closePath(); }, 2.8); dab(c, dog ? BROWN_L : PINK, (q) => { q.moveTo(-3, 2); q.lineTo(s * 3, -9.5); q.lineTo(4, 2); q.closePath(); }); c.restore();
  }
  coat(c, who === 'cora' ? GREY : dog ? BLACK : WHITE, (q) => { q.moveTo(-18, 1); q.bezierCurveTo(-19, -16, -8, -17, 0, -17); q.bezierCurveTo(9, -17, 19, -15, 18.5, 1); q.bezierCurveTo(18, 12, 9, 15, 1, 15); q.bezierCurveTo(-9, 15, -17, 12, -18, 1); q.closePath(); }, () => {
    if (who === 'cora') { for (const x of [-5, 1, 7]) line(c, [[x, -18], [x * 0.9 + 0.2, -10]], 2.8, BLACK); for (const s of [-1, 1]) { line(c, [[s * 20, 1], [s * 13, 3]], 2.6, BLACK); line(c, [[s * 20, 7], [s * 13, 7.5]], 2.6, BLACK); } dab(c, GREY_L, ell(3, 9, 9, 6.5)); }
    if (who === 'bowie') { dab(c, BLACK, ell(-13, -9, 12.5, 13, -0.3)); dab(c, BROWN_L, ell(17, -11, 10.5, 12, 0.3)); }
    if (dog) { dab(c, BROWN, (q) => { q.moveTo(-20, 18); q.lineTo(-17, -3); q.quadraticCurveTo(-7, -13, 1.5, -3); q.quadraticCurveTo(10, -13, 18, -3); q.lineTo(21, 18); q.closePath(); }); dab(c, WHITE, (q) => { q.moveTo(-18, 18); q.lineTo(-14, 0); q.quadraticCurveTo(-6, -10, 1.5, 1); q.quadraticCurveTo(9, -10, 15.5, 0); q.lineTo(19, 18); q.closePath(); }); dab(c, WHITE, (q) => poly(q, [[0, -13], [3, -13], [3.4, 4], [-0.4, 4]])); for (const x of [-7, 10]) dab(c, WHITE, ell(x, -10.5, 2.6, 1.8)); }
  });
  const iris = who === 'cora' ? ['#e0a81f', '#ffd968'] : who === 'bowie' ? ['#5d9e35', '#a9db6a'] : ['#2f9be6', '#a5dcff'];
  eye(c, -6, -1.6, 4.7, 5.4, iris[0], iris[1], m, t); eye(c, 10, -1.6, 4.7, 5.4, iris[0], iris[1], m, t);
  if (m === 'angry') { line(c, [[-11.5, -9.5], [-2, -6]], 2.8); line(c, [[15.5, -9.5], [6, -6]], 2.8); }
  // muzzle, nose and mouth
  if (dog) shape(c, WHITE, ell(3, 8, 8.6, 6), 1.8);
  const open = Math.max(bark * 6, m === 'laugh' ? 5 : m === 'surprised' ? 4 : dog && m === 'happy' ? 3 : 0), my = dog ? 9.5 : 8;
  if (open > 1) { shape(c, '#8a2440', (q) => { q.moveTo(-2, my); q.quadraticCurveTo(3, my + open * 2.1, 8, my); q.closePath(); }, 2); if (dog) dab(c, '#ff8fa5', ell(3, my + open * 0.75, 2, open * 0.42)); if (m === 'angry') for (const x of [0.4, 5.6]) dab(c, '#fff', (q) => poly(q, [[x - 1.5, my], [x + 1.5, my], [x, my + 3.6]])); }
  else { curve(c, [3, my - 2], [0.5, my + 2.5], [-2.5, my + 0.4], 1.9); curve(c, [3, my - 2], [5.5, my + 2.5], [8.5, my + 0.4], 1.9); }
  shape(c, dog ? INK : PINK, (q) => { q.moveTo(-0.4 - (dog ? 1 : 0), 4); q.lineTo(6.4 + (dog ? 1 : 0), 4); q.quadraticCurveTo(4.6, 8, 3, 8); q.quadraticCurveTo(1.4, 8, -0.4 - (dog ? 1 : 0), 4); q.closePath(); }, 1.6);
  if (!dog) for (const s of [-1, 1]) for (const k of [0, 1]) line(c, [[3 + s * 9, 7 + k * 3], [3 + s * 20, 5 + k * 5]], 1.2, 'rgba(43,27,61,.65)');
  c.restore();
  // collars
  const col = dog ? '#e8483f' : who === 'cora' ? '#7a56c8' : '#1fa3a3';
  curve(c, [8, -31], [18, -25], [29, -31], 7); curve(c, [8, -31], [18, -25], [29, -31], 3.6, col);
  if (who === 'bowie') shape(c, '#ffc52e', (q) => poly(q, [[17, -29], [24, -29], [21, -24], [25, -24], [17, -15], [19, -22], [15, -22]]), 1.8); // a lightning bolt, naturally
  else if (dog) shape(c, '#ffc52e', (q) => star(q, 19, -22, 5.6), 1.8); else shape(c, '#ffc52e', ell(19, -23, 3.8), 1.8);
  c.restore();
}
