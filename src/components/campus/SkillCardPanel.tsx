'use client';

import { useCallback, useEffect, useState } from 'react';
import type { SkillCard } from '@/lib/skillcard';
import { send } from './shared';

/** The card as anyone with its ID sees it: no name, no school, no contact details. */
export function CardView({ card }: { card: SkillCard }) {
  return (
    <article className="skill-card" data-testid="skill-card" aria-label={`Skill Card ${card.id}`}>
      <header>
        <p className="skill-kicker">Nebula Skill Card</p>
        <p className="skill-id" data-testid="skill-id">{card.id}</p>
        <p className="skill-level">{card.level} · Nebula Score {card.score}</p>
      </header>
      <dl className="skill-grid">
        <div><dt>Streak</dt><dd>{card.streak} days</dd></div>
        <div><dt>Lessons</dt><dd>{card.lessons}</dd></div>
        <div><dt>Certificates</dt><dd>{card.certificates.length}</dd></div>
        <div><dt>Projects</dt><dd>{card.projects.length}</dd></div>
      </dl>
      <section><h3>Skills</h3><p>{card.skills.length ? card.skills.join(', ') : 'None chosen yet'}</p></section>
      <section><h3>Verified certificates</h3>
        {card.certificates.length ? <ul>{card.certificates.map((c) => <li key={c.id}><strong>{c.title}</strong>: {c.right} of {c.total} correct, {new Date(c.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} <span className="skill-small">No. {c.id}</span></li>)}</ul> : <p>None yet.</p>}
      </section>
      <section><h3>Projects shared</h3>{card.projects.length ? <ul>{card.projects.map((p) => <li key={p.title}>{p.title} <span className="skill-small">({p.language})</span></li>)}</ul> : <p>None yet.</p>}</section>
      <p className="skill-small">{card.basis}</p>
    </article>
  );
}

/** A student's own Skill Card, with the switch that makes it public. A parent's listing is needed as well. */
export function SkillCardPanel() {
  const [data, setData] = useState<{ card: SkillCard; public: boolean; listed: boolean } | null>(null);
  const [problem, setProblem] = useState('');
  const load = useCallback(async () => { const r = await send<{ card: SkillCard; public: boolean; listed: boolean }>({ action: 'skillcard' }); if (r.data) setData(r.data); else setProblem(r.problem ?? ''); }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the card after mounting.
  useEffect(() => { void load(); }, [load]);
  if (!data) return problem ? <p role="alert" className="notice">{problem}</p> : <p role="status" className="campus-small">Loading your Skill Card…</p>;
  const link = typeof window === 'undefined' ? '' : `${window.location.origin}/skill?id=${data.card.id}`;
  return (
    <section aria-labelledby="skill-title" className="space-y-3" data-testid="skill-panel">
      <h2 id="skill-title" className="text-lg font-bold">My Skill Card</h2>
      <p className="campus-small">A card of what Nebula has recorded about you, with a Skill Bank ID anyone can check. It never shows your name, school or contact details.</p>
      <CardView card={data.card} />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="h-5 w-5" checked={data.public} data-testid="skill-public"
          onChange={async (e) => { setProblem(''); const r = await send<typeof data>({ action: 'skill-public', on: e.target.checked }); if (r.data) setData(r.data); else setProblem(r.problem ?? ''); }} />
        <span>Anyone with my ID can see this card</span>
      </label>
      {!data.listed && <p className="campus-small">A parent has to switch on listing in the Parent area before the card can be public.</p>}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      {data.public && <p className="campus-small">Share: <code data-testid="skill-link">{link}</code></p>}
    </section>
  );
}
