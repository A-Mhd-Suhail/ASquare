-- A learner can now choose which language the teacher speaks and listens in.
alter table public.students drop constraint students_language_check;
alter table public.students add constraint students_language_check
  check (language in ('en', 'hi', 'ta', 'te', 'kn', 'ml', 'mr', 'bn', 'gu', 'pa', 'or'));
