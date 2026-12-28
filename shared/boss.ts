import { FOREVER, HEROES, MAX_HP, type Enemy, type EnemyKind } from './types.ts';
import type { DamageSrc, World } from './world.ts';
import { PLAYER_H, PLAYER_HW, overlap } from './physics.ts';

export const isBoss = (k: EnemyKind) => k === 'clank' || k === 'fredo';

/** States in which a boss is stunned: it takes damage and does not hurt on touch. */
const OPEN = new Set(['flip', 'dizzy', 'frozen', 'pinned']);
const HARMLESS = new Set([...OPEN, 'fall', 'ko', 'rage', 'intro', 'doom']);
export const bossOpen = (e: Enemy) => OPEN.has(e.st);
export const bossTouch = (e: Enemy) => !HARMLESS.has(e.st);
export const TONGUE = 430;
/** With this much health left Fredo nearly wins, and Martin, Cora and Bowie arrive. */
export const RESCUE_HP = 25;

const go = (e: Enemy, st: string) => { e.st = st; e.tm = 0; };

/** Decides whether a hit gets through a boss's defences. Returns true if damage applies. */
export function bossDefend(w: World, id: string, e: Enemy, src: DamageSrc, solo = false): boolean {
  if (bossOpen(e)) return true;
  const top = e.y - 90;
  if (e.st === 'ko' || e.st === 'rage' || e.st === 'intro' || e.st === 'fall' || e.st === 'doom') return false;
  if (solo) return true; // one player cannot do both heroes' jobs, so every hit counts
  const cracks = src === 'charge' || src === 'reflect' || (e.k === 'clank' && src === 'oar');
  if (e.arm > 0 && cracks && (e.k === 'clank' || e.ph === 1)) {
    e.arm--; e.fl = 22;
    if (e.arm === 0) { w.ev('armor', e.x, top, id); go(e, e.k === 'clank' ? 'flip' : 'dizzy'); e.vx = 0; }
    else w.ev('clank', e.x, top, id);
  } else { if (src !== 'spark') e.fl = 14; w.ev('clink', e.x, top, id); }
  return false;
}

export function stepBoss(w: World, id: string, e: Enemy) {
  if (e.k === 'clank') stepClank(w, id, e); else stepFredo(w, id, e);
}

function bounds(w: World) { const a = w.arena(); return a ? { l: a.x0, r: a.x1, f: a.floor } : { l: e0, r: e1, f: 0 }; }
const e0 = -1e9, e1 = 1e9;

function stepClank(w: World, id: string, e: Enemy) {
  const b = bounds(w), near = w.nearest(e.x, e.y), hw = 62;
  if (e.hp <= 0 && e.st !== 'ko') { go(e, 'ko'); w.ev('bossko', e.x, e.y - 50, id); w.s.m.score += 2000; }
  switch (e.st) {
    case 'idle': e.arm = 3; if (e.tm > 60) go(e, 'walk'); break;
    case 'walk':
      if (near) e.f = near.x > e.x ? 1 : -1;
      e.vx = e.f * 1.5;
      if (e.tm > 80) { go(e, 'tell'); e.vx = 0; w.ev('bosstell', e.x, e.y - 60, id); }
      break;
    case 'tell': e.vx = 0; if (e.tm > (e.hp < 22 ? 30 : 42)) { go(e, 'charge'); w.ev('bosscharge', e.x, e.y, id); } break;
    case 'charge':
      e.vx = e.f * (e.hp < 22 ? 10 : 8.4);
      if (e.x + e.vx < b.l + hw || e.x + e.vx > b.r - hw) {
        e.vx = 0; go(e, 'bonk'); w.ev('slam', e.x + e.f * 50, e.y, id);
        for (const h of HEROES) if (w.alive(h)) w.shoot('ice', w.s.p[h].x, b.f - 560, 0, 0, 200);
        w.shoot('ice', b.l + 80 + w.rand() * (b.r - b.l - 160), b.f - 620, 0, 0, 200);
      }
      break;
    case 'bonk': e.vx = 0; if (e.tm > 55) go(e, 'walk'); break;
    case 'flip': e.vx = 0; if (e.tm > 270) { go(e, 'walk'); e.arm = 3; w.ev('bosstell', e.x, e.y - 60, id); } break;
    case 'ko': e.vx = 0; if (e.tm > 110) { delete w.s.e[id]; w.s.m.kills++; w.ev('bosspoof', e.x, e.y - 40, id); w.spawnDrop('heart', e.x, e.y - 40); w.spawnDrop('life', e.x + 50, e.y - 40); } break;
  }
  e.x = Math.max(b.l + hw, Math.min(b.r - hw, e.x + e.vx));
  e.y = b.f;
}

