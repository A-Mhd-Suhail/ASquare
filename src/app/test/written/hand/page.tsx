'use client';

import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner } from '@/lib/client/learner';
import { LiveTest } from '@/components/work/LiveTest';

function Keyed() {
  const { profile } = useLearner();
  return profile ? <LiveTest key={profile.id} profile={profile} mode="hand" /> : null;
}

export default function HandWritingTestPage() {
  return <LearnerPage><Keyed /></LearnerPage>;
}
