/** Starts the real Worker locally with throwaway secrets, or points the tests at BASE_URL. */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function startServer(port) {
  if (process.env.BASE_URL) {
    if (!process.env.TEST_PASSCODE) throw new Error('Set TEST_PASSCODE when testing a deployed site.');
    return { base: process.env.BASE_URL.replace(/\/$/, ''), passcode: process.env.TEST_PASSCODE, admin: process.env.TEST_ADMIN_PASSCODE, remote: true, stop() {} };
  }
  const dir = mkdtempSync(join(tmpdir(), 'goose-test-')), passcode = 'test-' + randomBytes(6).toString('hex'), admin = 'admin-' + randomBytes(6).toString('hex');
  writeFileSync(join(dir, 'env'), `PASSCODE=${passcode}\nADMIN_PASSCODE=${admin}\nSESSION_SECRET=${randomBytes(24).toString('hex')}\n`);
  const p = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--inspector-port', '0', '--env-file', join(dir, 'env'), '--persist-to', join(dir, 'state'), '--log-level', 'warn'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let log = ''; p.stdout.on('data', (d) => (log += d)); p.stderr.on('data', (d) => (log += d));
  const base = `http://localhost:${port}`;
  for (let i = 0; ; i++) {
    try { if ((await fetch(base + '/login/icon.svg')).ok) break; } catch { /* not up yet */ }
    if (i > 120 || p.exitCode !== null) throw new Error('The dev server did not start:\n' + log);
    await new Promise((r) => setTimeout(r, 250));
  }
  return { base, passcode, admin, remote: false, stop() { try { process.kill(-p.pid, 'SIGTERM'); } catch { /* gone */ } rmSync(dir, { recursive: true, force: true }); } };
}

/** Small runner: independent cases run at the same time. */
export async function runCases(cases, { parallel = true } = {}) {
  let bad = 0;
  const one = async ([name, fn]) => { const t = Date.now(); try { await fn(); console.log(`  ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`); } catch (e) { bad++; console.log(`  FAIL  ${name}\n        ${String(e.stack ?? e).split('\n').slice(0, 5).join('\n        ')}`); } };
  if (parallel) await Promise.all(cases.map(one)); else for (const c of cases) await one(c);
  return bad;
}
