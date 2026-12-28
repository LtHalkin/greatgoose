import { FOREVER, HEROES, T_SOLID, TILE, other, type Enemy, type GameEvent, type Hero, type LevelDef, type Player, type ThemeName } from '../../../shared/types.ts';
import { ENEMY, pearlPos } from '../../../shared/world.ts';
import { tongueReach } from '../../../shared/boss.ts';
import { drawHero } from '../art/heroes.ts';
import { drawFredo, drawGoose, drawPenguin } from '../art/friends.ts';
import { drawBossFredo, drawClank, drawFoe } from '../art/foes.ts';
import { INK, ell, line, poly, rr, shape, star, type Anim, type Ctx } from '../art/draw.ts';
import type { Game } from '../game.ts';
import { keyText } from '../input.ts';
import { drawBackground, keepBackgrounds, prepareBackground } from './background.ts';
import { R, halo } from '../art/sprites.ts';
import { iris, lighting, skyLife, weather, type Light } from './ambient.ts';
import { Fx } from './fx.ts';
import { drawPet } from '../art/pets.ts';
import { chColor, drawBridge, drawCheckpoint, drawCrack, drawCrumble, drawCrystal, drawDeco, drawExit, drawGate, drawItem, drawMover, drawPearl, drawPlate, drawPower, drawShot, drawSpring } from './props.ts';
import { THEMES, hash } from './theme.ts';
import { TileLayer } from './tiles.ts';

const HERO_SCALE = 0.86;

const INDOOR = 56 * TILE; // height of the tower's inside wall
export class View {
  fx = new Fx(); cam = { x: 0, y: 0 }; private tiles: TileLayer; private pits: [number, number][] = []; private run: Record<string, number> = { cian: 0, sarah: 0 }; private reveal: number[]; private ready = false; private bubble: Record<string, number> = {};
  l: LevelDef; vw = 1138; vh = 640; private beat = 0;
  constructor(l: LevelDef) {
    this.l = l; this.tiles = new TileLayer(l); keepBackgrounds(l.zones.map((z) => z.theme)); this.reveal = l.secrets.map(() => 1);
    const row = Math.min(l.h - 1, Math.floor(l.liquid / TILE)); let a = -1;
    for (let x = 0; x <= l.w; x++) { const open = x < l.w && l.grid[row * l.w + x] !== T_SOLID; if (open && a < 0) a = x; if (!open && a >= 0) { this.pits.push([a * TILE, x * TILE]); a = -1; } }
    if (l.liquid >= l.h * TILE) this.pits = [];
  }
  /** Seconds since this view opened, for the opening circle. */
  opened = 0; private squash: Record<string, number> = { cian: 9, sarah: 9 }; private step: Record<string, number> = { cian: 0, sarah: 0 }; private tick = 0; private ghosts: { h: Hero; x: number; y: number; f: 1 | -1; l: number }[] = [];
  resetCamera() { this.ready = false; }
  private todo: ThemeName[] | null = null;
  /** Paints the next bit of the level ahead of time, so nothing has to be made in the middle of play. Call once in a while; false when done. */
  prepare(scale: number, vw: number, vh: number) {
    this.todo ??= [...new Set(this.l.zones.map((z) => z.theme))]; const next = this.todo.shift(); if (next) { prepareBackground(next, scale, vh); return true; }
    const y = Math.max(-40, Math.min(this.l.h * TILE - vh, this.l.start.y - vh * 0.62)); return this.tiles.prepare(scale, 0, y, vw * 1.5, vh);
  }

  private camera(g: Game, dt: number) {
    const s = g.world.s, me = s.p[g.me].dead ? (s.p[other(g.me)].dead ? g.me : other(g.me)) : g.me, p = s.p[me], q = g.pos(me, p), a = g.world.arena();
    let tx = q.x - this.vw / 2 + p.f * 70, ty = q.y - this.vh * 0.62;
    if (a) { const mid = (a.x0 + a.x1) / 2 - this.vw / 2, slack = Math.max(0, (a.x1 - a.x0 + 120 - this.vw) / 2); tx = Math.max(mid - slack, Math.min(mid + slack, tx)); ty = Math.min(ty, a.floor + 74 - this.vh); }
    tx = Math.max(0, Math.min(this.l.w * TILE - this.vw, tx)); ty = Math.max(-40, Math.min(this.l.h * TILE - this.vh, ty));
    if (!this.ready || Math.abs(tx - this.cam.x) > 1500) { this.cam = { x: tx, y: ty }; this.ready = true; return; }
    this.cam.x += (tx - this.cam.x) * (1 - Math.exp(-dt * 5)); this.cam.y += (ty - this.cam.y) * (1 - Math.exp(-dt * (Math.abs(ty - this.cam.y) > 170 ? 9 : 4.5)));
  }

