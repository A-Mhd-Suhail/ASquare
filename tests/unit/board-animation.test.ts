/** What the moving board shows must be exactly the data: borrowing, carrying, hops and what flies away. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { REGISTRY } from '@/components/board/ElementView';
import { borrowsOf, carriesOf } from '@/components/board/visuals-world';
import { boardAt } from '@/lib/scene/reduce';
import { StepSchema, type Visual } from '@/lib/scene/schema';

const draw = (...inputs: unknown[]) => {
  const steps = inputs.map((actions) => StepSchema.parse({ say: 'x', actions }));
  const element = boardAt(steps, steps.length - 1)[0]!;
  const View = REGISTRY[element.visual.kind] as (props: { v: Visual; element: typeof element }) => React.ReactNode;
  return renderToStaticMarkup(createElement(View, { v: element.visual, element }));
};
const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0;
const show = (visual: unknown) => [{ do: 'show', id: 'a', visual }];

describe('borrowing', () => {
  it('gives the right digit in every column, for every subtraction tried', () => {
    for (let a = 0; a <= 1200; a += 1) {
      for (let b = 0; b <= a; b += 7) {
        const places = String(a).length;
        const top = Array.from({ length: places }, (_, p) => Math.floor(a / 10 ** p) % 10);
        const worked = borrowsOf(a, b, places).map((changes, p) => {
          for (const change of changes) top[change.place] = change.value;
          const digit = top[p]! - (Math.floor(b / 10 ** p) % 10);
          expect(digit >= 0 && digit <= 9, `${a} - ${b}`).toBe(true);
          return digit;
        });
        expect(Number(worked.reverse().join('')), `${a} - ${b}`).toBe(a - b);
      }
    }
  });

  it('borrows across zeros', () => {
    expect(borrowsOf(100, 1, 3)).toEqual([[{ place: 2, value: 0 }, { place: 1, value: 9 }, { place: 0, value: 10 }], [], []]);
  });

  it('crosses out only the digits that change', () => {
    expect(count(draw(show({ kind: 'column_math', a: 57, b: 23, op: '-' })), /data-borrow/g)).toBe(0);
    expect(count(draw(show({ kind: 'column_math', a: 52, b: 27, op: '-' })), /data-borrow/g)).toBe(2);
  });
});

describe('carrying', () => {
  it('matches the sum for adding and for multiplying by one digit', () => {
    expect(carriesOf(586, 647, '+', 3)).toEqual([1, 1, 1]);
    expect(carriesOf(478, 7, '×', 2)).toEqual([5, 5]);
  });
});

describe('jumps on a number line', () => {
  const line = (jump: { from: number; to: number }, step = 1) => draw(show({ kind: 'number_line', min: 0, max: 20, step }), [{ do: 'jump', target: 'a', ...jump }]);

  it('hops one step at a time, naming the size and direction', () => {
    const forward = line({ from: 2, to: 7 });
    expect(count(forward, /data-hop=/g)).toBe(5);
    expect(count(forward, />\+1</g)).toBe(5);
    expect(count(line({ from: 10, to: 4 }, 2), />−2</g)).toBe(3);
  });

  it('never splits a jump into hops that are not whole steps', () => {
    const html = line({ from: 0, to: 5 }, 2);
    expect(count(html, /data-hop=/g)).toBe(1);
    expect(html).toContain('>+5<');
  });
});

describe('taking away and changing', () => {
  it('flies away exactly as many as are removed, and leaves them unseen afterwards', () => {
    const html = draw(show({ kind: 'objects', object: 'apple', count: 7 }), [{ do: 'remove', target: 'a', count: 3 }]);
    expect(count(html, /data-anim="out"[^>]*opacity="0"/g)).toBe(3);
    expect(html).toContain('4 apples');
  });

  it('fills as many fraction parts as the numerator, one by one', () => {
    for (const model of ['circle', 'bar']) expect(count(draw(show({ kind: 'fraction', numerator: 3, denominator: 8, model })), /data-anim="fill"/g)).toBe(3);
  });

  it('on a stage, fills only the newly shaded parts and shows what left', () => {
    const pie = { id: 'p', type: 'pie', x: 30, y: 30, parts: 4, filled: 1 };
    const html = draw(show({ kind: 'stage', objects: [pie, { id: 'i', type: 'icon', icon: 'apple', x: 70, y: 30 }] }), [{ do: 'stage', target: 'a', objects: [{ ...pie, filled: 3 }] }]);
    expect(count(html, /data-anim="fill"/g)).toBe(2);
    expect(count(html, /data-ghost/g)).toBe(1);
    expect(count(html, /data-stage-object/g)).toBe(1);
  });
});
