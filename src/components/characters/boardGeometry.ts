import { countedNumbers, type Box } from '@/lib/characters/placement';

/**
 * Reads the real board for the teacher: which drawn things the current step is about (by the
 * stable data-anchor marks the drawings carry) and which boxes must stay readable. It only
 * measures; nothing here changes a drawing.
 */
export interface StepTargets {
  /** The things this step teaches, in teaching order. */
  list: Element[];
  /** The step counts through numbers, one target for each number, in order. */
  counting: boolean;
  /** The number each target stands for, when counting. */
  numbers: number[];
}

/** The things drawn or highlighted in the active step; or the counted items and ticks when the voice counts. */
export function stepTargets(section: HTMLElement, say: string): StepTargets {
  const cursor = section.dataset.cursor;
  // A highlight circle or something flying away is motion, not a thing being taught.
  let list = [...section.querySelectorAll(`[data-born="${cursor}"]`)].filter((el) => !el.hasAttribute('data-ghost'));
  if (!list.length) list = [...section.querySelectorAll(`[data-hl="${cursor}"]`)];
  // A diagram's own part (root, stem, leaf...) is what is being taught, not the whole diagram around it.
  const parts = list.filter((el) => el.hasAttribute('data-part'));
  if (parts.length) list = parts;

  const counted = countedNumbers(say);
  if (counted.length) {
    const owners = [...section.querySelectorAll<HTMLElement>('[data-element]')].filter((e) => e.dataset.born === cursor || e.querySelector(`[data-hl="${cursor}"]`));
    for (const owner of owners) {
      const anchors = [...owner.querySelectorAll<Element>('[data-anchor-kind="item"],[data-anchor-kind="tick"]')];
      const byNumber = new Map(anchors.map((a) => [Number(a.getAttribute('data-n')), a] as const));
      const chosen = counted.filter((n) => byNumber.has(n));
      if (chosen.length >= 2) return { list: chosen.map((n) => byNumber.get(n)!), counting: true, numbers: chosen };
    }
  }
  return { list, counting: false, numbers: [] };
}

export const boxOf = (el: Element, origin: DOMRect): Box => {
  const r = el.getBoundingClientRect();
  return { left: r.left - origin.left, top: r.top - origin.top, right: r.right - origin.left, bottom: r.bottom - origin.top };
};

const seen = (b: Box, bounds: Box) => b.right > b.left && b.bottom > b.top && b.right > bounds.left && b.left < bounds.right && b.bottom > bounds.top && b.top < bounds.bottom;

/**
 * Everything on the board that the teacher must not stand on: drawings, headings, written notes,
 * labels, the other parts of the diagram being taught, and the board's own controls. A drawing that
 * holds the target is not one big obstacle (the teacher must be able to stand close to it); only its
 * labels and its other parts are.
 */
export function obstacleBoxes(view: Element, targets: Element[], origin: DOMRect, bounds: Box, extra: Element[] = []): Box[] {
  const holdsTarget = (el: Element) => targets.some((t) => el.contains(t));
  const insideTarget = (el: Element) => targets.some((t) => t.contains(el));
  const out: Box[] = [];
  const add = (el: Element) => {
    if (insideTarget(el) || holdsTarget(el)) return;
    const b = boxOf(el, origin);
    if (seen(b, bounds)) out.push(b);
  };
  for (const svg of view.querySelectorAll('svg')) {
    if (!holdsTarget(svg)) { add(svg); continue; }
    svg.querySelectorAll('text, [data-anchor-kind], [data-part]').forEach(add);
  }
  view.querySelectorAll('.board-heading, [data-kind="note"], [data-anim="write"], [data-kind="equation"], .board-equation, .board-working-math, .board-working-why, .board-working-title, .board-table th, .board-table td').forEach((el) => { if (!el.closest('svg')) add(el); });
  extra.forEach(add);
  return out;
}
