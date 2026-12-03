'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ChooseTeacher } from '@/components/characters/ChooseTeacher';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner, useTeacher } from '@/lib/client/learner';

/** Only paths inside this app are followed after choosing, never another site. */
const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');

function Choose() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const { profile } = useLearner();
  const { choose } = useTeacher();
  if (!profile) return null;
  return <ChooseTeacher profile={profile} mode="first" onConfirm={async (id) => { await choose(id); router.push(next); }} />;
}

/** The welcome after a student is set up: choose a cartoon teacher, then start learning. */
export default function TeacherPage() {
  return <LearnerPage bare><Suspense fallback={null}><Choose /></Suspense></LearnerPage>;
}
