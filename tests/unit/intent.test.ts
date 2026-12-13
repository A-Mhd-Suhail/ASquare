import { describe, expect, it } from 'vitest';
import { GRADE_IDS, type GradeId } from '@/lib/grades';
import { ALL_TOPICS } from '@/lib/curriculum';
import { understand } from '@/lib/teaching/intent';
import { validateStep, type SectionIndex } from '@/lib/scene/validate';
import { findFalseClaims } from '@/lib/scene/math';
import { countingLesson } from '@/lib/teaching/builtin/numbers';
import { alphabetLesson, ALPHABET } from '@/lib/teaching/builtin/literacy';
import { operationLesson, sumDoubt, sumAgain, timesTable, canTeachSum, type Op } from '@/lib/teaching/builtin/arithmetic';
import { shapesLesson, compareShapes } from '@/lib/teaching/builtin/shapes';
import { fractionLesson, fractionsIntro } from '@/lib/teaching/builtin/fractions';
import { SHAPES } from '@/lib/scene/schema';
import type { BuiltinLesson } from '@/lib/teaching/builtin/types';

const ask = (message: string, grade: GradeId = 'c2', mode: 'lesson' | 'doubt' = 'lesson') => understand({ message, grade, mode });
const topicOf = (message: string, grade?: GradeId) => {
  const intent = ask(message, grade);
  return intent.kind === 'builtin' ? intent.topic : intent.kind;
};
const kinds = (lesson: BuiltinLesson) => lesson.steps.flatMap((s) => (s.actions ?? []).flatMap((a) => (a.do === 'show' ? [a.visual.kind] : [])));

describe('understanding requests', () => {
  it.each([
    ['Teach me A, B, C.', 'letters'], ['teach me ABC', 'letters'], ['Teach me a b c', 'letters'], ['teach me the alphabet', 'letters'],
    ['Teach me letter M', 'letters'], ['Teach me letters F to J', 'letters'], ['abc', 'letters'],
    ['Teach me numbers from 1 to 10.', 'counting'], ['count from 1 to 20', 'counting'], ['Teach me numbers 11 to 20', 'counting'],
    ['Teach me addition', 'operation'], ['teach me multiplication', 'operation'], ['Teach me division please', 'operation'],
    ['Why is 2 + 3 equal to 5?', 'sum'], ['why is two plus three equal to five', 'sum'], ['What is 12 - 4?', 'sum'], ['is 2+3 = 6?', 'sum'], ['6 x 7', 'sum'], ['What is 12 divided by 3?', 'sum'],
    ['Teach me the table of 6', 'table'], ['5 times table', 'table'],
    ['Teach me shapes', 'shapes'], ['What is a triangle?', 'shapes'], ['What is the difference between a circle and a square?', 'shapes'],
    ['Teach me fractions', 'fractions'], ['What is 3/4?', 'fraction'], ['Teach me half and quarter', 'fractions'],
  ])('handles "%s" with verified lessons', (message, topic) => {
    expect(topicOf(message)).toBe(topic);
  });

  it.each([
    'Why do plants need sunlight?', 'Why does ice melt?', 'Teach me the water cycle', 'How do I pronounce this word?',
    'Ravi has 2 apples and gets 3 more. How many does he have?', 'Why is the answer to 45 + 38 - 12 wrong?',
    'Teach me addition of fractions with different denominators', 'Teach me how to add money in rupees', 'Teach me multiplication of decimals',
    'What is the area of a square with side 4?', 'Tell me about the number system of ancient India', 'Teach me a story',
    'Why is the sky blue and a circle round?', 'Teach me adding fractions with different denominators', 'count the legs of 3 spiders',
  ])('sends "%s" to the AI teacher', (message) => {
    expect(ask(message).kind).toBe('open');
  });

  it('leaves number systems for older classes to the AI', () => {
    expect(ask('Teach me numbers', 'c4').kind).toBe('open');
    expect(topicOf('Teach me numbers', 'lkg')).toBe('counting');
  });

  it('asks a simple question back when there is nothing to teach yet', () => {
    expect(ask('teach me').kind).toBe('clarify');
    expect(ask('I do not understand').kind).toBe('clarify');
  });

  it('re-explains a vague doubt from what is on the board', () => {
    const intent = understand({ message: 'Wait! Why is this happening?', grade: 'c2', mode: 'doubt', focus: { type: 'math', a: 2, b: 3, op: '+' } });
    expect(intent.kind).toBe('builtin');
    expect(understand({ message: 'Why is this happening?', grade: 'c2', mode: 'doubt' }).kind).toBe('open');
  });

  it('corrects a wrong proposed answer without shaming', () => {
    const intent = ask('is 2 + 3 = 6?');
    if (intent.kind !== 'builtin') throw new Error('expected a lesson');
    const spoken = intent.lesson.steps.map((s) => s.say).join(' ');
    expect(spoken).toContain('Good try');
    expect(spoken).toContain('equals 5');
  });
});

