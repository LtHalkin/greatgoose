import { beforeEach, describe, expect, it } from 'vitest';
import { Pace } from '../../client/src/pace.ts';
import { R } from '../../client/src/art/sprites.ts';

/** Feeds frames whose length depends on the current quality. */
const run = (ms: (p: Pace) => number, frames = 1500) => { const p = new Pace(); let t = 1000; for (let i = 0; i < frames; i++) { t += ms(p); p.frame(t); } return p; };
beforeEach(() => { R.fx = 2; });

describe('automatic quality', () => {
  it('leaves a fast device alone', () => { expect(run(() => 16.7).step).toBe(0); expect(R.fx).toBe(2); });
  it('steps down until a slow device is smooth, then stops', () => { const p = run((q) => 34 * q.res * q.res * (R.fx === 2 ? 1 : 0.7)); expect(p.step).toBeGreaterThan(0); expect(p.step).toBeLessThan(4); });
  it('gives full quality back when the screen is just slow', () => { const p = run(() => 33.4); expect(p.step).toBe(0); expect(p.res).toBe(1); expect(R.fx).toBe(2); });
  it('ignores pauses and single hiccups', () => { let i = 0; expect(run(() => (++i % 200 === 0 ? 900 : i % 70 === 0 ? 90 : 16.7)).step).toBe(0); });
});
