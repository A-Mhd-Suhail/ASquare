# Nebula: Character and UI Implementation Report

Status key: PASS = checked and working. FAIL = checked and not working. NOT VERIFIED = not checked by us.

## Scope

Remove the old mouth/face teacher widget; five original cartoon teachers; choose-teacher onboarding; "My teacher" in settings; teacher inside the Green Board with real lip-sync and pointing; five themes; student screen redesign; navigation fixes.

## Requirements

| # | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Old teacher widget removed | PASS | `src/components/classroom/Teacher.tsx` deleted; old `tara-*` CSS removed. |
| 2 | Five original cartoon teachers | PASS | Pip (gadget robot), Momo (playful inventor), Astra (adventure teacher), Fern (nature explorer, owl), Cosmo (space explorer). Original designs, not copies of existing characters. |
| 3 | Characters cannot fail to load | PASS | Drawn as inline SVG rigs in `src/components/characters/figures.tsx`. No downloaded assets. |
| 4 | Character registry | PASS | `src/lib/characters/registry.ts`; ids `pip`, `momo`, `astra`, `fern`, `cosmo`; default `pip`. |
| 5 | Teacher states | PASS | idle, speaking, explaining, listening, thinking, happy, paused; test states cheering, supportive, encouraging, celebrating. CSS is keyed on `data-state`. |
| 6 | Reduced motion respected | PASS (by code reading) | `globals.css`: ambient and state animations sit inside `@media (prefers-reduced-motion: no-preference)`. A `reduce` block also forces animation and transition durations to 0.001ms. Not tested with a real OS setting. |
| 7 | Real lip-sync | PASS | See below. |
| 8 | Teacher points at the board | PASS | See below. |
| 9 | Choose-teacher onboarding | PASS | See below. |
| 10 | Choice persists | PASS (local only) | See below. |
| 11 | Settings "My teacher" | PASS | `/settings` has a "My teacher" card with a change button, separate from the voice setting. |
| 12 | Five themes | PASS | See below. |
| 13 | Student screens redesigned | PASS | Landing, onboarding, login, dashboard, curriculum, progress, settings, header/nav, not-found, error, parent gate; new `SubjectIcon` component. |

## Lip-sync

- The mouth moves only while the browser speech voice is actually sounding (narrator `onSound` events).
- Each spoken word boundary (`utterance.onboundary`, which fires a `speechWord` pulse) restarts the mouth cycle.
- Pause puts the mouth at rest and `speechSynthesis.speaking` is false. This is asserted in `tests/e2e/teachers.spec.ts`.
- Limitation: word boundaries depend on the browser voice. Some voices fire no boundary events. The mouth then runs on its CSS cycle while sound plays.
- Limitation: mouth shapes are not phoneme-accurate (no true visemes).
- In Playwright, browser speech is stubbed. The real voice was heard only in the manual browser review.

## Pointing

- The teacher's arm aims at the board elements the lesson drew in the current step (`data-born` / `data-hl` marks).
- While speaking it cycles between several items every 1.1 s.
- The arm is clamped so it never crosses the face.
- Code: `src/components/classroom/TeacherStage.tsx`.

## Onboarding and navigation

- Flow: name, then `/teacher` chooser (a preview of each theme and a "Hear hello" speaking preview), then confirm, then dashboard.
- Students created before this feature see the chooser once (`TeacherGate`).
- `/teacher?next=` accepts internal paths only.
- History back and reload keep the choice (covered by the 17-step journey test).

## Persistence

- `Profile.teacher`; stored in the LocalStore JSON.
- Supabase: column `students.teacher_character` through `supabase/migrations/20261205000000_teacher_character.sql`, with a check constraint on the five ids.
- If the column is missing, the app retries without it and keeps the choice on the device.
- RLS tests (`tests/db/rls.sql`): 44/44 pass, including 4 teacher checks.
- **The owner must apply the migration to the hosted Supabase project. We did not do this.**

## Themes

- `[data-theme]` on `<html>`, with CSS variables per teacher.
- A no-flash inline script reads `localStorage` key `avt:v1:theme`.
- Contrast fixes were made to the Pip and Momo pen colours after axe failures.

## Verification

| Check | Result |
|---|---|
| Unit tests | 1147 passed, 62 files, including `tests/unit/characters.test.ts` |
| `tsc`, `eslint` | clean |
| `tests/e2e/teachers.spec.ts` | Covers: 17-step journey (choose, classroom, change in settings, history back, reload keeps choice); old student chooses once; returning student; phone, tablet and desktop fit with no horizontal scroll on 5 pages |
| Main Playwright suite (full) | Full Playwright suite (3 browsers incl. mock Gemini/Groq specs): 148 passed, 2 skipped, 1 failed. The one failure was the teachers journey spec looking for a Mathematics lesson while the lessons page opens on English (a test bug, not an app bug). After fixing the spec, all 6 tests in teachers.spec.ts pass (re-run on its own; the whole suite was not re-run after that one-line spec fix) |
| Animation suite (full) | Animation suite: 55 passed, 24 skipped (screenshot-only picture tests); board-layout spec 42/42 |
| Manual review | Done in the Claude desktop app's built-in browser (Chrome DevTools MCP was not available) |

Screenshots in `docs/screenshots/teachers/`: `01-name-entry.png`, `02-choose-five.png`, `03-theme-pip.png`, `03-theme-momo.png`, `03-theme-astra.png`, `03-theme-fern.png`, `03-theme-cosmo.png`, `04-dashboard.png`, `09-classroom-desktop.png`, `09-classroom-tablet.png`, `09-classroom-phone.png`.

All e2e runs use canary API keys and the app's mock AI. No real AI calls and no paid services were used.

## NOT VERIFIED

- Real hosted Supabase database with the new column (only local SQL RLS tests were run).
- Real devices (physical phones).
- Screen-reader testing by a human.
- Tamil and Telugu character lines: need review by a native speaker.
- The hosted production build.
- Reduced-motion behaviour with a real OS setting (code reading only).

## How the work was done

Opus planned and reviewed. Sonnet and Haiku subagents implemented UI pages, feedback text, drafts and tests.
