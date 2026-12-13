import { describe, expect, it } from 'vitest';
import { pictureDisagrees, stepFromReply } from '@/lib/animation/planner';
import { deeperStep } from '@/lib/teaching/pedagogy';
import type { SectionIndex } from '@/lib/scene/validate';

const objects = (object: 'apple' | 'banana', count: number) => ({ do: 'show', visual: { kind: 'objects' as const, object, count } });

describe('words and pictures', () => {
  it('rejects a picture of the wrong thing, and keeps a right one', () => {
    expect(pictureDisagrees({ say: 'Here are three apples.', actions: [objects('banana', 3)] })).toContain('apples');
    expect(pictureDisagrees({ say: 'Here are three apples.', actions: [objects('apple', 3)] })).toBeNull();
    expect(pictureDisagrees({ say: 'We have 2 bananas and 3 apples.', actions: [objects('banana', 2)] })).toBeNull();
  });

  it('shows the thing named by the first sentence when the reply drew nothing', () => {
    const section: SectionIndex = new Map();
    const result = stepFromReply({ say: 'A rabbit loves to hop.', actions: [] }, section, 'model');
    expect(result.ok && result.step.actions).toMatchObject([{ do: 'show', visual: { kind: 'icon_row', items: [{ icon: 'rabbit' }] } }]);
    const later = stepFromReply({ say: 'The rabbit is fast.', actions: [] }, section, 'model');
    expect(later.ok && later.step.actions).toEqual([]);
  });
});

describe('explaining again', () => {
  it('goes further each time, and only when the child is lost', () => {
    const ladder = [1, 2, 3].map((n) => deeperStep('dont_understand', n));
    expect(new Set(ladder).size).toBe(3);
    expect(ladder.every(Boolean)).toBe(true);
    expect(deeperStep('example', 3)).toBe('');
  });
});
