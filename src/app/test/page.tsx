'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { StudyReport } from '@/components/tests/StudyReport';
import { TestRunner } from '@/components/tests/TestRunner';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner } from '@/lib/client/learner';
import { authHeaders } from '@/lib/client/supabase';
import { useBooks, useStudentData } from '@/lib/client/useRecords';
import { formatWhen } from '@/lib/client/useLearningData';
import { SUBJECT_TITLES, type SubjectId } from '@/lib/curriculum';
import { asClass, GRADES } from '@/lib/grades';
import { asLanguage, LANGUAGES } from '@/lib/languages';
import { builtinMathsPaper } from '@/lib/tests/builtin';
import { subjectStatus } from '@/lib/tests/completion';
import type { Attempt, Paper } from '@/lib/tests/types';

type View = { kind: 'home' } | { kind: 'paper'; paper: Paper; retryOf?: string } | { kind: 'report'; attempt: Attempt };
type Wanted = { subject: SubjectId } | { book: { id: string; from: number; to: number } };

function Tests() {
  const params = useSearchParams();
  const { profile, store } = useLearner();
  const { data, failed, reload } = useStudentData(profile?.id);
  const { books } = useBooks(profile?.id);
  const [view, setView] = useState<View>({ kind: 'home' });
  const [making, setMaking] = useState('');
  const [problem, setProblem] = useState<{ text: string; parent: boolean } | null>(null);
  const [pages, setPages] = useState<Record<string, [number, number]>>({});
  if (!profile || !store) return null;
  const grade = asClass(profile.grade);
  const language = asLanguage(profile.language);

  async function start(wanted: Wanted, key: string) {
    if (making) return;
    setProblem(null);
    // Maths papers are made and checked here: no AI and no permission needed.
    if ('subject' in wanted && wanted.subject === 'maths') {
      return setView({ kind: 'paper', paper: builtinMathsPaper(grade, language) });
    }
    setMaking(key);
    try {
      const response = await fetch('/api/tests/paper', {
        method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ grade, language, studentRef: profile!.id, sessionRef: `test-${crypto.randomUUID()}`, ...('subject' in wanted ? { subject: wanted.subject } : { material: wanted.book }) }),
      });
      const body = (await response.json().catch(() => null)) as { paper?: Paper; error?: string; code?: string } | null;
      if (response.ok && body?.paper) setView({ kind: 'paper', paper: body.paper });
      else setProblem({ text: body?.error ?? 'The test could not be made. Please try again.', parent: ['consent_required', 'access_required', 'ai_not_configured', 'ai_setup'].includes(body?.code ?? '') });
    } catch (error) {
      console.error(error);
      setProblem({ text: 'The server cannot be reached. Please try again.', parent: false });
    } finally {
      setMaking('');
    }
  }

  if (view.kind === 'paper') {
    return <TestRunner key={`${view.paper.id}-${view.retryOf ?? ''}`} paper={view.paper} profile={profile} store={store} retryOf={view.retryOf}
      onLeave={() => setView({ kind: 'home' })} onDone={(attempt) => { setView({ kind: 'report', attempt }); void reload(); window.scrollTo(0, 0); }} />;
  }
  if (view.kind === 'report') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-quiet" onClick={() => setView({ kind: 'home' })}>All tests</button>
          <button type="button" className="btn btn-sun" onClick={() => setView({ kind: 'paper', paper: view.attempt.paper, retryOf: view.attempt.id })}>Retry this test</button>
        </div>
        <StudyReport attempt={view.attempt} />
      </div>
    );
  }

  const subjects = subjectStatus(profile, data?.progress ?? [], data?.tests ?? []);
  const asked = params.get('subject');
  const askedBook = params.get('material');
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Test</h1>
        <p className="text-soft">{GRADES[grade].label}, {LANGUAGES[language].name}. Choose what to be tested on.</p>
      </div>
      {failed && <p role="alert" className="panel border-danger">Saved results could not be loaded. <button type="button" className="link" onClick={() => void reload()}>Try again</button></p>}
      {problem && <p role="alert" className="panel border-danger" data-testid="test-problem">{problem.text} {problem.parent && <Link href="/parent?tab=privacy" className="link">Ask a grown-up to open Parent area</Link>}</p>}
      {making && <p role="status" className="panel">Nebula is writing your test…</p>}

      <section aria-labelledby="by-subject">
        <h2 id="by-subject" className="text-xl font-bold">Subject tests</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {subjects.map((s) => (
            <li key={s.subject} className={`panel space-y-2 ${asked === s.subject || s.due ? '!border-marigold' : ''}`} data-testid={`subject-${s.subject}`}>
              <h3 className="text-lg font-bold">{SUBJECT_TITLES[s.subject]}</h3>
              <p className="text-soft">{s.due ? 'All lessons finished. Your subject test is ready!' : `${s.completed} of ${s.total} lessons finished`}</p>
              {s.subject !== 'maths' && <p className="text-sm text-soft">Uses the AI teacher.</p>}
              <button type="button" className={`btn ${asked === s.subject || s.due ? 'btn-sun' : 'btn-primary'}`} disabled={Boolean(making)} onClick={() => void start({ subject: s.subject }, s.subject)}>Start {SUBJECT_TITLES[s.subject]} test</button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="written-work" className="panel flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1"><h2 id="written-work" className="text-xl font-bold">Check My Written Work</h2><p className="text-soft">Solve a sum on paper, show it to the camera, and find the step that went wrong.</p></div>
        <Link href="/test/written" className="btn btn-sun">Check My Written Work</Link>
      </section>

      {books && books.length > 0 && (
        <section aria-labelledby="from-books">
          <h2 id="from-books" className="text-xl font-bold">Tests from your books</h2>
          <ul className="mt-3 space-y-3">
            {books.map((book) => {
              const [from, to] = pages[book.id] ?? [book.readablePages[0], book.readablePages[Math.min(2, book.readablePages.length - 1)]];
              const picker = (label: string, value: number, change: (n: number) => void) => (
                <label className="flex items-center gap-2">{label}
                  <select className="field w-auto" value={value} onChange={(e) => change(Number(e.target.value))}>{book.readablePages.map((n) => <option key={n} value={n}>{n}</option>)}</select>
                </label>
              );
              return (
                <li key={book.id} className={`panel flex flex-wrap items-center gap-3 ${askedBook === book.id ? '!border-marigold' : ''}`}>
                  <h3 className="min-w-0 flex-1 text-lg font-bold">{book.title}</h3>
                  {picker('From page', from, (n) => setPages({ ...pages, [book.id]: [n, Math.max(n, to)] }))}
                  {picker('To page', to, (n) => setPages({ ...pages, [book.id]: [Math.min(from, n), n] }))}
                  <button type="button" className="btn btn-primary" disabled={Boolean(making)} onClick={() => void start({ book: { id: book.id, from, to } }, book.id)}>Test me on this book</button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="past" className="panel">
        <h2 id="past" className="text-xl font-bold">Past tests</h2>
        {!data ? <p role="status" className="mt-2 text-soft">Loading…</p> : data.tests.length === 0 ? <p className="mt-2 text-soft">No tests yet. Your results appear here after your first test.</p> : (
          <ul className="mt-3 divide-y divide-line">
            {data.tests.map((attempt) => (
              <li key={attempt.id} className="flex flex-wrap items-center gap-3 py-2" data-testid="past-test">
                <span className="min-w-0 flex-1"><strong>{attempt.paper.title}</strong><span className="block text-sm text-soft">{formatWhen(attempt.at)}. {attempt.correct} of {attempt.marked} right.</span></span>
                <button type="button" className="btn btn-quiet" onClick={() => setView({ kind: 'report', attempt })}>Review</button>
                <button type="button" className="btn btn-quiet" onClick={() => setView({ kind: 'paper', paper: attempt.paper, retryOf: attempt.id })}>Retry</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Keyed() {
  // A different student starts from their own list, never in another's paper.
  const { profile } = useLearner();
  return <Tests key={profile?.id} />;
}

export default function TestPage() {
  return <LearnerPage><Suspense fallback={null}><Keyed /></Suspense></LearnerPage>;
}
