import { INK, at, blob, clamp, curve, ell, eye, lerp, limb, line, poly, rr, shape, star, type Ctx, type Pose } from './draw.ts';

const ORANGE = '#ff8a1f', ORANGE_D = '#e06a08';

function webFoot(c: Ctx, x: number, y: number, s = 1, color = ORANGE) {
  shape(c, color, (q) => { q.moveTo(x - 5 * s, y - 4 * s); q.lineTo(x + 3 * s, y - 5 * s); q.quadraticCurveTo(x + 9 * s, y - 4 * s, x + 14 * s, y); q.lineTo(x + 8 * s, y - 0.4); q.lineTo(x + 4 * s, y); q.lineTo(x - 1 * s, y - 0.4); q.lineTo(x - 6 * s, y); q.closePath(); }, 2.4);
}

/** Gooise: white goose, orange beak, orange feet. Feet at the origin, facing right, about 84 tall. */
export function drawGoose(c: Ctx, p: Pose) {
  const t = p.t, m = p.mood ?? 'happy';
  let hop = 0, flap = Math.sin(t * 2.4) * 0.05, honk = 0, neck = Math.sin(t * 2.1) * 1.6, step = 0;
  if (p.anim === 'cheer' || p.anim === 'hop') { hop = Math.abs(Math.sin(t * 7)) * 12; flap = Math.sin(t * 24) * 0.7 - 0.5; }
  if (m === 'scared' || m === 'surprised') flap = Math.sin(t * 20) * 0.28 - 0.25;
  if (p.anim === 'run') { step = Math.sin((p.run ?? t * 10)) * 7; hop = Math.abs(step) * 0.4; }
  if (p.talk) { honk = Math.abs(Math.sin(t * 14)); neck += honk * 3; }
  const droop = m === 'sad' ? 6 : 0;
  c.save(); c.translate(0, -hop);
  const lift = hop > 2 ? 3 : 0;
  limb(c, [-5, -20], [-6, -12], [-5 + step, -4 + lift], 4, ORANGE_D, 4.4); webFoot(c, -5 + step, lift);
  limb(c, [6, -20], [7, -12], [8 - step, -4 + lift], 4, ORANGE, 4.4); webFoot(c, 8 - step, lift);
  // body with an upturned tail
  shape(c, '#ffffff', (q) => { q.moveTo(-34, -44); q.quadraticCurveTo(-27, -40, -20, -42); q.quadraticCurveTo(0, -48, 17, -40); q.quadraticCurveTo(27, -30, 18, -19); q.quadraticCurveTo(4, -10, -12, -14); q.quadraticCurveTo(-29, -19, -34, -44); q.closePath(); }, 3);
  c.fillStyle = '#dfe6f5'; c.beginPath(); c.ellipse(-3, -17.5, 16, 4.4, -0.05, 0, 7); c.fill();
  curve(c, [-29, -38], [-25, -35], [-20, -35], 2, '#c8d2e8');
  // neck and head
  const hx = 21 + neck + honk * 3, hy = -76 + droop * 1.6 - honk * 2;
  shape(c, '#ffffff', (q) => { q.moveTo(4, -40); q.bezierCurveTo(12, -50, 9 + neck, -62, hx - 9, hy + 3); q.lineTo(hx + 5, hy + 7); q.bezierCurveTo(17 + neck, -56, 25, -46, 21, -29); }, 3);
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(11, -33, 11, 9, 0.5, 0, 7); c.fill();
  at(c, hx, hy, (m === 'sad' ? 0.22 : 0) - honk * 0.18, 1, 1, () => {
    shape(c, '#ffffff', ell(0, 0, 13.5, 12), 3);
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-3, 8, 6, 5, 0, 0, 7); c.fill();
    // beak
    const o = Math.max(honk * 9, m === 'laugh' ? 7 : m === 'surprised' || m === 'scared' ? 5 : 0);
    if (o > 1) { shape(c, '#8a2440', (q) => poly(q, [[9, 0], [22, -1], [19, o + 3], [9, 6]]), 2); shape(c, ORANGE_D, (q) => { q.moveTo(8, 4); q.quadraticCurveTo(16, 4 + o, 24, 3 + o); q.quadraticCurveTo(17, 10 + o, 8, 8); q.closePath(); }, 2.4); }
    shape(c, ORANGE, (q) => { q.moveTo(9, -6); q.quadraticCurveTo(19, -7, 28, 1 - o * 0.3); q.quadraticCurveTo(29, 5 - o * 0.3, 23, 5 - o * 0.2); q.quadraticCurveTo(14, 6, 9, 6); q.quadraticCurveTo(6, 0, 9, -6); q.closePath(); }, 2.6);
    c.fillStyle = INK; c.beginPath(); c.arc(16.5, -1.6, 1.1, 0, 7); c.fill();
    eye(c, 3, -3.4, 4.6, 5.8, '#3a2a55', '#6d5a94', m, t);
    if (m === 'angry') line(c, [[-2, -11.5], [8, -8.4]], 2.8); else if (m === 'sad' || m === 'scared') line(c, [[-2, -9.6], [7, -12.6]], 2.4);
    if (m === 'fond') { c.fillStyle = '#ff9db0'; c.globalAlpha = 0.8; c.beginPath(); c.ellipse(0, 4, 3.6, 2.2, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
    for (const [x, r] of [[-2, -0.5], [2, -0.1]] as const) at(c, x, -11, r + Math.sin(t * 5) * 0.08, 1, 1, () => curve(c, [0, 0], [-1, -5], [2, -7], 3));
  });
  // blue neckerchief
  shape(c, '#3aa0e8', (q) => { q.moveTo(7, -49); q.quadraticCurveTo(15, -45, 23, -48); q.lineTo(20, -41); q.lineTo(15, -34); q.lineTo(9, -41); q.closePath(); }, 2.4);
  // wing
  at(c, -2, -35, flap, 1, 1, () => {
    shape(c, '#ffffff', (q) => { q.moveTo(9, -4); q.quadraticCurveTo(10, 11, -7, 13); q.quadraticCurveTo(-14, 13, -23, 6); q.lineTo(-17, 6); q.lineTo(-24, 0); q.lineTo(-16, 1); q.quadraticCurveTo(-6, -9, 9, -4); q.closePath(); }, 2.6);
    curve(c, [-11, 7], [-3, 9], [3, 3], 2, '#c8d2e8');
  });
  c.restore();
}

/** Pengiu: black and white penguin, orange beak and feet. About 70 tall. */
export function drawPenguin(c: Ctx, p: Pose) {
  const t = p.t, m = p.mood ?? 'happy';
  let hop = 0, flap = 0.18 + Math.sin(t * 2.2) * 0.06, rock = Math.sin(t * 1.7) * 0.02, step = 0;
  if (p.anim === 'cheer' || p.anim === 'hop') { hop = Math.abs(Math.sin(t * 6.4)) * 11; flap = 1.5 + Math.sin(t * 18) * 0.5; }
  if (m === 'scared') { flap = 1.1 + Math.sin(t * 22) * 0.3; rock = Math.sin(t * 26) * 0.03; }
  if (p.anim === 'run') { step = Math.sin(p.run ?? t * 9) * 5; rock = Math.sin(p.run ?? t * 9) * 0.13; }
  const talk = p.talk ? Math.abs(Math.sin(t * 13)) : 0;
  c.save(); c.translate(0, -hop);
  webFoot(c, -10 + step, 0, 1.3, ORANGE_D); webFoot(c, 7 - step, 0, 1.3);
  c.translate(0, -8); c.rotate(rock); c.translate(0, 4);
  at(c, -19, -36, flap, 1, 1, () => shape(c, '#1f2233', blob([[0, -6], [-7, 6], [-9, 22], [-3, 25], [4, 12], [6, -2]]), 2.6));
  shape(c, '#2a2e42', (q) => { q.moveTo(-1, -72); q.bezierCurveTo(24, -72, 25, -44, 24, -26); q.bezierCurveTo(24, -8, 14, -3, 0, -3); q.bezierCurveTo(-15, -3, -25, -8, -25, -26); q.bezierCurveTo(-25, -46, -24, -72, -1, -72); q.closePath(); }, 3);
  curve(c, [-18, -52], [-16, -64], [-5, -67], 3, '#4d5472');
  // white front, heart shaped at the face
  shape(c, '#ffffff', (q) => { q.moveTo(6, -56); q.bezierCurveTo(4, -64, -11, -62, -10, -49); q.bezierCurveTo(-9, -43, -15, -36, -15, -24); q.bezierCurveTo(-15, -8, -5, -6, 4, -6); q.bezierCurveTo(17, -6, 21, -14, 20, -26); q.bezierCurveTo(20, -36, 19, -41, 20, -49); q.bezierCurveTo(20, -62, 8, -63, 6, -56); q.closePath(); }, 0);
  c.fillStyle = '#dde5f4'; c.beginPath(); c.ellipse(4, -10, 14, 4, 0, 0, 7); c.fill();
  eye(c, -1.5, -50, 4.6, 5.8, '#3a2a55', '#6d5a94', m, t); eye(c, 14, -50, 4, 5.6, '#3a2a55', '#6d5a94', m, t);
  if (m === 'angry') { line(c, [[-6, -59], [3, -56]], 2.4); line(c, [[10, -56], [18, -59]], 2.4); }
  if (m === 'neutral') { line(c, [[-6, -55], [3, -55]], 2.8); line(c, [[10, -55], [18, -55]], 2.8); }
  if (m === 'sad' || m === 'scared') { line(c, [[-6, -57], [2, -60]], 2.2); line(c, [[11, -60], [18, -57]], 2.2); }
  c.fillStyle = '#ffb3bd'; c.globalAlpha = 0.8; c.beginPath(); c.ellipse(-6, -42, 3.4, 2.2, 0, 0, 7); c.ellipse(18, -42, 2.2, 2, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  const o = Math.max(talk * 6, m === 'laugh' || m === 'surprised' ? 4.5 : m === 'scared' ? 3 : 0);
  if (o > 0.8) shape(c, ORANGE_D, (q) => { q.moveTo(3, -43); q.quadraticCurveTo(9, -36 + o, 15, -41 + o * 0.5); q.lineTo(14, -44); q.closePath(); }, 2.2);
  shape(c, ORANGE, (q) => { q.moveTo(2, -45); q.quadraticCurveTo(8, -50, 13, -47); q.quadraticCurveTo(20, -44, 20, -41); q.quadraticCurveTo(10, -39, 2, -45); q.closePath(); }, 2.4);
  // yellow bow tie
  shape(c, '#ffd34e', (q) => { q.moveTo(5, -33); q.lineTo(-4, -38); q.lineTo(-4, -28); q.closePath(); q.moveTo(5, -33); q.lineTo(14, -38); q.lineTo(14, -28); q.closePath(); }, 2.2);
  shape(c, '#ffb01f', ell(5, -33, 2.8), 2);
  at(c, 21, -36, -flap, 1, 1, () => shape(c, '#2a2e42', blob([[0, -6], [6, 6], [8, 22], [2, 25], [-4, 12], [-5, -2]]), 2.6));
  c.restore();
}

const FROG = {
  good: { skin: '#6cc644', lit: '#9be36b', dark: '#46962f', belly: '#eaf6b5', lid: '#59b035' },
  evil: { skin: '#2f8a3d', lit: '#4fb04f', dark: '#1c5a2c', belly: '#b9c46e', lid: '#236b31' },
};

/**
 * Fredo the green frog. The face, eyes and proportions are the same rig in both forms;
 * the evil form darkens the skin, lights the eyes and adds the Toad King's crown, cloak and spikes.
 */
export function drawFredo(c: Ctx, p: Pose & { evil?: boolean; armour?: number; tongue?: number }) {
  const t = p.t, ev = !!p.evil, K = ev ? FROG.evil : FROG.good, m = p.mood ?? (ev ? 'sly' : 'happy');
  let sx = 1, sy = 1, lift = 0, armUp = 0, open = p.talk ? 0.35 + Math.abs(Math.sin(t * 13)) * 0.65 : 0, legs = 0, cheeks = 0;
  const breathe = Math.sin(t * 2.6) * 0.018;
  sy += breathe; sx -= breathe;
  switch (p.anim) {
    case 'hop': { const j = Math.abs(Math.sin(t * 6)); lift = j * 20; sy += j * 0.1 - 0.05; sx -= j * 0.08; legs = j; break; }
    case 'jump': sy = 1.12; sx = 0.92; legs = 1; armUp = 0.8; break;
    case 'fall': sy = 1.06; sx = 0.95; legs = 0.7; armUp = 1.3; break;
    case 'crouch': sy = 0.8; sx = 1.14; break;
    case 'puff': cheeks = 1; sy = 1.03; break;
    case 'tongue': open = 1; break;
    case 'roar': open = 0.85 + Math.sin(t * 40) * 0.15; armUp = 1.5; sx += Math.sin(t * 50) * 0.01; break;
    case 'cheer': { const j = Math.abs(Math.sin(t * 6)); lift = j * 9; armUp = 1.6; legs = j * 0.4; open = 0.6; break; }
    case 'dizzy': sy = 0.92 + Math.sin(t * 5) * 0.03; break;
    case 'wave': armUp = 1.4 + Math.sin(t * 11) * 0.25; break;
    case 'ko': sy = 0.74; sx = 1.18; break;
  }
  if (m === 'laugh') open = Math.max(open, 0.6);
  c.save(); c.translate(0, -lift); c.scale(sx, sy);
  // cloak behind everything
  if (ev) {
    const w = Math.sin(t * 2.4) * 3;
    shape(c, '#3c1d56', (q) => { q.moveTo(-26, -50); q.quadraticCurveTo(-46, -26, -50 + w, -2); q.lineTo(-42 + w, -7); q.lineTo(-35 + w, 0); q.lineTo(-27, -6); q.lineTo(-18, 0); q.lineTo(18, 0); q.lineTo(27, -6); q.lineTo(34 + w, 0); q.lineTo(41 + w, -6); q.quadraticCurveTo(40, -30, 26, -50); q.closePath(); }, 3);
    shape(c, '#a3284f', (q) => { q.moveTo(-27, -44); q.lineTo(-45, -70); q.quadraticCurveTo(-26, -64, -18, -46); q.closePath(); q.moveTo(27, -44); q.lineTo(45, -70); q.quadraticCurveTo(26, -64, 18, -46); q.closePath(); }, 3);
  }
  // long folded frog legs
  const foot = (x: number, s: number, y: number) => shape(c, K.skin, (q) => { q.moveTo(x - 6 * s, y - 6); q.quadraticCurveTo(x + 6 * s, y - 8, x + 19 * s, y - 2); q.quadraticCurveTo(x + 20 * s, y + 1, x + 14 * s, y); q.lineTo(x + 9 * s, y - 1); q.lineTo(x + 5 * s, y + 0.6); q.lineTo(x - 2 * s, y - 0.6); q.lineTo(x - 8 * s, y); q.closePath(); }, 2.6);
  for (const s of [-1, 1]) {
    const ex = legs * 13;
    shape(c, s < 0 ? K.dark : K.skin, (q) => q.ellipse(s * 22, -15 + ex * 0.4, 13, 11 + ex * 0.25, s * (0.5 - legs * 0.4), 0, 7), 2.8);
    foot(s * 20 - (s < 0 ? 4 : 0), s < 0 ? -1 : 1, ex);
  }
  // pear body
  shape(c, K.skin, (q) => { q.moveTo(-17, -46); q.quadraticCurveTo(-29, -22, -22, -8); q.quadraticCurveTo(0, 2, 22, -8); q.quadraticCurveTo(29, -22, 17, -46); q.closePath(); }, 3);
  shape(c, K.belly, (q) => { q.moveTo(-8, -44); q.quadraticCurveTo(-15, -20, -9, -8); q.quadraticCurveTo(3, -3, 16, -8); q.quadraticCurveTo(21, -20, 15, -44); q.closePath(); }, 0);
  if (ev) { shape(c, '#54307a', (q) => rr(q, -23, -17, 47, 8, 3), 2.6); shape(c, '#ffcf3f', (q) => star(q, 4, -13, 7, 0, 5), 2.4); }
  else { c.fillStyle = K.dark; for (const [x, y, r] of [[-19, -24, 2.6], [-17, -16, 1.8], [-14, -32, 1.8]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }
  // arms
  for (const s of [-1, 1]) {
    const hy = -14 - armUp * 34, hx = s * (27 + Math.min(1, armUp) * 6);
    limb(c, [s * 17, -40], [s * 32, -28 - armUp * 8], [hx, hy], 7.5, s < 0 ? K.dark : K.skin);
    for (const q of [-1, 0, 1]) shape(c, ev ? '#e9dfae' : K.lit, ev ? (z) => poly(z, [[hx + q * 5 - 2, hy], [hx + q * 7, hy + (armUp > 0.6 ? -9 : 9)], [hx + q * 5 + 2, hy]]) : ell(hx + q * 5, hy + (armUp > 0.6 ? -4 : 4), 3), 2);
    if (ev) { shape(c, '#6a6f86', (q) => q.ellipse(s * 21, -43, 12, 8, s * 0.35, 0, 7), 2.8); const arm = p.armour ?? 3; if (arm > (s < 0 ? 0 : 1)) shape(c, '#c9cede', (q) => poly(q, [[s * 15, -48], [s * 27, -64], [s * 29, -45]]), 2.6); else line(c, [[s * 14, -46], [s * 20, -42], [s * 26, -46]], 2); }
  }
  if (!ev) { // polka-dot bow tie
    c.save(); c.translate(0, 8);
    shape(c, '#e8483f', (q) => { q.moveTo(4, -41); q.lineTo(-9, -47); q.lineTo(-9, -35); q.closePath(); q.moveTo(4, -41); q.lineTo(17, -47); q.lineTo(17, -35); q.closePath(); }, 2.4);
    c.fillStyle = '#fff'; for (const [x, y] of [[-5, -43], [-4, -38], [12, -43], [13, -38]]) { c.beginPath(); c.arc(x, y, 1.3, 0, 7); c.fill(); }
    shape(c, '#ff6a5c', ell(4, -41, 3.4), 2);
    c.restore();
  }
  // head: very wide, eyes on top
  c.save(); c.translate(3, -60 + (p.anim === 'dizzy' ? Math.sin(t * 5) * 2 : 0)); c.rotate(p.anim === 'dizzy' ? Math.sin(t * 5) * 0.1 : Math.sin(t * 1.4) * 0.02);
  const ey = -17;
  for (const x of [-14, 15]) shape(c, K.skin, ell(x, ey, 12.5, 12.5), 3);
  shape(c, K.skin, (q) => { q.moveTo(-30 - cheeks * 5, 2); q.bezierCurveTo(-31, -18, -14, -18, 1, -17); q.bezierCurveTo(18, -18, 33, -16, 32 + cheeks * 5, 2); q.bezierCurveTo(33 + cheeks * 7, 15 + cheeks * 4, 16, 20, 1, 20); q.bezierCurveTo(-16, 20, -32 - cheeks * 7, 15 + cheeks * 4, -30 - cheeks * 5, 2); q.closePath(); }, 3);
  c.fillStyle = K.skin; c.beginPath(); c.ellipse(-14, -13, 10.5, 7, 0, 0, 7); c.ellipse(15, -13, 10.5, 7, 0, 0, 7); c.fill();
  curve(c, [-24, -7], [-22, -12], [-17, -13], 2.6, K.lit);
  c.fillStyle = K.belly; c.globalAlpha = 0.65; c.beginPath(); c.ellipse(1, 14, 20, 4.4, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  // eyes
  for (const [x, l] of [[-14, 1.4], [15, 1.4]] as const) {
    if (p.anim === 'dizzy' || p.anim === 'ko') {
      shape(c, '#fff', ell(x, ey, 9, 9), 2.4); c.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 0.55 + t * 7, r = i * 0.29; const X = x + Math.cos(a) * r, Y = ey + Math.sin(a) * r; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.lineWidth = 1.9; c.strokeStyle = INK; c.stroke();
    } else if (ev) {
      c.save(); c.shadowColor = '#ffdf3a'; c.shadowBlur = 16;
      const g = c.createRadialGradient(x + 1, ey, 1, x, ey, 10); g.addColorStop(0, '#fff7a8'); g.addColorStop(0.55, '#ffd21f'); g.addColorStop(1, '#ff6a1a');
      shape(c, g, ell(x, ey, 9.4, 9.4), 2.4); c.restore();
      c.fillStyle = '#250b1c'; c.beginPath(); c.ellipse(x + l + 0.8, ey, 2.4, 7, 0, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 1.6, ey - 3.6, 1.8, 0, 7); c.fill();
      // heavy angry lids
      c.save(); c.beginPath(); c.arc(x, ey, 10.6, 0, 7); c.clip(); const d = x < 0 ? 1 : -1, low = m === 'surprised' ? -7 : m === 'sly' ? 0 : -1.5;
      shape(c, K.lid, (q) => poly(q, [[x - 13, ey - 14], [x + 13, ey - 14], [x + 13, ey - 4 + d * 4 + low], [x - 13, ey - 4 - d * 4 + low]]), 2.6); c.restore();
    } else {
      eye(c, x, ey, 9, 9.4, '#e8912a', '#ffc95a', m === 'nervous' ? 'scared' : m, t + 0.4, m === 'nervous' ? Math.sin(t * 3.4) * 3.4 : m === 'sly' ? 2.8 : l);
      if (m !== 'laugh' && (m === 'sly' || m === 'neutral' || m === 'sad' || m === 'angry')) {
        c.save(); c.beginPath(); c.arc(x, ey, 10.4, 0, 7); c.clip(); const d = (x < 0 ? 1 : -1) * (m === 'angry' ? 4 : m === 'sad' ? -4 : 0), low = m === 'sly' ? 0.5 : -2;
        shape(c, K.lid, (q) => poly(q, [[x - 13, ey - 14], [x + 13, ey - 14], [x + 13, ey - 2 + d + low], [x - 13, ey - 2 - d + low]]), 2.4); c.restore();
      }
    }
  }
  c.fillStyle = K.dark; for (const x of [-2, 5]) { c.beginPath(); c.ellipse(x, -6, 1.3, 1.8, 0, 0, 7); c.fill(); }
  // the enormous mouth
  if (cheeks) { shape(c, '#7a1f38', ell(2, 6, 4.4, 4), 2.4); for (const x of [-25, 28]) { c.fillStyle = K.lit; c.globalAlpha = 0.6; c.beginPath(); c.ellipse(x, 5, 7, 8, 0, 0, 7); c.fill(); c.globalAlpha = 1; } }
  else if (open > 0.12) {
    const h = 5 + open * 16;
    const path = (q: Ctx) => { q.moveTo(-23, 1); q.quadraticCurveTo(1, 7, 26, 0); q.quadraticCurveTo(22, 1 + h, 2, 2 + h); q.quadraticCurveTo(-19, 2 + h, -23, 1); q.closePath(); };
    shape(c, '#6d1733', path, 2.8); c.save(); c.beginPath(); path(c); c.clip(); c.fillStyle = '#ff6f8a'; c.beginPath(); c.ellipse(2, 4 + h, 14, 7, 0, 0, 7); c.fill();
    if (ev) { c.fillStyle = '#fff6d8'; c.strokeStyle = INK; c.lineWidth = 1.4; for (const x of [-15, -5, 7, 18]) { c.beginPath(); poly(c, [[x - 3.4, 0], [x + 3.4, 0], [x, 9.5]]); c.fill(); c.stroke(); } } c.restore();
  } else if (m === 'sad') curve(c, [-17, 9], [1, -2], [20, 8], 2.8);
  else if (m === 'nervous') { c.beginPath(); c.moveTo(-18, 4); for (let i = 1; i <= 6; i++) c.quadraticCurveTo(-18 + i * 6.4 - 3.2, 4 + (i % 2 ? 5 : -5), -18 + i * 6.4, 4); c.lineWidth = 2.8; c.strokeStyle = INK; c.stroke(); }
  else if (m === 'surprised') shape(c, '#6d1733', ell(2, 6, 6, 5), 2.6);
  else if (m === 'angry' || m === 'neutral') line(c, [[-19, 5], [1, 4], [21, 4]], 2.8);
  else if (m === 'sly') { c.beginPath(); c.moveTo(-19, 3); c.quadraticCurveTo(6, 11, 25, -4); c.lineWidth = 2.8; c.strokeStyle = INK; c.stroke(); curve(c, [24, -7], [27, -4], [26, -1], 2.4); if (ev) for (const x of [-8, 12]) shape(c, '#fff6d8', (q) => poly(q, [[x - 2.6, 5.4], [x + 2.6, 5.2], [x, 11]]), 1.6); }
  else { curve(c, [-22, -1], [2, 17], [26, -2], 2.8); curve(c, [-24, -4], [-24, 0], [-20, 1], 2.4); curve(c, [27, -5], [28, -1], [24, 0], 2.4); }
  if (!ev && m === 'happy') { c.fillStyle = '#ff9d8a'; c.globalAlpha = 0.6; c.beginPath(); c.ellipse(-22, 4, 4, 2.8, 0, 0, 7); c.ellipse(26, 3.4, 3.4, 2.8, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
  if (m === 'nervous') for (const [x, o] of [[-30, 0], [33, 0.5]]) { const q = (t * 0.8 + o) % 1; c.globalAlpha = 1 - q; shape(c, '#aee4ff', (z) => { z.moveTo(x, -16 + q * 16); z.quadraticCurveTo(x + 4, -9 + q * 16, x, -7 + q * 16); z.quadraticCurveTo(x - 4, -9 + q * 16, x, -16 + q * 16); }, 1.6); c.globalAlpha = 1; }
  if (ev) { // crown of the three moon pearls
    at(c, 1, -28, -0.05, 0.95, 0.95, () => {
      shape(c, '#ffc52e', (q) => poly(q, [[-17, 4], [-22, -17], [-11, -7], [0, -25], [11, -7], [22, -17], [17, 4]]), 3);
      c.fillStyle = '#d98a12'; c.fillRect(-16, -1, 32, 4);
      for (const [x, y, r] of [[-22, -18, 3.6], [0, -26, 5], [22, -18, 3.6]]) { c.save(); c.shadowColor = '#bfeaff'; c.shadowBlur = 12; shape(c, '#e4f8ff', ell(x, y, r), 2); c.restore(); }
    });
  } else { // straw hat, set at a jaunty angle
    at(c, -1, -30, -0.16, 0.86, 0.86, () => {
      shape(c, '#f0c55b', (q) => q.ellipse(0, 1, 25, 5.4, 0, 0, 7), 2.8);
      shape(c, '#f7d57c', (q) => { q.moveTo(-14, 0); q.quadraticCurveTo(-14, -16, 0, -16); q.quadraticCurveTo(14, -16, 14, 0); q.quadraticCurveTo(0, 4, -14, 0); q.closePath(); }, 2.8);
      c.beginPath(); c.moveTo(-14, -2); c.quadraticCurveTo(0, 2.4, 14, -2); c.lineWidth = 5; c.strokeStyle = '#e8483f'; c.stroke();
      line(c, [[-8, -11], [-3, -13]], 1.8, '#d5a23a'); line(c, [[3, -9], [9, -10]], 1.8, '#d5a23a'); line(c, [[-20, 1], [-13, 3.4]], 1.6, '#d5a23a');
    });
  }
  c.restore();
  c.restore();
}

export { INK, clamp, lerp };
