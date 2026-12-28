import type { Hero } from '../../../shared/types.ts';
import { INK, at, blob, clamp, curve, ell, eye, lerp, limb, line, rr, shape, star, type Ctx, type Pose, type Pt } from './draw.ts';

const SKIN = '#ffd9b8', SKIN_S = '#f3b98f';

/** Cian: light brown hair, bright blue eyes. Sarah: brown hair, hazel eyes. */
export const LOOK = {
  cian: { hair: '#c08d55', hairLit: '#dcb27c', hairDark: '#99683a', iris: '#1f8fff', inner: '#7ccaff', top: '#e8483f', topDark: '#b92f35', leg: '#33477e', boot: '#c98744', trim: '#fff1d0' },
  sarah: { hair: '#6e4124', hairLit: '#94603a', hairDark: '#4d2b17', iris: '#6f8a35', inner: '#c48a2c', top: '#ffd34e', topDark: '#e5a92c', leg: '#7a56c8', boot: '#1fa3a3', trim: '#ffffff' },
} as const;

/** Draws a hero with feet at the origin, facing right. About 92 units tall. */
export function drawHero(c: Ctx, who: Hero, p: Pose) {
  const L = LOOK[who], t = p.t, cian = who === 'cian', a = clamp(p.at ?? 0);
  let mood = p.mood ?? 'happy';
  let bob = Math.sin(t * 3.2) * 1.1, lean = 0, squash = 1;
  // feet, hands and body offsets for each animation
  let f1: Pt = [-7, 0], f2: Pt = [8, 0], h1: Pt = [-15, -24], h2: Pt = [15, -25 + bob], tool = -0.5;
  const r = p.run ?? 0;
  switch (p.anim) {
    case 'run':
      bob = -Math.abs(Math.sin(r)) * 4; lean = 0.12;
      f1 = [Math.sin(r) * 15, -Math.max(0, Math.cos(r)) * 11]; f2 = [-Math.sin(r) * 15, -Math.max(0, -Math.cos(r)) * 11];
      h1 = [-Math.sin(r) * 15 - 2, -28 - Math.abs(Math.sin(r)) * 3]; h2 = [Math.sin(r) * 13 + 6, -29]; tool = -0.7; break;
    case 'jump': f1 = [-9, -5]; f2 = [10, -13]; h1 = [-17, -48]; h2 = [18, -46]; bob = -2; squash = 1.05; tool = -1; break;
    case 'fall': f1 = [-11, -9]; f2 = [8, -3]; h1 = [-20, -52]; h2 = [20, -50]; bob = -1; tool = -1.2; if (!p.mood) mood = 'surprised'; break;
    case 'attack':
      f1 = [-13, 0]; f2 = [14, 0];
      if (cian) { const s = a < 0.25 ? lerp(-2.3, -2.7, a * 4) : lerp(-2.7, 1.25, clamp((a - 0.25) / 0.4)); tool = s; h2 = [17 + Math.cos(s) * 6, -34 + Math.sin(s) * 14]; h1 = [8, -32]; lean = a < 0.25 ? -0.1 : 0.17; }
      else { h2 = [23, -35]; h1 = [lerp(-9, 13, clamp(a * 3)), -35]; lean = a < 0.4 ? -0.07 : 0.03; tool = 0; }
      mood = p.mood ?? 'angry'; break;
    case 'special':
      if (cian) { lean = 0.5; f1 = [-24, -6]; f2 = [-9, 0]; h1 = [14, -26]; h2 = [21, -33]; tool = 0.12; mood = 'angry'; bob = 3; }
      else { h2 = [19, -62]; h1 = [-17, -56]; f1 = [-8, -2]; f2 = [9, -4]; tool = -1.5; mood = 'happy'; squash = 1.05; } break;
    case 'hurt': case 'dead': f1 = [-15, -5]; f2 = [13, -9]; h1 = [-21, -46]; h2 = [21, -44]; lean = -0.32; mood = p.anim === 'dead' ? 'dead' : 'scared'; tool = -2; break;
    case 'cheer': { const j = Math.abs(Math.sin(t * 6)); bob = -j * 9; f1 = [-8, -j * 9]; f2 = [8, -j * 9]; h1 = [-18, -66 - j * 8]; h2 = [19, -67 - j * 8]; tool = -1.4 + Math.sin(t * 12) * 0.2; mood = p.mood ?? 'laugh'; break; }
    case 'wave': h2 = [21 + Math.sin(t * 12) * 5, -66]; tool = -1.6; mood = p.mood ?? 'happy'; h1 = [-15, -24]; break;
    case 'crouch': squash = 0.86; break;
  }
  // the slingshot fork always points up and away from her face
  if (!cian && p.anim !== 'attack') tool = p.anim === 'wave' || p.anim === 'cheer' || p.anim === 'special' ? 0.25 + Math.sin(t * 10) * 0.12 : p.anim === 'hurt' || p.anim === 'dead' ? 1.1 : 0.75;
  const hipY = -21 + bob * 0.4, shY = -41 + bob;
  c.save();
  c.scale(2 - squash, squash);
  // legs
  const leg = (f: Pt, hx: number, back: boolean) => {
    limb(c, [hx, hipY], [(hx + f[0]) / 2 + 5, (hipY + f[1]) / 2], [f[0], f[1] - 7], 9, back ? (cian ? '#26365f' : '#5f3fa6') : L.leg);
    at(c, f[0], f[1], p.anim === 'run' ? clamp(f[1] / -14, 0, 1) * 0.5 : 0, 1, 1, () => {
      shape(c, L.boot, (q) => { q.moveTo(-6, -10); q.lineTo(5, -10); q.quadraticCurveTo(13, -7, 13, 0); q.lineTo(-7, 0); q.closePath(); }, 2.6);
      line(c, [[-6, -1.5], [12, -1.5]], 2.2, cian ? '#7a4a22' : '#0e6a72');
    });
  };
  leg(f1, -4, true);
  c.save();
  c.translate(0, hipY); c.rotate(lean); c.translate(0, -hipY);

  const headY = -62 + bob * 1.15;
  // things worn on the back
  if (cian) shape(c, '#b8773a', (q) => rr(q, -23, shY + 1, 15, 21, 6), 2.8);
  else {
    const sw = Math.sin(t * 3 + r) * 3 + (p.anim === 'run' || p.anim === 'special' ? -6 : 0) + (p.anim === 'fall' ? -3 : 0), up = p.anim === 'fall' ? -14 : 0;
    shape(c, L.hair, blob([[-6, headY - 14], [-20, headY - 8], [-25 + sw, headY + 12 + up], [-23 + sw * 1.6, headY + 33 + up * 1.6], [-13 + sw * 1.5, headY + 31 + up * 1.4], [-8, headY + 14]]), 2.8);
    curve(c, [-15, headY], [-20 + sw * 0.6, headY + 12], [-18 + sw * 1.4, headY + 25 + up], 2.2, L.hairLit);
  }
  // back arm
  const arm = (h: Pt, sx: number, back: boolean) => {
    const e: Pt = [(sx + h[0]) / 2 + (back ? -4 : 3), (shY + 4 + h[1]) / 2 + 6];
    limb(c, [sx, shY + 4], e, h, 7.5, back ? L.topDark : L.top);
    shape(c, SKIN, ell(h[0], h[1], 4.6), 2.4);
  };
  arm(h1, -7, true);
  // torso
  const torso = (q: Ctx) => { q.moveTo(-10, shY); q.quadraticCurveTo(0, shY - 4, 10, shY); q.quadraticCurveTo(13, shY + 13, 12, hipY + 3); q.quadraticCurveTo(0, hipY + 7, -12, hipY + 3); q.quadraticCurveTo(-13, shY + 13, -10, shY); q.closePath(); };
  shape(c, L.top, torso, 2.8);
  c.save(); c.beginPath(); torso(c); c.clip();
  if (cian) {
    c.fillStyle = L.topDark; c.fillRect(-14, shY - 4, 7, 34);
    c.fillStyle = L.trim; c.fillRect(1.5, shY - 2, 3, 30); c.fillRect(-14, hipY - 6, 30, 3.4);
    c.fillStyle = L.leg; c.fillRect(-14, hipY + 0.5, 30, 8);
    line(c, [[-9, shY], [-7, hipY - 7]], 3.4, '#8d5526');
  } else {
    c.fillStyle = '#fff'; for (let y = shY + 3; y < hipY; y += 7) c.fillRect(-14, y, 30, 2.6);
    c.fillStyle = L.leg; c.fillRect(-6, shY + 9, 16, 30); c.fillRect(-14, hipY - 6, 30, 14);
    line(c, [[-5, shY - 2], [-4, shY + 11]], 4, L.leg); line(c, [[8, shY - 2], [8, shY + 11]], 4, L.leg);
    c.fillStyle = '#ffd34e'; for (const x of [-3.6, 7.6]) { c.beginPath(); c.arc(x, shY + 12, 2, 0, 7); c.fill(); }
    c.strokeStyle = INK; c.lineWidth = 1.6; c.strokeRect(-1.5, hipY - 6, 8, 5);
  }
  c.restore();
  c.beginPath(); torso(c); c.lineWidth = 2.8; c.strokeStyle = INK; c.stroke();
  if (cian) {
    // mustard scarf with a tail that follows the wind
    const w = Math.sin(t * 7 + r) * 3, back = p.anim === 'run' || p.anim === 'special' ? 10 : 0;
    shape(c, '#ffc233', blob([[-9, shY - 1], [-19 - back, shY + 3 + w - back * 0.5], [-25 - back * 1.4, shY + 12 + w - back], [-17 - back, shY + 12 + w - back * 0.8], [-7, shY + 5]]), 2.4);
    shape(c, '#ffd34e', (q) => q.ellipse(1, shY - 1, 12, 5.4, 0.05, 0, 7), 2.6);
  }
  c.save();
  const tilt = p.anim === 'hurt' ? -0.2 : mood === 'sad' ? 0.1 : Math.sin(t * 1.6) * 0.025 - lean * 0.55;
  c.translate(1, headY + 12); c.rotate(tilt); c.translate(-1, -headY - 12);
  head(c, who, headY, mood, t, !!p.talk);
  c.restore();

  // front arm and tool
  if (cian) {
    at(c, h2[0], h2[1], tool, 1, 1, () => {
      line(c, [[-16, 0], [34, 0]], 7.5); line(c, [[-16, 0], [34, 0]], 3.6, '#c98d4e');
      shape(c, '#e3b274', (q) => { q.moveTo(30, -3); q.quadraticCurveTo(38, -11, 56, -9); q.quadraticCurveTo(62, 0, 56, 9); q.quadraticCurveTo(38, 11, 30, 3); q.closePath(); }, 2.8);
      line(c, [[41, 0], [55, 0]], 2, '#b57c40'); c.fillStyle = '#e8483f'; c.fillRect(46.5, -7.6, 4, 15.2);
    });
  } else {
    at(c, h2[0], h2[1], tool, 1, 1, () => {
      line(c, [[0, 4], [0, -8]], 7.5); line(c, [[0, 4], [0, -8]], 3.8, '#c98d4e');
      curve(c, [0, -8], [-9, -9], [-7, -19], 7); curve(c, [0, -8], [9, -9], [7, -19], 7);
      curve(c, [0, -8], [-9, -9], [-7, -19], 3.4, '#c98d4e'); curve(c, [0, -8], [9, -9], [7, -19], 3.4, '#c98d4e');
      if (p.anim === 'attack' && a < 0.35) { const b: Pt = [h1[0] - h2[0], h1[1] - h2[1]]; line(c, [[-7, -18], b, [7, -18]], 2, '#e8483f'); shape(c, '#fff3b0', (q) => star(q, b[0], b[1], 7, t * 6), 2); }
      else curve(c, [-7, -18], [0, -13], [7, -18], 2.2, '#e8483f');
    });
    if (p.anim === 'special') for (let i = 0; i < 4; i++) { const q = t * 7 + i * 1.6; shape(c, '#fff3b0', (d) => star(d, h2[0] + Math.cos(q) * 16, h2[1] - 14 + Math.sin(q) * 10, 4.5, q), 1.6); }
  }
  arm(h2, 8, false);
  c.restore();
  leg(f2, 5, false);
  c.restore();
}