function stepFredo(w: World, id: string, e: Enemy) {
  const b = bounds(w), s = w.s, near = w.nearest(e.x, e.y), hw = 62;
  const phaseFloor = e.ph === 1 ? 100 : e.ph === 2 ? 50 : 0;
  const mouthY = e.y - 46;
  if (e.ph === 3 && !s.sig.pets && e.hp <= RESCUE_HP) {
    e.hp = RESCUE_HP; e.vx = 0; e.ch = 0;
    if (e.st !== 'doom' && !s.m.over) { go(e, 'doom'); s.s = {}; w.ev('doom', e.x, e.y - 120, id); for (const k in s.e) if (k !== id) delete s.e[k]; }
  }
  if (e.hp <= phaseFloor && e.st !== 'ko' && e.st !== 'rage') {
    e.hp = phaseFloor; e.vx = 0;
    if (e.ph === 3) { go(e, 'ko'); s.s = {}; w.ev('bossko', e.x, e.y - 70, id); s.m.score += 5000; for (const k in s.e) if (k !== id) delete s.e[k]; }
    else { go(e, 'rage'); w.ev('rage' + e.ph, e.x, e.y - 120, id); w.spawnDrop('heart', b.l + 200, b.f - 200); w.spawnDrop('heart', b.r - 200, b.f - 200); }
  }
  const face = () => { if (near) e.f = near.x > e.x ? 1 : -1; };
  const fast = e.ph === 3;
  const grounded = () => { if (e.y < b.f) { e.vy += 0.75; e.y = Math.min(b.f, e.y + e.vy); if (e.y === b.f) { e.vy = 0; return true; } } return false; };

  switch (e.st) {
    case 'intro': case 'idle':
      if (e.ph === 1 && e.arm <= 0) e.arm = 3;
      e.vx = 0; grounded(); face();
      if (e.tm > (e.n === 0 ? 70 : fast ? 34 : 48)) {
        const seq = fast ? ['crouch', 'tell', 'crouch', 'puff', 'rain'] : ['crouch', 'puff', 'crouch', 'tell'];
        const next = seq[e.n! % seq.length];
        go(e, next); e.n!++;
        if (next === 'tell' || next === 'puff') w.ev('bosstell', e.x, e.y - 90, id);
      }
      break;
    case 'crouch':
      face();
      if (e.tm > (fast ? 18 : 26)) { go(e, 'hop'); e.vy = -17; e.tx = near ? near.x : e.x; e.vx = Math.max(-9, Math.min(9, (e.tx - e.x) / 45)); w.ev('bosshop', e.x, e.y, id); }
      break;
    case 'hop':
      if (e.vy < 0) { e.vy += 0.75; e.y = Math.min(b.f - 0.01, e.y + e.vy); }
      else if (grounded()) {
        e.vx = 0; go(e, 'land'); w.ev('slam', e.x, e.y, id);
        const v = fast ? 6.4 : 5.2;
        w.shoot('wave', e.x - 70, b.f, -v, 0, 160); w.shoot('wave', e.x + 70, b.f, v, 0, 160);
      }
      break;
    case 'land': e.vx = 0; if (e.tm > 20) go(e, 'idle'); break;
    case 'tell': e.vx = 0; if (e.tm < 12) face(); if (e.tm > (fast ? 32 : 42)) { go(e, 'tongue'); w.ev('tongue', e.x, mouthY, id); } break;
    case 'tongue': {
      const reach = tongueReach(e.tm);
      const box = { x: e.f > 0 ? e.x + 40 : e.x - 40 - reach, y: mouthY - 14, w: reach, h: 30 };
      for (const h of HEROES) {
        const p = s.p[h];
        if (!p.dead && overlap(box, { x: p.x - PLAYER_HW, y: p.y - PLAYER_H, w: PLAYER_HW * 2, h: PLAYER_H })) w.hurt(h, e.f);
      }
      if (e.tm > 30) go(e, 'idle');
      break;
    }
    case 'puff': e.vx = 0; face(); if (e.tm > 30) go(e, 'spit'); break;
    case 'spit':
      if (e.tm % 14 === 2 && near) {
        const T = 58, k = Math.floor(e.tm / 14);
        w.shoot('ball', e.x + e.f * 40, e.y - 80, Math.max(-9, Math.min(9, (near.x + (k - 1) * 90 - e.x) / T)), (near.y - 20 - (e.y - 80)) / T - 0.15 * T, 240);
        w.ev('spit', e.x + e.f * 40, e.y - 80, id + k);
      }
      if (e.tm > (fast ? 58 : 44)) go(e, 'idle');
      break;
    case 'rain':
      e.vx = 0;
      if (e.ph === 2) hover(w, e, b);
      if (e.tm % (fast ? 11 : 14) === 1 && e.tm < 90) {
        const k = Math.floor(e.tm / 14);
        const x = near && k % 3 === 0 ? near.x : b.l + 40 + w.rand() * (b.r - b.l - 80);
        w.shoot('drop', x, b.f - 590, 0, 0.5, 220);
      }
      if (e.tm === 2) w.ev('rainstart', e.x, e.y - 100, id);
      if (e.tm > 110) go(e, e.ph === 2 ? 'hover' : 'idle');
      break;
    case 'dizzy': e.vx = 0; grounded(); if (e.tm > (e.ph === 2 ? 320 : 290)) { if (e.ph === 1) { e.arm = 3; go(e, 'crouch'); } else { e.pr = [3, 3, 3]; go(e, 'rise'); } w.ev('bosstell', e.x, e.y - 90, id); } break;
    case 'rage':
      grounded();
      if (e.tm > 120) {
        e.ph!++; e.n = 0;
        if (e.ph === 2) { e.pr = [3, 3, 3]; e.arm = 0; go(e, 'rise'); }
        else { e.pr = []; e.ch = 0; s.sig.p3 = FOREVER; w.ev('plates', (b.l + b.r) / 2, b.f, 'p3'); go(e, 'idle'); }
      }
      break;
    case 'rise': e.vx = 0; e.y += (b.f - 170 - e.y) * 0.05; if (e.tm > 70) go(e, 'hover'); break;
    case 'hover':
      hover(w, e, b); face();
      if (e.tm > 80) {
        const seq = ['volley', 'rain', 'call'];
        go(e, seq[e.n! % 3]); e.n!++;
      }
      break;
    case 'volley':
      hover(w, e, b); face();
      if (e.tm % 26 === 12 && near) { const T = 50; w.shoot('ball', e.x, e.y - 60, Math.max(-8, Math.min(8, (near.x - e.x) / T)), (near.y - 20 - (e.y - 60)) / T - 0.15 * T, 240); w.ev('spit', e.x, e.y - 60, id + e.tm); }
      if (e.tm > 90) go(e, 'hover');
      break;
    case 'call':
      hover(w, e, b);
      if (e.tm === 20) {
        const n = Object.keys(s.e).filter((k) => k.startsWith('fm')).length;
        if (n < 2) for (const x of [b.l + 90, b.r - 90]) { const k = 'fm' + s.n++; s.e[k] = w.makeEnemy('frog', x, b.f - 260); w.ev('spawn', x, b.f - 260, k); }
        w.ev('croak', e.x, e.y - 100, id);
      }
      if (e.tm > 60) go(e, 'hover');
      break;
    case 'fall': e.vx = 0; if (grounded() || e.y >= b.f) { go(e, 'dizzy'); w.ev('slam', e.x, e.y, id); } break;
    case 'frozen': e.vx = 0; grounded(); if (e.tm > 300) { go(e, 'crouch'); w.ev('shatter', e.x, e.y - 70, id); } break;
    case 'doom':
      e.vx = 0; grounded();
      // The full power of the moon: both heroes are knocked flat with one heart left.
      if (e.tm === 60) {
        w.ev('doomblast', e.x, e.y - 70, id);
        for (const h of HEROES) { const p = s.p[h]; if (!w.alive(h) || p.god) continue; p.hp = 1; p.sh = 0; p.egg = 0; p.fea = 0; p.sp = 0; p.inv = 200; p.hurt = 24; p.vx = p.x < e.x ? -7 : 7; p.vy = -9; p.ride = ''; p.g = 0; p.coy = 0; p.bo = 1; }
      }
      if (e.tm > 130 && !s.m.over) {
        s.sig.pets = FOREVER; s.m.scene = 'rescue'; go(e, 'pinned'); w.ev('rescue', e.x, e.y - 120, id);
        for (const h of HEROES) if (w.alive(h)) { s.p[h].hp = MAX_HP; s.p[h].inv = 0; }
      }
      break;
    // The pets hold him down and nibble, so the fight always ends even if nobody swings.
    case 'pinned': e.vx = 0; grounded(); if (e.tm % 36 === 0) { e.hp--; w.ev('nibble', e.x, e.y - 90, id + e.tm); } break;
    case 'ko': grounded(); if (e.tm === 170) { s.m.done = s.t; } break;
  }
  // Phase 2: with every pearl gone his flying lily drops.
  if (e.ph === 2 && ['hover', 'rain', 'volley', 'call', 'rise'].includes(e.st) && e.pr!.length && e.pr!.every((v) => v <= 0)) { e.vy = 0; go(e, 'fall'); w.ev('armor', e.x, e.y - 80, id); }
  // Phase 3: both heroes hold their plates to fire the friendship blast.
  if (e.ph === 3 && !['frozen', 'ko', 'rage', 'doom', 'pinned'].includes(e.st)) {
    if (w.on('honk') && w.on('frost')) {
      e.ch!++;
      if (e.ch === 1) w.ev('blastcharge', (b.l + b.r) / 2, b.f - 300, id);
      if (e.ch! >= 55) { e.ch = 0; e.vx = 0; go(e, 'frozen'); w.ev('friendblast', e.x, e.y - 70, id); for (const k in s.s) if (s.s[k].k !== 'spark') delete s.s[k]; }
    } else if (e.ch! > 0) e.ch = Math.max(0, e.ch! - 2);
  }
  e.x = Math.max(b.l + hw + 10, Math.min(b.r - hw - 10, e.x + (e.st === 'hop' ? e.vx : 0)));
}

function hover(w: World, e: Enemy, b: { l: number; r: number; f: number }) {
  const c = (b.l + b.r) / 2, want = c + Math.sin(w.s.t / 85) * ((b.r - b.l) / 2 - 220);
  e.x += Math.max(-3, Math.min(3, want - e.x));
  e.y += (b.f - 170 + Math.sin(w.s.t / 34) * 16 - e.y) * 0.08;
}

export function tongueReach(tm: number) { return tm < 9 ? (TONGUE * tm) / 9 : tm < 21 ? TONGUE : Math.max(0, (TONGUE * (30 - tm)) / 9); }
