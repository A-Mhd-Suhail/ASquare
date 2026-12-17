'use client';

import { useCallback, useEffect, useState } from 'react';
import { EXAM_PASS, EXAM_QUESTIONS, type Certificate, type ClubView, type Exam, type ExamResult } from '@/lib/club';
import { COURSES, courseById, type CourseId } from '@/lib/courses';
import { send, when } from './shared';
import { SkillCardPanel } from './SkillCardPanel';

/** The printable certificate. The student's name stays on this device: friends only ever see the username. */
function Sheet({ certificate, name, close }: { certificate: Certificate; name: string; close(): void }) {
  const exam = courseById(certificate.course)?.kind === 'exam';
  return (
    <div className="space-y-4">
      <div className="cert-sheet" data-testid="certificate">
        <p className="cert-brand">Nebula</p>
        <h2 className="cert-title">Certificate of Completion</h2>
        <p>This certifies that</p>
        <p className="cert-name">{name}</p>
        <p>has passed the final exam of the Nebula course</p>
        <p className="cert-course">{certificate.title}</p>
        <p>with {certificate.right} of {certificate.total} correct, on {when(certificate.at)}.</p>
        <p className="cert-id">Certificate number {certificate.id}</p>
        <p className="cert-note">{exam ? 'A practice course of this app. Not issued by, or connected with, any examination authority.' : 'Issued by the Nebula learning app.'}</p>
      </div>
      <div className="flex gap-3"><button type="button" className="campus-btn" onClick={() => window.print()}>Print or save as PDF</button><button type="button" className="campus-link" onClick={close}>Back</button></div>
    </div>
  );
}

function Sitting({ course, finished, close }: { course: CourseId; finished(): void; close(): void }) {
  const [exam, setExam] = useState<Exam | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const start = useCallback(async () => {
    const { data, problem: failed } = await send<Exam>({ action: 'exam', course });
    setExam(data ?? null);
    setAnswers(data ? data.questions.map(() => -1) : []);
    setResult(null);
    setProblem(failed ?? '');
  }, [course]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- asks the server for a paper once the screen opens.
  useEffect(() => { void start(); }, [start]);

  async function finish(event: React.FormEvent) {
    event.preventDefault();
    if (!exam) return;
    if (answers.includes(-1)) return setProblem('Answer every question first.');
    setBusy(true);
    const { data, problem: failed } = await send<ExamResult>({ action: 'submit', token: exam.token, answers });
    setBusy(false);
    setProblem(failed ?? '');
    if (data) { setResult(data); window.scrollTo(0, 0); }
  }

  if (result) {
    return (
      <div className="campus-card space-y-3 text-center" role="status" data-testid="exam-result">
        <p className="text-4xl" aria-hidden="true">{result.passed ? '🏆' : '📘'}</p>
        <h2 className="text-2xl font-bold">{result.passed ? 'You passed!' : 'Not yet'}</h2>
        <p>{result.right} of {result.total} correct. {result.passed ? 'Your certificate is ready and your Nebula Score has grown.' : `You need ${EXAM_PASS}. Study the course again, then try a new paper.`}</p>
        <div className="flex flex-wrap justify-center gap-3">
          {!result.passed && <button type="button" className="campus-btn" onClick={() => void start()}>Try again</button>}
          <button type="button" className="campus-btn" data-quiet={!result.passed || undefined} onClick={() => { finished(); close(); }}>{result.passed ? 'See my certificate' : 'Back'}</button>
        </div>
      </div>
    );
  }
  return (
    <form className="space-y-4" onSubmit={finish}>
      <button type="button" className="campus-link" onClick={close}>Back to certificates</button>
      {exam && (
        <>
          <h2 className="text-2xl font-bold">{exam.title} final exam</h2>
          <p className="campus-small">{exam.questions.length} questions. Pass with {EXAM_PASS}. You have 30 minutes.</p>
          {exam.questions.map((q, i) => (
            <fieldset key={q.question} className="campus-card">
              <legend className="sr-only">Question {i + 1}</legend>
              <p className="font-bold">{i + 1}. {q.question}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {q.choices.map((choice, j) => (
                  <label key={choice} className="campus-choice">
                    <input type="radio" name={`q${i}`} checked={answers[i] === j} onChange={() => setAnswers((a) => a.map((v, k) => (k === i ? j : v)))} />
                    <span>{choice}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </>
      )}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      {exam && <button type="submit" className="campus-btn" disabled={busy}>Submit exam</button>}
    </form>
  );
}

export function Certificates({ view, name, asked, reload }: { view: ClubView; name: string; asked?: CourseId; reload(): void }) {
  const [sitting, setSitting] = useState<CourseId | undefined>(asked);
  const [shown, setShown] = useState<Certificate | null>(null);
  const mine = view.me.certificates;
  if (shown) return <Sheet certificate={shown} name={name} close={() => setShown(null)} />;
  if (sitting) return <Sitting course={sitting} finished={reload} close={() => setSitting(undefined)} />;
  return (
    <div className="space-y-5">
      <section aria-labelledby="earned">
        <h2 id="earned" className="text-lg font-bold">Your certificates</h2>
        {mine.length ? (
          <ul className="fill-row mt-3 [--min:15rem]">
            {mine.map((c) => (
              <li key={c.id}><button type="button" className="campus-card campus-award w-full text-left" onClick={() => setShown(c)}>
                <span className="campus-seal" aria-hidden="true">★</span>
                <span className="min-w-0"><strong className="block text-lg">{c.title}</strong><span className="campus-small">{when(c.at)}. Open and print</span></span>
              </button></li>
            ))}
          </ul>
        ) : <p className="campus-small mt-2">None yet. Learn a course, then pass its final exam.</p>}
      </section>
      <SkillCardPanel />
      <section aria-labelledby="exams">
        <h2 id="exams" className="text-lg font-bold">Course final exams</h2>
        <p className="campus-small">{EXAM_QUESTIONS} questions each. {EXAM_PASS} correct earns the certificate.</p>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {COURSES.filter((c) => !mine.some((m) => m.course === c.id)).map((c) => (
            <li key={c.id} className="flex min-h-16 flex-wrap items-center gap-3 py-2">
              <span className="min-w-0 flex-1 font-semibold">{c.title}</span>
              <button type="button" className="campus-btn !min-h-11" data-quiet="true" onClick={() => setSitting(c.id)} aria-label={`Take the ${c.title} exam`}>Take exam</button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
