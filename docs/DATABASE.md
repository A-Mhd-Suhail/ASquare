# Database and cloud accounts

Optional. Without it, learning data stays in each browser.

## Tables

| Area | Tables |
|---|---|
| Curriculum (readable by anyone) | `curricula`, `curriculum_sources`, `grades`, `subjects`, `chapters`, `topics` |
| Family | `guardians` (a Supabase Auth user), `students` |
| Learning | `teaching_sessions`, `animation_state`, `student_questions`, `explanations`, `animation_scenes`, `lesson_progress` |
| Server only | `usage_records`, `server_documents` (usage counts, parents' agreements and uploaded books on hosts without a disk) |

Row Level Security is on for every table. A guardian reaches only rows of their own children. Child tables use a combined key `(session_id, student_id)`, so a row cannot be attached to another family's lesson.

The app reads the curriculum from the code; the database copy comes from `supabase/seed.sql`, which a unit test keeps in step.

## Set up Supabase

1. Create a project. Consider a region in India.
2. In the SQL editor run every file in `supabase/migrations/` in name order, then `supabase/seed.sql`.
3. In Authentication settings require email confirmation. **For a private deployment, turn off public sign-ups after creating the parent accounts**: any signed-in user may use the AI teacher, within the limits.
4. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` **before** building, and `SUPABASE_SERVICE_ROLE_KEY` on the server if usage should be copied to the database.
5. Parent area, Account and data: sign in, then optionally copy this device's learners to the account.

**Verified:** the migration, seed and 32 access checks on a local PostgreSQL 17 with a small stand-in for Supabase's `auth` schema (`npm run test:db`). **Not verified:** anything against a real Supabase project, including sign-in and the storage adapter's queries. After setup, check with two parent accounts that neither sees the other's children.

## New data in this release (no new tables)
Nothing was added to the SQL schema. All of it lives in records the app already stores (`server_documents`, or the local disk files).

| Data | Where | Who can read it |
|---|---|---|
| `learning` (style, subjects, extra classes, topics) | institution record, per student | that student |
| `quizzes`, `scoring` (S-Book pop-up quiz, Classroom Points rules) | institution record | school members; the right answer only after answering |
| `observations` (Classroom Bird) and `audit` | institution record | Head Master and admin; a teacher sees own observations |
| `bubbles` (Smart Bubble robots: name, student, keyed hash) | institution record | admin and Head Master (the key is never stored or shown again) |
| `skillId`, `skillPublic`, `collab` | Nebula Network member record, plus index slot `skill_<id>` | public sees a card only if the student made it public and a parent listed them |
