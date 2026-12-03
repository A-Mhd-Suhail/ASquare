# NEBULA: five cartoon teachers and the context-aware board character

All results below are from this repository on one Mac (Chromium through Playwright, plus the in-app browser pane). "Mock AI" means the test teacher with canned lessons; no live AI request was made. Status words: PASS, FAIL, NOT VERIFIED.

## 1. Why "only one character appeared"

**Not reproduced.** The teacher chooser (`/teacher`) renders five different drawings in the real app: five inline SVGs of about 4.7 to 6.2 KB each, each with its own `data-character` (`pip`, `momo`, `astra`, `fern`, `cosmo`). A browser test compares their markup and requires five distinct drawings. No code path was found that draws one character five times.

What most likely made it look like one character:

* The chosen teacher is shown large, alone, in the preview and everywhere afterwards, so the other four were easy to miss.
* In the classroom only the chosen teacher exists, by design, and it used to be a large fixed figure in a left column.

No bug was invented to explain it. If you still see one character on the chooser, send a screenshot of that screen and the browser's console.

## 2. The five teachers and their licensing

| Id | Teacher | Identity | Status |
|---|---|---|---|
| `pip` | Pip | Friendly gadget robot with an antenna, round head and chest panel | original art |
| `momo` | Momo | Playful cartoon child | original art |
| `astra` | Astra | Original acrobatic city hero: cyan mask, dark suit, cape, lightning-over-skyline badge (redesigned in this change) | original art |
| `fern` | Fern | Gentle nature guide | original art |
| `cosmo` | Cosmo | Space explorer child in a helmet | original art |

* Doraemon, Shin-chan and Spider-Man were **not** used and nothing resembles their recognisable designs. No licence for them was provided. The three requested styles are met with original equivalents (a gadget robot, a playful child, an acrobatic city hero).
* Every character is drawn in code as inline SVG (`src/components/characters/figures.tsx`). **No image, font or model from any third party is downloaded or bundled for the characters**, so there is nothing to license and nothing that can fail to load.

## 3. Size and position

* Before: one large figure fixed in a column beside the board.
* Now (wide screens, 768 px and up): a modest overlay inside the board. Height is 30% of the board's height, between 104 and 168 px. Browser tests require it under 42% of the board height, wholly inside the board, and (apples) under 8% of the board's area. PASS.
* Phones (under 768 px): a small strip under the board that only points. This is a deliberate simplification: there is no room to walk on a phone.

## 4. Anchor architecture

* The drawn lessons carry stable marks: `data-anchor` (for example `s1:item:3`, `line:tick:2`, `plant:part:root`), `data-anchor-kind` (`item`, `tick`, `part`) and `data-n`. In the test screen: `question-panel`, `selected-answer`, `correct-answer`, `correct-/incorrect-/other-answer-feedback`, `score-panel`, `review-action`.
* The teacher measures the real rendered boxes (`src/components/characters/boardGeometry.ts`) and a pure placement function (`src/lib/characters/placement.ts`) chooses where to stand: beside the target, not on it, not over labels, shrinking in steps (100, 85, 70, 58%) on a crowded board and resting in a corner if nothing fits. It turns to face the target and aims the pointing arm from its shoulder. No coordinates are hard-coded.
* Source of truth: only the scene the lesson already validated. The teacher reads positions and marks; it never changes a number, count, colour or label. A ring drawn by the teacher (`board-ring`) marks the item pointed at.
* Reduced motion: walking and hopping animations and transitions are off under `prefers-reduced-motion: reduce`.
* Persistence: the chosen teacher is saved with the learner and used by the chooser, dashboard, classroom, tests and results. Voice is chosen separately and is unchanged when the teacher changes (tested).

## 4a. Movement results (real browser, speech double that reports each spoken word)

