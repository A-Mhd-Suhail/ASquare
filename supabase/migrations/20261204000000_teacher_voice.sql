-- Each student chooses one of the teacher's three voices.
alter table public.students add column teacher_voice text check (teacher_voice in ('female_a', 'female_b', 'male_a'));
