import './styles.css';
import { HEROES, MAX_HP, other, type GameEvent, type Hero } from '../../shared/types.ts';
import { LEVEL_NAMES, getLevel } from '../../shared/levels/index.ts';
import { ROOM_CODE, type RoomView, type ServerMsg } from '../../shared/protocol.ts';
import { PRE_SCENE, SCENES } from '../../shared/story.ts';
import { bossOpen } from '../../shared/boss.ts';
import { Audio } from './audio.ts';
import { Game } from './game.ts';
import { Input, isTouch, keyText } from './input.ts';
import { Net } from './net.ts';
import { Stage } from './render/stage.ts';
import { View } from './render/view.ts';
import { drawHero } from './art/heroes.ts';
import { Pace } from './pace.ts';
import type { Anim } from './art/draw.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const canvas = $<HTMLCanvasElement>('#game'), ctx = canvas.getContext('2d')!, ui = $('#ui'), hud = $('#hud'), pad = $('#pad'), vig = $('#vig'), toastEl = $('#toast'), netEl = $('#net');
// The Workers and DOM type libraries disagree about <select>, so describe only what is used.
const levelSelect = () => document.querySelector('select[name=level]') as unknown as { value: string; querySelector(s: string): unknown } | null;
const NAME: Record<string, string> = { cian: 'Cian', sarah: 'Sarah', fredo: 'Fredo', gooise: 'Gooise', pengiu: 'Pengiu', cora: 'Cora', martin: 'Martin', bowie: 'Bowie', will: 'Will' };
const store = { get: (k: string) => { try { return localStorage.getItem('goose:' + k); } catch { return null; } }, set: (k: string, v: string | null) => { try { v === null ? localStorage.removeItem('goose:' + k) : localStorage.setItem('goose:' + k, v); } catch { /* private mode */ } } };
const svg = {
  heart: '<svg viewBox="0 0 26 24"><path d="M13 22C-6 8 5-3 13 6c8-9 19 2 0 16z" fill="#f0466a" stroke="#2b1b3d" stroke-width="2.6" stroke-linejoin="round"/></svg>',
  coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#ffc52e" stroke="#fffbf2" stroke-width="2"/></svg>',
  feather: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 22C2 10 10 2 20 2c1 9-4 16-12 16z" fill="#ffc52e" stroke="#fffbf2" stroke-width="2" stroke-linejoin="round"/></svg>',
  life: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="12" r="8" fill="#fff"/><path d="M16 9l7 3-7 3z" fill="#ff8a1f"/><circle cx="12" cy="10" r="1.8" fill="#2b1b3d"/></svg>',
  arrow: '<svg viewBox="0 0 24 24"><path d="M16 4L6 12l10 8z" fill="#2b1b3d"/></svg>', pause: '<svg viewBox="0 0 24 24" width="22"><path d="M7 4v16M17 4v16" stroke="#2b1b3d" stroke-width="5" stroke-linecap="round"/></svg>',
};
const ABILITY = {
  cian: { a: ['Oar swing', 'Strong and close up. Bats slime balls back.'], s: ['Oar charge', 'Dashes through cracked walls and heavy armour.'] },
  sarah: { a: ['Star slingshot', 'Hits from far away and wakes crystals.'], s: ['Star bridge', 'Draws a platform for you both, even in mid-air.'] },
} as const;

class App {
  audio = new Audio(); input = new Input(pad); net: Net | null = null; room: RoomView | null = null; game: Game | null = null; view: View | null = null; stage: Stage = new Stage('menu');
  local: 'menu' | 'join' = 'menu'; overlay: '' | 'settings' | 'help' | 'admin' = ''; joinErr = ''; busy = false; private key = ''; private t0 = performance.now(); private shown = { line: '', chars: 0 }; private portraits: HTMLCanvasElement[] = []; private hudKey = ''; private hudLive = ''; private pace = new Pace(); private faces = 0; private banner = 0; calm = matchMedia('(prefers-reduced-motion:reduce)').matches; private toastT = 0; private typeAcc = 0;
  admin = false; private adminAvailable = false; private adminErr = '';

