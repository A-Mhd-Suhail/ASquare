/**
 * The shared contract for written work, used by Live Test and Upload Paper alike.
 * Every position is a PAGE coordinate: x and y run from 0 (left, top) to 1 (right, bottom)
 * of the paper itself, not of the camera picture, so a mark stays on the same words
 * however the paper or camera moves.
 */
import { z } from 'zod';

const unit = z.number().min(0).max(1);

export const PageBox = z.object({ x: unit, y: unit, w: unit, h: unit });
export type PageBox = z.infer<typeof PageBox>;
export const PagePoint = z.object({ x: z.number(), y: z.number() });
export type PagePoint = z.infer<typeof PagePoint>;

/** What happened to one step. "alternate" is right work done a different way. */
export const StepClass = z.enum(['correct', 'wrong', 'partial', 'incomplete', 'unreadable', 'alternate', 'noted']);
export type StepClass = z.infer<typeof StepClass>;

export const MistakeCategory = z.enum(['calculation', 'carry_borrow', 'operation_sign', 'copying', 'place_value', 'final_answer', 'comparison', 'rubric']);
export type MistakeCategory = z.infer<typeof MistakeCategory>;

export const TeachingAction = z.enum(['recheck_step', 'teach_carry', 'teach_borrow', 'point_out_sign', 'recopy', 'teach_place_value', 'check_final_answer', 'review_with_teacher']);
export type TeachingAction = z.infer<typeof TeachingAction>;

export const Step = z.object({
  id: z.string().min(1).max(40),
  index: z.number().int().min(0),
  page: z.number().int().min(0).default(0),
  text: z.string().max(200),
  confidence: unit,
  bbox: PageBox.nullable(),
  status: StepClass,
});
export type Step = z.infer<typeof Step>;

/** A small question the teacher asks about the mistake, with the answer when it can be calculated. */
export const TeachQuestion = z.object({ prompt: z.string().max(200), expected: z.string().max(40).nullable() });
export type TeachQuestion = z.infer<typeof TeachQuestion>;

export const Mistake = z.object({
  id: z.string().min(1).max(60),
  stepId: z.string().min(1).max(40),
  page: z.number().int().min(0).default(0),
  recognizedText: z.string().max(200),
  category: MistakeCategory,
  confidence: unit,
  /** Null when the steps were typed, so there is no place on any paper. */
  bbox: PageBox.nullable(),
  explanation: z.string().min(1).max(400),
  correctMethod: z.string().min(1).max(600),
  /** What should be written in place of the wrong line. Empty when there is nothing single to write. */
  correction: z.string().max(200).default(''),
  concept: z.string().min(1).max(200),
  nextAction: TeachingAction,
  question: TeachQuestion,
});
export type Mistake = z.infer<typeof Mistake>;

/** "needs_review" is for subjects the app cannot check by calculation and has no answer key for. */
export const OverallStatus = z.enum(['correct', 'has_mistakes', 'partial', 'incomplete', 'unreadable', 'needs_review']);
export type OverallStatus = z.infer<typeof OverallStatus>;

export const Evaluation = z.object({
  /** Each analysis gets a higher version; an answer for an older one is dropped. */
  version: z.number().int().min(0),
  status: OverallStatus,
  steps: z.array(Step).max(200),
  mistakes: z.array(Mistake).max(100),
  /** Counts only. The app never invents a score or a grade. */
  counts: z.object({ correct: z.number().int(), wrong: z.number().int(), unreadable: z.number().int(), incomplete: z.number().int(), alternate: z.number().int() }),
});
export type Evaluation = z.infer<typeof Evaluation>;

/** What a reader returns for one picture of paper: lines with places, in page coordinates. */
export const ReadLines = z.object({
  lines: z.array(z.object({ text: z.string().max(200), confidence: unit, box: z.tuple([unit, unit, unit, unit]).optional() })).max(60),
  reader: z.enum(['device', 'ai']).optional(),
  note: z.string().optional(),
});
export type ReadLines = z.infer<typeof ReadLines>;

/** Parses the unknown; throws a ZodError that names the field that is wrong. */
export const parseEvaluation = (value: unknown): Evaluation => Evaluation.parse(value);
export const boxFrom = (b: readonly [number, number, number, number] | undefined | null): PageBox | null => (b ? { x: clamp(b[0]), y: clamp(b[1]), w: clamp(b[2]), h: clamp(b[3]) } : null);
const clamp = (n: number) => Math.min(1, Math.max(0, n));
