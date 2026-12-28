import { R } from './art/sprites.ts';

/** From best to lightest: [share of full resolution, effects level]. */
const STEPS: [number, 0 | 1 | 2][] = [[1, 2], [0.82, 2], [0.82, 1], [0.66, 1], [0.66, 0]];
/**
 * Watches how quickly frames really arrive and trades sharpness and effects for smoothness when a device
 * cannot keep up. A screen that simply refreshes slowly does not get faster, so that is noticed and undone.
 */
export class Pace {
  step = 0; res = 1; private last = 0; private sum = 0; private n = 0; private slow = 0; private tried: number[] = []; private done = false;
  frame(now: number) {
    const dt = now - this.last; this.last = now; if (this.done || dt <= 0 || dt > 250) return;
    this.sum += dt; if (++this.n < 45) return; const avg = this.sum / this.n; this.sum = 0; this.n = 0;
    if (avg < 21) { this.slow = 0; return; } if (++this.slow < 2) return; this.slow = 0;
    this.tried.push(avg); const first = this.tried[0];
    if (this.tried.length === 3 && avg > first * 0.93) { this.set(0); this.done = true; return; }
    if (this.step < STEPS.length - 1) this.set(this.step + 1); else this.done = true;
  }
  private set(n: number) { this.step = n; [this.res, R.fx] = STEPS[n] as [number, number]; }
}
