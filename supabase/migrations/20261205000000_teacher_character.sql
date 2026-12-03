-- Each student chooses one of five cartoon teachers. Empty for students set up before this,
-- who are asked to choose once; the app shows PIP until they do. Row access is unchanged:
-- the existing "own children" policies on public.students already cover this column.
alter table public.students add column teacher_character text check (teacher_character in ('pip', 'momo', 'astra', 'fern', 'cosmo'));
