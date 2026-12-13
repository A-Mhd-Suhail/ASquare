import type { IconName } from './icons';
import type { StageObject, Step, Visual, WorkingLine } from './schema';

/** One element on a board section, as it looks after some number of steps. */
export interface BoardElement {
  id: string;
  visual: Visual;
  /** Step that created the element; the animator draws it in during that step. */
  bornAt: number;
  additions: { count: number; object: IconName; step: number }[];
  removals: { count: number; step: number }[];
  jumps: { from: number; to: number; step: number }[];
  labels: { text: string; step: number }[];
  /** Highlight applied by the most recent step that touched it. */
  highlight: { part?: string; step: number } | null;
  /** For a working: lines added after it was first shown. */
  writes?: { lines: WorkingLine[]; step: number }[];
  /** For a stage: how it looked after each step that gave it, oldest first. */
  frames?: { step: number; objects: StageObject[]; focus: string[] }[];
}

/**
 * Board state is derived, never mutated: replaying or resuming a lesson can not
 * duplicate content because the same steps always produce the same board.
 */
export function boardAt(steps: Step[], cursor: number): BoardElement[] {
  const elements = new Map<string, BoardElement>();
  const last = Math.min(cursor, steps.length - 1);
  for (let index = 0; index <= last; index++) {
    for (const element of elements.values()) element.highlight = null;
    for (const action of steps[index].actions) {
      if (action.do === 'show') {
        if (!elements.has(action.id)) {
          elements.set(action.id, {
            id: action.id, visual: action.visual, bornAt: index, additions: [], removals: [], jumps: [], labels: [], highlight: null,
            ...(action.visual.kind === 'stage' ? { frames: [{ step: index, objects: action.visual.objects, focus: action.visual.focus }] } : {}),
          });
        }
        continue;
      }
      const element = elements.get(action.target);
      if (!element) continue;
      if (action.do === 'stage') {
        element.frames?.push({ step: index, objects: action.objects, focus: action.focus });
      } else if (action.do === 'add' && element.visual.kind === 'objects') {
        element.additions.push({ count: action.count, object: action.object ?? element.visual.object, step: index });
      } else if (action.do === 'remove') {
        element.removals.push({ count: action.count, step: index });
      } else if (action.do === 'jump') {
        element.jumps.push({ from: action.from, to: action.to, step: index });
      } else if (action.do === 'write' && element.visual.kind === 'working') {
        (element.writes ??= []).push({ lines: action.lines, step: index });
      } else if (action.do === 'label') {
        element.labels.push({ text: action.text, step: index });
      } else if (action.do === 'highlight') {
        element.highlight = { part: action.part, step: index };
      }
    }
  }
  return [...elements.values()];
}

/** A short text description of the board, given to the AI as lesson context. */
export function describeBoard(steps: Step[], cursor: number): string {
  return boardAt(steps, cursor)
    .map((element) => {
      const now = element.frames?.at(-1);
      // A stage is described by what is on it now, so a doubt about "that" can be answered.
      if (now) return `${element.id}: stage with ${now.objects.map((o) => `${o.id} (${o.type}${o.label ? ` "${o.label}"` : ''})`).join(', ')}`.slice(0, 400);
      // The latest lines of a working are what a doubt is most likely about.
      if (element.visual.kind === 'working') {
        const lines = [element.visual.lines, ...(element.writes ?? []).map((w) => w.lines)].flat();
        return `${element.id}: working, lines ${lines.map((l, i) => `${i + 1}) ${l.math}`).slice(-6).join('; ')}`.slice(0, 400);
      }
      const { kind, ...rest } = element.visual;
      const extra = element.additions.length ? ` +${element.additions.map((a) => a.count).join('+')}` : '';
      return `${element.id}: ${kind} ${JSON.stringify(rest).slice(0, 120)}${extra}`;
    })
    .slice(-8)
    .join('\n');
}
