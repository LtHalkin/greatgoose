import type { ThemeName } from '../../../shared/types.ts';
import type { Ctx } from '../art/draw.ts';
import { R, halo, haloSprite } from '../art/sprites.ts';
import { hash } from './theme.ts';

/** Colour the gloomy places are tinted with where no light reaches. */
export const GLOOM: Partial<Record<ThemeName, [number, number, number]>> = { marsh: [142, 136, 196], castle: [134, 128, 200], throne: [160, 128, 190] };
export interface Light { x: number; y: number; r: number; col: string; a: number }
let map: HTMLCanvasElement | null = null;
/** Darkens a scene except around its lights. Worked out on a tiny canvas and stretched, which also makes it soft. */
export function lighting(c: Ctx, th: ThemeName, k: number, vw: number, vh: number, lights: Light[]) {
  const g = GLOOM[th]; if (!g || k <= 0 || R.fx < 2) return; const q = 0.125, W = Math.ceil(vw * q), H = Math.ceil(vh * q);
  map ??= document.createElement('canvas'); if (map.width !== W || map.height !== H) { map.width = W; map.height = H; }
  const z = map.getContext('2d')!; z.globalCompositeOperation = 'source-over'; z.globalAlpha = 1; z.fillStyle = `rgb(${g.map((v) => Math.round(255 - (255 - v) * k)).join()})`; z.fillRect(0, 0, W, H); z.globalCompositeOperation = 'lighter';
  for (const l of lights) { if (l.x < -l.r || l.x > vw + l.r || l.y < -l.r || l.y > vh + l.r) continue; z.globalAlpha = l.a; z.drawImage(haloSprite(l.col), (l.x - l.r) * q, (l.y - l.r) * q, l.r * 2 * q, l.r * 2 * q); }
  c.save(); c.globalCompositeOperation = 'multiply'; c.drawImage(map, 0, 0, vw, vh); c.restore();
}

let beam: HTMLCanvasElement | null = null;
function sunbeams(c: Ctx, vw: number, vh: number, t: number, cx: number, col: string, a: number) {
  if (!beam || beam.dataset.c !== col) { beam = document.createElement('canvas'); beam.dataset.c = col; beam.width = 64; beam.height = 128; const z = beam.getContext('2d')!, g = z.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, col + '00'); g.addColorStop(0.5, col + 'ff'); g.addColorStop(1, col + '00'); z.fillStyle = g; z.fillRect(0, 0, 64, 128); const f = z.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, '#000000ff'); f.addColorStop(1, '#00000000'); z.globalCompositeOperation = 'destination-in'; z.fillStyle = f; z.fillRect(0, 0, 64, 128); }
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) { const w = 70 + hash(i, 6) * 90, span = vw + 500, x = ((((hash(i, 7) * span - cx * 0.18) % span) + span) % span) - 100; c.globalAlpha = a * (0.55 + 0.45 * Math.sin(t * 0.5 + i * 1.9)); c.save(); c.translate(x, -20); c.transform(1, 0, -0.42, 1, 0, 0); c.drawImage(beam, -w / 2, 0, w, vh * 0.86); c.restore(); }
  c.restore();
}

/** Things that belong behind the ground: distant birds, beams of sun, lightning. */
export function skyLife(c: Ctx, th: ThemeName, vw: number, vh: number, t: number, cx: number, calm: boolean) {
  if (!R.fx) return;
  if (th === 'meadow' || th === 'snow') { c.lineCap = 'round'; c.lineWidth = 2.2; c.strokeStyle = th === 'snow' ? 'rgba(74,90,140,.5)' : 'rgba(60,90,120,.5)'; c.beginPath(); for (let i = 0; i < 7; i++) { const flock = i < 4 ? 0 : 1, x = ((((t * (17 + flock * 6) + i * 30 + flock * 700 - cx * 0.08) % (vw + 300)) + vw + 300) % (vw + 300)) - 150, y = vh * (0.16 + flock * 0.1) + Math.abs((i % 4) - 1.5) * 13 + Math.sin(t + i) * 5, f = Math.sin(t * 7 + i * 1.3) * 5; c.moveTo(x - 9, y - f); c.quadraticCurveTo(x - 4, y - 3, x, y); c.quadraticCurveTo(x + 4, y - 3, x + 9, y - f); } c.stroke(); }
  if (R.fx > 1 && (th === 'meadow' || th === 'forest')) sunbeams(c, vw, vh, t, cx, '#fff2b8', th === 'forest' ? 0.3 : 0.16);
  if (th === 'castle' && !calm) { const n = Math.floor(t / 7), q = (t - n * 7 - hash(n, 5) * 4) * 1000, f = q > 0 && q < 380 ? Math.max(0, 1 - q / 120) + (q > 150 ? Math.max(0, 0.7 - (q - 150) / 330) : 0) : 0; if (f > 0.01) { c.globalAlpha = f * 0.3; c.fillStyle = '#d9ccff'; c.fillRect(0, 0, vw, vh); c.globalAlpha = 1; } }
}

