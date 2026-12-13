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

/*
 * Class 6 and above. Every one of these is drawn by the app from numbers and short
 * text, never from a picture or markup made by the model.
 */
const coordinate = z.number().min(-10000).max(10000);
const range = z.tuple([coordinate, coordinate]).refine(([low, high]) => high - low >= 0.01, 'range needs min below max');

export const GRAPH_FUNCTIONS = ['sin', 'cos', 'tan', 'sqrt', 'abs', 'log', 'ln', 'exp', 'reciprocal'] as const;
export const PlotSchema = z.discriminatedUnion('type', [
  /** Coefficients from the highest power down: [1,-3,2] is x² − 3x + 2, and [2,3] is the line 2x + 3. */
  z.object({ type: z.literal('poly'), coefficients: z.array(coordinate).min(1).max(6) }),
  z.object({ type: z.literal('vertical'), x: coordinate }),
  /** y = a·f(bx) + c. Angles are in radians unless `degrees` is true. */
  z.object({ type: z.literal('fn'), fn: z.enum(GRAPH_FUNCTIONS), a: coordinate.default(1), b: coordinate.default(1), c: coordinate.default(0), degrees: z.boolean().optional() }),
]);
export type Plot = z.infer<typeof PlotSchema>;

/** A label such as "A (2, 3)" must be the point it is written beside. */
const labelMatchesPoint = (p: { x: number; y: number; label?: string }) => {
  const said = /\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/.exec((p.label ?? '').replace(/−/g, '-'));
  return !said || (Math.abs(Number(said[1]) - p.x) < 0.01 && Math.abs(Number(said[2]) - p.y) < 0.01);
};
const graphPoint = z.object({ x: coordinate, y: coordinate, label: text(20).optional() }).refine(labelMatchesPoint, 'label does not match the point');

