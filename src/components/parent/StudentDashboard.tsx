'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StudyReport } from '@/components/tests/StudyReport';
import { formatWhen } from '@/lib/client/useLearningData';
import { useBooks, useStudentData } from '@/lib/client/useRecords';
import { SUBJECT_TITLES } from '@/lib/curriculum';
import { asClass, GRADES } from '@/lib/grades';
import { asLanguage, LANGUAGES } from '@/lib/languages';
import { studentSummary, type TopicResult } from '@/lib/tests/report';
import type { Profile } from '@/lib/storage/types';
import { UsageCharts } from './UsageCharts';

function Section({ title, children, testId }: { title: string; children: React.ReactNode; testId?: string }) {
  return <section className="panel space-y-3" data-testid={testId}><h3 className="text-xl font-bold">{title}</h3>{children}</section>;
}
const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-soft">{children}</p>;
const Topics = ({ list, empty }: { list: TopicResult[]; empty: string }) => (list.length
  ? <ul className="list-disc pl-5">{list.map((t) => <li key={t.topic}>{t.topic}: {t.correct} of {t.marked} right</li>)}</ul>
  : <Empty>{empty}</Empty>);

/** One student's real records: lessons, tests, written work and books. */
export function StudentDashboard({ profile }: { profile: Profile }) {
  const { data, failed, reload } = useStudentData(profile.id);
  const { books, problem: bookProblem, reload: reloadBooks } = useBooks(profile.id);
  const [open, setOpen] = useState<string | null>(null);
  if (failed) return <p role="alert" className="panel border-danger">{profile.nickname}’s records could not be loaded. <button type="button" className="link" onClick={() => void reload()}>Try again</button></p>;
  if (!data) return <p role="status">Loading {profile.nickname}’s records…</p>;
  const summary = studentSummary({ profile, progress: data.progress, sessions: data.sessions, tests: data.tests, work: data.work });
  const name = profile.nickname;
  const stats: [string, string, string][] = [
    ['Lessons completed', String(summary.lessonsCompleted), 'lessons'],
    ['Tests attempted', String(summary.testsTaken), 'tests'],
    ['Marks', summary.marked ? `${summary.correct} of ${summary.marked}` : 'No marks yet', 'marks'],
    ['Accuracy', summary.accuracy === null ? 'No marks yet' : `${summary.accuracy}%`, 'accuracy'],
  ];
  return (
    <div className="space-y-5" data-testid="student-dashboard" data-student={profile.id}>
      <div>
        <h2 className="text-2xl font-bold"><span aria-hidden="true">{profile.avatar} </span>{name}</h2>
        <p className="text-soft">{GRADES[asClass(profile.grade)].label}, {LANGUAGES[asLanguage(profile.language)].name}. {profile.subjects.map((s) => SUBJECT_TITLES[s]).join(', ')}.</p>
      </div>
      {summary.empty && <p className="panel !border-marigold" data-testid="no-records">Nothing is recorded for {name} yet. Ask {name} to finish a lesson under <strong>My learning</strong> or take one under <strong>Test</strong>. Results appear here afterwards.</p>}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value, id]) => <div key={id} className="panel"><dt className="text-soft">{label}</dt><dd className="font-display text-2xl font-bold sm:text-3xl" data-testid={`stat-${id}`}>{value}</dd></div>)}
      </dl>

      <UsageCharts student={profile.id} progress={data.progress} sessions={data.sessions} tests={data.tests} />

      <Section title="Overall study report" testId="overall-report">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><h4 className="font-bold">Doing well</h4><Topics list={summary.strong} empty="No test results to show this yet." /></div>
          <div><h4 className="font-bold">Struggling with</h4><Topics list={summary.weak} empty={summary.marked ? 'No topic stands out.' : 'No test results to show this yet.'} /></div>
        </div>
        <div><h4 className="font-bold">What to do next</h4>
          {summary.suggestions.length ? <ul className="list-disc pl-5">{summary.suggestions.map((s) => <li key={s.text}>{s.text}</li>)}</ul> : <Empty>{summary.testsTaken ? 'Nothing needs attention from the tests so far.' : 'Suggestions appear after the first test.'}</Empty>}
        </div>
      </Section>

      <Section title="Subject progress" testId="subject-progress">
        <ul className="space-y-3">
          {summary.subjects.map((s) => (
            <li key={s.subject}>
              <div className="flex flex-wrap justify-between gap-2"><span>{s.title}</span><span className="text-soft">{s.completed} of {s.total} lessons{s.tested ? ', test taken' : s.due ? ', test ready' : ''}</span></div>
              <progress className="h-3 w-full accent-[var(--leaf)]" max={s.total} value={s.completed} aria-label={`${s.title}: ${s.completed} of ${s.total} lessons completed`} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Test history" testId="test-history">
        {data.tests.length === 0 ? <Empty>No tests yet. {name} can take one with the Test button on My learning.</Empty> : (
          <ul className="divide-y divide-line">
            {data.tests.map((attempt) => (
              <li key={attempt.id} className="py-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1"><strong>{attempt.paper.title}</strong><span className="block text-sm text-soft">{formatWhen(attempt.at)}. {attempt.correct} of {attempt.marked} right{attempt.total > attempt.marked ? `, ${attempt.total - attempt.marked} not marked` : ''}.{attempt.retryOf ? ' Retry.' : ''}</span></span>
                  <button type="button" className="btn btn-quiet" aria-expanded={open === attempt.id} onClick={() => setOpen(open === attempt.id ? null : attempt.id)}>{open === attempt.id ? 'Close report' : 'See answers and report'}</button>
                </div>
                {open === attempt.id && <div className="mt-3"><StudyReport attempt={attempt} /></div>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Written work checks" testId="work-history">
        {data.work.length === 0 ? <Empty>No written work checked yet. It is under Test, then Check My Written Work.</Empty> : (
          <ul className="space-y-3">
            {data.work.map((w) => (
              <li key={w.id} className="rounded-xl bg-paper p-3">
                <p className="font-bold">{w.question || 'Written work'}: {w.result === 'correct' ? 'all steps right' : w.result === 'mistake' ? 'a mistake was found' : 'could not be fully read'}</p>
                <p className="text-sm text-soft">{formatWhen(w.at)}. {w.reader === 'typed' ? 'Typed in.' : 'Read from a picture, which is not kept.'}</p>
                <ul className="mt-1">{w.lines.map((l, i) => <li key={i}>{l.verdict === 'wrong' ? '✗ ' : l.verdict === 'correct' ? '✓ ' : l.verdict === 'unclear' ? '? ' : ''}<span className="font-mono">{l.text}</span>{l.verdict === 'wrong' && l.why ? <span className="block text-danger">{l.why}</span> : null}</li>)}</ul>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Uploaded books and syllabus" testId="books-list">
        {bookProblem ? <p role="alert" className="text-danger">{bookProblem} <button type="button" className="link" onClick={() => void reloadBooks()}>Try again</button></p>
          : books === null ? <p role="status">Loading…</p> : books.length === 0 ? <Empty>No books uploaded. This is optional; they can be added under My learning, then Open my books.</Empty> : (
            <ul className="list-disc pl-5">{books.map((b) => <li key={b.id}><strong>{b.title}</strong>: {b.readablePages.length} of {b.totalPages} pages readable, added {formatWhen(b.at)}</li>)}</ul>
          )}
        <p className="text-sm text-soft">To open or remove a book, choose {name} at the top of <Link href="/books" className="link">My books</Link>.</p>
      </Section>

      <Section title="Recent learning activity" testId="activity">
        {summary.activity.length === 0 ? <Empty>Nothing yet.</Empty> : <ul className="space-y-1">{summary.activity.slice(0, 12).map((a, i) => <li key={i}><span className="text-sm text-soft">{formatWhen(a.at)}</span> {a.text}</li>)}</ul>}
      </Section>
    </div>
  );
}
