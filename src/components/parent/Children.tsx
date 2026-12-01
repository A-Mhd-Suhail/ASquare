'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ProgressSummary } from '@/components/ui/ProgressSummary';
import { SessionList } from '@/components/ui/SessionList';
import { useLearner } from '@/lib/client/learner';
import { useLearningData } from '@/lib/client/useLearningData';
import { CLASS_IDS, GRADES, type GradeId } from '@/lib/grades';
import { CURRICULUM } from '@/lib/curriculum';

type Pending = { id: string; action: 'delete' | 'history' } | null;

export function Children() {
  const { profiles, profile, select, save, remove, store } = useLearner();
  const { progress, sessions, reload } = useLearningData();
  const [pending, setPending] = useState<Pending>(null);
  const [problem, setProblem] = useState('');

  const guard = async (work: () => Promise<void>) => {
    try { await work(); setProblem(''); } catch (error) { console.error(error); setProblem('That change could not be saved. Please try again.'); }
    setPending(null);
  };

  return (
    <div className="space-y-6">
      {problem && <p role="alert" className="panel border-danger">{problem}</p>}
      <ul className="space-y-3">
        {profiles.map((p) => (
          <li key={p.id} className="panel" data-testid="child">
            <div className="flex flex-wrap items-center gap-4">
              <span aria-hidden="true" className="text-4xl">{p.avatar}</span>
              <div className="min-w-0 flex-1"><h2 className="text-lg font-bold">{p.nickname}</h2><p className="text-sm text-soft">Voice questions {p.voiceInput ? 'allowed' : 'off'}</p></div>
              <label className="flex items-center gap-2">Class
                <select className="field w-auto" value={p.grade} onChange={(e) => void guard(() => { const grade = e.target.value as GradeId; return save({ ...p, grade, subjects: CURRICULUM[grade].subjects.map((s) => s.id) }); })}>
                  {CLASS_IDS.map((g) => <option key={g} value={g}>{GRADES[g].label}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={p.voiceInput} onChange={(e) => void guard(() => save({ ...p, voiceInput: e.target.checked }))} /> Voice</label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-quiet" aria-pressed={p.id === profile?.id} onClick={() => select(p.id)}>View progress</button>
              <Link href={`/onboarding?edit=${p.id}`} className="btn btn-quiet">Edit</Link>
              <button type="button" className="btn btn-quiet" onClick={() => setPending({ id: p.id, action: 'history' })}>Delete lesson history</button>
              <button type="button" className="btn btn-danger" onClick={() => setPending({ id: p.id, action: 'delete' })}>Delete learner</button>
            </div>
            {pending?.id === p.id && (
              <div role="alertdialog" aria-label="Confirm deletion" className="mt-3 rounded-xl bg-red-50 p-3">
                <p>{pending.action === 'delete' ? `Delete ${p.nickname} with all lessons and progress?` : `Delete all of ${p.nickname}’s saved lessons? Progress totals stay.`} This cannot be undone.</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" className="btn btn-danger" onClick={() => void guard(async () => { if (pending.action === 'delete') await remove(p.id); else { await store!.clearHistory(p.id); await reload(); } })}>Yes, delete</button>
                  <button type="button" className="btn btn-quiet" onClick={() => setPending(null)}>Keep</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Link href="/onboarding" className="btn btn-sun">Add a learner</Link>
      {profile && (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">{profile.nickname}’s learning</h2>
          <ProgressSummary profile={profile} progress={progress} />
          <div className="panel"><h3 className="text-xl font-bold">Recent lessons and questions</h3>{sessions.length ? <SessionList sessions={sessions.slice(0, 8)} /> : <p className="mt-2 text-soft">No lessons yet.</p>}</div>
        </section>
      )}
    </div>
  );
}
