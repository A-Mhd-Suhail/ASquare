'use client';

import { Thinking } from '@/components/ui/Thinking';
import Link from 'next/link';
import { PermissionLink } from '@/components/ui/PermissionLink';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { StudyReport } from '@/components/tests/StudyReport';
import { TestRunner } from '@/components/tests/TestRunner';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner, useTeacher } from '@/lib/client/learner';
import { CHARACTERS } from '@/lib/characters/registry';
import { authHeaders } from '@/lib/client/supabase';
import { useBooks, useStudentData } from '@/lib/client/useRecords';
import { formatWhen } from '@/lib/client/useLearningData';
import { SUBJECT_TITLES, type SubjectId } from '@/lib/curriculum';
import { asClass, GRADES, isUpperSchool } from '@/lib/grades';
import { asLanguage, LANGUAGES } from '@/lib/languages';
import { builtinMathsPaper } from '@/lib/tests/builtin';
import { subjectStatus } from '@/lib/tests/completion';
import { clearDraft, loadDraft, type TestDraft } from '@/lib/tests/draft';
import type { Attempt, Paper } from '@/lib/tests/types';

type View = { kind: 'home' } | { kind: 'paper'; paper: Paper; retryOf?: string; draft?: TestDraft } | { kind: 'report'; attempt: Attempt; live: boolean };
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
  const teacher = useTeacher().id;
  const teacherName = CHARACTERS[teacher].name;
  const [cleared, setCleared] = useState(0);
  // A test left half way is kept on this device until it is finished or the child starts again.
  // "cleared" says the saved test was removed, so it is looked for again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const draft = useMemo(() => (profile && view.kind === 'home' ? loadDraft(profile.id) : null), [profile, view.kind, cleared]);
  if (!profile || !store) return null;
  const grade = asClass(profile.grade);
  const language = asLanguage(profile.language);

  async function start(wanted: Wanted, key: string) {
    if (making) return;
    setProblem(null);
    // Primary maths papers are made and checked here: no AI and no permission needed.
    if ('subject' in wanted && wanted.subject === 'maths' && !isUpperSchool(grade)) {
      return setView({ kind: 'paper', paper: builtinMathsPaper(grade, language) });
    }
    setMaking(key);
    try {
      const response = await fetch('/api/tests/paper', {
        method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ grade, language, board: profile!.curriculum, studentRef: profile!.id, sessionRef: `test-${crypto.randomUUID()}`, ...('subject' in wanted ? { subject: wanted.subject } : { material: wanted.book }) }),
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
    return <TestRunner key={`${view.paper.id}-${view.retryOf ?? ''}-${view.draft?.attemptId ?? ''}`} paper={view.paper} profile={profile} store={store} retryOf={view.retryOf} draft={view.draft}
      onLeave={() => setView({ kind: 'home' })} onDone={(attempt) => { setView({ kind: 'report', attempt, live: true }); void reload(); window.scrollTo(0, 0); }} />;
  }
  if (view.kind === 'report') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-quiet" onClick={() => setView({ kind: 'home' })}>All tests</button>
          <button type="button" className="btn btn-sun" onClick={() => setView({ kind: 'paper', paper: view.attempt.paper, retryOf: view.attempt.id })}>Retry this test</button>
          <Link href="/dashboard" className="btn btn-quiet">Back to my learning</Link>
        </div>
        <StudyReport attempt={view.attempt} viewer={{ profile, teacher, live: view.live }} />
      </div>
    );
  }

  const subjects = subjectStatus(profile, data?.progress ?? [], data?.tests ?? []);
  const asked = params.get('subject');
  const askedBook = params.get('material');
  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <CharacterFigure id={teacher} state="idle" className="h-20 w-auto shrink-0" label={`${teacherName}, your teacher`} />
        <div>
          <h1 className="text-3xl sm:text-4xl">Test</h1>
          <p className="text-soft">{GRADES[grade].label}, {LANGUAGES[language].name}. Choose what to be tested on.</p>
        </div>
      </div>
      {draft && (
        <section className="panel flex flex-wrap items-center gap-3 !border-marigold-deep" data-testid="resume-test" aria-label="Test in progress">
          <p className="min-w-0 flex-1 text-lg font-bold">Continue your test: {draft.paper.title}, question {Math.min(draft.index + 1, draft.paper.questions.length)} of {draft.paper.questions.length}</p>
          <button type="button" className="btn btn-sun" onClick={() => setView({ kind: 'paper', paper: draft.paper, retryOf: draft.retryOf, draft })}>Continue test</button>
          <button type="button" className="btn btn-quiet" onClick={() => { clearDraft(profile.id); setCleared(cleared + 1); }}>Start again</button>
        </section>
      )}
      {failed && <p role="alert" className="notice" data-tone="bad">Saved results could not be loaded. <button type="button" className="link" onClick={() => void reload()}>Try again</button></p>}
      {problem && <p role="alert" className="notice" data-tone="bad" data-testid="test-problem">{problem.text} {problem.parent && <PermissionLink student={profile.id} />}</p>}
      {making && (
        <section className="panel flex flex-wrap items-center justify-center gap-5" data-testid="test-making">
          <CharacterFigure id={teacher} state="thinking" className="h-24 w-auto shrink-0" label="" />
          <div className="min-w-0 flex-1 space-y-3">
            <p className="font-display text-xl font-bold">{teacherName} is writing your test…</p>
            <p className="text-soft">This can take up to a minute. Questions are written fresh for you, then checked.</p>
          </div>
          <Thinking active kind="test" language={language} />
        </section>
      )}

      <section aria-labelledby="by-subject">
        <h2 id="by-subject" className="font-display text-xl font-bold">Subject tests</h2>
        <ul className="fill-row mt-3 [--min:18rem]">
          {subjects.map((s) => (
            <li key={s.subject} className={`panel space-y-2 ${asked === s.subject || s.due ? '!border-marigold-deep' : ''}`} data-testid={`subject-${s.subject}`}>
              <h3 className="font-display text-lg font-bold">{SUBJECT_TITLES[s.subject]}</h3>
              <p className="text-soft">{s.due ? 'All lessons finished. Your subject test is ready!' : `${s.completed} of ${s.total} lessons finished`}</p>
              {(s.subject !== 'maths' || isUpperSchool(grade)) && <p className="text-sm text-soft">Uses the AI teacher.</p>}
              <button type="button" className={`btn ${asked === s.subject || s.due ? 'btn-sun' : 'btn-primary'}`} disabled={Boolean(making)} onClick={() => void start({ subject: s.subject }, s.subject)}>Start {SUBJECT_TITLES[s.subject]} test</button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="live" className="panel flex flex-wrap items-center gap-4 !border-marigold-deep">
        <div className="min-w-0 flex-1 basis-56"><h2 id="live" className="font-display text-xl font-bold">Live Test</h2><p className="text-soft">One question at a time, checked as soon as you answer. It never runs out.</p></div>
        <Link href="/test/live" className="btn btn-sun">Start Live Test</Link>
      </section>

      <section aria-labelledby="written-work" className="panel flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1 basis-56"><h2 id="written-work" className="font-display text-xl font-bold">Check My Written Work</h2><p className="text-soft">Solve a sum on paper, show it to the camera, and find the step that went wrong.</p></div>
        <Link href="/test/written" className="btn btn-sun">Check My Written Work</Link>
      </section>

      {books && books.length > 0 && (
        <section aria-labelledby="from-books">
          <h2 id="from-books" className="font-display text-xl font-bold">Tests from your books</h2>
          <ul className="fill-row mt-3 [--min:24rem]">
            {books.map((book) => {
              const [from, to] = pages[book.id] ?? [book.readablePages[0], book.readablePages[Math.min(2, book.readablePages.length - 1)]];
              const picker = (label: string, value: number, change: (n: number) => void) => (
                <label className="flex items-center gap-2">{label}
                  <select className="field w-auto" value={value} onChange={(e) => change(Number(e.target.value))}>{book.readablePages.map((n) => <option key={n} value={n}>{n}</option>)}</select>
                </label>
              );
              return (
                <li key={book.id} className={`panel flex flex-wrap items-center gap-3 ${askedBook === book.id ? '!border-marigold-deep' : ''}`}>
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
        <h2 id="past" className="font-display text-xl font-bold">Past tests</h2>
        {!data ? <p role="status" className="mt-2 text-soft">Loading…</p> : data.tests.length === 0 ? <p className="mt-2 text-soft">No tests yet. Your results appear here after your first test.</p> : (
          <ul className="mt-3 divide-y divide-line">
            {data.tests.map((attempt) => (
              <li key={attempt.id} className="flex flex-wrap items-center gap-3 py-2" data-testid="past-test">
                <span className="min-w-0 flex-1"><strong>{attempt.paper.title}</strong><span className="block text-sm text-soft">{formatWhen(attempt.at)}. {attempt.correct} of {attempt.marked} right.</span></span>
                <button type="button" className="btn btn-quiet" onClick={() => setView({ kind: 'report', attempt, live: false })}>Review</button>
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
