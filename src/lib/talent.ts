/**
 * Nebula Talent Hub and Sponsors: where verified recruiters and sponsors see what students have built.
 * Because these are adults looking at children's work: a student is listed only after their parent switches
 * it on (separately for recruiters and for sponsors), an organisation sees nothing until the site owner has
 * checked its details and approved it, they see posts only when the student and a parent switch that on,
 * never chats or friends, and they cannot write to a student. Their offer goes to the parent, who decides. Shared by the server and the screens.
 */
import type { Certificate, Project } from './club';

export const INTERESTS = { internship: 'Internship', scholarship: 'Scholarship', competition: 'Competition or hackathon', mentorship: 'Mentorship' } as const;
export const SUPPORT = { fees: 'Course or school fees', device: 'Laptop or study device', scholarship: 'Scholarship', mentorship: 'Mentorship' } as const;
export type InterestKind = keyof typeof INTERESTS | keyof typeof SUPPORT;
export type OrgKind = 'recruiter' | 'sponsor';
export const ORG = {
  recruiter: { title: 'Nebula Talent Hub', who: 'recruiter', offers: INTERESTS, path: '/talent' },
  sponsor: { title: 'Nebula Investors', who: 'investor', offers: SUPPORT, path: '/sponsor' },
} as const;
export const offerName = (kind: InterestKind) => (INTERESTS as Record<string, string>)[kind] ?? (SUPPORT as Record<string, string>)[kind] ?? kind;

export interface Interest { id: string; kind: InterestKind; company: string; person: string; email: string; message: string; at: string; from?: OrgKind }
/** A job, internship or support a recruiter wants filled, used to rank students by skills and score. */
export interface Role { id: string; title: string; skills: string[]; minScore: number }
/** A post a student has chosen to show. Never anyone else’s. */
export interface TalentPost { text: string; at: string }
/** Where a student’s own school posts are read from, once they and a parent switch it on. */
export interface SchoolLink { code: string; id: string; name: string; institution: string }
export interface Talent { posts?: TalentPost[]; schoolPosts?: TalentPost[]; username: string; avatar: string; score: number; level: string; skills: string[]; streak: number; lessons: number; certificates: Certificate[]; projects: Project[]; interested: boolean }
export interface ScoutView { me: { company: string; person: string; email: string; approved: boolean; kind: OrgKind; roles: Role[] }; students: Talent[] }
export interface GuardianView { listed: boolean; sponsorable: boolean; interests: Interest[] }
/** What an organisation tells us so the site owner can check it is real before it sees any student. */
export interface OrgDetails { website: string; registration: string; city: string; about: string }
export interface ScoutAccount extends OrgDetails { id: string; company: string; person: string; email: string; at: string; approved: boolean; kind: OrgKind }

/** How well a student fits a role: skills they share with it, then the Nebula Score. */
export function roleFit(role: Role, student: Pick<Talent, 'skills' | 'score'>) {
  const shared = role.skills.filter((s) => student.skills.includes(s)).length;
  return { shared, ready: student.score >= role.minScore && (role.skills.length === 0 || shared > 0) };
}
