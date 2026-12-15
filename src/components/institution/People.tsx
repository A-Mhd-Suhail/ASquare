'use client';

import { useState } from 'react';
import { HAS_PROFILE, ROLES, type Profile } from '@/lib/institution';
import { send, useSchool } from './api';
import { Avatar } from './Home';

/** A name on a post or doubt. Pressing it opens that person's profile. */
export function Who({ id, name, open }: { id: string; name: string; open(id: string): void }) {
  const { view } = useSchool();
  return view.profiles.some((p) => p.id === id)
    ? <button type="button" className="inst-who" onClick={() => open(id)}>{name}</button>
    : <strong>{name}</strong>;
}

/** Points, league, followers and following; and the Follow button. */
export function PersonCard({ person, close }: { person: Profile; close(): void }) {
  const { view, reload } = useSchool();
  const [problem, setProblem] = useState('');
  const may = !view.me.parent && HAS_PROFILE.includes(view.me.role) && view.me.id !== person.id;
  const posts = view.posts.filter((p) => p.byId === person.id);
  return (
    <section className="inst-person" aria-label={`Profile of ${person.name}`}>
      <Avatar name={person.name} league={person.league} size="big" />
      <div className="min-w-0 flex-1">
        <h3>{person.name}</h3>
        <p className="text-sm text-soft">{ROLES[person.role]}{person.className ? `, ${person.className}` : ''}</p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span><strong className="tnum">{person.points}</strong> points</span>
          <span>{person.league} league</span>
          <span><strong className="tnum" data-testid="followers">{person.followers}</strong> followers</span>
          <span><strong className="tnum">{person.following}</strong> following</span>
          <span><strong className="tnum">{posts.length}</strong> posts</span>
        </p>
        {problem && <p role="alert" className="notice mt-2" data-tone="bad">{problem}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {may && <button type="button" className={person.followed ? 'btn btn-quiet' : 'btn btn-primary'} aria-pressed={person.followed} onClick={async () => { const sent = await send({ action: 'follow', to: person.id, on: !person.followed }); setProblem(sent.ok ? '' : sent.error); if (sent.ok) await reload(); }}>{person.followed ? 'Following' : 'Follow'}</button>}
        <button type="button" className="btn btn-quiet" onClick={close}>Close</button>
      </div>
    </section>
  );
}

/** The person whose name was pressed, if any, with the means to open one. */
export function usePerson() {
  const { view } = useSchool();
  const [id, setId] = useState('');
  const person = view.profiles.find((p) => p.id === id);
  const open = (next: string) => { setId(next); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return { open, card: person ? <PersonCard person={person} close={() => setId('')} /> : null };
}
