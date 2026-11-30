import Link from 'next/link';
import { formatWhen } from '@/lib/client/useLearningData';
import type { SessionSummary } from '@/lib/storage/types';

export function SessionList({ sessions }: { sessions: SessionSummary[] }) {
  return (
    <ul className="divide-y divide-line">
      {sessions.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
          <div className="min-w-0 flex-1">
            <p className="font-bold">{s.title}</p>
            <p className="text-sm text-soft">{formatWhen(s.updatedAt)}, {s.status === 'completed' ? 'completed' : 'not finished'}{s.questions ? `, ${s.questions} ${s.questions === 1 ? 'question' : 'questions'} asked` : ''}</p>
          </div>
          <Link href={`/classroom?session=${s.id}`} className="btn btn-quiet">{s.status === 'completed' ? 'Open' : 'Continue'}</Link>
        </li>
      ))}
    </ul>
  );
}
