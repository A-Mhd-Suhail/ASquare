import { z } from 'zod';
import { ICON_NAMES } from './icons';

/** The colours a child can state for the things on the board; `unknown` is drawn as a plain outline, never as a colour. */
export const PAINT_NAMES = ['red', 'green', 'yellow', 'orange', 'brown', 'blue', 'pink', 'purple', 'white', 'black', 'unknown'] as const;

/**
 * The scene description language. This is the ONLY thing the teaching board
 * understands: AI output is parsed into these shapes or rejected. Nothing here
 * can carry markup or code.
 */

export const SHAPES = ['circle', 'square', 'triangle', 'rectangle', 'pentagon', 'hexagon', 'oval', 'star', 'rhombus', 'semicircle'] as const;
export const BODY_PARTS = ['head', 'brain', 'eyes', 'ears', 'nose', 'mouth', 'lungs', 'heart', 'stomach', 'hands', 'legs'] as const;
export const PLANT_PARTS = ['root', 'stem', 'leaf', 'flower', 'fruit', 'sunlight', 'water', 'air'] as const;
export const WATER_STAGES = ['evaporation', 'condensation', 'precipitation', 'collection'] as const;
export const CHALK_COLORS = ['white', 'yellow', 'pink', 'blue', 'green', 'orange'] as const;
export const COINS = [1, 2, 5, 10, 20, 50, 100, 200, 500] as const;

const icon = z.enum(ICON_NAMES);
const int = (min: number, max: number) => z.number().int().min(min).max(max);
const text = (max: number) => z.string().trim().min(1).max(max);
const elementId = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,31}$/);

/**
 * A stage is a picture the teacher builds from pieces: a 100 wide, 60 high space holding up to
 * 24 objects. Each step may give the whole stage again with some objects moved, added, changed
 * or taken away; the board animates between the two, so the model describes the scene, not the motion.
 */
const stageBase = { id: elementId, x: z.number().min(0).max(100), y: z.number().min(0).max(60), size: z.number().min(4).max(40).optional(), color: z.enum(CHALK_COLORS).optional(), label: text(24).optional() };
export const StageObjectSchema = z.discriminatedUnion('type', [
  z.object({ ...stageBase, type: z.literal('icon'), icon }),
  z.object({ ...stageBase, type: z.literal('shape'), shape: z.enum(SHAPES) }),
  z.object({ ...stageBase, type: z.literal('pie'), parts: int(1, 12), filled: int(0, 12) }).refine((o) => o.filled <= o.parts, 'filled is more than parts'),
  z.object({ ...stageBase, type: z.literal('bar'), parts: int(1, 12), filled: int(0, 12) }).refine((o) => o.filled <= o.parts, 'filled is more than parts'),
  z.object({ ...stageBase, type: z.literal('dots'), count: int(1, 40), motion: z.enum(['still', 'jiggle', 'drift', 'fast']).default('still') }),
  z.object({ ...stageBase, type: z.literal('text'), text: text(40) }),
  z.object({ ...stageBase, type: z.literal('arrow'), toX: z.number().min(0).max(100), toY: z.number().min(0).max(60) }),
  z.object({ ...stageBase, type: z.literal('box'), w: z.number().min(6).max(100), h: z.number().min(6).max(60) }),
]);
export type StageObject = z.infer<typeof StageObjectSchema>;
const stageObjects = z.array(StageObjectSchema).min(1).max(24).refine((list) => new Set(list.map((o) => o.id)).size === list.length, 'object ids must be different');

