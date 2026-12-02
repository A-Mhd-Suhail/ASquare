import { z } from 'zod';
import { ADMIN_COOKIE, clientKey, codeMatches, issueToken, sameOrigin, sessionCookie } from '@/lib/server/auth';
import { json, runtime } from '@/lib/server/runtime';
import { securityEvent } from '@/lib/server/security-log';

const Body = z.object({ passcode: z.string().min(1).max(200) });
const TTL = 60 * 60 * 2;

export async function POST(request: Request) {
  const { config, attempts } = runtime();
  if (!sameOrigin(request)) { securityEvent('cross_site_blocked', config, request); return json({ error: 'Cross-site requests are not allowed.' }, 403); }
  if (!config.adminPasscode) return json({ error: 'Set ADMIN_PASSCODE on the server to use the administrator tools.' }, 404);
  const guesser = `admin:${clientKey(config, request)}`;
  if (!attempts.allow(guesser)) { securityEvent('admin_login_throttled', config, request); return json({ error: 'Too many tries. Wait five minutes.' }, 429); }
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !codeMatches(config, 'admin', parsed.data.passcode)) { securityEvent('admin_login_failed', config, request); return json({ error: 'That passcode is not right.' }, 401); }
  attempts.succeeded(guesser);
  securityEvent('admin_login_ok', config, request);
  const secure = new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(ADMIN_COOKIE, issueToken(config, 'admin', TTL), TTL, secure) });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(ADMIN_COOKIE, '', 0, false) });
}
