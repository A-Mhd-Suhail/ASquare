# NEBULA — Teaching and Animation Correctness Report

Status words: **PASS** (run and passed), **FAIL**, **NOT VERIFIED** (not run, or cannot be run here).
Cost: ₹0. No paid service, no billing, no new dependency. The new path makes **no AI call at all**.

## 1. The failure, reproduced

A child says: *"Four apples, two green apples."*

| What happened before | Why |
|---|---|
| Four **red** apples were drawn | The `objects` visual had no colour field. Every item used the red 🍎 emoji. |
| Green was never shown, or shown as a ring | `add` drew a green dashed ring, which looked like a colour. Stage icons ignored `color`. |
| The other two apples were silently red | Nothing said "colour unknown". The renderer picked a default. |
| Narration and picture could disagree | The AI wrote both separately. Nothing compared them. |
| "Remove one green apple" removed the last item | `remove` ignored colour. |

## 2. Root causes (confirmed in code)

1. **No attributes in the scene language.** `objects` had `count` and `object` only (`src/lib/scene/schema.ts`).
2. **Renderer defaults.** The emoji's own colour was the only colour (`visuals-basic.tsx`).
3. **Two sources of truth.** Narration and visuals came from the same AI answer with no cross-check.
4. **`add`/`remove` by position, not by attribute.**
5. **No fact record.** Nothing remembered what the child actually said.

## 3. What was built

One authoritative record of facts, used for both the words and the picture.

- `src/lib/scene/facts.ts` (new)
  - `readFacts(messages)` reads quantities, colours and add/remove from the child's words (English).
  - Result is `Facts { ok, object, steps[] }`; each item is a colour or `'unknown'`.
  - A colour the child did not say stays **unknown**. It is drawn as a dashed outline with "?", never as a guessed colour.
  - Contradictions ("two green, two red, but three apples") and impossible removals return a **clarifying question**, not a lesson.
  - `factsLesson(facts)` builds the steps: picture + narration + equation (e.g. 4 + 2 = 6) from the same record.
  - `verifyLesson(facts, steps)` checks every step before display: item count, colour of each item, element ids, numbers and colour names in the narration.
- `schema.ts`: `paint` list on `objects`; must match `count` exactly.
- `visuals-basic.tsx`: `PaintedObjects` fills each disc with the exact stated colour, with `data-look` and an accessible label ("4 apples: 2 green, 2 of unknown colour").
- `validate.ts`: `add`/`remove` on a painted group is dropped (it would leave colours unsaid).
- `engine.ts`: for English, statements go through the facts path first. Questions, sums and mixed kinds fall through to the normal teacher. If `verifyLesson` fails the engine logs and falls through; it never shows an unverified lesson.

## 4. Variations (unit test labels A–F in `tests/unit/facts.test.ts`)

| Label | Child says | Expected | Unit | Browser |
|---|---|---|---|---|
| (first) | four apples, two of them green | 2 green, 2 unknown | PASS | PASS |
| A | four apples: two green and two red | 2 green, 2 red | PASS | PASS |
| B | five apples, three green | 3 green, 2 unknown | PASS | NOT VERIFIED (unit only) |
| C | six apples in three colours | 2 + 2 + 2 | PASS | NOT VERIFIED (unit only) |
| D | "show me two green apples" | colour of others not decided | PASS | NOT VERIFIED (unit only) |
| E | adding two more green | 4 kept + 2 green = 6, "4 + 2 = 6" | PASS | PASS |
| F | remove one green apple | exactly one green removed | PASS | PASS (3 apples: 1 green, 2 unknown) |

Also tested: a colour list with no total; questions left alone; clarifying question when the colours cannot add up; the board at the last step holds exactly those things.

## 5. Adversarial / mutation tests

`verifyLesson` is given a deliberately corrupted lesson and must reject it. All PASS:
one extra object; a green apple turned brown; an unknown colour turned red; a deleted object; a duplicated element id; a wrong group count; an addition told backwards; narration naming a number the picture lacks; narration naming a colour nobody said; an old lesson shown for a new question; a scene with no colours at all; paint that does not match the count (rejected at parse); add/remove on things whose colours were stated (refused).

## 6. Test results

| Check | Result |
|---|---|
| Unit tests (`npx vitest run`) | **PASS** — 1111 passed (37 new in `facts.test.ts`) |
| `npx tsc --noEmit` | **PASS** |
| `npx eslint src tests` | **PASS** |
| New e2e `tests/e2e/facts.spec.ts` (5 tests, real Chromium) | **PASS** 5/5 |
| Full e2e suite after the change | **PASS** — 130 passed, 2 skipped, 0 failed (125 before + 5 new) |
| Real browser pane (localhost scratch server, own data dir) | **PASS** for A, B, E, F (read from the page's aria-labels and fill colours) |
| Screenshots of the pane | NOT VERIFIED — checks used page text and styles |

## 7. Real versus mocked

- Real: parsing, verification, schema, renderer, browser pane, Playwright.
- Not used: any AI. The facts path does not call Groq or Gemini, so it cannot invent a fifth apple.
- Not tested with the real AI: how Groq answers other apple questions.

## 8. Limits (honest)

- **English only** for the facts path. Tamil and Telugu go to the normal teacher.
- **Only pure statements** (quantities, colours, add, remove of one kind). Questions, sums, and several kinds at once still go to the AI teacher, whose scenes are **not** checked against facts.
- Older AI-made `objects` without `paint` still draw red 🍎.
- Stage icons still ignore `color`.
- **Lesson execution trace with a correlation ID: NOT IMPLEMENTED.**
- Counting/addition/subtraction/colours/shapes/fractions/science **suites**: only the apples/colours/add/remove family is covered. Shapes, fractions and science correctness: NOT VERIFIED.
- Chrome DevTools MCP was unavailable. No microphone or native-speaker test.
- Groq's per-minute token limit (about 3.8k input tokens per AI doubt) can still cause "no explanation" for AI questions. Unresolved.

## 9. Full e2e run

130 passed, 2 skipped, 0 failed (4.6 min), run against a fresh build. Baseline was 125 passed, 2 skipped. The 503 speech message in the log is a deliberate test of the unavailable-speech path.

## 10. Cost and safety

No paid API, no billing, no new package, no secrets printed, no key changes. Nothing committed or pushed.

## 11. Files

Changed: `src/lib/scene/schema.ts`, `src/lib/scene/validate.ts`, `src/components/board/visuals-basic.tsx`, `src/lib/teaching/engine.ts`.
New: `src/lib/scene/facts.ts`, `tests/unit/facts.test.ts`, `tests/e2e/facts.spec.ts`, this report.
