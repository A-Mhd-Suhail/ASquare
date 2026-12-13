'use client';

import { useState } from 'react';
import { TEXT_LIMITS, type FeedItem } from '@/lib/club';
import { ago, Face, Icon, type Run } from './shared';

const EARNED: Partial<Record<FeedItem['kind'], string>> = { certificate: 'Certificate earned', lesson: 'Lesson completed', streak: 'Daily streak' };

export function Post({ item, run }: { item: FeedItem; run: Run }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const who = { author: item.by, id: item.id };
  const label = EARNED[item.kind];

  return (
    <li className="campus-card campus-post" data-testid="club-post" data-kind={item.kind}>
      <header className="flex items-center gap-3">
        <Face avatar={item.avatar} />
        <p className="min-w-0 flex-1 leading-tight"><strong>{item.by}</strong><span className="campus-small block">{ago(item.at)}{label ? `, ${label}` : ''}</span></p>
        <details className="campus-more">
          <summary aria-label={`More about this post by ${item.by}`}>⋯</summary>
          <div>
            {item.mine
              ? <button type="button" onClick={() => void run({ action: 'delete-post', id: item.id })}>Delete post</button>
              : <button type="button" onClick={() => void run({ action: 'report', ...who })}>Report and hide</button>}
          </div>
        </details>
      </header>
      {item.project ? (
        <div className="campus-project">
          <span className="campus-chip">{item.project.language}</span>
          <h3 className="mt-1 text-xl font-bold">{item.project.title}</h3>
          <p className="mt-1 whitespace-pre-line break-words">{item.project.about}</p>
          {item.project.code && (
            <details className="mt-2"><summary className="campus-link cursor-pointer">See the code</summary>
              <pre className="campus-code">{item.project.code}</pre>
            </details>
          )}
        </div>
      ) : item.kind === 'certificate' ? (
        <div className="campus-award-post"><span className="campus-seal" aria-hidden="true">★</span><p>{item.text}</p></div>
      ) : (
        <p className="mt-3 whitespace-pre-line break-words text-[1.0625rem] leading-relaxed">{item.text}</p>
      )}
      <footer className="campus-actions">
        <button type="button" className="campus-action" aria-pressed={item.liked} aria-label={`Like${item.likes ? `, ${item.likes}` : ''}`} onClick={() => void run({ action: 'like', ...who })}>
          <Icon name="heart" filled={item.liked} /><span className="tnum">{item.likes || 'Like'}</span>
        </button>
        <button type="button" className="campus-action" aria-expanded={open} aria-label={`Comment${item.comments.length ? `, ${item.comments.length}` : ''}`} onClick={() => setOpen(!open)}>
          <Icon name="chat" /><span className="tnum">{item.comments.length || 'Comment'}</span>
        </button>
      </footer>
      {open && (
        <div className="space-y-2">
          <ul className="space-y-2">
            {item.comments.map((c) => (
              <li key={c.id} className="flex items-start gap-2">
                <Face avatar={c.avatar} size="small" />
                <p className="campus-bubble min-w-0 flex-1 break-words"><strong className="block text-sm">{c.by}</strong>{c.text}</p>
                {c.mine || item.mine
                  ? <button type="button" className="campus-tiny" aria-label={`Delete comment by ${c.by}`} onClick={() => void run({ action: 'delete-comment', ...who, comment: c.id })}>Delete</button>
                  : <button type="button" className="campus-tiny" aria-label={`Report comment by ${c.by}`} onClick={() => void run({ action: 'report', ...who, comment: c.id })}>Report</button>}
              </li>
            ))}
          </ul>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void run({ action: 'comment', ...who, text }).then((ok) => { if (ok) setText(''); }); }}>
            <label className="sr-only" htmlFor={`comment-${item.id}`}>Your comment</label>
            <input id={`comment-${item.id}`} className="field !min-h-11 min-w-0 flex-1" placeholder="Say something kind" value={text} maxLength={TEXT_LIMITS.comment} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="campus-btn !min-h-11 !px-3" aria-label="Send comment"><Icon name="send" /></button>
          </form>
        </div>
      )}
    </li>
  );
}
