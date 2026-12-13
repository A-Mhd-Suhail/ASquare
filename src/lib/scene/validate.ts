import { StepSchema, type Step, type VisualKind, type WorkingLine } from './schema';
import { checkChemical, checkStatement, findFalseClaims, wordsToDigits } from './math';
import { iconFor } from './icons';

/** Tracks which elements exist in one board section so later actions can be checked. */
export type SectionIndex = Map<string, VisualKind>;

/** Elements whose things carry stated colours: adding to or removing from them would leave the colours unsaid. */
const PAINTED = new WeakMap<SectionIndex, Set<string>>();

/** How many lines each working holds, so a long derivation cannot run off the board for ever. */
const WRITTEN = new WeakMap<SectionIndex, Map<string, number>>();
/** How many things each picture of objects holds, so that a number written on it can be held to it. */
const COUNTS = new WeakMap<SectionIndex, Map<string, number>>();
const counts = (section: SectionIndex) => COUNTS.get(section) ?? COUNTS.set(section, new Map()).get(section)!;
const MAX_LINES = 14;

/** Balancing starts from an unbalanced equation and passes through more: words that say so, never a claim that it is balanced. */
const BALANCING = /\b(unbalanced|skeleton|balanc(e|ing)|not (yet )?balanced|to be balanced|given|start)\b/i;

/** A false sum, or an unbalanced chemical equation not being offered as a step on the way to balancing it. */
const isFalse = (math: string, context = '') => checkStatement(math) === 'false' || (checkChemical(math) === 'unbalanced' && !BALANCING.test(context));

/** The first thing wrong with these lines of working, if any. */
function wrongLine(lines: WorkingLine[], say: string): string | null {
  for (const line of lines) {
    if (!line.isWrongExample && isFalse(line.math, line.why ?? say)) return line.math;
    if (checkStatement(line.math) === 'true') delete line.isWrongExample;
    const claim = findFalseClaims(line.why ?? '')[0];
    if (claim) return claim;
  }
  return null;
}

export type StepResult =
  | { ok: true; step: Step; dropped: string[] }
  | { ok: false; reason: string };

/**
 * Validates one step of untrusted output. Structurally invalid steps and steps
 * containing wrong arithmetic are rejected. Individual actions that refer to
 * something that does not exist are dropped.
 */
