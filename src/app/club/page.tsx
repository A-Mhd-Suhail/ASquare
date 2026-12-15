'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Campus } from '@/components/campus/Campus';
import { Door } from '@/components/campus/Door';
import { send } from '@/components/campus/shared';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { USERNAME, type ClubView } from '@/lib/club';
import { campusSignOut } from '@/lib/client/campus-account';
import { isDemo } from '@/lib/client/demo';
import { readCampusSettings } from '@/lib/client/campus-settings';
import { useLearner } from '@/lib/client/learner';
import { useLearningData } from '@/lib/client/useLearningData';
import { courseById } from '@/lib/courses';
import { currentStreak, dayOf, readStreak } from '@/lib/games/streak';

type State = { kind: 'loading' } | { kind: 'out' } | { kind: 'off'; message: string } | { kind: 'in'; view: ClubView };

function ClubScreen() {
  const { profile } = useLearner();
  const { progress, loading } = useLearningData();
  const [state, setState] = useState<State>({ kind: 'loading' });
  // A course page sends the student here with "?exam=python".
  const [asked] = useState(() => courseById(new URLSearchParams(window.location.search).get('exam'))?.id);
  const student = profile?.id;
  // The Nebula username is the Campus username; older names that Campus cannot use choose one there.
  const username = profile && USERNAME.test(profile.nickname) ? profile.nickname : undefined;
  const lessons = progress.filter((p) => p.completed > 0).length;

  const load = useCallback(async () => {
    try {
      // The streak and lessons live on this device; Campus is told of them before it shows the score.
      if (student) await send({ action: 'sync', streak: currentStreak(readStreak(student).days, dayOf(new Date())), lessons });
      const response = await fetch('/api/club');
      if (response.ok) {
        const view = await response.json() as ClubView;
        // Someone else's Campus left open on this computer is closed, never shown.
        if (username && view.me.username.toLowerCase() !== username.toLowerCase()) { await campusSignOut(); return setState({ kind: 'out' }); }
        return setState({ kind: 'in', view });
      }
      if (response.status === 401) return setState({ kind: 'out' });
      setState({ kind: 'off', message: (await response.json().catch(() => null))?.error ?? 'Nebula Network cannot be reached just now.' });
    } catch {
      setState({ kind: 'off', message: 'No internet connection. Nebula Network needs it.' });
    }
  }, [student, lessons, username]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads Campus from the server after mounting.
  useEffect(() => { if (!loading) void load(); }, [load, loading]);

  const settings = student ? readCampusSettings(student) : { off: false, noChat: false };
  if (isDemo(profile)) return <p className="notice !p-5">The Nebula Network needs your own account. <Link href="/onboarding" className="link">Create account</Link></p>;
  if (settings.off) return <p className="notice !p-5">A parent has switched Nebula Network off for this student. A parent can turn it on again in the Parent area.</p>;
  if (state.kind === 'loading') return <p role="status" className="text-soft">Opening Nebula Network…</p>;
  if (state.kind === 'off') return <p role="alert" className="notice">{state.message} <button type="button" className="link" onClick={() => void load()}>Try again</button></p>;
  if (state.kind === 'out') return <Door username={username} suggested={`${(profile?.nickname ?? 'star').replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || 'star'}_7`} done={() => void load()} />;
  const view = settings.noChat ? { ...state.view, me: { ...state.view.me, canChat: false } } : state.view;
  return <Campus view={view} name={profile?.nickname ?? state.view.me.username} asked={asked} reload={() => void load()} />;
}

export default function ClubPage() {
  return <LearnerPage><ClubScreen /></LearnerPage>;
}
