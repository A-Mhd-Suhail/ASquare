'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { ChooseTeacher } from '@/components/characters/ChooseTeacher';
import { TeacherVoice } from '@/components/classroom/TeacherVoice';
import { MyLimits } from '@/components/settings/MyLimits';
import { LearningSettings } from '@/components/settings/LearningSettings';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { CHARACTERS } from '@/lib/characters/registry';
import { useLearner, useTeacher } from '@/lib/client/learner';

const card = 'panel';

function Settings() {
  const { profile, save } = useLearner();
  const { id, choose } = useTeacher();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState('');
  if (!profile) return null;
  const teacher = CHARACTERS[id];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Settings</h1>

      <LearningSettings profile={profile} />

      <MyLimits student={profile.id} />

      <section id="teacher" data-testid="my-teacher" aria-labelledby="my-teacher-title" className={`${card} scroll-mt-4`}>
        <h2 id="my-teacher-title" className="text-xl font-bold">My teacher</h2>
        <div className="mt-4 flex flex-wrap items-center gap-5">
          <div className="rounded-xl bg-accent-soft p-3">
            <CharacterFigure id={id} state="idle" className="h-36 w-auto" label={`${teacher.name}, your teacher`} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl font-bold">{teacher.name}</p>
            <p className="text-soft">{teacher.role}</p>
            {!open && <button type="button" className="btn btn-primary mt-4" data-testid="change-teacher" onClick={() => { setSaved(''); setOpen(true); }}>Change teacher</button>}
          </div>
        </div>
        {saved && <p role="status" className="notice mt-4 font-semibold" data-tone="ok">{saved} is your teacher now.</p>}
        {open && (
          <div className="mt-6 border-t border-line pt-6">
            <ChooseTeacher profile={profile} mode="change" onCancel={() => setOpen(false)}
              onConfirm={async (next) => { await choose(next); setOpen(false); setSaved(CHARACTERS[next].name); }} />
          </div>
        )}
      </section>

      <section aria-labelledby="voice-title" data-testid="settings-voice" className={card}>
        <h2 id="voice-title" className="text-xl font-bold">Teacher voice</h2>
        <p className="mt-1 text-soft">The voice you hear is separate from your cartoon teacher. You can pick any voice with any teacher.</p>
        <div className="mt-4"><TeacherVoice profile={profile} onChoose={(v) => void save({ ...profile, voice: v })} /></div>
      </section>

      <section aria-labelledby="grownup-title" className={card}>
        <h2 id="grownup-title" className="text-xl font-bold">For grown-ups</h2>
        <p className="mt-1 text-soft">A parent or guardian can change the class, subjects, PIN and other settings.</p>
        <Link href="/parent" className="btn btn-quiet mt-4">Open the parent area</Link>
      </section>
    </div>
  );
}

export default function SettingsPage() {
  return <LearnerPage><Settings /></LearnerPage>;
}
