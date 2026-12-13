'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLearner } from '@/lib/client/learner';
import { useNotice } from '@/lib/client/permissions';
import { overallState } from '@/lib/client/permission-view';
import { resetStudentPin } from '@/lib/client/student-pin';
import { readCampusSettings, writeCampusSettings } from '@/lib/client/campus-settings';
import { CLASS_IDS, GRADES, type GradeId } from '@/lib/grades';
import { CURRICULUM } from '@/lib/curriculum';
import type { Profile } from '@/lib/storage/types';
import { ItemBadge, OverallBadge } from './PermissionBadge';

type Pending = { id: string; action: 'delete' | 'history' | 'pin' } | null;

/** Whether this child may use Campus, and chat in it, on this device. */
function CampusSwitches({ child }: { child: Profile }) {
  const [settings, setSettings] = useState(() => readCampusSettings(child.id));
  const change = (next: typeof settings) => { writeCampusSettings(child.id, next); setSettings(next); };
  return (
    <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-1" data-testid="campus-switches">
      <legend className="sr-only">Nebula Campus for {child.nickname}</legend>
      <span className="font-semibold" aria-hidden="true">Campus on this device:</span>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={!settings.off} onChange={(e) => change({ ...settings, off: !e.target.checked })} /> Allowed</label>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={!settings.noChat && !settings.off} disabled={settings.off} onChange={(e) => change({ ...settings, noChat: !e.target.checked })} /> Chat with friends</label>
    </fieldset>
  );
}

/** The saved permission state of one student, in a word, with the way to change it. */
function PermissionLine({ child, onOpen }: { child: Profile; onOpen(): void }) {
  const { notice, failed, load } = useNotice(child.id);
  return (
    <p className="flex flex-wrap items-center gap-2" data-testid="child-permission">
      <span>AI and cloud services:</span>
      {notice ? <OverallBadge state={overallState(notice.items.map((i) => i.purpose), notice)} /> : <ItemBadge purpose="all" state={failed ? 'error' : 'pending'} />}
      {notice && notice.teachers.length > 1 && notice.granted.includes('teaching') && <span data-testid="child-teacher">AI teacher: <strong>{notice.teachers.find((t) => t.id === notice.teacher)?.name}</strong>.</span>}
      {failed && <button type="button" className="link" onClick={() => void load()}>Check again</button>}
      <button type="button" className="link" onClick={onOpen}>Change permissions</button>
    </p>
  );
}

export function Children({ onView, onPermissions }: { onView(id: string): void; onPermissions(id: string): void }) {
  const { profiles, save, remove, store } = useLearner();
  const [pending, setPending] = useState<Pending>(null);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');

  const guard = async (work: () => Promise<void>) => {
    setDone('');
    try { await work(); setProblem(''); } catch (error) { console.error(error); setProblem('That change could not be saved. Please try again.'); }
    setPending(null);
  };
  const question: Record<NonNullable<Pending>['action'], (name: string) => string> = {
    delete: (name) => `Delete ${name} with all lessons, test results, books and progress? This cannot be undone.`,
    history: (name) => `Delete all of ${name}’s saved lessons? Progress totals and test results stay. This cannot be undone.`,
    pin: (name) => `Reset ${name}’s password? ${name} will choose a new one at the next log in.`,
  };

  return (
    <div className="space-y-6">
      {problem && <p role="alert" className="panel border-danger">{problem}</p>}
      {done && <p role="status" className="panel !border-leaf">{done}</p>}
      {profiles.length > 0 && (
        <nav aria-label="Quick actions" className="fill-row [--min:14rem]">
          <button type="button" className="parent-tile" onClick={() => onView(profiles[0].id)}><span aria-hidden="true">📈</span><span><strong>See progress</strong>Lessons, tests and marks</span></button>
          <button type="button" className="parent-tile" onClick={() => onPermissions(profiles[0].id)}><span aria-hidden="true">✅</span><span><strong>Give permission</strong>Let the AI teacher answer</span></button>
          <Link href="/onboarding" className="parent-tile"><span aria-hidden="true">➕</span><span><strong>Add a child</strong>Name, class and password</span></Link>
        </nav>
      )}
      <ul className="space-y-3">
        {profiles.map((p) => (
          <li key={p.id} className="panel space-y-3" data-testid="child">
            <div className="flex flex-wrap items-center gap-4">
              <span aria-hidden="true" className="text-4xl">{p.avatar}</span>
              <div className="min-w-0 flex-1 basis-44"><h2 className="text-lg font-bold">{p.nickname}</h2><p className="text-sm text-soft">Voice questions {p.voiceInput ? 'allowed' : 'off'}. Camera {p.camera ? 'allowed' : 'off'}.</p></div>
              <label className="flex items-center gap-2">Class
                <select className="field w-auto" value={p.grade} onChange={(e) => void guard(() => { const grade = e.target.value as GradeId; return save({ ...p, grade, subjects: CURRICULUM[grade].subjects.map((s) => s.id) }); })}>
                  {CLASS_IDS.map((g) => <option key={g} value={g}>{GRADES[g].label}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={p.voiceInput} onChange={(e) => void guard(() => save({ ...p, voiceInput: e.target.checked }))} /> Voice</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={Boolean(p.camera)} onChange={(e) => void guard(() => save({ ...p, camera: e.target.checked }))} /> Camera</label>
            </div>
            <PermissionLine child={p} onOpen={() => onPermissions(p.id)} />
            <CampusSwitches child={p} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={() => onView(p.id)}>View student</button>
              <Link href={`/onboarding?edit=${p.id}`} className="btn btn-quiet">Edit</Link>
              <button type="button" className="btn btn-quiet" onClick={() => setPending({ id: p.id, action: 'pin' })}>Reset student password</button>
              <button type="button" className="btn btn-quiet" onClick={() => setPending({ id: p.id, action: 'history' })}>Delete lesson history</button>
              <button type="button" className="btn btn-danger" onClick={() => setPending({ id: p.id, action: 'delete' })}>Delete learner</button>
            </div>
            {pending?.id === p.id && (
              <div role="alertdialog" aria-label={pending.action === 'pin' ? 'Confirm password reset' : 'Confirm deletion'} className="rounded-xl bg-red-50 p-3">
                <p>{question[pending.action](p.nickname)}</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" className="btn btn-danger" onClick={() => void guard(async () => {
                    if (pending.action === 'delete') await remove(p.id);
                    else if (pending.action === 'history') await store!.clearHistory(p.id);
                    else { await resetStudentPin(store!, p.id); setDone(`${p.nickname}’s password was reset.`); }
                  })}>{pending.action === 'pin' ? 'Yes, reset' : 'Yes, delete'}</button>
                  <button type="button" className="btn btn-quiet" onClick={() => setPending(null)}>Keep</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Link href="/onboarding" className="btn btn-sun">Add a learner</Link>
    </div>
  );
}
