import type { ThemeName } from '../../../shared/types.ts';
import { ell, line, poly, rr, type Ctx } from '../art/draw.ts';
import { THEMES, hash } from './theme.ts';

const W = 1600, H = 900;
type Layer = { img: HTMLCanvasElement; ks: number; top: number; f: number; sky: boolean; drift: number };
const bounds = new Map<string, [number, number]>();

function canvas(w: number, h: number, f: (c: Ctx) => void, opaque = false) { const k = document.createElement('canvas'); k.width = Math.round(w); k.height = Math.round(h); f(k.getContext('2d', { alpha: !opaque })!); return k; }
/** Finds the rows a layer actually uses, from a tiny copy, so empty sky is never stored or drawn. */
function used(id: string, g: (c: Ctx) => void): [number, number] {
  let b = bounds.get(id); if (b) return b; const w = 160, h = 90, k = document.createElement('canvas'); k.width = w; k.height = h; const c = k.getContext('2d', { willReadFrequently: true })!; c.scale(w / W, h / H); g(c);
  const d = c.getImageData(0, 0, w, h).data; let a = h, z = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { a = Math.min(a, y); z = y; break; }
  b = [Math.max(0, a - 1) * 10, Math.min(h, z + 2) * 10]; bounds.set(id, b); return b;
}
/** Draws something three times so a layer tiles seamlessly at width W. */
const wrap = (c: Ctx, x: number, y: number, s: number, f: () => void) => { for (const o of [-W, 0, W]) { c.save(); c.translate(x + o, y); c.scale(s, s); f(); c.restore(); } };
const fill = (c: Ctx, col: string, p: (c: Ctx) => void) => { c.beginPath(); p(c); c.fillStyle = col; c.fill(); };
function hills(c: Ctx, col: string, y: number, amp: number, k: number, seed: number) {
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) { const a = (x / W) * Math.PI * 2; c.lineTo(x, y - Math.sin(a * k + seed) * amp - Math.sin(a * (k * 2 + 1) + seed * 2) * amp * 0.4); }
  c.lineTo(W, H); c.closePath(); c.fillStyle = col; c.fill();
}
function peaks(c: Ctx, col: string, snow: string | null, y: number, h: number, n: number, seed: number) {
  for (let i = 0; i < n; i++) { const x = ((i + 0.3 + hash(i, seed) * 0.4) / n) * W, s = h * (0.6 + hash(i, seed + 5) * 0.5), w = s * 0.95;
    wrap(c, x, y, 1, () => { fill(c, col, (q) => poly(q, [[-w, 60], [0, -s], [w, 60]])); if (snow) fill(c, snow, (q) => poly(q, [[0, -s], [w * 0.34, -s * 0.62], [w * 0.16, -s * 0.68], [w * 0.03, -s * 0.54], [-w * 0.12, -s * 0.7], [-w * 0.32, -s * 0.62]])); fill(c, col, (q) => q.rect(-w, 59, w * 2, H)); }); }
}
const pine = (c: Ctx, col: string, cap?: string) => { fill(c, col, (q) => { q.rect(-5, -20, 10, 22); }); for (let i = 0; i < 4; i++) { const y = -14 - i * 27, w = 44 - i * 9; fill(c, col, (q) => poly(q, [[-w, y], [0, y - 48], [w, y]])); if (cap) fill(c, cap, (q) => poly(q, [[-w * 0.46, y - 24], [0, y - 48], [w * 0.46, y - 24], [w * 0.16, y - 30], [-w * 0.1, y - 22]])); } };
const round = (c: Ctx, col: string, lit: string) => { fill(c, col, (q) => q.rect(-6, -46, 12, 50)); fill(c, col, (q) => { q.ellipse(-24, -72, 32, 28, 0, 0, 7); q.ellipse(24, -70, 34, 28, 0, 0, 7); q.ellipse(0, -100, 36, 32, 0, 0, 7); }); fill(c, lit, (q) => { q.ellipse(-10, -110, 16, 9, -0.4, 0, 7); }); };
const dead = (c: Ctx, col: string) => { c.beginPath(); c.moveTo(-14, 4); c.quadraticCurveTo(-4, -60, -12, -120); c.moveTo(10, 4); c.quadraticCurveTo(4, -50, 6, -80); c.strokeStyle = col; c.lineWidth = 18; c.stroke(); line(c, [[-10, -70], [-44, -112], [-50, -140]], 9, col); line(c, [[0, -76], [34, -122], [30, -152]], 8, col); line(c, [[-11, -108], [6, -150]], 7, col); line(c, [[34, -122], [58, -132]], 5, col); };
const tower = (c: Ctx, col: string, win: string, h: number, w: number) => { fill(c, col, (q) => q.rect(-w, -h, w * 2, h + H)); for (let i = -2; i <= 2; i += 2) fill(c, col, (q) => q.rect(i * w * 0.42 - w * 0.2, -h - 16, w * 0.4, 20)); fill(c, col, (q) => poly(q, [[-w * 1.2, -h - 12], [0, -h - w * 2.4], [w * 1.2, -h - 12]])); for (const y of [0.25, 0.55]) fill(c, win, (q) => { q.arc(0, -h + h * y, w * 0.17, Math.PI, 0); q.rect(-w * 0.17, -h + h * y, w * 0.34, w * 0.42); }); };
const cloud = (c: Ctx, col: string) => fill(c, col, (q) => { q.ellipse(0, 0, 60, 22, 0, 0, 7); q.ellipse(-28, -14, 28, 22, 0, 0, 7); q.ellipse(16, -22, 36, 28, 0, 0, 7); q.ellipse(52, -6, 28, 16, 0, 0, 7); });

