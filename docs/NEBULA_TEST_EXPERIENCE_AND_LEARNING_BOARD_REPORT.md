# Nebula: Test Experience and Learning Board Report

Status key: PASS / FAIL / NOT VERIFIED. Evidence is grouped by how it was checked.

All e2e runs use canary API keys and the app's mock AI ("TEST MODE: mock AI"). No real Gemini, Claude or Groq calls were made and no paid services were used. Browser speech is stubbed in Playwright (`speechDoubles`).

## Part 1: Test experience

### Design

- One question per screen. Phases: intro, answering, feedback, finishing.
- Files: `src/components/tests/TestRunner.tsx`, `TestQuestion.tsx`, `TestHeader.tsx`, `TestCompanion.tsx`, `testFlow.ts`, `StudyReport.tsx`.
- Feedback text: `src/lib/tests/feedback.ts`. Lines are chosen deterministically (FNV hash) from pools, with extra per-character English lines; languages en / ta / te.
- Draft persistence: `src/lib/tests/draft.ts` (sessionStorage key `avt:v1:test-draft:<profileId>`); a resume card shows on `/test`.
- No extra AI calls for feedback. Choice and numeric answers are marked locally. Free text uses the existing marking route, or stays "to be checked".
- Companion states come from real state: idle, answer_selected, cheering (with particle burst) after a right answer, supportive (pointing at the explanation) after a wrong one, encouraging for the "almost" and final messages, celebrating on a high result.
- Results: score, %, counts (Right / Not right / Skipped / To be checked), topic breakdown, review answers, retry, links to practise. Low and medium scores show "Your score tells us what to practise next. It does not define your ability."

### Verified in a real browser (mock AI, real UI)

Automated: `tests/e2e/test-experience.spec.ts`, 12 tests (A to H). Result: 12/12 passed, and 48/48 with `--repeat-each=4` (the paper is random).

| Test | Requirement | Result |
|---|---|---|
| A | Exactly one question per screen; old feedback gone; count advances | PASS |
| B | Wrong and right answers give the right feedback, companion mood and burst | PASS |
| C | Double clicks record one answer and advance by exactly one question | PASS |
| D | Skip is distinct from a wrong answer | PASS |
| E | Refresh half way keeps answers, resumes at question 3, saves exactly one attempt | PASS |
| F | Low and high results speak differently; review lists every question once | PASS |
| G | Each of the five characters is the companion and sets the matching theme | PASS |
| H | Phone: no sideways scroll; title never sits under the Sound button | PASS |

Manual browser review (Cosmo theme, 1280x800 and 375x812): wrong answer shows supportive companion, the right answer and the working; right answer shows cheering and a burst; skips; "Nearly in orbit!" (almost); "One last question!" (final); results "1 of 6, 17%" with message; review list. The real voice was heard only here.

Fixes made during that review:
- Skip lines no longer say "next" (they were wrong on the last question).
- The intro no longer shows raw "maths · 6 questions".
- Phone header: the test title was overlapped by the Sound button; fixed with flex basis.

Screenshots in `docs/screenshots/tests/`: `01-intro`, `02-question`, `03-selected`, `04-correct`, `05-wrong`, `06-skipped`, `07-almost`, `08-final-question`, `09-results-low`, `10-results-high`, `11-review`, `12-resume`, `13-phone-question`, `14-phone-results` (all `.png`).

### Unit tested only

- `tests/unit/test-feedback.test.ts` and `tests/unit/test-draft.test.ts` pass (part of the 1147 unit tests, 62 files).

### Not verified

- Real AI marking of free-text answers (mock AI only).
- Tamil and Telugu feedback wording (needs a native speaker).
- Real devices and human screen-reader testing.
- Hosted production build.

## Part 2: Learning board layout

### What was checked

New spec `tests/e2e-anim/board-layout.spec.ts`: 14 lessons at phone 375x812, tablet 768x1024 and desktop 1280x800 = 42 checks. All pass. Each checks horizontal overflow, overlapping drawings, text size, teacher stage versus visible content, and that the figure stays inside the viewport. Screenshots: `docs/screenshots/boards/<lesson>-<size>.png` (lessons: addition, angles, division, food-chain, fractions, letters, multiplication, noun, place-value, plant-growth, rain, shapes, solar, subtract).

### Problems found and fixed

| Problem | Fix |
|---|---|
| Phone bottom panel too tall (board content about 230px) | Board content now about 500px tall |
| Zoom pill covered the teacher label | Moved clear of the label |
| Labelled diagrams had 6 to 10px text (solar, food chain, angles, noun, rain, plant growth, number lines, place value, bars) | Label sizes raised |
| Scene drawings capped at 34dvh | Now 46dvh, and up to 1.3x width |
| Phone padding too large | Reduced |
| Phone control row could scroll so "I have a doubt" was hidden | Pause and "I have a doubt" stay fixed; only small tool buttons scroll |

The correctness architecture (facts contract, painted objects, step checks) was not touched. No counts, colours or data were changed, only sizes and layout.

### Known limits (not fixed)

- On phones, dense labelled diagrams still have SVG text below 14px. The spec allows 9px or more for SVG on phones; other text is 14px or more.
- At tablet width the lesson title in the classroom header truncates ("Fracti...").
- "Place value" has no built-in mock lesson, so it rendered as a generic note scene. It was a layout check only.

## Full suites

| Suite | Result |
|---|---|
| Main Playwright | Full Playwright suite (3 browsers incl. mock Gemini/Groq specs): 148 passed, 2 skipped, 1 failed. The one failure was the teachers journey spec looking for a Mathematics lesson while the lessons page opens on English (a test bug, not an app bug). After fixing the spec, all 6 tests in teachers.spec.ts pass (re-run on its own; the whole suite was not re-run after that one-line spec fix) |
| Animation suite | Animation suite: 55 passed, 24 skipped (screenshot-only picture tests); board-layout spec 42/42 |
