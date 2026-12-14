'use client';

/**
 * The Live Test: one question, answered and checked at once, then the next, for as long as the student
 * likes. Questions are written a few ahead so there is no wait between them.
 */
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { PermissionLink } from '@/components/ui/PermissionLink';
import { AirAnswer } from '@/components/tests/AirAnswer';
import { useLearner } from '@/lib/client/learner';
import { authHeaders } from '@/lib/client/supabase';
import { COURSES, courseById } from '@/lib/courses';
import { CURRICULUM, SUBJECT_TITLES } from '@/lib/curriculum';
import { asClass, GRADES, isUpperSchool } from '@/lib/grades';
import { asLanguage } from '@/lib/languages';
import { builtinMathsPaper } from '@/lib/tests/builtin';
import { markLocally, scoreAttempt } from '@/lib/tests/marking';
import { rightAnswer, type Answer, type Paper, type Question } from '@/lib/tests/types';
import type { LearnerStore, Profile } from '@/lib/storage/types';

interface Choice { kind: 'subject' | 'course'; id: string; topic: string; title: string }
interface Problem { text: string; parent: boolean }
const PARENT = ['consent_required', 'access_required', 'ai_not_configured', 'ai_setup'];
/** With this many still waiting, more are written. */
const AHEAD = 2;
/** One saved record holds this many questions; then a new one starts. */
const PER_RECORD = 20;

function Working({ words }: { words: string }) {
  return (
    <div className="panel space-y-4 py-10 text-center" role="status" data-testid="live-working">
      <div className="orbit" aria-hidden="true"><i /><i /><i /><b>✦</b></div>
      <p className="font-display text-xl font-bold">{words}</p>
    </div>
  );
}

