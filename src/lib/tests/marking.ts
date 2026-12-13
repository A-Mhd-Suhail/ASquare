import { isUpperSchool, type GradeId } from '../grades';
import { checkStatement, wordsToDigits } from '../scene/math';
import { rightAnswer, type Answer, type Attempt, type Paper, type Question } from './types';

const tidy = (value: string) => value.normalize('NFC').toLowerCase().replace(/[.,!?;:'"“”‘’()]/g, ' ').replace(/\s+/g, ' ').trim();
/** For Class 6 and above, where "(2, 3)" is not "2.3": only spacing and a closing full stop are ignored. */
const exact = (value: string) => value.normalize('NFC').replace(/[−–]/g, '-').replace(/\s*([=+,()×÷^/])\s*/g, '$1').replace(/\s+/g, ' ').replace(/[.!\s]+$/, '').trim();
/** A formula or symbol, where capitals carry meaning: "CO" is not "Co". */
const capitalsMatter = (value: string) => /\d|\S[A-Z]/.test(value);

const UNIT = /^(?:%|°|°[CF]|(?:sq\.?\s*|cubic\s+)?(?:mm|cm|m|km)(?:\s*(?:\^?[23]|²|³))?|square\s+(?:cm|m)|(?:m|km|cm)\s*\/\s*(?:s|h|hr)(?:\s*(?:\^?2|²))?|kg|mg|g|ml|mL|l|L|rupees?|paise|[mk]?[NJWVA]|MW|kWh|Hz|Pa|K|Ω|ohms?|mol|s|sec|seconds?|min|minutes?|h|hours?|degrees?)$/;
const SAME_UNIT: Record<string, string> = { rupee: 'rupees', sec: 's', second: 's', seconds: 's', minute: 'min', minutes: 'min', hour: 'h', hours: 'h', ohm: 'Ω', ohms: 'Ω', degree: '°', degrees: '°', ml: 'mL', l: 'L' };

/** A single number, perhaps with a unit, so that "7 + 5" is not accepted as the answer 12. */
function measure(value: string): { number: string; unit: string } | null {
  const text = wordsToDigits(value.trim()).replace(/[−–]/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/\.$/, '');
  const found = /^(₹|rs\.?\s*)?(-?\d+(?:\.\d+)?(?:\/\d+)?)\s*(.*)$/i.exec(text);
  if (!found) return null;
  const unit = found[3].trim();
  if (unit && !UNIT.test(unit)) return null;
  const plain = unit.replace(/\s+/g, '').replace(/\^?2$/, '²').replace(/\^?3$/, '³').replace(/^(sq\.?|square)(\w+?)²?$/i, '$2²');
  return { number: found[2], unit: SAME_UNIT[plain] ?? plain };
}

const amount = (number: string) => { const [n, d] = number.split('/').map(Number); return d === undefined ? n : n / d; };

/** Whether two unequal numbers may be the same answer rounded differently, which only a reader can settle. */
function closeEnough(got: string, wanted: string, upper: boolean): boolean {
  const [g, w] = [amount(got), amount(wanted)];
  const places = got.split('.')[1]?.length ?? 0;
  if ((places > 0 || upper) && !got.includes('/') && g === Number(w.toFixed(places))) return true;
  const rounded = [got, wanted].some((n) => /[./]/.test(n));
  return upper && rounded && Math.abs(g - w) <= Math.abs(w) * 0.01;
}

/** Marks without any AI. Null when only a reader could tell. */
export function markLocally(question: Question, given: string, grade: GradeId = 'c1'): Answer | null {
  const answer = (verdict: Answer['verdict'], feedback?: string): Answer => ({ questionId: question.id, given, verdict, feedback });
  if (!given.trim()) return answer('wrong', 'No answer was given.');
  if (question.type === 'choice') return answer(given === rightAnswer(question) ? 'correct' : 'wrong');
  const expected = rightAnswer(question);
  const upper = isUpperSchool(grade);
  if (upper) {
    if (exact(given) === exact(expected) || (!capitalsMatter(expected) && exact(given).toLowerCase() === exact(expected).toLowerCase())) return answer('correct');
  } else if (tidy(given) === tidy(expected)) return answer('correct');
  const wanted = measure(expected);
  const got = measure(given);
  if (!wanted || !got) return null;
  // 500 cm may well be 5 m: another unit is for a reader to judge.
  if (wanted.unit && got.unit && wanted.unit !== got.unit) return null;
  const verdict = checkStatement(`${got.number} = ${wanted.number}`);
  if (verdict === 'unknown') return null;
  if (verdict === 'true') return answer('correct');
  if ((got.unit && !wanted.unit) || closeEnough(got.number, wanted.number, upper)) return null;
  return answer('wrong');
}

export function scoreAttempt(paper: Paper, answers: Answer[], extra: { id: string; at: string; retryOf?: string }): Attempt {
  return {
    ...extra, paper, answers,
    correct: answers.filter((a) => a.verdict === 'correct').length,
    marked: answers.filter((a) => a.verdict !== 'unmarked').length,
    total: paper.questions.length,
  };
}
