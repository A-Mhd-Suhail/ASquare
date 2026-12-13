import { describe, expect, it } from 'vitest';
import { validateStep, type SectionIndex } from '@/lib/scene/validate';

const show = { do: 'show', id: 'a', visual: { kind: 'objects', object: 'apple', count: 2 } };
const step = (actions: unknown[], section: SectionIndex = new Map()) => {
  const result = validateStep({ say: 'Look.', actions }, section);
  if (!result.ok) throw new Error(result.reason);
  return result.step.actions;
};

describe('the picture matches the number', () => {
  it('draws as many things as the number written on them', () => {
    expect(step([show, { do: 'label', target: 'a', text: '20' }])).toEqual([show, { do: 'add', target: 'a', count: 18 }, { do: 'label', target: 'a', text: '20' }]);
  });

  it('keeps count across steps and leaves a right label alone', () => {
    const section: SectionIndex = new Map();
    step([show], section);
    expect(step([{ do: 'add', target: 'a', count: 4 }, { do: 'label', target: 'a', text: '6' }], section)).toHaveLength(2);
  });

  it('writes the number itself when it is too many to draw', () => {
    expect(step([show, { do: 'label', target: 'a', text: '40' }])[1]).toMatchObject({ do: 'show', visual: { kind: 'number', value: 40 } });
  });

  it('accepts a Tamil or Telugu letter', () => {
    expect(step([{ do: 'show', id: 'l', visual: { kind: 'letter', letter: 'அ' } }])).toHaveLength(1);
    expect(step([{ do: 'show', id: 'l', visual: { kind: 'letter', letter: 'అ' } }])).toHaveLength(1);
  });
});
