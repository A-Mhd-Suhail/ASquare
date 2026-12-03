\set ON_ERROR_STOP on
\set QUIET on

create schema test;
grant usage on schema test to anon, authenticated, service_role;
create table test.results (name text, ok boolean);
grant all on test.results to anon, authenticated, service_role;

create function test.expect(name text, ok boolean) returns void language sql as
  $$ insert into test.results values (name, coalesce(ok, false)) $$;
-- Passes only when the statement is refused.
create function test.refused(name text, statement text) returns void language plpgsql as $$
begin
  execute statement;
  insert into test.results values (name, false);
exception when insufficient_privilege or foreign_key_violation or check_violation or with_check_option_violation or unique_violation then
  insert into test.results values (name, true);
end;
$$;
-- Number of rows a statement affects.
create function test.affected(statement text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute statement;
  get diagnostics n = row_count;
  return n;
end;
$$;
grant execute on all functions in schema test to anon, authenticated, service_role;

\o /dev/null
insert into auth.users values ('aaaaaaaa-0000-0000-0000-000000000001'), ('bbbbbbbb-0000-0000-0000-000000000002');

select test.expect('every public table has row level security',
  not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity));
select test.expect('curriculum seed loaded', (select count(*) from public.topics) > 100);

-- ── Parent A creates a child and a full lesson ──
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
insert into public.students (id, nickname, grade) values ('11111111-0000-0000-0000-000000000001', 'Asha', 'lkg');
insert into public.teaching_sessions (id, student_id, title, request, grade, status) values ('51111111-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'Letters', 'Teach me ABC', 'lkg', 'in-progress');
insert into public.animation_state (session_id, student_id, snapshot) values ('51111111-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', '{"tracks":[]}');
insert into public.student_questions (session_id, student_id, track_ref, kind, question) values ('51111111-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 's1', 'lesson', 'Teach me ABC');
insert into public.explanations (session_id, student_id, track_ref, source, title, narration) values ('51111111-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 's1', 'builtin', 'Letters', '["A"]');
insert into public.animation_scenes (session_id, student_id, track_ref, step_index, scene) values ('51111111-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 's1', 0, '{}');
insert into public.lesson_progress (student_id, progress_key, title) values ('11111111-0000-0000-0000-000000000001', 'k', 'Letters');
insert into public.learner_records (student_id, kind, id, data) values ('11111111-0000-0000-0000-000000000001', 'test', 't1', '{"score":3}');
select test.expect('parent A reads own test results', (select count(*) from public.learner_records) = 1);
select test.refused('an unknown kind of record is refused', $q$insert into public.learner_records (student_id, kind, id, data) values ('11111111-0000-0000-0000-000000000001', 'secret', 'x', '{}')$q$);
select test.expect('parent A sees own child', (select count(*) from public.students) = 1);
select test.expect('a child set up before teachers has no teacher yet', (select teacher_character is null from public.students));
select test.expect('parent A saves their child''s cartoon teacher', test.affected($q$update public.students set teacher_character = 'fern'$q$) = 1);
select test.refused('an unknown cartoon teacher is refused', $q$update public.students set teacher_character = 'mickey'$q$);
select test.expect('parent A reads own lesson state', (select count(*) from public.animation_state) = 1);
select test.refused('parent cannot read usage records', 'select * from public.usage_records');
select test.refused('parent cannot edit the curriculum', $q$update public.topics set title = 'x'$q$);

-- ── Parent B must see and change nothing of A's ──
set request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000002';
select test.expect('B cannot read students', (select count(*) from public.students) = 0);
select test.expect('B cannot read sessions', (select count(*) from public.teaching_sessions) = 0);
select test.expect('B cannot read state', (select count(*) from public.animation_state) = 0);
select test.expect('B cannot read questions', (select count(*) from public.student_questions) = 0);
select test.expect('B cannot read explanations', (select count(*) from public.explanations) = 0);
select test.expect('B cannot read scenes', (select count(*) from public.animation_scenes) = 0);
select test.expect('B cannot read progress', (select count(*) from public.lesson_progress) = 0);
select test.expect('B cannot read test results or PINs', (select count(*) from public.learner_records) = 0);
select test.expect('B cannot change test results', test.affected($q$update public.learner_records set data = '{}'$q$) = 0);
select test.refused('B cannot add a record to A''s child', $q$insert into public.learner_records (student_id, kind, id, data) values ('11111111-0000-0000-0000-000000000001', 'pin', 'pin', '{}')$q$);
select test.expect('B cannot read A''s guardian row', (select count(*) from public.guardians) = 0);
select test.expect('B cannot update A''s child', test.affected($q$update public.students set nickname = 'taken'$q$) = 0);
select test.expect('B cannot change A''s child''s teacher', test.affected($q$update public.students set teacher_character = 'pip'$q$) = 0);
select test.expect('B cannot delete A''s lessons', test.affected('delete from public.teaching_sessions') = 0);
select test.expect('B cannot delete A''s child', test.affected('delete from public.students') = 0);
select test.refused('B cannot create a child for A', $q$insert into public.students (id, guardian_id, nickname, grade) values ('22222222-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'x', 'c1')$q$);
select test.refused('B cannot add a lesson to A''s child', $q$insert into public.teaching_sessions (id, student_id, title, request, grade, status) values ('59999999-0000-0000-0000-000000000009', '11111111-0000-0000-0000-000000000001', 'x', 'x', 'c1', 'in-progress')$q$);
select test.refused('B cannot add progress to A''s child', $q$insert into public.lesson_progress (student_id, progress_key, title) values ('11111111-0000-0000-0000-000000000001', 'z', 'z')$q$);
insert into public.students (id, nickname, grade) values ('22222222-0000-0000-0000-000000000002', 'Ravi', 'c4');
select test.refused('B cannot attach a scene to A''s lesson using B''s own child', $q$insert into public.animation_scenes (session_id, student_id, track_ref, step_index, scene) values ('51111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002', 'sx', 0, '{}')$q$);
select test.refused('B cannot hand a child to A', $q$update public.students set guardian_id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$);
select test.expect('a learner can choose an offered language', test.affected($q$update public.students set language = 'ta' where id = '22222222-0000-0000-0000-000000000002'$q$) = 1);
select test.refused('a language that is not offered is refused', $q$update public.students set language = 'fr' where id = '22222222-0000-0000-0000-000000000002'$q$);
select test.refused('grade is validated',$q$insert into public.students (id, nickname, grade) values ('22222222-0000-0000-0000-000000000003', 'x', 'c9')$q$);

-- ── Visitors who are not signed in ──
set role anon;
set request.jwt.claim.sub = '';
select test.expect('anyone can read the curriculum', (select count(*) from public.topics) > 100);
select test.refused('anonymous cannot read students', 'select * from public.students');
select test.refused('anonymous cannot read lessons', 'select * from public.teaching_sessions');
select test.refused('anonymous cannot read test results', 'select * from public.learner_records');
select test.refused('anonymous cannot write curriculum', 'delete from public.topics');
select test.refused('anonymous cannot call the ownership helper', $q$select public.owns_student('11111111-0000-0000-0000-000000000001')$q$);

-- ── The server ──
set role service_role;
insert into public.usage_records (kind, student_ref, ok) values ('ai', 'ref', true);
select test.expect('server can record usage', (select count(*) from public.usage_records) = 1);

-- ── Server records (usage counts, agreements, uploaded books) ──
set role service_role;
insert into public.server_documents (namespace, key, doc) values ('consent', 'records', '{"records":{}}');
select test.expect('server can keep a record', (select count(*) from public.server_documents) = 1);
select test.expect('a changed record is matched by version', test.affected($q$update public.server_documents set doc = '{}', version = 2 where namespace = 'consent' and key = 'records' and version = 1$q$) = 1);
select test.expect('a stale version changes nothing', test.affected($q$update public.server_documents set doc = '{}', version = 2 where namespace = 'consent' and key = 'records' and version = 1$q$) = 0);
select test.refused('the same record cannot be created twice', $q$insert into public.server_documents (namespace, key, doc) values ('consent', 'records', '{}')$q$);
reset role;
set role anon;
select test.refused('anonymous cannot read server records', 'select * from public.server_documents');
select test.refused('anonymous cannot write server records', $q$insert into public.server_documents (namespace, key, doc) values ('x', 'y', '{}')$q$);
reset role;
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select test.refused('a signed-in parent cannot read server records', 'select * from public.server_documents');
select test.refused('a signed-in parent cannot change server records', $q$update public.server_documents set doc = '{}'$q$);
reset role;

reset role;
select test.expect('A''s records survived B', (select count(*) from public.animation_scenes) = 1 and (select nickname from public.students where id = '11111111-0000-0000-0000-000000000001') = 'Asha');

-- ── Deleting a child removes everything about them ──
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
delete from public.students where id = '11111111-0000-0000-0000-000000000001';
reset role;
select test.expect('deletion cascades', (select count(*) from public.teaching_sessions) + (select count(*) from public.animation_state) + (select count(*) from public.student_questions) + (select count(*) from public.explanations) + (select count(*) from public.animation_scenes) + (select count(*) from public.lesson_progress) + (select count(*) from public.learner_records) = 0);
select test.expect('the other family is untouched', (select count(*) from public.students) = 1);

\o
\pset footer off
select case when ok then 'pass' else 'FAIL' end as result, name from test.results;
do $$
declare failed int; total int;
begin
  select count(*) filter (where not ok), count(*) into failed, total from test.results;
  if failed > 0 then raise exception '% of % access rule checks failed', failed, total; end if;
  raise notice 'All % access rule checks passed.', total;
end;
$$;
