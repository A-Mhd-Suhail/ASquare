'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { StyleBar } from '@/components/classroom/StyleBar';
import { CURRICULUM } from '@/lib/curriculum';
import { GRADE_IDS, GRADES, type GradeId } from '@/lib/grades';
import { asLanguage } from '@/lib/languages';
import { useLearningPrefs } from '@/lib/client/learning-prefs';
import { readSchoolLink } from '@/lib/client/school-link';
import type { Profile } from '@/lib/storage/types';

const CHIP = 'chip !min-h-10 !px-3 text-sm';
const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

/**
 * What I want to learn and how. These are preferences: they never change the class the school (or a grown-up) set.
 */
export function LearningSettings({ profile }: { profile: Profile }) {
  const { prefs, update } = useLearningPrefs(profile.id);
  const [school, setSchool] = useState(false);
  const [note, setNote] = useState('');
  const [level, setLevel] = useState<GradeId>(profile.grade);
  const [subject, setSubject] = useState('');
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads this device's saved school link after mounting.
  useEffect(() => { setSchool(readSchoolLink()?.profileId === profile.id); }, [profile.id]);

  const own = CURRICULUM[profile.grade].subjects;
  const levelSubjects = CURRICULUM[level].subjects;
  const topics = useMemo(() => levelSubjects.find((s) => s.id === subject)?.chapters.flatMap((c) => c.topics) ?? [], [levelSubjects, subject]);

  async function change(patch: Partial<typeof prefs>) {
    update(patch);
    setNote('Saved.');
    if (!school) return;
    const next = { ...prefs, ...patch };
    // The school keeps a copy of the preferences. It has no way to take a class from here: the class is never sent.
    const sent = await fetch('/api/institution', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'learning', style: next.style, subjects: next.subjects, extraLevels: next.extraLevels, topics: next.topics }) }).catch(() => null);
    setNote(sent?.ok ? 'Saved, and your school has a copy.' : 'Saved on this device. Log in through School again to update the school’s copy.');
  }

  return (
    <section id="learning" aria-labelledby="learning-title" data-testid="learning-settings" className="panel scroll-mt-4 space-y-5">
      <div>
        <h2 id="learning-title" className="text-xl font-bold">Learning settings</h2>
        <p className="mt-1 text-soft">Choose how and what you like to learn.</p>
      </div>

      <div className="panel-quiet" data-testid="official-class">
        <p className="font-bold">My class: {GRADES[profile.grade].label}</p>
        <p className="text-sm text-soft">{school ? 'Set by your school. Only your school administrator can change it.' : 'Set by a grown-up in the Parent area.'} The choices below are only about what you like to learn. They never change your class.</p>
      </div>

      <div>
        <h3 className="font-bold">How I like to learn</h3>
        <StyleBar value={prefs.style} language={asLanguage(profile.language)} onChange={(style) => void change({ style })} />
      </div>

      <fieldset>
        <legend className="font-bold">Subjects I like best</legend>
        <p className="mt-2 flex flex-wrap gap-2">
          {own.map((s) => <button key={s.id} type="button" className={CHIP} aria-pressed={prefs.subjects.includes(s.id)} onClick={() => void change({ subjects: toggle(prefs.subjects, s.id) })}>{s.title}</button>)}
        </p>
      </fieldset>

      <fieldset>
        <legend className="font-bold">Other classes I want to explore</legend>
        <p className="text-sm text-soft">Look at topics from another class for fun or to catch up. This does not move you to that class.</p>
        <p className="mt-2 flex flex-wrap gap-2">
          {GRADE_IDS.filter((g) => g !== profile.grade).map((g) => <button key={g} type="button" className={CHIP} aria-pressed={prefs.extraLevels.includes(g)} data-testid={`explore-${g}`} onClick={() => void change({ extraLevels: toggle(prefs.extraLevels, g) })}>{GRADES[g].label}</button>)}
        </p>
      </fieldset>

      <div>
        <h3 className="font-bold">Topics I want to study</h3>
        <div className="mt-2 flex flex-wrap gap-3">
          <label className="text-sm font-bold">Class<select className="field mt-1 block" value={level} onChange={(e) => { setLevel(e.target.value as GradeId); setSubject(''); }}>
            {[profile.grade, ...prefs.extraLevels.filter((g) => g !== profile.grade)].map((g) => <option key={g} value={g}>{GRADES[g as GradeId].label}{g === profile.grade ? ' (mine)' : ' (exploring)'}</option>)}
          </select></label>
          <label className="text-sm font-bold">Subject<select className="field mt-1 block" value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">Choose</option>{levelSubjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select></label>
        </div>
        {subject && (
          <ul className="mt-3 grid gap-1 sm:grid-cols-2" data-testid="topic-list">
            {topics.slice(0, 60).map((t) => (
              <li key={t.id}><label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={prefs.topics.includes(t.id)} onChange={() => void change({ topics: toggle(prefs.topics, t.id) })} />{t.title}</label></li>
            ))}
          </ul>
        )}
        {prefs.topics.length > 0 && <p className="mt-3 text-sm text-soft">{prefs.topics.length} topic{prefs.topics.length === 1 ? '' : 's'} picked. <Link href="/dashboard" className="link">See them on my page</Link></p>}
      </div>
      {note && <p role="status" className="text-sm font-semibold text-soft">{note}</p>}
    </section>
  );
}
