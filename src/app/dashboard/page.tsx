'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { suggestions } from '@/components/classroom/Classroom';
import { SessionList } from '@/components/ui/SessionList';
import { TeacherVoice } from '@/components/classroom/TeacherVoice';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner } from '@/lib/client/learner';
import { useLearningData } from '@/lib/client/useLearningData';
import { useStudentData } from '@/lib/client/useRecords';
import { subjectStatus } from '@/lib/tests/completion';
import { CURRICULUM, topicsFor } from '@/lib/curriculum';
import { GRADES } from '@/lib/grades';

function Dashboard() {
  const router = useRouter();
  const { profile, save } = useLearner();
  const { sessions, progress, loading, failed, reload } = useLearningData();
  const [question, setQuestion] = useState('');
  const { data: records } = useStudentData(profile?.id);
  if (!profile) return null;
  const due = records ? subjectStatus(profile, records.progress, records.tests).filter((s) => s.due) : [];
  const unfinished = sessions.find((s) => s.status === 'in-progress');
  const done = new Set(progress.filter((p) => p.completed > 0).map((p) => p.key));
  const topics = topicsFor(profile.grade, profile.subjects);
  const next = topics.filter((t) => !done.has(t.id)).slice(0, 4);
  const subjects = CURRICULUM[profile.grade].subjects.filter((s) => profile.subjects.includes(s.id));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Hello, {profile.nickname}</h1>
        <p className="text-soft">{GRADES[profile.grade].label}</p>
      </div>

      <nav aria-label="Learn or test" className="grid grid-cols-2 gap-3" data-testid="learn-test">
        <a href="#ask" className="rounded-2xl border-2 border-board bg-board px-4 py-5 text-center text-chalk">
          <span className="block font-display text-3xl font-bold">Learn</span>
          <span className="block text-sm">Ask Nebula or open a lesson</span>
        </a>
        <Link href="/test" className="rounded-2xl border-2 border-[#b87c00] bg-marigold px-4 py-5 text-center text-ink">
          <span className="block font-display text-3xl font-bold">Test</span>
          <span className="block text-sm">Check what you know</span>
        </Link>
      </nav>

      {due.map((s) => (
        <p key={s.subject} role="status" className="panel flex flex-wrap items-center gap-3 !border-marigold bg-marigold-soft" data-testid="test-due">
          <span className="min-w-0 flex-1 font-bold">You have finished all the {s.title} lessons. Your subject test is ready.</span>
          <Link href={`/test?subject=${s.subject}`} className="btn btn-sun">Take the {s.title} test</Link>
        </p>
      ))}

      <section aria-labelledby="ask" className="board-frame">
        <div className="rounded-2xl bg-board p-5 text-chalk sm:p-7">
          <h2 id="ask" className="text-2xl font-bold">Ask your AI teacher</h2>
          <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (question.trim()) router.push(`/classroom?q=${encodeURIComponent(question.trim())}`); }}>
            <label htmlFor="dash-question" className="sr-only">What do you want to learn?</label>
            <input id="dash-question" className="field !min-h-12 !text-lg" value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} placeholder="What do you want to learn?" />
            <button type="submit" className="btn btn-sun whitespace-nowrap !text-lg" disabled={!question.trim()}>Teach me</button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {suggestions(profile.grade).map((s) => <Link key={s} href={`/classroom?q=${encodeURIComponent(s)}`} className="rounded-full border border-white/40 px-4 py-2 hover:bg-white/10">{s}</Link>)}
            <Link href="/classroom" className="rounded-full border border-white/40 px-4 py-2 hover:bg-white/10">Ask with your voice</Link>
          </div>
        </div>
      </section>

      {failed && <p role="alert" className="panel border-danger">Your saved lessons could not be loaded. <button type="button" className="link" onClick={() => void reload()}>Try again</button></p>}

      {unfinished && (
        <section aria-labelledby="continue" className="panel flex flex-wrap items-center gap-4 !border-marigold">
          <div className="min-w-0 flex-1"><h2 id="continue" className="text-xl font-bold">Continue learning</h2><p>{unfinished.title}</p></div>
          <Link href={`/classroom?session=${unfinished.id}`} className="btn btn-sun">Continue lesson</Link>
        </section>
      )}

      <details className="panel" data-testid="dashboard-voice">
        <summary className="cursor-pointer text-lg font-bold">Teacher voice{profile.voice ? '' : ' (not chosen yet)'}</summary>
        <div className="mt-3"><TeacherVoice profile={profile} onChoose={(id) => void save({ ...profile, voice: id })} /></div>
      </details>

      <section aria-labelledby="books" className="panel flex flex-wrap items-center gap-4 !border-dashed">
        <div className="min-w-0 flex-1">
          <h2 id="books" className="text-lg font-bold">Upload Your Books / Syllabus (Optional)</h2>
          <p className="text-sm text-soft">PDF, JPG or PNG. Learn and be tested from your own pages. You can learn without uploading anything.</p>
        </div>
        <Link href="/books" className="btn btn-quiet">Open my books</Link>
      </section>

      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-8">
          {next.length > 0 && (
            <section aria-labelledby="next">
              <h2 id="next" className="text-xl font-bold">Try next</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {next.map((t) => (
                  <li key={t.id}><Link href={`/classroom?topic=${t.id}`} className="panel block h-full hover:border-pen"><span className="block font-bold">{t.title}</span><span className="text-sm text-soft">{t.chapter}</span></Link></li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="subjects">
            <h2 id="subjects" className="text-xl font-bold">Subjects</h2>
            <ul className="mt-3 space-y-3">
              {subjects.map((s) => {
                const all = s.chapters.flatMap((c) => c.topics);
                const completed = all.filter((t) => done.has(t.id)).length;
                return (
                  <li key={s.id}><Link href={`/curriculum?grade=${profile.grade}&subject=${s.id}`} className="panel block hover:border-pen">
                    <span className="flex justify-between gap-3"><span className="font-bold">{s.title}</span><span className="text-sm text-soft">{completed} of {all.length} topics completed</span></span>
                    <span className="mt-2 block h-2 overflow-hidden rounded-full bg-paper"><span className="block h-full bg-leaf" style={{ width: `${(completed / all.length) * 100}%` }} /></span>
                  </Link></li>
                );
              })}
            </ul>
          </section>
        </div>
        <section aria-labelledby="recent" className="panel self-start">
          <h2 id="recent" className="text-xl font-bold">Recent lessons</h2>
          {loading ? <p className="mt-2 text-soft">Loading…</p> : sessions.length ? <SessionList sessions={sessions.slice(0, 5)} /> : <p className="mt-2 text-soft">Your lessons will appear here after you start one.</p>}
          <Link href="/progress" className="link mt-3 inline-block">See all progress</Link>
        </section>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return <LearnerPage><Dashboard /></LearnerPage>;
}
