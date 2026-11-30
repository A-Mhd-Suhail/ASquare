import { describe, expect, it } from 'vitest';
import { checkStatement, findFalseClaims, matchChoice, numberWord, wordsToDigits } from '@/lib/scene/math';

describe('checkStatement', () => {
  it.each(['2 + 3 = 5', '9 - 4 = 5', '4 × 3 = 12', '4 x 3 = 12', '12 ÷ 3 = 4', '3/4 > 1/2', '1/2 + 1/4 = 3/4', '0.1 + 0.2 = 0.3', '2 + 3 × 4 = 14', '(2 + 3) × 4 = 20', '5 + 5 + 5 = 15', '17 = 5 × 3 + 2', '1,000 + 250 = 1,250', '2 + 3 ≠ 6', '2 < 5'])('accepts %s', (s) => {
    expect(checkStatement(s)).toBe('true');
  });
  it.each(['2 + 3 = 6', '4 × 3 = 13', '10 - 4 = 5', '1/2 > 3/4', '2 + 2 = 4 = 5'])('rejects %s', (s) => {
    expect(checkStatement(s)).toBe('false');
  });
  it.each(['2 apples + 3 apples = 5 apples', '2 + ? = 5', 'area = length × width', 'hello', '4 ÷ 0 = 0'])('does not judge %s', (s) => {
    expect(checkStatement(s)).toBe('unknown');
  });
});

describe('findFalseClaims', () => {
  it.each(['Two plus two equals five.', 'So 6 times 7 is equal to 41.', 'We see that 10 - 3 = 8.'])('catches %s', (s) => {
    expect(findFalseClaims(s)).not.toHaveLength(0);
  });
  it.each([
    'Two plus three equals five.',
    '10 + 2 + 3 = 15.',
    '2 plus 3 is not 6.',
    'If someone says 2 + 2 = 5, we check it.',
    'Is 2 + 2 = 5?',
    '7 divided by 2 equals 3 remainder 1.',
    'We have 3 mangoes and 2 bananas.',
    '5 times 4 gives 20, and 20 minus 5 gives 15.',
    '(2 + 3) × 4 = 20.',
    '1/2 plus 1/4 equals 3/4.',
    'Twelve minus five is seven.',
  ])('accepts %s', (s) => {
    expect(findFalseClaims(s)).toEqual([]);
  });
});

describe('answers to practice questions', () => {
  it('matches typed and spoken replies to a choice', () => {
    expect(matchChoice('five', ['4', '5', '6'])).toBe(1);
    expect(matchChoice('It is 6.', ['4', '5', '6'])).toBe(2);
    expect(matchChoice('b', ['A', 'B'])).toBe(1);
    expect(matchChoice('why is it 5?', ['4', '5'])).toBe(-1);
    expect(matchChoice('?', ['4'])).toBe(-1);
  });
});

describe('number words', () => {
  it('converts both ways', () => {
    expect(wordsToDigits('two plus three')).toBe('2 plus 3');
    expect(wordsToDigits('twenty-five and one hundred')).toBe('25 and 100');
    expect(findFalseClaims('Zero plus twenty-five equals twenty-five.')).toEqual([]);
    expect(findFalseClaims('Twenty plus five equals thirty.')).toHaveLength(1);
    expect(numberWord(7)).toBe('seven');
    expect(numberWord(42)).toBe('forty-two');
    expect(numberWord(100)).toBe('one hundred');
  });
});
