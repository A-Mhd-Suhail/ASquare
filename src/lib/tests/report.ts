/** Everything a report says is worked out from saved results. Nothing is invented. */
import type { Profile, ProgressEntry, SessionSummary } from '../storage/types';
import type { WorkRecord } from '../work/check';
import { subjectStatus } from './completion';
import type { Attempt } from './types';

export interface TopicResult { topic: string; topicId?: string; correct: number; marked: number }
export interface Suggestion { text: string; href?: string }

/** At or above this share of right answers a topic is going well; below the other it needs practice. */
const WELL = 0.8;
const PRACTISE = 0.6;

export function topicResults(attempts: Attempt[]): TopicResult[] {
  const found = new Map<string, TopicResult>();
  for (const attempt of attempts) {
    for (const answer of attempt.answers) {
      const question = attempt.paper.questions.find((q) => q.id === answer.questionId);
      if (!question || answer.verdict === 'unmarked') continue;
      const name = attempt.paper.material ? `${attempt.paper.material.title}: ${question.topic}` : question.topic;
      const entry = found.get(name) ?? { topic: name, topicId: question.topicId, correct: 0, marked: 0 };
      entry.marked++;
      if (answer.verdict === 'correct') entry.correct++;
      found.set(name, entry);
    }
  }
  return [...found.values()].sort((a, b) => a.correct / a.marked - b.correct / b.marked || a.topic.localeCompare(b.topic));
}

export const goingWell = (topics: TopicResult[]) => topics.filter((t) => t.correct / t.marked >= WELL);
export const needsPractice = (topics: TopicResult[]) => topics.filter((t) => t.correct / t.marked < PRACTISE);
/** Per cent, or null when nothing could be marked. */
export const percent = (correct: number, marked: number) => (marked ? Math.round((correct / marked) * 100) : null);

function studyAgain(weak: TopicResult[]): Suggestion[] {
  return weak.slice(0, 4).map((t) => ({
    text: `Study “${t.topic}” again: ${t.correct} of ${t.marked} right.`,
    href: t.topicId ? `/classroom?topic=${encodeURIComponent(t.topicId)}` : undefined,
  }));
}

export function studyReport(attempt: Attempt) {
  const topics = topicResults([attempt]);
  const weak = needsPractice(topics);
  const unmarked = attempt.total - attempt.marked;
  const suggestions = studyAgain(weak);
  const middle = topics.filter((t) => !weak.includes(t) && !goingWell(topics).includes(t));
  if (!weak.length && middle.length) suggestions.push({ text: `Practise “${middle[0].topic}” once more, then retry this test.` });
  if (unmarked) suggestions.push({ text: `Ask a grown-up to look at ${unmarked} ${unmarked === 1 ? 'answer' : 'answers'} that could not be marked.` });
  if (!suggestions.length && attempt.marked) suggestions.push({ text: 'All marked answers are right. Try the next lesson or another subject.', href: '/curriculum' });
  return { accuracy: percent(attempt.correct, attempt.marked), unmarked, topics, strong: goingWell(topics), weak, suggestions };
}

export interface Activity { at: string; text: string }

export function studentSummary(input: { profile: Profile; progress: ProgressEntry[]; sessions: SessionSummary[]; tests: Attempt[]; work: WorkRecord[] }) {
  const { profile, progress, sessions, tests, work } = input;
  const correct = tests.reduce((n, t) => n + t.correct, 0);
  const marked = tests.reduce((n, t) => n + t.marked, 0);
  const topics = topicResults(tests);
  const subjects = subjectStatus(profile, progress, tests);
  const weak = needsPractice(topics);
  const suggestions = studyAgain(weak);
  for (const s of subjects.filter((x) => x.due)) suggestions.push({ text: `All ${s.title} lessons are finished. Take the subject test.`, href: `/test?subject=${s.subject}` });
  const activity: Activity[] = [
    ...sessions.map((s) => ({ at: s.updatedAt, text: `${s.status === 'completed' ? 'Finished' : 'Started'} the lesson “${s.title}”` })),
    ...tests.map((t) => ({ at: t.at, text: `Took “${t.paper.title}”: ${t.correct} of ${t.marked} right` })),
    ...work.map((w) => ({ at: w.at, text: `Checked written work${w.question ? ` for ${w.question}` : ''}: ${w.result === 'correct' ? 'correct' : w.result === 'mistake' ? 'a mistake was found' : 'could not be fully read'}` })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return {
    lessonsCompleted: progress.reduce((n, p) => n + p.completed, 0),
    testsTaken: tests.length, correct, marked, accuracy: percent(correct, marked),
    subjects, topics, strong: goingWell(topics), weak, suggestions, activity,
    mistakes: work.filter((w) => w.result === 'mistake'),
    empty: !progress.length && !sessions.length && !tests.length && !work.length,
  };
}
