'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SiteHeader } from '@/components/ui/SiteHeader';
import '../../institution/institution.css';

const WAITING = [
  { name: 'Demo Matriculation School', kind: 'Institution', detail: 'UDISE DEMO-1111, Demo City' },
  { name: 'Demo Software Company', kind: 'Recruiter', detail: 'CIN DEMO-2222, demo.example' },
  { name: 'Demo Education Trust', kind: 'Investor', detail: 'Trust number DEMO-3333, demo.example' },
];

/** A picture of the owner's Verify screen with made-up applications. It calls no server at all. */
export default function AdminDemo() {
  const [done, setDone] = useState<Record<string, string>>({});
  return (
    <>
      <SiteHeader plain title="Admin" />
      <main id="main" className="page space-y-5">
        <p className="inst-demo" data-testid="demo-bar"><strong>Demo.</strong> A sample only. These applications are made up, and these buttons change nothing on the site.</p>
        <h1 className="text-3xl font-bold">Waiting for your check</h1>
        <ul className="space-y-3">
          {WAITING.map((w) => (
            <li key={w.name} className="panel flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1"><p className="font-bold">{w.name}</p><p className="text-sm text-soft">{w.kind}. {w.detail}</p></div>
              {done[w.name] ? <span className="verify-status" data-status={done[w.name]}>{done[w.name]}</span> : (
                <>
                  <button type="button" className="btn btn-primary" aria-label={`Approve ${w.name}`} onClick={() => setDone({ ...done, [w.name]: 'approved' })}>Approve</button>
                  <button type="button" className="btn btn-quiet" aria-label={`Reject ${w.name}`} onClick={() => setDone({ ...done, [w.name]: 'rejected' })}>Reject</button>
                </>
              )}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-3"><Link href="/demo" className="btn btn-quiet">Other demos</Link></div>
      </main>
    </>
  );
}