export function validateStep(input: unknown, section: SectionIndex): StepResult {
  // A practice question sometimes arrives bare, without the sentence that asks it.
  const bare = input as { say?: unknown; question?: unknown; choices?: unknown; answerIndex?: unknown; hint?: unknown } | null;
  const raw = bare && bare.say === undefined && typeof bare.question === 'string' && Array.isArray(bare.choices)
    ? { say: bare.question, check: { question: bare.question, choices: bare.choices, answerIndex: bare.answerIndex, hint: bare.hint } } : input;
  const parsed = StepSchema.safeParse(tidyActions(repairIcons(prune(raw))));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, reason: `invalid step: ${issue?.path.join('.') ?? ''} ${issue?.message ?? ''}`.trim() };
  }
  const step = parsed.data;

  // A teacher on a child's screen never hands out links.
  if (/https?:\/\/|\bwww\./i.test(JSON.stringify(step))) return { ok: false, reason: 'links are not allowed' };

  const wrong = findFalseClaims(step.say);
  if (wrong.length) return { ok: false, reason: `wrong arithmetic in narration: ${wrong[0]}` };
  if (step.check) {
    const correct = step.check.choices[step.check.answerIndex];
    const sum = sumAsked(step.check.question);
    if (sum && checkStatement(`${sum} = ${correct}`) === 'false') return { ok: false, reason: 'check question marks a wrong answer as correct' };
  }

  const dropped: string[] = [];
  // A "how many in total" question that names no numbers must be answerable from this very step:
  // its right answer has to be one of the numbers taught (or drawn), or a sum of some of them.
  // Otherwise it cannot be answered from what the child was shown, so it is never put in front of them.
  if (step.check && !answerableFromStep(step)) {
    delete step.check;
    dropped.push('check question could not be answered from what was taught');
  }
  const actions: Step['actions'] = [];
  for (const action of step.actions) {
    if (action.do === 'show') {
      if (action.visual.kind === 'equation') {
        const verdict = checkStatement(action.visual.expression);
        if (!action.visual.isWrongExample && isFalse(action.visual.expression, step.say)) return { ok: false, reason: `wrong equation: ${action.visual.expression}` };
        if (verdict === 'true') delete action.visual.isWrongExample;
      }
      if (action.visual.kind === 'working') {
        const wrong = wrongLine(action.visual.lines, step.say);
        if (wrong) return { ok: false, reason: `wrong equation: ${wrong}` };
      }
      if (action.visual.kind === 'table') {
        const wrong = action.visual.rows.flat().find((cell) => checkStatement(cell) === 'false');
        if (wrong) return { ok: false, reason: `wrong equation: ${wrong}` };
      }
      if (action.visual.kind === 'flow') {
        const ids = new Set(action.visual.nodes.map((n) => n.id));
        action.visual.arrows = action.visual.arrows.filter((a) => ids.has(a.from) && ids.has(a.to));
      }
      if (section.has(action.id)) { dropped.push(`duplicate element ${action.id}`); continue; }
      section.set(action.id, action.visual.kind);
      if (action.visual.kind === 'working') WRITTEN.set(section, (WRITTEN.get(section) ?? new Map()).set(action.id, action.visual.lines.length));
      if (action.visual.kind === 'objects') counts(section).set(action.id, action.visual.count);
      if (action.visual.kind === 'objects' && action.visual.paint) PAINTED.set(section, (PAINTED.get(section) ?? new Set()).add(action.id));
      actions.push(action);
      continue;
    }
    // A first picture of a stage that was never "shown" is that stage being shown.
    if (action.do === 'stage' && !section.has(action.target)) {
      section.set(action.target, 'stage');
      actions.push({ do: 'show', id: action.target, visual: { kind: 'stage', objects: action.objects, focus: action.focus } });
      continue;
    }
    // Lines written under a working that was never opened open it.
    if (action.do === 'write' && !section.has(action.target)) {
      const wrong = wrongLine(action.lines, step.say);
      if (wrong) return { ok: false, reason: `wrong equation: ${wrong}` };
      section.set(action.target, 'working');
      WRITTEN.set(section, (WRITTEN.get(section) ?? new Map()).set(action.target, action.lines.length));
      actions.push({ do: 'show', id: action.target, visual: { kind: 'working', lines: action.lines } });
      continue;
    }
    const kind = section.get(action.target);
    if (!kind) { dropped.push(`unknown target ${action.target}`); continue; }
    if ((action.do === 'add' || action.do === 'remove') && kind !== 'objects') { dropped.push(`${action.do} needs objects`); continue; }
    if ((action.do === 'add' || action.do === 'remove') && PAINTED.get(section)?.has(action.target)) { dropped.push(`${action.do} would leave the colours unsaid`); continue; }
    if (action.do === 'stage' && kind !== 'stage') { dropped.push('stage needs a stage'); continue; }
    if (action.do === 'jump' && kind !== 'number_line') { dropped.push('jump needs a number line'); continue; }
    if (action.do === 'write') {
      if (kind !== 'working') { dropped.push('write needs a working'); continue; }
      const wrong = wrongLine(action.lines, step.say);
      if (wrong) return { ok: false, reason: `wrong equation: ${wrong}` };
      const count = (WRITTEN.get(section)?.get(action.target) ?? 0) + action.lines.length;
      if (count > MAX_LINES) { dropped.push('the working is full'); continue; }
      WRITTEN.set(section, (WRITTEN.get(section) ?? new Map()).set(action.target, count));
    }
    if (action.do === 'add' || action.do === 'remove') {
      counts(section).set(action.target, Math.max(0, (counts(section).get(action.target) ?? 0) + (action.do === 'add' ? action.count : -action.count)));
    }
    // "20" written under two apples teaches the wrong thing: the picture is made to match the number.
    const held = action.do === 'label' && kind === 'objects' ? counts(section).get(action.target) : undefined;
    if (action.do === 'label' && held !== undefined && /^\s*\d+\s*$/.test(action.text) && Number(action.text) !== held) {
      const wanted = Number(action.text);
      if (wanted > 30 || Math.abs(wanted - held) > 20 || PAINTED.get(section)?.has(action.target)) {
        const id = `${action.target}-n${wanted}`.slice(0, 32);
        if (wanted <= 100000 && !section.has(id)) {
          section.set(id, 'number');
          actions.push({ do: 'show', id, visual: { kind: 'number', value: wanted, trace: false } });
        }
        dropped.push(`label ${wanted} on ${held} things replaced by the number`);
        continue;
      }
      actions.push({ do: wanted > held ? 'add' : 'remove', target: action.target, count: Math.abs(wanted - held) });
      counts(section).set(action.target, wanted);
    }
    actions.push(action);
  }
  return { ok: true, step: { ...step, actions }, dropped };
}

/** Words before a sum that change what is being asked, so the bare sum is not the question. */
const NOT_THE_SUM = /\b(not|than|which|more|less|greater|smaller|between|next|after|before|of|half|twice|double|triple|square|cube|root|sin|cos|tan|log|ln|round)\b|[=<>≠^%]/i;