function assertSound(lesson: BuiltinLesson, label: string) {
  const section: SectionIndex = new Map();
  for (const raw of lesson.steps) {
    const result = validateStep(structuredClone(raw), section);
    if (!result.ok) throw new Error(`${label}: ${result.reason} :: ${raw.say}`);
    expect(result.dropped, `${label}: ${raw.say}`).toEqual([]);
    expect(findFalseClaims(result.step.say)).toEqual([]);
  }
}

describe('every built-in lesson is valid for every class', () => {
  it.each(GRADE_IDS)('%s', (grade) => {
    const context = { grade };
    assertSound(alphabetLesson(ALPHABET, context), 'alphabet');
    assertSound(countingLesson(1, 30, context), 'count 1-30');
    assertSound(countingLesson(0, 5, context), 'count 0-5');
    for (const op of ['+', '-', '×', '÷'] as Op[]) assertSound(operationLesson(op, context), `operation ${op}`);
    for (const n of [1, 2, 7, 12, 13, 20]) assertSound(timesTable(n, context), `table ${n}`);
    for (const a of [0, 1, 2, 5, 12, 19, 60, 99, 4000]) {
      for (const b of [0, 1, 3, 10, 12, 25]) {
        for (const op of ['+', '-', '×', '÷'] as Op[]) {
          const sum = { a, b, op };
          if (!canTeachSum(sum)) continue;
          assertSound(sumDoubt(sum, context), `doubt ${a}${op}${b}`);
          assertSound(sumDoubt(sum, context, 7), `claim ${a}${op}${b}`);
          assertSound(sumAgain(sum, context), `again ${a}${op}${b}`);
        }
      }
    }
    assertSound(shapesLesson([...SHAPES], context), 'all shapes');
    assertSound(shapesLesson([], context), 'default shapes');
    assertSound(compareShapes('circle', 'square', context), 'compare');
    assertSound(fractionsIntro(context), 'fractions');
    for (let d = 1; d <= 12; d++) for (let n = 0; n <= d; n++) assertSound(fractionLesson(n, d, context), `${n}/${d}`);
  });

  it('puts something on the board in the very first step', () => {
    for (const claimed of [undefined, 5, 6]) expect(sumDoubt({ a: 2, b: 3, op: '+' }, { grade: 'c2' }, claimed).steps[0].actions!.length).toBeGreaterThan(0);
  });

  it('adapts the same sum to the class', () => {
    const lesson = (grade: GradeId) => kinds(sumDoubt({ a: 8, b: 7, op: '+' }, { grade }));
    expect(lesson('lkg')).toEqual(['equation', 'objects', 'equation']);
    expect(lesson('c2')).toContain('number_line');
    expect(kinds(sumDoubt({ a: 247, b: 185, op: '+' }, { grade: 'c5' }))).toContain('column_math');
  });
});

describe('curriculum', () => {
  it('covers every class with unique topic ids', () => {
    for (const grade of GRADE_IDS) expect(ALL_TOPICS.filter((t) => t.grade === grade).length).toBeGreaterThanOrEqual(8);
    expect(new Set(ALL_TOPICS.map((t) => t.id)).size).toBe(ALL_TOPICS.length);
    for (const topic of ALL_TOPICS) {
      expect(topic.prompt.length).toBeGreaterThan(5);
      expect(topic.goals.length).toBeGreaterThan(0);
      expect(topic.id.length).toBeLessThanOrEqual(120);
    }
  });
});
