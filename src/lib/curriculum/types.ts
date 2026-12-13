import type { GradeId } from '../grades';

export const SUBJECT_IDS = ['literacy', 'english', 'maths', 'evs', 'science', 'social', 'physics', 'chemistry', 'biology', 'computer', 'accountancy', 'business', 'economics'] as const;
export type SubjectId = (typeof SUBJECT_IDS)[number];

export interface Source { id: string; title: string; publisher: string; url: string }

export interface Topic {
  id: string;
  title: string;
  grade: GradeId;
  subject: SubjectId;
  chapterId: string;
  chapter: string;
  /** What the child should be able to do. Also given to the AI teacher. */
  goals: string[];
  /** The request sent to the teacher when the topic is opened. */
  prompt: string;
}

export interface Chapter { id: string; title: string; topics: Topic[] }
export interface Subject { id: SubjectId; title: string; chapters: Chapter[] }
export interface GradeCurriculum { grade: GradeId; sourceIds: string[]; subjects: Subject[] }
