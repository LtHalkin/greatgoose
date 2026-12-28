import type { Actor, Cast, Scene } from '../../../shared/story.ts';
import { SCENES } from '../../../shared/story.ts';
import { drawHero } from '../art/heroes.ts';
import { drawFredo, drawGoose, drawPenguin } from '../art/friends.ts';
import { drawPet } from '../art/pets.ts';
import { drawWill, drawWillHands } from '../art/will.ts';
import { ell, line, poly, rr, shape, star, type Anim, type Ctx } from '../art/draw.ts';
import { drawBackground } from './background.ts';
import { R } from '../art/sprites.ts';
import { iris, lighting, skyLife, weather, type Light } from './ambient.ts';
import { Fx } from './fx.ts';
import { drawDeco, drawPearl } from './props.ts';
import { THEMES, hash } from './theme.ts';

type Live = Required<Pick<Actor, 'x' | 'y' | 's' | 'f'>> & Actor & { run: number; moving: boolean };
const BASE: Record<Cast, number> = { cian: 2.05, sarah: 2.05, fredo: 1.95, gooise: 1.95, pengiu: 1.9, cora: 1.85, martin: 1.85, bowie: 1.85, will: 2.05 };

/** Plays a cutscene on the canvas. The server decides which line is showing. */
export class Stage {
  id: string; sc: Scene; line = -1; fx = new Fx(); private a: Partial<Record<Cast, Live>> = {}; private want: Partial<Record<Cast, Actor>> = {}; private lineT = 0; private transform = -1; private dim = 0; private bolt = 0; private pearls = false; private talkFor = 0;
  onSfx: (k: string) => void = () => {};
  constructor(id: string) {
    this.id = id; this.sc = SCENES[id];
    for (const k in this.sc.cast) { const w = { ...this.sc.cast[k as Cast]! }; this.want[k as Cast] = w; this.a[k as Cast] = { ...w, x: w.x, y: w.y ?? 0, s: w.s ?? 1, f: w.f ?? 1, run: 0, moving: false }; }
  }
  setLine(n: number) {
    if (n === this.line) return;
    for (let i = this.line + 1; i <= n; i++) { const l = this.sc.lines[i]; if (!l) break; for (const k in l.set ?? {}) Object.assign(this.want[k as Cast]!, l.set![k as Cast]); if (l.who !== 'story' && l.mood) this.want[l.who]!.mood = l.mood; if (i === n) this.effect(l.fx); else { if (l.fx === 'transform') this.a.fredo!.evil = true; if (l.fx === 'pearls') this.pearls = true; } }
    this.line = n; this.lineT = 0; this.talkFor = (this.sc.lines[n]?.text.length ?? 0) / 34;
  }
  private effect(k?: string) {
    if (k === 'shake') { this.fx.bump(16); this.onSfx('slam'); } if (k === 'honk') { this.fx.bump(12); this.onSfx('honk'); } if (k === 'thunder') { this.bolt = 1; this.fx.blink('#f4eaff', 0.8); this.fx.bump(18); this.onSfx('thunder'); this.onSfx('croak'); }
    if (k === 'pearls') { this.pearls = true; this.onSfx('crystal'); } if (k === 'dim') this.onSfx('croak'); if (k === 'transform') { this.transform = 0; this.want.fredo!.evil = false; this.onSfx('ooze'); } if (k === 'cages') { this.fx.bump(18); this.onSfx('gate'); this.onSfx('slam'); } if (k === 'confetti') this.onSfx('arenaclear');
  }
  /** Where the ground line sits, as a fraction of the screen. Raised when a dialogue box covers the bottom. */
  floor = 0.7; private opened = 0;
  draw(c: Ctx, vw: number, vh: number, dt: number, t: number) {
    this.lineT += dt; this.fx.update(dt); this.bolt = Math.max(0, this.bolt - dt * 1.6);
    const l = this.sc.lines[this.line], U = Math.min(vh / 640, vw / 860), floor = vh * this.floor, W = vw, px = (x: number) => (W * x) / 100;
    this.dim += ((l?.fx === 'dim' || (this.transform >= 0 && this.transform < 4.4) ? 1 : 0) - this.dim) * Math.min(1, dt * 3);
    R.scale = c.getTransform().a; c.save(); if (this.fx.shake > 0.3) c.translate((Math.random() - 0.5) * this.fx.shake, (Math.random() - 0.5) * this.fx.shake);
    drawBackground(c, this.sc.theme, 260 + t * 5, 0, vw, vh, vh, 1, t); skyLife(c, this.sc.theme, vw, vh, t, 260, this.fx.calm); this.ground(c, floor, vw, vh);
    if (this.bolt > 0) for (const x of [0.2, 0.72]) { c.globalAlpha = this.bolt; let X = W * x, Y = 0; const pts: [number, number][] = [[X, Y]]; while (Y < floor * 0.7) { X += (hash(Y, x * 100) - 0.5) * 90; Y += 42; pts.push([X, Y]); } line(c, pts, 11, '#c9a8ff'); line(c, pts, 4, '#fff'); c.globalAlpha = 1; }
    this.prop(c, floor, U, px, t, dt, vw);
    // gloomy scenes are lit by their lamps and by whoever is talking
    { const L: Light[] = []; for (const k in this.a) { const a = this.a[k as Cast]!; L.push({ x: px(a.x), y: floor - 60 * U - (a.y / 100) * vh, r: 330 * U * Math.max(1, a.s), col: '#ffffff', a: l?.who === k ? 0.95 : 0.6 }); }
      const th = this.sc.theme; if (th === 'castle') for (const x of [38, 96]) L.push({ x: px(x), y: floor - 140 * U, r: 340 * U, col: '#ffc48a', a: 1 }); if (th === 'marsh') L.push({ x: px(72) + 30 * U, y: floor - 90 * U, r: 340 * U, col: '#ffd9a0', a: 1 }); if (this.pearls) L.push({ x: px(40), y: floor - 100 * U, r: 420 * U, col: '#e4f8ff', a: 1 });
      lighting(c, th, 0.9, vw, vh, L); }
    if (this.dim > 0.01) { c.fillStyle = `rgba(20,6,40,${this.dim * 0.62})`; c.fillRect(-40, -40, vw + 80, vh + 80); }
    // actors, back to front by size so the speaker is never covered
    const order = (['gooise', 'pengiu', 'cian', 'sarah', 'fredo', 'martin', 'cora', 'bowie'] as Cast[]).filter((k) => this.a[k]);
    for (const k of order) {
      const a = this.a[k]!, w = this.want[k]!; const dx = w.x - a.x, sp = 34 * dt; a.moving = Math.abs(dx) > 0.4; a.x += Math.abs(dx) < sp ? dx : Math.sign(dx) * sp; a.s += ((w.s ?? 1) - a.s) * Math.min(1, dt * (this.transform >= 0 ? 1 : 5)); a.y += ((w.on ? (w.on * U * 100) / vh : (w.y ?? 0)) - a.y) * Math.min(1, dt * 5);
      const speak = l?.who === k && this.lineT < this.talkFor; let f = a.moving && Math.abs(dx) > 3 ? (Math.sign(dx) as 1 | -1) : (w.f ?? 1); let anim = (w.anim ?? 'idle') as Anim; if (a.moving) anim = k === 'fredo' ? 'hop' : 'run'; else if (anim === 'hop') anim = 'idle';
      let evil = !!w.evil, mood = w.mood; if (k === 'fredo' && this.transform >= 0) evil = this.morph(c, a, px(a.x), floor, U, dt, t);
      if (this.transform >= 0 && this.transform < 2.6 && k === 'fredo') { mood = 'angry'; anim = 'roar'; }
      const S = BASE[k] * a.s * U * Math.min(1, vw / 900 + 0.18), y = floor + 26 * U - (a.y / 100) * vh; c.fillStyle = 'rgba(20,8,40,.28)'; if (!a.y) { c.beginPath(); c.ellipse(px(a.x), y, 32 * S, 6 * S, 0, 0, 7); c.fill(); }
      c.save(); c.translate(px(a.x), y); const bob = speak ? Math.abs(Math.sin(t * 9)) * 0.022 : 0; c.scale(S * (1 - bob * 0.6), S * (1 + bob)); const pose = { t: t + a.x * 0.03, anim, mood, talk: speak, run: t * 11 }; if (w.caged) this.cage(c, false); c.save(); c.scale(f, 1);
      if (k === 'cian' || k === 'sarah') drawHero(c, k, pose); else if (k === 'fredo') drawFredo(c, { ...pose, evil }); else if (k === 'gooise') drawGoose(c, pose); else if (k === 'cora' || k === 'martin' || k === 'bowie') drawPet(c, k, pose); else drawPenguin(c, pose); c.restore(); if (w.caged) this.cage(c, true); c.restore();
    }
    if (l?.fx === 'confetti' || this.id === 'victory') { if (Math.random() < 0.6) this.fx.add('conf', Math.random() * vw, -10, { vy: 120, vx: (Math.random() - 0.5) * 60, r: 7, m: 4.5, g: 60, vr: 5, c: ['#ff8a1f', '#ffd34e', '#fff', '#3aa0e8', '#a583f0', '#f0466a'][Math.floor(Math.random() * 6)] }); if (Math.random() < 0.08) this.fx.add('feather', Math.random() * vw, -10, { vy: 60, r: 11, m: 5, g: 20 }); }
    weather(c, this.sc.theme, vw, vh, t, 260); this.fx.draw(c); if (this.fx.flash > 0) { c.globalAlpha = Math.min(0.9, this.fx.flash); c.fillStyle = this.fx.flashCol; c.fillRect(-40, -40, vw + 80, vh + 80); c.globalAlpha = 1; }
    c.restore(); this.opened += dt; if (!this.fx.calm && this.id !== 'menu' && this.opened < 0.8) iris(c, vw / 2, floor - 60 * U, vw, vh, this.opened / 0.8);
  }
  /** Fredo's transformation: shaking, a pillar of pearl light, his shadow growing, then the reveal. */
  private morph(c: Ctx, a: Live, x: number, floor: number, U: number, dt: number, t: number): boolean {
    const m0 = this.transform; this.transform += dt; const m = this.transform; if (m < 2.6) { this.fx.bump(3 + m * 5); if (Math.random() < 0.5) this.fx.add('dot', x + (Math.random() - 0.5) * 320 * U, floor + 10, { vy: -260, r: 5, m: 0.8, c: ['#c77dff', '#8edb4a', '#e4f8ff'][Math.floor(Math.random() * 3)] }); }
    const k = m < 2.6 ? m / 2.6 : Math.max(0, 1 - (m - 2.6) * 0.8); if (k > 0) { const w = (30 + k * 120 + Math.sin(t * 40) * 8) * U, g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(199,125,255,0)'); g.addColorStop(0.5, `rgba(228,248,255,${k * 0.9})`); g.addColorStop(1, 'rgba(142,219,74,0)'); c.fillStyle = g; c.fillRect(x - w, 0, w * 2, floor + 30); }
    for (let i = 0; i < 3 && m < 2.7; i++) { const q = t * 5 + (i * Math.PI * 2) / 3, r = (150 - m * 42) * U; drawPearl(c, x + Math.cos(q) * r, floor - 130 * U + Math.sin(q) * r * 0.4 - m * 20, 3, t); }
    c.globalAlpha = Math.max(0, Math.min(0.55, m * 0.2) - Math.max(0, m - 2.6) * 0.6); c.fillStyle = '#12061f'; c.save(); c.translate(x, floor + 20 * U); const g = (1 + m * 0.75) * U * 2; c.scale(g, g); c.beginPath(); ell(0, -34, 32, 34)(c); c.fill(); c.beginPath(); poly(c, [[-22, -66], [-26, -92], [-12, -78], [0, -98], [12, -78], [26, -92], [22, -66]]); if (m > 1.6) c.fill(); c.restore(); c.globalAlpha = 1;
    if (m0 < 2.6 && m >= 2.6) { this.want.fredo!.evil = true; a.evil = true; this.fx.blink('#f4eaff', 1); this.fx.bump(34); this.bolt = 1; this.onSfx('roar'); this.onSfx('thunder'); this.fx.burst('star', x, floor - 130 * U, 34, 560, ['#c77dff', '#8edb4a', '#ffd34e'], { r: 14, m: 1.2, g: 300 }); }
    return m >= 2.6;
  }
  private pop = 0; private popV = 0;
  /** Will springs up from behind the table and ducks away again. Returns the part of him that goes on top of the table. */
  private will(c: Ctx, floor: number, U: number, px: (x: number) => number, t: number, dt: number, vw: number) {
    const w = this.want.will; if (!w) return; const was = this.pop, to = w.hidden ? 0 : 1; this.popV += ((to - this.pop) * 190 - this.popV * 17) * Math.min(dt, 1 / 30); this.pop += this.popV * Math.min(dt, 1 / 30);
    const x = px(w.x), y = floor + 14 * U, S = BASE.will * U * Math.max(0.8, Math.min(1, vw / 900 + 0.18)), top = (40 * U) / S;
    if (was < 0.05 && this.pop >= 0.05 && to) { this.onSfx('poof'); for (let i = 0; i < 12; i++) this.fx.add('puff', x + (Math.random() - 0.5) * 110 * U, y - 20 * U, { vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 120, r: 11 * U + 4, m: 0.6, c: '#fffbf2' }); }
    if (this.pop < 0.02) return; const speak = this.sc.lines[this.line]?.who === 'will' && this.lineT < this.talkFor;
    const go = (f: () => void) => { c.save(); c.beginPath(); c.rect(x - 200 * U, y - 400 * U, 400 * U, 400 * U); c.clip(); c.translate(x, y + (1 - this.pop) * 100 * S); c.scale(S * (w.f ?? 1), S); f(); c.restore(); };
    go(() => drawWill(c, t, speak, top)); if (this.pop > 0.9) return () => go(() => drawWillHands(c, t, top, (48 * U) / S));
  }
  private cage(c: Ctx, front: boolean) { if (!front) { c.fillStyle = 'rgba(30,15,50,.35)'; c.fillRect(-42, -98, 84, 98); return; } for (let i = -2; i <= 2; i++) { line(c, [[i * 20, -98], [i * 20, 0]], 6); line(c, [[i * 20, -98], [i * 20, 0]], 2.6, '#c9cede'); } shape(c, '#6a6f86', (q) => rr(q, -47, -3, 94, 10, 4), 3); shape(c, '#6a6f86', (q) => { q.moveTo(-47, -96); q.quadraticCurveTo(0, -128, 47, -96); q.closePath(); }, 3); }
  private ground(c: Ctx, y: number, vw: number, vh: number) { const T = THEMES[this.sc.theme]; c.fillStyle = T.dirt; c.fillRect(-40, y + 10, vw + 80, vh); c.fillStyle = T.top; if (T.stone) { c.fillRect(-40, y - 6, vw + 80, 60); c.fillStyle = T.topD; for (let x = -20; x < vw + 40; x += 86) c.fillRect(x, y - 6, 3, 60); c.fillStyle = T.topL; c.fillRect(-40, y - 6, vw + 80, 7); } else { c.beginPath(); c.moveTo(-40, vh); c.lineTo(-40, y); for (let x = -40; x <= vw + 40; x += 40) c.lineTo(x, y - 4 + Math.sin(x * 0.012) * 7); c.lineTo(vw + 40, vh); c.fill(); c.fillStyle = T.topL; c.globalAlpha = 0.5; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(hash(i, 5) * vw, y + 12 + hash(i, 6) * 90, 20, 3, 0, 0, 7); c.fill(); } c.globalAlpha = 1; } }
  private prop(c: Ctx, floor: number, U: number, px: (x: number) => number, t: number, dt: number, vw: number) {
    const th = this.sc.theme, d = (k: string, x: number, s: number, y = 0) => { c.save(); drawDeco(c, k, px(x), floor + y * U, s * U, t, th); c.restore(); };
    if (th === 'meadow') { d('tree', 6, 1.7); d('tree', 95, 1.5); d('flower', 14, 1.4, 14); d('flower', 48, 1.3, 10); d('bush', 89, 1.8, 4); } if (th === 'forest') { d('pine', 5, 1.9); d('pine', 46, 1.5); d('pine', 97, 2); d('mushroom', 47, 1.6, 12); } if (th === 'marsh') { d('deadtree', 6, 1.7); d('reed', 42, 1.6, 8); d('reed', 95, 1.8, 6); d('lantern', 72, 1.6); } if (th === 'castle') { d('banner', 8, 1.6, -300); d('banner', 42, 1.6, -300); d('torch', 38, 1.5, 10); d('torch', 96, 1.5, 10); }
    const p = this.sc.prop; if (p === 'cafe' || p === 'feast') { d('cafe', p === 'cafe' ? 47.5 : 46, 1.6, 6); const hands = this.will(c, floor, U, px, t, dt, vw); d('cafetable', 47, 1.5, 28); hands?.(); } if (p === 'throne') d('throne', 66, 1.2, 8); if (p === 'altar') { d('altar', 40, 1.35, 8); if (this.pearls) { const r = 170 * U, X = px(40), Y = floor - 100 * U, g = c.createRadialGradient(X, Y, 0, X, Y, r), k = 0.75 + Math.sin(t * 7) * 0.2; g.addColorStop(0, `rgba(228,248,255,${k})`); g.addColorStop(0.35, `rgba(190,232,255,${k * 0.4})`); g.addColorStop(1, 'rgba(190,232,255,0)'); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); } }
    if (p === 'menu') { d('cafe', 76, 1.6, 4); }
    if (p === 'feast') { const x = px(84), y = floor + 26 * U; c.save(); c.translate(x, y); c.scale(U, U); line(c, [[0, -44], [6, -230]], 9); line(c, [[0, -44], [6, -230]], 4.6, '#c98d4e'); for (let i = 0; i < 6; i++) { const a = -110 + i * 37, b = a + 37; shape(c, i % 2 ? '#fffbf2' : '#e8483f', (q) => { q.moveTo(6, -262); q.quadraticCurveTo(a * 0.75 + 6, -248, a + 6, -196); q.quadraticCurveTo((a + b) / 2 + 6, -186, b + 6, -196); q.quadraticCurveTo(b * 0.75 + 6, -248, 6, -262); q.closePath(); }, 3); } c.restore(); }
    void star; void ell;
  }
}
/** A calm looping scene for the title screen, using the same cast and art as the game. */
SCENES.menu = { theme: 'meadow', music: 'menu', prop: 'menu', cast: { cian: { x: 57, mood: 'happy' }, sarah: { x: 67, mood: 'happy', f: -1 }, gooise: { x: 78, f: -1, mood: 'happy' }, pengiu: { x: 86, f: -1, mood: 'happy' }, fredo: { x: 94, f: -1, mood: 'happy' } }, lines: [] };
SCENES.victory = { theme: 'meadow', music: 'victory', prop: 'feast', cast: { cian: { x: 20, anim: 'cheer', mood: 'laugh' }, sarah: { x: 32, anim: 'cheer', mood: 'laugh' }, gooise: { x: 66, f: -1, anim: 'cheer', mood: 'laugh' }, pengiu: { x: 75, f: -1, anim: 'cheer', mood: 'laugh' }, fredo: { x: 84, f: -1, s: 0.62, mood: 'happy' }, martin: { x: 9, anim: 'cheer', mood: 'laugh' }, cora: { x: 47, anim: 'cheer', mood: 'laugh' }, bowie: { x: 94, f: -1, anim: 'cheer', mood: 'laugh' } }, lines: [] };
