/**
 * Plays the whole game through the real server, from the intro to the victory screen, with two
 * network players. Takes about eight minutes because the server runs in real time.
 */
import assert from 'node:assert/strict';
import { solve } from '../support/planner.ts';
import { startServer } from '../support/server.mjs';
import { begin, login, pair, skip } from '../support/player.mjs';

const logs = {}; for (const n of [1, 2, 3, 4, 5]) logs[n] = solve(n).log;
const srv = await startServer(8792);
try {
  const { cookie } = await login(srv), { a, b } = await pair(srv, cookie), scenes = new Set(); let sent = 0, epoch = -1;
  const feed = (p, shift) => () => {
    if (p.room.stage !== 'level') return; const log = logs[p.room.level], t = p.state.t;
    if (p.epoch !== p.sentEpoch) { p.sentEpoch = p.epoch; p.sentTo = t; }
    const to = Math.min(log.length, t + 34); if (to <= p.sentTo) return;
    p.send({ t: 'in', e: p.epoch, k: p.sentTo + 1, b: log.slice(p.sentTo, to).map((m) => (m >> shift) & 255) }); p.sentTo = to;
  };
  a.onSnap = feed(a, 0); b.onSnap = feed(b, 8);
  await begin(a, b);
  for (let level = 1; level <= 5; level++) {
    const from = Date.now();
    for (;;) {
      await a.until(`level ${level}`, (p) => p.room.stage !== 'level', 200000);
      if (a.room.stage === 'scene' && a.room.scene.id !== 'ending') { scenes.add(a.room.scene.id); await skip(a, b); continue; }
      break;
    }
    assert.notEqual(a.room.stage, 'gameover', `level ${level} ended in game over at tick ${a.state.t}`);
    console.log(`  ok    level ${level} finished on the server in ${((Date.now() - from) / 1000).toFixed(0)}s, score ${a.state.m.score}, lives ${a.state.m.lives}`);
    if (level < 5) { assert.equal(a.room.stage, 'results'); assert.ok(a.room.results.score > 0); a.send({ t: 'cont' }); b.send({ t: 'cont' }); await skip(a, b); await a.until('next level', (p) => p.room.level === level + 1 && p.room.stage === 'level'); }
  }
  assert.ok(scenes.has('betrayal') && scenes.has('bossintro') && scenes.has('rescue'), [...scenes].join());
  assert.equal(a.room.scene.id, 'ending'); await skip(a, b); await b.until('victory', (p) => p.room.stage === 'victory'); assert.ok(b.room.totals.score > 10000);
  a.send({ t: 'lobby' }); await b.until('lobby', (p) => p.room.stage === 'lobby' && p.room.unlocked === 5);
  console.log(`  ok    betrayal, boss, ending and victory reached; total score ${b.room.totals.score}; all levels unlocked`);
} catch (e) { console.log('  FAIL ', e.message); process.exitCode = 1; } finally { srv.stop(); }
process.exit();