function build(name: ThemeName, ks: number, view: number): Layer[] {
  const T = THEMES[name], L: Layer[] = [];
  const kx = Math.round(W * ks) / W; // pictures are whole pixels wide, so the drawing is fitted to fill the last column exactly
  const sky = (f: number, g: (c: Ctx) => void = () => {}) => L.push({ f, ks, top: 0, sky: true, drift: 0, img: canvas(W * ks, H * ks, (c) => { c.scale(kx, Math.ceil(H * ks) / H); const q = c.createLinearGradient(0, H - view, 0, H); q.addColorStop(0, T.sky[0]); q.addColorStop(0.55, T.sky[1]); q.addColorStop(1, T.sky[2]); c.fillStyle = q; c.fillRect(0, 0, W, H); g(c); }, true) });
  const add = (f: number, g: (c: Ctx) => void, drift = 0, mist = 0.42 - f * 0.6) => { const [a, b] = used(name + f, g); L.push({ f, ks, top: a, sky: false, drift, img: canvas(W * ks, (b - a) * ks, (c) => {
    c.scale(kx, ks); c.translate(0, -a); g(c); if (drift || mist <= 0) return;
    // mist gathers towards the foot of each layer, which pushes the distance back
    const q = c.createLinearGradient(0, a, 0, H); q.addColorStop(0, T.haze + '00'); q.addColorStop(1, T.haze + Math.round(mist * 255).toString(16).padStart(2, '0')); c.setTransform(kx, 0, 0, ks, 0, -a * ks); c.globalAlpha = 1; c.globalCompositeOperation = 'source-atop'; c.fillStyle = q; c.fillRect(0, a, W, H - a);
  }) }); };
  const sun = (c: Ctx, x: number, y: number, r0: number, r1: number, col: string, a: number) => { const q = c.createRadialGradient(x, y, r0 * 0.6, x, y, r1); q.addColorStop(0, col + Math.round(a * 255).toString(16)); q.addColorStop(1, col + '00'); c.fillStyle = q; c.fillRect(x - r1, y - r1, r1 * 2, r1 * 2); };
  if (name === 'meadow') {
    sky(0.03, (c) => { sun(c, 1180, 210, 74, 420, '#fff6cf', 0.75); fill(c, '#fffbe6', ell(1180, 210, 74)); });
    add(0.05, (c) => { c.globalAlpha = 0.92; for (let i = 0; i < 7; i++) wrap(c, hash(i, 1) * W, 90 + hash(i, 2) * 230, 0.8 + hash(i, 3) * 0.9, () => cloud(c, '#ffffff')); }, 7);
    add(0.14, (c) => { hills(c, T.far, 560, 52, 2, 1); });
    add(0.28, (c) => { hills(c, T.mid, 640, 46, 3, 2.3); for (const [x, s] of [[320, 1.1], [1120, 0.86]]) wrap(c, x, 612, s, () => { fill(c, '#f3e3bd', (q) => poly(q, [[-24, 30], [-15, -84], [15, -84], [24, 30]])); fill(c, '#d2604e', (q) => poly(q, [[-20, -82], [0, -112], [20, -82]])); for (let i = 0; i < 4; i++) { c.save(); c.translate(0, -84); c.rotate(i * Math.PI / 2 + 0.5); c.fillStyle = '#fffaf0'; c.fillRect(5, -6, 62, 14); c.restore(); } }); for (let i = 0; i < 12; i++) wrap(c, hash(i, 8) * W, 670 + hash(i, 9) * 20, 0.6 + hash(i, 4) * 0.35, () => round(c, '#5fae6e', '#86c87e')); });
    add(0.46, (c) => { hills(c, T.near, 745, 32, 4, 0.6); for (let i = 0; i < 9; i++) wrap(c, hash(i, 18) * W, 752 + hash(i, 19) * 16, 0.95 + hash(i, 14) * 0.5, () => round(c, '#43984f', '#6fbd62')); });
  } else if (name === 'forest') {
    sky(0.03, (c) => { sun(c, 420, 300, 66, 460, '#fff0bf', 0.85); fill(c, '#fff8dc', ell(420, 300, 66)); });
    add(0.05, (c) => { c.globalAlpha = 0.6; for (let i = 0; i < 5; i++) wrap(c, hash(i, 21) * W, 120 + hash(i, 22) * 160, 1 + hash(i, 3) * 0.6, () => cloud(c, '#fff3d6')); }, 5);
    add(0.13, (c) => { peaks(c, T.far, '#d9ece0', 600, 330, 6, 3); });
    add(0.27, (c) => { hills(c, T.mid, 690, 26, 3, 1); for (let i = 0; i < 26; i++) wrap(c, ((i + hash(i, 5) * 0.8) / 26) * W, 706 + hash(i, 6) * 30, 1.1 + hash(i, 7) * 0.9, () => pine(c, T.mid)); });
    add(0.46, (c) => { hills(c, T.near, 800, 20, 4, 2); for (let i = 0; i < 15; i++) wrap(c, ((i + hash(i, 15) * 0.8) / 15) * W, 812, 1.7 + hash(i, 17) * 1, () => pine(c, T.near)); });
  } else if (name === 'snow') {
    sky(0.03, (c) => { sun(c, 1240, 230, 54, 360, '#fffaf2', 0.8); fill(c, '#fffdf8', ell(1240, 230, 54)); });
    add(0.05, (c) => { c.globalAlpha = 0.8; for (let i = 0; i < 6; i++) wrap(c, hash(i, 31) * W, 130 + hash(i, 32) * 200, 0.9 + hash(i, 3) * 0.8, () => cloud(c, '#ffffff')); }, 9);
    add(0.13, (c) => peaks(c, T.far, '#ffffff', 620, 400, 5, 11)); add(0.26, (c) => peaks(c, T.mid, '#f3f9ff', 730, 330, 7, 14));
    add(0.45, (c) => { hills(c, T.near, 800, 28, 3, 1); for (let i = 0; i < 13; i++) wrap(c, ((i + hash(i, 35) * 0.8) / 13) * W, 806, 1.3 + hash(i, 37) * 0.8, () => pine(c, '#5b82ba', '#f3f9ff')); });
  } else if (name === 'marsh') {
    sky(0.03, (c) => { sun(c, 1060, 250, 86, 420, '#f7dcc0', 0.5); fill(c, '#f7dcc0', ell(1060, 250, 86)); fill(c, '#e6c3ab', (q) => { q.ellipse(1040, 230, 14, 11, 0, 0, 7); q.ellipse(1088, 268, 19, 15, 0, 0, 7); }); });
    add(0.05, (c) => { c.globalAlpha = 0.22; for (let i = 0; i < 8; i++) wrap(c, hash(i, 41) * W, 160 + hash(i, 42) * 260, 1.4 + hash(i, 3), () => cloud(c, '#d4b4c0')); }, 6);
    add(0.14, (c) => { hills(c, T.far, 610, 24, 3, 2); for (let i = 0; i < 8; i++) wrap(c, hash(i, 45) * W, 625, 1.3 + hash(i, 46) * 0.8, () => dead(c, T.far)); wrap(c, 1330, 610, 0.95, () => { tower(c, T.far, '#e9c07a', 170, 26); c.translate(58, 26); tower(c, T.far, '#e9c07a', 120, 20); c.translate(-110, 4); tower(c, T.far, '#e9c07a', 96, 22); }); });
    add(0.27, (c) => { hills(c, T.mid, 705, 22, 4, 1); for (let i = 0; i < 9; i++) wrap(c, hash(i, 55) * W, 716, 1.7 + hash(i, 56) * 1.1, () => dead(c, T.mid)); });
    add(0.46, (c) => { hills(c, T.near, 805, 16, 5, 1); for (let i = 0; i < 60; i++) wrap(c, hash(i, 65) * W, 815, 0.8 + hash(i, 66), () => { line(c, [[0, 0], [4, -66]], 4, T.near); fill(c, T.near, (q) => q.ellipse(4, -74, 6, 17, 0.05, 0, 7)); }); });
  } else if (name === 'castle') {
    sky(0.03, (c) => { sun(c, 300, 220, 74, 400, '#dfe6ff', 0.45); for (let i = 0; i < 90; i++) { c.globalAlpha = 0.3 + hash(i, 73) * 0.6; fill(c, '#fff', ell(hash(i, 71) * W, hash(i, 72) * 520, 1 + hash(i, 74) * 1.6)); } c.globalAlpha = 1; fill(c, '#dfe6ff', ell(300, 220, 74)); fill(c, '#b9c4ec', (q) => { q.ellipse(278, 200, 15, 12, 0, 0, 7); q.ellipse(326, 240, 20, 15, 0, 0, 7); }); });
    add(0.05, (c) => { c.globalAlpha = 0.3; for (let i = 0; i < 8; i++) wrap(c, hash(i, 75) * W, 200 + hash(i, 76) * 300, 1.4 + hash(i, 3), () => cloud(c, '#7d5b9c')); }, 12);
    add(0.13, (c) => { hills(c, T.far, 700, 30, 2, 1); for (let i = 0; i < 7; i++) wrap(c, ((i + hash(i, 81) * 0.6) / 7) * W, 700, 1.2 + hash(i, 82) * 0.8, () => tower(c, T.far, '#f0b252', 200 + hash(i, 83) * 90, 30)); });
    add(0.27, (c) => { for (let i = 0; i < 5; i++) wrap(c, ((i + hash(i, 91) * 0.5) / 5) * W, 800, 1.9 + hash(i, 92) * 0.7, () => tower(c, T.mid, '#e58f3f', 210 + hash(i, 93) * 70, 32)); fill(c, T.mid, (q) => q.rect(0, 700, W, H)); for (let x = 0; x < W; x += 80) fill(c, T.mid, (q) => q.rect(x, 672, 44, 40)); });
  } else {
    sky(0.06, (c) => { for (let i = 0; i < 4; i++) { const x = i * 400 + 200; sun(c, x, 400, 40, 330, '#ff9a7a', 0.4); const g = c.createLinearGradient(0, 150, 0, 640); g.addColorStop(0, '#ffd58c'); g.addColorStop(1, '#e0567a'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 82, 640); c.lineTo(x - 82, 300); c.quadraticCurveTo(x - 76, 190, x, 140); c.quadraticCurveTo(x + 76, 190, x + 82, 300); c.lineTo(x + 82, 640); c.closePath(); c.fill(); c.save(); c.clip(); fill(c, '#7ed052', (q) => { q.ellipse(x, 450, 58, 44, 0, 0, 7); q.ellipse(x - 27, 405, 21, 21, 0, 0, 7); q.ellipse(x + 27, 405, 21, 21, 0, 0, 7); }); fill(c, '#ffe98a', (q) => poly(q, [[x - 40, 384], [x - 44, 330], [x - 18, 356], [x, 312], [x + 18, 356], [x + 44, 330], [x + 40, 384]])); c.strokeStyle = '#4b1f58'; c.lineWidth = 6; for (const dx of [-41, 0, 41]) { c.beginPath(); c.moveTo(x + dx, 100); c.lineTo(x + dx, 650); c.stroke(); } for (const y of [290, 450, 560]) { c.beginPath(); c.moveTo(x - 90, y); c.lineTo(x + 90, y); c.stroke(); } c.restore(); c.strokeStyle = '#33154a'; c.lineWidth = 13; c.beginPath(); c.moveTo(x - 82, 640); c.lineTo(x - 82, 300); c.quadraticCurveTo(x - 76, 190, x, 140); c.quadraticCurveTo(x + 76, 190, x + 82, 300); c.lineTo(x + 82, 640); c.closePath(); c.stroke(); } });
    add(0.24, (c) => { for (let i = 0; i < 4; i++) wrap(c, i * 400, 0, 1, () => { fill(c, T.near, (q) => { q.rect(-34, 90, 68, H); q.rect(-52, 90, 104, 30); q.rect(-46, 690, 92, 30); }); fill(c, T.mid, (q) => { q.rect(-22, 120, 12, 570); q.rect(4, 120, 9, 570); }); fill(c, T.near, (q) => { q.moveTo(-60, 90); q.quadraticCurveTo(0, 60, 60, 90); q.lineTo(400 - 60, 90); q.quadraticCurveTo(200, -90, 60, 90); q.rect(-60, 0, 520, 40); }); }); });
  }
  return L;
}

