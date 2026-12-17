/** Made-up students for the Talent Hub and Investors demos. Nothing is read from or sent to the server. */
import { DEMO_STUDENTS, certificateOf, daysAgo, levelNameOf, scoreOf } from '@/lib/demo-people';
import { type OrgKind, type ScoutView, type Talent } from '@/lib/talent';

export function demoScout(kind: OrgKind, now = new Date()): ScoutView {
  // A student whose demo parent has not switched this on is not shown, exactly like the real hub.
  const shown = DEMO_STUDENTS.filter((s) => (kind === 'sponsor' ? s.sponsorable : s.listed));
  const students: Talent[] = shown.map((s, i) => ({
    username: s.username, avatar: s.avatar, score: scoreOf(s), level: levelNameOf(s), skills: s.skills, streak: s.streak, lessons: s.lessons,
    certificates: s.certificates.map((_, n) => certificateOf(s, n, now)), projects: s.projects,
    // A few offers are already waiting, so the page does not start empty.
    interested: i === 1 || i === 4,
    ...(s.showPosts ? { posts: s.posts.map(([text, days]) => ({ text, at: daysAgo(days, now) })) } : {}),
    ...(s.school ? { schoolPosts: s.school[1].map(([text, days]) => ({ text, at: daysAgo(days, now) })) } : {}),
  })).sort((a, b) => b.score - a.score);
  return {
    me: {
      company: kind === 'sponsor' ? 'Demo Education Trust' : 'Demo Software Company', person: 'Demo Visitor', email: 'visitor@demo.example', approved: true, kind,
      roles: kind === 'recruiter'
        ? [
          { id: 'demo-role-1', title: 'Python intern (demo)', skills: ['Python', 'Maths'], minScore: 300 },
          { id: 'demo-role-2', title: 'Web design trainee (demo)', skills: ['Web design', 'JavaScript'], minScore: 250 },
          { id: 'demo-role-3', title: 'Robotics club helper (demo)', skills: ['Robotics', 'Science'], minScore: 200 },
        ]
        : [],
    },
    students,
  };
}
