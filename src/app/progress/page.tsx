'use client';

import { ProgressSummary } from '@/components/ui/ProgressSummary';
import { SessionList } from '@/components/ui/SessionList';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner } from '@/lib/client/learner';
import { useLearningData } from '@/lib/client/useLearningData';

function Progress() {
  const { profile } = useLearner();
  const { sessions, progress, loading, failed, reload } = useLearningData();
  if (!profile) return null;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{profile.nickname}’s progress</h1>
      {failed ? <p role="alert" className="panel border-danger">Progress could not be loaded. <button type="button" className="link" onClick={() => void reload()}>Try again</button></p>
        : loading ? <p role="status">Loading…</p> : (
          <>
            <ProgressSummary profile={profile} progress={progress} />
            <section className="panel">
              <h2 className="text-xl font-bold">Lesson history</h2>
              {sessions.length ? <SessionList sessions={sessions} /> : <p className="mt-2 text-soft">No lessons yet. Start one from My learning.</p>}
            </section>
          </>
        )}
    </div>
  );
}

export default function ProgressPage() {
  return <LearnerPage><Progress /></LearnerPage>;
}
