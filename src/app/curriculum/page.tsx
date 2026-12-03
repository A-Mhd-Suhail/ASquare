'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { CHARACTERS } from '@/lib/characters/registry';
import { useLearner, useTeacher } from '@/lib/client/learner';
import { CURRICULUM, SOURCES, type SubjectId } from '@/lib/curriculum';
import { CLASS_IDS, GRADES, isGradeId, type GradeId } from '@/lib/grades';
import { subjectTint, subjectWash } from '@/lib/subject-tint';
import { understand } from '@/lib/teaching/intent';

function Explorer() {
  const params = useSearchParams();
  const { profile, ready } = useLearner();
  const teacherName = CHARACTERS[useTeacher().id].name;
  const [chosenGrade, setGrade] = useState<GradeId | null>(() => { const g = params.get('grade'); return isGradeId(g) ? g : null; });
  const [chosenSubject, setSubject] = useState<SubjectId | null>(() => params.get('subject') as SubjectId | null);
  if (!ready) return <p role="status">Loading…</p>;
  const grade = chosenGrade ?? profile?.grade ?? 'c1';
  const curriculum = CURRICULUM[grade];
  const subject = curriculum.subjects.find((s) => s.id === chosenSubject) ?? curriculum.subjects[0];
  const otherClass = profile && profile.grade !== grade;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Lessons by class</h1>
      <div role="group" aria-label="Class" className="flex flex-wrap gap-2">
        {CLASS_IDS.map((g) => <button key={g} type="button" aria-pressed={g === grade} className={`inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-5 text-lg font-bold ${g === grade ? 'border-pen-deep bg-pen text-white' : 'border-line bg-surface text-ink hover:border-pen'}`} onClick={() => setGrade(g)}>{g === grade && <span aria-hidden="true">✓</span>}{GRADES[g].label}</button>)}
      </div>
      <div role="group" aria-label="Subject" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {curriculum.subjects.map((s) => {
          const on = s.id === subject.id;
          return (
            <button key={s.id} type="button" aria-pressed={on} className={`card-link flex min-h-32 flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border-2 p-3 text-center font-display text-lg font-bold ${on ? 'border-pen bg-marigold-soft ring-2 ring-pen' : 'border-line bg-surface'}`} onClick={() => setSubject(s.id)}>
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl" style={{ background: subjectWash(s.id), color: subjectTint(s.id) }}><SubjectIcon id={s.id} className="h-10 w-10" /></span>
              <span className="min-w-0">{s.title}{on && <span aria-hidden="true"> ✓</span>}</span>
            </button>
          );
        })}
      </div>
      {otherClass && <p className="rounded-[var(--radius-card)] bg-marigold-soft px-4 py-3">These are {GRADES[grade].label} topics. {profile.nickname} is in {GRADES[profile.grade].label}, so {teacherName} will explain them at that level.</p>}
      {subject.chapters.map((chapter) => (
        <section key={chapter.id} aria-labelledby={chapter.id}>
          <h2 id={chapter.id} className="text-xl font-bold">{chapter.title}</h2>
          <ul className="mt-3 space-y-2">
            {chapter.topics.map((topic) => {
              const builtin = understand({ message: topic.prompt, grade, mode: 'lesson' }).kind === 'builtin';
              return (
                <li key={topic.id} className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border-2 border-line bg-surface p-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold">{topic.title}</h3>
                    <details className="text-soft">
                      <summary className="cursor-pointer">What you will learn</summary>
                      <p className="mt-1">You will learn to {topic.goals.join('; ')}.</p>
                    </details>
                    {!builtin && <span className="tag mt-1">Needs the AI teacher</span>}
                  </div>
                  <Link href={`/classroom?topic=${topic.id}`} className="btn btn-sun" aria-label={`Teach me ${topic.title}`}>Teach me</Link>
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
