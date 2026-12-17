/** What a logged-in person can ask the institution to do. Used by the real route and by the demo. */
import { z } from 'zod';
import { SchoolError, type Institutions, type Session } from './institution';
import { DOCUMENTS, KINDS, POST_KINDS, type InstitutionKind, type PostKind } from '../institution';

const short = z.string().max(120);
const id = z.string().max(64);
const date = z.string().max(10);
const words = z.string().max(5000);
export const Body = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('register'), name: short, kind: z.enum(Object.keys(KINDS) as [InstitutionKind, ...InstitutionKind[]]), city: short, board: short, registration: short,
    contactName: short, email: short, phone: z.string().max(30), documents: z.array(z.enum(DOCUMENTS)).max(DOCUMENTS.length), password: z.string().min(1).max(200), agree: z.literal(true),
  }),
  z.object({ action: z.literal('login'), institution: z.string().max(20), id: z.string().max(12), password: z.string().min(1).max(200), parent: z.boolean().default(false) }),
  z.object({ action: z.literal('logout') }),
  z.object({ action: z.literal('password'), old: z.string().max(200), next: z.string().max(200) }),
  z.object({ action: z.literal('add-person'), role: z.enum(['hm', 'teacher', 'student']), name: short, className: z.string().max(20).optional(), subjects: z.array(z.string().max(60)).max(8).optional() }),
  z.object({ action: z.literal('reset-password'), id }),
  z.object({ action: z.literal('remove-person'), id }),
  z.object({ action: z.literal('term'), termStart: date }),
  z.object({ action: z.literal('syllabus'), className: z.string().max(20), subject: short, topics: z.array(z.string().max(200)).max(200) }),
  z.object({ action: z.literal('add-period'), day: z.number().int(), start: z.string().max(5), end: z.string().max(5), className: z.string().max(20), subject: short, teacherId: id }),
  z.object({ action: z.literal('remove-period'), id }),
  z.object({ action: z.literal('plan'), date, periodId: id, topic: z.string().max(200) }),
  z.object({ action: z.literal('note'), date, className: z.string().max(20), subject: short, title: z.string().max(200), text: words }),
  z.object({ action: z.literal('attendance'), date, className: z.string().max(20), absent: z.array(id).max(500) }),
  z.object({ action: z.literal('praise'), date, className: z.string().max(20), students: z.array(id).max(500) }),
  z.object({ action: z.literal('doubt'), to: id, text: z.string().max(1000) }),
  z.object({ action: z.literal('answer'), id, text: words }),
  z.object({ action: z.literal('post'), kind: z.enum(Object.keys(POST_KINDS) as [PostKind, ...PostKind[]]), text: z.string().max(1000) }),
  z.object({ action: z.literal('remove-post'), id }),
  z.object({ action: z.literal('like'), id }),
  z.object({ action: z.literal('comment'), id, text: z.string().max(400) }),
  z.object({ action: z.literal('remove-comment'), id, comment: id }),
  z.object({ action: z.literal('follow'), to: z.string().max(12), on: z.boolean() }),
  z.object({ action: z.literal('homework'), className: z.string().max(16), subject: z.string().max(40), text: z.string().max(1200), due: z.string().max(10) }),
  z.object({ action: z.literal('submit-homework'), id, text: z.string().max(2000) }),
  z.object({ action: z.literal('remove-homework'), id }),
  z.object({ action: z.literal('mark'), studentId: id, subject: short, title: short, score: z.number(), outOf: z.number(), remark: z.string().max(400), date }),
  z.object({ action: z.literal('monitor'), enabled: z.boolean(), agree: z.boolean().default(false) }),
  z.object({ action: z.literal('parent-consent'), granted: z.boolean(), agree: z.boolean().default(false) }),
  z.object({ action: z.literal('class-report'), date, periodId: id, minutes: z.number(), presentMinutes: z.number(), awayMinutes: z.number().optional(), boardText: words, notice: z.literal(true) }),
  z.object({ action: z.literal('quiz'), className: z.string().max(20), subject: short, question: z.string().max(400), choices: z.array(z.string().max(120)).min(2).max(4), correct: z.number().int() }).strict(),
  z.object({ action: z.literal('close-quiz'), id }),
  z.object({ action: z.literal('answer-quiz'), id, choice: z.number().int() }),
  z.object({ action: z.literal('scoring'), taking: z.number().int(), correct: z.number().int() }),
  z.object({ action: z.literal('observation'), date, className: z.string().max(20), subject: short, kind: z.enum(['exam', 'class']), minutes: z.number().int(), alerts: z.array(z.object({ minute: z.number(), note: z.string().max(200) })).max(20) }).strict(),
  z.object({ action: z.literal('review-observation'), id, decision: z.enum(['no_concern', 'follow_up', 'dismissed']), note: z.string().max(400) }),
  z.object({ action: z.literal('add-bubble'), name: z.string().max(60), studentId: id }).strict(),
  z.object({ action: z.literal('remove-bubble'), id: z.string().max(40) }).strict(),
  z.object({ action: z.literal('log-view'), target: z.enum(['reports', 'observations', 'audit']) }),
  z.object({ action: z.literal('set-class'), studentId: id, className: z.string().max(20) }).strict(),
  // Preferences only. There is deliberately no class field here, and .strict() refuses one.
  z.object({
    action: z.literal('learning'), style: z.enum(['animation', 'writing', 'audio']), subjects: z.array(z.string().max(60)).max(12), extraLevels: z.array(z.string().max(8)).max(12), topics: z.array(z.string().max(60)).max(40),
  }).strict(),
  z.object({ action: z.literal('assistant'), question: z.string().max(600), today: date }),
]);

