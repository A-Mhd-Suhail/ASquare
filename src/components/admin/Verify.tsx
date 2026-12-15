'use client';

import { useState } from 'react';
import type { AdminOverview } from '@/lib/admin';
import { KINDS } from '@/lib/institution';

/**
 * The site owner checks institutions, companies and sponsors before they can see or do anything. The site
 * keeps only what they typed: the owner checks documents, websites and registration numbers themselves.
 */
export function Verify({ overview, send }: { overview: AdminOverview; send(body: object): Promise<void> }) {
  const [code, setCode] = useState('');
  const institutions = overview.institutions ?? [];
  const waiting = institutions.filter((i) => i.status === 'pending').length + overview.scouts.filter((s) => !s.approved).length;
  return (
    <div className="max-w-4xl space-y-6">
      <p className="text-soft">{waiting ? `${waiting} waiting for your check.` : 'Nothing is waiting.'} Approve only after you have checked the documents, website and registration number yourself (for example on the MCA, GST or UDISE+ portals). The site does not check them for you.</p>
      {!overview.canApprove && <p className="notice">To approve, set RECRUITER_APPROVAL_CODE (8 letters or more) on the server.</p>}
      {overview.canApprove && <label className="block max-w-sm font-bold">Approval code<input type="password" className="field mt-1 block w-full" value={code} autoComplete="off" onChange={(e) => setCode(e.target.value)} /></label>}

      <section aria-labelledby="v-inst" className="space-y-3">
        <h2 id="v-inst" className="text-xl font-bold">Institutions</h2>
        {institutions.length ? (
          <ul className="space-y-3">
            {institutions.map((i) => (
              <li key={i.code} className="panel space-y-2" data-testid="admin-institution">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p><strong className="text-lg">{i.name}</strong><span className="block text-sm text-soft">{KINDS[i.kind]}, {i.city}. Board: {i.board}</span></p>
                  <span className="verify-status" data-status={i.status}>{i.status === 'pending' ? 'Waiting' : i.status === 'approved' ? 'Approved' : 'Not approved'}</span>
                </div>
                <dl className="verify-facts">
                  <dt>ID</dt><dd className="tnum">{i.code}</dd>
                  <dt>Registration</dt><dd>{i.registration}</dd>
                  <dt>Contact</dt><dd className="break-words">{i.contactName}, {i.email}, {i.phone}</dd>
                  <dt>Documents to show</dt><dd>{i.documents.join('; ')}</dd>
                </dl>
                <div className="flex flex-wrap gap-2">
                  {i.status !== 'approved' && <button type="button" className="btn btn-primary" disabled={!overview.canApprove} onClick={() => void send({ action: 'institution', institution: i.code, status: 'approved', code })}>Approve {i.name}</button>}
                  {i.status !== 'rejected' && <button type="button" className="btn btn-quiet" onClick={() => void send({ action: 'institution', institution: i.code, status: 'rejected' })}>{i.status === 'approved' ? 'Remove approval' : 'Do not approve'}</button>}
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="text-soft">No institution has registered.</p>}
      </section>

      <section aria-labelledby="v-org" className="space-y-3">
        <h2 id="v-org" className="text-xl font-bold">Companies and investors</h2>
        <p className="text-sm text-soft">Once approved, recruiters see the work of students whose parents switched it on for recruiters; investors see students whose parents switched it on for investors.</p>
        {overview.scouts.length ? (
          <ul className="space-y-3">
            {overview.scouts.map((s) => (
              <li key={s.id} className="panel space-y-2" data-testid="admin-scout">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="break-words"><strong className="text-lg">{s.company}</strong><span className="block text-sm text-soft">{s.kind === 'sponsor' ? 'Investor' : 'Recruiter'}: {s.person}, {s.email}</span></p>
                  <span className="verify-status" data-status={s.approved ? 'approved' : 'pending'}>{s.approved ? 'Approved' : 'Waiting'}</span>
                </div>
                {(s.website || s.registration) && (
                  <dl className="verify-facts">
                    <dt>Website</dt><dd className="break-words">{s.website || 'Not given'}</dd>
                    <dt>Registration</dt><dd>{s.registration || 'Not given'}</dd>
                    <dt>City</dt><dd>{s.city || 'Not given'}</dd>
                    <dt>About</dt><dd className="break-words">{s.about || 'Not given'}</dd>
                  </dl>
                )}
                <button type="button" className="btn btn-quiet" disabled={!s.approved && !overview.canApprove} onClick={() => void send({ action: 'scout', id: s.id, approved: !s.approved, code })}>{s.approved ? 'Remove access' : 'Approve'}</button>
              </li>
            ))}
          </ul>
        ) : <p className="text-soft">No company or investor has applied.</p>}
      </section>
    </div>
  );
}
