/**
 * Free-text matching, for recruiters, investors and Nebula Global. A person writes what they need in their own
 * words (never a fixed list of jobs). It is compared with what Nebula has recorded about students who agreed to be
 * seen. It is a transparent, rule-based ranking, not an AI judgement: every result carries the reasons and the
 * evidence from the student's own record, and a person must review it. It runs in the browser or the server.
 */
import type { Talent } from './talent';

const STOP = new Set(('a an and are as at be but by for from has have i in is it its of on or our so that the their them they this to want we who with will would need needs looking find student students ' +
  'someone anyone good great strong skilled knowledge experience able can able working work role job intern internship hire hiring please should must ').split(/\s+/).filter(Boolean));

/** Plain-language words mapped to the skills Nebula records. A starting point, never a limit: any other word still matches text directly. */
const RELATED: Record<string, string[]> = {
  coding: ['python', 'java', 'javascript', 'c', 'web design', 'robotics'], coder: ['python', 'java', 'javascript', 'c'], programmer: ['python', 'java', 'javascript', 'c'], programming: ['python', 'java', 'javascript', 'c'],
  developer: ['python', 'java', 'javascript', 'web design'], software: ['python', 'java', 'javascript', 'c'], web: ['web design', 'javascript'], website: ['web design', 'javascript'], app: ['java', 'javascript', 'python'],
  design: ['drawing', 'web design'], designer: ['drawing', 'web design'], art: ['drawing'], artist: ['drawing'], maths: ['maths'], math: ['maths'], mathematics: ['maths'], numbers: ['maths'], analyst: ['maths', 'python'], data: ['maths', 'python'],
  science: ['science'], research: ['science', 'maths'], engineering: ['robotics', 'maths', 'science'], engineer: ['robotics', 'maths', 'science'], robot: ['robotics'], robots: ['robotics'],
  speaker: ['public speaking'], speaking: ['public speaking'], presenter: ['public speaking'], communication: ['public speaking', 'english'], writer: ['english'], writing: ['english'], english: ['english'],
  music: ['music'], singer: ['music'], sport: ['sports'], sports: ['sports'], athlete: ['sports'], chess: ['chess'], strategy: ['chess'], tamil: ['tamil'], telugu: ['telugu'],
};

export const words = (text: string): string[] => [...new Set(text.toLowerCase().replace(/[^a-z0-9+#\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)))];

export interface Match { username: string; score: number; reasons: string[]; evidence: string[] }

const has = (haystack: string, word: string) => new RegExp(`(^|[^a-z0-9])${word.replace(/[+#]/g, '\\$&')}([^a-z0-9]|$)`).test(haystack);

/** Ranks consenting students for one written requirement. A student with no overlap is left out, never given a made-up score. */
export function matchRequirement(requirement: string, students: Talent[]): Match[] {
  const asked = words(requirement);
  if (!asked.length) return [];
  const results: Match[] = [];
  for (const s of students) {
    const reasons: string[] = [];
    const evidence: string[] = [];
    let points = 0;
    const skills = s.skills.map((x) => x.toLowerCase());
    const seen = new Set<string>();
    for (const w of asked) {
      for (const skill of skills) {
        if (seen.has(skill)) continue;
        if (has(skill, w) || (RELATED[w] ?? []).includes(skill)) { seen.add(skill); points += 20; reasons.push(`Lists the skill ${skill} (you asked for “${w}”).`); evidence.push(`Skill: ${skill}`); }
      }
    }
    for (const c of s.certificates) {
      const t = c.title.toLowerCase();
      const hit = asked.find((w) => has(t, w) || (RELATED[w] ?? []).some((r) => has(t, r)));
      if (hit) { points += 25; reasons.push(`Passed the ${c.title} exam, marked by Nebula (${c.right} of ${c.total}).`); evidence.push(`Certificate ${c.id}: ${c.title}, ${c.right} of ${c.total}`); }
    }
    for (const p of s.projects) {
      const t = `${p.title} ${p.about} ${p.language}`.toLowerCase();
      const hit = asked.filter((w) => has(t, w) || (RELATED[w] ?? []).some((r) => has(t, r)));
      if (hit.length) { points += 15 + 5 * Math.min(2, hit.length - 1); reasons.push(`Shared a project, “${p.title}” (${p.language}).`); evidence.push(`Project: ${p.title}`); }
    }
    for (const post of s.posts ?? []) {
      const t = post.text.toLowerCase();
      if (asked.some((w) => has(t, w))) { points += 5; reasons.push('Wrote a post about this.'); evidence.push(`Post: ${post.text.slice(0, 80)}`); break; }
    }
    if (points === 0) continue;
    // The Nebula Score and streak only break ties: they show effort, not fit.
    const bonus = Math.min(10, Math.round(s.score / 40)) + Math.min(5, Math.floor(s.streak / 10));
    results.push({ username: s.username, score: Math.min(100, points + bonus), reasons: reasons.slice(0, 5), evidence: evidence.slice(0, 5) });
  }
  return results.sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
}

/* ------------------------------------------------------------ Nebula Global: students who share my interests */

export interface Seeker { username: string; skills: string[]; goals: string; interests: string[]; projects: string[]; open: boolean }
export interface Peer extends Seeker { id?: string }
export interface Connection { username: string; score: number; shared: string[]; reasons: string[] }

/** Matches on interests, skills, goals and projects. Students who are not open to collaboration are never offered. */
export function matchPeers(me: Seeker, others: Peer[], blocked: string[] = [], friends: string[] = []): Connection[] {
  const mine = new Set([...me.skills, ...me.interests].map((x) => x.toLowerCase()));
  const goal = new Set(words(me.goals));
  const out: Connection[] = [];
  for (const o of others) {
    const key = o.username.toLowerCase();
    if (!o.open || key === me.username.toLowerCase() || blocked.map((b) => b.toLowerCase()).includes(key) || friends.map((f) => f.toLowerCase()).includes(key)) continue;
    const shared = [...new Set([...o.skills, ...o.interests].filter((x) => mine.has(x.toLowerCase())).map((x) => x.toLowerCase()))];
    const theirGoal = words(o.goals).filter((w) => goal.has(w));
    const projectWords = new Set(me.projects.flatMap(words));
    const sameProject = o.projects.flatMap(words).filter((w) => projectWords.has(w));
    const reasons: string[] = [];
    if (shared.length) reasons.push(`You both like ${shared.slice(0, 3).join(', ')}.`);
    if (theirGoal.length) reasons.push(`Similar goals: ${[...new Set(theirGoal)].slice(0, 3).join(', ')}.`);
    if (sameProject.length) reasons.push(`Both worked on ${[...new Set(sameProject)].slice(0, 2).join(' and ')}.`);
    const score = shared.length * 20 + new Set(theirGoal).size * 10 + Math.min(2, new Set(sameProject).size) * 10;
    if (score > 0) out.push({ username: o.username, score: Math.min(100, score), shared, reasons });
  }
  return out.sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
}