  constructor() {
    const v = (k: string, d: number) => { const n = Number(store.get(k) ?? d); return Number.isFinite(n) ? n : d; };
    this.audio.music = v('music', 0.5); this.audio.effects = v('effects', 0.7); if (store.get('calm') !== null) this.calm = store.get('calm') === '1';
    for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => this.audio.unlock());
    this.input.onPause = () => this.togglePause();
    addEventListener('keydown', (e) => { if (this.room?.stage === 'scene' && !this.overlay && !e.repeat && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ') && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); this.next(); } });
    addEventListener('keydown', (e) => { const k = { KeyF: 'fly', KeyG: 'god', KeyN: 'skip-level' }[e.code]; if (k && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target instanceof HTMLInputElement) && this.powersOn()) { e.preventDefault(); void this.act(k); } });
    hud.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]'); if (b) { this.audio.play('click'); b.blur(); void this.act(b.dataset.do!); } });
    void this.whoami();
    document.addEventListener('visibilitychange', () => { this.audio.mute(document.hidden); if (document.hidden) { this.input.clear(); if (this.room?.stage === 'level' && !this.room.paused) this.net?.send({ t: 'pause', why: 'away' }); } });
    ui.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]'); if (b && !(b as HTMLButtonElement).disabled) { this.audio.play(b.dataset.do === 'back' ? 'back' : 'click'); void this.act(b.dataset.do!, b.dataset.v); } });
    ui.addEventListener('submit', (e) => { const f = e.target as HTMLFormElement; if (f.dataset.join !== undefined) { e.preventDefault(); void this.join((f.elements.namedItem('code') as HTMLInputElement).value); } if (f.dataset.admin !== undefined) { e.preventDefault(); void this.setAdmin(true, (f.elements.namedItem('admin') as HTMLInputElement).value); } });
    ui.addEventListener('input', (e) => { const i = e.target as HTMLInputElement; if (i.name === 'code') i.value = i.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (i.name === 'music' || i.name === 'effects') { this.audio[i.name] = Number(i.value); store.set(i.name, i.value); this.audio.volumes(); if (i.name === 'effects') this.audio.play('coin'); } if (i.name === 'calm') { this.calm = i.checked; store.set('calm', i.checked ? '1' : '0'); } });
    pad.innerHTML = `<div class="l" data-btn="1">${svg.arrow}</div><div class="r" data-btn="2" ><svg viewBox="0 0 24 24"><path d="M8 4l10 8-10 8z" fill="#2b1b3d"/></svg></div><div class="d" data-btn="8"><svg viewBox="0 0 24 24"><path d="M4 8l8 10 8-10z" fill="#2b1b3d"/></svg></div><div class="a" data-btn="16"><span>Attack</span></div><div class="s" data-btn="32"><span>Special</span></div><div class="j" data-btn="4"><span>Jump</span></div><div class="e" data-btn="64"><svg viewBox="0 0 26 24"><path d="M13 22C-6 8 5-3 13 6c8-9 19 2 0 16z" fill="#f0466a"/></svg></div>`;
    const code = new URLSearchParams(location.search).get('room')?.toUpperCase(); if (code && ROOM_CODE.test(code)) void this.join(code);
    void document.fonts.load('20px Bagel'); void document.fonts.load('500 19px Fredoka');
    this.render(); requestAnimationFrame((t) => this.loop(t));
  }

  toast(m: string) { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(this.toastT); this.toastT = window.setTimeout(() => toastEl.classList.remove('show'), 2800); }

  // ------------------------------------------------------------ admin mode
  /** Only the server decides who is an admin. This just asks, so the right buttons are shown. */
  private async whoami() { try { const r = await fetch('/api/me'); if (!r.ok) return; const m = (await r.json()) as { admin: boolean; adminAvailable: boolean }; this.admin = m.admin; this.adminAvailable = m.adminAvailable; this.render(); } catch { /* the menu works without it */ } }
  private async setAdmin(on: boolean, passcode?: string) {
    if (this.busy) return; this.busy = true; this.adminErr = '';
    try {
      const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on, passcode }) });
      if (r.status === 401) { location.reload(); return; }
      const m = (await r.json()) as { admin?: boolean; error?: string };
      if (r.ok) { this.admin = !!m.admin; this.overlay = ''; this.toast(this.admin ? 'Admin mode is on. You can play alone now.' : 'Admin mode is off.'); } else this.adminErr = m.error ?? 'That did not work. Try again.';
    } catch { this.adminErr = 'Could not reach the server. Check your connection and try again.'; }
    this.busy = false; this.render(); if (this.adminErr) $<HTMLInputElement>('#admin')?.select();
  }
  private powersOn() { return !!this.room?.admin && this.room.stage === 'level' && !this.room.paused && !this.overlay; }
  private adminHtml() { return `<div class="scrim"><div class="sheet"><h2>Admin mode</h2><form data-admin class="col"><p>Play alone, fly, skip levels and never lose a heart.</p><label for="admin">Admin password</label><input class="pass-in" id="admin" name="admin" type="password" required autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="100"${this.adminErr ? ' aria-invalid="true" aria-describedby="admin-err"' : ''}>${this.adminErr ? `<div class="bad" id="admin-err" role="alert">${this.adminErr}</div>` : ''}<div class="row"><button class="go">Turn on</button><button type="button" class="quiet" data-do="back">Back</button></div></form></div></div>`; }
  private levelPicker(r: RoomView, label: string) { return `<label>${label} <select name="level">${Array.from({ length: r.unlocked }, (_, i) => i + 1).sort((a, b) => (r.admin ? a - b : b - a)).map((n) => `<option value="${n}"${r.admin && n === r.level ? ' selected' : ''}>Level ${n}: ${LEVEL_NAMES[n - 1]}</option>`).join('')}</select></label>`; }

  // ------------------------------------------------------------ rooms
  async create() {
    if (this.busy) return; this.busy = true; this.render();
    try { const r = await fetch('/api/rooms', { method: 'POST' }); if (r.status === 401) { location.reload(); return; } if (!r.ok) throw 0; this.connect(((await r.json()) as { code: string }).code); } catch { this.toast('Could not create a room. Check your connection and try again.'); }
    this.busy = false; this.render();
  }
  async join(raw: string) {
    const code = raw.trim().toUpperCase(); this.joinErr = '';
    if (!ROOM_CODE.test(code)) { this.local = 'join'; this.joinErr = 'Room codes are five letters or numbers, like GWK42.'; this.render(); return; }
    this.busy = true; this.render();
    try { const r = await fetch(`/api/rooms/${code}`); if (r.status === 401) { location.reload(); return; } const i = (await r.json()) as { exists: boolean; full?: boolean }; if (!i.exists) this.joinErr = `There is no room called ${code}. Check the code with your friend.`; else if (i.full && this.token(code, false) === null) this.joinErr = 'That room already has two players.'; else this.connect(code); } catch { this.joinErr = 'Could not reach the server. Check your connection and try again.'; }
    this.busy = false; if (this.joinErr) { this.local = 'join'; history.replaceState(null, '', '/'); } this.render();
  }
  /** One token per browser tab, so two tabs are two players. The last one is remembered for rejoining. */
  private token(code: string, make: boolean): string | null { const k = 'goose:seat:' + code; let t = sessionStorage.getItem(k); if (!t && make) { t = crypto.randomUUID(); sessionStorage.setItem(k, t); } return t; }
  connect(code: string) {
    this.net?.leave(); const token = this.token(code, true)!; this.net = new Net(code, token); store.set('last', JSON.stringify({ code, at: Date.now() })); history.replaceState(null, '', '/?room=' + code);
    this.net.onMsg = (m) => this.msg(m);
    this.net.onState = (s, why) => { netEl.hidden = s !== 'retry'; if (s === 'retry') netEl.textContent = 'Connection lost. Reconnecting...'; if (s === 'dead') { this.reset(); this.toast(why ?? 'Disconnected.'); } };
    this.net.connect();
  }
  reset() { this.net = null; this.room = null; this.game = null; this.view = null; this.local = 'menu'; this.overlay = ''; netEl.hidden = true; this.stage = new Stage('menu'); history.replaceState(null, '', '/'); this.render(); }
  get me(): Hero | null { return this.room?.seats[this.room.you]?.char ?? null; }

  private msg(m: ServerMsg) {
    if (m.t === 'toast') { this.toast(m.m); return; }
    if (m.t === 'snap') { this.ensureGame(); this.game?.snap(m); return; }
    if (m.t !== 'room') return;
    const was = this.room; this.room = m.r;
    if (m.r.stage === 'scene' && m.r.scene) { if (this.stage.id !== m.r.scene.id) { this.stage = this.newStage(m.r.scene.id); } this.stage.setLine(m.r.scene.line); }
    if (m.r.stage === 'victory' && this.stage.id !== 'victory') { this.stage = this.newStage('victory'); store.set('last', null); }
    if (m.r.stage === 'lobby') { this.game = null; this.view = null; if (this.stage.id !== 'menu') this.stage = new Stage('menu'); store.set('last', JSON.stringify({ code: m.r.code, at: Date.now() })); }
    if (m.r.stage === 'level') { this.ensureGame(); if (this.view && was && was.stage !== 'level') this.view.opened = 0; if (was && was.stage !== 'level' && this.game && this.game.epoch < 0) this.showBanner(); }
    if (m.r.paused && !was?.paused) toastEl.classList.remove('show');
    if (m.r.stage === 'gameover' && was?.stage !== 'gameover') this.audio.play('gameover');
    if (was?.stage === 'lobby' && m.r.stage === 'lobby') { const a = was.seats[m.r.you ? 0 : 1], b = m.r.seats[m.r.you ? 0 : 1]; if (!a?.online && b?.online) { this.audio.play('ready'); this.toast('Your partner is here!'); } if (b?.ready && !a?.ready) this.audio.play('ready'); }
    if (this.game) this.game.running = m.r.stage === 'level' && !m.r.paused;
    this.render();
  }
  /** The next level, painted bit by bit while its opening scene plays. */
  private soon: View | null = null; private soonT = 0;
  private newStage(id: string) { const s = new Stage(id); s.onSfx = (k) => this.audio.play(k); s.fx.calm = this.calm; return s; }
  private ensureGame() {
    const r = this.room, me = this.me; if (!r || !me || !this.net || !['level', 'results', 'gameover', 'scene'].includes(r.stage)) return;
    if (r.stage === 'scene' && !this.game) return;
    if (this.game && this.game.level === r.level && this.game.me === me) return;
    this.game = new Game(r.level, me, this.net, () => this.input.sample()); this.game.seat = r.you; this.view = this.soon?.l.id === r.level ? this.soon : new View(getLevel(r.level)); this.soon = null; this.game.onEvent = (e) => this.event(e); this.game.onFull = () => {}; this.game.running = r.stage === 'level' && !r.paused; this.hudKey = '';
  }
  private showBanner() { this.banner = performance.now(); if (isTouch() && innerHeight > innerWidth) this.toast('Turn your phone sideways for a bigger view.'); }

  private static SOUND: Record<string, string> = { charge: 'charge', emote: 'ready', whiff: 'swing', clank: 'clink', bosstell: 'tell', bosscharge: 'roar', bosshop: 'spring', bossko: 'roar', bosspoof: 'crack', rage1: 'roar', rage2: 'roar', doom: 'roar', doomblast: 'blast', nibble: 'hit', friendblast: 'blast', pearlbreak: 'shatter', blastcharge: 'power', plates: 'gate', rainstart: 'croak', spawn: 'poof', gameover: 'die', crumble: 'crumble' };
  private event(e: GameEvent) {
    const v = this.view, g = this.game; if (!v || !g) return; v.fx.calm = this.calm; if (e.k === 'hurt' && e.who !== g.me) e = { ...e, who: undefined }; v.react(e);
    const p = g.world.s.p[g.me], far = Math.hypot(e.x - p.x, e.y - p.y); if (far > 1500) return; const n = App.SOUND[e.k] ?? e.k; this.audio.play(n, e.who && e.who !== g.me ? 0.5 : Math.max(0.25, 1 - far / 1700)); if (e.k === 'friendblast') this.audio.play('honk'); if (e.k === 'checkpoint') this.audio.play('honk', 0.5);
  }
  private next() { const l = this.room?.scene && SCENES[this.room.scene.id].lines[this.room.scene.line]; if (l && this.shown.chars < l.text.length) { this.shown.chars = l.text.length; this.paintLine(); return; } this.net?.send({ t: 'next' }); this.audio.play('click'); }
  togglePause() { if (this.overlay) { this.overlay = ''; this.render(); return; } const r = this.room; if (r?.stage !== 'level') return; if (!r.paused) this.net?.send({ t: 'pause', why: 'menu' }); else if (r.paused.why === 'menu' || r.paused.why === 'away') this.net?.send({ t: 'resume' }); }

  private async act(a: string, v?: string) {
    const n = this.net;
    switch (a) {
      case 'create': await this.create(); break;
      case 'join': this.local = 'join'; this.joinErr = ''; this.render(); $<HTMLInputElement>('.code-in')?.focus(); break;
      case 'rejoin': if (v) await this.join(v); break;
      case 'back': this.local = 'menu'; this.overlay = ''; this.render(); break;
      case 'settings': case 'help': this.overlay = a; this.render(); break;
      case 'admin': this.overlay = 'admin'; this.adminErr = ''; this.render(); $<HTMLInputElement>('#admin')?.focus(); break;
      case 'adminoff': await this.setAdmin(false); break;
      case 'fly': case 'god': case 'skip-level': if (a === 'fly' && this.game && !this.game.world.s.p[this.game.me].fly) this.toast(keyText(isTouch() ? 'Flying! Hold {JUMP} to rise and the small arrow to sink. You can pass through walls.' : 'Flying! Hold {JUMP} to rise and S to sink. You can pass through walls.')); n?.send({ t: 'admin', do: a === 'skip-level' ? 'skip' : a }); break;
      case 'jump': n?.send({ t: 'admin', do: 'level', level: Number(levelSelect()?.value ?? 1) }); break;
      case 'full': if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen?.().catch(() => {}); break;
      case 'pick': n?.send({ t: 'pick', char: (v as Hero) || null }); break;
      case 'ready': n?.send({ t: 'ready', on: v === '1' }); break;
      case 'start': n?.send({ t: 'start', level: Number(levelSelect()?.value ?? 1) }); break;
      case 'copy': case 'copycode': { const text = a === 'copy' ? `${location.origin}/?room=${this.room!.code}` : this.room!.code; try { await navigator.clipboard.writeText(text); this.toast(a === 'copy' ? 'Invite link copied. Send it to your friend!' : 'Room code copied.'); } catch { this.toast(text); } break; }
      case 'leave': n?.leave(); store.set('last', null); this.reset(); break;
      case 'next': this.next(); break; case 'skip': n?.send({ t: 'skip' }); break;
      case 'cont': n?.send({ t: 'cont' }); break; case 'retry': n?.send({ t: 'retry' }); break; case 'lobby': n?.send({ t: 'lobby' }); break;
      case 'resume': n?.send({ t: 'resume' }); break; case 'warp': n?.send({ t: 'warp' }); break;
    }
  }

  // ------------------------------------------------------------ screens
  render() {
    const html = this.html(), pass = this.room?.stage === 'scene' && !this.overlay;
    ui.classList.toggle('pass', !!pass);
    if (html !== this.key) {
      this.key = html; const f = document.activeElement as HTMLElement | null, mark = f && ui.contains(f) ? f.dataset.do : null, val = ui.querySelector<HTMLInputElement>('.code-in')?.value, lv = levelSelect()?.value;
      ui.innerHTML = html; if (val) { const i = ui.querySelector<HTMLInputElement>('.code-in'); if (i) i.value = val; } if (lv) { const s = levelSelect(); if (s && s.querySelector(`option[value="${lv}"]`)) s.value = lv; } if (mark) ui.querySelector<HTMLElement>(`[data-do="${mark}"]`)?.focus();
      this.portraits = [...document.querySelectorAll<HTMLCanvasElement>('canvas[data-hero]')]; if (this.room?.stage === 'scene') this.paintLine();
    }
    const play = this.room?.stage === 'level'; hud.hidden = !play; this.input.enabled = !!play && !this.room?.paused && !this.overlay; pad.hidden = !(play && isTouch() && !this.room?.paused);
    if (this.room?.stage !== 'level') this.banner = 0;
  }
  private html(): string {
    if (this.overlay === 'settings') return this.settings(); if (this.overlay === 'help') return this.help(); if (this.overlay === 'admin') return this.adminHtml();
    const r = this.room; if (!r) return this.net ? `<div class="sheet"><h2>Joining room...</h2><button class="quiet" data-do="leave">Cancel</button></div>` : this.local === 'join' ? this.joinHtml() : this.menu();
    switch (r.stage) {
      case 'lobby': return this.me ? this.waiting(r) : this.select(r);
      case 'scene': return this.talk(r);
      case 'level': return r.paused ? this.pauseHtml(r) : '';
      case 'results': return this.resultsHtml(r);
      case 'gameover': return `<div class="scrim"><div class="sheet"><h2>Goose egg!</h2><p>You are out of lives, but Gooise and Pengiu still need you. Fredo is doing a victory dance and it is awful.</p><div class="row" style="margin-top:1.2rem"><button class="go" data-do="retry">Try again</button><button class="quiet" data-do="lobby">Back to the room</button></div><p style="margin-top:1rem;color:var(--mute)">You restart from the last checkpoint with five new lives.</p></div></div>`;
      case 'victory': return this.victory(r);
    }
  }
  private menu() {
    const last = (() => { try { const l = JSON.parse(store.get('last') ?? 'null'); return l && Date.now() - l.at < 6 * 864e5 && ROOM_CODE.test(l.code) ? (l.code as string) : null; } catch { return null; } })();
    return `<div class="title"><h1 class="logo"><small>Cian &amp; Sarah</small>The Great Goose Rescue</h1><div class="col">${last ? `<button class="rejoin" data-do="rejoin" data-v="${last}">Return to room ${last}</button>` : ''}<button class="go" data-do="create" ${this.busy ? 'disabled' : ''}>Create game</button><button data-do="join">Join game</button><div class="row"><button class="quiet" data-do="help">How to play</button><button class="quiet" data-do="settings">Settings</button><form method="post" action="/logout" style="display:contents"><button class="quiet">Log out</button></form></div>${this.admin ? `<div class="hint admin-on"><span>Admin mode is on</span><button class="quiet" data-do="adminoff">Turn off</button></div>` : this.adminAvailable ? `<div class="row"><button class="quiet" data-do="admin">Admin mode</button></div>` : ''}</div></div>`;
  }
  private joinHtml() { return `<div class="sheet"><h2>Join a game</h2><form data-join class="col"><label for="code">Type the five-character code your friend sent you.</label><input class="code-in" id="code" name="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="GWK42" required>${this.joinErr ? `<div class="bad" role="alert">${this.joinErr}</div>` : ''}<div class="row"><button class="go" ${this.busy ? 'disabled' : ''}>Join game</button><button type="button" class="quiet" data-do="back">Back</button></div></form></div>`; }
  private select(r: RoomView) {
    const mate = r.seats[r.you ? 0 : 1], card = (h: Hero) => { const taken = mate?.online && mate.char === h, A = ABILITY[h]; return `<button class="hero ${h}" data-do="pick" data-v="${h}" ${taken ? 'disabled' : ''}><canvas data-hero="${h}" data-anim="${taken ? 'idle' : 'wave'}"></canvas><span class="txt"><span class="big">${NAME[h]}</span>${taken ? '<span class="taken">Your partner picked this hero</span>' : ''}<dl><div><dt>${A.a[0]}</dt><dd>${A.a[1]}</dd></div><div><dt>${A.s[0]}</dt><dd>${A.s[1]}</dd></div></dl></span></button>`; };
    return `<div class="pick"><h2>Choose your hero</h2><div class="cards">${HEROES.map(card).join('')}</div><div class="row" style="justify-content:center"><span class="hint">Room ${r.code}. You need both heroes to finish the adventure.</span><button class="quiet" data-do="leave">Leave room</button></div></div>`;
  }
  private waiting(r: RoomView) {
    const seat = (i: 0 | 1) => { const s = r.seats[i], you = i === r.you, set = s?.ready || (you && r.admin && r.host === i); if (!s || (!s.online && !you)) return `<div class="seat empty"><span class="big">${s ? 'Reconnecting...' : 'Empty seat'}</span><p>${s ? 'Your partner dropped out. They can come back with the same code.' : 'Send your friend the code or the invite link.'}</p></div>`; return `<div class="seat ${s.char ?? ''}">${s.char ? `<canvas data-hero="${s.char}" data-anim="${s.ready ? 'cheer' : 'idle'}"></canvas><span class="big">${NAME[s.char]}</span>` : '<span class="big" style="margin:4rem 0">Choosing...</span>'}<span>${you ? 'You' : 'Your partner'}${r.host === i ? ', host' : ''}</span><span class="tag ${set ? 'on' : ''}">${set ? 'Ready!' : 'Not ready'}</span></div>`; };
    const me = r.seats[r.you]!, mate = r.seats[r.you ? 0 : 1], both = mate?.online ? (me.ready || r.admin) && mate.ready : r.admin, host = r.host === r.you;
    const why = !mate?.online && r.admin ? 'Admin mode: start on your own, or invite a friend. They can also join later.' : !mate?.online ? 'Waiting for a second player.' : !mate.char ? 'Your partner is choosing a hero.' : !me.ready && !(r.admin && host) ? 'Press Ready when you are set.' : !mate.ready ? 'Waiting for your partner to get ready.' : host ? 'Everyone is ready. Start when you like!' : 'Waiting for the host to start the game.';
    return `<div class="wait"><h2>Waiting room</h2><div class="invite"><span>Room code</span><b>${r.code}</b><button class="quiet" data-do="copycode">Copy code</button><button class="quiet" data-do="copy">Copy invite link</button></div><div class="seats">${seat(0)}${seat(1)}</div><p class="hint" role="status">${why}</p><div class="row">${host && r.unlocked > 1 ? this.levelPicker(r, 'Start from') : ''}${r.admin && host ? '' : `<button class="${me.ready ? '' : 'yes'}" data-do="ready" data-v="${me.ready ? 0 : 1}">${me.ready ? 'Not ready' : 'Ready'}</button>`}${host ? `<button class="go" data-do="start" ${both ? '' : 'disabled'}>Start game</button>` : ''}<button class="quiet" data-do="pick" data-v="">Change hero</button><button class="quiet" data-do="leave">Leave room</button></div></div>`;
  }
  private talk(r: RoomView) {
    const s = r.scene!, l = SCENES[s.id].lines[s.line]; if (!l) return ''; const mine = 1 << r.you, evil = l.who === 'fredo' && this.evilNow(s.id, s.line);
    const mate = r.seats[r.you ? 0 : 1]?.online;
    return `<div class="talk ${l.who === 'story' ? 'story' : ''}">${l.who === 'story' ? '' : `<span class="who ${evil ? 'evil' : l.who}">${evil ? 'The Toad King' : NAME[l.who]}</span>`}<div class="box"><div class="line" aria-live="polite" aria-label="${l.text.replace(/"/g, '&quot;')}"></div></div><div class="foot"><span style="background:var(--ink);color:var(--paper);border-radius:10px;padding:.15rem .7rem">${!mate && !r.solo ? 'Waiting for your partner to reconnect' : s.skips & mine ? 'Waiting for your partner to skip too' : s.votes & mine ? 'Waiting for your partner' : s.skips ? 'Your partner wants to skip' : `${s.line + 1} of ${SCENES[s.id].lines.length}`}</span><span class="row"><button class="quiet" data-do="skip" ${s.skips & mine ? 'disabled' : ''}>Skip scene</button><button class="go" data-do="next">Next</button></span></div></div>`;
  }
  private evilNow(id: string, line: number) { if (SCENES[id].cast.fredo?.evil) return true; const i = SCENES[id].lines.findIndex((l) => l.set?.fredo?.evil); return i >= 0 && line > i; }
  private paintLine() { const s = this.room?.scene; const el = ui.querySelector<HTMLElement>('.line'); if (!s || !el) return; const l = SCENES[s.id].lines[s.line]; if (l) el.textContent = l.text.slice(0, Math.floor(this.shown.chars)); }
  private pauseHtml(r: RoomView) {
    const p = r.paused!; if (p.why === 'countdown') return `<div class="scrim"><div class="sheet"><h2>Get ready!</h2><p>${r.solo ? 'Carrying on in a moment.' : 'Both players are back. Carrying on in a moment.'}</p></div></div>`;
    if (p.why === 'disconnect') return `<div class="scrim"><div class="sheet"><h2>Waiting for your partner</h2><p>They lost their connection. The game carries on as soon as they are back. They can also rejoin from any device with room code <strong>${r.code}</strong>.</p><div class="row" style="margin-top:1.1rem"><button class="quiet" data-do="lobby">Back to the room</button><button class="quiet" data-do="leave">Leave game</button></div></div></div>`;
    return `<div class="scrim"><div class="sheet"><h2>Paused</h2><p>${r.solo ? 'Take your time. Nothing moves until you carry on.' : p.by === r.you ? 'The game is paused for both of you.' : p.why === 'away' ? 'Your partner switched to another window.' : 'Your partner paused the game.'}</p><div class="col" style="margin-top:1.1rem"><button class="go" data-do="resume">Carry on</button><button data-do="warp">Go to last checkpoint</button>${r.admin ? `<div class="row admin-jump">${this.levelPicker(r, 'Level')}<button class="quiet" data-do="jump">Go to level</button></div>` : ''}<div class="row"><button class="quiet" data-do="help">How to play</button><button class="quiet" data-do="settings">Settings</button><button class="quiet" data-do="lobby">End level</button><button class="quiet" data-do="leave">Leave game</button></div></div></div></div>`;
  }
  private statRows(s: NonNullable<RoomView['results']>) { return `<div class="stats"><span></span>${HEROES.map((h) => `<span class="h">${NAME[h]}</span>`).join('')}<span>Coins</span><b>${s.coins.cian}</b><b>${s.coins.sarah}</b><span>Enemies bopped</span><b>${s.kos.cian}</b><b>${s.kos.sarah}</b></div>`; }
  private time(s: number) { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  private resultsHtml(r: RoomView) { const s = r.results; if (!s) return ''; const w = s.cont & (1 << r.you), pearl = ['The first Moon Pearl is yours!', 'Two pearls down, one to go!', 'All three Moon Pearls!', 'You escaped the tower!'][r.level - 1]; return `<div class="scrim"><div class="sheet"><h2>${pearl}</h2><div class="sum"><div><b>${s.score.toLocaleString('en')}</b>points</div><div><b>${s.golden} of ${s.goldenTotal}</b>golden feathers</div><div><b>${this.time(s.time)}</b>time</div></div>${this.statRows(s)}<button class="go" data-do="cont" ${w ? 'disabled' : ''}>${w ? 'Waiting for your partner' : `Next: ${LEVEL_NAMES[r.level]}`}</button></div></div>`; }
  private victory(r: RoomView) { const t = r.totals, g = t.golden.reduce((a, b) => a + b, 0); return `<div class="end"><h1 class="logo"><small>You did it!</small>Goose rescued</h1><div class="row"><div class="sheet" style="margin:0"><div class="sum" style="justify-content:center"><div><b>${t.score.toLocaleString('en')}</b>points</div><div><b>${g} of 15</b>golden feathers</div><div><b>${this.time(t.time)}</b>adventure time</div></div><p>${g >= 15 ? 'Every golden feather! Gooise would like them back, please.' : 'Gooise and Pengiu are home, and Fredo is on umbrella duty.'}</p></div><button class="go" data-do="lobby">Play again</button></div></div>`; }
  private settings() { return `<div class="scrim"><div class="sheet"><h2>Settings</h2><div class="col"><label class="set">Music <input type="range" name="music" min="0" max="1" step="0.05" value="${this.audio.music}"></label><label class="set">Sound effects <input type="range" name="effects" min="0" max="1" step="0.05" value="${this.audio.effects}"></label><label class="set">Less shake and flashing <input type="checkbox" name="calm" ${this.calm ? 'checked' : ''}></label><div class="row"><button class="go" data-do="back2">Done</button><button class="quiet" data-do="full">Full screen</button></div></div></div></div>`.replace('back2', 'back'); }
  private help() { const k = (s: string) => s.split(' ').map((x) => `<kbd>${x}</kbd>`).join(''); const rows = isTouch() ? [['Arrows', 'Run. The small arrow drops through thin platforms.'], ['Jump', 'Hold for a higher jump.'], ['Attack', 'Oar swing or star slingshot.'], ['Special', 'Oar charge or star bridge.'], ['Heart', 'Wave at your partner.']] : [['A D', 'Run, or use the arrow keys'], ['Space W', 'Jump. Hold for a higher jump'], ['J X', 'Attack: oar swing or star slingshot'], ['K Shift', 'Special: oar charge or star bridge'], ['S', 'Hold with jump to drop through thin platforms'], ['E', 'Wave at your partner'], ['Esc', 'Pause']]; return `<div class="scrim"><div class="sheet"><h2>How to play</h2><dl class="keys">${rows.map(([a, b]) => `<dt>${isTouch() ? `<kbd>${a}</kbd>` : k(a)}</dt><dd>${b}</dd>`).join('')}</dl><p>Cian breaks cracked walls and armour. Sarah wakes crystals and bridges big gaps. Coloured lights above a door match the plate or crystal that opens it. You share five lives, and every level hides three golden feathers.</p><button class="go" data-do="back" style="margin-top:1rem">Got it</button></div></div>`; }

  // ------------------------------------------------------------ HUD
  private drawHud() {
    const g = this.game, r = this.room; if (!g || !r) return; const s = g.world.s, l = g.world.level, boss = s.e[s.m.boss];
    const tip = boss ? this.bossTip(boss.k, boss.ph ?? 1, boss.st, bossOpen(boss), g.me, g.world.solo(g.me)) : '';
    const mine = s.p[g.me], flyOn = !!mine.fly, godOn = !!mine.god;
    const k = [s.p.cian.hp, s.p.sarah.hp, !!s.p.cian.dead, !!s.p.sarah.dead, s.m.lives, s.m.golden, l.id, !!boss, tip, flyOn, godOn, r.admin, s.p.cian.out, s.p.sarah.out, performance.now() - this.banner < 3700].join();
    vig.classList.toggle('low', mine.hp === 1 && !mine.dead && !godOn && !s.m.done);
    const live = [s.m.score, s.p.cian.coins + s.p.sarah.coins, boss?.hp].join(); if (k === this.hudKey && live !== this.hudLive) { this.hudLive = live; this.hudNumbers(); } if (k === this.hudKey) return; this.hudLive = live; const before = this.hudKey.split(','); this.hudKey = k;
    const pl = (h: Hero, i: number) => { const p = s.p[h]; if (p.out) return '<div></div>'; return `<div class="pl ${h} ${p.dead ? 'down' : ''}"><canvas data-hero="${h}" data-anim="face"></canvas><div><div class="nm">${NAME[h]}${h === g.me ? ' (you)' : ''}</div><div class="hearts" role="img" aria-label="${p.hp} of ${MAX_HP} hearts">${Array.from({ length: MAX_HP }, (_, n) => `<span class="${n < p.hp ? '' : 'off'} ${n === p.hp && Number(before[i]) > p.hp ? 'lost' : ''}">${svg.heart}</span>`).join('')}</div></div></div>`; };
    hud.innerHTML = `${pl('cian', 0)}<div class="mid"><span title="Lives">${svg.life}${s.m.lives}</span><span>Score <i class="n" id="n-score">${s.m.score.toLocaleString('en')}</i></span><span title="Coins">${svg.coin}<i class="n" id="n-coins">${s.p.cian.coins + s.p.sarah.coins}</i></span><span title="Golden feathers">${svg.feather}${s.m.golden}/3</span><span class="lv">Level ${l.id}: ${l.name}</span></div>${pl('sarah', 1)}${r.admin ? `<div class="powers"><button data-do="fly" aria-pressed="${flyOn}">Fly${isTouch() ? '' : ' <kbd>F</kbd>'}</button><button data-do="god" aria-pressed="${godOn}">Infinite health${isTouch() ? '' : ' <kbd>G</kbd>'}</button><button data-do="skip-level">Skip level${isTouch() ? '' : ' <kbd>N</kbd>'}</button></div>` : ''}<button id="pause-btn" aria-label="Pause">${svg.pause}</button>${boss ? `<div class="boss"><b>${boss.k === 'fredo' ? 'Fredo, the Toad King' : 'Old Clankshell'}</b><div class="bar"><i style="transform:scaleX(${Math.max(0, boss.hp / boss.mx!)})"></i>${boss.k === 'fredo' ? '<u style="left:33.3%"></u><u style="left:66.6%"></u>' : ''}</div>${tip ? `<span class="tip">${tip}</span>` : ''}</div>` : ''}${performance.now() - this.banner < 3700 ? `<div class="banner"><h2>${l.name}</h2><p>${l.tagline}</p></div>` : ''}`;
    hud.querySelector('#pause-btn')!.addEventListener('click', () => this.togglePause()); this.portraits = [...document.querySelectorAll<HTMLCanvasElement>('canvas[data-hero]')];
  }
  /** Score, coins and the boss's health change constantly, so they are updated without rebuilding the display. */
  private hudNumbers() {
    const s = this.game!.world.s, b = s.e[s.m.boss], put = (id: string, v: string) => { const e = document.getElementById(id); if (!e || e.textContent === v) return; e.textContent = v; if (!this.calm) e.animate([{ transform: 'scale(1.35)', color: '#ffd34e' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }); };
    put('n-score', s.m.score.toLocaleString('en')); put('n-coins', String(s.p.cian.coins + s.p.sarah.coins));
    const bar = hud.querySelector<HTMLElement>('.bar i'); if (bar && b) bar.style.transform = `scaleX(${Math.max(0, b.hp / b.mx!)})`;
  }
  private bossTip(k: string, ph: number, st: string, open: boolean, me: Hero, solo: boolean) {
    if (['ko', 'rage', 'fall', 'intro', 'rise'].includes(st)) return ''; if (st === 'doom') return 'Oh no...'; if (st === 'pinned') return 'Martin, Cora and Bowie have him! Finish it!'; if (open) return 'He is dazed. Hit him with everything!'; if (solo) return 'You are on your own, so every hit counts. Fly up and get him!';
    if (k === 'clank' || ph === 1) return keyText(me === 'cian' ? 'Charge him with {SPECIAL} to crack his armour!' : 'Dodge until Cian cracks the armour!');
    if (ph === 2) return me === 'sarah' ? 'Jump and shoot the orbiting pearls!' : 'Bat slime balls at the pearls and guard Sarah!'; return 'Each of you stand on a plate, at the same time!';
  }

  // ------------------------------------------------------------ frame loop
  private music(): string { const r = this.room; if (!r || r.stage === 'lobby') return 'menu'; if (r.stage === 'scene') return SCENES[r.scene!.id].music; if (r.stage === 'victory' || r.stage === 'results') return 'victory'; const g = this.game; if (!g) return 'menu'; const s = g.world.s; if (s.m.boss || s.m.arena || s.m.ooze > 0) return 'boss'; const t = getLevel(r.level).zones[0].theme; return t === 'throne' ? 'castle' : t; }
  private loop(now: number) {
    const dt = Math.min(0.1, Math.max(0, (now - this.t0) / 1000)); this.t0 = now; const t = now / 1000;
    if (!document.hidden) this.pace.frame(now); const dpr = Math.min(2, devicePixelRatio || 1) * this.pace.res, W = innerWidth, H = innerHeight; if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    let vh = H < 520 ? 540 : 640, vw = (vh * W) / H; if (vw < 640) { vw = 640; vh = (vw * H) / W; } if (vw > 1500) { vw = 1500; vh = (vw * H) / W; }
    ctx.setTransform(canvas.width / vw, 0, 0, canvas.height / vh, 0, 0); this.audio.setTrack(this.music());
    const r = this.room, world = r && ['level', 'results', 'gameover'].includes(r.stage) && this.game && this.view && this.game.epoch >= 0;
    if (world) { const g = this.game!, v = this.view!; g.frame(dt); v.vw = vw; v.vh = vh; v.draw(ctx, g, dt, t, !g.running); if (r!.stage === 'level') this.drawHud(); }
    else { this.stage.fx.calm = this.calm; this.stage.floor = r?.stage === 'scene' ? (H < 520 ? 0.56 : 0.66) : r?.stage === 'victory' ? 0.62 : 0.7; this.stage.draw(ctx, vw, vh, dt, t); }
    if (r?.stage === 'scene' && r.scene?.id === PRE_SCENE[r.level]) { if (this.soon?.l.id !== r.level) { this.soon = new View(getLevel(r.level)); this.soonT = t + 0.8; } if (t > this.soonT) this.soonT = this.soon!.prepare(canvas.width / vw, vw, vh) ? t + 0.07 : Infinity; }
    if (r?.stage === 'scene' && r.scene && !this.overlay) this.type(dt, r.scene);
    if (r?.stage !== 'level') vig.classList.remove('low');
    if (++this.faces % (world ? 4 : 1) === 0 || this.portraits.some((c) => !c.dataset.on)) for (const c of this.portraits) { this.portrait(c, t); c.dataset.on = '1'; }
    requestAnimationFrame((n) => this.loop(n));
  }
  private type(dt: number, s: NonNullable<RoomView['scene']>) { const l = SCENES[s.id].lines[s.line], k = s.id + s.line; if (!l) return; if (this.shown.line !== k) { this.shown = { line: k, chars: 0 }; this.typeAcc = 0; } if (this.shown.chars >= l.text.length) return; this.shown.chars = Math.min(l.text.length, this.shown.chars + dt * 38); this.typeAcc += dt; if (this.typeAcc > 0.075) { this.typeAcc = 0; this.audio.blip(l.who === 'fredo' && this.evilNow(s.id, s.line) ? 'evil' : l.who); } this.paintLine(); }
  private portrait(c: HTMLCanvasElement, t: number) {
    const w = c.clientWidth, h = c.clientHeight; if (!w) return; const d = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const q = c.getContext('2d')!; q.setTransform(d, 0, 0, d, 0, 0); q.clearRect(0, 0, w, h); const who = c.dataset.hero as Hero, face = c.dataset.anim === 'face';
    if (face) { const s = h / 56; q.translate(w / 2 - s, h * 0.5 + 62 * s); q.scale(s, s); drawHero(q, who, { t, anim: 'idle', mood: this.game?.world.s.p[who].dead ? 'dead' : this.game && this.game.world.s.p[who].hurt > 0 ? 'scared' : 'happy' }); }
    else { const s = Math.min(h / 132, w / 92); q.translate(w / 2 - 6 * s, h - 8 * s); q.scale(who === 'sarah' ? -s : s, s); if (c.closest('.hero')) q.scale(who === 'sarah' ? -1 : 1, 1); drawHero(q, who, { t: t + (who === 'sarah' ? 0.7 : 0), anim: c.dataset.anim as Anim }); }
  }
}
void other;
(window as unknown as { goose: App }).goose = new App();
