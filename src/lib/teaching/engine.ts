import { courseById } from '../courses';
import { boardLine, replyLanguage } from './language';
import { factsLesson, readFacts, verifyLesson } from '../scene/facts';
import { isEarlyYears, isUpperSchool } from '../grades';
import { createHash } from 'node:crypto';
import { AIError, type AIProvider } from '../ai/types';
import { validateStep, type SectionIndex } from '../scene/validate';
import { stepFromReply } from '../animation/planner';
import type { Slots } from '../server/slots';
import { STORAGE_DOWN, StorageUnavailable } from '../server/documents';
import { quotaResumeAt, type Pause, type UsageLedger } from '../server/ledger';
import type { AppConfig } from '../server/config';
import { findTopic } from '../curriculum';
import { isUnrelated, offTopicReply, outputProblem, stepProblem, subjectsFor, topicApproved } from './guard';
import { isVagueDoubt, localClarify, understand } from './intent';
import { isFollowUp } from './pedagogy';
import { JsonObjectStream } from './json-stream';
import { asksSomething } from './reading';
import { buildUserPrompt, systemPrompt } from './prompt';
import type { ErrorCode, TeachEvent, TeachRequest } from './protocol';
import type { ReplyCache, Settled } from './replies';
import { shapeEvents } from './style';
import { redactPersonal, screenQuestion } from './safety';

export interface EngineDeps {
  config: AppConfig;
  provider: AIProvider | null;
  /** Only used when the primary provider has an outage. Null unless switched on. */
  backup?: AIProvider | null;
  /**
   * Other providers, in the order to try them when the one before cannot answer (a minute limit, a used-up day, an outage).
   * Each has its own second model of the same service and a name for its pause. Left out are the providers that lack a key or an approval.
   */
  chain?: { provider: AIProvider; backup?: AIProvider | null; identity: string }[];
  ledger: UsageLedger;
  replies: ReplyCache;
  /** Turns for calls to the AI service, so many children at once do not flood it. */
  slots?: Slots;
  signal: AbortSignal;
  /** Whether this caller may spend money. Only asked when the AI is needed. */
  authorise: () => Promise<boolean>;
  clientKey: string;
  /** The page of an uploaded book this request is about, read on the server. */
  book?: { title: string; page: number; text: string };
  /** Whether a parent agreed to this provider receiving this child's words. With `sending`, the use is logged. */
  consent?: (provider: AIProvider['id'], sending: boolean) => Promise<boolean>;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  now?: () => Date;
  /** Told about setup problems so a grown-up can see them. */
  onProblem?: (message: string) => void;
}

const MAX_STEPS = { lesson: 14, doubt: 8 };
const MAX_OUTPUT_TOKENS = 8_000;
/** Calls one question may make to the primary provider, retries included. */
const MAX_CALLS = 3;
/**
 * What is counted for an answer whose usage never arrived. Real lessons measured on
 * Groq (1 December 2026) wrote up to 659 tokens, reasoning included, and a
 * request held about 3.7 characters to the token. Both are rounded to count more.
 */
const CUT_OFF_OUTPUT_TOKENS = 700;
const CHARS_PER_TOKEN = 3.5;
/** A longer requested wait is not sat through: the child is told to come back. */
const LONGEST_WAIT_MS = 8_000;
/**
 * Groq's free plan allows 8,000 tokens a minute for each model and one lesson uses about 5,000, so a second question
 * is often told to wait a few seconds. When every provider says that, the question waits that long (at most this) and asks again.
 */
const SHORT_LIMIT_MS = 20_000;
/** How many times the whole chain is tried again after such a wait. */
const SHORT_LIMIT_ROUNDS = 2;
/** The shortest rest for a provider that said how long to wait. */
const LEAST_REST_MS = 3_000;

const fail = (code: ErrorCode, message: string, retryable: boolean): TeachEvent => ({ type: 'error', code, message, retryable });