/** Things in the air in front of everything: snow, fireflies, leaves, rain, embers, butterflies. */
export function weather(c: Ctx, th: ThemeName, vw: number, vh: number, t: number, cx: number) {
  const n = (k: number) => Math.round(k * (R.fx === 2 ? 1 : R.fx ? 0.6 : 0.3)), W = (x: number, f = 0.6) => (((x - cx * f) % vw) + vw) % vw;
  if (th === 'meadow') {
    c.fillStyle = '#fff'; for (let i = 0; i < n(16); i++) { c.globalAlpha = 0.35 + hash(i, 5) * 0.4; const x = W(hash(i, 2) * vw * 3 + t * (12 + hash(i, 4) * 14)), y = vh * (0.12 + hash(i, 3) * 0.7) + Math.sin(t * 0.8 + i * 2) * 26; c.beginPath(); c.arc(x, y, 1.5 + hash(i, 6) * 1.8, 0, 7); c.fill(); }
    for (let i = 0; i < n(5); i++) { const q = t * 0.35 + i * 9, x = W(hash(i, 12) * vw * 3 + Math.sin(q) * 150 + Math.sin(q * 2.3) * 40, 1), y = vh * (0.36 + hash(i, 13) * 0.2) + Math.sin(q * 3.1) * 34, f = Math.abs(Math.sin(t * 11 + i)) * 0.85 + 0.15; c.save(); c.translate(x, y); c.rotate(Math.cos(q) * 0.4); c.globalAlpha = 0.95; c.fillStyle = ['#ff9ac0', '#ffd34e', '#a583f0', '#ffffff', '#7fd0ff'][i]; c.strokeStyle = '#2b1b3d'; c.lineWidth = 1.3; for (const d of [-1, 1]) { c.save(); c.scale(d * f, 1); c.beginPath(); c.ellipse(5, -4, 5.6, 4.6, -0.5, 0, 7); c.ellipse(4, 3, 3.8, 3.2, 0.5, 0, 7); c.fill(); c.stroke(); c.restore(); } c.beginPath(); c.moveTo(0, -5); c.lineTo(0, 5); c.lineWidth = 2; c.stroke(); c.restore(); }
  } else if (th === 'snow') { c.fillStyle = '#fff'; for (let i = 0; i < n(90); i++) { const z = hash(i, 5); c.globalAlpha = 0.4 + z * 0.55; c.beginPath(); c.arc(W(hash(i, 2) * vw * 3 + Math.sin(t + i) * 24 + t * 22 * (0.4 + z), 0.35 + z * 0.8), (hash(i, 3) * vh + t * (30 + z * 80)) % vh, 1.3 + z * z * 5, 0, 7); c.fill(); } }
  else if (th === 'marsh') { for (let i = 0; i < n(26); i++) { const x = W(hash(i, 2) * vw * 3 + Math.sin(t * 0.6 + i) * 60), y = vh * 0.25 + hash(i, 3) * vh * 0.65 + Math.sin(t * 0.9 + i * 2) * 30, a = Math.max(0, Math.sin(t * 1.6 + i * 1.7)); if (a <= 0) continue; c.globalAlpha = 1; halo(c, x, y, 22, '#c8ff5a', a * 0.7); c.globalAlpha = a; c.fillStyle = '#f4ffc8'; c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); } }
  else if (th === 'forest') {
    for (let i = 0; i < n(20); i++) { const s = 0.7 + hash(i, 8) * 0.8; c.globalAlpha = 0.9; c.fillStyle = ['#ffb84d', '#e8683f', '#ffd34e', '#a9d15a'][i % 4]; c.save(); c.translate(W(hash(i, 2) * vw * 3 + Math.sin(t * 0.8 + i) * 60 + t * 9), (hash(i, 3) * vh + t * (24 + hash(i, 4) * 26)) % vh); c.rotate(Math.sin(t * 1.4 + i) * 1.3 + i); c.scale(s, s * (0.35 + 0.65 * Math.abs(Math.cos(t * 1.7 + i)))); c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(0, -6, 8, 0); c.quadraticCurveTo(0, 6, -8, 0); c.fill(); c.restore(); }
    c.fillStyle = '#fff6c8'; for (let i = 0; i < n(18); i++) { c.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t * 0.7 + i)); c.beginPath(); c.arc(W(hash(i, 22) * vw * 3 + t * 6), vh * hash(i, 23) + Math.sin(t * 0.5 + i) * 20, 1.8, 0, 7); c.fill(); }
  } else if (th === 'castle') { c.strokeStyle = '#c9d3f5'; for (const [m, w, v, a] of [[60, 1.3, 760, 0.28], [22, 2.4, 1080, 0.36]] as const) { c.lineWidth = w; c.globalAlpha = a; c.beginPath(); for (let i = 0; i < n(m); i++) { const x = W(hash(i, m) * vw * 3 - t * 160), y = (hash(i, m + 1) * (vh + 60) + t * v) % (vh + 60) - 40; c.moveTo(x, y); c.lineTo(x - v * 0.0065, y + v * 0.031); } c.stroke(); } }
  else if (th === 'throne') { for (let i = 0; i < n(30); i++) { const q = (hash(i, 3) + t * (0.05 + hash(i, 4) * 0.07)) % 1, x = W(hash(i, 2) * vw * 3 + Math.sin(t + i) * 30), y = vh * (1 - q); c.globalAlpha = 1; if (i % 2) halo(c, x, y, 15, '#ff8a2a', (1 - q) * 0.7); c.globalAlpha = (1 - q) * 0.9; c.fillStyle = '#ffc46a'; c.beginPath(); c.arc(x, y, 1.4 + hash(i, 6) * 1.6, 0, 7); c.fill(); } }
  c.globalAlpha = 1;
}

/** A circle that opens to show the scene. `q` runs from 0 to 1. */
export function iris(c: Ctx, x: number, y: number, vw: number, vh: number, q: number) {
  if (q >= 1) return; const e = q * q * (3 - 2 * q), r = e * Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) + 0.1; c.save(); c.fillStyle = '#2b1b3d'; c.beginPath(); c.rect(-50, -50, vw + 100, vh + 100); c.arc(x, y, r, 0, Math.PI * 2, true); c.fill('evenodd'); c.lineWidth = 7; c.strokeStyle = '#ffd34e'; c.globalAlpha = 1 - q; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.restore();
}
