/** What the server logs at start-up and when a request fails. Nothing secret or private may appear. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestError, register } from '@/instrumentation';

const SECRET_KEY = 'gsk-secret-test-key-987';

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('errors logged for a request', () => {
  const request = {
    path: '/api/teach?studentRef=child-000001&words=my-private-words',
    method: 'POST',
    headers: { cookie: 'avt_access=super-secret-cookie', authorization: 'Bearer hidden-token' },
  };
  const context = { routerKind: 'App Router', routePath: '/api/teach', routeType: 'route', renderSource: 'server-rendering', revalidateReason: undefined, renderType: 'dynamic' };

  it('never writes a query string, header value or error message', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = Object.assign(new TypeError('the child said my-private-words'), { digest: 'digest-123' });
    await onRequestError(error, request, context as never);
    const text = log.mock.calls.map((args) => args.join(' ')).join('\n');
    expect(text).not.toMatch(/studentRef|my-private-words|child-000001|super-secret-cookie|hidden-token|avt_access/);
    expect(JSON.parse(log.mock.calls[0][0] as string)).toEqual({
      event: 'request_error', method: 'POST', path: '/api/teach', route: '/api/teach', kind: 'route', name: 'TypeError', digest: 'digest-123',
    });
  });

  it('uses Error as the name when the error has none, and leaves out a missing digest', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await onRequestError('plain text failure', request, context as never);
    const entry = JSON.parse(log.mock.calls[0][0] as string);
    expect(entry.name).toBe('Error');
    expect(entry.digest).toBeUndefined();
  });
});

describe('start-up log', () => {
  it('states whether each speech and teaching role is on, and never prints a key', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    vi.stubEnv('AI_PRIMARY_PROVIDER', 'groq');
    vi.stubEnv('GROQ_API_KEY', SECRET_KEY);
    vi.stubEnv('GROQ_CHILD_APP_APPROVED', 'true');
    vi.stubEnv('GROQ_CHILD_USE_REVIEW', 'local test review only');
    vi.stubEnv('PRIVACY_APPROVED_PROVIDERS', 'groq');
    vi.stubEnv('PAID_APPROVED_PROVIDERS', 'groq');
    vi.stubEnv('ALLOW_ANONYMOUS_AI', '1');
    vi.stubEnv('AVT_DATA_DIR', 'test-results/data-monitoring');
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await register();
    const text = log.mock.calls.map((args) => args.join(' ')).join('\n');
    expect(text).not.toContain(SECRET_KEY);
    expect(text).toMatch(/teaching/i);
    expect(text).toMatch(/speech to text/i);
    expect(text).toMatch(/text to speech/i);
  });

  it('does nothing outside the Node.js runtime', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'edge');
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await register();
    expect(log).not.toHaveBeenCalled();
  });
});
