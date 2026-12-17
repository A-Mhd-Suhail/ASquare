'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLearner } from '@/lib/client/learner';
import { studyRoomProfile } from '@/lib/client/school-link';
import type { InstitutionView } from '@/lib/institution';

/** Opens the student's My Study Room from the school login, without asking for a password again. */
export function useStudyRoom(view: InstitutionView | null, demo: boolean) {
  const router = useRouter();
  const { store, save, signIn } = useLearner();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function open() {
    if (demo) return router.push('/demo/study');
    if (!store || !view || busy) return;
    setBusy(true);
    setProblem('');
    try {
      const id = await studyRoomProfile(store, view, save);
      signIn(id);
      router.push('/dashboard');
    } catch (error) {
      console.error(error);
      setProblem('My Study Room could not open. Allow the browser to save data, then try again.');
      setBusy(false);
    }
  }
  return { open, busy, problem, ready: demo || Boolean(store) };
}

/** Right after a student logs in: School or My Study Room. The same login serves both. */
export function Chooser({ view, demo, onSchool }: { view: InstitutionView | null; demo: boolean; onSchool(): void }) {
  const room = useStudyRoom(view, demo);
  const first = (view?.me.name ?? 'there').split(/\s+/)[0];
  return (
    <section className="chooser" aria-labelledby="chooser-title" data-testid="chooser">
      <h1 id="chooser-title">Hi {first}, where do you want to go?</h1>
      <p className="chooser-sub">You logged in once. You can switch any time from the top bar.</p>
      <div className="chooser-grid">
        <button type="button" className="chooser-card" data-testid="choose-school" onClick={onSchool}>
          <span className="chooser-icon" aria-hidden="true">🏫</span>
          <strong>School</strong>
          <span>Today’s classes, notes, homework, attendance, doubts and your S-Book.</span>
        </button>
        <button type="button" className="chooser-card" data-testid="choose-study" disabled={!room.ready || room.busy} onClick={() => void room.open()}>
          <span className="chooser-icon" aria-hidden="true">✨</span>
          <strong>My Study Room</strong>
          <span>Your AI teacher, lessons, tests and games. Choose how you like to learn.</span>
        </button>
      </div>
      {room.problem && <p role="alert" className="notice" data-tone="bad">{room.problem}</p>}
    </section>
  );
}

/** The always-visible switch in the top bar. */
export function StudyRoomSwitch({ view, demo }: { view: InstitutionView | null; demo: boolean }) {
  const room = useStudyRoom(view, demo);
  return <button type="button" className="inst-home" data-testid="switch-study" disabled={!room.ready || room.busy} onClick={() => void room.open()}>My Study Room</button>;
}
