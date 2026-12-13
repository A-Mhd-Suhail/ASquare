'use client';

import { useEffect, useState } from 'react';
import type { SentReport } from '@/lib/server/reports';

/** For the person running the app: the AI answers that users reported. */
export function ReportsInbox() {
  const [reports, setReports] = useState<SentReport[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void fetch('/api/report', { cache: 'no-store' })
      .then(async (r) => (r.ok ? setReports(((await r.json()) as { reports: SentReport[] }).reports) : setFailed(true)))
      .catch(() => setFailed(true));
  }, []);
  return (
    <section className="panel space-y-3" data-testid="report-inbox">
      <h2 className="text-xl font-bold">Answers reported by users</h2>
      {failed ? <p>The reports could not be loaded.</p> : !reports ? <p role="status">Loading…</p> : reports.length === 0 ? <p className="text-soft">Nothing has been reported.</p> : (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={r.id} className="rounded-xl bg-paper p-3">
              <p className="font-bold">{r.title}</p>
              <p className="text-sm text-soft">{new Date(r.at).toLocaleString('en-IN')}. Asked: {r.question}</p>
              <p className="mt-1">{r.answer}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
