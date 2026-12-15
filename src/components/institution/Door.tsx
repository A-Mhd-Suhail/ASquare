'use client';

import { useState } from 'react';
import { DOCUMENTS, KINDS, type InstitutionKind } from '@/lib/institution';
import { send } from './api';

type Mode = 'login' | 'parent' | 'register';

/** Log in with the IDs the institution gave, log in as a parent, or register a new institution. */
export function Door({ start, done }: { start: Mode; done(): void }) {
  const [mode, setMode] = useState<Mode>(start);
  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <div className="seg w-full" role="group" aria-label="What do you want to do">
        {([['login', 'Log in'], ['parent', 'Parent'], ['register', 'Register institution']] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      {mode === 'register' ? <Register /> : <Login parent={mode === 'parent'} done={done} />}
    </div>
  );
}

function Login({ parent, done }: { parent: boolean; done(): void }) {
  const [form, setForm] = useState({ institution: '', id: '', password: '' });
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="panel space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      const sent = await send({ action: 'login', ...form, parent });
      setBusy(false);
      if (sent.ok) done(); else setProblem(sent.error);
    }}>
      <p className="text-soft">{parent ? 'Use your child’s student ID and password from the school. You will see their classes, notes, attendance and marks, and decide about the classroom camera.' : 'Use the IDs your institution gave you. Teachers and students cannot sign up on their own: ask your institution’s office for your ID.'}</p>
      <label className="block font-bold">Institution ID<input className="field mt-1 block w-full uppercase" placeholder="INS-XXXXXX" value={form.institution} autoComplete="organization" onChange={(e) => setForm({ ...form, institution: e.target.value })} /></label>
      <label className="block font-bold">{parent ? 'Your child’s student ID' : 'Your ID'}<input className="field mt-1 block w-full uppercase" placeholder={parent ? 'S-0001' : 'ADMIN, HM-01, T-001 or S-0001'} value={form.id} autoComplete="username" onChange={(e) => setForm({ ...form, id: e.target.value })} /></label>
      <label className="block font-bold">{parent ? 'Your child’s password' : 'Password'}<input type="password" className="field mt-1 block w-full" value={form.password} autoComplete="current-password" onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy || !form.institution || !form.id || !form.password}>{parent ? 'Open my child’s school page' : 'Log in to my institution'}</button>
    </form>
  );
}

function Register() {
  const [form, setForm] = useState({ name: '', kind: 'school' as InstitutionKind, city: '', board: '', registration: '', contactName: '', email: '', phone: '', password: '' });
  const [documents, setDocuments] = useState<string[]>([]);
  const [agree, setAgree] = useState(false);
  const [problem, setProblem] = useState('');
  const [made, setMade] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key: keyof typeof form, label: string, type = 'text', auto = 'off') => (
    <label className="block font-bold">{label}<input type={type} className="field mt-1 block w-full" value={form[key]} maxLength={type === 'password' ? 200 : 120} autoComplete={auto} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>
  );
  if (made) return (
    <div className="panel space-y-3" role="status" data-testid="registered">
      <h2 className="text-2xl font-bold">Application sent</h2>
      <p>Your institution ID will be <strong className="inst-id">{made}</strong>. Write it down.</p>
      <p>We now check your documents. Once approved, log in with this ID, the ID <strong>ADMIN</strong> and the password you chose. Then give IDs to your Head Master, teachers and students.</p>
    </div>
  );
  return (
    <form className="panel space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      const sent = await send<{ code: string }>({ action: 'register', ...form, documents, agree });
      setBusy(false);
      if (sent.ok) setMade(sent.data.code); else setProblem(sent.error);
    }}>
      <p className="text-soft">For schools, colleges and coaching centres. The site owner checks every institution before it can log in.</p>
      {field('name', 'Institution name', 'text', 'organization')}
      <label className="block font-bold">Kind<select className="field mt-1 block w-full" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as InstitutionKind })}>{Object.entries(KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <div className="grid gap-3 sm:grid-cols-2">{field('city', 'City or town', 'text', 'address-level2')}{field('board', 'Board or university (CBSE, State Board…)')}</div>
      {field('registration', 'Registration, affiliation or UDISE number')}
      <div className="grid gap-3 sm:grid-cols-2">{field('contactName', 'Your name (principal or owner)', 'text', 'name')}{field('phone', 'Office phone', 'tel', 'tel')}</div>
      {field('email', 'Official email', 'email', 'email')}
      {field('password', 'Admin password (8 letters or more)', 'password', 'new-password')}
      <fieldset className="space-y-2">
        <legend className="font-bold">Documents you will show us</legend>
        <p className="text-sm text-soft">Do not upload them here. After you apply, we contact you on your official email to see them.</p>
        {DOCUMENTS.map((d) => (
          <label key={d} className="flex gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={documents.includes(d)} onChange={(e) => setDocuments(e.target.checked ? [...documents, d] : documents.filter((x) => x !== d))} /><span>{d}</span></label>
        ))}
      </fieldset>
      <label className="flex gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I am allowed to register this institution, and what I wrote is true.</span></label>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy || !agree}>Send for verification</button>
    </form>
  );
}