const QUOTA_MESSAGE = 'Your AI teacher is paused for now because today’s free usage limit has been reached. Your lesson is saved. Lessons on letters, numbers, sums, shapes and fractions still work, and the teacher will be back when the free limit resets.';
const QUOTA_MESSAGE_UPPER = 'Your AI teacher is paused for now because today’s free usage limit has been reached. Your lesson is saved, and the teacher will be back when the free limit resets.';
const BUSY_MESSAGE = 'Lots of questions right now! Wait a minute and ask again.';
const quotaError = (upper = false) => fail('quota_exhausted', upper ? QUOTA_MESSAGE_UPPER : QUOTA_MESSAGE, false);
const REDRAWN_NOTICE: Record<string, string> = {
  en: 'A drawing could not be shown, so the words are on the board instead.',
  ta: 'ஒரு படத்தைக் காட்ட முடியவில்லை, அதனால் சொற்கள் பலகையில் உள்ளன.',
  te: 'ఒక బొమ్మను చూపించలేకపోయాం, అందుకే మాటలు బోర్డుపై ఉన్నాయి.',
};
const busyError = () => fail('rate_limited', BUSY_MESSAGE, true);

const SERVICE_NAMES: Record<string, string> = { gemini: 'Google Gemini', groq: 'Groq', openrouter: 'OpenRouter', anthropic: 'Claude' };

/** One provider that may answer, with its same-service standby and the name of its pause. */
interface Link { provider: AIProvider; backup: AIProvider | null; key: string }
/** Trouble that another provider can cover. A refused key (auth), a refusal or a rejected request is never got round. */
const SWITCH_KINDS: ReadonlySet<string> = new Set(['rate_limited', 'quota_exhausted', 'unavailable', 'timeout', 'model_unavailable']);

/** What a child is told. Technical detail goes to the server log and the parent area. */
function studentError(error: AIError, service?: string, upper = false): TeachEvent {
  const name = (service && SERVICE_NAMES[service]) || 'The AI teacher';
  switch (error.kind) {
    case 'quota_exhausted': return quotaError(upper);
    case 'rate_limited': return busyError();
    case 'timeout': return fail('ai_timeout', 'The AI teacher took too long to answer. Please try again.', true);
    case 'refusal': return fail('ai_unavailable', 'The teacher cannot answer that one. Try asking about your lesson in another way.', false);
    case 'bad_request':
      // Groq now and then rejects a single request that it accepts when asked again: not a fault in the setup.
      if (service === 'groq') return fail('ai_unavailable', 'The teacher could not answer that just now. Please ask again.', true);
    // falls through
    case 'auth': case 'model_unavailable':
      return fail('ai_setup', 'The AI teacher is not set up correctly. A grown-up should check the Parent area.', false);
    // Said plainly: the service is busy or down, which is not the child's doing and not a fault in the lesson.
    default: return fail('ai_unavailable', service ? `${name} is very busy right now, so it could not answer. Wait a minute and press Try again. A grown-up can also choose another AI teacher for you in the Parent area.` : 'The AI teacher is not reachable right now. Please try again in a moment.', true);
  }
}

function sleepFor(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const finish = () => { clearTimeout(timer); signal.removeEventListener('abort', finish); resolve(); };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
  });
}

function replyKey(request: TeachRequest, identity: string): string {
  const tidy = (value = '') => value.toLowerCase().replace(/\s+/g, ' ').replace(/[?!.\s]+$/, '').trim();
  return createHash('sha256').update(JSON.stringify([
    identity, request.studentRef, request.grade, request.course ?? '', request.board ?? '', request.language, request.mode, tidy(request.message), request.topicId ?? '',
    // All that was on screen and the question before: a half question means something else when these change.
    request.lesson ?? '', request.before ?? '', request.history.map((h) => tidy(h.question)).filter((q) => q !== tidy(request.message)).at(-1) ?? '',
    request.subjects ?? [], request.material ?? '', request.style ?? '',
    // Asking again after "I don't understand" must not be served the explanation that did not work.
    request.teaching ? [request.teaching.intent, request.teaching.attempt, request.teaching.tried.map((t) => `${t.name}|${t.method ?? ''}`)] : '',
  ])).digest('hex');
}

/** The teacher. Steps are shaped to the student's learning style whichever source they come from. */
export function teach(asked: TeachRequest, deps: EngineDeps): AsyncGenerator<TeachEvent> {
  return shapeEvents(teachSteps(asked, deps), asked.style);
}

