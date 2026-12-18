'use client';

import { useEffect, useState } from 'react';
import { QUIZ_LIMITS, SCORING_MOST, type QuizView } from '@/lib/institution';
import { myClasses, send, useSchool } from './api';

type Result = { right: boolean; correct: number; points: number };

function Choices({ quiz, onDone }: { quiz: QuizView; onDone(r: Result): void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  return (
    <div className="space-y-2">
      <div className="grid gap-2" role="group" aria-label={quiz.question}>
        {quiz.choices.map((c, i) => (
          <div key={c}><button type="button" className="btn btn-quiet w-full !justify-start" disabled={busy} data-testid={`quiz-choice-${i}`}
            onClick={async () => {
              setBusy(true); setProblem('');
              const sent = await send<Result>({ action: 'answer-quiz', id: quiz.id, choice: i });
              setBusy(false);
              if (sent.ok) onDone(sent.data); else setProblem(sent.error);
            }}>{c}</button></div>
        ))}
      </div>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
    </div>
  );
}

const verdict = (q: QuizView) => (q.mine ? (q.mine.right ? `Right! The answer is ${q.choices[q.correct ?? q.mine.choice]}.` : `Good try. The right answer is ${q.choices[q.correct ?? 0]}. No points are lost.`) : '');

/** A student's pop-up: the newest open quiz they have not answered, shown over the page. */
export function QuizPopup() {
  const { view, reload } = useSchool();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [result, setResult] = useState<{ id: string; r: Result } | null>(null);
  // The school page checks for a new quiz every 20 seconds, like a class where the teacher pops one up.
  useEffect(() => { const t = setInterval(() => { void reload(); }, 20_000); return () => clearInterval(t); }, [reload]);
  const quiz = view.quizzes.find((q) => q.open && !q.mine && !dismissed.includes(q.id));
  const done = result && view.quizzes.find((q) => q.id === result.id);
  if (result && done) {
    return (
      <div role="dialog" aria-modal="true" aria-labelledby="quiz-done" className="quiz-pop" data-testid="quiz-result">
        <h2 id="quiz-done">{result.r.right ? 'Right!' : 'Good try'}</h2>
        <p>{result.r.right ? `Well done. You earned ${result.r.points} Classroom Points.` : `The right answer is: ${done.choices[result.r.correct]}. You earned ${result.r.points} for taking part. Wrong answers never lose points.`}</p>
        <button type="button" className="btn btn-primary" onClick={() => setResult(null)}>Continue</button>
      </div>
    );
  }
  if (!quiz) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="quiz-title" className="quiz-pop" data-testid="quiz-popup">
      <p className="inst-badge">{quiz.subject} · pop-up quiz from {quiz.byName}</p>
      <h2 id="quiz-title">{quiz.question}</h2>
      <Choices quiz={quiz} onDone={(r) => { setResult({ id: quiz.id, r }); void reload(); }} />
      <button type="button" className="link" onClick={() => setDismissed([...dismissed, quiz.id])}>Not now</button>
    </div>
  );
}

