/** Made-up students for the Talent Hub and Sponsors demos. Nothing is read from or sent to the server. */
import { type OrgKind, type ScoutView, type Talent } from '@/lib/talent';

const student = (username: string, avatar: string, score: number, level: string, skills: string[], streak: number, lessons: number, more: Partial<Talent> = {}): Talent =>
  ({ username, avatar, score, level, skills, streak, lessons, certificates: [], projects: [], interested: false, ...more });
const certificate = (n: number, title: string, right: number) => ({ id: `DEMO-CERT-${n}`, course: 'python' as const, title, right, total: 10, at: '2026-12-01T00:00:00Z' });

export function demoScout(kind: OrgKind): ScoutView {
  return {
    me: { company: kind === 'sponsor' ? 'Demo Education Trust' : 'Demo Software Company', person: 'Demo Visitor', email: 'visitor@demo.example', approved: true, kind, roles: kind === 'recruiter' ? [{ id: 'demo-role', title: 'Python intern (demo)', skills: ['Python', 'Maths'], minScore: 300 }] : [] },
    students: [
      student('demo_kavin', '🦊', 640, 'Builder', ['Python', 'Maths', 'Robotics'], 21, 48, { certificates: [certificate(1, 'Python basics', 9)], posts: [{ text: 'Finished my first Python project today.', at: '2026-12-10T10:00:00Z' }], schoolPosts: [{ text: 'I explained fractions to my class at the maths club.', at: '2026-12-08T10:00:00Z' }], projects: [{ title: 'Marks calculator', about: 'Adds marks and shows the average.', language: 'Python', code: 'marks = [42, 45, 36]\nprint(sum(marks) / len(marks))' }] }),
      student('demo_nila', '🐼', 512, 'Learner', ['Web design', 'English', 'Drawing'], 12, 33, { certificates: [certificate(2, 'Web pages', 8)] }),
      student('demo_arjun', '🐯', 280, 'Starter', ['Science', 'Tamil'], 5, 14),
    ],
  };
}
