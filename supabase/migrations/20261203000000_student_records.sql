-- Student PIN hashes, test results and written-work checks, and the camera permission.
alter table public.students add column camera boolean not null default false;

create table public.learner_records (
  student_id uuid not null references public.students (id) on delete cascade,
  kind text not null check (kind in ('pin', 'test', 'work')),
  id text not null check (char_length(id) between 1 and 64),
  recorded_at timestamptz not null default now(),
  data jsonb not null check (pg_column_size(data) < 262144),
  primary key (student_id, kind, id)
);
create index learner_records_recent_idx on public.learner_records (student_id, kind, recorded_at desc);

alter table public.learner_records enable row level security;
revoke all on public.learner_records from anon, authenticated;
grant select, insert, update, delete on public.learner_records to authenticated;
create policy "records of own children" on public.learner_records for all to authenticated
  using (public.owns_student(student_id)) with check (public.owns_student(student_id));
