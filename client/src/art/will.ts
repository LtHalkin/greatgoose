import { INK, curve, ell, eye, limb, line, rr, shape, type Ctx, type Pt } from './draw.ts';
import { mouth } from './heroes.ts';

const SKIN = '#ffd9b8', HAIR = '#3a2a2e', HOODIE = '#2f9e6b', DARK = '#1f7550';

/** Will. Appears behind a table, says his one line, and is gone. Feet at the origin, facing right; `top` is how high the table is. */
export function drawWill(c: Ctx, t: number, talk: boolean, top: number) {
  const mood = talk ? 'happy' : 'neutral', bob = Math.sin(t * 3) * 0.8, sh = -top - 20 + bob, y = sh - 21;
  shape(c, '#3d4358', (q) => rr(q, -12, -top + 6, 24, top - 8, 5), 2.8);
  shape(c, DARK, (q) => { q.moveTo(-12, sh + 3); q.quadraticCurveTo(-17, sh - 9, 0, sh - 9); q.quadraticCurveTo(17, sh - 9, 12, sh + 3); q.closePath(); }, 2.8); // hood
  shape(c, HOODIE, (q) => { q.moveTo(-12, sh); q.quadraticCurveTo(0, sh - 5, 12, sh); q.quadraticCurveTo(16, sh + 12, 14, -top + 14); q.lineTo(-14, -top + 14); q.quadraticCurveTo(-16, sh + 12, -12, sh); q.closePath(); }, 2.8);
  line(c, [[-3, sh + 1], [-3.6, sh + 9]], 1.8, '#fff'); line(c, [[4, sh + 1], [4.6, sh + 9]], 1.8, '#fff');
  // head
  c.save(); c.translate(1, y);
  shape(c, HAIR, (q) => { q.moveTo(-14, -7); q.quadraticCurveTo(-24, -9, -22, 0); q.quadraticCurveTo(-25, 6, -19, 9); q.quadraticCurveTo(-18, 14, -9, 13); q.closePath(); }, 2.6); // what is left at the back
  shape(c, SKIN, (q) => { q.moveTo(-15, -8); q.bezierCurveTo(-16, 8, -8, 17, 3, 17); q.bezierCurveTo(14, 17, 19, 8, 18.5, -6); q.bezierCurveTo(18, -32, -15, -33, -15, -8); q.closePath(); }, 2.8);
  shape(c, SKIN, ell(-13.5, 2, 4.2, 5), 2.4);
  c.fillStyle = 'rgba(255,157,138,.55)'; c.beginPath(); c.ellipse(-3.5, 8, 4, 2.6, 0, 0, 7); c.ellipse(15, 7.5, 2.6, 2.4, 0, 0, 7); c.fill();
  eye(c, 0.6, 1, 4.6, 6.2, '#7a4b2a', '#b0793f', mood, t); eye(c, 13.4, 1, 3.9, 6, '#7a4b2a', '#b0793f', mood, t);
  line(c, [[-4, -9.6], [4.4, -11]], 2.8, HAIR); line(c, [[10.6, -11], [17, -9.4]], 2.6, HAIR);
  curve(c, [8.6, 3.2], [10.8, 5], [8.4, 5.8], 1.8, '#d08a62'); mouth(c, 7.5, 10.6, mood, talk, t);
  // the top is mostly shine, with one tuft by the ear and four brave survivors that wave in the breeze
  shape(c, HAIR, (q) => { q.moveTo(-15, -2); q.quadraticCurveTo(-19, -9, -14.5, -14); q.quadraticCurveTo(-11, -10, -11.5, -6); q.quadraticCurveTo(-10, -4, -12, -1); q.closePath(); }, 2.2);
  c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-3, -20, 5.6, 2.6, -0.45, 0, 7); c.ellipse(4.6, -22.6, 1.7, 1.3, 0, 0, 7); c.fill();
  const w = Math.sin(t * 2.6) * 2.2; for (const [x, z, h] of [[-7, -22.5, 6], [0, -25.6, 9], [4, -26, 7], [10, -23.5, 5]]) curve(c, [x, z], [x + 1, z - h], [x + 6 + w, z - h - 1 + Math.abs(w) * 0.4], 1.7, HAIR);
  curve(c, [6, -15.4], [11, -16.8], [16, -14.8], 1.2, '#f3b98f'); curve(c, [7, -18.6], [11, -19.8], [15, -18.2], 1.2, '#f3b98f');
  c.restore();
}
/** His arms and hands. Drawn after the table, because they are very much on it. */
export function drawWillHands(c: Ctx, t: number, top: number, reach: number) {
  const sh = -top - 20 + Math.sin(t * 3) * 0.8;
  for (const s of [-1, 1]) { const h: Pt = [s * reach, -top + 1]; limb(c, [s * 11, sh + 5], [s * reach, sh + 3], [h[0], h[1] - 2], 7.5, s < 0 ? DARK : HOODIE); shape(c, SKIN, ell(h[0], h[1], 6.4, 4.2), 2.4); for (const d of [-2, 1.6]) line(c, [[h[0] + d, h[1] + 0.5], [h[0] + d, h[1] + 3]], 1.3, INK); }
}
