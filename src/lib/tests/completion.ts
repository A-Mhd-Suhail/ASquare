import { CURRICULUM, findTopic, type SubjectId } from '../curriculum';
import type { Profile, ProgressEntry } from '../storage/types';
import type { Attempt } from './types';

export interface SubjectStatus {
  subject: SubjectId;
  title: string;
  completed: number;
  total: number;
  /** Every lesson of the subject for this class has been finished. */
  finished: boolean;
  tested: boolean;
  /** Finished, and its test has not been taken yet. */
  due: boolean;
}

export function subjectStatus(profile: Pick<Profile, 'grade' | 'subjects'>, progress: ProgressEntry[], tests: Attempt[]): SubjectStatus[] {
  const done = new Set(progress.filter((p) => p.completed > 0).map((p) => p.key));
  return CURRICULUM[profile.grade].subjects.filter((s) => profile.subjects.includes(s.id)).map((s) => {
    const topics = s.chapters.flatMap((c) => c.topics);
    const completed = topics.filter((t) => done.has(t.id)).length;
    const finished = topics.length > 0 && completed === topics.length;
    const tested = tests.some((t) => t.paper.subject === s.id && t.paper.grade === profile.grade);
    return { subject: s.id, title: s.title, completed, total: topics.length, finished, tested, due: finished && !tested };
  });
}

/** The subject to offer a test for after this lesson, if finishing it finished the subject. */
export function testDue(profile: Pick<Profile, 'grade' | 'subjects'>, progress: ProgressEntry[], tests: Attempt[], topicId: string): SubjectId | null {
  const subject = findTopic(topicId)?.subject;
  return subjectStatus(profile, progress, tests).find((s) => s.subject === subject && s.due)?.subject ?? null;
}