export function drawBackground(c: Ctx, name: ThemeName, camX: number, camY: number, vw: number, vh: number, levelH: number, alpha = 1, t = 0) {
  // Layers are painted at the exact size they are shown and placed on whole pixels, so the browser only has to copy them.
  const m = c.getTransform(), sc = m.a, k = Math.max(vh / H, 0.72) * 1.06, L = layers(name, k * sc, vh / k), lift = Math.max(0, levelH - vh - camY), T = THEMES[name], px = (v: number) => Math.round(v * sc);
  c.save(); c.setTransform(1, 0, 0, 1, Math.round(m.e), Math.round(m.f)); c.globalAlpha = alpha;
  for (const l of L) {
    const w = px(W * k), h = px(l.img.height / l.ks * k), up = Math.min(lift * l.f * 0.35, 150 * (0.4 + l.f)), y = px(vh - H * k + l.top * k + up);
    let x = -px((camX * l.f + t * l.drift) % (W * k)); if (x > 0) x -= w;
    if (l.sky && y > 0) { c.fillStyle = T.sky[0]; c.fillRect(-40, -40, px(vw) + 80, y + 41); }
    for (; x < px(vw); x += w) if (x + w > 0) { if (w === l.img.width) c.drawImage(l.img, x, y); else c.drawImage(l.img, x, y, w, h); }
    if (l.sky && y + h < px(vh)) { c.fillStyle = T.near; c.fillRect(-40, y + h - 1, px(vw) + 80, px(vh) - y - h + 40); }
  }
  c.restore();
}
const cache = new Map<ThemeName, { key: string; L: Layer[] }>();
function layers(name: ThemeName, ks: number, view: number) {
  ks = Math.min(1.3, ks); const key = ks.toFixed(3) + '/' + view.toFixed(0), had = cache.get(name); if (had?.key === key) return had.L;
  const L = build(name, ks, view); cache.set(name, { key, L }); return L;
}
/** Lets go of pictures for places this level does not visit. Phones have little memory for canvases. */
export function keepBackgrounds(names: ThemeName[]) { for (const k of cache.keys()) if (!names.includes(k)) cache.delete(k); }
export const prepareBackground = (name: ThemeName, scale: number, vh: number) => { const k = Math.max(vh / H, 0.72) * 1.06; layers(name, k * scale, vh / k); };
export { rr };
