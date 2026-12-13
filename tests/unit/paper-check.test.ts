import { describe, expect, it } from 'vitest';
import { agreedQuestions, verifyPrompt } from '@/lib/tests/generate';
import type { Question } from '@/lib/tests/types';

const choice: Question = { id: 'q1', topic: 't', type: 'choice', prompt: '3x + 2y = 16 and x - y = 2. Find x.', choices: ['6', '4'], answerIndex: 0, explanation: 'e' };
const written: Question = { id: 'q2', topic: 't', type: 'written', prompt: 'The 10th term of 4, 7, 10 ...', answer: '31', explanation: 'e' };

describe('a second look at the answer key', () => {
  it('does not tell the solver the answers', () => {
    expect(verifyPrompt([choice, written])).not.toMatch(/31|answerIndex|explanation/);
  });
  it('drops a question whose key is wrong and keeps the rest', () => {
    const reply = '{"id":"q1","working":"w","choice":1}\n{"id":"q2","working":"w","answer":"31"}';
    expect(agreedQuestions([choice, written], reply, 'c10').map((q) => q.id)).toEqual(['q2']);
  });
  it('keeps a question the second look says nothing about', () => {
    expect(agreedQuestions([choice, written], 'sorry', 'c10')).toHaveLength(2);
  });
});
