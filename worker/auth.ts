/** Passcode check and signed session cookies. No secret ever reaches the browser. */

export interface AuthEnv { PASSCODE?: string; SESSION_SECRET?: string }

export const COOKIE = '__Host-goose_session';
export const SESSION_SECONDS = 60 * 60 * 24 * 7;
const enc = new TextEncoder();

export const configured = (env: AuthEnv) => Boolean(env.PASSCODE && env.SESSION_SECRET);

async function hmac(key: string, data: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
}

function same(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Signing with the passcode mixed in means changing the passcode logs everyone out. */
const signingKey = (env: AuthEnv) => `${env.SESSION_SECRET}\u0000${env.PASSCODE}`;

/** Both sides are hashed first, so the comparison time says nothing about the passcode or its length. */
export async function checkPasscode(env: AuthEnv, given: string): Promise<boolean> {
  if (!configured(env) || given.length > 200) return false;
  const [a, b] = await Promise.all([hmac(env.SESSION_SECRET!, 'p:' + given.trim()), hmac(env.SESSION_SECRET!, 'p:' + env.PASSCODE)]);
  return same(a, b);
}

export async function createSession(env: AuthEnv, now = Date.now()): Promise<string> {
  const body = `v1.${Math.floor(now / 1000) + SESSION_SECONDS}.${b64(crypto.getRandomValues(new Uint8Array(12)))}`;
  return `${body}.${b64(await hmac(signingKey(env), body))}`;
}

export async function verifySession(env: AuthEnv, token: string | null, now = Date.now()): Promise<boolean> {
  if (!token || !configured(env)) return false;
  const p = token.split('.');
  if (p.length !== 4 || p[0] !== 'v1' || !/^\d{1,12}$/.test(p[1])) return false;
  const want = b64(await hmac(signingKey(env), p.slice(0, 3).join('.')));
  return same(enc.encode(want), enc.encode(p[3])) && Number(p[1]) * 1000 > now;
}

export function readCookie(req: Request): string | null {
  for (const part of (req.headers.get('Cookie') ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return part.slice(i + 1).trim();
  }
  return null;
}

/** Lax rather than Strict, so an invite link opened from a chat app keeps you logged in. */
export const sessionCookie = (v: string) => `${COOKIE}=${v}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Lax`;
export const clearCookie = () => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

/** Blocks other websites from posting forms or opening game sockets with a visitor's cookie. */
export function sameOrigin(req: Request): boolean {
  const o = req.headers.get('Origin');
  if (!o) return req.headers.get('Sec-Fetch-Site') !== 'cross-site';
  try { return new URL(o).host === new URL(req.url).host; } catch { return false; }
}