function head(c: Ctx, who: Hero, y: number, mood: string, t: number, talk: boolean) {
  const L = LOOK[who], cian = who === 'cian';
  c.save(); c.translate(1, y);
  // hair behind the face
  if (cian) shape(c, L.hairDark, blob([[-19, -10], [-20, 6], [-14, 15], [-4, 14], [8, -14], [-6, -22]]), 2.8);
  else shape(c, L.hairDark, blob([[-20, -10], [-22, 10], [-15, 19], [-3, 17], [10, -14], [-6, -24]]), 2.8);
  // face
  shape(c, SKIN, (q) => { q.moveTo(-14, -8); q.bezierCurveTo(-16, 8, -8, 17, 3, 17); q.bezierCurveTo(14, 17, 19, 8, 18, -4); q.bezierCurveTo(17, -18, -12, -20, -14, -8); q.closePath(); }, 2.8);
  shape(c, SKIN, ell(-13.5, 2, 4.2, 5), 2.4); curve(c, [-14.5, 1], [-12, 2], [-13.5, 4.5], 1.4, SKIN_S);
  c.fillStyle = '#ff9d8a'; c.globalAlpha = 0.55; c.beginPath(); c.ellipse(-3.5, 8, 4, 2.6, 0, 0, 7); c.ellipse(15, 7.5, 2.6, 2.4, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  if (cian) { c.fillStyle = '#d99a6c'; for (const [x, z] of [[-3, 5.6], [0, 6.8], [12.6, 5.4]]) { c.beginPath(); c.arc(x, z, 0.8, 0, 7); c.fill(); } }
  // eyes
  eye(c, 0.6, 1, 4.6, 6.2, L.iris, L.inner, mood, t); eye(c, 13.4, 1, 3.9, 6, L.iris, L.inner, mood, t);
  if (!cian && mood !== 'laugh' && mood !== 'dead') { line(c, [[-2.6, -3.4], [-4.8, -5.8]], 1.7); line(c, [[16.4, -3.4], [18, -5.6]], 1.6); }
  // brows
  const b = mood === 'angry' ? [-10.5, -6.4, -7.4, -11] : mood === 'sad' || mood === 'scared' ? [-8.4, -12.4, -12.6, -8.6] : mood === 'surprised' ? [-13, -14, -14, -12.6] : [-10, -11.4, -11.4, -9.8];
  line(c, [[-3.4, b[0]], [4.4, b[1]]], 2.4, L.hairDark); line(c, [[11, b[2]], [16.8, b[3]]], 2.2, L.hairDark);
  curve(c, [8.6, 3.2], [10.8, 5], [8.4, 5.8], 1.8, '#d08a62');
  mouth(c, 7.5, 10.6, mood, talk, t);
  // fringe
  if (cian) {
    const wob = Math.sin(t * 2.2) * 0.7;
    shape(c, L.hair, (q) => {
      q.moveTo(-17, 2); q.quadraticCurveTo(-23, -8, -18, -15); q.quadraticCurveTo(-21, -20, -15 + wob, -23); q.quadraticCurveTo(-9, -23, -8, -22); q.quadraticCurveTo(-5, -30, 3 + wob, -29); q.quadraticCurveTo(1, -26, 4, -24.5);
      q.quadraticCurveTo(11, -29, 17 + wob, -24); q.quadraticCurveTo(14, -22, 16, -20); q.quadraticCurveTo(23, -18, 21, -9); q.quadraticCurveTo(17, -13, 13, -12); q.quadraticCurveTo(12, -9, 13, -7); q.quadraticCurveTo(7, -9, 5, -13.5); q.quadraticCurveTo(3, -9, -2, -7); q.quadraticCurveTo(-3, -10, -2, -13); q.quadraticCurveTo(-9, -10, -11, -4); q.quadraticCurveTo(-13, -4, -13, 0); q.closePath();
    }, 2.8);
    curve(c, [-13, -16], [-6, -23], [2, -22], 2.6, L.hairLit); curve(c, [6, -21], [11, -23], [15, -18], 2.4, L.hairLit); curve(c, [-15, -10], [-15, -13], [-12, -15], 2.2, L.hairLit);
  } else {
    shape(c, L.hair, (q) => {
      q.moveTo(-15, 12); q.quadraticCurveTo(-23, 0, -19, -13); q.quadraticCurveTo(-14, -26, 3, -26); q.quadraticCurveTo(20, -25, 21, -8); q.quadraticCurveTo(21, 0, 19.5, 5); q.quadraticCurveTo(18.6, -5, 14, -12);
      q.quadraticCurveTo(4, -8.5, -6, -12.5); q.quadraticCurveTo(-10, -6, -10, 1); q.quadraticCurveTo(-10, 8, -15, 12); q.closePath();
    }, 2.8);
    curve(c, [-14, -10], [-9, -21], [4, -21], 2.8, L.hairLit); curve(c, [9, -20], [15, -18], [17, -11], 2.2, L.hairLit); curve(c, [-16, 3], [-17, -2], [-15.5, -6], 2, L.hairLit);
    shape(c, '#ffd34e', (q) => star(q, -8.5, -13.5, 6.6, -0.2), 2.2);
  }
  c.restore();
}

export function mouth(c: Ctx, x: number, y: number, mood: string, talk: boolean, t: number, k = 1) {
  const open = talk ? Math.abs(Math.sin(t * 15)) : 0;
  const big = (w: number, h: number) => {
    shape(c, '#7a1f38', (q) => { q.moveTo(x - w, y - 1); q.quadraticCurveTo(x, y + 0.6, x + w, y - 1.6); q.quadraticCurveTo(x + w * 0.7, y + h, x, y + h); q.quadraticCurveTo(x - w * 0.8, y + h, x - w, y - 1); q.closePath(); }, 2);
    c.fillStyle = '#ff7f8d'; c.beginPath(); c.ellipse(x, y + h * 0.78, w * 0.5, h * 0.24, 0, 0, 7); c.fill();
  };
  if (mood === 'laugh') return big(5.6 * k, 6.4 * k);
  if (talk && open > 0.3) return big(4.4 * k, (2 + open * 4) * k);
  if (mood === 'surprised' || mood === 'scared') { shape(c, '#7a1f38', ell(x, y + 1.6, 2.8 * k, 3.4 * k), 2); return; }
  if (mood === 'dead') { curve(c, [x - 4, y + 2], [x, y - 1], [x + 4, y + 2], 2.2); return; }
  if (mood === 'sad') { curve(c, [x - 4 * k, y + 2.6], [x, y - 1.6], [x + 4 * k, y + 2.2], 2.2); return; }
  if (mood === 'angry') { line(c, [[x - 4 * k, y + 1.4], [x + 3.6 * k, y + 0.2]], 2.4); return; }
  if (mood === 'neutral') { line(c, [[x - 3 * k, y + 0.6], [x + 3 * k, y + 0.4]], 2.2); return; }
  curve(c, [x - 5 * k, y - 0.6], [x, y + 5 * k], [x + 4.6 * k, y - 1.4], 2.3);
}
