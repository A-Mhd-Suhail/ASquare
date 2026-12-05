'use client';

import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner } from '@/lib/client/learner';
import { UploadPaper } from '@/components/work/UploadPaper';

function Keyed() {
  const { profile } = useLearner();
  return profile ? <UploadPaper key={profile.id} profile={profile} /> : null;
}

export default function UploadPaperPage() {
  return <LearnerPage><Keyed /></LearnerPage>;
}
