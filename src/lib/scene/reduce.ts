import type { IconName } from './icons';
import type { Step, Visual } from './schema';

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
          elements.set(action.id, { id: action.id, visual: action.visual, bornAt: index, additions: [], removals: [], jumps: [], labels: [], highlight: null });
        }
        continue;
      }
      const element = elements.get(action.target);
      if (!element) continue;
      if (action.do === 'add' && element.visual.kind === 'objects') {
        element.additions.push({ count: action.count, object: action.object ?? element.visual.object, step: index });
      } else if (action.do === 'remove') {
        element.removals.push({ count: action.count, step: index });
      } else if (action.do === 'jump') {
        element.jumps.push({ from: action.from, to: action.to, step: index });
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
      const { kind, ...rest } = element.visual;
      const extra = element.additions.length ? ` +${element.additions.map((a) => a.count).join('+')}` : '';
      return `${element.id}: ${kind} ${JSON.stringify(rest).slice(0, 120)}${extra}`;
    })
    .slice(-8)
    .join('\n');
}
