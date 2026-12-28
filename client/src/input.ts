import { BTN } from '../../shared/types.ts';

const KEYS: Record<string, number> = {
  KeyA: BTN.L, ArrowLeft: BTN.L, KeyD: BTN.R, ArrowRight: BTN.R, KeyW: BTN.J, ArrowUp: BTN.J, Space: BTN.J, KeyS: BTN.D, ArrowDown: BTN.D,
  KeyJ: BTN.A, KeyX: BTN.A, KeyK: BTN.S, KeyC: BTN.S, ShiftLeft: BTN.S, ShiftRight: BTN.S, KeyE: BTN.E,
};
export const isTouch = () => matchMedia('(pointer: coarse)').matches || document.documentElement.classList.contains('touch');
export const keyText = (s: string) => {
  const t: Record<string, string> = isTouch() ? { MOVE: 'the arrows', JUMP: 'Jump', ATTACK: 'Attack', SPECIAL: 'Special' } : { MOVE: 'A and D', JUMP: 'Space', ATTACK: 'J', SPECIAL: 'K' };
  return s.replace(/\{(\w+)\}/g, (_, k) => t[k] ?? k);
};

/** Keyboard plus on-screen buttons, merged into one bitmask. */
export class Input {
  private down = new Set<string>(); private touch = new Map<number, number>(); private latch = 0;
  enabled = false; onPause: () => void = () => {};
  constructor(pad: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { this.onPause(); return; }
      if (!this.enabled || e.metaKey || e.ctrlKey || e.altKey) return;
      const b = KEYS[e.code]; if (b) { e.preventDefault(); if (!e.repeat) { this.down.add(e.code); this.latch |= b; } }
    });
    addEventListener('keyup', (e) => { this.down.delete(e.code); });
    addEventListener('blur', () => this.clear());
    const hit = (e: PointerEvent) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-btn]'); return el && pad.contains(el) ? Number(el.dataset.btn) : 0; };
    const show = () => { let m = 0; for (const b of this.touch.values()) m |= b; pad.querySelectorAll<HTMLElement>('[data-btn]').forEach((el) => el.classList.toggle('on', (m & Number(el.dataset.btn)) !== 0)); };
    pad.addEventListener('pointerdown', (e) => { const b = hit(e); if (!b) return; e.preventDefault(); this.touch.set(e.pointerId, b); this.latch |= b; show(); });
    addEventListener('pointermove', (e) => { const old = this.touch.get(e.pointerId); if (old === undefined) return; const b = hit(e); if (b && b !== old) { this.touch.set(e.pointerId, b); this.latch |= b; show(); } });
    for (const ev of ['pointerup', 'pointercancel'] as const) addEventListener(ev, (e) => { if (this.touch.delete(e.pointerId)) show(); });
    pad.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.documentElement.classList.add('touch'); });
  }
  clear() { this.down.clear(); this.touch.clear(); this.latch = 0; }
  /** Taps shorter than one tick still register because presses are latched until sampled. */
  sample(): number { if (!this.enabled) { this.latch = 0; return 0; } let m = this.latch; this.latch = 0; for (const k of this.down) m |= KEYS[k]; for (const b of this.touch.values()) m |= b; if ((m & 3) === 3) m &= ~3; return m; }
}