export type Action = z.infer<typeof Body>;

/** Does one action for someone already logged in, and gives back what the screen needs. */
export async function act(site: Institutions, me: Session, body: Action): Promise<unknown> {
  switch (body.action) {
    case 'password': await site.changePassword(me, body.old, body.next); break;
    case 'add-person': return site.addPerson(me, body);
    case 'reset-password': return site.resetPassword(me, body.id);
    case 'remove-person': await site.removePerson(me, body.id); break;
    case 'term': await site.setTerm(me, body.termStart); break;
    case 'syllabus': await site.setSyllabus(me, body); break;
    case 'add-period': await site.addPeriod(me, body); break;
    case 'remove-period': await site.removePeriod(me, body.id); break;
    case 'plan': await site.planTopic(me, body.date, body.periodId, body.topic); break;
    case 'note': await site.addNote(me, body); break;
    case 'attendance': await site.markAttendance(me, body); break;
    case 'praise': await site.praise(me, body); break;
    case 'doubt': await site.askDoubt(me, body.to, body.text); break;
    case 'answer': await site.answerDoubt(me, body.id, body.text); break;
    case 'mark': await site.addMark(me, body); break;
    case 'post': await site.addPost(me, body.kind, body.text); break;
    case 'remove-post': await site.removePost(me, body.id); break;
    case 'like': await site.likePost(me, body.id); break;
    case 'comment': await site.addComment(me, body.id, body.text); break;
    case 'remove-comment': await site.removeComment(me, body.id, body.comment); break;
    case 'follow': await site.follow(me, body.to, body.on); break;
    case 'homework': await site.addHomework(me, body); break;
    case 'submit-homework': await site.submitHomework(me, body.id, body.text); break;
    case 'remove-homework': await site.removeHomework(me, body.id); break;
    case 'monitor':
      if (body.enabled && !body.agree) throw new SchoolError('Read the notice and tick that you agree first.');
      await site.setMonitor(me, body.enabled); break;
    case 'parent-consent':
      if (body.granted && !body.agree) throw new SchoolError('Read the notice and tick that you agree first.');
      await site.setParentConsent(me, body.granted); break;
    case 'class-report': return site.classReport(me, body);
    case 'quiz': return site.addQuiz(me, body);
    case 'close-quiz': await site.closeQuiz(me, body.id); break;
    case 'answer-quiz': return site.answerQuiz(me, body.id, body.choice);
    case 'scoring': await site.setScoring(me, body); break;
    case 'observation': return site.addObservation(me, body);
    case 'review-observation': await site.reviewObservation(me, body.id, body.decision, body.note); break;
    case 'add-bubble': return site.addBubble(me, body.name, body.studentId);
    case 'remove-bubble': await site.removeBubble(me, body.id); break;
    case 'log-view': await site.logView(me, body.target); break;
    case 'set-class': await site.setClass(me, body.studentId, body.className); break;
    case 'learning': await site.setLearning(me, body); break;
    case 'assistant': return site.assistant(me, body.question, body.today);
    default: throw new SchoolError('That cannot be done here.');
  }
  return { ok: true };
}
