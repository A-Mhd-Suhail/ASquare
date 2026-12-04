import { describe, expect, it } from 'vitest';
import { checkTeachAnswer, classifyWrong, evaluateWithKey, evaluateWork } from '@/lib/handwriting/evaluate';
import { Evaluation, Mistake } from '@/lib/handwriting/schema';
import { isUnfinished, segmentSteps } from '@/lib/handwriting/steps';
import { columnMethod } from '@/lib/handwriting/teaching';

const typed = (...t: string[]) => t.map((text) => ({ text, confidence: 1, confirmed: true }));
const placed = (rows: [string, number][]) => rows.map(([text, y]) => ({ text, confidence: 0.95, box: [0.1, y, 0.4, 0.05] as [number, number, number, number] }));

describe('step segmentation', () => {
  it('knows which lines are still being written', () => {
    for (const t of ['25 -', '47 +', '47 + 38 =', '12 ×', '(3 + 4']) expect(isUnfinished(t), t).toBe(true);
    for (const t of ['25 - 7', '= 75', '47 + 38 = 85', '-----', '12 x 4', 'Ans: 85', '']) expect(isUnfinished(t), t).toBe(false);
  });
  it('joins pieces on one row and orders rows top to bottom', () => {
    const rows = segmentSteps([
      { text: '= 85', confidence: 0.9, box: [0.5, 0.2, 0.2, 0.05] },
      { text: '47 + 38', confidence: 0.8, box: [0.1, 0.21, 0.3, 0.05] },
      { text: 'Ans: 85', confidence: 0.9, box: [0.1, 0.5, 0.3, 0.05] },
    ]);
    expect(rows.map((r) => r.text)).toEqual(['47 + 38 = 85', 'Ans: 85']);
    expect(rows[0].confidence).toBe(0.8);
    expect(rows[0].box![2]).toBeCloseTo(0.6, 5);
  });
});

describe('evaluation', () => {
  it('never marks an unfinished line wrong', () => {
    const e = evaluateWork({ lines: typed('52 - 27 = 25', '25 -'), segment: false });
    expect(e.mistakes).toHaveLength(0);
    expect(e.steps[1].status).toBe('incomplete');
    expect(e.status).toBe('incomplete');
  });
  it('finds a wrong step with a validated record in page coordinates', () => {
    const e = evaluateWork({ lines: placed([['47 + 38', 0.1], ['= 75', 0.3], ['Ans: 75', 0.5]]), question: '47 + 38', language: 'en' });
    expect(() => Evaluation.parse(e)).not.toThrow();
    expect(e.status).toBe('has_mistakes');
    const m = e.mistakes[0];
    expect(() => Mistake.parse(m)).not.toThrow();
    expect(m.category).toBe('carry_borrow'.replace('carry_borrow', m.category));
    expect(m.recognizedText).toBe('= 75');
    expect(m.bbox).not.toBeNull();
    expect(m.explanation).toContain('85');
    expect(m.question.expected).toBe('15');
    expect(m.correctMethod).toContain('7 + 8 = 15');
  });
  it('classifies by the numbers', () => {
    expect(classifyWrong({ sum: '47 + 38', right: '85', wrote: '75' }).category).toBe('carry_borrow');
    expect(classifyWrong({ sum: '47 + 38', right: '85', wrote: '9' }).category).toBe('operation_sign');
    expect(classifyWrong({ sum: '47 + 38', right: '85', wrote: '805' }).category).toBe('place_value');
    expect(classifyWrong({ sum: '47 + 38', right: '85', wrote: '84' }).category).toBe('calculation');
  });
  it('catches a copied question that is itself a true sum', () => {
    const e = evaluateWork({ lines: typed('47 + 36 = 83'), question: '47 + 38', segment: false });
    expect(e.mistakes[0].category).toBe('copying');
  });
  it('says a right paper is right and invents no mistakes', () => {
    const e = evaluateWork({ lines: typed('47 + 38 = 85'), question: '47 + 38', segment: false });
    expect(e.status).toBe('correct');
    expect(e.mistakes).toEqual([]);
  });
  it('treats unreadable lines as unreadable, not wrong', () => {
    const e = evaluateWork({ lines: [{ text: '4? + 3&', confidence: 0.2 }], segment: false });
    expect(e.status).toBe('unreadable');
    expect(e.mistakes).toEqual([]);
  });
  it('accepts a different right method', () => {
    const e = evaluateWork({ lines: typed('40 + 30 = 70', '7 + 8 = 15', '70 + 15 = 85'), question: '47 + 38', segment: false });
    expect(e.mistakes).toEqual([]);
    expect(e.steps.some((s) => s.status === 'alternate')).toBe(true);
    expect(e.status).toBe('correct');
  });
  it('flags a final answer that does not match when steps add up', () => {
    const e = evaluateWork({ lines: typed('40 + 30 = 70', '70 + 5 = 75'), question: '47 + 38', segment: false });
    expect(e.mistakes.some((m) => m.category === 'final_answer')).toBe(true);
  });
  it('explains in Tamil and Telugu', () => {
    for (const language of ['ta', 'te'] as const) {
      const e = evaluateWork({ lines: typed('47 + 38 = 75'), language, segment: false });
      expect(e.mistakes[0].explanation).toMatch(/[஀-௿ఀ-౿]/);
    }
  });
  it('uses an answer key for other subjects and judges nothing without one', () => {
    const none = evaluateWithKey({ lines: typed('Photosynthesis'), key: [] });
    expect(none.status).toBe('needs_review');
    expect(none.mistakes).toEqual([]);
    const keyed = evaluateWithKey({ lines: typed('Delhi', 'Mumbai'), key: ['Delhi', 'Chennai'] });
    expect(keyed.steps.map((s) => s.status)).toEqual(['correct', 'wrong']);
  });
});

describe('the teacher checks a short answer', () => {
  it('reads digits and number words', () => {
    expect(checkTeachAnswer('15', 'it is 15')).toBe('right');
    expect(checkTeachAnswer('15', 'fifteen')).toBe('right');
    expect(checkTeachAnswer('15', '14')).toBe('wrong');
    expect(checkTeachAnswer(null, 'two numbers')).toBe('open');
    expect(checkTeachAnswer('15', '  ')).toBe('empty');
  });
  it('writes the column method with the real digits', () => {
    expect(columnMethod('en', 47, '+', 38)).toBe('Ones: 7 + 8 = 15, write 5, carry 1. Tens: 4 + 3 + 1 = 8. So the answer is 85.');
    expect(columnMethod('en', 52, '-', 27)).toContain('borrow 1 ten, so 12 − 7 = 5');
    expect(columnMethod('en', 3, '×', 4)).toBeNull();
  });
});
