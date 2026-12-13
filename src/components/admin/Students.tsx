'use client';

import { useState } from 'react';
import { useLearner } from '@/lib/client/learner';
import { forgetPin } from '@/lib/client/pin';
import { resetStudentPin } from '@/lib/client/student-pin';
import { asClass, GRADES } from '@/lib/grades';

type Pending = { id: string; action: 'delete' | 'password' } | null;

/** Every student saved in this browser, so the person running the app can clear out old accounts. */
export function Students() {
  const { profiles, remove, store } = useLearner();
  const [pending, setPending] = useState<Pending>(null);
  const [message, setMessage] = useState('');

  async function confirm(id: string, name: string, action: 'delete' | 'password') {
    try {
      if (action === 'delete') { await remove(id); forgetPin(id); } else await resetStudentPin(store!, id);
      setMessage(action === 'delete' ? `${name} was deleted.` : `${name}’s password was reset.`);
    } catch (error) {
      console.error(error);
      setMessage('That did not work. Check the internet connection and try again.');
    }
    setPending(null);
  }

  return (
    <section className="space-y-4" aria-label="Students on this device">
      <p className="text-soft">Students saved in this browser. Deleting one removes their lessons, tests, books and progress here, and cannot be undone.</p>
      {message && <p role="status" className="panel !border-leaf">{message}</p>}
      {profiles.length === 0 && <p className="panel">No student is saved on this device.</p>}
      <ul className="space-y-3">
        {profiles.map((p) => (
          <li key={p.id} className="panel space-y-3" data-testid="admin-student">
            <div className="flex flex-wrap items-center gap-3">
              <span aria-hidden="true" className="text-3xl">{p.avatar}</span>
              <span className="min-w-0 flex-1 basis-40"><strong>{p.nickname}</strong><span className="block text-sm text-soft">{GRADES[asClass(p.grade)].label}, added {new Date(p.createdAt).toLocaleDateString('en-IN')}</span></span>
              <button type="button" className="btn btn-quiet" onClick={() => setPending({ id: p.id, action: 'password' })}>Reset password</button>
              <button type="button" className="btn btn-danger" onClick={() => setPending({ id: p.id, action: 'delete' })}>Delete</button>
            </div>
            {pending?.id === p.id && (
              <div role="alertdialog" aria-label="Confirm" className="rounded-xl bg-red-50 p-3">
                <p>{pending.action === 'delete' ? `Delete ${p.nickname} for good? This cannot be undone.` : `Reset ${p.nickname}’s password? A new one is chosen at the next log in.`}</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" className="btn btn-danger" onClick={() => void confirm(p.id, p.nickname, pending.action)}>{pending.action === 'delete' ? 'Yes, delete' : 'Yes, reset'}</button>
                  <button type="button" className="btn btn-quiet" onClick={() => setPending(null)}>Keep</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
