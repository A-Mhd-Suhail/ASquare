import { checkStatement, wordsToDigits } from '../scene/math';
import { rightAnswer, type Answer, type Attempt, type Paper, type Question } from './types';

const tidy = (value: string) => value.normalize('NFC').toLowerCase().replace(/[.,!?;:'"“”‘’()]/g, ' ').replace(/\s+/g, ' ').trim();
/** A single number, perhaps with a unit, so that "7 + 5" is not accepted as the answer 12. */
const asNumber = (value: string) => /^(?:₹|rs\.?\s*)?(-?\d+(?:\.\d+)?(?:\/\d+)?)\s*(?:%|cm|m|km|kg|g|l|ml|rupees?|paise|sq\.? ?cm|square cm)?\.?$/i.exec(wordsToDigits(value.trim()))?.[1];

/** Marks without any AI. Null when only a reader of the language could tell. */
export function markLocally(question: Question, given: string): Answer | null {
  const answer = (verdict: Answer['verdict'], feedback?: string): Answer => ({ questionId: question.id, given, verdict, feedback });
  if (!given.trim()) return answer('wrong', 'No answer was given.');
  if (question.type === 'choice') return answer(given === rightAnswer(question) ? 'correct' : 'wrong');
  const expected = rightAnswer(question);
  if (tidy(given) === tidy(expected)) return answer('correct');
  const wanted = asNumber(expected);
  const got = asNumber(given);
  if (wanted && got) {
    const verdict = checkStatement(`${got} = ${wanted}`);
    if (verdict !== 'unknown') return answer(verdict === 'true' ? 'correct' : 'wrong');
  }
  return null;
}

export function scoreAttempt(paper: Paper, answers: Answer[], extra: { id: string; at: string; retryOf?: string }): Attempt {
  return {
    ...extra, paper, answers,
    correct: answers.filter((a) => a.verdict === 'correct').length,
    marked: answers.filter((a) => a.verdict !== 'unmarked').length,
    total: paper.questions.length,
  };
}