const pointId = z.string().regex(/^[A-Z][A-Za-z0-9']{0,3}$/);
const GeometrySchema = z.object({
  kind: z.literal('geometry'),
  title: text(40).optional(),
  unit: z.enum(['mm', 'cm', 'm', 'km', 'units']).optional(),
  points: z.array(z.object({ id: pointId, x: coordinate, y: coordinate, label: text(16).optional() }).refine(labelMatchesPoint, 'label does not match the point')).min(1).max(12),
  segments: z.array(z.object({ from: pointId, to: pointId, length: z.number().positive().max(100000).optional(), label: text(16).optional(), dashed: z.boolean().optional() })).max(16).default([]),
  circles: z.array(z.object({ center: pointId, radius: z.number().positive().max(10000).optional(), through: pointId.optional(), label: text(16).optional() })).max(4).default([]),
  angles: z.array(z.object({ at: pointId, from: pointId, to: pointId, degrees: z.number().min(0).max(180).optional(), right: z.boolean().optional(), label: text(10).optional() })).max(8).default([]),
});

export type Geometry = z.infer<typeof GeometrySchema>;
type Spot = { x: number; y: number };
export const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
/** The angle at `at`, in degrees from 0 to 180. */
export function angleAt(at: Spot, from: Spot, to: Spot): number {
  const turn = Math.abs(Math.atan2(from.y - at.y, from.x - at.x) - Math.atan2(to.y - at.y, to.x - at.x)) * (180 / Math.PI);
  return turn > 180 ? 360 - turn : turn;
}

/** A label that is only a number, perhaps with a unit or a degree sign, is a claim about the figure. */
const stated = (label: string | undefined, unit: RegExp) => {
  const found = label === undefined ? null : new RegExp(`^\\s*(\\d+(?:\\.\\d+)?)\\s*(?:${unit.source})?\\s*$`).exec(label);
  return found ? Number(found[1]) : undefined;
};

/** Every name must be a point, and every length and angle said must be the one the points make. */
function checkGeometry(figure: Geometry, context: z.RefinementCtx) {
  const points = new Map(figure.points.map((p) => [p.id, p]));
  const fail = (message: string) => context.addIssue({ code: 'custom', message });
  if (points.size !== figure.points.length) fail('point ids must be different');
  const near = (said: number, real: number) => Math.abs(said - real) <= Math.max(0.05, real * 0.02);
  for (const s of figure.segments) {
    const a = points.get(s.from);
    const b = points.get(s.to);
    if (!a || !b || distance(a, b) === 0) { fail(`segment ${s.from}${s.to} needs two different points`); continue; }
    for (const said of [s.length, stated(s.label, /mm|cm|m|km|units?/)]) {
      if (said !== undefined && !near(said, distance(a, b))) fail(`${s.from}${s.to} is ${+distance(a, b).toFixed(2)} long, not ${said}`);
    }
  }
  for (const c of figure.circles) {
    const centre = points.get(c.center);
    const edge = c.through ? points.get(c.through) : undefined;
    if (!centre || (c.through && !edge) || (!c.radius && !edge)) { fail('circle needs a centre and a radius or a point'); continue; }
    if (edge && c.radius && !near(c.radius, distance(centre, edge))) fail(`the circle does not pass through ${c.through}`);
    if (edge && distance(centre, edge) === 0) fail('circle has no size');
  }
  for (const g of figure.angles) {
    const [at, from, to] = [points.get(g.at), points.get(g.from), points.get(g.to)];
    if (!at || !from || !to || !distance(at, from) || !distance(at, to)) { fail(`angle at ${g.at} needs three different points`); continue; }
    const real = angleAt(at, from, to);
    for (const said of [g.degrees, stated(g.label, /°|degrees?/), g.right ? 90 : undefined]) {
      if (said !== undefined && Math.abs(said - real) > 2) fail(`the angle ${g.from}${g.at}${g.to} is ${Math.round(real)} degrees, not ${said}`);
    }
  }
}

export const LineSchema = z.object({ math: text(90), why: text(80).optional(), isWrongExample: z.boolean().optional() });
export type WorkingLine = z.infer<typeof LineSchema>;
const lines = z.array(LineSchema);

export const VisualSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('graph'), title: text(40).optional(), x: range.default([-5, 5]), y: range.optional(), xLabel: text(16).optional(), yLabel: text(16).optional(),
    plots: z.array(PlotSchema).max(4).default([]), points: z.array(graphPoint).max(10).default([]),
  }).refine((g) => g.plots.length + g.points.length > 0, 'a graph needs a plot or a point'),
  GeometrySchema.superRefine(checkGeometry),
  z.object({ kind: z.literal('working'), title: text(40).optional(), lines: lines.min(1).max(10) }),
  // A piece of program code, shown exactly as it is typed.
  z.object({ kind: z.literal('code'), language: z.string().max(20).default(''), lines: z.array(z.string().max(90)).min(1).max(14) }),
  z.object({ kind: z.literal('table'), title: text(40).optional(), headers: z.array(text(24)).min(1).max(6), rows: z.array(z.array(z.string().trim().max(32)).min(1).max(6)).min(1).max(10) })
    .refine((t) => t.rows.every((row) => row.length === t.headers.length), 'every row needs one cell for each heading'),
  z.object({ kind: z.literal('stage'), title: text(40).optional(), objects: stageObjects, focus: z.array(elementId).max(8).default([]) }),
  // One English letter, or one Tamil, Telugu or Devanagari letter with its vowel signs.
  z.object({ kind: z.literal('letter'), letter: z.string().regex(/^(?:[A-Za-z]|(?=.{1,4}$)[\u0904-\u0939\u0B85-\u0BB9\u0C05-\u0C39][\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F]*)$/), case: z.enum(['upper', 'lower', 'both']).default('both'), trace: z.boolean().default(true) }),
  z.object({ kind: z.literal('word_picture'), word: text(16), icon }),
  z.object({ kind: z.literal('number'), value: int(0, 100000), word: text(40).optional(), trace: z.boolean().default(false) }),
  z.object({ kind: z.literal('objects'), object: icon, count: int(0, 30), label: text(30).optional(), paint: z.array(z.enum(PAINT_NAMES)).max(30).optional() })
    .refine((v) => !v.paint || v.paint.length === v.count, 'paint needs one colour for each thing'),
  z.object({ kind: z.literal('equation'), expression: text(90), isWrongExample: z.boolean().optional() }),
  z.object({ kind: z.literal('number_line'), min: int(-100000, 100000), max: int(-100000, 100000), step: int(1, 10000).default(1) })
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
  z.object({ do: z.literal('jump'), target: elementId, from: int(-100000, 100000), to: int(-100000, 100000) }),
  z.object({ do: z.literal('label'), target: elementId, text: text(40) }),
  /** More lines under a working that is already on the board. */
  z.object({ do: z.literal('write'), target: elementId, lines: lines.min(1).max(4) }),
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
