/**
 * Nebula Talent Hub: where recruiters see what students have built. Because these are adults looking at
 * children's work: a student is listed only after their parent switches it on, a recruiter sees nothing
 * until the site owner approves them, they never see posts, chats or friends, and they cannot write to a
 * student. Their interest goes to the parent, who decides. Shared by the server and the screens.
 */
import type { Certificate, Project } from './club';

export const INTERESTS = { internship: 'Internship', scholarship: 'Scholarship', competition: 'Competition or hackathon', mentorship: 'Mentorship' } as const;
export type InterestKind = keyof typeof INTERESTS;
export interface Interest { id: string; kind: InterestKind; company: string; person: string; email: string; message: string; at: string }
export interface Talent { username: string; avatar: string; score: number; level: string; skills: string[]; streak: number; lessons: number; certificates: Certificate[]; projects: Project[]; interested: boolean }
export interface ScoutView { me: { company: string; person: string; email: string; approved: boolean }; students: Talent[] }
export interface GuardianView { listed: boolean; interests: Interest[] }
export interface ScoutAccount { id: string; company: string; person: string; email: string; at: string; approved: boolean }
