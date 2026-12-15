'use client';

import { useState } from 'react';
import type { ClubView, Note } from '@/lib/club';
import type { CourseId } from '@/lib/courses';
import { Alerts } from './Alerts';
import { Chat } from './Chat';
import { Home } from './Home';
import { Network } from './Network';
import { Post } from './Post';
import { Profile } from './Profile';
import { Face, Icon, send, type Run } from './shared';

const TABS = [['home', 'Home', 'home'], ['network', 'Network', 'people'], ['chat', 'Chat', 'chat'], ['alerts', 'Alerts', 'bell'], ['profile', 'Profile', 'user']] as const;
type Tab = (typeof TABS)[number][0];

/** The head of each section that is not the feed or the profile. */
const BANNERS: Partial<Record<Tab, [title: string, line: string, mark: string]>> = {
  network: ['My network', 'Find friends by their username and grow your circle.', '🤝'],
  chat: ['Chat', 'Private messages with people you are connected to.', '💬'],
  alerts: ['Alerts', 'Requests, likes and replies, newest first.', '🔔'],
};

export function Campus({ view, name, asked, reload }: { view: ClubView; name: string; asked?: CourseId; reload(): void }) {
  const [tab, setTab] = useState<Tab>(asked ? 'profile' : 'home');
  const [friend, setFriend] = useState<string | null>(null);
  // An exam asked for by a course page opens once, not on every visit to the profile.
  const [exam, setExam] = useState(asked);
  const [looking, setLooking] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const run: Run = async (body) => {
    const { problem: failed } = await send(body);
    setProblem(failed ?? '');
    if (!failed) reload();
    return !failed;
  };
  const go = (next: Tab) => {
    setTab(next);
    setExam(undefined);
    setProblem('');
    setLooking(null);
    if (next !== 'chat') setFriend(null);
    // Alerts are read once they have been looked at.
    if (tab === 'alerts' && next !== 'alerts') void run({ action: 'seen' });
    else reload();
  };
  const message = (username: string) => { setFriend(username); setLooking(null); setTab('chat'); };
  const fromNote = (note: Note) => {
    if (note.kind === 'message') return message(note.by);
    go(note.kind === 'like' || note.kind === 'comment' ? 'profile' : 'network');
  };
  const badge: Partial<Record<Tab, number>> = {
    network: view.requests.length, chat: view.notes.filter((n) => n.kind === 'message' && n.unread).length, alerts: view.notes.filter((n) => n.unread).length,
  };
  const shown = view.friends.find((f) => f.username === looking);

  return (
    <div className="campus campus-home" data-tab={tab}>
      <nav className="campus-bar" aria-label="Nebula Network">
        {TABS.filter(([id]) => id !== 'chat' || view.me.canChat).map(([id, label, icon]) => (
          <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
            <span className="relative"><Icon name={icon} filled={tab === id && id !== 'network'} />{Boolean(badge[id]) && <span className="campus-badge tnum">{badge[id]}</span>}</span>
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <aside className="campus-side space-y-4">
        <button type="button" className="campus-profile w-full text-center" onClick={() => go('profile')}>
          <Face avatar={view.me.avatar} size="big" />
          <span className="mt-2 block truncate text-xl font-bold">{view.me.username}</span>
          <span className="campus-score justify-center"><span className="tnum">{view.me.score}</span> Nebula Score</span>
          <span className="block text-sm opacity-80">{view.me.skills.join(', ') || 'Add your skills'}</span>
        </button>
      </aside>

      <div key={`${tab}${looking ?? ''}`} className="campus-main campus-enter min-w-0 space-y-4">
        {tab === 'home' && !shown && <h1 className="sr-only">Network home</h1>}
        {BANNERS[tab] && !shown && (
          <header className="campus-banner"><h1>{BANNERS[tab]![0]}</h1><p>{BANNERS[tab]![1]}</p><span aria-hidden="true">{BANNERS[tab]![2]}</span></header>
        )}
        {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
        {shown ? (
          <div className="space-y-4">
            <button type="button" className="campus-link" onClick={() => setLooking(null)}>Back to network</button>
            <section className="campus-card text-center" aria-label={`Profile of ${shown.username}`}>
              <Face avatar={shown.avatar} size="big" />
              <h2 className="mt-2 text-2xl font-bold">{shown.username}</h2>
              <p className="campus-score-chip">Nebula Score <span className="tnum">{shown.score}</span></p>
              <p className="mt-2 flex flex-wrap justify-center gap-2">{shown.skills.map((s) => <span key={s} className="campus-chip">{s}</span>)}</p>
              <p className="campus-small mt-2">{shown.certificates.length ? `Certificates: ${shown.certificates.join(', ')}` : 'No certificates yet'}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {view.me.canChat && <button type="button" className="campus-btn" onClick={() => message(shown.username)}>Message</button>}
                <button type="button" className="campus-btn" data-quiet="true" onClick={() => void run({ action: 'disconnect', username: shown.username }).then(() => setLooking(null))}>Disconnect</button>
                <button type="button" className="campus-link" onClick={() => void run({ action: 'block', username: shown.username }).then(() => setLooking(null))}>Block</button>
              </div>
            </section>
            <ul className="space-y-4">{view.feed.filter((i) => i.by === shown.username).map((item) => <Post key={item.id} item={item} run={run} />)}</ul>
          </div>
        ) : tab === 'home' ? <Home view={view} run={run} />
          : tab === 'network' ? <Network view={view} run={run} message={message} open={setLooking} />
            : tab === 'chat' ? <Chat view={view} friend={friend} choose={setFriend} read={reload} />
              : tab === 'alerts' ? <Alerts view={view} go={fromNote} />
                : <Profile view={view} name={name} asked={exam} run={run} reload={reload} />}
      </div>
    </div>
  );
}