  draw(c: Ctx, g: Game, dt: number, time: number, freeze = false) {
    const { l } = this, s = g.world.s, T = (x: number): ThemeName => this.tiles.theme(Math.max(0, Math.min(l.w - 1, Math.floor(x / TILE))));
    this.camera(g, dt); this.fx.update(dt);
    const sh = this.fx.shake, sc = (R.scale = c.getTransform().a), snap = (v: number) => Math.round(v * sc) / sc, cx = snap(this.cam.x + (Math.random() - 0.5) * sh), cy = snap(this.cam.y + (Math.random() - 0.5) * sh), vw = this.vw, vh = this.vh;
    const vis = (x: number, m = 150) => x > cx - m && x < cx + vw + m;
    // background, cross-fading between zones
    const mid = cx + vw / 2, bg = T(mid); drawBackground(c, bg, cx, cy, vw, vh, l.h * TILE, 1, time);
    for (const z of l.zones.slice(1)) { const d = (mid - z.x) / 380; if (d > -1 && d < 0) drawBackground(c, z.theme, cx, cy, vw, vh, l.h * TILE, 1 + d, time); }
    skyLife(c, bg, vw, vh, time, cx, this.fx.calm);
    c.save(); c.translate(-cx, -cy); if (!freeze) this.trails(g, dt);
    if (l.ooze) this.interior(c, l.ooze.x0, l.ooze.x1, cy, vh, time);
    for (const d of l.decos) if (vis(d.x, 280) && !d.k.startsWith('cage')) drawDeco(c, d.k, d.x, d.y, d.s ?? 1, time, T(d.x));
    if (l.exit.kind !== 'none' && vis(l.exit.x)) drawExit(c, l.exit.kind, l.exit.x, l.exit.y, time, s.m.done > 0);
    this.tiles.draw(c, cx, cy, vw, vh);
    for (const m of l.movers) { const pl = g.world.plats.find((p) => p.id === m.id); if (pl && vis(pl.x, 300)) { if (m.dx) { c.globalAlpha = 0.3; line(c, [[m.x + m.w / 2, m.y + 9], [m.x + m.dx + m.w / 2, m.y + m.dy + 9]], 3, '#fff'); c.globalAlpha = 1; } drawMover(c, pl.px + (pl.x - pl.px) * g.alpha, pl.py + (pl.y - pl.py) * g.alpha, m.w, T(m.x), !m.ch || g.world.on(m.ch), time); } }
    for (const k of l.crumbles) if (vis(k.x)) drawCrumble(c, k.x, k.y, k.w, s.th[k.id] ?? 0, T(k.x));
    for (const k of l.cracks) if (!s.th[k.id] && vis(k.x)) drawCrack(c, k, T(k.x), time);
    for (const k of l.gates) if (vis(k.x)) drawGate(c, k, s.th[k.id] ?? 0, k.chs.filter((h) => l.plates.some((p) => p.ch === h) || l.crystals.some((p) => p.ch === h)).map((h) => [chColor(l, h), g.world.on(h) || g.world.on('L' + k.id)]));
    const ar = g.world.arena(); if (ar) for (const x of [ar.x0 - TILE, ar.x1]) for (let y = 0; y < 9; y++) shape(c, y % 2 ? '#7b5a9c' : '#8f6cb2', (q) => rr(q, x + 3, ar.floor - (y + 1) * 46, TILE - 6, 44, 8), 3);
    for (const p of l.plates) if (vis(p.x) && (!p.showCh || g.world.on(p.showCh))) drawPlate(c, p.x, p.y, g.world.on(p.ch), p.latch, chColor(l, p.ch), time);
    for (const p of l.crystals) if (vis(p.x)) drawCrystal(c, p.x, p.y, g.world.on(p.ch), p.dur >= FOREVER ? 0 : (s.sig[p.ch] ?? 0) - s.t, chColor(l, p.ch), time);
    for (const p of l.springs) if (vis(p.x)) drawSpring(c, p.x, p.y, s.t - (s.th[p.id] ?? -999));
    for (const p of l.checkpoints) if (vis(p.x)) drawCheckpoint(c, p.x, p.y, !!s.got[p.id], s.m.cp === p.id, time);
    for (const i of l.items) if (!s.got[i.id] && vis(i.x, 40)) { const h = this.hiding(i.x, i.y); if (h) { c.save(); c.beginPath(); c.rect(h.x, h.y, h.w, h.h); c.clip(); } drawItem(c, i.k, i.x, i.y, time); if (h) c.restore(); }
    for (const k in s.dr) { const d = s.dr[k]; if (d.l < 180 && Math.floor(d.l / 8) % 2) continue; c.save(); c.translate(d.x, d.y - 20); drawPower(c, d.k, time); c.restore(); }
    for (const k in s.b) { const b = s.b[k]; drawBridge(c, b.x, b.y, b.l, time); }
    for (const n of l.npcs) if (vis(n.x) && !(n.until && s.th[n.until])) this.npc(c, g, n, time, T(n.x));
    for (const d of l.decos) if (d.k.startsWith('cage') && vis(d.x)) this.cage(c, d.x, (ar ?? l.arenas[0]).floor - 470, d.k === 'cageG', time, s.e[s.m.boss]);
    for (const k in s.e) { const e = s.e[k]; if (vis(e.x, 260)) this.enemy(c, g, k, e, time); }
    this.afterimages(c, dt, time);
    for (const h of [other(g.me), g.me]) this.hero(c, g, h, s.p[h], time, freeze ? 0 : dt);
    for (const k in s.s) { const v = g.pos(k, s.s[k]); drawShot(c, { ...s.s[k], x: v.x, y: v.y }, time); }
    // false walls fade out when you step inside
    l.secrets.forEach((r, i) => { const p = s.p[g.me], inside = p.x > r.x - 8 && p.x < r.x + r.w + 8 && p.y > r.y && p.y <= r.y + r.h + 4; this.reveal[i] += ((inside ? 0 : 1) - this.reveal[i]) * Math.min(1, dt * 9); if (this.reveal[i] > 0.02 && vis(r.x, r.w + 60)) this.cover(c, r, this.reveal[i]); });
    this.liquids(c, s.m.ooze, cx, cy, vw, vh, time);
    this.gloom(c, g, bg, cx, cy, vw, vh, time);
    this.fx.draw(c);
    c.restore();
    // no rain indoors
    c.save(); if (l.ooze && bg === 'castle') { c.beginPath(); c.rect(0, 0, vw, vh); c.rect(l.ooze.x0 - cx, -cy, l.ooze.x1 - l.ooze.x0, l.h * TILE + 2000); c.clip('evenodd'); } weather(c, bg, vw, vh, time, cx); c.restore();
    c.save(); c.translate(-cx, -cy); this.bubbles(c, g, dt); this.offscreen(c, g, cx, cy, vw, vh, time); c.restore();
    const boss = s.e[s.m.boss]; if (boss?.st === 'rage' || boss?.st === 'ko' || boss?.st === 'doom') { c.fillStyle = `rgba(60,10,70,${0.22 + Math.sin(time * 9) * 0.06})`; c.fillRect(0, 0, vw, vh); }
    if (this.fx.flash > 0) { c.globalAlpha = Math.min(0.85, this.fx.flash); c.fillStyle = this.fx.flashCol; c.fillRect(0, 0, vw, vh); c.globalAlpha = 1; }
    this.opened += dt; if (!this.fx.calm && this.opened < 0.75) { const p = s.p[g.me]; iris(c, p.x - cx, p.y - 34 - cy, vw, vh, this.opened / 0.75); }
  }
  /** Dust, sparkles and light left behind by things that move. Runs at a steady rate whatever the screen speed. */
  private trails(g: Game, dt: number) {
    const s = g.world.s, f = this.fx, vis = (x: number) => x > this.cam.x - 60 && x < this.cam.x + this.vw + 60; for (const h of HEROES) this.squash[h] += dt;
    this.tick += dt; if (this.tick < 1 / 45) return; const n = this.tick; this.tick = 0;
    for (const h of HEROES) {
      const p = s.p[h]; if (p.dead) continue; const v = g.pos(h, p), sp = Math.abs(p.vx); this.step[h] += sp * n;
      if (p.g && sp > 3 && this.step[h] > 0.72) { this.step[h] = 0; const th = this.tiles.theme(Math.max(0, Math.floor(p.x / TILE))); f.add('puff', v.x - p.f * 13, v.y - 4, { vx: -p.f * 34, vy: -20, r: 5.5, m: 0.34, c: th === 'snow' ? '#ffffff' : THEMES[th].stone ? '#d8cfe6' : '#f3e6cb' }); if (!THEMES[th].stone && Math.random() < 0.4) f.add('chip', v.x - p.f * 12, v.y - 3, { vx: -p.f * (40 + Math.random() * 70), vy: -90 - Math.random() * 60, g: 620, r: 2.8, m: 0.5, vr: 9, c: THEMES[th].top }); }
      if (h === 'cian' && p.sp > 0 && R.fx) { this.ghosts.push({ h, x: v.x, y: v.y, f: p.f, l: 0 }); f.add('streak', v.x - p.f * 20, v.y - 8 - Math.random() * 56, { vx: p.f * 340, r: 3, m: 0.22, c: '#fff3c4' }); }
      if (p.egg > 0) f.mote(v.x + (Math.random() - 0.5) * 46, v.y - Math.random() * 66, '#ffc52e', 13, 0.55, { vy: -40 });
      if ((p.fea > 0 && !p.g) || (p.fly && sp > 1)) { if (Math.random() < 0.35) f.add('feather', v.x + (Math.random() - 0.5) * 24, v.y - 6, { vy: 30, vx: -p.vx * 9, r: 5, m: 0.8, c: '#fff' }); }
    }
    for (const k in s.s) { const q = s.s[k]; if (!vis(q.x)) continue; const v = g.pos(k, q); if (q.k === 'spark') { f.mote(v.x, v.y, '#ffc93a', 15, 0.3); if (Math.random() < 0.4) f.add('star', v.x, v.y, { r: 4.5, m: 0.4, vy: 30, vx: (Math.random() - 0.5) * 40, vr: 6, c: '#fff3b0' }); } else if (q.k === 'ball' || q.k === 'drop') { if (Math.random() < 0.45) f.add('dot', v.x, v.y, { r: 3.6, m: 0.4, g: 260, c: '#b9ec6a' }); } else if (q.k === 'rball') f.mote(v.x, v.y, '#ff9a2e', 20, 0.3); else if (q.k === 'ice') f.mote(v.x, v.y - 12, '#bfeaff', 13, 0.35); else if (q.k === 'wave' && Math.random() < 0.5) f.add('puff', v.x - Math.sign(q.vx) * 14, v.y - 5, { vy: -40, r: 7, m: 0.35, c: '#e6d4ff' }); }
    const b = s.e[s.m.boss]; if (b) { const v = g.pos(s.m.boss, b); if (b.k === 'fredo' && (b.ph === 3 || b.st === 'rage' || b.st === 'doom') && !['ko', 'pinned', 'frozen'].includes(b.st)) f.mote(v.x + (Math.random() - 0.5) * 190, v.y - Math.random() * 120, Math.random() < 0.7 ? '#a24dff' : '#8edb4a', 22, 0.8, { vy: -70 }); if (b.k === 'fredo' && b.st === 'doom' && b.tm < 60) for (let i = 0; i < 2; i++) { const q = Math.random() * 6.28, d = 260; f.add('streak', v.x + Math.cos(q) * d, v.y - 90 + Math.sin(q) * d, { vx: -Math.cos(q) * 900, vy: -Math.sin(q) * 900, r: 4, m: 0.4, c: '#e4c8ff' }); } if (b.st === 'charge') f.add('puff', v.x - b.f * 60, v.y - 8, { vx: -b.f * 120, vy: -50, r: 14, m: 0.5, c: '#f3e6cb' }); }
    // a twinkle on something shiny now and then
    if (Math.random() < 0.5) { const it = this.l.items[Math.floor(Math.random() * this.l.items.length)]; if (it && it.k !== 'heart' && vis(it.x) && !s.got[it.id] && !this.hiding(it.x, it.y)) f.add('star', it.x + (Math.random() - 0.5) * 18, it.y + (Math.random() - 0.5) * 18, { r: 6, m: 0.45, vr: 2, c: '#fffbe0' }); }
  }
  /** The covered secret room something sits in, if any. Its light must not give the room away. */
  private hiding(x: number, y: number) { return this.l.secrets.find((r, i) => this.reveal[i] > 0.02 && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h); }
  /** Fading copies behind a charge. */
  private afterimages(c: Ctx, dt: number, t: number) {
    for (let i = this.ghosts.length - 1; i >= 0; i--) if ((this.ghosts[i].l += dt) > 0.2) this.ghosts.splice(i, 1);
    this.ghosts.forEach((q, i) => { if (i % 3) return; c.save(); c.globalAlpha = (1 - q.l / 0.2) * 0.32; c.translate(q.x, q.y); c.scale(q.f * HERO_SCALE, HERO_SCALE); drawHero(c, q.h, { t, anim: 'special' }); c.restore(); });
  }
  private gloom(c: Ctx, g: Game, th: ThemeName, cx: number, cy: number, vw: number, vh: number, t: number) {
    if (R.fx < 2) return; const { l } = this, s = g.world.s, mid = cx + vw / 2, L: Light[] = [], add = (x: number, y: number, r: number, col: string, a: number) => { if (x > cx - r && x < cx + vw + r) L.push({ x: x - cx, y: y - cy, r, col, a }); };
    let k = 1; for (const z of l.zones.slice(1)) k = Math.min(k, Math.abs(mid - z.x) / 380); // fades in and out where two places meet
    for (const h of HEROES) if (!s.p[h].dead) { const v = g.pos(h, s.p[h]); add(v.x, v.y - 34, 300, '#ffffff', 0.72); }
    for (const d of l.decos) if (d.k === 'torch') add(d.x, d.y - 100 * (d.s ?? 1), 270 + Math.sin(t * 11 + d.x) * 14, '#ffc48a', 1); else if (d.k === 'lantern') add(d.x + 20, d.y - 60, 250, '#ffd9a0', 1);
    for (const p of l.checkpoints) if (s.got[p.id]) add(p.x, p.y - 60, 200, '#ffe0a0', 0.8); for (const p of l.crystals) if (g.world.on(p.ch)) add(p.x, p.y, 210, '#ffffff', 0.8); for (const n of l.npcs) if (!(n.until && s.th[n.until])) add(n.x, n.y - 40, 190, '#ffffff', 0.55);
    for (const i of l.items) if (i.k !== 'coin' && !s.got[i.id] && !this.hiding(i.x, i.y)) add(i.x, i.y, 130, '#fff0c0', 0.7); for (const q in s.s) add(s.s[q].x, s.s[q].y, 130, '#fff0c0', 0.8); for (const q in s.b) add(s.b[q].x, s.b[q].y, 210, '#ffe9a8', 0.8);
    for (const q in s.e) { const e = s.e[q]; add(e.x, e.y - 40, e.k === 'fredo' || e.k === 'clank' ? 380 : e.k === 'wisp' ? 200 : 130, e.k === 'wisp' ? '#a8f6ff' : '#ffffff', 0.6); }
    if (l.exit.kind !== 'none') add(l.exit.x, l.exit.y - 80, 300, '#ffffff', 0.9); if (s.m.ooze > 0) for (let x = 0; x < vw; x += 190) L.push({ x, y: s.m.ooze - cy, r: 230, col: '#c8ff8a', a: 0.8 });
    lighting(c, th, k, vw, vh, L);
  }

