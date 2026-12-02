'use client';

import Link from 'next/link';
import { useLearner } from '@/lib/client/learner';
import { asClass, GRADES } from '@/lib/grades';
import { StudentDashboard } from './StudentDashboard';

/** Pick a student, then see that student's records only. */
export function StudentReport({ chosen, onChoose }: { chosen: string | null; onChoose(id: string): void }) {
  const { profiles, profile } = useLearner();
  const student = profiles.find((p) => p.id === chosen) ?? profile;
  if (!student) return <p className="panel">No student is set up yet. <Link href="/onboarding" className="link">Add a learner</Link> first.</p>;
  return (
    <div className="space-y-5">
      <div role="group" aria-label="Choose a student" className="flex flex-wrap gap-2">
        {profiles.map((p) => <button key={p.id} type="button" aria-pressed={p.id === student.id} className="btn btn-quiet aria-pressed:!bg-marigold-soft" onClick={() => onChoose(p.id)}><span aria-hidden="true">{p.avatar}</span> {p.nickname}, {GRADES[asClass(p.grade)].label}</button>)}
      </div>
      <StudentDashboard key={student.id} profile={student} />
    </div>
  );
}