async function* teachSteps(asked: TeachRequest, deps: EngineDeps): AsyncGenerator<TeachEvent> {
  // Answer in the language the child just asked in, not only the saved choice.
  // An entrance-exam course is taught at Class 12 level whatever class the profile says.
  const course = courseById(asked.course);
  const request: TeachRequest = { ...asked, grade: course?.kind === 'exam' ? 'c12' : asked.grade, language: replyLanguage(asked.message, asked.language, asked.mode) };
  const started = Date.now();
  const now = deps.now ?? (() => new Date());
  const done = (extra: Partial<Extract<TeachEvent, { type: 'done' }>['timing']> = {}, usage?: { inputTokens: number; outputTokens: number }): TeachEvent =>
    ({ type: 'done', timing: { totalMs: Date.now() - started, ...extra }, usage });
  const note = (work: Promise<unknown>) => work.catch((e) => console.error('Could not record usage:', e));

  const upper = isUpperSchool(request.grade);
  const screened = screenQuestion(request.message, request.grade);
  if (screened.action !== 'allow') {
    yield { type: 'meta', source: 'safety', title: screened.action === 'support' ? 'You can get help' : 'Let us learn' };
    yield { type: 'step', step: { say: screened.reply, actions: [{ do: 'show', id: 'safety', visual: { kind: 'note', text: screened.action === 'support' ? 'Tell a trusted grown-up. Childline: 1098' : 'Ask me about your lessons', style: 'heading' } }] } };
    yield done();
    return;
  }
  if (!course && isUnrelated(screened.message, request.grade)) {
    yield* offTopic(request.language);
    yield done();
    return;
  }
  const safeRequest: TeachRequest = redactContext({ ...request, message: screened.message });
  // What the child stated about a group of things (how many, which colours) is drawn and said from those facts alone.
  // The AI is not asked: it could add a fifth apple or paint one red. Nothing unstated is ever filled in.
  // A half doubt ("that one how") states nothing new: it goes to the teacher, not to the drawing of the facts again.
  if (!course && request.language === 'en' && !upper && !(request.mode === 'doubt' && asksSomething(safeRequest.message))) {
    const facts = readFacts([request.lesson?.request ?? '', ...request.history.map((h) => h.question), safeRequest.message].filter(Boolean));
    if (facts) {
      if (!facts.ok) {
        yield { type: 'clarify', question: facts.question, options: [] };
        yield done();
        return;
      }
      const lesson = factsLesson(facts);
      const issues = verifyLesson(facts, lesson.steps);
      if (!issues.length) {
        yield* builtin(lesson, request.language);
        await note(deps.ledger.recordBuiltin(request.studentRef, Date.now() - started));
        yield done({ firstStepMs: Date.now() - started });
        return;
      }
      console.error(`The lesson built from the child's facts did not match them: ${issues[0]}`);
    }
  }
  const topic = request.topicId ? findTopic(request.topicId) : undefined;

  const intent = understand({ message: safeRequest.message, grade: request.grade, mode: request.mode, focus: request.lesson?.focus });
  if (!course && intent.kind === 'builtin' && !topicApproved(intent.topic, request.subjects)) {
    yield* offTopic(request.language);
    yield done();
    return;
  }
  // A vague "why?" is better answered by the AI, which sees the whole lesson. Built-in
  // lessons and questions are English, so other languages go to the AI as well.
  const english = request.language === 'en';
  // A question about an uploaded page can only be answered by the AI, which is given the page.
  // A follow-up ("another example", "I don't understand") is taught by the AI as well: a built-in lesson would only repeat itself.
  const followUp = Boolean(request.teaching && isFollowUp(request.teaching.intent));
  const preferAI = (deps.provider !== null || Boolean(deps.chain?.length)) && (Boolean(course) || !english || Boolean(request.material) || followUp || deps.config.teachingMode === 'ai-first' || isVagueDoubt(safeRequest.message));

  if (intent.kind === 'builtin' && !preferAI && !request.material && !course) {
    yield* builtin(intent.lesson, request.language);
    await note(deps.ledger.recordBuiltin(request.studentRef, Date.now() - started));
    yield done({ firstStepMs: Date.now() - started });
    return;
  }
  // A Tamil or Telugu child who only says they do not understand, with no lesson open, is asked which lesson, in their language.
  if ((request.language === 'ta' || request.language === 'te') && !request.lesson && !request.material && !request.teaching && isVagueDoubt(safeRequest.message)) {
    const ask = localClarify(request.language, isEarlyYears(request.grade), upper);
    yield { type: 'clarify', question: ask.question, options: ask.options };
    yield done();
    return;
  }
  if (intent.kind === 'clarify' && !request.material && !course && (english || !preferAI)) {
    yield { type: 'clarify', question: intent.question, options: intent.options };
    yield done();
    return;
  }

  // From here on the AI teacher is needed. A built-in lesson stands in if it cannot be used.
  // Nothing built in can stand for a page of the student's own book.
  const fallback = intent.kind === 'builtin' && !request.material && !course ? intent.lesson : null;
  function* instead(error: TeachEvent): Generator<TeachEvent> {
    if (fallback) yield* builtin(fallback, request.language);
    else yield error;
    yield done();
  }
  const identity = deps.config.ai.identity;
  const links: Link[] = [
    ...(deps.provider ? [{ provider: deps.provider, backup: deps.backup ?? null, key: identity }] : []),
    ...(deps.chain ?? []).map((c) => ({ provider: c.provider, backup: c.backup ?? null, key: c.identity })),
  ];
  if (!links.length) {
    // With the key in place, only a grown-up's approval is what is left: say so.
    const why = deps.config.ai.blocked.length && !deps.config.ai.missing.length
      ? 'The AI teacher is switched off until a grown-up approves it. The Parent area shows what is still needed.'
      : 'This question needs the AI teacher, which is not set up yet. A grown-up can finish the setup in the Parent area.';
    yield* instead(fail('ai_not_configured', upper ? why : `${why} Letters, counting, sums, shapes and fractions work without it.`, false));
    return;
  }
  if (!(await deps.authorise())) {
    yield* instead(fail('access_required', 'A grown-up needs to unlock the AI teacher in the Parent area.', false));
    return;
  }

  // A provider the parent has not agreed to is skipped without a word: nothing about the child reaches it.
  const eligible: Link[] = [];
  try {
    for (const l of links) if (!deps.consent || await deps.consent(l.provider.id, false)) eligible.push(l);
  } catch (error) {
    if (!(error instanceof StorageUnavailable)) throw error;
    console.error(`Permission could not be read: ${error.detail}`);
    yield* instead(fail('ai_unavailable', STORAGE_DOWN, true));
    return;
  }
  if (!eligible.length) {
    const what = request.material ? 'the AI teacher and uploaded books' : 'the AI teacher';
    yield* instead(fail('consent_required', `A grown-up needs to give permission for ${what} in the Parent area.`, false));
    return;
  }

  // The same question is never paid for twice.
  const key = replyKey(safeRequest, identity);
  for (;;) {
    let earlier: Settled | undefined;
    const stored = deps.replies.get(key);
    if (stored) earlier = { events: stored };
    else {
      const pending = deps.replies.pending(key);
      if (!pending) break;
      earlier = await Promise.race([pending, new Promise<undefined>((r) => deps.signal.addEventListener('abort', () => r(undefined), { once: true }))]);
      if (deps.signal.aborted) return;
    }
    if (earlier && 'events' in earlier) {
      await note(deps.ledger.recordProvider({ cacheHits: 1 }));
      yield* earlier.events;
      yield done();
      return;
    }
    if (earlier && 'failed' in earlier) { yield* instead(earlier.failed); return; }
  }

  const release = deps.replies.claim(key);
  let settled: Settled = null;
  let turn: (() => void) | null | undefined;
  try {
    // A provider that is used up or paused is passed over at once. The child is told only when every one of them is.
    const live: Link[] = [];
    let holds: Pause[] = [];
    const sleep = deps.sleep ?? sleepFor;
    for (let round = 0; ; round++) {
      live.length = 0;
      holds = [];
      for (const l of eligible) {
        const held = await deps.ledger.pause(l.key);
        if (held) holds.push(held);
        else live.push(l);
      }
      // Every provider is only resting for a few seconds: wait for the first to come back instead of turning the child away.
      const soonest = holds.length ? Math.min(...holds.map((h) => new Date(h.until).getTime() - now().getTime())) : Infinity;
      if (live.length || round >= 1 || !holds.every((h) => h.reason === 'rate_limit') || soonest > SHORT_LIMIT_MS) break;
      await sleep(Math.max(soonest, 0) + 250, deps.signal);
      if (deps.signal.aborted) return;
    }
    if (!live.length) {
      const error = holds.every((h) => h.reason === 'quota') ? quotaError(upper) : busyError();
      settled = { failed: error };
      yield* instead(error);
      return;
    }
    // Wait for a turn before counting the question, so a child turned away loses nothing.
    turn = deps.slots ? await deps.slots.acquire(deps.signal) : undefined;
    if (deps.signal.aborted) return;
    if (turn === null) {
      await note(deps.ledger.recordTurnedAway('ai'));
      const error = busyError();
      settled = { failed: error };
      yield* instead(error);
      return;
    }
    const verdict = await deps.ledger.reserve({ kind: 'ai', studentRef: request.studentRef, sessionRef: request.sessionRef, clientKey: deps.clientKey });
    if (!verdict.ok) {
      const error = fail(verdict.code, verdict.message, verdict.code === 'rate_limited');
      settled = { failed: error };
      yield* instead(error);
      return;
    }

    // The drawings made from words alone are counting pictures, so the older classes keep the model's own.
    const planner = upper || course ? 'model' : deps.config.animationPlanner;
    const section: SectionIndex = new Map();
    const shown: TeachEvent[] = [];
    let steps = 0;
    let titled = false;
    let replied = false;
    let rejected: string[] = [];
    let redrawn = 0;
    let inputTokens = 0;
    let outputTokens = 0;
    let outputChars = 0;
    let firstTokenMs: number | undefined;
    let firstStepMs: number | undefined;
    let ok = false;
    let link = live[0];
    let primary = link.provider;
    let provider = primary;
    let primaryCalls = 0;
    let retries = 0;
    let unreadable = 0;
    // This round of the chain: the waits the providers named, and whether every failure was only a rate limit.
    let limitWaits: (number | undefined)[] = [];
    let onlyLimits = true;
    let limitRounds = 0;
    // The next provider that can still answer: not paused, with the parent's permission already read.
    const nextLive = async (): Promise<Link | null> => {
      for (const l of live.slice(live.indexOf(link) + 1)) if (!(await deps.ledger.pause(l.key))) return l;
      return null;
    };
    // Stop calling a provider until there is a point in calling again, so the next question does not wait on it.
    const rest = async (l: Link, error: AIError) => {
      if (error.local) return;
      if (error.kind === 'quota_exhausted') await deps.ledger.setPause(l.key, quotaResumeAt(l.provider.id, error.retryAfterMs, now()), 'quota');
      // A wait the provider named is kept as it is (a few seconds is common on Groq's free plan); without one, half a minute.
      else if (error.kind === 'rate_limited') await deps.ledger.setPause(l.key, new Date(now().getTime() + Math.min(10 * 60_000, Math.max(LEAST_REST_MS, error.retryAfterMs ?? 30_000))), 'rate_limit');
      else await deps.ledger.setPause(l.key, new Date(now().getTime() + 60_000), 'outage');
    };
    const teacherTimeout = (p: AIProvider) => (p === live[0].provider ? deps.config.ai.timeoutMs : (deps.config.teachers as Partial<Record<string, { timeoutMs: number }>> | undefined)?.[p.id]?.timeoutMs ?? deps.config.ai.timeoutMs);
    const show = (event: TeachEvent) => { shown.push(event); return event; };
    const meta = (title: string, strategy?: unknown) => {
      titled = true;
      return show({ type: 'meta', source: 'ai', title: title.slice(0, 90), model: provider.model, strategy: readStrategy(strategy) });
    };

    try {
      while (!replied) {
        const usingPrimary = provider === primary;
        // A second model of the same service counts against the same caps.
        const sameService = provider.id === primary.id;
        if (usingPrimary && primaryCalls >= MAX_CALLS) break;
        if (sameService) {
          const counted = await deps.ledger.countCall(deps.config.callCaps, provider.id);
          if (counted !== 'ok') throw new AIError(counted === 'daily' ? 'quota_exhausted' : 'rate_limited', `The ${counted} call cap set for this server is reached.`, { local: true });
          primaryCalls++;
        }
        const parser = new JsonObjectStream();
        const prompt = [buildUserPrompt({ ...safeRequest, subjects: safeRequest.subjects?.length ? safeRequest.subjects : subjectsFor(request.grade) }, {
          topicTitle: topic?.title,
          outcomes: topic?.goals,
          retryNote: unreadable ? rejected[0] ?? 'no readable steps' : undefined,
          localDrawing: planner === 'local',
          book: deps.book,
        }), boardLine(request.grade, request.board)].filter(Boolean).join('\n');
        rejected = [];
        const system = systemPrompt(provider.replyRules);
        let attemptInput = 0;
        let attemptOutput = 0;
        let attemptChars = 0;
        const timeout = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const arm = () => {
          clearTimeout(timer);
          // Reset on every chunk: only silence counts as a timeout.
          timer = setTimeout(() => timeout.abort(new Error('timeout')), teacherTimeout(provider));
        };
        let failure: AIError | undefined;
        if (deps.consent && !(await deps.consent(provider.id, true))) throw new AIError('unavailable', 'Permission to use this provider was withdrawn.', { local: true });
        try {
          arm();
          for await (const chunk of provider.stream({ system, prompt, maxTokens: MAX_OUTPUT_TOKENS,
            // A doubt is a short answer to a muddled question, and an upper-school lesson has derivations and
            // calculations: a wrong sentence there does the most harm, so both get more thought.
            effort: request.mode === 'doubt' || upper ? 'medium' : undefined, signal: AbortSignal.any([deps.signal, timeout.signal]) })) {
            arm();
            if (chunk.type === 'usage') {
              attemptInput = chunk.inputTokens;
              attemptOutput = chunk.outputTokens;
              continue;
            }
            firstTokenMs ??= Date.now() - started;
            attemptChars += chunk.text.length;
            for (const object of parser.push(chunk.text)) {
              // A whole answer can arrive at once: nothing more is shown after an interruption.
              if (deps.signal.aborted) break;
              const value = object as Record<string, unknown>;
              // The words of this reply are the app's own, whatever else the model wrote.
              if (value.offTopic === true && steps === 0 && !replied) {
                replied = true;
                for (const event of offTopic(request.language, titled)) yield show(event);
                titled = true;
                continue;
              }
              if (!('say' in value)) {
                if (typeof value.title === 'string' && !titled) { if (!outputProblem(value.title)) yield meta(value.title, value.strategy); continue; }
                if (typeof value.clarify === 'string' && steps === 0) {
                  const options = Array.isArray(value.options) ? value.options.filter((o): o is string => typeof o === 'string').slice(0, 4) : [];
                  const problem = [value.clarify, ...options].map(outputProblem).find(Boolean);
                  if (problem) { rejected.push(problem); continue; }
                  replied = true;
                  yield show({ type: 'clarify', question: value.clarify.slice(0, 200), options: options.map((o) => o.slice(0, 80)) });
                  continue;
                }
                if (typeof value.decline === 'string' && steps === 0 && !outputProblem(value.decline)) {
                  replied = true;
                  if (!titled) { titled = true; yield show({ type: 'meta', source: 'safety', title: 'Let us learn' }); }
                  yield show({ type: 'step', step: { say: value.decline.slice(0, 400), actions: [] } });
                  continue;
                }
                rejected.push('an object was not a teaching step');
                continue;
              }
              if (steps >= MAX_STEPS[request.mode]) continue;
              const result = stepFromReply(value, section, planner);
              if (!result.ok) { rejected.push(result.reason); continue; }
              const problem = stepProblem(result.step);
              if (problem) { rejected.push(problem); continue; }
              if (result.replaced) redrawn++;
              if (!titled) yield meta((request.mode === 'lesson' && topic?.title) || safeRequest.message);
              steps++;
              replied = true;
              firstStepMs ??= Date.now() - started;
              yield show({ type: 'step', step: result.step });
            }
          }
        } catch (error) {
          if (deps.signal.aborted) throw error;
          if (timeout.signal.aborted) failure = new AIError('timeout', 'The AI service was silent for too long.');
          else if (error instanceof AIError) failure = error;
          else throw error;
        } finally {
          clearTimeout(timer);
          // A cut-off stream never reports final usage, so estimate it. Once the answer
          // starts, or the request is dropped by us (an interruption or a time limit),
          // the service may have read it all and written an answer, reasoning included.
          const cutOff = attemptChars > 0 || deps.signal.aborted || timeout.signal.aborted;
          const output = attemptOutput || (cutOff ? Math.max(CUT_OFF_OUTPUT_TOKENS, Math.ceil(attemptChars / CHARS_PER_TOKEN)) : 0);
          const input = attemptInput || (cutOff ? Math.ceil((system.length + prompt.length) / CHARS_PER_TOKEN) : 0);
          outputChars += attemptChars;
          inputTokens += input;
          outputTokens += output;
          if (sameService) await note(deps.ledger.recordProvider({ inputTokens: input, outputTokens: output }));
          if (provider.allowance) await note(deps.ledger.recordAllowance(provider.model, provider.allowance));
        }
        if (deps.signal.aborted) return;
        if (!failure) {
          // One more try, only if nothing at all could be shown, then the second model of the same service.
          if (!replied && ++unreadable >= 2) {
            if (!usingPrimary || !link.backup || link.backup.id !== primary.id) break;
            if (deps.consent && !(await deps.consent(link.backup.id, false))) break;
            provider = link.backup;
            unreadable = 1;
          }
          continue;
        }

        if (failure.kind === 'rate_limited' && !failure.local) limitWaits.push(failure.retryAfterMs);
        else onlyLimits = false;
        if (usingPrimary && !failure.local) {
          if (failure.kind === 'rate_limited') await note(deps.ledger.recordProvider({ rateLimited: 1 }));
          if (failure.kind === 'quota_exhausted') await note(deps.ledger.recordProvider({ quotaExhausted: 1 }));
        }
        // Nothing on the board yet: temporary trouble is retried, a little later each time.
        const sameServiceBackup = link.backup?.id === primary.id;
        // Groq counts each model's minute separately, so a minute-limit on the main model is not a reason to make the child wait: the
        // second model on the same account answers at once. A used-up day, a refused key or anyone else's limit is still not got round.
        const minuteLimitOnGroq = failure.kind === 'rate_limited' && primary.id === 'groq' && sameServiceBackup && !failure.local;
        // A rate limit that names its wait is not retried here: the whole chain waits for the soonest provider below, and asks again.
        const temporary = failure.kind === 'unavailable' || (failure.kind === 'rate_limited' && !minuteLimitOnGroq && failure.retryAfterMs === undefined);
        const wait = failure.retryAfterMs ?? 0;
        // With another provider ready to answer, this one is not waited for.
        const next = !replied && !failure.local && SWITCH_KINDS.has(failure.kind) ? await nextLive() : null;
        if (!replied && usingPrimary && temporary && !failure.local && primaryCalls < MAX_CALLS && wait <= LONGEST_WAIT_MS && !next) {
          const backoff = 1000 * 2 ** retries++ + Math.floor(Math.random() * 500);
          await sleep(Math.max(backoff, wait), deps.signal);
          if (deps.signal.aborted) return;
          continue;
        }
        // The backup covers outages, and a missing model or a request Groq rejected on the same service. It never gets around a quota, a limit or a refusal.
        const rejectedByGroq = failure.kind === 'bad_request' && primary.id === 'groq' && sameServiceBackup;
        const outage = failure.kind === 'unavailable' || failure.kind === 'timeout' || (failure.kind === 'model_unavailable' && sameServiceBackup) || rejectedByGroq || minuteLimitOnGroq;
        if (!replied && usingPrimary && link.backup && outage && !failure.local && (!deps.consent || await deps.consent(link.backup.id, false))) {
          // A grown-up is still told why the first model was passed over.
          if (failure.kind === 'model_unavailable' || failure.kind === 'bad_request') deps.onProblem?.(failure.message);
          console.error(`Primary AI unavailable, using the backup: ${failure.message}`);
          provider = link.backup;
          continue;
        }
        // This provider cannot answer now (a limit, a used-up day, an outage): the next one in the chain does, and the next question skips this one.
        if (next) {
          console.error(`${provider.id} could not answer (${failure.kind}), trying ${next.provider.id}.`);
          await note(rest(link, failure));
          link = next;
          primary = next.provider;
          provider = primary;
          primaryCalls = 0;
          retries = 0;
          unreadable = 0;
          continue;
        }
        // Every provider was only rate limited, for a few seconds: wait for the soonest and ask the chain again.
        if (!replied && onlyLimits && failure.kind === 'rate_limited' && !failure.local && limitRounds < SHORT_LIMIT_ROUNDS) {
          const shortest = Math.min(...limitWaits.map((w) => w ?? SHORT_LIMIT_MS + 1));
          if (shortest <= SHORT_LIMIT_MS) {
            limitRounds++;
            await sleep(Math.max(shortest, LEAST_REST_MS) + 250, deps.signal);
            if (deps.signal.aborted) return;
            limitWaits = [];
            link = live[0];
            primary = link.provider;
            provider = primary;
            primaryCalls = 0;
            retries = 0;
            unreadable = 0;
            continue;
          }
        }
        throw failure;
      }
      if (!replied) {
        const error = fail('ai_invalid_response', 'The teacher\'s answer did not come through properly. Please ask again.', true);
        settled = { failed: error };
        yield error;
      } else {
        ok = true;
        if (rejected.length && steps > 0) yield show({ type: 'notice', message: 'A part of the answer was left out because it did not pass the accuracy check.' });
        if (redrawn) yield show({ type: 'notice', message: REDRAWN_NOTICE[request.language] ?? REDRAWN_NOTICE.en });
        settled = { events: shown };
      }
    } catch (error) {
      if (deps.signal.aborted) return;
      let reply: TeachEvent;
      if (error instanceof AIError) {
        console.error(`AI provider error (${error.kind}): ${error.message}`);
        if (provider === primary && !error.local) {
          // Stop calling until there is a point in calling again.
          if (error.kind === 'quota_exhausted' || error.kind === 'rate_limited') await note(rest(link, error));
        }
        if (['auth', 'bad_request', 'model_unavailable', 'quota_exhausted'].includes(error.kind)) deps.onProblem?.(error.message);
        reply = studentError(error, provider.id, upper);
      } else {
        console.error('Teaching engine error:', error);
        reply = fail('internal', 'Something went wrong while preparing the answer. Please try again.', true);
      }
      settled = { failed: reply };
      yield reply;
    } finally {
      await note(deps.ledger.settle(verdict.reservation, {
        model: provider.model, inputTokens, outputTokens, ok: ok || (deps.signal.aborted && outputChars > 0), firstTokenMs, totalMs: Date.now() - started,
      }));
    }
    yield done({ firstTokenMs, firstStepMs }, { inputTokens, outputTokens });
  } finally {
    turn?.();
    release(settled);
  }
}

