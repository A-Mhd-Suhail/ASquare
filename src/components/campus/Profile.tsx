'use client';

import { useState } from 'react';
import { levelOf, MOST_SKILLS, SCORE_RULES, SKILLS, type ClubView } from '@/lib/club';
import type { CourseId } from '@/lib/courses';
import { Certificates } from './Certificates';
import { Post } from './Post';
import { Sharing } from './Sharing';
import { Face, type Run } from './shared';

/** The portfolio: who the student is, their Nebula Score just below, then what they have to show. */
export function Profile({ view, name, asked, run, reload }: { view: ClubView; name: string; asked?: CourseId; run: Run; reload(): void }) {
  const [tab, setTab] = useState<'posts' | 'projects' | 'certificates'>(asked ? 'certificates' : 'posts');
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>(view.me.skills);
  const [leaving, setLeaving] = useState(false);
  const level = levelOf(view.me.score);
  const mine = view.feed.filter((i) => i.mine && (tab === 'posts' || i.kind === 'project'));

  return (
    <div className="space-y-4">
      <section className="campus-card !p-0 overflow-hidden" aria-label="Your profile">
        <div className="campus-cover" />
        <div className="px-4 pb-5 text-center sm:px-6">
          <span className="campus-lift"><Face avatar={view.me.avatar} size="big" /></span>
          <h1 className="mt-2 text-2xl font-bold">{view.me.username}</h1>
          <p className="text-sm text-soft">Learner</p>
          {view.me.listed && <p className="campus-small" data-testid="listed-note">Your parent has let recruiters see your certificates, projects and score.</p>}
          <div className="campus-scorebox">
            <p className="campus-score"><span className="tnum" data-testid="nebula-score">{view.me.score}</span> Nebula Score</p>
            <div className="campus-meter" aria-hidden="true"><span style={{ width: `${Math.round(level.part * 100)}%` }} /></div>
            <p className="text-sm">{level.name}{level.next ? `. ${level.toNext} more to become ${level.next}` : ', the highest level'}</p>
          </div>
          <dl className="mt-3 grid grid-cols-4 gap-1">
            {([['Connections', view.friends.length], ['Certificates', view.me.certificates.length], ['Lessons', view.me.earned.lessons], ['Streak', view.me.earned.streak]] as const).map(([label, n]) => <div key={label}><dd className="text-xl font-bold tnum">{n}</dd><dt className="campus-small !text-xs">{label}</dt></div>)}
          </dl>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {view.me.skills.map((s) => <span key={s} className="campus-chip">{s}</span>)}
            <button type="button" className="campus-tiny" aria-expanded={editing} onClick={() => { setPicked(view.me.skills); setEditing(!editing); }}>{view.me.skills.length ? 'Edit skills' : 'Add your skills'}</button>
          </div>
          {editing && (
            <div className="campus-enter mt-3">
              <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={`Choose up to ${MOST_SKILLS} skills`}>
                {SKILLS.map((s) => <button key={s} type="button" className="campus-chip-btn" aria-pressed={picked.includes(s)} disabled={!picked.includes(s) && picked.length >= MOST_SKILLS} onClick={() => setPicked(picked.includes(s) ? picked.filter((p) => p !== s) : [...picked, s])}>{s}</button>)}
              </div>
              <button type="button" className="campus-btn mt-3" onClick={() => void run({ action: 'skills', skills: picked }).then((ok) => { if (ok) setEditing(false); })}>Save skills</button>
            </div>
          )}
        </div>
      </section>

      <Sharing view={view} reload={reload} />

      <div className="campus-tabs" role="tablist" aria-label="Your portfolio">
        {([['posts', 'Posts'], ['projects', 'Projects'], ['certificates', 'Certificates']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {tab === 'certificates'
        ? <Certificates view={view} name={name} asked={asked} reload={reload} />
        : (
          <>
            <h2 className="sr-only">{tab === 'projects' ? 'Your projects' : 'Your posts'}</h2>
            <ul className="space-y-4">{mine.map((item) => <Post key={item.id} item={item} run={run} />)}</ul>
            {!mine.length && <p className="campus-small text-center">{tab === 'projects' ? 'No projects yet. Upload one from Home.' : 'No posts yet.'}</p>}
          </>
        )}

      <details className="campus-card">
        <summary className="min-h-11 cursor-pointer py-2 font-bold">How the score grows</summary>
        <ul className="mt-1 space-y-1 text-sm">{SCORE_RULES.map((r) => <li key={r.key} className="flex justify-between gap-3"><span>{r.label}</span><span className="tnum">+{r.each} each</span></li>)}</ul>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        {leaving
          ? <><span>Delete your profile, posts, chats and certificates?</span><button type="button" className="btn btn-danger" onClick={() => void run({ action: 'delete' })}>Yes, delete</button><button type="button" className="campus-link" onClick={() => setLeaving(false)}>Keep them</button></>
          : <button type="button" className="campus-link" onClick={() => setLeaving(true)}>Delete my Network profile</button>}
      </div>
    </div>
  );
}
