import { readHandwriting } from '@/lib/ai/groq-vision';
import { AIError } from '@/lib/ai/types';
import { clientKey, mayUsePaidServices, sameOrigin, supabaseUserId } from '@/lib/server/auth';
import { CONSENT_NEEDED, permission } from '@/lib/server/consent-guard';
import { garbled, MAX_MATERIALS, materialStore, type Material } from '@/lib/server/materials';
import { fileKind, readDocument, ReaderError, type ReadResult } from '@/lib/server/reader';
import { json, runtime, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Vercel refuses request bodies over 4.5 MB before the app sees them, so there the app's own message and limit apply first.
const MAX_BYTES = process.env.VERCEL ? 4_300_000 : 15 * 1024 * 1024;
const MAX_CHARACTERS = 600_000;
const REF = /^[A-Za-z0-9_-]{8,64}$/;

async function caller(request: Request) {
  const { config } = runtime();
  return { config, owner: (await supabaseUserId(config, request)) ?? undefined };
}

const locked = () => json({ error: 'A grown-up needs to unlock this in the Parent area first.', code: 'access_required' }, 403);

/**
 * A photo of a page, read by the AI reader when this server has no reader of its own. The picture
 * goes to the AI service, so it needs the same permission as other pictures, and it is counted.
 */
async function readPhoto(request: Request, studentRef: string, bytes: Uint8Array, mime: 'image/jpeg' | 'image/png'): Promise<ReadResult | Response> {
  const { config, ledger } = runtime();
  const vision = config.vision!;
  const permitted = permission(request, studentRef);
  if (!(await permitted('written_work', vision.provider, vision.baseURL))) return json({ error: CONSENT_NEEDED.written_work, code: 'consent_required' }, 403);
  const verdict = await ledger.reserve({ kind: 'ai', studentRef, sessionRef: `book-${studentRef}`.slice(0, 64), clientKey: clientKey(config, request) });
  if (!verdict.ok) return json({ error: verdict.message, code: verdict.code }, 429);
  const started = Date.now();
  let used = { inputTokens: 0, outputTokens: 0 };
  let ok = false;
  try {
    if ((await ledger.countCall(config.callCaps)) !== 'ok') return json({ error: 'The AI reader is busy. Wait a minute and try again.', code: 'rate_limited' }, 429);
    await permitted('written_work', vision.provider, vision.baseURL, true);
    const read = await readHandwriting({
      apiKey: vision.apiKey, baseURL: vision.baseURL, model: vision.model, image: bytes, mime, printed: true,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(60_000)]), ...(config.groq.setup.freeTierOnly ? { serviceTier: 'on_demand' as const } : {}),
    });
    used = read;
    ok = true;
    return { totalPages: 1, paper: null, pages: [{ n: 1, method: 'ocr', text: read.lines.map((l) => l.text).join('\n') }] };
  } catch (error) {
    if (!(error instanceof AIError)) throw error;
    console.error(`The AI reader could not read a page (${error.kind}): ${error.message}`);
    return json({ error: error.kind === 'rate_limited' ? 'The free reader has had enough for this minute. Wait a little and upload again.' : 'The page could not be read. Please take a clear photo and try again.', code: 'ai_unavailable' }, error.kind === 'rate_limited' ? 429 : 502);
  } finally {
    await ledger.recordProvider({ inputTokens: used.inputTokens, outputTokens: used.outputTokens });
    await ledger.settle(verdict.reservation, { model: vision.model, ...used, ok, totalMs: Date.now() - started });
  }
}

