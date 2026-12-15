'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DEMO_ROLES, DOCUMENTS, KINDS, type DemoRole, type InstitutionKind } from '@/lib/institution';
import { send } from './api';

const ROLE_INFO: Record<DemoRole, { does: string; id: string }> = {
  student: { does: 'Today’s classes, notes by date, attendance, doubts and marks.', id: 'S-0001' },
  teacher: { does: 'Your calendar with each day’s topics, notes, attendance and doubts.', id: 'T-001' },
  parent: { does: 'Your child’s progress, attendance, marks and camera permission.', id: 'S-0001' },
  hm: { does: 'Teacher and student counts, the timetable and classroom reports.', id: 'HM-01' },
  admin: { does: 'Give teacher and student IDs, and see your documents.', id: 'ADMIN' },
};
const GROUPS = [['Learning and teaching', ['student', 'teacher', 'parent']], ['Running the institution', ['hm', 'admin']]] as const;

/** Who are you? Each role has its own login and demo. Registering a new institution is kept apart, below. */
export function Door({ start, done }: { start: DemoRole | 'register' | null; done(): void }) {
  if (start === 'register') return <div className="mx-auto w-full max-w-xl space-y-4"><Back /><Register /></div>;
  if (start) return <div className="mx-auto w-full max-w-xl space-y-4"><Back /><Login key={start} role={start} done={done} /></div>;
  return (
    <div className="space-y-8">
      {GROUPS.map(([title, roles]) => (
        <section key={title} aria-label={title} className="space-y-3">
          <h2 className="text-xl font-bold">{title}</h2>
          <ul className="inst-roles">
            {roles.map((r) => (
              <li key={r} data-testid={`role-${r}`}>
                <h3>{DEMO_ROLES[r]}</h3>
                <p>{ROLE_INFO[r].does}</p>
                <div>
                  <Link href={`/institution?as=${r}`} className="btn btn-primary" aria-label={`${DEMO_ROLES[r]} login`}>Log in</Link>
                  <Link href={`/institution?demo=${r}`} className="btn btn-quiet" aria-label={`${DEMO_ROLES[r]} demo`}>Try demo</Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="inst-new">Is your school, college or coaching centre new here? <Link href="/institution?register=1" className="link">Register your institution</Link></p>
    </div>
  );
}

const Back = () => <Link href="/institution" className="link">Choose a different role</Link>;

function Login({ role, done }: { role: DemoRole; done(): void }) {
  const parent = role === 'parent';
  const admin = role === 'admin';
  const [form, setForm] = useState({ institution: '', id: admin ? 'ADMIN' : '', password: '' });
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="panel space-y-3" aria-labelledby="login-title" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      const sent = await send({ action: 'login', ...form, parent });
      setBusy(false);
      if (sent.ok) done(); else setProblem(sent.error);
    }}>
      <h2 id="login-title" className="text-2xl font-bold">{DEMO_ROLES[role]} login</h2>
      <p className="text-soft">{parent ? 'Use your child’s student ID and password from the school.' : admin ? 'Use the institution ID and the admin password you chose when you registered.' : 'Use the ID your institution gave you. You cannot sign up on your own: ask the office for your ID.'}</p>
      <label className="block font-bold">Institution ID<input className="field mt-1 block w-full uppercase" placeholder="INS-XXXXXX" value={form.institution} autoComplete="organization" onChange={(e) => setForm({ ...form, institution: e.target.value })} /></label>
      {!admin && <label className="block font-bold">{parent ? 'Your child’s student ID' : 'Your ID'}<input className="field mt-1 block w-full uppercase" placeholder={ROLE_INFO[role].id} value={form.id} autoComplete="username" onChange={(e) => setForm({ ...form, id: e.target.value })} /></label>}
      <label className="block font-bold">{parent ? 'Your child’s password' : 'Password'}<input type="password" className="field mt-1 block w-full" value={form.password} autoComplete="current-password" onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy || !form.institution || !form.id || !form.password}>{parent ? 'Open my child’s school page' : 'Log in to my institution'}</button>
      <p className="text-sm"><Link href={`/institution?demo=${role}`} className="link">No ID yet? Try the demo</Link></p>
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