function Run({ chosen, profile, store, leave }: { chosen: Choice; profile: Profile; store: LearnerStore; leave(): void }) {
  const grade = asClass(profile.grade);
  const language = asLanguage(profile.language);
  const [queue, setQueue] = useState<Question[]>([]);
  const [given, setGiven] = useState('');
  const [result, setResult] = useState<Answer | null>(null);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [score, setScore] = useState({ done: 0, right: 0, row: 0 });
  const loading = useRef(false);
  const asked = useRef<string[]>([]);
  const record = useRef({ id: crypto.randomUUID(), questions: [] as Question[], answers: [] as Answer[] });
  const question = queue[0];

  const more = useCallback(async (count: number) => {
    if (loading.current) return;
    loading.current = true;
    try {
      let made: Question[];
      // Primary maths is made and checked here: instant, and no AI.
      if (chosen.kind === 'subject' && chosen.id === 'maths' && !chosen.topic && !isUpperSchool(grade)) made = builtinMathsPaper(grade, language).questions;
      else {
        const response = await fetch('/api/tests/paper', {
          method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) },
          body: JSON.stringify({ grade, language, board: profile.curriculum, studentRef: profile.id, sessionRef: `live-${crypto.randomUUID()}`, count, ...(chosen.kind === 'course' ? { course: chosen.id } : { subject: chosen.id }), ...(chosen.topic ? { topic: chosen.topic } : {}) }),
        });
        const body = (await response.json().catch(() => null)) as { paper?: Paper; error?: string; code?: string } | null;
        if (!response.ok || !body?.paper) return setProblem({ text: body?.error ?? 'The questions could not be made. Please try again.', parent: PARENT.includes(body?.code ?? '') });
        made = body.paper.questions;
      }
      setProblem(null);
      const fresh = made.filter((q) => !asked.current.includes(q.prompt));
      // Nothing new came back: better a question seen before than none at all.
      const added = (fresh.length ? fresh : made).map((q) => ({ ...q, id: crypto.randomUUID().slice(0, 18) }));
      asked.current = [...asked.current, ...added.map((q) => q.prompt)].slice(-200);
      setQueue((old) => [...old, ...added]);
    } catch {
      setProblem({ text: 'The server cannot be reached. Check the internet connection.', parent: false });
    } finally {
      loading.current = false;
    }
  }, [chosen, grade, language, profile]);

  // The first few come quickly; the rest are written while the student is thinking.
  useEffect(() => {
    if (problem) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetches questions; state is set when they arrive.
    if (queue.length <= AHEAD) void more(queue.length ? 6 : 3);
  }, [queue.length, problem, more]);

  async function check(answer: string) {
    if (!question || result || checking || !answer.trim()) return;
    setGiven(answer);
    let marked = markLocally(question, answer, grade);
    if (!marked) {
      setChecking(true);
      try {
        const response = await fetch('/api/tests/mark', {
          method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) },
          body: JSON.stringify({ grade, language, board: profile.curriculum, studentRef: profile.id, sessionRef: `live-${record.current.id}`, items: [{ id: question.id, question: question.prompt.slice(0, 600), expected: rightAnswer(question).slice(0, 200), given: answer.slice(0, 400) }] }),
        });
        const body = (await response.json().catch(() => null)) as { marks?: { verdict: Answer['verdict']; feedback?: string }[] } | null;
        const mark = body?.marks?.[0];
        marked = { questionId: question.id, given: answer, verdict: mark?.verdict ?? 'unmarked', feedback: mark?.feedback };
      } catch {
        marked = { questionId: question.id, given: answer, verdict: 'unmarked' };
      } finally {
        setChecking(false);
      }
    }
    setResult(marked);
    const right = marked.verdict === 'correct';
    setScore((s) => ({ done: s.done + 1, right: s.right + (right ? 1 : 0), row: right ? s.row + 1 : 0 }));
    // Kept like any test, so it shows in the parent's reports and graphs.
    if (record.current.answers.length >= PER_RECORD) record.current = { id: crypto.randomUUID(), questions: [], answers: [] };
    record.current.questions.push(question);
    record.current.answers.push(marked);
    const paper: Paper = { id: record.current.id, title: `Live test: ${chosen.title}`, subject: chosen.kind === 'subject' ? (chosen.id as Paper['subject']) : 'book', grade, language, source: 'ai', questions: [...record.current.questions] };
    void store.saveRecord(profile.id, 'test', scoreAttempt(paper, [...record.current.answers], { id: record.current.id, at: new Date().toISOString() })).catch((error) => console.error(error));
  }

  function next() {
    setQueue((old) => old.slice(1));
    setGiven('');
    setResult(null);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="btn btn-quiet" onClick={leave}>End test</button>
        <p className="font-display font-bold tnum" data-testid="live-score">{score.right} right of {score.done}{score.row > 2 ? `. ${score.row} in a row!` : ''}</p>
      </div>
      {!question && problem && <div role="alert" className="notice space-y-3" data-tone="bad"><p>{problem.text} {problem.parent && <PermissionLink student={profile.id} />}</p><button type="button" className="btn btn-quiet" onClick={() => setProblem(null)}>Try again</button></div>}
      {!question && !problem && <Working words="Your teacher is writing a fresh question…" />}
      {question && (
        <>
          <section className="live-stage" aria-label={`Question ${score.done + (result ? 0 : 1)}`}>
            <p className="text-sm opacity-80">{question.topic}</p>
            <p className="live-question mt-2" data-testid="live-question">{question.prompt}</p>
          </section>
          {question.type === 'choice' ? (
            <div className="grid gap-2" role="group" aria-label="Choose the answer">
              {question.choices!.map((choice) => (
                <button key={choice} type="button" className="live-choice" aria-pressed={given === choice} disabled={Boolean(result)}
                  data-mark={result ? (choice === rightAnswer(question) ? 'right' : given === choice ? 'wrong' : undefined) : undefined}
                  onClick={() => void check(choice)}>{choice}</button>
              ))}
            </div>
          ) : (
            <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void check(given); }}>
              <label className="block font-bold">Your answer
                <input className="field mt-1 block w-full !text-lg" value={given} maxLength={400} autoComplete="off" readOnly={Boolean(result) || checking} onChange={(e) => setGiven(e.target.value)} />
              </label>
              {!result && !checking && <AirAnswer key={question.id} studentRef={profile.id} expected={rightAnswer(question)} question={question.prompt} onRead={setGiven} />}
              {!result && !checking && <button type="submit" className="btn btn-sun btn-big w-full" disabled={!given.trim()}>Check my answer</button>}
            </form>
          )}
          {checking && <Working words="Checking your answer…" />}
          {result && (
            <div className="live-verdict" data-verdict={result.verdict} role="status" data-testid="live-verdict">
              <p className="font-display text-2xl font-bold">{result.verdict === 'correct' ? '✓ Correct!' : result.verdict === 'wrong' ? '✗ Not quite' : 'A grown-up should look at this one'}</p>
              {result.verdict !== 'correct' && <p className="mt-1">Answer: <strong>{rightAnswer(question)}</strong></p>}
              {result.feedback && <p className="mt-1">{result.feedback}</p>}
              <p className="mt-2">{question.explanation}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary btn-big" onClick={next} autoFocus>Next question</button>
                {result.verdict === 'wrong' && <Link href={`/classroom?q=${encodeURIComponent(`Explain this: ${question.prompt}`.slice(0, 300))}`} className="btn btn-quiet">Teach me this</Link>}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Setup({ profile, start }: { profile: Profile; start(choice: Choice): void }) {
  const grade = asClass(profile.grade);
  const subjects = CURRICULUM[grade].subjects.filter((s) => profile.subjects.includes(s.id));
  const [picked, setPicked] = useState(`subject:${subjects[0]?.id ?? CURRICULUM[grade].subjects[0].id}`);
  const [topic, setTopic] = useState('');
  const [kind, id] = picked.split(':') as ['subject' | 'course', string];
  const topics = kind === 'course'
    ? courseById(id)!.topics.map((t) => ({ id: t, title: t }))
    : CURRICULUM[grade].subjects.find((s) => s.id === id)!.chapters.flatMap((c) => c.topics);
  const title = kind === 'course' ? courseById(id)!.title : SUBJECT_TITLES[id as keyof typeof SUBJECT_TITLES];
  const chip = (value: string, label: string) => (
    <button key={value} type="button" className="live-choice !w-auto" aria-pressed={picked === value} onClick={() => { setPicked(value); setTopic(''); }}>{label}</button>
  );
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="live-stage">
        <h1 className="text-3xl font-bold">Live Test</h1>
        <p className="mt-2 opacity-90">{GRADES[grade].label}. Answer, see it checked at once, then take the next one.</p>
      </div>
      <fieldset><legend className="font-display text-lg font-bold">Your class subjects</legend>
        <div className="mt-2 flex flex-wrap gap-2">{subjects.map((s) => chip(`subject:${s.id}`, SUBJECT_TITLES[s.id]))}</div>
      </fieldset>
      {isUpperSchool(grade) && (
        <fieldset><legend className="font-display text-lg font-bold">Courses</legend>
          <div className="mt-2 flex flex-wrap gap-2">{COURSES.map((c) => chip(`course:${c.id}`, c.title))}</div>
        </fieldset>
      )}
      <label className="block font-bold">Topic
        <select className="field mt-1 block w-full" value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">All topics</option>
          {topics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
      </label>
      <button type="button" className="btn btn-sun btn-big w-full" onClick={() => start({ kind, id, topic, title })}>Start</button>
    </div>
  );
}

function Live() {
  const { profile, store } = useLearner();
  const [choice, setChoice] = useState<Choice | null>(null);
  if (!profile || !store) return null;
  return choice ? <Run chosen={choice} profile={profile} store={store} leave={() => setChoice(null)} /> : <Setup profile={profile} start={setChoice} />;
}

export default function LiveTestPage() {
  return <LearnerPage><Live /></LearnerPage>;
}
