import { describe, expect, it } from 'vitest';
import { drawingFor, localStep, stepFromReply } from '@/lib/animation/planner';
import type { SectionIndex } from '@/lib/scene/validate';

const kind = (say: string) => drawingFor(say)?.kind;

describe('drawing a picture from the teacher’s words, with no AI', () => {
  it('writes a sum that is said, only when it is correct', () => {
    expect(drawingFor('So 3 + 2 = 5, easy!')).toEqual({ kind: 'equation', expression: '3 + 2 = 5' });
    expect(drawingFor('We find 12 × 3 = 36.')).toEqual({ kind: 'equation', expression: '12 × 3 = 36' });
    expect(kind('Someone wrote 3 + 2 = 6.')).not.toBe('equation');
  });

  it('draws a fraction, a shape or counted objects that are named', () => {
    expect(drawingFor('This is 3/4 of a roti.')).toMatchObject({ kind: 'fraction', numerator: 3, denominator: 4 });
    expect(drawingFor('A triangle has three sides.')).toMatchObject({ kind: 'shape', shape: 'triangle', showSides: true });
    expect(drawingFor('Here are 4 mangoes.')).toMatchObject({ kind: 'objects', object: 'mango', count: 4 });
    expect(drawingFor('I have five apples.')).toMatchObject({ kind: 'objects', object: 'apple', count: 5 });
  });

  it('otherwise writes the first sentence on the board, shortened to fit', () => {
    expect(drawingFor('Ice melts when it gets warm. That is why.')).toEqual({ kind: 'note', text: 'Ice melts when it gets warm.', style: 'note' });
    const long = drawingFor(`${'very '.repeat(60)}long.`);
    expect(long?.kind === 'note' && long.text.length <= 120).toBe(true);
    expect(drawingFor('பனி வெப்பத்தில் உருகும்.')).toEqual({ kind: 'note', text: 'பனி வெப்பத்தில் உருகும்.', style: 'note' });
  });

  it('gives every drawing a new id in the section', () => {
    const section: SectionIndex = new Map();
    const first = localStep({ say: 'A circle is round.' }, section);
    const second = localStep({ say: 'A square has corners.' }, section);
    expect(first.ok && second.ok).toBe(true);
    expect([...section.keys()]).toEqual(['auto1', 'auto2']);
  });
});

describe('planning the animation for a reply step', () => {
  const broken = { say: 'Water becomes vapour.', actions: [{ do: 'show', id: 'x', visual: { kind: 'objects', object: 'vapour', count: 1 } }] };
  const fine = { say: 'Water becomes vapour.', actions: [{ do: 'show', id: 'w', visual: { kind: 'water_cycle' } }] };

  it('uses the teaching model’s instructions when they are valid', () => {
    const result = stepFromReply(fine, new Map(), 'model');
    expect(result).toMatchObject({ ok: true, step: { actions: [{ id: 'w' }] } });
  });

  it('keeps the explanation and draws locally when only the instructions are invalid', () => {
    const result = stepFromReply(broken, new Map(), 'model');
    expect(result).toMatchObject({ ok: true, replaced: true, step: { say: 'Water becomes vapour.', actions: [{ do: 'show', visual: { kind: 'note' } }] } });
  });

  it('never rescues wrong arithmetic, links or a wrong answer key', () => {
    for (const raw of [
      { ...broken, say: 'So 2 + 2 = 5.' },
      { ...broken, say: 'See www.example.com' },
      { say: 'Try.', actions: 'nonsense', check: { question: '2 + 2?', choices: ['5', '4'], answerIndex: 0 } },
    ]) expect(stepFromReply(raw, new Map(), 'model').ok).toBe(false);
  });

  it('ignores the model’s instructions when drawing is set to local', () => {
    const result = stepFromReply(fine, new Map(), 'local');
    expect(result).toMatchObject({ ok: true, step: { actions: [{ visual: { kind: 'note' } }] } });
  });

  it('drops the whole step when the reply asks for something the board never offers', () => {
    for (const visual of [{ kind: 'html', html: '<script>alert(1)</script>' }, { kind: 'script' }, 'draw()']) {
      expect(stepFromReply({ say: 'Run this.', actions: [{ do: 'show', id: 'x', visual }] }, new Map(), 'model').ok).toBe(false);
    }
    expect(stepFromReply({ say: 'Run this.', actions: [{ do: 'eval', code: 'x' }] }, new Map(), 'model').ok).toBe(false);
  });

  it('adds nothing to a valid step that chose not to draw', () => {
    expect(stepFromReply({ say: 'Well done!', actions: [] }, new Map(), 'model')).toMatchObject({ ok: true, step: { actions: [] } });
  });
});
