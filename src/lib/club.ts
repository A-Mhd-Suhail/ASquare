/**
 * Nebula Network: the student network (profiles, connections, posts, projects, chat, certificates and the
 * Nebula Score). Because children use it: people are found only by exact username, nothing is seen until both
 * agree to connect, every typed word is checked for contact details and unkind words, anything can be
 * reported or the person blocked, and there are no photos. Shared by the server and the screen.
 */
import type { CourseId } from './courses';

export const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🦄', '🐙', '🦉', '🐬', '🦋', '🚀'] as const;

export const SKILLS = ['Maths', 'Science', 'English', 'Tamil', 'Telugu', 'Social science', 'Python', 'Java', 'JavaScript', 'C', 'Web design', 'Robotics', 'Drawing', 'Public speaking', 'Chess', 'Music', 'Sports'] as const;
export const MOST_SKILLS = 8;
export const TEXT_LIMITS = { post: 500, comment: 200, message: 300 } as const;

export const PROJECT_LANGUAGES = ['Python', 'Java', 'JavaScript', 'C', 'C++', 'HTML and CSS', 'Scratch', 'Science model', 'Maths', 'Other'] as const;
export const PROJECT_LIMITS = { title: 60, about: 400, code: 8000, kept: 20 } as const;

export const EXAM_QUESTIONS = 10;
export const EXAM_PASS = 8;

export const USERNAME = /^[A-Za-z][A-Za-z0-9_]{2,19}$/;
export const USERNAME_RULE = '3 to 20 letters, numbers or _, starting with a letter. Do not use your full name or phone number.';

export interface Earned { streak: number; lessons: number; certificates: number; projects: number; cheers: number }
/** What counts towards the Nebula Score, with the most of each that is counted. */
export const SCORE_RULES: { key: keyof Earned; label: string; each: number; most: number }[] = [
  { key: 'certificates', label: 'Course certificates', each: 200, most: 12 },
  { key: 'lessons', label: 'Lessons completed', each: 5, most: 200 },
  { key: 'projects', label: 'Projects shared', each: 30, most: 10 },
  { key: 'streak', label: 'Days in your streak', each: 10, most: 100 },
  { key: 'cheers', label: 'Likes from friends', each: 5, most: 100 },
];
export const nebulaScore = (e: Earned) => SCORE_RULES.reduce((sum, r) => sum + Math.max(0, Math.min(r.most, Math.floor(e[r.key]) || 0)) * r.each, 0);
const LEVELS = [{ from: 0, name: 'Starter' }, { from: 200, name: 'Explorer' }, { from: 600, name: 'Builder' }, { from: 1200, name: 'Scholar' }, { from: 2500, name: 'Star' }];
export function levelOf(score: number) {
  const i = LEVELS.findLastIndex((l) => score >= l.from);
  const next = LEVELS[i + 1];
  return { name: LEVELS[i].name, next: next?.name, toNext: next ? next.from - score : 0, part: next ? (score - LEVELS[i].from) / (next.from - LEVELS[i].from) : 1 };
}

export interface Certificate { id: string; course: CourseId; title: string; right: number; total: number; at: string }
export interface Project { title: string; about: string; language: string; code: string }
export interface Comment { id: string; by: string; avatar: string; text: string; at: string; mine: boolean }
export type PostKind = 'thought' | 'lesson' | 'streak' | 'certificate' | 'project';
export interface FeedItem {
  id: string; by: string; avatar: string; at: string; kind: PostKind; text: string; project?: Project;
  likes: number; liked: boolean; comments: Comment[]; mine: boolean;
}
export interface Friend { username: string; avatar: string; score: number; skills: string[]; certificates: string[]; streak: number }
export interface Person { username: string; avatar: string }
export type NoteKind = 'request' | 'accepted' | 'like' | 'comment' | 'message';
export interface Note { id: string; kind: NoteKind; by: string; avatar: string; at: string; unread: boolean }
export interface ClubView {
  me: { username: string; avatar: string; skills: string[]; score: number; earned: Earned; certificates: Certificate[]; canChat: boolean; listed: boolean; sharing: { listed: boolean; sponsorable: boolean; posts: boolean; school: string | null } };
  friends: Friend[];
  requests: Person[];
  sent: string[];
  blocked: string[];
  feed: FeedItem[];
  notes: Note[];
}
export interface Message { id: string; mine: boolean; text: string; at: string }
export interface Exam { token: string; title: string; questions: { question: string; choices: string[] }[] }
export interface ExamResult { passed: boolean; right: number; total: number; certificate?: Certificate }
