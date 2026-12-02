import { createHash } from 'node:crypto';
import type { AppConfig } from './config';
import { clientKey } from './auth';

export type SecurityEvent = 'admin_login_failed' | 'admin_login_throttled' | 'admin_login_ok' | 'access_code_failed' | 'access_code_throttled' | 'cross_site_blocked';

/**
 * One line of JSON for each security-relevant event, so repeated guessing and blocked requests can be
 * found after an incident. It holds the event, the route and a short fingerprint of the connection.
 * Never the code that was tried, a cookie, a name, or anything a child said.
 */
export function securityEvent(event: SecurityEvent, config: AppConfig, request: Request) {
  const who = createHash('sha256').update(`${config.secret ?? 'avt'}|${clientKey(config, request)}`).digest('hex').slice(0, 10);
  console.warn(JSON.stringify({ event: 'security', type: event, path: new URL(request.url).pathname, who, at: new Date().toISOString() }));
}
