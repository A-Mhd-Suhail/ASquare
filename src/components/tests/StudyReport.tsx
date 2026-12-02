import Link from 'next/link';
import { studyReport, type TopicResult } from '@/lib/tests/report';
import { rightAnswer, type Attempt, type Verdict } from '@/lib/tests/types';

const MARK: Record<Verdict, [string, string]> = {
  correct: ['✓ Right', 'border-leaf bg-green-50'], wrong: ['✗ Not right', 'border-danger bg-red-50'], unmarked: ['Not marked', 'border-marigold bg-marigold-soft'],
};

function Topics({ title, topics, empty }: { title: string; topics: TopicResult[]; empty: string }) {
  return (
    <div>
      <h3 className="font-bold">{title}</h3>
      {topics.length ? <ul className="mt-1 list-disc pl-5">{topics.map((t) => <li key={t.topic}>{t.topic} ({t.correct} of {t.marked})</li>)}</ul> : <p className="mt-1 text-soft">{empty}</p>}
    </div>
  );
}

/** One test's marks, every answer with its explanation, and what to study next. */
export function StudyReport({ attempt }: { attempt: Attempt }) {
  const report = studyReport(attempt);
  return (
    <article className="space-y-5" data-testid="study-report">
      <div className="panel space-y-3">
        <h2 className="text-2xl font-bold">Study report: {attempt.paper.title}</h2>
        <p className="text-sm text-soft">{new Date(attempt.at).toLocaleString('en-IN')}. Questions {attempt.paper.source === 'ai' ? 'written by the AI teacher, which can make mistakes' : 'made and checked by the app'}.</p>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div><dt className="text-soft">Score</dt><dd className="font-display text-3xl font-bold" data-testid="score">{attempt.correct} of {attempt.marked}</dd></div>
          <div><dt className="text-soft">Accuracy</dt><dd className="font-display text-3xl font-bold" data-testid="accuracy">{report.accuracy === null ? 'Not marked' : `${report.accuracy}%`}</dd></div>
          <div><dt className="text-soft">Questions</dt><dd className="font-display text-3xl font-bold">{attempt.total}{report.unmarked ? <span className="text-base font-normal"> ({report.unmarked} not marked)</span> : null}</dd></div>
        </dl>
      </div>
      <div className="panel grid gap-4 sm:grid-cols-2">
        <Topics title="Understood well" topics={report.strong} empty="Nothing here yet." />
        <Topics title="Needs practice" topics={report.weak} empty="No topic stands out as needing practice." />
        <div className="sm:col-span-2">
          <h3 className="font-bold">What to study next</h3>
          <ul className="mt-1 list-disc pl-5">{report.suggestions.map((s) => <li key={s.text}>{s.href ? <Link href={s.href} className="link">{s.text}</Link> : s.text}</li>)}</ul>
        </div>
      </div>
      <ol className="space-y-3">
        {attempt.paper.questions.map((question, i) => {
          const answer = attempt.answers.find((a) => a.questionId === question.id);
          const [label, colour] = MARK[answer?.verdict ?? 'unmarked'];
          return (
            <li key={question.id} className={`rounded-xl border-2 p-4 ${colour}`} data-testid="reviewed" data-verdict={answer?.verdict}>
              <p className="text-sm font-bold">{label}. {question.topic}{question.page ? ` (page ${question.page})` : ''}</p>
              <p className="mt-1 text-lg">{i + 1}. {question.prompt}</p>
              <p className="mt-1">Answer given: <strong>{answer?.given || 'none'}</strong></p>
              {answer?.verdict !== 'correct' && <p>Right answer: <strong>{rightAnswer(question)}</strong></p>}
              <p className="mt-1">{question.explanation}</p>
              {answer?.feedback && <p className="mt-1">{answer.feedback}</p>}
            </li>
          );
        })}
      </ol>
    </article>
  );
}