/** One student's books, or with an id, the words of one of them. */
async function handleGET(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const query = new URL(request.url).searchParams;
  const studentRef = query.get('studentRef') ?? '';
  if (!REF.test(studentRef)) return json({ error: 'The request was incomplete.' }, 400);
  const { config, owner } = await caller(request);
  if (!(await mayUsePaidServices(config, request))) return locked();
  const id = query.get('id');
  if (!id) return json({ materials: await materialStore().list(studentRef, owner) });
  const material = await materialStore().get(studentRef, id, owner);
  if (!material) return json({ error: 'That book was not found.' }, 404);
  const { owner: _owner, ...visible } = material;
  void _owner;
  return json({ material: visible });
}

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES + 100_000) return json({ error: `That file is too large. The limit is ${Math.round(MAX_BYTES / 1048576)} MB.` }, 413);
  const { config, owner } = await caller(request);
  if (!(await mayUsePaidServices(config, request))) return locked();
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  const studentRef = String(form?.get('studentRef') ?? '');
  if (!(file instanceof Blob) || !REF.test(studentRef)) return json({ error: 'Choose a file to upload.' }, 400);
  if (file.size > MAX_BYTES) return json({ error: `That file is too large. The limit is ${Math.round(MAX_BYTES / 1048576)} MB.` }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = fileKind(bytes);
  if (!kind) return json({ error: 'Only PDF, JPG and PNG files can be read.' }, 415);
  const store = materialStore();
  // Everything stored together has a ceiling, so uploads pause before a free allowance or a disk fills up.
  const used = await store.totalBytes();
  if (used + file.size / 4 > config.materialsLimitBytes) return json({ error: 'The shelf for books is full for now, so new books cannot be added. A grown-up can remove an old book first.', code: 'storage_full' }, 507);
  if ((await store.list(studentRef, owner)).length >= MAX_MATERIALS) return json({ error: `This student already has ${MAX_MATERIALS} books. Remove one first.` }, 409);

  let read: ReadResult;
  try {
    read = await readDocument(kind === 'pdf' ? 'pdf' : 'image', bytes, config.dataDir);
  } catch (error) {
    if (!(error instanceof ReaderError)) throw error;
    const unavailable = error.reason === 'unavailable';
    if (!unavailable || !config.vision) return json({ error: error.message, code: error.reason }, unavailable ? 503 : 422);
    if (kind === 'pdf') return json({ error: 'PDF files cannot be opened on this site yet. Take a photo of the page and upload the photo instead.', code: error.reason }, 503);
    const photo = await readPhoto(request, studentRef, bytes, kind === 'png' ? 'image/png' : 'image/jpeg');
    if (photo instanceof Response) return photo;
    read = photo;
  }
  let room = MAX_CHARACTERS;
  const pages = read.pages.map((page) => {
    const text = garbled(page.text) ? '' : page.text.slice(0, room);
    room -= text.length;
    return { n: page.n, text, method: page.method };
  });
  if (pages.reduce((total, p) => total + p.text.trim().length, 0) < 20) {
    const why = read.pages.some((p) => garbled(p.text)) ? 'The words in this file came out scrambled, which often happens with Tamil and Telugu PDFs. ' : '';
    return json({ error: `No words could be read from this file, so it was not saved. ${why}Pictures and scanned pages can only be read in English; try a clearer copy, or a PDF with selectable English text.`, code: 'no_text' }, 422);
  }
  const fileName = (file instanceof File ? file.name : 'upload').slice(0, 120);
  const title = (String(form?.get('title') ?? '').trim() || fileName.replace(/\.[^.]+$/, '') || 'Book').slice(0, 80);
  const material: Material = { id: crypto.randomUUID(), title, fileName, kind: kind === 'pdf' ? 'pdf' : 'image', at: new Date().toISOString(), totalPages: read.totalPages, pages, owner };
  if (used + JSON.stringify(material).length > config.materialsLimitBytes) return json({ error: 'The shelf for books is full for now, so new books cannot be added. A grown-up can remove an old book first.', code: 'storage_full' }, 507);
  await store.add(studentRef, material);
  return json({ ok: true, id: material.id, title, totalPages: read.totalPages, readablePages: pages.filter((p) => p.text.trim()).map((p) => p.n), ocrPages: pages.filter((p) => p.method === 'ocr').length });
}

/** Removes one book, or all of a student's when no id is given. */
async function handleDELETE(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const query = new URL(request.url).searchParams;
  const studentRef = query.get('studentRef') ?? '';
  if (!REF.test(studentRef)) return json({ error: 'The request was incomplete.' }, 400);
  const { owner } = await caller(request);
  const id = query.get('id');
  if (id) return (await materialStore().remove(studentRef, id, owner)) ? json({ ok: true }) : json({ error: 'That book was not found.' }, 404);
  await materialStore().removeAll(studentRef, owner);
  return json({ ok: true });
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
export const DELETE = withStorage(handleDELETE);
