-- Classes 6 to 12. Run once in the Supabase SQL editor.
alter table public.students drop constraint if exists students_grade_check;
alter table public.students add constraint students_grade_check check (grade in ('prek', 'lkg', 'ukg', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12'));
