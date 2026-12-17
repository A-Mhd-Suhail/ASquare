'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { SiteHeader } from '@/components/ui/SiteHeader';
import type { SkillCard } from '@/lib/skillcard';
import { CardView } from './SkillCardPanel';

/** Anyone can check a Skill Bank ID here. No login. Private cards look exactly like IDs that do not exist. */
export function SkillLookup() {
  const params = useSearchParams();
  const [id, setId] = useState(params.get('id') ?? '');
  const [card, setCard] = useState<SkillCard | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const look = useCallback(async (value: string) => {
    if (!value.trim()) return;
    setBusy(true); setProblem(''); setCard(null);
    try {
      const response = await fetch(`/api/club?skill=${encodeURIComponent(value.trim())}`);
      const data = await response.json().catch(() => null);
      if (response.ok) setCard(data.card); else setProblem(data?.error ?? 'That did not work. Try again.');
    } catch { setProblem('No internet connection.'); } finally { setBusy(false); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- checks the ID in the link once, after mounting.
  useEffect(() => { const first = params.get('id'); if (first) void look(first); }, [params, look]);
  return (
    <>
      <SiteHeader plain title="Skill Card" />
      <main id="main" className="page mx-auto max-w-3xl space-y-6">
        <div><h1 className="text-3xl font-bold">Check a Skill Card</h1><p className="mt-1 text-soft">Type the Skill Bank ID a student gave you, like SB-ABCD-2345. Only cards the student made public, with a parent’s listing, can be seen.</p></div>
        <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); void look(id); }}>
          <label htmlFor="skill-input" className="sr-only">Skill Bank ID</label>
          <input id="skill-input" className="field flex-1 uppercase" placeholder="SB-XXXX-XXXX" maxLength={20} value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" spellCheck={false} />
          <button type="submit" className="btn btn-primary" disabled={busy || !id.trim()}>Check</button>
        </form>
        {problem && <p role="alert" className="notice" data-tone="bad" data-testid="skill-problem">{problem}</p>}
        {card && <CardView card={card} />}
      </main>
    </>
  );
}
