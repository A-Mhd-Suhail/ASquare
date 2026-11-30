import { StepSchema, type Step, type VisualKind } from './schema';
import { checkStatement, findFalseClaims } from './math';

/** Tracks which elements exist in one board section so later actions can be checked. */
export type SectionIndex = Map<string, VisualKind>;

export type StepResult =
  | { ok: true; step: Step; dropped: string[] }
  | { ok: false; reason: string };

/**
 * Validates one step of untrusted output. Structurally invalid steps and steps
 * containing wrong arithmetic are rejected. Individual actions that refer to
 * something that does not exist are dropped.
 */
export function validateStep(raw: unknown, section: SectionIndex): StepResult {
  const parsed = StepSchema.safeParse(prune(raw));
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
    const question = step.check.question.replace(/^[^0-9(]*/, '').replace(/\?\s*$/, '').replace(/=\s*$/, '');
    if (checkStatement(`${question} = ${correct}`) === 'false') return { ok: false, reason: 'check question marks a wrong answer as correct' };
  }

  const dropped: string[] = [];
  const actions: Step['actions'] = [];
  for (const action of step.actions) {
    if (action.do === 'show') {
      if (action.visual.kind === 'equation') {
        const verdict = checkStatement(action.visual.expression);
        if (verdict === 'false' && !action.visual.isWrongExample) return { ok: false, reason: `wrong equation: ${action.visual.expression}` };
        if (verdict === 'true') delete action.visual.isWrongExample;
      }
      if (action.visual.kind === 'flow') {
        const ids = new Set(action.visual.nodes.map((n) => n.id));
        action.visual.arrows = action.visual.arrows.filter((a) => ids.has(a.from) && ids.has(a.to));
      }
      if (section.has(action.id)) { dropped.push(`duplicate element ${action.id}`); continue; }
      section.set(action.id, action.visual.kind);
      actions.push(action);
      continue;
    }
    const kind = section.get(action.target);
    if (!kind) { dropped.push(`unknown target ${action.target}`); continue; }
    if ((action.do === 'add' || action.do === 'remove') && kind !== 'objects') { dropped.push(`${action.do} needs objects`); continue; }
    if (action.do === 'jump' && kind !== 'number_line') { dropped.push('jump needs a number line'); continue; }
    actions.push(action);
  }
  return { ok: true, step: { ...step, actions }, dropped };
}

/** Removes explicit nulls, which models often emit for optional fields. */
function prune(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(prune);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null).map(([k, v]) => [k, prune(v)]));
  }
  return value;
}
