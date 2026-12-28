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
    expect(await verifySession({ PASSCODE: 'a' }, await createSession(env))).toBe(false);
  });
});

describe('session', () => {
  it('is valid until it expires', async () => {
    const t = await createSession(env, 1_000_000_000_000);
    expect(await verifySession(env, t, 1_000_000_000_000 + 1000)).toBe(true);
    expect(await verifySession(env, t, 1_000_000_000_000 + SESSION_SECONDS * 1000 + 1000)).toBe(false);
  });
  it('cannot be forged, extended or reused after a secret changes', async () => {
    const t = await createSession(env), p = t.split('.');
    expect(await verifySession(env, [p[0], String(Number(p[1]) + 9999), p[2], p[3]].join('.'))).toBe(false);
    expect(await verifySession(env, [p[0], p[1], p[2], 'A'.repeat(43)].join('.'))).toBe(false);
    for (const bad of [null, '', 'v1', 'v1.1.1', 'v1.9999999999..']) expect(await verifySession(env, bad)).toBe(false);
    expect(await verifySession({ ...env, PASSCODE: 'other' }, t)).toBe(false);
    expect(await verifySession({ ...env, SESSION_SECRET: 'other' }, t)).toBe(false);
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
