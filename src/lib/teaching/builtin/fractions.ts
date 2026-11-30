import type { StepInput } from '../../scene/schema';
import type { BuiltinContext, BuiltinLesson } from './types';
import { isEarlyYears } from '../../grades';

function nameOf(numerator: number, denominator: number): string {
  const single: Record<number, string> = { 2: 'half', 3: 'third', 4: 'quarter', 5: 'fifth', 6: 'sixth', 8: 'eighth', 10: 'tenth' };
  const base = single[denominator];
  if (!base) return `${numerator} out of ${denominator}`;
  if (numerator === 1) return `one ${base}`;
  return `${numerator} ${base === 'half' ? 'halves' : `${base}s`}`;
}

export function fractionLesson(numerator: number, denominator: number, context: BuiltinContext): BuiltinLesson {
  const early = isEarlyYears(context.grade);
  const focus = { type: 'fraction' as const, numerator, denominator };
  const steps: StepInput[] = [
    {
      say: `Here is one whole roti, cut into ${denominator} equal parts.`,
      actions: [{ do: 'show', id: 'circle', visual: { kind: 'fraction', numerator: 0, denominator, model: 'circle' } }],
      focus,
    },
    {
      say: `Now we colour ${numerator} of the ${denominator} parts. We call this ${nameOf(numerator, denominator)}.`,
      actions: [{ do: 'show', id: 'shaded', visual: { kind: 'fraction', numerator, denominator, model: 'circle' } }],
      focus,
    },
  ];
  if (!early) {
    steps.push({
      say: `We write it as ${numerator} over ${denominator}. The bottom number counts all the equal parts. The top number counts the parts we chose.`,
      actions: [
        { do: 'show', id: 'bar', visual: { kind: 'fraction', numerator, denominator, model: 'bar' } },
        { do: 'label', target: 'bar', text: `${numerator} of ${denominator} equal parts` },
      ],
      focus,
    });
  }
  steps.push({
    say: `Remember, the parts must be equal in size. Otherwise it is not a fair fraction.`,
    actions: [{ do: 'highlight', target: 'shaded' }],
    focus,
    check: {
      question: 'How many equal parts is the whole cut into?',
      choices: [...new Set([denominator + 1, denominator, Math.max(1, denominator - 1)])].map(String),
      answerIndex: 1,
      hint: 'Count every part, coloured and not coloured.',
    },
  });
  return { title: `Fraction ${numerator}/${denominator}`, steps };
}

export function fractionsIntro(context: BuiltinContext): BuiltinLesson {
  const half = fractionLesson(1, 2, context);
  const quarter = fractionLesson(isEarlyYears(context.grade) ? 1 : 3, 4, context);
  const rename = (steps: StepInput[], prefix: string): StepInput[] => steps.map((step) => ({
    ...step,
    actions: (step.actions ?? []).map((action) => (action.do === 'show' ? { ...action, id: `${prefix}-${action.id}` } : { ...action, target: `${prefix}-${action.target}` })),
  }));
  return {
    title: 'Fractions',
    steps: [
      { say: 'A fraction is a part of a whole. Let us share things fairly.', actions: [{ do: 'show', id: 'title', visual: { kind: 'note', text: 'Fractions', style: 'heading' } }] },
      ...rename(half.steps, 'half'),
      ...rename(quarter.steps, 'quarter'),
      { say: 'Well done! Ask me to show any fraction, like three quarters or two thirds.', actions: [] },
    ],
  };
}
