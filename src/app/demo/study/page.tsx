import Link from 'next/link';
import { SiteHeader } from '@/components/ui/SiteHeader';
import '../../institution/institution.css';

export const metadata = { title: 'My Study Room demo' };

const LESSONS = [['Mathematics', 'Linear equations in one variable', 'Next'], ['Science', 'Cell structure and functions', 'Half done'], ['English', 'Tenses', 'Done']];
const TESTS = [['Mathematics test', '5 of 6 right', 'Practise: moving a number across the equals sign.'], ['Science test', '8 of 10 right', 'Practise: parts of a plant cell.']];

/** A fixed sample of the study room. It reads and saves nothing, so a child's real learning is never touched. */
export default function StudyDemo() {
  return (
    <>
      <SiteHeader plain title="My Study Room" />
      <main id="main" className="page space-y-6">
        <p className="inst-demo" data-testid="demo-bar"><strong>Demo.</strong> A sample screen with a made-up student. Your own lessons are not shown or changed.</p>
        <h1 className="text-3xl font-bold">Demo Kavin’s study room, Class 8</h1>
        <div className="inst-stats">
          {[['12', 'Day streak'], ['48', 'Lessons done'], ['640', 'Nebula Score'], ['2', 'Certificates']].map(([n, label]) => <div key={label} className="inst-stat"><strong className="tnum">{n}</strong><span>{label}</span></div>)}
        </div>
        <section aria-labelledby="lessons" className="panel space-y-2">
          <h2 id="lessons" className="text-xl font-bold">My lessons</h2>
          <ul className="divide-y divide-line">{LESSONS.map(([subject, title, state]) => <li key={title} className="flex flex-wrap justify-between gap-2 py-3"><span><strong>{subject}</strong>: {title}</span><span className="inst-badge">{state}</span></li>)}</ul>
        </section>
        <section aria-labelledby="tests" className="panel space-y-2">
          <h2 id="tests" className="text-xl font-bold">Test reports</h2>
          <ul className="divide-y divide-line">{TESTS.map(([title, score, next]) => <li key={title} className="py-3"><strong>{title}: {score}</strong><span className="block text-soft">{next}</span></li>)}</ul>
        </section>
        <div className="flex flex-wrap gap-3">
          <Link href="/dashboard" className="btn btn-primary">Open my real study room</Link>
          <Link href="/watch" className="btn btn-quiet">Watch videos</Link>
          <Link href="/demo" className="btn btn-quiet">Other demos</Link>
        </div>
      </main>
    </>
  );
}