/** The teacher's own note of how it chose to teach, kept only if it is plain, short text. */
function readStrategy(raw: unknown): Extract<TeachEvent, { type: 'meta' }>['strategy'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const { name, method, why } = raw as Record<string, unknown>;
  const text = (value: unknown, max: number) => (typeof value === 'string' && value.trim() && !outputProblem(value) ? value.trim().slice(0, max) : undefined);
  const named = text(name, 60);
  return named ? { name: named, method: text(method, 30) ?? 'unspecified', why: text(why, 160) } : undefined;
}

/** Earlier questions and board text travel with a doubt, so they are cleaned too. */
function redactContext(request: TeachRequest): TeachRequest {
  const clean = redactPersonal;
  const optional = (value?: string) => (value === undefined ? undefined : clean(value));
  const { lesson } = request;
  return {
    ...request,
    history: request.history.map((h) => ({ question: clean(h.question), answer: clean(h.answer) })),
    before: request.before && { question: clean(request.before.question), clarify: optional(request.before.clarify) },
    lesson: lesson && {
      ...lesson,
      title: clean(lesson.title),
      request: clean(lesson.request),
      recentNarration: lesson.recentNarration.map(clean),
      currentNarration: optional(lesson.currentNarration),
      sentence: optional(lesson.sentence),
      board: optional(lesson.board),
      check: lesson.check && { ...lesson.check, question: clean(lesson.check.question), choices: lesson.check.choices.map(clean), chosen: optional(lesson.check.chosen), answer: optional(lesson.check.answer) },
      main: lesson.main && { title: clean(lesson.main.title), request: clean(lesson.main.request), saying: optional(lesson.main.saying), board: optional(lesson.main.board) },
    },
  };
}

