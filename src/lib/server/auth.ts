import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { AppConfig } from './config';

export const ACCESS_COOKIE = 'avt_access';
export const ADMIN_COOKIE = 'avt_admin';
export type Role = 'access' | 'admin';

function secretFor(config: AppConfig, role: Role): string | null {
  const code = role === 'access' ? config.accessCode : config.adminPasscode;
  if (!code) return null;
  // Changing the code invalidates every cookie issued with it.
  return createHash('sha256').update(`${config.secret ?? 'avt'}|${role}|${code}`).digest('hex');
}

const sign = (secret: string, payload: string) => createHmac('sha256', secret).update(payload).digest('base64url');

function equal(a: string, b: string): boolean {
  const x = createHash('sha256').update(a).digest();
  const y = createHash('sha256').update(b).digest();
  return timingSafeEqual(x, y);
}

export function codeMatches(config: AppConfig, role: Role, attempt: string): boolean {
  const code = role === 'access' ? config.accessCode : config.adminPasscode;
  return Boolean(code) && equal(code!, attempt);
}

export function issueToken(config: AppConfig, role: Role, ttlSeconds: number, now = Date.now()): string {
  const secret = secretFor(config, role);
  if (!secret) throw new Error(`No ${role} code is configured.`);
  const expires = String(Math.floor(now / 1000) + ttlSeconds);
  return `${expires}.${sign(secret, expires)}`;
}

export function verifyToken(config: AppConfig, role: Role, token: string | undefined, now = Date.now()): boolean {
  const secret = secretFor(config, role);
  if (!secret || !token) return false;
  const [expires, signature] = token.split('.');
  if (!expires || !signature || Number(expires) * 1000 < now) return false;
  return equal(sign(secret, expires), signature);
}

export function cookieValue(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

export function sessionCookie(name: string, token: string, maxAge: number, secure: boolean): string {
  return `${name}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

/** Rejects cross-site form posts and scripts from other origins. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return request.headers.get('sec-fetch-site') !== 'cross-site';
  try {
    return new URL(origin).host === (request.headers.get('host') ?? new URL(request.url).host);
  } catch {
    return false;
  }
}

export function clientKey(config: AppConfig, request: Request): string {
  // X-Forwarded-For is attacker controlled unless a trusted proxy sets it.
  if (!config.trustProxy) return 'direct';
  return request.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'direct';
}

export async function supabaseUserId(config: AppConfig, request: Request): Promise<string | null> {
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!config.supabase || !token) return null;
  try {
    const client = createClient(config.supabase.url, config.supabase.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.getUser(token);
    return error ? null : data.user?.id ?? null;
  } catch {
    return null;
  }
}

export const verifySupabaseUser = async (config: AppConfig, request: Request) => (await supabaseUserId(config, request)) !== null;

/**
 * Whether this request may spend money on AI or voice services. A public
 * deployment is closed by default: it needs an access code or parent sign-in.
 */
export async function mayUsePaidServices(config: AppConfig, request: Request): Promise<boolean> {
  if (config.accessCode && verifyToken(config, 'access', cookieValue(request, ACCESS_COOKIE))) return true;
  if (config.supabase && (await verifySupabaseUser(config, request))) return true;
  if (config.accessCode || config.supabase) return false;
  return !config.production || config.allowAnonymousAI;
}

/** Slows down guessing of codes. */
export class AttemptLimiter {
  private readonly attempts = new Map<string, number[]>();
  constructor(private readonly max = 8, private readonly windowMs = 5 * 60_000) {}
  allow(key: string, now = Date.now()): boolean {
    const recent = (this.attempts.get(key) ?? []).filter((t) => t > now - this.windowMs);
    if (recent.length >= this.max) { this.attempts.set(key, recent); return false; }
    recent.push(now);
    this.attempts.set(key, recent);
    return true;
  }
  /** Takes back the latest attempt: only wrong codes count, so many children behind one connection are not locked out. */
  succeeded(key: string): void {
    this.attempts.get(key)?.pop();
  }
}