  private interior(c: Ctx, x0: number, x1: number, cy: number, vh: number, time: number) {
    if (x1 < this.cam.x || x0 > this.cam.x + this.vw) return; const bot = INDOOR; const y0 = Math.max(0, cy), y1 = Math.min(bot, cy + vh); if (y1 <= y0) return;
    c.fillStyle = '#2b2350'; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
    for (let y = Math.floor(y0 / 32) * 32; y < y1; y += 32) for (let x = x0 - ((y / 32) % 2) * 36; x < x1; x += 72) { const h = hash(x, y); if (h > 0.55) { c.fillStyle = h > 0.8 ? '#372d64' : '#241d45'; c.fillRect(x + 2, y + 2, 68, 28); } }
    for (let y = 6 * TILE; y < bot; y += 9 * TILE) for (const x of [x0 + 7 * TILE, x0 + 22 * TILE]) { c.fillStyle = '#17113a'; c.beginPath(); c.moveTo(x - 34, y + 120); c.lineTo(x - 34, y); c.arc(x, y, 34, Math.PI, 0); c.lineTo(x + 34, y + 120); c.fill(); c.fillStyle = '#6c5aa8'; c.beginPath(); c.moveTo(x - 25, y + 112); c.lineTo(x - 25, y); c.arc(x, y, 25, Math.PI, 0); c.lineTo(x + 25, y + 112); c.fill(); c.fillStyle = '#dfe6ff'; c.globalAlpha = 0.6 + Math.sin(time + y) * 0.2; c.beginPath(); c.arc(x + 6, y + 8, 9, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = '#17113a'; c.fillRect(x - 3, y - 30, 6, 148); }
    c.restore();
  }
  private cover(c: Ctx, r: { x: number; y: number; w: number; h: number }, a: number) {
    const T = THEMES[this.tiles.theme(Math.floor(r.x / TILE))]; c.globalAlpha = a; c.fillStyle = T.dirt; c.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2); c.fillStyle = T.dirtD; c.globalAlpha = a * 0.6; for (let i = 0; i < r.w / 16; i++) { c.beginPath(); c.ellipse(r.x + hash(i, r.x) * r.w, r.y + hash(i, 7) * r.h, 6, 4, 0, 0, 7); c.fill(); }
    c.globalAlpha = a * 0.75; line(c, [[r.x + 10, r.y + 18], [r.x + 18, r.y + 34], [r.x + 9, r.y + 48]], 2.4); const L = this.l, row = Math.floor(r.y / TILE), lx = Math.floor(r.x / TILE) - 1; if (lx >= 0 && L.grid[row * L.w + lx] !== T_SOLID) line(c, [[r.x, r.y], [r.x, r.y + r.h]], 4); c.globalAlpha = 1;
  }
  private npc(c: Ctx, g: Game, n: LevelDef['npcs'][number], t: number, th: ThemeName) {
    const near = g.world.s.p[g.me]; c.save(); c.translate(n.x, n.y);
    if (n.who === 'sign') { c.scale(1.05, 1.05); drawDeco(c, 'sign', 0, 0, 1, t, th); c.restore(); return; }
    c.fillStyle = 'rgba(30,15,50,.22)'; c.beginPath(); c.ellipse(0, 0, 26, 5, 0, 0, 7); c.fill();
    c.scale(near.x < n.x ? -1 : 1, 1); const talk = this.bubble[n.id] > 0.5 && this.bubble[n.id] < 3.2, pose = { t: t + n.x, anim: 'idle' as Anim, mood: n.mood, talk };
    if (n.who === 'fredo') { c.scale(0.95, 0.95); drawFredo(c, { ...pose, anim: n.mood === 'happy' && talk ? 'wave' : 'idle' }); } else if (n.who === 'gooise') { c.scale(0.92, 0.92); drawGoose(c, pose); } else { c.scale(0.92, 0.92); drawPenguin(c, pose); }
    c.restore();
  }
  private cage(c: Ctx, x: number, y: number, goose: boolean, t: number, boss?: Enemy) {
    const sw = Math.sin(t * 1.4 + (goose ? 0 : 1)) * 0.07; c.save(); c.translate(x, y - 340); line(c, [[0, 0], [Math.sin(-sw) * 340, 340]], 5); c.translate(Math.sin(-sw) * 340, 340); c.rotate(sw);
    shape(c, '#6a6f86', (q) => { q.moveTo(-58, 8); q.quadraticCurveTo(0, -38, 58, 8); q.closePath(); }, 3.4); c.fillStyle = 'rgba(30,15,50,.4)'; c.fillRect(-52, 8, 104, 108);
    c.save(); c.translate(goose ? -4 : 0, 114); const cheer = boss && (boss.st === 'dizzy' || boss.st === 'frozen' || boss.st === 'pinned' || boss.st === 'ko'); (goose ? drawGoose : drawPenguin)(c, { t: t + x, anim: cheer ? 'cheer' : 'idle', mood: cheer ? 'laugh' : boss?.ph === 3 ? 'angry' : 'scared', talk: !!cheer }); c.restore();
    for (let i = -2; i <= 2; i++) { line(c, [[i * 25, 6], [i * 25, 114]], 7); line(c, [[i * 25, 6], [i * 25, 114]], 3, '#c9cede'); } shape(c, '#6a6f86', (q) => rr(q, -60, 112, 120, 13, 5), 3.4); c.restore();
  }
  private enemy(c: Ctx, g: Game, id: string, e: Enemy, t: number) {
    const v = g.pos(id, e); c.save(); c.translate(v.x, v.y); if (!ENEMY[e.k].fly && e.k !== 'fredo') { c.fillStyle = 'rgba(30,15,50,.2)'; c.beginPath(); c.ellipse(0, 1, ENEMY[e.k].hw * 1.15, 5, 0, 0, 7); c.fill(); }
    if (e.k === 'fredo' && e.st === 'tongue') { const r = tongueReach(e.tm) + 40, d = e.f; line(c, [[d * 10, -52], [d * r, -46]], 25); line(c, [[d * 10, -52], [d * r, -46]], 18, '#ff6f8a'); shape(c, '#ff8fa5', ell(d * r, -46, 19, 17), 3.4); }
    c.scale(e.f, 1); if (e.k === 'clank') drawClank(c, e, t); else if (e.k === 'fredo') drawBossFredo(c, e, t, e.vy); else drawFoe(c, e, t); c.restore();
    if (e.k === 'fredo' && g.world.s.sig.pets) this.pets(c, v.x, v.y, e, t);
    if (e.k === 'fredo' && e.pr) e.pr.forEach((hp, i) => { if (hp > 0) { const q = pearlPos(g.world.s.t + g.alpha, { ...e, x: v.x, y: v.y }, i); drawPearl(c, q.x, q.y, hp, t); } });
    if (e.k === 'fredo' && e.ph === 3 && e.ch! > 0) { c.beginPath(); c.arc(v.x, v.y - 210, 26, -Math.PI / 2, -Math.PI / 2 + (e.ch! / 55) * Math.PI * 2); c.lineWidth = 14; c.strokeStyle = INK; c.stroke(); c.lineWidth = 8; c.strokeStyle = '#bdeeff'; c.stroke(); }
  }
  /** Martin, Cora and Bowie hold Fredo down, then hop off to celebrate. */
  private pets(c: Ctx, x: number, y: number, e: Enemy, t: number) {
    const ko = e.st === 'ko', q = ko ? Math.min(1, e.tm / 24) : 0;
    for (const [k, x0, y0, f, x1] of [['martin', -112, 0, 1, -170], ['cora', -14, -146, 1, 150], ['bowie', 96, -4, -1, 215]] as const) {
      c.save(); c.translate(x + x0 + (x1 - x0) * q, y + y0 * (1 - q) - Math.sin(q * Math.PI) * 60); c.scale(f * 1.05, 1.05);
      drawPet(c, k, { t: t + x0, anim: ko ? 'cheer' : 'attack', mood: ko ? 'laugh' : 'angry', talk: !ko && Math.sin(t * 3 + x0) > 0.2 }); c.restore();
    }
  }
  private hero(c: Ctx, g: Game, h: Hero, p: Player, t: number, dt: number) {
    const v = g.pos(h, p), s = g.world.s; if (p.dead && p.dead < 60) return; let anim: Anim = 'idle', at = 0;
    this.run[h] += Math.abs(p.vx) * dt * 3.1;
    if (p.dead) anim = 'dead'; else if (s.m.done) anim = 'cheer'; else if (h === 'cian' && p.sp > 0) anim = 'special'; else if (h === 'sarah' && p.sp > 0) anim = 'special'; else if (p.hurt > 8) anim = 'hurt';
    else if (p.atk > 0) { anim = 'attack'; at = 1 - p.atk / (h === 'cian' ? 15 : 12); } else if (!p.g) anim = p.vy < 1 ? 'jump' : 'fall'; else if (Math.abs(p.vx) > 0.6) anim = 'run'; else if (p.emo > 0) anim = 'wave';
    c.save(); c.translate(v.x, v.y); if (p.dead) { const q = (120 - p.dead) / 60; c.translate(0, -q * 90 + q * q * 150); c.rotate(-q * 2.4); c.globalAlpha = 1 - q * 0.7; }
    else if (p.g) { c.fillStyle = 'rgba(30,15,50,.22)'; c.beginPath(); c.ellipse(0, 1, 21, 4.6, 0, 0, 7); c.fill(); }
    if (p.inv > 0 && !p.dead && p.hurt <= 8 && Math.floor(p.inv / 5) % 2) c.globalAlpha = 0.42;
    if (p.egg > 0) { c.save(); halo(c, 0, -36, 96, '#ffc52e', 0.8); c.globalAlpha *= 0.5; c.fillStyle = '#ffe58a'; c.beginPath(); c.ellipse(0, -36, 38, 50, 0, 0, 7); c.fill(); c.restore(); }
    const sq = this.squash[h], land = p.g && sq < 0.26 ? Math.cos(sq * 24) * Math.exp(-sq * 13) * 0.2 : 0, tall = !p.g && !p.dead && !p.fly ? Math.min(0.09, Math.abs(p.vy) * 0.006) : 0;
    c.save(); c.scale(p.f * HERO_SCALE * (1 + land - tall * 0.8), HERO_SCALE * (1 - land + tall)); drawHero(c, h, { t: t + (h === 'cian' ? 0 : 0.7), anim, at, run: this.run[h], mood: s.m.done ? 'laugh' : undefined }); c.restore();
    if (p.fea > 0 || p.fly) { c.globalAlpha = !p.fly && p.fea < 180 && Math.floor(p.fea / 8) % 2 ? 0.3 : 1; for (const d of [-1, 1]) { const w = Math.sin(t * (p.g ? 4 : 20)) * 0.4; c.save(); c.translate(d * 13, -8); c.scale(d, 1); c.rotate(-0.5 + w); shape(c, '#fff', (q) => { q.moveTo(0, 0); q.quadraticCurveTo(9, -15, 24, -12); q.quadraticCurveTo(19, -5, 21, -1); q.quadraticCurveTo(9, 4, 0, 0); q.closePath(); }, 2); c.restore(); } c.globalAlpha = 1; }
    if (p.sh) { c.globalAlpha = 0.28; c.fillStyle = '#9fe4ff'; c.beginPath(); c.ellipse(0, -36, 41, 48, 0, 0, 7); c.fill(); c.globalAlpha = 0.9; c.lineWidth = 3; c.strokeStyle = '#e8faff'; c.stroke(); c.beginPath(); c.ellipse(-13, -58, 11, 6, -0.7, 0, 7); c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1; }
    if (h === 'cian' && p.atk > 2 && p.atk < 12 && !p.dead) { const q = 1 - (p.atk - 2) / 10; c.save(); c.scale(p.f, 1); c.lineCap = 'round'; const end = -1.2 + q * 2.3; for (const [r, w, a, len, col] of [[60, 24, 0.28, 1.5, '#ffd98a'], [62, 14, 0.6, 1.15, '#fff1c9'], [65, 5, 0.95, 0.8, '#ffffff']] as const) { c.globalAlpha = (1 - q) * a; c.beginPath(); c.arc(14, -32, r, Math.max(-1.7, end - len), end); c.lineWidth = w; c.strokeStyle = col; c.stroke(); } c.restore(); c.globalAlpha = 1; }
    if (p.emo > 0 && !p.dead) { const q = Math.min(1, (80 - p.emo) / 8); c.save(); c.translate(0, -98); c.scale(q, q); shape(c, '#fffbf2', (z) => { rr(z, -27, -40, 54, 38, 14); }, 3); shape(c, '#fffbf2', (z) => poly(z, [[-6, -4], [6, -4], [0, 6]]), 0); c.translate(0, -21); shape(c, '#f0466a', (z) => { z.moveTo(0, 12); z.bezierCurveTo(-20, -2, -12, -15, 0, -7); z.bezierCurveTo(12, -15, 20, -2, 0, 12); z.closePath(); }, 2.4); c.restore(); }
    if (h === g.me && !p.dead && !s.m.done) { const b = Math.sin(t * 4) * 2.4; shape(c, h === 'cian' ? '#ff5b50' : '#a583f0', (q) => poly(q, [[-8, -101 + b], [8, -101 + b], [0, -91 + b]]), 2.6); }
    c.restore();
  }
  private liquids(c: Ctx, ooze: number, cx: number, cy: number, vw: number, vh: number, t: number) {
    const wave = (a: number, b: number, y: number, cols: [string, string], slime: boolean, dark: boolean) => {
      const x0 = Math.max(a, cx - 20), x1 = Math.min(b, cx + vw + 20); if (x1 <= x0 || y > cy + vh) return; const bot = Math.max(y + 60, cy + vh + 40);
      const top = (x: number, k: number) => y + Math.sin(x * 0.03 + t * 2.4 + k * 2) * 4 + Math.sin(x * 0.011 - t * 1.7 + k * 4) * 3 - k * 9;
      const edge = (k: number) => { for (let x = x0; x < x1; x += 14) c.lineTo(x, top(x, k)); c.lineTo(x1, top(x1, k)); };
      const body = (k: number) => { c.beginPath(); c.moveTo(x0, bot); edge(k); c.lineTo(x1, bot); c.closePath(); };
      c.globalAlpha = 0.5; c.fillStyle = cols[0]; body(1); c.fill(); // a paler wave behind
      const g = c.createLinearGradient(0, y, 0, y + 170); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]); c.globalAlpha = 0.9; body(0); c.fillStyle = g; c.fill();
      if (R.fx) { // light moving under the surface
        c.lineCap = 'round'; c.strokeStyle = slime ? '#e4ffb0' : '#ffffff'; c.lineWidth = 3; const s0 = Math.floor(x0 / 62), s1 = Math.ceil(x1 / 62); c.globalAlpha = 0.24; c.beginPath();
        for (let i = s0; i < s1; i++) for (let j = 0; j < 3; j++) { const w = 9 + hash(i, j + 3) * 20, X = i * 62 + hash(i, j) * 62 + Math.sin(t * 0.8 + i * 2 + j) * 9, Y = y + 22 + j * 24 + hash(i, j + 9) * 12; if (X - w < x0 + 3 || X + w > x1 - 3 || Y > bot) continue; c.moveTo(X - w, Y); c.quadraticCurveTo(X, Y - 5, X + w, Y); } c.stroke();
        if (!slime) for (let i = s0; i < s1; i++) { const a = Math.sin(t * 2.2 + hash(i, 40) * 40); if (a < 0.72) continue; const X = i * 62 + hash(i, 41) * 60; if (X < x0 + 6 || X > x1 - 6) continue; c.globalAlpha = (a - 0.72) * 3; shape(c, '#ffffff', (q) => star(q, X, top(X, 0) + 1, 8, 0, 4, 0.26), 0); }
      }
      c.globalAlpha = 1; c.beginPath(); c.moveTo(x0, top(x0, 0)); edge(0); c.lineWidth = 5; c.strokeStyle = dark ? 'rgba(230,255,200,.6)' : 'rgba(255,255,255,.85)'; c.stroke();
      if (slime) for (let i = 0; i < 9; i++) { const n = t * 0.5 + hash(i, 3), q = n % 1, X = x0 + hash(i, Math.floor(n)) * (x1 - x0); c.globalAlpha = 1; if (R.fx) halo(c, X, y + 10, 60, '#a6ee58', 0.18); c.globalAlpha = 1 - q; c.strokeStyle = '#f2ffd0'; c.lineWidth = 2.6; c.beginPath(); c.arc(X, y + 26 - q * 30, 4 + q * 8, 0, 7); c.stroke(); c.globalAlpha = 1; }
    };
    for (const [a, b] of this.pits) { const th = this.tiles.theme(Math.floor(a / TILE)); wave(a, b, this.l.liquid, THEMES[th].liquid, th === 'throne' || th === 'castle', th === 'marsh'); }
    if (ooze > 0 && this.l.ooze) wave(this.l.ooze.x0, this.l.ooze.x1, ooze, ['#a6ee58', '#3f8f34'], true, false);
  }
  private bubbles(c: Ctx, g: Game, dt: number) {
    const p = g.world.s.p[g.me]; if (g.world.s.m.arena) return;
    let best: LevelDef['npcs'][number] | null = null, bd = 175;
    for (const n of this.l.npcs) { if (n.until && g.world.s.th[n.until]) continue; const d = Math.abs(n.x - p.x); if (Math.abs(n.y - p.y) < 200 && d < bd) { bd = d; best = n; } }
    for (const n of this.l.npcs) { const on = n === best; this.bubble[n.id] = on ? (this.bubble[n.id] ?? 0) + dt : Math.max(0, Math.min(0.2, this.bubble[n.id] ?? 0) - dt); }
    if (!best) return; const q = Math.min(1, this.bubble[best.id] / 0.16), text = keyText(best.text);
    c.save(); c.font = '500 19px Fredoka, sans-serif'; const words = text.split(' '), rows: string[] = []; let row = ''; for (const w of words) { const n = row ? row + ' ' + w : w; if (c.measureText(n).width > 310) { rows.push(row); row = w; } else row = n; } rows.push(row);
    const w = Math.max(...rows.map((r) => c.measureText(r).width)) + 34, h = rows.length * 24 + 24, top = best.who === 'sign' ? 84 : best.who === 'pengiu' ? 82 : 104;
    const x = Math.max(this.cam.x + 14 + w / 2, Math.min(this.cam.x + this.vw - 14 - w / 2, best.x)); let y = best.y - top - h; if (y < this.cam.y + 84) y = this.cam.y + 84;
    c.translate(best.x, best.y - top); c.scale(q, q); c.translate(-best.x, -best.y + top);
    shape(c, '#fffbf2', (z) => rr(z, x - w / 2, y, w, h, 16), 3.6); shape(c, '#fffbf2', (z) => { z.moveTo(best!.x - 11, y + h - 2); z.lineTo(best!.x, y + h + 13); z.lineTo(best!.x + 11, y + h - 2); }, 3.6); c.fillStyle = '#fffbf2'; c.fillRect(best.x - 11, y + h - 7, 22, 6);
    c.fillStyle = INK; c.textAlign = 'left'; c.textBaseline = 'top'; rows.forEach((r, i) => c.fillText(r, x - w / 2 + 17, y + 14 + i * 24)); c.restore();
  }
  private offscreen(c: Ctx, g: Game, cx: number, cy: number, vw: number, vh: number, t: number) {
    const h = other(g.me), p = g.world.s.p[h]; if (p.dead) return; const m = 58, X = Math.max(cx + m, Math.min(cx + vw - m, p.x)), Y = Math.max(cy + m + 74, Math.min(cy + vh - m, p.y - 34)); if (Math.abs(X - p.x) < 50 && Math.abs(Y - p.y + 34) < 50) return;
    const a = Math.atan2(p.y - 34 - Y, p.x - X), col = h === 'cian' ? '#e8483f' : '#7a56c8'; c.save(); c.translate(X, Y); c.save(); c.rotate(a); shape(c, col, (q) => poly(q, [[29, -13], [47 + Math.sin(t * 6) * 3, 0], [29, 13]]), 3); c.restore(); shape(c, '#fffbf2', ell(0, 0, 33), 4.4, INK); c.beginPath(); c.arc(0, 0, 30, 0, 7); c.clip(); c.translate(-2, 60); c.scale(0.98, 0.98); drawHero(c, h, { t, anim: 'idle' }); c.restore();
  }
  /** Turns simulation events into particles. Sounds are played by the caller. */
  react(e: GameEvent) {
    const f = this.fx, { x, y } = e;
    switch (e.k) {
      case 'jump': case 'land': if (e.who) this.squash[e.who] = e.k === 'land' ? 0 : 9; if (e.k === 'land') f.add('wave', x, y - 2, { r: 40, c: '#fffbf2', m: 0.3 }); for (const d of [-1, 1]) f.add('puff', x + d * 9, y - 3, { vx: d * 66, vy: -14, r: 8, m: 0.32, c: '#fffbf2' }); break;
      case 'djump': f.burst('feather', x, y, 5, 90, ['#fff'], { g: 170, r: 6, m: 0.7 }); break;
      case 'coin': f.add('glow', x, y, { r: 46, c: '#ffc93a', m: 0.3 }); f.add('ring', x, y, { r: 30, c: '#fff3b0', m: 0.26 }); f.burst('streak', x, y, 5, 260, ['#ffe58a', '#ffffff'], { r: 3, m: 0.26 }); f.burst('star', x, y, 5, 120, ['#ffe58a'], { r: 6, m: 0.36 }); break;
      case 'golden': f.add('glow', x, y, { r: 230, c: '#ffc52e', m: 0.8 }); f.burst('streak', x, y, 22, 780, ['#ffe27a', '#fff'], { r: 5, m: 0.5 }); f.burst('star', x, y, 18, 270, ['#ffd34e', '#fff3b0'], { r: 11, m: 0.9, g: 260 }); f.text(x, y - 34, 'Golden feather!', '#ffd34e', 28); f.add('ring', x, y, { r: 100, c: '#ffe27a', m: 0.6 }); break;
      case 'got_heart': f.text(x, y - 26, '+1 heart each', '#ff9db0'); break; case 'got_shield': f.text(x, y - 26, 'Shield!', '#9fe4ff'); break; case 'got_feather': f.text(x, y - 26, 'Feather boots!', '#ffffff'); break; case 'got_egg': f.text(x, y - 26, 'GOLDEN EGG!', '#ffd34e', 28); break; case 'life': f.text(x, y - 44, 'Extra life!', '#8fe388', 28); break;
      case 'spark': f.mote(x, y, '#ffcf3f', 34, 0.18); f.add('star', x, y, { r: 9, m: 0.14, c: '#fff3b0' }); break;
      case 'charge': for (let i = 0; i < 6; i++) f.add('puff', x - (e.n ?? 1) * i * 5, y - 6 - Math.random() * 30, { vx: -(e.n ?? 1) * 130, r: 9, m: 0.4, c: '#ffd9a8' }); f.bump(3); break;
      case 'bridge': f.add('glow', x, y, { r: 130, c: '#ffd34e', m: 0.5 }); f.burst('star', x, y, 12, 200, ['#ffe27a', '#fff'], { r: 8, m: 0.6 }); break;
      case 'hit': f.impact(x, y, 38, '#ffcf5a'); f.burst('star', x, y, 6, 200, ['#fff', '#ffe27a'], { r: 9, m: 0.3 }); if (e.n) f.text(x + (Math.random() - 0.5) * 40, y - 30, String(e.n), '#fff', 20); f.bump(3); break;
      case 'clink': case 'clank': f.burst('streak', x, y, 7, 420, ['#ffffff', '#ffe9a8'], { r: 3, m: 0.24 }); f.burst('dot', x, y, 7, 230, ['#fff', '#c9cede'], { r: 4, m: 0.26 }); if (e.k === 'clank') { f.burst('chip', x, y, 5, 260, ['#c9cede', '#8d95ad'], { g: 800, r: 8 }); f.bump(7); } break;
      case 'whiff': f.add('ring', x, y, { r: 44, c: '#9ff2f4', m: 0.3 }); break;
      case 'armor': f.impact(x, y, 90, '#ffd34e'); f.burst('chip', x, y, 14, 380, ['#c9cede', '#3bb3c4', '#ffd34e'], { g: 900, r: 10, m: 0.8 }); f.text(x, y - 60, 'Cracked!', '#ffd34e', 30); f.bump(10); break;
      case 'poof': f.impact(x, y, 56, '#ffd98a'); f.burst('puff', x, y, 9, 170, ['#fffbf2', '#e6d4ff'], { r: 15, m: 0.46 }); f.burst('star', x, y, 5, 220, ['#ffe27a'], { r: 8 }); if (e.n) f.text(x, y - 20, `+${e.n}`, '#ffe58a', 20); break;
      case 'spawn': f.burst('puff', x, y, 7, 130, ['#c9a8ff', '#e6d4ff'], { r: 14 }); break;
      case 'hurt': f.impact(x, y, 50, '#ff5b6e'); f.burst('star', x, y, 7, 220, ['#ff6b8b', '#fff'], { r: 9, m: 0.4 }); f.bump(8); if (e.who) f.blink('#ff5b6e', 0.24); break;
      case 'shieldpop': f.add('ring', x, y, { r: 74, c: '#9fe4ff', m: 0.4 }); f.burst('dot', x, y, 12, 260, ['#9fe4ff', '#fff'], { r: 5 }); break;
      case 'die': f.burst('puff', x, y, 10, 160, ['#fff'], { r: 13 }); f.bump(12); break;
      case 'respawn': f.add('glow', x, y, { r: 150, c: '#ffe58a', m: 0.7 }); f.add('ring', x, y, { r: 90, c: '#fff3b0', m: 0.6 }); f.burst('star', x, y, 12, 220, ['#fff3b0', '#fff'], { r: 9, m: 0.7 }); break;
      case 'splash': f.add('wave', x, y, { r: 90, c: '#e8fbff', m: 0.6 }); f.add('wave', x, y, { r: 56, c: '#ffffff', m: 0.45 }); for (let i = -4; i <= 4; i++) f.add('streak', x + i * 5, y, { vx: i * 62, vy: -620 + Math.abs(i) * 70, r: 5, m: 0.5, c: '#d8f6ff' }); f.burst('dot', x, y, 18, 330, ['#d8f6ff', '#7fd9ff'], { g: 900, r: 8, m: 0.7 }); break; case 'splat': f.burst('dot', x, y, 6, 170, ['#9adf4f', '#c8f08a'], { g: 500, r: 5, m: 0.36 }); break; case 'fizz': f.burst('dot', x, y, 4, 110, ['#fff3b0'], { r: 4, m: 0.22 }); break;
      case 'crack': f.impact(x, y, 110, '#ffb86a'); f.burst('chip', x, y, 26, 520, ['#c4844f', '#8a5031', '#a9683f'], { g: 1100, r: 13, m: 1 }); f.burst('puff', x, y, 10, 200, ['#fffbf2'], { r: 20 }); f.bump(16); break;
      case 'crumbled': f.burst('chip', x, y, 6, 130, ['#c98d4e'], { g: 800, r: 7 }); break;
      case 'plate': case 'crystal': f.add('glow', x, y - 8, { r: 110, c: '#fff0b0', m: 0.4 }); f.add('ring', x, y - 8, { r: 80, c: '#fff', m: 0.4 }); f.burst('star', x, y - 10, 8, 180, ['#fff3b0'], { r: 7 }); break; case 'gate': f.burst('puff', x, y, 6, 90, ['#e6d4ff'], { r: 11 }); f.bump(4); break;
      case 'checkpoint': f.add('glow', x, y - 40, { r: 220, c: '#ffc93a', m: 0.8 }); f.burst('streak', x, y - 40, 18, 620, ['#ffe27a', '#fff'], { r: 4, m: 0.45 }); f.burst('conf', x, y, 26, 330, ['#ff8a1f', '#ffd34e', '#fff', '#3aa0e8'], { g: 420, r: 6, m: 1.3 }); f.text(x, y - 60, 'Checkpoint!', '#ffd34e', 30); break;
      case 'reflect': f.impact(x, y, 60, '#ff9a2e'); f.text(x, y - 20, 'Batted!', '#ffb347'); f.burst('star', x, y, 6, 200, ['#ffb347'], { r: 8, m: 0.3 }); break;
      case 'slam': f.bump(20); f.add('wave', x, y - 2, { r: 260, c: '#fffbf2', m: 0.5 }); f.add('wave', x, y - 2, { r: 170, c: '#ffd98a', m: 0.4 }); f.burst('chip', x, y - 6, 12, 420, ['#a5869b', '#77769c'], { g: 1200, r: 7, m: 0.7 }); for (let i = -4; i <= 4; i++) f.add('puff', x + i * 22, y - 6, { vx: i * 60, vy: -40, r: 17, m: 0.6, c: '#fffbf2' }); break;
      case 'rage1': case 'rage2': f.bump(24); f.blink('#c77dff', 0.6); f.text(x, y - 60, e.k === 'rage1' ? 'NOW I AM CROSS!' : 'RIBBIT OF DOOM!', '#c8f08a', 38); break;
      case 'doom': f.bump(20); f.blink('#c77dff', 0.5); f.text(x, y - 60, 'FULL MOON POWER!', '#e4c8ff', 40); break;
      case 'doomblast': f.blink('#e4c8ff', 1); f.bump(34); f.add('ring', x, y, { r: 620, c: '#c77dff', m: 0.8 }); f.add('ring', x, y, { r: 380, c: '#fff', m: 0.6 }); f.burst('star', x, y, 34, 620, ['#c77dff', '#fff', '#8edb4a'], { r: 13, m: 1 }); break;
      case 'nibble': f.text(x + (Math.random() - 0.5) * 160, y - 40, ['Chomp!', 'Hiss!', 'Woof!', 'Scratch!'][Math.floor(Math.random() * 4)], '#ffd34e', 26); f.burst('star', x, y, 5, 200, ['#fff', '#ffd34e'], { r: 8, m: 0.4 }); break;
      case 'plates': f.text(x, y - 230, 'Stand on both plates!', '#bdeeff', 34); break; case 'blastcharge': f.text(x, y, 'Hold on...', '#bdeeff', 28); break;
      case 'friendblast': f.add('glow', x, y - 40, { r: 420, c: '#8fd6ff', m: 0.9 }); f.burst('streak', x, y - 40, 34, 1100, ['#bdeeff', '#fff'], { r: 6, m: 0.6 }); f.blink('#e4f8ff', 0.9); f.bump(26); f.text(x, y - 130, 'HONK + BRRR!', '#bdeeff', 44); f.add('ring', x, y, { r: 330, c: '#bdeeff', m: 0.8 }); f.burst('feather', x, y - 60, 20, 330, ['#fff', '#bdeeff'], { g: 130, r: 10, m: 1.6 }); break;
      case 'shatter': f.impact(x, y, 120, '#8fd6ff'); f.burst('chip', x, y, 26, 460, ['#d4f3ff', '#fff'], { g: 800, r: 14, m: 0.9 }); f.bump(9); break; case 'pearlbreak': f.impact(x, y, 70, '#8fd6ff'); f.burst('chip', x, y, 14, 330, ['#e4f8ff', '#b3dcf2'], { g: 600, r: 9 }); f.text(x, y - 30, 'Smash!', '#e4f8ff', 26); f.bump(8); break;
      case 'bossko': f.add('glow', x, y, { r: 520, c: '#ffd34e', m: 1.4 }); f.burst('streak', x, y, 46, 1500, ['#ffe27a', '#fff', '#c77dff'], { r: 8, m: 0.9 }); f.add('ring', x, y, { r: 420, c: '#fff', m: 0.9 }); f.blink('#fff', 1); f.bump(30); f.burst('star', x, y, 40, 560, ['#ffd34e', '#fff', '#c77dff'], { g: 300, r: 15, m: 1.7 }); break; case 'bosspoof': f.burst('puff', x, y, 22, 300, ['#fffbf2', '#ffd9a8'], { r: 28, m: 0.9 }); break;
      case 'arena': f.bump(10); break; case 'arenaclear': f.text(x, y, 'All clear!', '#8fe388', 40); f.burst('conf', x, y, 40, 460, ['#ff8a1f', '#ffd34e', '#fff', '#8fe388'], { g: 420, r: 7, m: 1.7 }); break;
      case 'exit': f.add('glow', x, y - 50, { r: 380, c: '#ffe58a', m: 1.2 }); f.burst('streak', x, y - 50, 30, 1000, ['#fff', '#ffe27a'], { r: 6, m: 0.7 }); f.burst('conf', x, y, 60, 560, ['#ff8a1f', '#ffd34e', '#fff', '#3aa0e8', '#a583f0'], { g: 420, r: 7, m: 2 }); f.blink('#fff', 0.5); break; case 'spring': f.burst('star', x, y - 30, 6, 150, ['#ffb3cf'], { r: 7, m: 0.36 }); break; case 'ooze': f.bump(26); f.text(x + 200, y - 330, 'The ooze is rising! Climb!', '#c8f08a', 34); break;
    }
    void star; void this.beat;
  }
}