/** The S-Book's quiz section: staff pop a question up and see results; students see their points; the school sets scoring. */
export function QuizPanel() {
  const { view, reload } = useSchool();
  const staff = !view.me.parent && view.me.role !== 'student';
  const leader = !view.me.parent && ['admin', 'hm'].includes(view.me.role);
  const classes = myClasses(view);
  const [form, setForm] = useState({ className: classes[0] ?? '', subject: view.me.subjects?.[0] ?? '', question: '', choices: ['', '', '', ''], correct: 0 });
  const [scoring, setScoring] = useState({ taking: String(view.scoring.taking), correct: String(view.scoring.correct) });
  const [problem, setProblem] = useState('');
  const [note, setNote] = useState('');
  const stats = view.quizStats;
  const filled = form.choices.filter((c) => c.trim());
  return (
    <section className="panel space-y-4" aria-labelledby="quiz-h" data-testid="quiz-panel">
      <h3 id="quiz-h" className="text-lg font-bold">Pop-up quizzes and Classroom Points</h3>
      {(view.me.role === 'student') && stats && (
        <div className="space-y-2" data-testid="quiz-stats">
          <p><strong className="tnum">{stats.points}</strong> Classroom Points from {stats.taken} quiz{stats.taken === 1 ? '' : 'zes'}, {stats.right} right. Wrong answers never lose points.</p>
          {Object.keys(stats.bySubject).length > 0 && <ul className="flex flex-wrap gap-2">{Object.entries(stats.bySubject).map(([subject, s]) => <li key={subject} className="inst-badge">{subject}: {s.right} of {s.taken} right</li>)}</ul>}
        </div>
      )}
      {staff && (
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const sent = await send({ action: 'quiz', ...form, choices: filled });
          setProblem(sent.ok ? '' : sent.error);
          if (sent.ok) { setForm({ ...form, question: '', choices: ['', '', '', ''], correct: 0 }); setNote('The quiz popped up for the class.'); await reload(); }
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-bold">Class<select className="field mt-1 block w-full" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="block font-bold">Subject<input className="field mt-1 block w-full" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
          </div>
          <label className="block font-bold">Question<input className="field mt-1 block w-full" maxLength={QUIZ_LIMITS.question} value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} /></label>
          <fieldset className="space-y-2"><legend className="font-bold">Choices (tick the right one)</legend>
            {form.choices.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="radio" name="right" className="h-5 w-5" checked={form.correct === i} onChange={() => setForm({ ...form, correct: i })} aria-label={`Choice ${i + 1} is right`} />
                <input className="field flex-1" aria-label={`Choice ${i + 1}`} maxLength={QUIZ_LIMITS.choice} value={c} onChange={(e) => setForm({ ...form, choices: form.choices.map((x, k) => (k === i ? e.target.value : x)) })} />
              </div>
            ))}
          </fieldset>
          {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
          {note && <p role="status" className="text-soft">{note}</p>}
          <button type="submit" className="btn btn-primary" disabled={!form.className || !form.subject || form.question.trim().length < 5 || filled.length < 2 || !form.choices[form.correct]?.trim()}>Pop up the quiz</button>
        </form>
      )}
      {leader && (
        <form className="grid gap-3 sm:grid-cols-3 sm:items-end" data-testid="scoring" onSubmit={async (e) => {
          e.preventDefault();
          const sent = await send({ action: 'scoring', taking: Number(scoring.taking), correct: Number(scoring.correct) });
          setProblem(sent.ok ? '' : sent.error); setNote(sent.ok ? 'Scoring saved.' : '');
          if (sent.ok) await reload();
        }}>
          <label className="block font-bold">Points for taking part<input type="number" min={0} max={SCORING_MOST} className="field mt-1 block w-full" value={scoring.taking} onChange={(e) => setScoring({ ...scoring, taking: e.target.value })} /></label>
          <label className="block font-bold">Extra for a right answer<input type="number" min={0} max={SCORING_MOST} className="field mt-1 block w-full" value={scoring.correct} onChange={(e) => setScoring({ ...scoring, correct: e.target.value })} /></label>
          <button type="submit" className="btn btn-quiet">Save scoring</button>
        </form>
      )}
      {view.quizzes.length ? (
        <ul className="space-y-3" data-testid="quiz-list">
          {view.quizzes.slice(0, 20).map((q) => (
            <li key={q.id} className="panel-quiet space-y-1">
              <p className="font-bold">{q.question} <span className="inst-badge">{q.className} · {q.subject}</span></p>
              <p className="text-sm text-soft">{q.open ? 'Open' : 'Closed'} · {q.answered} answered · by {q.byName}</p>
              {staff && <p className="text-sm">Right answer: {q.choices[q.correct ?? 0]}</p>}
              {!staff && q.mine && <p className="text-sm">{verdict(q)}</p>}
              {!staff && !q.mine && q.open && view.me.role === 'student' && !view.me.parent && <p className="text-sm text-soft">Waiting for your answer in the pop-up.</p>}
              {staff && q.open && <button type="button" className="btn btn-quiet !min-h-9" onClick={async () => { await send({ action: 'close-quiz', id: q.id }); await reload(); }}>Close quiz</button>}
            </li>
          ))}
        </ul>
      ) : <p className="text-soft">No quizzes yet.</p>}
    </section>
  );
}
