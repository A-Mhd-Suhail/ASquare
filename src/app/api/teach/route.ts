import { teach } from '@/lib/teaching/engine';
import { TeachRequestSchema, type ErrorCode, type TeachEvent } from '@/lib/teaching/protocol';
import { clientKey, mayUsePaidServices, sameOrigin, supabaseUserId } from '@/lib/server/auth';
import { materialStore } from '@/lib/server/materials';
import { permission } from '@/lib/server/consent-guard';
import { json, reportProblem, runtime } from '@/lib/server/runtime';
import { teacherFor } from '@/lib/server/teacher';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** An answer that is only an error, in the same form as a lesson. */
function unreadable(message: string, code: ErrorCode) {
  const lines: TeachEvent[] = [{ type: 'error', code, message, retryable: false }, { type: 'done', timing: { totalMs: 0 } }];
  return new Response(lines.map((l) => `${JSON.stringify(l)}\n`).join(''), { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const raw = await request.text();
  if (raw.length > 20_000) return json({ error: 'The request is too large.' }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: 'The request was not valid JSON.' }, 400); }
  const parsed = TeachRequestSchema.safeParse(body);
  if (!parsed.success) return json({ error: 'The request was incomplete.', details: parsed.error.issues.map((i) => i.path.join('.')) }, 400);

  const { ledger, replies, slots } = runtime();
  // The AI teacher this student's parent chose, with its own settings.
  const teacher = await teacherFor(request, parsed.data.studentRef);
  const { config } = teacher;
  const abort = new AbortController();
  request.signal.addEventListener('abort', () => abort.abort(), { once: true });
  const permitted = permission(request, parsed.data.studentRef);
  const wanted = parsed.data.material;
  let book: { title: string; page: number; text: string } | undefined;
  if (wanted) {
    // The words come from what this student uploaded, never from the browser.
    if (!(await mayUsePaidServices(config, request))) return unreadable('A grown-up needs to unlock the AI teacher in the Parent area.', 'access_required');
    const found = await materialStore().get(parsed.data.studentRef, wanted.id, (await supabaseUserId(config, request)) ?? undefined);
    const page = found?.pages.find((p) => p.n === wanted.page);
    if (!found || !page?.text.trim()) return unreadable('That page of the book is not available. Choose another page under My books.', 'bad_request');
    book = { title: found.title, page: page.n, text: page.text };
  }
  const events = teach(parsed.data, {
    config,
    ledger,
    provider: teacher.provider,
    backup: teacher.backup,
    chain: teacher.chain,
    replies,
    slots: slots.ai,
    onProblem: reportProblem,
    signal: abort.signal,
    clientKey: clientKey(config, request),
    authorise: () => mayUsePaidServices(config, request),
    book,
    consent: async (id, sending) => {
      const address = id === config.ai.provider ? config.ai.baseURL : config.backup.baseURL;
      // Pages of a book need their own permission as well.
      if (wanted && !(await permitted('materials', id, address, sending))) return false;
      return permitted('teaching', id, address, sending);
    },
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
