import { z } from 'zod';
import { CURRICULUM, SUBJECT_IDS, SUBJECT_TITLES } from '@/lib/curriculum';
import { BOARD_IDS, CLASS_IDS, isUpperSchool } from '@/lib/grades';
import { LANGUAGE_IDS } from '@/lib/languages';
import { sameOrigin, supabaseUserId } from '@/lib/server/auth';
import { runTask } from '@/lib/server/ai-task';
import { materialStore } from '@/lib/server/materials';
import { json, runtime, withStorage } from '@/lib/server/runtime';
import { PAPER_SYSTEM, VERIFY_SYSTEM, verifyPrompt, agreedQuestions, paperPrompt, parsePaper, type PaperRequest } from '@/lib/tests/generate';
import type { Paper } from '@/lib/tests/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const REF = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);
const Body = z.object({
  grade: z.enum(CLASS_IDS), language: z.enum(LANGUAGE_IDS), studentRef: REF, sessionRef: REF,
  board: z.enum(BOARD_IDS).optional(),
  subject: z.enum(SUBJECT_IDS).optional(),
  material: z.object({ id: z.string().max(64), from: z.number().int().positive(), to: z.number().int().positive() }).optional(),
}).refine((b) => Boolean(b.subject) !== Boolean(b.material));

const COUNT = 6;
/** About what one request can carry on the free plan. */
const PAGE_CHARS = 6_000;
/** Fewer than this is not a test. */
const LEAST = 4;
/** An upper class has far more topics than one short test can cover, so a few are drawn each time. */
const UPPER_TOPICS = 12;

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'The request was incomplete.' }, 400);
  const { grade, language, studentRef, sessionRef, subject, material, board } = parsed.data;
  const upper = isUpperSchool(grade);

  let ask: PaperRequest;
  let book: Paper['material'];
  if (material) {
    const owner = (await supabaseUserId(runtime().config, request)) ?? undefined;
    const found = await materialStore().get(studentRef, material.id, owner);
    if (!found) return json({ error: 'That book was not found for this student.' }, 404);
    const pages: { n: number; text: string }[] = [];
    let size = 0;
    for (const page of found.pages.filter((p) => p.n >= material.from && p.n <= material.to && p.text.trim())) {
      if (size >= PAGE_CHARS) break;
      pages.push({ n: page.n, text: page.text.slice(0, PAGE_CHARS - size) });
      size += pages.at(-1)!.text.length;
    }
    if (!pages.length) return json({ error: 'Those pages have no readable text.' }, 400);
    book = { id: found.id, title: found.title };
    ask = { grade, language, subjectName: 'the uploaded school book', topics: [{ title: found.title.slice(0, 150), goals: [] }], count: COUNT, pages, board };
  } else {
    const found = CURRICULUM[grade].subjects.find((s) => s.id === subject);
    if (!found) return json({ error: 'That subject is not taught in this class.' }, 400);
    let topics = found.chapters.flatMap((c) => c.topics).map((t) => ({ id: t.id, title: t.title, goals: t.goals }));
    if (upper) topics = topics.map((t) => ({ t, order: Math.random() })).sort((a, b) => a.order - b.order).slice(0, UPPER_TOPICS).map((x) => x.t);
    ask = { grade, language, subjectName: SUBJECT_TITLES[found.id], topics, count: COUNT, board };
  }

  const result = await runTask(request, {
    purposes: material ? ['tests', 'materials'] : ['tests'], studentRef, sessionRef,
    system: PAPER_SYSTEM, prompt: paperPrompt(ask), maxTokens: upper ? 8_000 : 4_000, effort: 'medium',
  });
  if (!result.ok) return json({ error: result.message, code: result.code }, result.status);
  let questions = parsePaper(result.text, ask);
  // Upper-school sums are long enough for a key to be wrong, so it is solved a second time. If that cannot
  // be done (the free allowance is used up), the paper is given as it is.
  if (upper && questions.length >= LEAST) {
    const second = await runTask(request, { purposes: ['tests'], studentRef, sessionRef, system: VERIFY_SYSTEM, prompt: verifyPrompt(questions), maxTokens: 4_000, effort: 'medium' });
    if (second.ok) questions = agreedQuestions(questions, second.text, grade);
  }
  if (questions.length < LEAST) return json({ error: 'The questions did not come through properly. Please try again.', code: 'ai_invalid_response' }, 502);
  const paper: Paper = {
    id: crypto.randomUUID(), title: book ? `Test: ${book.title}` : `${ask.subjectName} test`, subject: subject ?? 'book', grade, language,
    source: 'ai', model: result.model, material: book, questions,
  };
  return json({ paper });
}

export const POST = withStorage(handlePOST);
