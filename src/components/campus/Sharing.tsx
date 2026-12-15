'use client';

import { useState } from 'react';
import type { ClubView } from '@/lib/club';
import { send } from './shared';

/**
 * What adults on the Nebula Network (approved recruiters and investors) may read. A parent switches the listing
 * itself on in the Parent area; showing posts, and posts from a school, each need the parent's tick here too.
 */
export function Sharing({ view, reload }: { view: ClubView; reload(): void }) {
  const { sharing } = view.me;
  const [parent, setParent] = useState(false);
  const [school, setSchool] = useState({ institution: '', id: '', password: '' });
  const [problem, setProblem] = useState('');
  const act = async (body: object) => {
    const { problem: failed } = await send({ action: 'share', parent, ...body });
    setProblem(failed ?? '');
    if (!failed) { setSchool({ institution: '', id: '', password: '' }); reload(); }
  };
  const seen = [sharing.listed && 'approved recruiters', sharing.sponsorable && 'approved investors'].filter(Boolean).join(' and ');
  const field = (key: keyof typeof school, label: string, type = 'text') => (
    <label className="block text-sm font-bold">{label}<input type={type} className="field mt-1 block w-full" autoComplete="off" value={school[key]} maxLength={type === 'password' ? 200 : 20} onChange={(e) => setSchool({ ...school, [key]: e.target.value })} /></label>
  );
  return (
    <section className="campus-card space-y-3" aria-labelledby="sharing">
      <h2 id="sharing" className="text-lg font-bold">Who can see me</h2>
      <p data-testid="seen-by">{seen ? `Your profile and score are open to ${seen}.` : 'No recruiter or investor can see you. A parent can switch this on in the Parent area.'}</p>
      <label className="flex gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={parent} onChange={(e) => setParent(e.target.checked)} /><span>I am the parent or guardian, and I agree to what is switched on below.</span></label>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <p data-testid="share-posts">{sharing.posts ? 'They can read your Network posts.' : 'Your Network posts stay with your connections.'}</p>
        <button type="button" className="campus-btn" data-quiet={sharing.posts || undefined} disabled={!sharing.posts && !parent} onClick={() => void act({ posts: !sharing.posts })}>{sharing.posts ? 'Hide my posts' : 'Show my posts'}</button>
      </div>
      <div className="space-y-2 border-t border-line pt-3">
        <h3 className="font-bold">Show my institution posts also</h3>
        {sharing.school ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p data-testid="share-school">Your own School Media posts from {sharing.school} are shown. Posts by other people are not.</p>
            <button type="button" className="campus-btn" data-quiet="true" onClick={() => void act({ school: null })}>Stop showing them</button>
          </div>
        ) : (
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void act({ school }); }}>
            <p className="text-sm text-soft" data-testid="share-school">Log in once with your student ID to prove the posts are yours. The password is not kept.</p>
            <div className="grid gap-2 sm:grid-cols-3">{field('institution', 'Institution ID')}{field('id', 'Your student ID')}{field('password', 'School password', 'password')}</div>
            <button type="submit" className="campus-btn" disabled={!parent || !school.institution || !school.id || !school.password}>Show my institution posts</button>
          </form>
        )}
      </div>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
    </section>
  );
}
