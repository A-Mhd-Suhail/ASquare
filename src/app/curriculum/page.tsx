'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { useLearner } from '@/lib/client/learner';
import { CURRICULUM, SOURCES, type SubjectId } from '@/lib/curriculum';
import { CLASS_IDS, GRADES, isGradeId, type GradeId } from '@/lib/grades';
import { understand } from '@/lib/teaching/intent';

function Explorer() {
  const params = useSearchParams();
  const { profile, ready } = useLearner();
  const [chosenGrade, setGrade] = useState<GradeId | null>(() => { const g = params.get('grade'); return isGradeId(g) ? g : null; });
  const [chosenSubject, setSubject] = useState<SubjectId | null>(() => params.get('subject') as SubjectId | null);
  if (!ready) return <p role="status">Loading…</p>;
  const grade = chosenGrade ?? profile?.grade ?? 'c1';
  const curriculum = CURRICULUM[grade];
  const subject = curriculum.subjects.find((s) => s.id === chosenSubject) ?? curriculum.subjects[0];
  const otherClass = profile && profile.grade !== grade;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Lessons by class</h1>
      <div role="group" aria-label="Class" className="flex flex-wrap gap-2">
        {CLASS_IDS.map((g) => <button key={g} type="button" aria-pressed={g === grade} className={`btn ${g === grade ? 'btn-primary' : 'btn-quiet'}`} onClick={() => setGrade(g)}>{GRADES[g].label}</button>)}
      </div>
      <div role="group" aria-label="Subject" className="flex flex-wrap gap-2 border-b border-line pb-3">
        {curriculum.subjects.map((s) => <button key={s.id} type="button" aria-pressed={s.id === subject.id} className="rounded-lg px-4 py-2 font-bold aria-pressed:bg-marigold-soft" onClick={() => setSubject(s.id)}>{s.title}</button>)}
      </div>
      {otherClass && <p className="rounded-xl bg-marigold-soft px-4 py-3">These are {GRADES[grade].label} topics. {profile.nickname} is in {GRADES[profile.grade].label}, so Nebula will explain them at that level.</p>}
      {subject.chapters.map((chapter) => (
        <section key={chapter.id} aria-labelledby={chapter.id}>
          <h2 id={chapter.id} className="text-2xl font-bold">{chapter.title}</h2>
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">
            {chapter.topics.map((topic) => {
              const builtin = understand({ message: topic.prompt, grade, mode: 'lesson' }).kind === 'builtin';
              return (
                <li key={topic.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold">{topic.title}</h3>
                    <p className="text-soft">You will learn to {topic.goals.join('; ')}.</p>
                    <span className="tag mt-1">{builtin ? 'Works without AI setup' : 'Needs the AI teacher'}</span>
                  </div>
                  <Link href={`/classroom?topic=${topic.id}`} className="btn btn-primary" aria-label={`Teach me ${topic.title}`}>Teach me</Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <section aria-labelledby="sources" className="text-sm text-soft">
        <h2 id="sources" className="text-base font-bold text-ink">Where this outline comes from</h2>
        <p>Topics are organised around these documents. The wording is our own, it has not been approved by NCERT or CBSE, and it does not represent state board syllabuses.</p>
        <ul className="mt-2 list-disc pl-5">
          {SOURCES.filter((s) => curriculum.sourceIds.includes(s.id)).map((s) => <li key={s.id}><a className="underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a>, {s.publisher}</li>)}
        </ul>
      </section>
    </div>
  );
}

export default function CurriculumPage() {
  return (<><SiteHeader /><main id="main" className="page"><Suspense fallback={null}><Explorer /></Suspense></main></>);
}
