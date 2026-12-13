'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { TEXT_LIMITS, type ClubView, type Message } from '@/lib/club';
import { ago, Face, Icon, send } from './shared';

function Conversation({ friend, avatar, back, read }: { friend: string; avatar: string; back(): void; read(): void }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [note, setNote] = useState('');
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/club?chat=${encodeURIComponent(friend)}`);
      const data = await response.json();
      if (response.ok) setMessages(data.messages); else setProblem(data.error);
    } catch { setProblem('No internet connection.'); }
  }, [friend]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the conversation from the server.
    void load();
    // New messages are fetched while the conversation is in view.
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 5000);
    return () => clearInterval(timer);
  }, [load]);
  const count = messages?.length;
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
    if (count) read();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new message changes what has been read.
  }, [count]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    const { problem: failed } = await send({ action: 'message', to: friend, text });
    setProblem(failed ?? '');
    if (!failed) { setText(''); void load(); }
  }
  const act = async (body: object, done: string) => { const { problem: failed } = await send(body); setProblem(failed ?? ''); if (!failed) setNote(done); };

  return (
    <section className="campus-card campus-chat" aria-label={`Chat with ${friend}`}>
      <header className="flex items-center gap-3 border-b border-line pb-3">
        <button type="button" className="campus-action" onClick={back} aria-label="All chats"><Icon name="back" /></button>
        <Face avatar={avatar} size="small" />
        <h2 className="min-w-0 flex-1 truncate font-bold">{friend}</h2>
        <details className="campus-more">
          <summary aria-label="Safety">⋯</summary>
          <div>
            <button type="button" onClick={() => void act({ action: 'report-chat', username: friend }, 'Reported. Tell a parent too.')}>Report this chat</button>
            <button type="button" onClick={() => void act({ action: 'block', username: friend }, 'Blocked.').then(back)}>Block {friend}</button>
          </div>
        </details>
      </header>
      <div className="campus-messages" role="log" aria-live="polite">
        {messages === null && <p className="campus-small">Loading…</p>}
        {messages?.length === 0 && <p className="campus-small text-center">Say hello. Keep it about learning and be kind.</p>}
        {messages?.map((m) => <p key={m.id} className="campus-msg" data-mine={m.mine}>{m.text}<span>{ago(m.at)}</span></p>)}
        <div ref={end} />
      </div>
      {note && <p role="status" className="campus-small">{note}</p>}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <form className="flex gap-2" onSubmit={submit}>
        <label className="sr-only" htmlFor="message">Message</label>
        <input id="message" className="field min-w-0 flex-1" placeholder="Write a message" autoComplete="off" value={text} maxLength={TEXT_LIMITS.message} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="campus-btn !px-3" aria-label="Send message"><Icon name="send" /></button>
      </form>
    </section>
  );
}

export function Chat({ view, friend, choose, read }: { view: ClubView; friend: string | null; choose(username: string | null): void; read(): void }) {
  const open = view.friends.find((f) => f.username === friend);
  if (!view.me.canChat) return <p className="campus-card">Chat is switched off for this profile.</p>;
  if (open) return <Conversation key={open.username} friend={open.username} avatar={open.avatar} back={() => choose(null)} read={read} />;
  const fresh = new Set(view.notes.filter((n) => n.kind === 'message' && n.unread).map((n) => n.by));
  return (
    <section aria-label="Chats">
      {view.friends.length ? (
        <ul className="campus-card !p-2">
          {view.friends.map((f) => (
            <li key={f.username}>
              <button type="button" className="campus-row" onClick={() => choose(f.username)}>
                <Face avatar={f.avatar} />
                <span className="min-w-0 flex-1"><strong className="block truncate">{f.username}</strong><span className="campus-small">{fresh.has(f.username) ? 'New message' : 'Open chat'}</span></span>
                {fresh.has(f.username) && <span className="campus-dot" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      ) : <div className="campus-empty"><p className="text-3xl" aria-hidden="true">💬</p><p className="font-bold">No chats yet</p><p className="campus-small">You can chat with a friend after you both connect.</p></div>}
    </section>
  );
}
