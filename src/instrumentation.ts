import type { Instrumentation } from 'next';

/** Start-up log: which services are on, and which settings are missing. Never prints a key or a value. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { readConfig } = await import('./lib/server/config');
  const config = readConfig();
  // Setting names only: a missing entry may be a sentence that repeats a value.
  const names = (items: string[]) => [...new Set(items.map((item) => item.match(/^[A-Z][A-Z0-9_]*/)?.[0] ?? 'setting'))];
  const line = (role: string, on: string | null, setup: { missing: string[]; blocked: string[] }) => {
    const status = on ? `on (${on})` : 'off';
    const missing = setup.missing.length ? ` Missing: ${names(setup.missing).join(', ')}.` : '';
    const blocked = setup.blocked.length ? ` Approvals still needed: ${setup.blocked.length}.` : '';
    console.log(`${role}: ${status}.${missing}${blocked}`);
  };
  line('Teaching (AI)', config.ai.provider, config.ai);
  line('Speech to text', config.stt?.provider ?? null, config.voice.stt);
  line('Text to speech', config.tts?.provider ?? null, config.voice.tts);
}

/** Logs a failed request by its route and error name only. Query strings, headers and messages may hold a child's words. */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  const digest = typeof error === 'object' && error !== null && 'digest' in error ? String(error.digest) : undefined;
  console.error(JSON.stringify({
    event: 'request_error',
    method: request.method,
    path: request.path.split('?')[0],
    route: context.routePath,
    kind: context.routeType,
    name: error instanceof Error && error.name ? error.name : 'Error',
    digest,
  }));
};