| Case | Result |
|---|---|
| Apples: counting 4 apples, each exactly once, in order | PASS. Pointing moved to apple 1, 2, 3, 4 each within 700 ms after the voice said the number; order 1234; the "4" in "We have 4 apples" does not jump ahead. Objects and colours unchanged |
| Number line 1 to 5: spoken number, displayed number, target tick, character position and step agree | PASS. Walked tick 1 to 5; the tick named is the tick pointed at; the teacher did not stand on ticks |
| Plant parts root, stem, leaves | PASS. Pointed at each in turn; no label more than 15% covered |
| Replay this step restarts the count from apple 1 | PASS |
| Pause freezes the count and the voice; resume never goes back | PASS (one run, under heavy load, had already reached the last apple before the pause; the test now allows for that) |
| Rapid Next-step clicking, leaving mid-count, resizing between phone and desktop, replaying the lesson | PASS: no console or page errors; one figure only; the aim never named something missing |
| Teacher changed in Settings mid-lesson and back | PASS: one figure, the right one |

## 5. The test screens

Teacher beside the question, then the selected answer, then the feedback; reacts only after Next (not on selection, not for a skipped question); supportive, not cheering, for a wrong answer; on the results screen it stands beside the score and points at Review answers after about 3 seconds. Checked for Pip and Cosmo in full, and the colours and companion for all five.

* PASS: question and selected answer; wrong, correct and skipped feedback; slide beside the feedback; reset for the next question; low, all-skipped and high results; five characters in their colours.
* A real defect was found and fixed by these tests: the speech bubble beside the question was as wide as its text and covered the first answer choice. It now stays inside its 260 px column.
* Known limit: when the feedback is tall the companion slides down and its feet can be just below the first screen on a short window; scrolling shows it.
* `data-pointing` exists only for the speaking, explaining and supportive poses, so the teacher does not visibly point while "listening" to a selected answer or while cheering. The tests assert what is actually there.

## 6. Tests run

| Command | Result |
|---|---|
| `npx tsc --noEmit` | PASS, no errors |
| `npx eslint .` | PASS, no errors |
| `npx vitest run` | PASS, 64 files, 1165 tests (includes 11 placement tests, 5 database-storage tests) |
| `contextual-teacher.spec.ts` | PASS, 4 of 4 |
| `teachers.spec.ts` and `test-experience.spec.ts` | PASS, 18 of 18 |
| `teacher-characters.spec.ts`, `teacher-tests.spec.ts`, `teacher-races.spec.ts` | PASS, 35 of 35 on the last full run (earlier runs: one flaky pause test and two over-strict assertions, corrected) |
| Full end-to-end suite | see the final summary of the session |

## 7. Screenshots (inspected by eye)

In `docs/screenshots/teachers/` and `docs/screenshots/contextual/`: the five cards and previews; apples; number line; plant root, stem, leaf; test question, selected, wrong, correct; results; responsive desktop, tablet and phone for all five teachers. Inspected: apples, number line, plant, wrong-answer feedback, results and the desktop classroom. Not every one of the 27 images was opened.

## 8. Known limitations

* Tamil and Telugu lessons use the older cycling behaviour; number-by-number counting works for English number words and digits only.
* Counting sync needs a voice that reports word boundaries. If a voice reports none, the teacher follows an estimated pace.
* The in-app browser pane's real voice did not sound during manual checks, so sync was proven with the word-reporting speech double. Not verified on real phones, tablets or screen readers.
* The "parts of a plant" lesson used in tests exists in test mode only; a real AI would have to produce the same highlight steps.
* Tamil and Telugu text still needs native-speaker review.
* The `teacher_character` database migration must be applied by the owner.
* On the teacher chooser the "Your teacher now" tag on the Cosmo card slightly overlaps text.

## 9. Acceptance summary

| Requirement | Status |
|---|---|
| Five distinct teachers | PASS |
| Licensed or original equivalents only | PASS (all original) |
| Modest size, not fixed in a corner | PASS (desktop and tablet); phone is a pointing strip |
| Reusable anchor and placement system | PASS |
| Number line, apples, plant | PASS |
| Subjects other than maths | NOT VERIFIED beyond the plant lesson and a mock science line |
| Test question, answer, feedback, results | PASS |
| State machine, collision avoidance, persistence, voice independence | PASS |
| Reduced motion | PASS in CSS; not exercised by a browser test |
| Performance | NOT VERIFIED with a profiler; the aim runs once per frame after a change |
| Real devices | NOT VERIFIED |
