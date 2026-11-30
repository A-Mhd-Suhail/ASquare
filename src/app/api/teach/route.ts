import { teach } from '@/lib/teaching/engine';
import { TeachRequestSchema, type TeachEvent } from '@/lib/teaching/protocol';
import { clientKey, mayUsePaidServices, sameOrigin } from '@/lib/server/auth';
import { permission } from '@/lib/server/consent-guard';
import { backupProvider, json, provider, reportProblem, runtime } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const raw = await request.text();
  if (raw.length > 20_000) return json({ error: 'The request is too large.' }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: 'The request was not valid JSON.' }, 400); }
  const parsed = TeachRequestSchema.safeParse(body);
  if (!parsed.success) return json({ error: 'The request was incomplete.', details: parsed.error.issues.map((i) => i.path.join('.')) }, 400);

  const { config, ledger, replies, slots } = runtime();
  const abort = new AbortController();
  request.signal.addEventListener('abort', () => abort.abort(), { once: true });
  const permitted = permission(request, parsed.data.studentRef);
  const events = teach(parsed.data, {
    config,
    ledger,
    provider: provider(),
    backup: backupProvider(),
    replies,
    slots: slots.ai,
    onProblem: reportProblem,
    signal: abort.signal,
    clientKey: clientKey(config, request),
    authorise: () => mayUsePaidServices(config, request),
    consent: (id, sending) => permitted('teaching', id, id === config.ai.provider ? config.ai.baseURL : config.backup.baseURL, sending),
  });

  const encoder = new TextEncoder();
  const line = (event: TeachEvent) => encoder.encode(`${JSON.stringify(event)}\n`);
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await events.next();
        if (done) controller.close();
        else controller.enqueue(line(value));
      } catch (error) {
        if (abort.signal.aborted) return controller.close();
        console.error('Teaching stream failed:', error);
        controller.enqueue(line({ type: 'error', code: 'internal', message: 'Something went wrong while preparing the answer. Please try again.', retryable: true }));
        controller.close();
      }
    },
    async cancel() {
      // The child asked something else or left: stop paying for this answer.
      abort.abort();
      await events.return(undefined);
    },
  });
  return new Response(stream, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
  });
}
