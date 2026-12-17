import { COURSE_IDS } from '../courses';
import { z } from 'zod';
import { SUBJECT_IDS } from '../curriculum/types';
import { asClass, BOARD_IDS, GRADE_IDS } from '../grades';
import { LANGUAGE_IDS } from '../languages';
import { FocusSchema, StepSchema } from '../scene/schema';
import { INTENTS } from './pedagogy';
import { LEARNING_STYLES } from './style';

/** What the browser sends. The server keeps no lesson state between requests. */
export const TeachRequestSchema = z.object({
  grade: z.enum(GRADE_IDS).transform(asClass),
  language: z.enum(LANGUAGE_IDS).default('en'),
  mode: z.enum(['lesson', 'doubt']),
  /** A programming or entrance-exam course the student chose. */
  course: z.enum(COURSE_IDS).optional(),
  /** The school board whose books this child follows. */
  board: z.enum(BOARD_IDS).optional(),
  /** How this student likes to be taught: animation (default), written only, or audio. */
  style: z.enum(LEARNING_STYLES).optional(),
  message: z.string().trim().min(1).max(500),
  topicId: z.string().max(120).optional(),
  /** A page of an uploaded book to teach from. The server reads the text itself. */
  material: z.object({ id: z.string().regex(/^[A-Za-z0-9-]{8,64}$/), page: z.number().int().min(1).max(2000) }).optional(),
  /** Subjects a grown-up approved. All school subjects when absent. */
  subjects: z.array(z.enum(SUBJECT_IDS)).max(SUBJECT_IDS.length).optional(),
  /** Context of the lesson that was interrupted. */
  lesson: z.object({
    title: z.string().max(120),
    request: z.string().max(500),
    recentNarration: z.array(z.string().max(600)).max(8).default([]),
    currentNarration: z.string().max(600).optional(),
    board: z.string().max(2000).optional(),
    focus: FocusSchema.optional(),
    /** Which step was on screen when the doubt was raised, and what the teacher was doing then. */
    step: z.object({ number: z.number().int().min(1).max(99), of: z.number().int().min(1).max(99).optional() }).optional(),
    when: z.enum(['speaking', 'check', 'returning', 'finished', 'waiting', 'error']).optional(),
    /** The one sentence being spoken, when the step has several. */
    sentence: z.string().max(300).optional(),
    check: z.object({ question: z.string().max(160), choices: z.array(z.string().max(60)).max(4), chosen: z.string().max(60).optional(), answer: z.string().max(60).optional() }).optional(),
    /** The lesson underneath, when the doubt is about the answer to an earlier doubt. */
    main: z.object({ title: z.string().max(120), request: z.string().max(200), saying: z.string().max(300).optional(), board: z.string().max(600).optional() }).optional(),
  }).optional(),
  /** What the child had just asked that this message adds to or replies to. */
  before: z.object({ question: z.string().max(500), clarify: z.string().max(200).optional() }).optional(),
  history: z.array(z.object({ question: z.string().max(500), answer: z.string().max(600) })).max(6).default([]),
  /** What the child is asking of the teacher, and which ways of teaching this idea have already been used. */
  teaching: z.object({
    intent: z.enum(INTENTS),
    attempt: z.number().int().min(0).max(12),
    tried: z.array(z.object({ name: z.string().max(60), method: z.string().max(30).optional(), visuals: z.array(z.string().max(20)).max(8).default([]) })).max(4).default([]),
    /** For a wrong answer to a check question: what was asked, what was chosen, what is right, and what the teacher had just said. */
    answer: z.object({ question: z.string().max(160), chosen: z.string().max(80), correct: z.string().max(80), said: z.string().max(300) }).optional(),
  }).optional(),
  studentRef: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  sessionRef: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
});
export type TeachRequest = z.infer<typeof TeachRequestSchema>;
export type TeachRequestInput = z.input<typeof TeachRequestSchema>;

export const ERROR_CODES = [
  'bad_request', 'ai_not_configured', 'access_required', 'consent_required', 'rate_limited', 'budget_reached', 'quota_exhausted',
  'ai_unavailable', 'ai_setup', 'ai_invalid_response', 'ai_timeout', 'network', 'internal',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** One line of the newline-delimited JSON response stream. */
export const TeachEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('meta'), source: z.enum(['builtin', 'ai', 'safety']), title: z.string(), model: z.string().optional(),
    /** How the teacher chose to teach this: remembered, so an unsuccessful way is not used again. */
    strategy: z.object({ name: z.string().min(1).max(60), method: z.string().max(30), why: z.string().max(160).optional() }).optional(),
  }),
  z.object({ type: z.literal('step'), step: StepSchema }),
  z.object({ type: z.literal('clarify'), question: z.string(), options: z.array(z.string()).max(4) }),
  z.object({ type: z.literal('notice'), message: z.string() }),
  z.object({ type: z.literal('error'), code: z.enum(ERROR_CODES), message: z.string(), retryable: z.boolean() }),
  z.object({
    type: z.literal('done'),
    timing: z.object({ firstTokenMs: z.number().optional(), firstStepMs: z.number().optional(), totalMs: z.number() }),
    usage: z.object({ inputTokens: z.number(), outputTokens: z.number() }).optional(),
  }),
]);
export type TeachEvent = z.infer<typeof TeachEventSchema>;
