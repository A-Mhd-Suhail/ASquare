'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ParentGate } from '@/components/ui/ParentGate';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { PinField } from '@/components/ui/StudentLogin';
import { isStudentPin, sameStudent, setStudentPin } from '@/lib/client/student-pin';
import { useLearner } from '@/lib/client/learner';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { CHARACTER_IDS } from '@/lib/characters/registry';
import { CURRICULUM, SUBJECT_TITLES, type SubjectId } from '@/lib/curriculum';
import { CLASS_IDS, GRADES, type GradeId } from '@/lib/grades';
import { asLanguage, LANGUAGE_IDS, LANGUAGES } from '@/lib/languages';
import type { Profile } from '@/lib/storage/types';

const AVATARS = [['🦚', 'peacock'], ['🐘', 'elephant'], ['🐯', 'tiger'], ['🦜', 'parrot'], ['🐢', 'turtle'], ['🦋', 'butterfly'], ['🐒', 'monkey'], ['🌻', 'sunflower']] as const;

function Form({ existing }: { existing?: Profile }) {
  const router = useRouter();
  const { save, select, signIn, signOut, profiles, store } = useLearner();
  const [pin, setPin] = useState('');
  const [pinAgain, setPinAgain] = useState('');
  const [camera, setCamera] = useState(existing?.camera ?? false);
  // Fixed when the form opens, so a second press after a failure does not make a second student.
  const [newId] = useState(() => crypto.randomUUID());
  const [consent, setConsent] = useState(Boolean(existing));
  const [nickname, setNickname] = useState(existing?.nickname ?? '');
  const [grade, setGrade] = useState<GradeId | ''>(existing?.grade ?? '');
  const [excluded, setExcluded] = useState<SubjectId[]>(() => (existing ? CURRICULUM[existing.grade].subjects.map((s) => s.id).filter((id) => !existing.subjects.includes(id)) : []));
  const [avatar, setAvatar] = useState(existing?.avatar ?? AVATARS[0][0]);
  const [voice, setVoice] = useState(existing?.voiceInput ?? false);
  const [language, setLanguage] = useState(asLanguage(existing?.language));
  const [problem, setProblem] = useState('');
  const twin = sameStudent(profiles, nickname, existing?.id);
  const [saving, setSaving] = useState(false);

  const available = grade ? CURRICULUM[grade].subjects.map((s) => s.id) : [];
  const subjects = available.filter((s) => !excluded.includes(s));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!consent) return setProblem('A parent or guardian needs to tick the permission box.');
    if (!nickname.trim()) return setProblem('Enter a nickname for the child.');
    if (twin && !existing) return setProblem(`${twin.nickname} is already set up here. Log in as ${twin.nickname} instead of making a second profile.`);
    if (twin) return setProblem(`Another student here is already called ${twin.nickname}.`);
    if (!grade) return setProblem('Choose the class.');
    if (!subjects.length) return setProblem('Choose at least one subject.');
    if (!existing && !isStudentPin(pin)) return setProblem('Choose a five-digit PIN for the student.');
    if (!existing && pin !== pinAgain) return setProblem('The two PINs are not the same.');
    setSaving(true);
    try {
      const profile: Profile = {
        id: existing?.id ?? newId, nickname: nickname.trim().slice(0, 24), grade, language, curriculum: 'cbse-ncert',
        subjects, avatar, voiceInput: voice, camera, createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      await save(profile);
      if (!existing) {
        await setStudentPin(store!, profile.id, pin);
        signIn(profile.id);
      }
      // A new student meets the teachers next, then goes on to their learning home.
      router.push(existing ? '/parent' : '/teacher?next=/dashboard');
    } catch (error) {
      console.error(error);
      setProblem('This could not be saved. Check that the browser allows saving data, then try again.');
      setSaving(false);
    }
  }

  const checkRow = 'flex min-h-11 cursor-pointer gap-3 rounded-xl border-2 border-line bg-surface p-3 has-[:checked]:border-pen has-[:checked]:bg-marigold-soft has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-pen';
  const box = 'mt-0.5 h-6 w-6 shrink-0 accent-[var(--pen)]';

  return (
    <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
      <form onSubmit={submit} className="min-w-0 space-y-5" noValidate>
        <div>
          <h1 className="text-3xl font-bold">{existing ? `Edit ${existing.nickname}` : 'Set up a learner'}</h1>
          <p className="mt-2 text-soft">For a parent or guardian. We only ask what the lessons need.</p>
        </div>

        <section aria-labelledby="sec-child" className="panel space-y-4">
          <h2 id="sec-child" className="text-xl font-bold">About the child</h2>
          <div>
            <label htmlFor="nickname" className="font-bold">Child’s nickname</label>
            <p id="nickname-help" className="text-sm text-soft">A first name or pet name is enough. Please do not use a full name.</p>
            <input id="nickname" aria-describedby="nickname-help" className="field mt-1" value={nickname} maxLength={24} autoComplete="off" onChange={(e) => setNickname(e.target.value)} />
            {twin && !existing && (
              <p className="mt-2 rounded-xl bg-marigold-soft p-3" data-testid="twin">{twin.nickname} is already set up here. <button type="button" className="link" onClick={() => { signOut(); select(twin.id); router.push('/dashboard'); }}>Log in as {twin.nickname}</button></p>
            )}
          </div>
        </section>

        {!existing && (
          <section aria-labelledby="sec-pin" className="panel space-y-3">
            <h2 id="sec-pin" className="text-xl font-bold">Login PIN</h2>
            <p id="new-pin-help">The student types this PIN to open their lessons. Five digits; 12345 is only an example, choose your own.</p>
            <div className="flex flex-wrap gap-4">
              <PinField id="new-pin" label="Student’s five-digit PIN" value={pin} onChange={setPin} describedBy="new-pin-help" />
              <PinField id="new-pin-again" label="Student’s PIN again" value={pinAgain} onChange={setPinAgain} />
            </div>
          </section>
        )}

        <section aria-labelledby="sec-class" className="panel space-y-5">
          <h2 id="sec-class" className="text-xl font-bold">Class and subjects</h2>
          <fieldset>
            <legend className="font-bold">Class</legend>
            <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-5">
              {CLASS_IDS.map((id) => (
                <label key={id} className="flex min-h-16 cursor-pointer items-center justify-center rounded-2xl border-2 border-line bg-surface px-1 text-center font-display text-lg font-bold has-[:checked]:border-pen has-[:checked]:bg-marigold-soft has-[:checked]:ring-2 has-[:checked]:ring-pen has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-pen">
                  <input type="radio" name="grade" className="sr-only" value={id} checked={grade === id} onChange={() => setGrade(id)} />
                  {GRADES[id].label}
                </label>
              ))}
            </div>
          </fieldset>
          {grade && (
            <fieldset>
              <legend className="font-bold">Subjects</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {available.map((id) => (
                  <label key={id} className={`${checkRow} items-center`}>
                    <input type="checkbox" className={box} checked={!excluded.includes(id)} onChange={(e) => setExcluded((list) => (e.target.checked ? list.filter((x) => x !== id) : [...list, id]))} />
                    {SUBJECT_TITLES[id]}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </section>

        <section aria-labelledby="sec-language" className="panel">
          <h2 id="sec-language" className="text-xl font-bold">Language</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
            <dt className="font-bold"><label htmlFor="language">Language</label></dt>
            <dd>
              <select id="language" aria-describedby="language-help" className="field w-auto" value={language} onChange={(e) => setLanguage(asLanguage(e.target.value))}>
                {LANGUAGE_IDS.map((id) => <option key={id} value={id}>{id === 'en' ? LANGUAGES.en.name : `${LANGUAGES[id].name} (${LANGUAGES[id].own})`}</option>)}
              </select>
              <p id="language-help" className="mt-1 text-soft">Used for speaking, listening and AI answers. Built-in lessons and the app’s screens are in English. Answers in other languages are not checked as carefully.</p>
            </dd>
            <dt className="font-bold">Curriculum</dt><dd>CBSE and NCERT baseline. State boards are not covered yet.</dd>
          </dl>
        </section>

        <section aria-labelledby="sec-picture" className="panel">
          <h2 id="sec-picture" className="text-xl font-bold">Picture</h2>
          <fieldset>
            <legend className="sr-only">Picture</legend>
            <div className="mt-3 flex flex-wrap gap-3">
              {AVATARS.map(([emoji, name]) => (
                <label key={name} className="grid h-16 w-16 cursor-pointer place-items-center rounded-full border-2 border-line bg-surface text-3xl has-[:checked]:border-pen has-[:checked]:bg-marigold-soft has-[:checked]:ring-2 has-[:checked]:ring-pen has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-pen">
                  <input type="radio" name="avatar" className="sr-only" checked={avatar === emoji} onChange={() => setAvatar(emoji)} aria-label={name} />
                  <span aria-hidden="true">{emoji}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section aria-labelledby="sec-perm" className="panel space-y-3">
          <h2 id="sec-perm" className="text-xl font-bold">Permissions</h2>
          <label className={checkRow}>
            <input type="checkbox" className={box} checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I am this child’s parent or guardian, I allow them to use AI Visual Teacher, and I understand that questions which need the AI teacher are sent to an AI service to be answered.</span>
          </label>
          <label className={checkRow}>
            <input type="checkbox" className={box} checked={voice} onChange={(e) => setVoice(e.target.checked)} />
            <span><span className="font-bold">Allow asking by voice.</span> The microphone is used only while the child is asking, or when “Stop when I speak” is switched on. Recordings are not saved by this app. Speech is recognised on this device, or sent to a speech service that the person running this site has approved.</span>
          </label>
          <label className={checkRow}>
            <input type="checkbox" className={box} checked={camera} onChange={(e) => setCamera(e.target.checked)} />
            <span><span className="font-bold">Allow the camera for checking written work.</span> It runs only after the student presses Start camera, shows that it is on, and keeps no pictures. The paper is read on the computer running this app.</span>
          </label>
        </section>

        {problem && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-danger">{problem}</p>}
        <button type="submit" className="btn btn-sun !px-8 !text-lg" disabled={saving}>{existing ? 'Save changes' : 'Start learning'}</button>
      </form>

      <aside aria-label="What happens next" className="panel text-center lg:sticky lg:top-6">
        <div className="flex items-end justify-center gap-1" aria-hidden="true">
          {CHARACTER_IDS.map((id) => <CharacterFigure key={id} id={id} state="idle" className="h-16 w-auto sm:h-20 lg:h-14" />)}
        </div>
        <p className="mt-3 font-display text-lg font-bold">Next, {nickname.trim() || 'your child'} chooses a teacher</p>
        <p className="mt-1 text-soft">Five friendly teachers are waiting. Each one teaches in their own way.</p>
      </aside>
    </div>
  );
}

function Onboarding() {
  const id = useSearchParams().get('edit');
  const { ready, profiles } = useLearner();
  if (!ready) return <p role="status">Loading…</p>;
  const form = <Form key={id ?? 'new'} existing={profiles.find((p) => p.id === id)} />;
  // Once a family is set up, changing it needs the parent PIN.
  return profiles.length ? <ParentGate onlyIfPinSet>{form}</ParentGate> : form;
}

export default function OnboardingPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page"><Suspense fallback={null}><Onboarding /></Suspense></main>
    </>
  );
}
