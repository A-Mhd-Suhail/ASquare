import { subjectTint, subjectWash } from '@/lib/subject-tint';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { CURRICULUM } from '@/lib/curriculum';
import type { Profile, ProgressEntry } from '@/lib/storage/types';
import { formatWhen } from '@/lib/client/useLearningData';

export function ProgressSummary({ profile, progress }: { profile: Profile; progress: ProgressEntry[] }) {
  const sum = (key: 'completed' | 'checksAsked' | 'checksCorrect') => progress.reduce((total, p) => total + p[key], 0);
  const asked = sum('checksAsked');
  const correct = sum('checksCorrect');
  const stats = [
    ['Lessons completed', String(sum('completed'))],
    ['Topics explored', String(progress.filter((p) => p.explored > 0).length)],
    ['Practice questions right first time', asked ? `${correct} of ${asked}` : 'None yet'],
  ];
  const done = new Set(progress.filter((p) => p.completed > 0).map((p) => p.key));
  return (
    <div className="space-y-6">
      <dl className="grid gap-3 sm:grid-cols-3" data-testid="stats">
        {stats.map(([label, value]) => <div key={label} className="rounded-[var(--radius-card)] border-2 border-line bg-surface p-4"><dt className="text-soft">{label}</dt><dd className="font-display text-4xl font-bold">{value}</dd></div>)}
      </dl>
      <section className="rounded-[var(--radius-card)] border-2 border-line bg-surface p-5">
        <h2 className="text-xl font-bold">Curriculum progress</h2>
        <ul className="mt-3 space-y-3">
          {CURRICULUM[profile.grade].subjects.filter((s) => profile.subjects.includes(s.id)).map((s) => {
            const all = s.chapters.flatMap((c) => c.topics);
            const completed = all.filter((t) => done.has(t.id)).length;
            return (
              <li key={s.id}>
                <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 font-bold"><span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: subjectWash(s.id), color: subjectTint(s.id) }}><SubjectIcon id={s.id} className="h-6 w-6" /></span>{s.title}</span><span className="text-soft">{completed} of {all.length}</span></div>
                <progress className="mt-1 h-4 w-full" style={{ accentColor: subjectTint(s.id) }} max={all.length} value={completed} aria-label={`${s.title}: ${completed} of ${all.length} topics completed`} />
              </li>
            );
          })}
        </ul>
      </section>
      {progress.length > 0 && (
        <section className="overflow-x-auto rounded-[var(--radius-card)] border-2 border-line bg-surface p-5">
          <h2 className="text-xl font-bold">Topics explored</h2>
          <table className="mt-3 w-full min-w-[32rem] text-left">
            <thead><tr className="border-b border-line text-soft"><th className="py-2 font-normal">Topic</th><th className="font-normal">Started</th><th className="font-normal">Completed</th><th className="font-normal">Practice</th><th className="font-normal">Last time</th></tr></thead>
            <tbody>
              {progress.map((p) => (
                <tr key={p.key} className="border-b border-line/60"><td className="py-2 pr-3 font-bold">{p.title}</td><td>{p.explored}</td><td>{p.completed}</td><td>{p.checksAsked ? `${p.checksCorrect} of ${p.checksAsked}` : 'No questions'}</td><td>{formatWhen(p.lastAt)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