/** The fixed reply to a question that is not school learning in an approved subject. */
function* offTopic(language: TeachRequest['language'], titled = false): Generator<TeachEvent> {
  if (!titled) yield { type: 'meta', source: 'safety', title: 'Let us learn' };
  yield { type: 'step', step: { say: offTopicReply(language), actions: [{ do: 'show', id: 'safety', visual: { kind: 'note', text: 'Back to our lesson', style: 'heading' } }] } };
}

/** Said before an English lesson shown to someone who chose another language. */
const ENGLISH_ONLY: Partial<Record<TeachRequest['language'], string>> = {
  ta: 'இந்தப் பாடம் ஆங்கிலத்தில் மட்டுமே உள்ளது. (This lesson is in English only.)',
  te: 'ఈ పాఠం ఇంగ్లీష్‌లో మాత్రమే ఉంది. (This lesson is in English only.)',
};

/** Built-in lessons pass through the same validation as AI output. */
function* builtin(lesson: { title: string; steps: unknown[] }, language: TeachRequest['language']): Generator<TeachEvent> {
  const warning = ENGLISH_ONLY[language];
  if (warning) yield { type: 'notice', message: warning };
  yield { type: 'meta', source: 'builtin', title: lesson.title };
  const section: SectionIndex = new Map();
  for (const raw of lesson.steps) {
    const result = validateStep(raw, section);
    if (result.ok) yield { type: 'step', step: result.step };
    else console.error(`Built-in lesson "${lesson.title}" produced an invalid step: ${result.reason}`);
  }
}