/** The plain sum a question such as "What is -3 + 5?" asks for, or null when it asks anything else. */
function sumAsked(question: string): string | null {
  const asked = question.trim().replace(/[?\s]+$/, '').replace(/=\s*$/, '').trim();
  const start = asked.search(/(?:-(?=[\d(√∛]))?[\d(√∛]/);
  if (start < 0) return null;
  const before = asked.slice(0, start);
  const sum = asked.slice(start);
  // "x^2 + 1" or "H2" must not be read from the middle.
  if (NOT_THE_SUM.test(before) || /(?:[A-Za-z\d^²³)]|[+\-−×÷*/(]\s*)$/.test(before)) return null;
  return /^[\d\s.,+\-−–×÷*/^()√∛²³π]+$/.test(sum) && /[\d)]\s*[+\-−–×÷*/^]|[√∛²³]/.test(sum) ? sum : null;
}

const without = (value: Record<string, unknown>, key: string): Record<string, unknown> => Object.fromEntries(Object.entries(value).filter(([k]) => k !== key));

/**
 * One picture name the board does not have must not cost the child the whole drawing.
 * A known word for it is used; otherwise the thing is shown by its name instead.
 */
function repairIcons(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(repairIcons);
  if (!value || typeof value !== 'object') return value;
  const out = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, repairIcons(v)])) as Record<string, unknown>;
  for (const key of ['icon', 'object']) {
    const found = iconFor(out[key]);
    if (found) out[key] = found;
  }
  // A box in a flow has its label, so it needs no picture.
  if (Array.isArray(out.nodes)) {
    out.nodes = out.nodes.map((node) => {
      if (!node || typeof node !== 'object' || !('icon' in node) || iconFor(node.icon)) return node;
      return without(node as Record<string, unknown>, 'icon');
    });
  }
  // A picture on a stage becomes its name, in the same place.
  if (out.type === 'icon' && typeof out.icon === 'string' && typeof out.label === 'string' && !iconFor(out.icon)) {
    const { label, ...rest } = without(out, 'icon');
    return { ...rest, type: 'text', text: String(label).slice(0, 40) };
  }
  return out;
}

/**
 * Small slips that need not cost the drawing: a change of nothing is left out, and a thing
 * placed just off a stage is moved back on to it.
 */
function tidyActions(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as { actions?: unknown }).actions)) return raw;
  // Far off the stage is nonsense and stays rejected.
  const inside = (value: unknown, max: number) => (typeof value === 'number' && value >= -25 && value <= max + 25 ? Math.min(max, Math.max(0, value)) : value);
  const place = (objects: unknown) => (Array.isArray(objects) ? objects.map((o: Record<string, unknown>) => (o && typeof o === 'object'
    ? { ...o, ...('x' in o ? { x: inside(o.x, 100) } : {}), ...('y' in o ? { y: inside(o.y, 60) } : {}), ...('toX' in o ? { toX: inside(o.toX, 100) } : {}), ...('toY' in o ? { toY: inside(o.toY, 60) } : {}) }
    : o)) : objects);
  const actions = (raw as { actions: Record<string, unknown>[] }).actions
    .filter((a) => !((a?.do === 'add' || a?.do === 'remove') && a.count === 0))
    // An empty working has nothing to show yet: the first line written to it opens it.
    .filter((a) => { const v = a?.visual as { kind?: string; lines?: unknown[] } | undefined; return !(a?.do === 'show' && v?.kind === 'working' && v.lines?.length === 0); })
    .map((a) => {
      if (a?.do === 'stage') return { ...a, objects: place(a.objects) };
      const visual = a?.visual as { kind?: string; objects?: unknown } | undefined;
      return visual?.kind === 'stage' ? { ...a, visual: { ...visual, objects: place(visual.objects) } } : a;
    });
  return { ...raw, actions };
}

/** Removes explicit nulls, which models often emit for optional fields. */
function prune(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(prune);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null).map(([k, v]) => [k, prune(v)]));
  }
  return value;
}

const TOTAL_QUESTION = /\b(in total|altogether|in all|total (number|of)|how many (\w+ ){0,3}(are there|now|left))\b/i;

/** False only when a total question names no numbers and its numeric answer cannot come from this step. */
export function answerableFromStep(step: Step): boolean {
  const check = step.check;
  if (!check || !TOTAL_QUESTION.test(check.question) || /\d/.test(check.question)) return true;
  const answer = Number(check.choices[check.answerIndex]?.replace(/[^\d.]/g, ''));
  if (!Number.isFinite(answer) || check.choices.some((c) => !/\d/.test(c))) return true;
  const known = [...new Set((`${wordsToDigits(step.say)} ${JSON.stringify(step.actions)}`.match(/\d+(?:\.\d+)?/g) ?? []).map(Number))].slice(0, 12);
  let sums = new Set<number>([0]);
  for (const n of known) sums = new Set([...sums, ...[...sums].map((t) => t + n)]);
  return sums.has(answer);
}
