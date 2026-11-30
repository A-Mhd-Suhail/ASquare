import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CURRICULUM, SOURCES } from '@/lib/curriculum';
import { GRADE_IDS, GRADES } from '@/lib/grades';

const q = (value: string) => `'${value.replace(/'/g, "''")}'`;

function seed(): string {
  const out = ['-- Generated from src/lib/curriculum by `npm run db:seed:generate`. Do not edit by hand.', 'begin;',
    `insert into public.curricula (id, title, note) values ('cbse-ncert', 'CBSE and NCERT baseline', 'Organised around NCF and NCERT learning outcomes. Not board approved; state boards not covered.') on conflict (id) do update set title = excluded.title, note = excluded.note;`];
  const insert = (table: string, columns: string[], values: string[]) =>
    out.push(`insert into public.${table} (${columns.join(', ')}) values (${values.join(', ')}) on conflict (id) do update set ${columns.slice(1).map((c) => `${c} = excluded.${c}`).join(', ')};`);
  for (const s of SOURCES) insert('curriculum_sources', ['id', 'title', 'publisher', 'url'], [q(s.id), q(s.title), q(s.publisher), q(s.url)]);
  GRADE_IDS.forEach((g, gi) => {
    insert('grades', ['id', 'curriculum_id', 'label', 'stage', 'sort'], [q(g), q('cbse-ncert'), q(GRADES[g].label), q(GRADES[g].stage), String(gi)]);
    CURRICULUM[g].subjects.forEach((subject, si) => {
      const subjectId = `${g}.${subject.id}`;
      insert('subjects', ['id', 'grade_id', 'subject_key', 'title', 'sort'], [q(subjectId), q(g), q(subject.id), q(subject.title), String(si)]);
      subject.chapters.forEach((chapter, ci) => {
        insert('chapters', ['id', 'subject_id', 'title', 'sort'], [q(chapter.id), q(subjectId), q(chapter.title), String(ci)]);
        chapter.topics.forEach((t, ti) => insert('topics', ['id', 'chapter_id', 'title', 'teaching_request', 'learning_goals', 'sort'], [q(t.id), q(chapter.id), q(t.title), q(t.prompt), `array[${t.goals.map(q).join(', ')}]`, String(ti)]));
      });
    });
  });
  out.push('commit;', '');
  return out.join('\n');
}

describe('database seed', () => {
  it('matches the curriculum in the code', async () => {
    const file = path.resolve(import.meta.dirname, '../../supabase/seed.sql');
    if (process.env.UPDATE_SEED) await writeFile(file, seed());
    expect(await readFile(file, 'utf8')).toBe(seed());
  });
});
