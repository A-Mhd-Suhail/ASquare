import { GRADE_IDS, GRADES, type GradeId } from '../grades';
import { CURRICULUM_DATA } from './data';
import type { GradeCurriculum, Subject, SubjectId, Topic } from './types';

export * from './types';
export { SOURCES } from './sources';

export const SUBJECT_TITLES: Record<SubjectId, string> = {
  literacy: 'Early literacy',
  english: 'English',
  maths: 'Mathematics',
  evs: 'World around us (EVS and science)',
  science: 'Science',
  social: 'Social science',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  computer: 'Computer science',
  accountancy: 'Accountancy',
  business: 'Business studies',
  economics: 'Economics',
};

export const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function build(grade: GradeId): GradeCurriculum {
  const subjects = new Map<SubjectId, Subject>();
  for (const [subjectId, chapterTitle, lines] of CURRICULUM_DATA[grade]) {
    let subject = subjects.get(subjectId);
    if (!subject) { subject = { id: subjectId, title: SUBJECT_TITLES[subjectId], chapters: [] }; subjects.set(subjectId, subject); }
    const chapterId = `${grade}.${subjectId}.${slug(chapterTitle)}`;
    subject.chapters.push({
      id: chapterId,
      title: chapterTitle,
      topics: lines.map((line): Topic => {
        const [title, prompt, goals] = line.split('|').map((part) => part.trim());
        return { id: `${chapterId}.${slug(title)}`, title, grade, subject: subjectId, chapterId, chapter: chapterTitle, prompt, goals: goals.split(';').map((g) => g.trim()) };
      }),
    });
  }
  const sourceIds = GRADES[grade].stage === 'foundational' ? ['ncf-fs', 'lo-fs'] : ['ncf-se', 'lo-elementary'];
  if (!['prek', 'lkg', 'ukg'].includes(grade)) sourceIds.push('ncert-books');
  return { grade, sourceIds, subjects: [...subjects.values()] };
}

export const CURRICULUM: Record<GradeId, GradeCurriculum> = Object.fromEntries(GRADE_IDS.map((g) => [g, build(g)])) as Record<GradeId, GradeCurriculum>;

export const ALL_TOPICS: Topic[] = GRADE_IDS.flatMap((g) => CURRICULUM[g].subjects.flatMap((s) => s.chapters.flatMap((c) => c.topics)));

const BY_ID = new Map(ALL_TOPICS.map((t) => [t.id, t]));

export function findTopic(id: string): Topic | undefined { return BY_ID.get(id); }

export function topicsFor(grade: GradeId, subjects?: SubjectId[]): Topic[] {
  return ALL_TOPICS.filter((t) => t.grade === grade && (!subjects?.length || subjects.includes(t.subject)));
}
