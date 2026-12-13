'use client';

import type { ClubView, Note } from '@/lib/club';
import { ago, Face } from './shared';

const SAYS: Record<Note['kind'], string> = {
  request: 'wants to connect with you', accepted: 'connected with you', like: 'liked your post', comment: 'commented on your post', message: 'sent you a message',
};

export function Alerts({ view, go }: { view: ClubView; go(note: Note): void }) {
  if (!view.notes.length) return <div className="campus-empty"><p className="text-3xl" aria-hidden="true">🔔</p><p className="font-bold">Nothing new</p><p className="campus-small">Likes, comments and requests appear here.</p></div>;
  return (
    <ul className="campus-card !p-2" aria-label="Alerts">
      {view.notes.map((n) => (
        <li key={n.id}>
          <button type="button" className="campus-row" data-unread={n.unread || undefined} onClick={() => go(n)}>
            <Face avatar={n.avatar} />
            <span className="min-w-0 flex-1"><strong>{n.by}</strong> {SAYS[n.kind]}<span className="campus-small block">{ago(n.at)}</span></span>
          </button>
        </li>
      ))}
    </ul>
  );
}
