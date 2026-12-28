import { describe, expect, it } from 'vitest';
import { SESSION_SECONDS, checkPasscode, clearCookie, configured, createSession, readCookie, sameOrigin, sessionCookie, verifySession } from '../../worker/auth.ts';

const env = { PASSCODE: 'test-passcode', SESSION_SECRET: 'test-secret-test-secret' };

describe('passcode', () => {
  it('accepts only the right one', async () => {
    expect(await checkPasscode(env, 'test-passcode')).toBe(true);
    expect(await checkPasscode(env, ' test-passcode ')).toBe(true); // phones add spaces
    for (const bad of ['', 'Test-passcode', 'test-passcod', 'test-passcode2', 'x'.repeat(5000)]) expect(await checkPasscode(env, bad)).toBe(false);
  });
  it('fails closed when a secret is missing', async () => {
    expect(configured({ PASSCODE: 'a' })).toBe(false);
    expect(await checkPasscode({ SESSION_SECRET: 'a' }, '')).toBe(false);
    expect(await verifySession({ PASSCODE: 'a' }, await createSession(env))).toBe(null);
  });
});

describe('session', () => {
  it('is valid until it expires', async () => {
    const t = await createSession(env, 1_000_000_000_000);
    expect(await verifySession(env, t, 1_000_000_000_000 + 1000)).toBe('player');
    expect(await verifySession(env, t, 1_000_000_000_000 + SESSION_SECONDS * 1000 + 1000)).toBe(null);
  });
  it('cannot be forged, extended or reused after a secret changes', async () => {
    const t = await createSession(env), p = t.split('.');
    expect(await verifySession(env, [p[0], String(Number(p[1]) + 9999), p[2], p[3]].join('.'))).toBe(null);
    expect(await verifySession(env, [p[0], p[1], p[2], 'A'.repeat(43)].join('.'))).toBe(null);
    for (const bad of [null, '', 'v1', 'v1.1.1', 'v1.9999999999..']) expect(await verifySession(env, bad)).toBe(null);
    expect(await verifySession({ ...env, PASSCODE: 'other' }, t)).toBe(null);
    expect(await verifySession({ ...env, SESSION_SECRET: 'other' }, t)).toBe(null);
  });
  it('uses a locked-down cookie', async () => {
    const c = sessionCookie('abc');
    for (const part of ['__Host-', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', `Max-Age=${SESSION_SECONDS}`]) expect(c).toContain(part);
    expect(clearCookie()).toContain('Max-Age=0');
    expect(readCookie(new Request('https://x.test', { headers: { Cookie: 'a=1; __Host-goose_session=v; b=2' } }))).toBe('v');
  });
  it('rejects other origins', () => {
    const r = (h: Record<string, string>) => sameOrigin(new Request('https://game.test/login', { headers: h }));
    expect(r({ Origin: 'https://game.test' })).toBe(true);
    expect(r({ Origin: 'https://evil.test' })).toBe(false);
    expect(r({ Origin: 'null' })).toBe(false);
    expect(r({ 'Sec-Fetch-Site': 'cross-site' })).toBe(false);
  });
});

describe('admin mode', () => {
  const admin = { ...env, ADMIN_PASSCODE: 'test-admin' };
  it('has its own password', async () => {
    expect(await checkPasscode(admin, 'test-admin', 'admin')).toBe(true);
    expect(await checkPasscode(admin, 'test-passcode', 'admin')).toBe(false);
    expect(await checkPasscode(admin, 'test-admin')).toBe(false);
  });
  it('does not exist without its secret', async () => {
    for (const p of ['', 'undefined', 'test-passcode']) expect(await checkPasscode(env, p, 'admin')).toBe(false);
    expect(await verifySession(env, await createSession(admin, Date.now(), 'admin'))).toBe(null);
  });
  it('cannot be reached by relabelling an ordinary session', async () => {
    const t = await createSession(admin); expect(await verifySession(admin, t)).toBe('player');
    expect(await verifySession(admin, t.replace(/^v1/, 'a1'))).toBe(null);
    const a = await createSession(admin, Date.now(), 'admin'); expect(await verifySession(admin, a)).toBe('admin');
    expect(await verifySession({ ...admin, ADMIN_PASSCODE: 'changed' }, a)).toBe(null);
    expect(await verifySession({ ...admin, ADMIN_PASSCODE: 'changed' }, t)).toBe('player');
  });
});
