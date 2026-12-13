import { BOARDS, GRADES, isUpperSchool, type BoardId, type GradeId } from '../grades';

type Supported = 'en' | 'ta' | 'te';

/**
 * A short instruction naming the books to follow. Classes up to 5 on CBSE are already covered by the
 * app's standing instructions, so nothing is added for them.
 */
export function boardLine(grade: GradeId, board: BoardId = 'cbse-ncert'): string {
  if (board === 'cbse-ncert' && !isUpperSchool(grade)) return '';
  return `School board: ${BOARDS[board]}, ${GRADES[grade].label}. Follow the syllabus, terms, notation and methods of that board's books. Never quote a chapter or page number that was not given to you.`;
}

const ENGLISH_WORDS = new Set(['what', 'why', 'how', 'is', 'are', 'the', 'a', 'an', 'explain', 'show', 'me', 'my', 'do', 'does', 'can', 'you', 'please', 'tell', 'of', 'to', 'in', 'and', 'plus', 'minus', 'equal', 'equals', 'times', 'simple', 'simpler', 'example', 'again', 'understand', 'dont', "don't", 'i', 'it', 'this', 'that', 'give', 'more', 'about', 'with', 'for', 'not', 'does', 'did', 'when', 'where', 'which', 'who']);

/**
 * The language to answer in. It follows the script of what the child just asked, so a Telugu question after
 * Tamil lessons is answered in Telugu, and a plain English question in English. Tamil or Telugu typed in English
 * letters, a single English word, and the lessons the app starts itself keep the saved choice.
 */
export function replyLanguage(message: string, saved: Supported, mode: 'lesson' | 'doubt'): Supported {
  if (mode !== 'doubt') return saved;
  const count = (pattern: RegExp) => (message.match(pattern) ?? []).length;
  const tamil = count(/\p{Script=Tamil}/gu);
  const telugu = count(/\p{Script=Telugu}/gu);
  if (Math.max(tamil, telugu) >= 3 && tamil !== telugu) return tamil > telugu ? 'ta' : 'te';
  const letters = count(/\p{L}/gu);
  if (letters && count(/\p{Script=Latin}/gu) === letters) {
    const words = message.toLowerCase().split(/[^a-z']+/).filter(Boolean);
    const english = words.filter((w) => ENGLISH_WORDS.has(w)).length;
    if (words.length >= 3 && english >= 3 && english / words.length >= 0.5) return 'en';
  }
  return saved;
}
