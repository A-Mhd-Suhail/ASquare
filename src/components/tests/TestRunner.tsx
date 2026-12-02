'use client';

import { useState } from 'react';
import { authHeaders } from '@/lib/client/supabase';
import { markLocally, scoreAttempt } from '@/lib/tests/marking';
import { rightAnswer, type Answer, type Attempt, type Paper } from '@/lib/tests/types';
import type { LearnerStore, Profile } from '@/lib/storage/types';

/** One paper: answer, submit, mark, save. */
export function TestRunner({ paper, profile, store, retryOf, onDone, onLeave }: {
  paper: Paper; profile: Profile; store: LearnerStore; retryOf?: string; onDone(attempt: Attempt): void; onLeave(): void;
}) {
  const [given, setGiven] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [confirm, setConfirm] = useState(false);
  // One id per sitting, so pressing submit again after a failed save does not record it twice.
  const [id] = useState(() => crypto.randomUUID());
  const unanswered = paper.questions.filter((q) => !given[q.id]?.trim()).length;

  async function mark(): Promise<Answer[]> {
    const marked = new Map<string, Answer>();
    const open = paper.questions.filter((q) => {
      const local = markLocally(q, given[q.id] ?? '');
      if (local) marked.set(q.id, local);
      return !local;
    });
    let why = '';
    if (open.length) {
      const response = await fetch('/api/tests/mark', {
        method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({
          grade: paper.grade, language: paper.language, studentRef: profile.id, sessionRef: `test-${paper.id}`.slice(0, 64),
          items: open.map((q) => ({ id: q.id, question: q.prompt, expected: rightAnswer(q), given: given[q.id].slice(0, 400) })),
        }),
      }).catch(() => null);
      const body = (await response?.json().catch(() => null)) as { marks?: { id: string; verdict: Answer['verdict']; feedback?: string }[]; error?: string } | null;
      if (response?.ok) for (const m of body?.marks ?? []) marked.set(m.id, { questionId: m.id, given: given[m.id], verdict: m.verdict, feedback: m.feedback });
      else why = body?.error ?? 'The server could not be reached.';
    }
    return paper.questions.map((q) => marked.get(q.id) ?? { questionId: q.id, given: given[q.id] ?? '', verdict: 'unmarked', feedback: `A grown-up should check this one.${why ? ` ${why}` : ''}` });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (unanswered && !confirm) return setConfirm(true);
    setBusy(true);
    setProblem('');
    try {
      const attempt = scoreAttempt(paper, await mark(), { id, at: new Date().toISOString(), retryOf });
      await store.saveRecord(profile.id, 'test', attempt);
      onDone(attempt);
    } catch (error) {
      console.error(error);
      setProblem('The result could not be saved. Your answers are still here: press Submit again.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" data-testid="paper">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">{paper.title}</h2>
        <button type="button" className="btn btn-quiet" onClick={onLeave} disabled={busy}>Leave test</button>
      </div>
      {paper.source === 'ai' && <p className="text-sm text-soft">These questions were written by the AI teacher, which can make mistakes.</p>}
      <ol className="space-y-3">
        {paper.questions.map((q, i) => (
          <li key={q.id} className="panel" data-testid="question">
            <fieldset disabled={busy}>
              <legend className="text-lg font-bold">{i + 1}. {q.prompt}</legend>
              {q.type === 'choice' ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.choices!.map((choice) => (
                    <label key={choice} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-line px-3 py-2 has-[:checked]:border-pen has-[:checked]:bg-marigold-soft">
                      <input type="radio" name={q.id} className="h-5 w-5 accent-[var(--pen)]" checked={given[q.id] === choice} onChange={() => { setConfirm(false); setGiven({ ...given, [q.id]: choice }); }} />
                      {choice}
                    </label>
                  ))}
                </div>
              ) : (
                <input className="field mt-3 !text-lg" aria-label={`Answer to question ${i + 1}`} value={given[q.id] ?? ''} maxLength={400} autoComplete="off" onChange={(e) => { setConfirm(false); setGiven({ ...given, [q.id]: e.target.value }); }} />
              )}
            </fieldset>
          </li>
        ))}
      </ol>
      {confirm && <p role="alert" className="rounded-xl bg-marigold-soft p-3">{unanswered} {unanswered === 1 ? 'question has' : 'questions have'} no answer. Press Submit again to finish anyway.</p>}
      {problem && <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger">{problem}</p>}
      <button type="submit" className="btn btn-sun !px-8 !text-lg" disabled={busy}>{busy ? 'Marking…' : 'Submit answers'}</button>
    </form>
  );
}
