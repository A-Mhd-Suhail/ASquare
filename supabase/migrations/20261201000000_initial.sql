-- AI Visual Teacher: initial schema for Supabase PostgreSQL.
-- Guardians sign in with Supabase Auth. Children never have their own login.

-- ─────────────────────────── curriculum (public reference data) ───────────────

create table public.curricula (
  id text primary key,
  title text not null,
  note text
);

create table public.curriculum_sources (
  id text primary key,
  title text not null,
  publisher text not null,
  url text not null
);

create table public.grades (
  id text primary key,
  curriculum_id text not null references public.curricula (id),
  label text not null,
  stage text not null,
  sort integer not null
);

create table public.subjects (
  id text primary key,
  grade_id text not null references public.grades (id) on delete cascade,
  subject_key text not null,
  title text not null,
  sort integer not null
);

create table public.chapters (
  id text primary key,
  subject_id text not null references public.subjects (id) on delete cascade,
  title text not null,
  sort integer not null
);

create table public.topics (
  id text primary key,
  chapter_id text not null references public.chapters (id) on delete cascade,
  title text not null,
  teaching_request text not null,
  learning_goals text[] not null,
  sort integer not null
);

-- ─────────────────────────── families and learners ────────────────────────────

create table public.guardians (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.students (
  id uuid primary key,
  guardian_id uuid not null default auth.uid() references public.guardians (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 24),
  grade text not null check (grade in ('prek', 'lkg', 'ukg', 'c1', 'c2', 'c3', 'c4', 'c5')),
  language text not null default 'en' check (language in ('en')),
  curriculum text not null default 'cbse-ncert',
  subjects text[] not null default '{}',
  avatar text not null default '' check (char_length(avatar) <= 16),
  voice_input boolean not null default false,
  created_at timestamptz not null default now()
);
create index students_guardian_idx on public.students (guardian_id);

-- A guardian row appears the first time a signed-in parent adds a child.
create function public.ensure_guardian() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.guardian_id is not distinct from auth.uid() and new.guardian_id is not null then
    insert into public.guardians (id) values (new.guardian_id) on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
create trigger students_ensure_guardian before insert on public.students
  for each row execute function public.ensure_guardian();

-- ─────────────────────────── learning records ─────────────────────────────────

create table public.teaching_sessions (
  id uuid primary key,
  student_id uuid not null references public.students (id) on delete cascade,
  title text not null check (char_length(title) <= 160),
  request text not null check (char_length(request) <= 500),
  topic_ref text,
  grade text not null,
  status text not null check (status in ('in-progress', 'completed')),
  question_count integer not null default 0 check (question_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets child tables prove a row belongs to both this session and this student.
  unique (id, student_id)
);
create index teaching_sessions_student_idx on public.teaching_sessions (student_id, updated_at desc);

create table public.animation_state (
  session_id uuid primary key,
  student_id uuid not null,
  snapshot jsonb not null check (pg_column_size(snapshot) < 1048576),
  updated_at timestamptz not null default now(),
  foreign key (session_id, student_id) references public.teaching_sessions (id, student_id) on delete cascade
);

create table public.student_questions (
  session_id uuid not null,
  student_id uuid not null,
  track_ref text not null,
  kind text not null check (kind in ('lesson', 'doubt')),
  question text not null check (char_length(question) <= 500),
  asked_at timestamptz not null default now(),
  primary key (session_id, track_ref),
  foreign key (session_id, student_id) references public.teaching_sessions (id, student_id) on delete cascade
);

create table public.explanations (
  session_id uuid not null,
  student_id uuid not null,
  track_ref text not null,
  source text not null check (source in ('builtin', 'ai', 'safety')),
  title text not null,
  narration jsonb not null,
  primary key (session_id, track_ref),
  foreign key (session_id, student_id) references public.teaching_sessions (id, student_id) on delete cascade
);

create table public.animation_scenes (
  session_id uuid not null,
  student_id uuid not null,
  track_ref text not null,
  step_index integer not null check (step_index >= 0),
  scene jsonb not null check (pg_column_size(scene) < 65536),
  primary key (session_id, track_ref, step_index),
  foreign key (session_id, student_id) references public.teaching_sessions (id, student_id) on delete cascade
);

create table public.lesson_progress (
  student_id uuid not null references public.students (id) on delete cascade,
  progress_key text not null,
  title text not null,
  topic_ref text,
  subject text,
  explored integer not null default 0 check (explored >= 0),
  completed integer not null default 0 check (completed >= 0),
  checks_asked integer not null default 0 check (checks_asked >= 0),
  checks_correct integer not null default 0 check (checks_correct >= 0 and checks_correct <= checks_asked),
  last_at timestamptz not null default now(),
  primary key (student_id, progress_key)
);

-- Server-side accounting. Holds no question text. Only the service role may use it.
create table public.usage_records (
  id bigint generated always as identity primary key,
  recorded_at timestamptz not null default now(),
  kind text not null check (kind in ('ai', 'builtin', 'stt', 'tts')),
  student_ref text not null,
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  stt_seconds numeric not null default 0,
  tts_chars integer not null default 0,
  cost_usd numeric(12, 6) not null default 0,
  ok boolean not null
);
create index usage_records_time_idx on public.usage_records (recorded_at desc);

-- ─────────────────────────── access control ───────────────────────────────────

alter table public.curricula enable row level security;
alter table public.curriculum_sources enable row level security;
alter table public.grades enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.topics enable row level security;
alter table public.guardians enable row level security;
alter table public.students enable row level security;
alter table public.teaching_sessions enable row level security;
alter table public.animation_state enable row level security;
alter table public.student_questions enable row level security;
alter table public.explanations enable row level security;
alter table public.animation_scenes enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.usage_records enable row level security;

-- Start from nothing, then grant only what each role needs.
revoke all on all tables in schema public from anon, authenticated;

grant select on public.curricula, public.curriculum_sources, public.grades, public.subjects, public.chapters, public.topics to anon, authenticated;
create policy "curriculum is readable" on public.curricula for select using (true);
create policy "sources are readable" on public.curriculum_sources for select using (true);
create policy "grades are readable" on public.grades for select using (true);
create policy "subjects are readable" on public.subjects for select using (true);
create policy "chapters are readable" on public.chapters for select using (true);
create policy "topics are readable" on public.topics for select using (true);

grant select, delete on public.guardians to authenticated;
create policy "own guardian row" on public.guardians for select to authenticated using (id = (select auth.uid()));
create policy "delete own guardian row" on public.guardians for delete to authenticated using (id = (select auth.uid()));

grant select, insert, update, delete on public.students to authenticated;
create policy "own children" on public.students for all to authenticated
  using (guardian_id = (select auth.uid()))
  with check (guardian_id = (select auth.uid()));

create function public.owns_student(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.students s where s.id = target and s.guardian_id = auth.uid());
$$;
revoke all on function public.owns_student(uuid) from public;
grant execute on function public.owns_student(uuid) to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['teaching_sessions', 'animation_state', 'student_questions', 'explanations', 'animation_scenes', 'lesson_progress']
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "records of own children" on public.%I for all to authenticated using (public.owns_student(student_id)) with check (public.owns_student(student_id))', t);
  end loop;
end;
$$;

grant select, insert on public.usage_records to service_role;
grant usage on all sequences in schema public to service_role;