export const VisualSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('stage'), title: text(40).optional(), objects: stageObjects, focus: z.array(elementId).max(8).default([]) }),
  z.object({ kind: z.literal('letter'), letter: z.string().regex(/^[A-Za-z]$/), case: z.enum(['upper', 'lower', 'both']).default('both'), trace: z.boolean().default(true) }),
  z.object({ kind: z.literal('word_picture'), word: text(16), icon }),
  z.object({ kind: z.literal('number'), value: int(0, 100000), word: text(40).optional(), trace: z.boolean().default(false) }),
  z.object({ kind: z.literal('objects'), object: icon, count: int(0, 30), label: text(30).optional(), paint: z.array(z.enum(PAINT_NAMES)).max(30).optional() })
    .refine((v) => !v.paint || v.paint.length === v.count, 'paint needs one colour for each thing'),
  z.object({ kind: z.literal('equation'), expression: text(60), isWrongExample: z.boolean().optional() }),
  z.object({ kind: z.literal('number_line'), min: int(0, 100000), max: int(1, 100000), step: int(1, 10000).default(1) })
    .refine((v) => v.max > v.min && (v.max - v.min) / v.step <= 30, 'number line needs max > min and at most 30 marks'),
  z.object({ kind: z.literal('array'), rows: int(1, 12), cols: int(1, 12), object: icon.default('dot') }),
  z.object({ kind: z.literal('sharing'), total: int(1, 60), groups: int(1, 10), object: icon.default('apple') }),
  z.object({ kind: z.literal('fraction'), numerator: int(0, 24), denominator: int(1, 12), model: z.enum(['circle', 'bar']).default('circle') })
    .refine((v) => v.numerator <= v.denominator * 2, 'numerator is too large to draw'),
  z.object({ kind: z.literal('shape'), shape: z.enum(SHAPES), color: z.enum(CHALK_COLORS).default('yellow'), showSides: z.boolean().default(false), showCorners: z.boolean().default(false), label: text(24).optional() }),
  z.object({ kind: z.literal('pattern'), items: z.array(icon).min(3).max(10), missingLast: z.boolean().default(false) }),
  z.object({ kind: z.literal('compare'), left: z.object({ object: icon, count: int(0, 20) }), right: z.object({ object: icon, count: int(0, 20) }) }),
  z.object({ kind: z.literal('clock'), hour: int(1, 12), minute: int(0, 59) }),
  z.object({ kind: z.literal('money'), values: z.array(z.union(COINS.map((c) => z.literal(c)) as [z.ZodLiteral<number>, z.ZodLiteral<number>, ...z.ZodLiteral<number>[]])).min(1).max(12) }),
  z.object({ kind: z.literal('ruler'), object: icon, lengthCm: int(1, 20) }),
  z.object({ kind: z.literal('place_value'), value: int(0, 99999) }),
  z.object({ kind: z.literal('column_math'), a: int(0, 99999), b: int(0, 99999), op: z.enum(['+', '-', '×']) })
    .refine((v) => v.op !== '-' || v.a >= v.b, 'cannot subtract a larger number'),
  z.object({ kind: z.literal('bar_chart'), title: text(40), bars: z.array(z.object({ label: text(14), value: z.number().min(0).max(100000) })).min(2).max(8) }),
  z.object({
    kind: z.literal('flow'),
    title: text(40).optional(),
    layout: z.enum(['chain', 'cycle', 'hub']).default('chain'),
    nodes: z.array(z.object({ id: elementId, label: text(28), icon: icon.optional() })).min(2).max(7),
    arrows: z.array(z.object({ from: elementId, to: elementId, label: text(20).optional() })).max(12).default([]),
  }),
  z.object({ kind: z.literal('plant'), sunlight: z.boolean().default(false), water: z.boolean().default(false), air: z.boolean().default(false) }),
  z.object({ kind: z.literal('water_cycle') }),
  z.object({ kind: z.literal('body') }),
  z.object({ kind: z.literal('animal'), icon, name: text(24), facts: z.array(text(36)).max(4).default([]) }),
  z.object({ kind: z.literal('icon_row'), items: z.array(z.object({ icon, label: text(18) })).min(1).max(6) }),
  z.object({ kind: z.literal('note'), text: text(120), style: z.enum(['heading', 'note']).default('note') }),
]);
export type Visual = z.infer<typeof VisualSchema>;
export type VisualKind = Visual['kind'];

export const ActionSchema = z.discriminatedUnion('do', [
  z.object({ do: z.literal('show'), id: elementId, visual: VisualSchema }),
  z.object({ do: z.literal('add'), target: elementId, count: int(1, 20), object: icon.optional() }),
  z.object({ do: z.literal('remove'), target: elementId, count: int(1, 30) }),
  z.object({ do: z.literal('highlight'), target: elementId, part: z.string().max(32).optional() }),
  z.object({ do: z.literal('jump'), target: elementId, from: int(0, 100000), to: int(0, 100000) }),
  z.object({ do: z.literal('label'), target: elementId, text: text(40) }),
  /** The stage as it is now: every object that should be there, with new places and looks. */
  z.object({ do: z.literal('stage'), target: elementId, objects: stageObjects, focus: z.array(elementId).max(8).default([]) }),
]);
export type Action = z.infer<typeof ActionSchema>;

export const CheckSchema = z.object({
  question: text(160),
  choices: z.array(text(60)).min(2).max(4),
  answerIndex: int(0, 3),
  hint: text(160).optional(),
}).refine((c) => c.answerIndex < c.choices.length, 'answerIndex is out of range');
export type Check = z.infer<typeof CheckSchema>;

/** What a step is about, so a vague "why?" can be answered in context. */
export const FocusSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('math'), a: int(0, 100000), b: int(0, 100000), op: z.enum(['+', '-', '×', '÷']) }),
  z.object({ type: z.literal('letter'), letter: z.string().regex(/^[A-Z]$/) }),
  z.object({ type: z.literal('number'), value: int(0, 100000) }),
  z.object({ type: z.literal('shape'), shape: z.enum(SHAPES) }),
  z.object({ type: z.literal('fraction'), numerator: int(0, 24), denominator: int(1, 12) }),
]);
export type Focus = z.infer<typeof FocusSchema>;

export const StepSchema = z.object({
  say: text(480),
  actions: z.array(ActionSchema).max(5).default([]),
  check: CheckSchema.optional(),
  focus: FocusSchema.optional(),
});
export type Step = z.infer<typeof StepSchema>;
export type StepInput = z.input<typeof StepSchema>;
