import type { SubjectId } from '../curriculum/types';
import type { GradeId } from '../grades';
import type { LanguageId } from '../languages';

export interface Question {
  id: string;
  /** The syllabus topic or book page the question is about. */
  topic: string;
  topicId?: string;
  type: 'choice' | 'written';
  prompt: string;
  choices?: string[];
  answerIndex?: number;
  /** The expected written answer. */
  answer?: string;
  explanation: string;
  /** The page of the uploaded book it comes from. */
  page?: number;
}

export interface Paper {
  id: string;
  title: string;
  subject: SubjectId | 'book';
  grade: GradeId;
  language: LanguageId;
  source: 'builtin' | 'ai';
  model?: string;
  material?: { id: string; title: string };
  questions: Question[];
}

/** "unmarked" means the app could not tell, so a grown-up should look. It is never counted as wrong. */
export type Verdict = 'correct' | 'wrong' | 'unmarked';

export interface Answer { questionId: string; given: string; verdict: Verdict; feedback?: string }

/** One finished test. Everything the reports show comes from these. */
export interface Attempt {
  id: string;
  at: string;
  paper: Paper;
  answers: Answer[];
  correct: number;
  /** Questions that could be marked. */
  marked: number;
  total: number;
  retryOf?: string;
}

export const rightAnswer = (q: Question) => (q.type === 'choice' ? q.choices?.[q.answerIndex ?? -1] ?? '' : q.answer ?? '');
