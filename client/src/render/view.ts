import { FOREVER, HEROES, T_SOLID, TILE, other, type Enemy, type GameEvent, type Hero, type LevelDef, type Player, type ThemeName } from '../../../shared/types.ts';
import { ENEMY, pearlPos } from '../../../shared/world.ts';
import { tongueReach } from '../../../shared/boss.ts';
import { drawHero } from '../art/heroes.ts';
import { drawFredo, drawGoose, drawPenguin } from '../art/friends.ts';
import { drawBossFredo, drawClank, drawFoe } from '../art/foes.ts';
import { INK, ell, line, poly, rr, shape, star, type Anim, type Ctx } from '../art/draw.ts';
import type { Game } from '../game.ts';
import { keyText } from '../input.ts';
import { drawBackground } from './background.ts';
import { Fx } from './fx.ts';
import { drawPet } from '../art/pets.ts';
import { chColor, drawBridge, drawCheckpoint, drawCrack, drawCrumble, drawCrystal, drawDeco, drawExit, drawGate, drawItem, drawMover, drawPearl, drawPlate, drawPower, drawShot, drawSpring } from './props.ts';
import { THEMES, hash } from './theme.ts';
import { TileLayer } from './tiles.ts';

const HERO_SCALE = 0.86;

export class View {
  fx = new Fx(); cam = { x: 0, y: 0 }; private tiles: TileLayer; private pits: [number, number][] = []; private run: Record<string, number> = { cian: 0, sarah: 0 }; private reveal: number[]; private ready = false; private bubble: Record<string, number> = {};
  l: LevelDef; vw = 1138; vh = 640; private beat = 0;
  constructor(l: LevelDef, res: number) {
    this.l = l; this.tiles = new TileLayer(l, res); this.reveal = l.secrets.map(() => 1);
    const row = Math.min(l.h - 1, Math.floor(l.liquid / TILE)); let a = -1;
    for (let x = 0; x <= l.w; x++) { const open = x < l.w && l.grid[row * l.w + x] !== T_SOLID; if (open && a < 0) a = x; if (!open && a >= 0) { this.pits.push([a * TILE, x * TILE]); a = -1; } }
    if (l.liquid >= l.h * TILE) this.pits = [];
  }
  resetCamera() { this.ready = false; }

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
    const sh = this.fx.shake, cx = this.cam.x + (Math.random() - 0.5) * sh, cy = this.cam.y + (Math.random() - 0.5) * sh, vw = this.vw, vh = this.vh;
    const vis = (x: number, m = 150) => x > cx - m && x < cx + vw + m;
    // background, cross-fading between zones
    const mid = cx + vw / 2, bg = T(mid); drawBackground(c, bg, cx, cy, vw, vh, l.h * TILE);
    for (const z of l.zones.slice(1)) { const d = (mid - z.x) / 380; if (d > -1 && d < 0) drawBackground(c, z.theme, cx, cy, vw, vh, l.h * TILE, 1 + d); }
    c.save(); c.translate(-cx, -cy);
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
    for (const i of l.items) if (!s.got[i.id] && vis(i.x, 40)) drawItem(c, i.k, i.x, i.y, time);
    for (const k in s.dr) { const d = s.dr[k]; if (d.l < 180 && Math.floor(d.l / 8) % 2) continue; c.save(); c.translate(d.x, d.y - 20); drawPower(c, d.k, time); c.restore(); }
    for (const k in s.b) { const b = s.b[k]; drawBridge(c, b.x, b.y, b.l, time); }
    for (const n of l.npcs) if (vis(n.x) && !(n.until && s.th[n.until])) this.npc(c, g, n, time, T(n.x));
    for (const d of l.decos) if (d.k.startsWith('cage') && vis(d.x)) this.cage(c, d.x, (ar ?? l.arenas[0]).floor - 470, d.k === 'cageG', time, s.e[s.m.boss]);
    for (const k in s.e) { const e = s.e[k]; if (vis(e.x, 260)) this.enemy(c, g, k, e, time); }
    for (const h of [other(g.me), g.me]) this.hero(c, g, h, s.p[h], time, freeze ? 0 : dt);
    for (const k in s.s) { const v = g.pos(k, s.s[k]); drawShot(c, { ...s.s[k], x: v.x, y: v.y }, time); }
    // false walls fade out when you step inside
    l.secrets.forEach((r, i) => { const p = s.p[g.me], inside = p.x > r.x - 8 && p.x < r.x + r.w + 8 && p.y > r.y && p.y <= r.y + r.h + 4; this.reveal[i] += ((inside ? 0 : 1) - this.reveal[i]) * Math.min(1, dt * 9); if (this.reveal[i] > 0.02 && vis(r.x, r.w + 60)) this.cover(c, r, this.reveal[i]); });
    this.fx.draw(c);
    this.liquids(c, s.m.ooze, cx, cy, vw, vh, time);
    this.bubbles(c, g, dt);
    this.offscreen(c, g, cx, cy, vw, vh, time);
    c.restore();
    this.weather(c, bg, vw, vh, time, cx);
    const boss = s.e[s.m.boss]; if (boss?.st === 'rage' || boss?.st === 'ko' || boss?.st === 'doom') { c.fillStyle = `rgba(60,10,70,${0.22 + Math.sin(time * 9) * 0.06})`; c.fillRect(0, 0, vw, vh); }
    if (this.fx.flash > 0) { c.globalAlpha = Math.min(0.85, this.fx.flash); c.fillStyle = this.fx.flashCol; c.fillRect(0, 0, vw, vh); c.globalAlpha = 1; }
  }

  private interior(c: Ctx, x0: number, x1: number, cy: number, vh: number, time: number) {
    if (x1 < this.cam.x || x0 > this.cam.x + this.vw) return; const bot = 56 * TILE; const y0 = Math.max(0, cy), y1 = Math.min(bot, cy + vh); if (y1 <= y0) return;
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
    if (p.egg > 0) { c.save(); c.shadowColor = '#ffd34e'; c.shadowBlur = 34; c.globalAlpha *= 0.55; c.fillStyle = '#ffe58a'; c.beginPath(); c.ellipse(0, -36, 38, 50, 0, 0, 7); c.fill(); c.restore(); }
    c.save(); c.scale(p.f * HERO_SCALE, HERO_SCALE); drawHero(c, h, { t: t + (h === 'cian' ? 0 : 0.7), anim, at, run: this.run[h], mood: s.m.done ? 'laugh' : undefined }); c.restore();
    if (p.fea > 0 || p.fly) { c.globalAlpha = !p.fly && p.fea < 180 && Math.floor(p.fea / 8) % 2 ? 0.3 : 1; for (const d of [-1, 1]) { const w = Math.sin(t * (p.g ? 4 : 20)) * 0.4; c.save(); c.translate(d * 13, -8); c.scale(d, 1); c.rotate(-0.5 + w); shape(c, '#fff', (q) => { q.moveTo(0, 0); q.quadraticCurveTo(9, -15, 24, -12); q.quadraticCurveTo(19, -5, 21, -1); q.quadraticCurveTo(9, 4, 0, 0); q.closePath(); }, 2); c.restore(); } c.globalAlpha = 1; }
    if (p.sh) { c.globalAlpha = 0.28; c.fillStyle = '#9fe4ff'; c.beginPath(); c.ellipse(0, -36, 41, 48, 0, 0, 7); c.fill(); c.globalAlpha = 0.9; c.lineWidth = 3; c.strokeStyle = '#e8faff'; c.stroke(); c.beginPath(); c.ellipse(-13, -58, 11, 6, -0.7, 0, 7); c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1; }
    if (h === 'cian' && p.atk > 2 && p.atk < 12 && !p.dead) { const q = 1 - (p.atk - 2) / 10; c.globalAlpha = (1 - q) * 0.8; c.beginPath(); c.arc(p.f * 14, -32, 60, p.f > 0 ? -1.5 + q : Math.PI + 1.5 - q, p.f > 0 ? -1.2 + q * 2.3 : Math.PI + 1.2 - q * 2.3, p.f < 0); c.lineWidth = 16; c.lineCap = 'round'; c.strokeStyle = '#fff6df'; c.stroke(); c.globalAlpha = 1; }
    if (p.emo > 0 && !p.dead) { const q = Math.min(1, (80 - p.emo) / 8); c.save(); c.translate(0, -98); c.scale(q, q); shape(c, '#fffbf2', (z) => { rr(z, -27, -40, 54, 38, 14); }, 3); shape(c, '#fffbf2', (z) => poly(z, [[-6, -4], [6, -4], [0, 6]]), 0); c.translate(0, -21); shape(c, '#f0466a', (z) => { z.moveTo(0, 12); z.bezierCurveTo(-20, -2, -12, -15, 0, -7); z.bezierCurveTo(12, -15, 20, -2, 0, 12); z.closePath(); }, 2.4); c.restore(); }
    if (h === g.me && !p.dead && !s.m.done) { const b = Math.sin(t * 4) * 2.4; shape(c, h === 'cian' ? '#ff5b50' : '#a583f0', (q) => poly(q, [[-8, -101 + b], [8, -101 + b], [0, -91 + b]]), 2.6); }
    c.restore();
  }
  private liquids(c: Ctx, ooze: number, cx: number, cy: number, vw: number, vh: number, t: number) {
    const wave = (x0: number, x1: number, y: number, cols: [string, string], bubble: boolean) => {
      x0 = Math.max(x0, cx - 20); x1 = Math.min(x1, cx + vw + 20); if (x1 <= x0 || y > cy + vh) return; const bot = Math.max(y + 60, cy + vh + 40);
      const p = (o: number) => { c.beginPath(); c.moveTo(x0, bot); for (let x = x0; x <= x1; x += 12) c.lineTo(x, y + o + Math.sin(x * 0.03 + t * 2.4) * 4 + Math.sin(x * 0.011 - t * 1.7) * 3); c.lineTo(x1, y + o); c.lineTo(x1, bot); c.closePath(); };
      const g = c.createLinearGradient(0, y, 0, y + 170); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]); c.globalAlpha = 0.9; p(0); c.fillStyle = g; c.fill(); c.globalAlpha = 1;
      c.beginPath(); for (let x = x0; x <= x1; x += 12) { const Y = y + Math.sin(x * 0.03 + t * 2.4) * 4 + Math.sin(x * 0.011 - t * 1.7) * 3; x === x0 ? c.moveTo(x, Y) : c.lineTo(x, Y); } c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke();
      if (bubble) for (let i = 0; i < 9; i++) { const q = (t * 0.5 + hash(i, 3)) % 1, X = x0 + hash(i, Math.floor(t * 0.5 + hash(i, 3))) * (x1 - x0); c.globalAlpha = 1 - q; c.strokeStyle = '#f2ffd0'; c.lineWidth = 2.6; c.beginPath(); c.arc(X, y + 26 - q * 30, 4 + q * 8, 0, 7); c.stroke(); c.globalAlpha = 1; }
    };
    for (const [a, b] of this.pits) { const th = this.tiles.theme(Math.floor(a / TILE)); wave(a, b, this.l.liquid, THEMES[th].liquid, th === 'throne'); }
    if (ooze > 0 && this.l.ooze) wave(this.l.ooze.x0, this.l.ooze.x1, ooze, ['#a6ee58', '#3f8f34'], true);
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
  private weather(c: Ctx, th: ThemeName, vw: number, vh: number, t: number, cx: number) {
    const W = (x: number) => (((x - cx * 0.6) % vw) + vw) % vw;
    if (th === 'snow') { c.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { c.globalAlpha = 0.5 + hash(i, 1) * 0.5; c.beginPath(); c.arc(W(hash(i, 2) * vw * 3 + Math.sin(t + i) * 24), (hash(i, 3) * vh + t * (34 + hash(i, 4) * 46)) % vh, 1.6 + hash(i, 5) * 3, 0, 7); c.fill(); } }
    else if (th === 'marsh') { for (let i = 0; i < 26; i++) { const x = W(hash(i, 2) * vw * 3 + Math.sin(t * 0.6 + i) * 60), y = vh * 0.25 + hash(i, 3) * vh * 0.65 + Math.sin(t * 0.9 + i * 2) * 30; c.globalAlpha = Math.max(0, Math.sin(t * 1.6 + i * 1.7)) * 0.9; c.fillStyle = 'rgba(214,255,120,.25)'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); c.fillStyle = '#eaffa0'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } }
    else if (th === 'forest') { for (let i = 0; i < 16; i++) { c.globalAlpha = 0.85; c.fillStyle = ['#ffb84d', '#e8683f', '#ffd34e'][i % 3]; c.save(); c.translate(W(hash(i, 2) * vw * 3 + Math.sin(t * 0.8 + i) * 60), (hash(i, 3) * vh + t * (24 + hash(i, 4) * 26)) % vh); c.rotate(t + i); c.beginPath(); c.ellipse(0, 0, 6, 3, 0, 0, 7); c.fill(); c.restore(); } }
    else if (th === 'castle') { c.strokeStyle = '#b9c4ec'; c.lineWidth = 1.6; c.globalAlpha = 0.32; c.beginPath(); for (let i = 0; i < 70; i++) { const x = W(hash(i, 2) * vw * 3 - t * 160), y = (hash(i, 3) * vh + t * 820) % vh; c.moveTo(x, y); c.lineTo(x - 5, y + 24); } c.stroke(); }
    else if (th === 'throne') { for (let i = 0; i < 24; i++) { const q = (hash(i, 3) + t * (0.05 + hash(i, 4) * 0.07)) % 1; c.globalAlpha = (1 - q) * 0.8; c.fillStyle = '#ffb347'; c.beginPath(); c.arc(W(hash(i, 2) * vw * 3 + Math.sin(t + i) * 30), vh * (1 - q), 2.4, 0, 7); c.fill(); } }
    c.globalAlpha = 1;
  }

  /** Turns simulation events into particles. Sounds are played by the caller. */
  react(e: GameEvent) {
    const f = this.fx, { x, y } = e;
    switch (e.k) {
      case 'jump': case 'land': for (const d of [-1, 1]) f.add('puff', x + d * 9, y - 3, { vx: d * 66, vy: -14, r: 8, m: 0.32, c: '#fffbf2' }); break;
      case 'djump': f.burst('feather', x, y, 5, 90, ['#fff'], { g: 170, r: 6, m: 0.7 }); break;
      case 'coin': f.burst('star', x, y, 5, 120, ['#ffe58a'], { r: 6, m: 0.36 }); break;
      case 'golden': f.burst('star', x, y, 18, 270, ['#ffd34e', '#fff3b0'], { r: 11, m: 0.9, g: 260 }); f.text(x, y - 34, 'Golden feather!', '#ffd34e', 28); f.add('ring', x, y, { r: 100, c: '#ffe27a', m: 0.6 }); break;
      case 'got_heart': f.text(x, y - 26, '+1 heart each', '#ff9db0'); break; case 'got_shield': f.text(x, y - 26, 'Shield!', '#9fe4ff'); break; case 'got_feather': f.text(x, y - 26, 'Feather boots!', '#ffffff'); break; case 'got_egg': f.text(x, y - 26, 'GOLDEN EGG!', '#ffd34e', 28); break; case 'life': f.text(x, y - 44, 'Extra life!', '#8fe388', 28); break;
      case 'spark': f.add('star', x, y, { r: 9, m: 0.14, c: '#fff3b0' }); break;
      case 'charge': for (let i = 0; i < 6; i++) f.add('puff', x - (e.n ?? 1) * i * 5, y - 6 - Math.random() * 30, { vx: -(e.n ?? 1) * 130, r: 9, m: 0.4, c: '#ffd9a8' }); f.bump(3); break;
      case 'bridge': f.burst('star', x, y, 12, 200, ['#ffe27a', '#fff'], { r: 8, m: 0.6 }); break;
      case 'hit': f.burst('star', x, y, 6, 200, ['#fff', '#ffe27a'], { r: 9, m: 0.3 }); if (e.n) f.text(x + (Math.random() - 0.5) * 40, y - 30, String(e.n), '#fff', 20); f.bump(3); break;
      case 'clink': case 'clank': f.burst('dot', x, y, 7, 230, ['#fff', '#c9cede'], { r: 4, m: 0.26 }); if (e.k === 'clank') { f.burst('chip', x, y, 5, 260, ['#c9cede', '#8d95ad'], { g: 800, r: 8 }); f.bump(7); } break;
      case 'whiff': f.add('ring', x, y, { r: 44, c: '#9ff2f4', m: 0.3 }); break;
      case 'armor': f.burst('chip', x, y, 14, 380, ['#c9cede', '#3bb3c4', '#ffd34e'], { g: 900, r: 10, m: 0.8 }); f.text(x, y - 60, 'Cracked!', '#ffd34e', 30); f.bump(10); break;
      case 'poof': f.burst('puff', x, y, 9, 170, ['#fffbf2', '#e6d4ff'], { r: 15, m: 0.46 }); f.burst('star', x, y, 5, 220, ['#ffe27a'], { r: 8 }); if (e.n) f.text(x, y - 20, `+${e.n}`, '#ffe58a', 20); break;
      case 'spawn': f.burst('puff', x, y, 7, 130, ['#c9a8ff', '#e6d4ff'], { r: 14 }); break;
      case 'hurt': f.burst('star', x, y, 7, 220, ['#ff6b8b', '#fff'], { r: 9, m: 0.4 }); f.bump(8); if (e.who) f.blink('#ff5b6e', 0.24); break;
      case 'shieldpop': f.add('ring', x, y, { r: 74, c: '#9fe4ff', m: 0.4 }); f.burst('dot', x, y, 12, 260, ['#9fe4ff', '#fff'], { r: 5 }); break;
      case 'die': f.burst('puff', x, y, 10, 160, ['#fff'], { r: 13 }); f.bump(12); break;
      case 'respawn': f.add('ring', x, y, { r: 90, c: '#fff3b0', m: 0.6 }); f.burst('star', x, y, 12, 220, ['#fff3b0', '#fff'], { r: 9, m: 0.7 }); break;
      case 'splash': f.burst('dot', x, y, 18, 330, ['#d8f6ff', '#7fd9ff'], { g: 900, r: 8, m: 0.7 }); break; case 'splat': f.burst('dot', x, y, 6, 170, ['#9adf4f', '#c8f08a'], { g: 500, r: 5, m: 0.36 }); break; case 'fizz': f.burst('dot', x, y, 4, 110, ['#fff3b0'], { r: 4, m: 0.22 }); break;
      case 'crack': f.burst('chip', x, y, 26, 520, ['#c4844f', '#8a5031', '#a9683f'], { g: 1100, r: 13, m: 1 }); f.burst('puff', x, y, 10, 200, ['#fffbf2'], { r: 20 }); f.bump(16); break;
      case 'crumbled': f.burst('chip', x, y, 6, 130, ['#c98d4e'], { g: 800, r: 7 }); break;
      case 'plate': case 'crystal': f.add('ring', x, y - 8, { r: 80, c: '#fff', m: 0.4 }); f.burst('star', x, y - 10, 8, 180, ['#fff3b0'], { r: 7 }); break; case 'gate': f.burst('puff', x, y, 6, 90, ['#e6d4ff'], { r: 11 }); f.bump(4); break;
      case 'checkpoint': f.burst('conf', x, y, 26, 330, ['#ff8a1f', '#ffd34e', '#fff', '#3aa0e8'], { g: 420, r: 6, m: 1.3 }); f.text(x, y - 60, 'Checkpoint!', '#ffd34e', 30); break;
      case 'reflect': f.text(x, y - 20, 'Batted!', '#ffb347'); f.burst('star', x, y, 6, 200, ['#ffb347'], { r: 8, m: 0.3 }); break;
      case 'slam': f.bump(20); for (let i = -4; i <= 4; i++) f.add('puff', x + i * 22, y - 6, { vx: i * 60, vy: -40, r: 17, m: 0.6, c: '#fffbf2' }); break;
      case 'rage1': case 'rage2': f.bump(24); f.blink('#c77dff', 0.6); f.text(x, y - 60, e.k === 'rage1' ? 'NOW I AM CROSS!' : 'RIBBIT OF DOOM!', '#c8f08a', 38); break;
      case 'doom': f.bump(20); f.blink('#c77dff', 0.5); f.text(x, y - 60, 'FULL MOON POWER!', '#e4c8ff', 40); break;
      case 'doomblast': f.blink('#e4c8ff', 1); f.bump(34); f.add('ring', x, y, { r: 620, c: '#c77dff', m: 0.8 }); f.add('ring', x, y, { r: 380, c: '#fff', m: 0.6 }); f.burst('star', x, y, 34, 620, ['#c77dff', '#fff', '#8edb4a'], { r: 13, m: 1 }); break;
      case 'nibble': f.text(x + (Math.random() - 0.5) * 160, y - 40, ['Chomp!', 'Hiss!', 'Woof!', 'Scratch!'][Math.floor(Math.random() * 4)], '#ffd34e', 26); f.burst('star', x, y, 5, 200, ['#fff', '#ffd34e'], { r: 8, m: 0.4 }); break;
      case 'plates': f.text(x, y - 230, 'Stand on both plates!', '#bdeeff', 34); break; case 'blastcharge': f.text(x, y, 'Hold on...', '#bdeeff', 28); break;
      case 'friendblast': f.blink('#e4f8ff', 0.9); f.bump(26); f.text(x, y - 130, 'HONK + BRRR!', '#bdeeff', 44); f.add('ring', x, y, { r: 330, c: '#bdeeff', m: 0.8 }); f.burst('feather', x, y - 60, 20, 330, ['#fff', '#bdeeff'], { g: 130, r: 10, m: 1.6 }); break;
      case 'shatter': f.burst('chip', x, y, 26, 460, ['#d4f3ff', '#fff'], { g: 800, r: 14, m: 0.9 }); f.bump(9); break; case 'pearlbreak': f.burst('chip', x, y, 14, 330, ['#e4f8ff', '#b3dcf2'], { g: 600, r: 9 }); f.text(x, y - 30, 'Smash!', '#e4f8ff', 26); f.bump(8); break;
      case 'bossko': f.blink('#fff', 1); f.bump(30); f.burst('star', x, y, 40, 560, ['#ffd34e', '#fff', '#c77dff'], { g: 300, r: 15, m: 1.7 }); break; case 'bosspoof': f.burst('puff', x, y, 22, 300, ['#fffbf2', '#ffd9a8'], { r: 28, m: 0.9 }); break;
      case 'arena': f.bump(10); break; case 'arenaclear': f.text(x, y, 'All clear!', '#8fe388', 40); f.burst('conf', x, y, 40, 460, ['#ff8a1f', '#ffd34e', '#fff', '#8fe388'], { g: 420, r: 7, m: 1.7 }); break;
      case 'exit': f.burst('conf', x, y, 60, 560, ['#ff8a1f', '#ffd34e', '#fff', '#3aa0e8', '#a583f0'], { g: 420, r: 7, m: 2 }); f.blink('#fff', 0.5); break; case 'spring': f.burst('star', x, y - 30, 6, 150, ['#ffb3cf'], { r: 7, m: 0.36 }); break; case 'ooze': f.bump(26); f.text(x + 200, y - 330, 'The ooze is rising! Climb!', '#c8f08a', 34); break;
    }
    void star; void this.beat;
  }
}
