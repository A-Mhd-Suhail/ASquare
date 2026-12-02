import { z } from 'zod';
import { SUBJECT_IDS } from '../curriculum/types';
import { asClass, GRADE_IDS } from '../grades';
import { LANGUAGE_IDS } from '../languages';
import { FocusSchema, StepSchema } from '../scene/schema';

/** What the browser sends. The server keeps no lesson state between requests. */
export const TeachRequestSchema = z.object({
  grade: z.enum(GRADE_IDS).transform(asClass),
  language: z.enum(LANGUAGE_IDS).default('en'),
  mode: z.enum(['lesson', 'doubt']),
  message: z.string().trim().min(1).max(500),
  topicId: z.string().max(80).optional(),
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
  }).optional(),
  history: z.array(z.object({ question: z.string().max(500), answer: z.string().max(600) })).max(6).default([]),
  studentRef: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  sessionRef: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
});
export type TeachRequest = z.infer<typeof TeachRequestSchema>;
export type TeachRequestInput = z.input<typeof TeachRequestSchema>;
export type LessonContext = NonNullable<TeachRequest['lesson']>;

export const ERROR_CODES = [
  'bad_request', 'ai_not_configured', 'access_required', 'consent_required', 'rate_limited', 'budget_reached', 'quota_exhausted',
  'ai_unavailable', 'ai_setup', 'ai_invalid_response', 'ai_timeout', 'network', 'internal',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** One line of the newline-delimited JSON response stream. */
export const TeachEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('meta'), source: z.enum(['builtin', 'ai', 'safety']), title: z.string(), model: z.string().optional() }),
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
