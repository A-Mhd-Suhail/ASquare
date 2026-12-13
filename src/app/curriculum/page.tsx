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
      <div role="group" aria-label="Class" className="seg">
        {CLASS_IDS.map((g) => <button key={g} type="button" aria-pressed={g === grade} onClick={() => setGrade(g)}>{GRADES[g].label}</button>)}
      </div>
      <div role="group" aria-label="Subject" className="fill-row [--min:12rem]">
        {curriculum.subjects.map((s) => {
          const on = s.id === subject.id;
          return (
            <button key={s.id} type="button" aria-pressed={on} className={`panel card-link flex items-center gap-3 !p-3 text-left font-display text-lg font-bold ${on ? '!border-pen !bg-marigold-soft' : ''}`} onClick={() => setSubject(s.id)}>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl" style={{ background: subjectWash(s.id), color: subjectTint(s.id) }}><SubjectIcon id={s.id} className="h-9 w-9" /></span>
              <span className="min-w-0 flex-1 leading-tight">{s.title}</span>
              {on && <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
            </button>
          );
        })}
      </div>
      {otherClass && <p className="notice">These are {GRADES[grade].label} topics. {profile.nickname} is in {GRADES[profile.grade].label}, so {teacherName} will explain them at that level.</p>}
      {subject.chapters.map((chapter) => (
        <section key={chapter.id} aria-labelledby={chapter.id}>
          <h2 id={chapter.id} className="text-xl font-bold">{chapter.title}</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {chapter.topics.map((topic) => {
              const builtin = understand({ message: topic.prompt, grade, mode: 'lesson' }).kind === 'builtin';
              return (
                <li key={topic.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold">{topic.title}</h3>
                    <details className="text-soft">
                      <summary className="min-h-10 cursor-pointer py-2">What you will learn</summary>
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
