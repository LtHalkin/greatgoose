import { CODE_ALPHABET, ROOM_CODE } from '../shared/protocol.ts';
import { checkPasscode, clearCookie, configured, createSession, readCookie, sameOrigin, sessionCookie, verifySession } from './auth.ts';
import { loginPage } from './login-page.ts';
import { ADMIN_HEADER, type GameRoom } from './room.ts';
export { GameRoom } from './room.ts';

export interface Env {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace<GameRoom>;
  LOGIN_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  PASSCODE?: string;
  SESSION_SECRET?: string;
  ADMIN_PASSCODE?: string;
}

const SECURITY: Record<string, string> = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Robots-Tag': 'noindex',
};

function secure(res: Response, extra: Record<string, string> = {}): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries({ ...SECURITY, ...extra })) out.headers.set(k, v);
  return out;
}
const json = (v: unknown, status = 200) => secure(Response.json(v, { status }), { 'Cache-Control': 'no-store' });

/** Only the site root, optionally with an invite code, is a valid place to land after login. */
const safeNext = (v: string) => (/^\/\?room=[A-Z0-9]{5}$/.test(v) ? v : '/');

function login(url: URL | null, next: string, status: number, error?: string) {
  const n = url ? safeNext('/' + url.search) : safeNext(next);
  const html = loginPage({ next: n, error, room: n.length > 1 ? n.slice(-5) : undefined });
  return secure(new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } }), { 'Cache-Control': 'no-store' });
}

function newCode() {
  const r = crypto.getRandomValues(new Uint32Array(5));
  return Array.from(r, (n) => CODE_ALPHABET[n % CODE_ALPHABET.length]).join('');
}

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url), path = url.pathname;

    // The login screen's own art and fonts are the only public files.
    if (path.startsWith('/login/') && req.method === 'GET') return secure(await env.ASSETS.fetch(req), { 'Cache-Control': 'public, max-age=86400' });
    if (!configured(env)) return secure(new Response('This site is not configured yet: the PASSCODE and SESSION_SECRET secrets must be set on the Worker.', { status: 503 }), { 'Cache-Control': 'no-store' });

    if (path === '/login') {
      if (req.method !== 'POST') return Response.redirect(url.origin + '/', 303);
      if (!sameOrigin(req)) return json({ error: 'Forbidden' }, 403);
      const form = await req.formData().catch(() => null);
      const next = safeNext(String(form?.get('next') ?? '/'));
      const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
      if (env.LOGIN_LIMIT && !(await env.LOGIN_LIMIT.limit({ key: ip })).success) return login(null, next, 429, 'That is a lot of guesses. Wait a minute, then try again.');
      if (!(await checkPasscode(env, String(form?.get('passcode') ?? '')))) return login(null, next, 401, 'Honk! That is not the magic word. Check it and try again.');
      return secure(new Response(null, { status: 303, headers: { Location: next, 'Set-Cookie': sessionCookie(await createSession(env)) } }), { 'Cache-Control': 'no-store' });
    }
    if (path === '/logout') {
      if (req.method !== 'POST' || !sameOrigin(req)) return json({ error: 'Forbidden' }, 403);
      return secure(new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': clearCookie() } }), { 'Cache-Control': 'no-store', 'Clear-Site-Data': '"cache"' });
    }

    const role = await verifySession(env, readCookie(req));
    if (!role) {
      const page = req.method === 'GET' && (path === '/' || (req.headers.get('Accept') ?? '').includes('text/html'));
      return page ? login(url, '/', 401) : json({ error: 'Please log in first.' }, 401);
    }

    // ---- logged in
    if (path === '/api/me') return json({ admin: role === 'admin', adminAvailable: Boolean(env.ADMIN_PASSCODE) });
    if (path === '/api/admin') {
      if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
      if (!sameOrigin(req)) return json({ error: 'Forbidden' }, 403);
      const b = (await req.json().catch(() => null)) as { on?: unknown; passcode?: unknown } | null;
      const on = b?.on !== false;
      if (on) {
        const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
        if (env.LOGIN_LIMIT && !(await env.LOGIN_LIMIT.limit({ key: 'admin:' + ip })).success) return json({ error: 'That is a lot of guesses. Wait a minute, then try again.' }, 429);
        if (!(await checkPasscode(env, typeof b?.passcode === 'string' ? b.passcode : '', 'admin'))) return json({ error: 'That is not the admin password.' }, 403);
      }
      return secure(Response.json({ admin: on }), { 'Cache-Control': 'no-store', 'Set-Cookie': sessionCookie(await createSession(env, Date.now(), on ? 'admin' : 'player')) });
    }
    if (path === '/api/rooms' && req.method === 'POST') {
      if (!sameOrigin(req)) return json({ error: 'Forbidden' }, 403);
      for (let i = 0; i < 6; i++) { const code = newCode(); if (await env.ROOMS.getByName(code).create(code)) return json({ code }); }
      return json({ error: 'Could not create a room. Try again.' }, 503);
    }
    const m = /^\/api\/rooms\/([A-Za-z0-9]{1,12})(\/ws)?$/.exec(path);
    if (m) {
      const code = m[1].toUpperCase();
      if (!ROOM_CODE.test(code)) return json({ exists: false }, 404);
      const room = env.ROOMS.getByName(code);
      if (m[2]) {
        if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'Expected a WebSocket' }, 426);
        if (!sameOrigin(req)) return json({ error: 'Forbidden' }, 403);
        // The room trusts this header, so it is always overwritten here and never taken from the visitor.
        const headers = new Headers(req.headers); headers.set(ADMIN_HEADER, role === 'admin' ? '1' : '0');
        return room.fetch(new Request(req, { headers }));
      }
      const info = await room.info();
      return json(info, info.exists ? 200 : 404);
    }
    if (path.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'Method not allowed' }, 405);

    const res = await env.ASSETS.fetch(req);
    // Never let a shared cache keep game files: they are only for logged-in visitors.
    return secure(res, { 'Cache-Control': path.startsWith('/assets/') && res.ok ? 'private, max-age=31536000, immutable' : 'private, no-cache' });
  },
} satisfies ExportedHandler<Env>;
