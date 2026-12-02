import { describe, expect, it } from 'vitest';
import { checkWork, type SeenLine } from '@/lib/work/check';

const seen = (...texts: string[]): SeenLine[] => texts.map((text) => ({ text, confidence: 1 }));
const verdicts = (lines: SeenLine[], question?: string) => checkWork(lines, { question }).lines.map((l) => l.verdict);

describe('checking written sums', () => {
  it('finds the wrong step, not only the final answer, and says what it should be', () => {
    const result = checkWork(seen('12 x 4 = 46', '46 + 7 = 53'), {});
    expect(result.result).toBe('mistake');
    expect(result.lines.map((l) => l.verdict)).toEqual(['wrong', 'correct']);
    expect(result.firstWrong).toBe(0);
    expect(result.lines[0].why).toContain('12 × 4 = 48');
    expect(result.lines[0].why).toContain('46');
  });
  it('reads a line that starts with "=" with the line above it', () => {
    const result = checkWork(seen('47 +38', '= 75', 'Ans: 75'), {});
    expect(result.lines.map((l) => l.verdict)).toEqual(['noted', 'wrong', 'noted']);
    expect(result.lines[1].why).toContain('85');
  });
  it('reads a sum written in columns', () => {
    expect(verdicts(seen('47', '+ 38', '-----', '75'))).toEqual(['noted', 'noted', 'noted', 'wrong']);
    expect(verdicts(seen('47', '+38', '85'))).toEqual(['noted', 'noted', 'correct']);
    expect(verdicts(seen('52', '- 27', '25'))).toEqual(['noted', 'noted', 'correct']);
  });
  it('says right work is right', () => {
    expect(checkWork(seen('12 × 4 = 48', '48 + 7 = 55'), { question: '12 × 4 + 7' })).toMatchObject({ result: 'correct', firstWrong: null });
  });
  it('notices correct steps that answer a different sum', () => {
    const result = checkWork(seen('47 + 36 = 83'), { question: '47 + 38' });
    expect(result.result).toBe('mistake');
    expect(result.final).toContain('85');
  });
  it('never calls unclear writing wrong', () => {
    expect(verdicts([{ text: '9 + 4 = 12', confidence: 0.3 }])).toEqual(['unclear']);
    expect(verdicts(seen('48+7=5ąźł'))).toEqual(['unclear']);
    expect(verdicts(seen('twelve and four'))).toEqual(['unclear']);
    expect(checkWork(seen('5 + ? = 9'), {}).result).toBe('unclear');
    expect(checkWork([], {}).result).toBe('unclear');
  });
  it('checks a hard-to-read line once the student has confirmed the words', () => {
    expect(verdicts([{ text: '9 + 4 = 12', confidence: 0.3, confirmed: true }])).toEqual(['wrong']);
  });
  it('does not say everything is right while a line is unread', () => {
    expect(checkWork(seen('2 + 2 = 4', '??'), {}).result).toBe('unclear');
  });
  it('handles fractions and division', () => {
    expect(checkWork(seen('1/2 + 1/4 = 2/6'), {}).lines[0].why).toContain('3/4');
    expect(verdicts(seen('96 ÷ 4 = 24'))).toEqual(['correct']);
  });
  it('does not take an unfinished line as a mistake', () => {
    expect(verdicts(seen('23 + 18 ='))).toEqual(['noted']);
  });
  it('explains in Tamil and Telugu', () => {
    expect(checkWork(seen('2 + 2 = 5'), { language: 'ta' }).lines[0].why).toMatch(/[஀-௿]/);
    expect(checkWork(seen('2 + 2 = 5'), { language: 'te' }).lines[0].why).toMatch(/[ఀ-౿]/);
  });
});
