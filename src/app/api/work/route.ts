import { readHandwriting } from '@/lib/ai/groq-vision';
import { AIError } from '@/lib/ai/types';
import { clientKey, mayUsePaidServices, sameOrigin } from '@/lib/server/auth';
import { CONSENT_NEEDED, permission } from '@/lib/server/consent-guard';
import { fileKind, readDocument, ReaderError, type ReadResult } from '@/lib/server/reader';
import { json, runtime, withStorage } from '@/lib/server/runtime';
import type { SeenLine } from '@/lib/work/check';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Vercel refuses request bodies over 4.5 MB before the app sees them.
const MAX_BYTES = process.env.VERCEL ? 4_300_000 : 8 * 1024 * 1024;
const REF = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * Reads the writing in one captured picture, on this computer, or with the AI reader
 * when the parent allowed it and the student asked for it. The picture is not kept.
 */
async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES + 100_000) return json({ error: 'That picture is too large.' }, 413);
  const { config, ledger } = runtime();
  if (!(await mayUsePaidServices(config, request))) return json({ error: 'A grown-up needs to unlock this in the Parent area first.', code: 'access_required' }, 403);
  const form = await request.formData().catch(() => null);
  const file = form?.get('image');
  const studentRef = String(form?.get('studentRef') ?? '');
  const wantsAI = form?.get('ai') === '1';
  if (!(file instanceof Blob) || !REF.test(studentRef) || file.size > MAX_BYTES) return json({ error: 'No picture arrived.' }, 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = fileKind(bytes);
  if (kind !== 'jpeg' && kind !== 'png') return json({ error: 'Only JPG and PNG pictures can be read.' }, 415);

  const vision = config.vision;
  if (wantsAI) {
    if (!vision) return json({ error: 'The AI reader is not switched on.', code: 'ai_not_configured' }, 503);
    if (!(await permission(request, studentRef)('written_work', vision.provider, vision.baseURL))) return json({ error: CONSENT_NEEDED.written_work, code: 'consent_required' }, 403);
  }

  // Read on this computer: it also finds the paper and where each line is. It runs beside the AI
  // reader, not before it, so the student waits only for the slower of the two.
  let localProblem = '';
  const reading: Promise<ReadResult | null> = readDocument('image', bytes, config.dataDir).catch((error: unknown) => {
    if (!(error instanceof ReaderError)) throw error;
    localProblem = error.message;
    return null;
  });
  // Waited for below; marked handled so that leaving early is not reported as a crash.
  reading.catch(() => undefined);
  const onThisComputer = async () => {
    const local = await reading;
    const lines: SeenLine[] = local?.pages[0]?.lines?.map((l) => ({ text: l.text, confidence: l.confidence, box: l.box })) ?? [];
    return { local, lines, paper: local?.paper ?? null };
  };
  if (!wantsAI || !vision) {
    const { local, lines, paper } = await onThisComputer();
    if (!local) return json({ error: `${localProblem} You can type your steps instead.`, code: 'reader_unavailable' }, 503);
    return json({ lines, paper, reader: 'device' });
  }

  const verdict = await ledger.reserve({ kind: 'ai', studentRef, sessionRef: `work-${studentRef}`.slice(0, 64), clientKey: clientKey(config, request) });
  if (!verdict.ok) return json({ error: verdict.message, code: verdict.code }, 429);
  const started = Date.now();
  let used = { inputTokens: 0, outputTokens: 0 };
  let ok = false;
  try {
    if ((await ledger.countCall(config.callCaps)) !== 'ok') return json({ error: 'The AI reader is busy. Wait a minute, or use the reader on this computer.', code: 'rate_limited' }, 429);
    await permission(request, studentRef)('written_work', vision.provider, vision.baseURL, true);
    const read = await readHandwriting({
      apiKey: vision.apiKey, baseURL: vision.baseURL, model: vision.model, image: bytes, mime: kind === 'png' ? 'image/png' : 'image/jpeg',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(45_000)]), ...(config.groq.setup.freeTierOnly ? { serviceTier: 'on_demand' as const } : {}),
    });
    used = read;
    ok = true;
    const { lines, paper } = await onThisComputer();
    // Places are known only from the local reader, and only trusted when the lines match up.
    const boxes = lines.length === read.lines.length ? lines.map((l) => l.box) : [];
    return json({ lines: read.lines.map((l, i) => ({ text: l.text, confidence: l.unclear ? 0.2 : 0.9, box: boxes[i] })), paper, reader: 'ai' });
  } catch (error) {
    if (!(error instanceof AIError)) throw error;
    console.error(`AI reader failed (${error.kind}): ${error.message}`);
    const { local, lines, paper } = await onThisComputer();
    if (local) return json({ lines, paper, reader: 'device', note: 'The AI reader did not answer, so this was read on this computer.' });
    if (error.kind === 'rate_limited') return json({ error: 'The free reader has had enough for this minute. Wait a little, then press Check This Step.', code: 'rate_limited' }, 429);
    return json({ error: 'The picture could not be read. Please try again.', code: 'ai_unavailable' }, 502);
  } finally {
    await ledger.recordProvider({ inputTokens: used.inputTokens, outputTokens: used.outputTokens });
    await ledger.settle(verdict.reservation, { model: vision.model, ...used, ok, totalMs: Date.now() - started });
  }
}

export const POST = withStorage(handlePOST);
