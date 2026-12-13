import { describe, expect, it } from 'vitest';
import { validateStep } from '@/lib/scene/validate';

const working = (math: string, why: string) => ({ say: 'Look.', actions: [{ do: 'show', id: 'w1', visual: { kind: 'working', lines: [{ math, why }] } }] });

describe('what a live lesson sends', () => {
  it('lets balancing start from the unbalanced equation, but never call it balanced', () => {
    expect(validateStep(working('H2 + O2 → H2O', 'unbalanced equation'), new Map()).ok).toBe(true);
    expect(validateStep(working('H2 + O2 → 2 H2O', 'balance oxygen'), new Map()).ok).toBe(true);
    expect(validateStep(working('H2 + O2 → H2O', 'now it is balanced'), new Map()).ok).toBe(false);
    expect(validateStep(working('H2 + O2 → H2O', 'product formed'), new Map()).ok).toBe(false);
  });
  it('opens a working when lines are written before it is shown', () => {
    const section = new Map();
    const first = validateStep({ say: 'Start.', actions: [{ do: 'show', id: 'w1', visual: { kind: 'working', lines: [] } }] }, section);
    expect(first).toMatchObject({ ok: true, step: { actions: [] } });
    const next = validateStep({ say: 'Write it.', actions: [{ do: 'write', target: 'w1', lines: [{ math: '3x = 15', why: 'subtract 5' }] }] }, section);
    expect(next).toMatchObject({ ok: true, dropped: [], step: { actions: [{ do: 'show', id: 'w1' }] } });
  });
  it('asks a bare practice question', () => {
    expect(validateStep({ question: 'What is x in x + 1 = 3?', choices: ['2', '3'], answerIndex: 0 }, new Map())).toMatchObject({ ok: true, step: { say: 'What is x in x + 1 = 3?' } });
  });
});

describe('integers on a number line', () => {
  it('shows negative numbers and jumps across zero', () => {
    const section = new Map();
    const step = { say: 'Start at -5 and move 3 to the right.', actions: [{ do: 'show', id: 'n1', visual: { kind: 'number_line', min: -6, max: 2, step: 1 } }, { do: 'jump', target: 'n1', from: -5, to: -2 }] };
    expect(validateStep(step, section)).toMatchObject({ ok: true, dropped: [] });
  });
});
