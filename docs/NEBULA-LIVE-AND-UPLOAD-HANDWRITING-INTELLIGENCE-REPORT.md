# Nebula: Live Test and Upload Paper, and the shared handwriting intelligence

Date: 4 December 2026. Written by the session that built it. Nothing here is committed; see the end for git commands.

## 1. What was asked, and what is true now

Two **separate** written-work experiences that share one evaluation layer:

| | Live Test (`/test/written/live`) | Upload Paper (`/test/written/upload`) |
|---|---|---|
| Input | Camera inside the page (MacBook, Desk View, QR phone camera over WebRTC) | One or more uploaded or photographed pages |
| Camera / WebRTC | Yes, reuses `Camera.tsx`, `PhoneCameraConnect.tsx`, `src/lib/phone-camera/*` | **None.** No `getUserMedia`, no phone-camera requests (asserted by a test) |
| Teacher | Notices a confirmed mistake, points at it, explains, asks, listens, teaches, lets the student retry, re-checks | Explains one mistake at a time (Previous / Next), plus a doubt dialogue |
| State | Own component and state | Own component and state |

`/test/written` is now only a choice screen with two cards. Neither mode is inside the other.

**Honest summary of what is real and what is not**

- Real and tested here: paper tracking maths, coordinate mapping, change detection with debounce, the job controller, deterministic maths evaluation, schemas, the teacher flow, both pages end to end in Chromium against a fake camera and fixture images, using this Mac's real on-device reader.
- **Not tested: any real handwriting by a real child, any real webcam, any real Android phone on a real network.** The pictures in tests are a handwriting-style font on a plain page. Reader accuracy on real children's handwriting is unknown.
- Mistakes are only ever found by **calculation** (maths) or against a **typed answer key** (other subjects). The app does not judge essays, drawings or answers it has no key for. It says "needs your teacher to check it".

## 2. Architecture inspected (before) and final (after)

**Before.** One page, `src/app/test/written/page.tsx`: a camera in a full-screen dialog (`camera-mode`), one capture, `POST /api/work`, `checkWork()` for arithmetic, text-only record saved locally. `Camera.tsx` took a picture and stopped. No tracking, no coordinates beyond the reader's own boxes, no teacher.

**After.**

```
src/lib/handwriting/        shared intelligence, no UI
  schema.ts                 zod: PageBox, Step, Mistake, Evaluation, ReadLines
  steps.ts                  segmentation (join rows, order), isUnfinished()
  evaluate.ts               evaluateWork (maths), evaluateWithKey (other subjects), mergeEvaluations, checkTeachAnswer
  teaching.ts               English / Tamil / Telugu words, column method with the real digits
  flow.ts                   teacher state machine (pure)
  doubt.ts                  doubt request schema and prompt
  geometry.ts               homography, contain-fit, corner order, aspect
  paper.ts                  Otsu, paper detection, PaperTracker (lock / lost / reacquire)
  rectify.ts                perspective warp, grey, contrast stretch
  changes.ts                ink map, WritingWatcher (debounce)
  jobs.ts                   AnalysisJobs: one at a time, versioned, stale dropped
  preprocess.ts             Upload Paper: rotate, straighten, brighten, blur check (original kept)
  useLiveTracking.ts        the browser loop around the above
src/components/work/
  LiveTest.tsx, UploadPaper.tsx          the two experiences
  LiveOverlay.tsx, MarkLayer.tsx         marks drawn over the picture, never into it
  TeacherPanel.tsx, useWorkTeacher.ts    the selected cartoon teacher, voice, listening, answer box
  Camera.tsx                             gained an `inline` mode (no shutter, no dialog), `onVideo`, `onFlip`, `stageOverlay`, `footer`
src/app/api/work/doubt/route.ts          text-only doubt answer through the existing gated AI task
src/lib/work/check.ts                    additive: `detail` on a wrong line (sum, right, wrote)
```

`/api/work` (the reader route) is **unchanged**: Live Test sends it the straightened page, Upload Paper sends it the page. Its existing gates (same origin, parent unlock, consent for the AI reader, ledger, limits) all still apply.

## 3. Handwriting strategy and verified model capabilities

Checked on 4 December 2026, against the configured Groq key (`GET /openai/v1/models`) and one real call:

| Capability | Result |
|---|---|
| Models the key lists | `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `openai/gpt-oss-safeguard-20b`, `whisper-large-v3`, `whisper-large-v3-turbo`, `qwen/qwen3.8-27b`, `allam-2-7b`, two Orpheus voices, two prompt-guard models |
| Do the gpt-oss models take images? | **No.** They are text models. Not used for reading. |
| Does `qwen/qwen3.8-27b` take images? | **Yes.** A real call with the fixture picture returned HTTP 200 and transcribed all three lines. Response headers showed 1,000 requests a day and 8,000 tokens a minute on this key |
| Is that free? | The key is on Groq's free plan and the call cost nothing, but `src/lib/providers/zero-billing.ts` still records Groq vision as "not shown to be free in the docs", and `GROQ_VISION_ENABLED` is **off** in `.env.local`. Left off. I did not change it. |
| On-device reader | `scripts/reader/avt-read.swift`, Apple Vision text recognition, already in the repo. Free, offline, **Mac only**. It is what every test here used |

Strategy, in order: (1) on-device Apple Vision reader (default, no cost, nothing leaves the Mac); (2) optional AI reader (Qwen) only if the operator enabled it **and** a parent consented **and** the student ticked it; (3) typed or corrected steps, always available. Handwriting is never "recognised" by invention: a low-confidence line is *unreadable*, never *wrong*; every line is editable and a student can confirm "yes, this is what I wrote". No corrections are hard-coded; every explanation is computed from the numbers read.

If the server is not a Mac (for example a Linux host), the device reader is unavailable and the page says so and offers typed steps. A reliable free handwriting reader exists only on a Mac (Apple Vision) or via the Qwen route above, which is off.

## 4. Tracking algorithm (browser, no network, no model)

Every 110 ms, while the camera is on:

1. Draw the video to a 320-wide canvas; take a grey copy.
2. **Detect**: Otsu threshold, largest connected bright region (flood fill), corners = extremes along the two diagonals. Confidence combines fill ratio, coverage, how much touches the picture's edge, and brightness contrast against what is behind the paper (no contrast, no confidence).
3. **Track** (`PaperTracker`): three good frames to lock; per-corner smoothing that is heavy when still (alpha 0.06) and light when the paper really moves (0.65); one wild frame is not trusted; about eight bad frames (~1 s) to become *lost*, holding the last place meanwhile; three good frames to be *reacquired*.
4. **Say it in child words**: "Show me your paper", "I can see your paper", "Hold still, please", "I lost your paper. Show it again", "I found your paper again".
5. **Rectify**: homography from the four corners to an upright page; the page's real aspect is measured from the quad.
6. **Watch the writing**: a 120-wide straightened grey page becomes an ink map; `WritingWatcher` waits until nothing has changed between frames for 1.6 s and the page differs from the last analysed one by at least 6 cells. Only then is an analysis requested. While the paper itself moves, nothing is analysed. **A line like `25 -` is never judged**, both because analysis waits for a pause and because `isUnfinished()` holds such lines back as *incomplete*.

Known weaknesses: corners from extremes assume the paper is the largest bright region and is not rotated more than about 40°; a white desk, a bright window or a very dark photo breaks detection (confidence drops and the app says it cannot see the paper); a hand covering a corner makes the paper *lost*; a page rotated by 90° is not detected as such (the "turn the picture upside down" tick handles only 180°).

## 5. Coordinate mapping

Everything the teacher says about a place is in **page coordinates**: x and y from 0 to 1 over the paper itself. A step's `bbox` is `{x, y, w, h}` in that space.

- The straightened page is sent to the reader, so the reader's boxes *are* page coordinates.
- To draw: page → frame by the current homography → the area the video really occupies (`containRect`, letterboxing handled) → pixels. If the picture is shown upside down, frame points are flipped, and the paper is read from its other corner so that the page stands upright.
- A unit test moves the paper and checks that a word's screen position moves with it. Overlay shapes (circle, rectangle, underline, arrow, label) live in a separate SVG above the `<video>`; a test asserts the overlay is not inside the video element.
- In Upload Paper, the picture *is* the page, so mapping is plain scaling.

## 6. Evaluation contract

`Evaluation { version, status, steps[], mistakes[], counts }`, validated by zod on every build.

- Step classes: `correct`, `wrong`, `partial`, `incomplete`, `unreadable`, `alternate` (a correct different method, never a mistake), `noted`.
- Overall status: `correct`, `has_mistakes`, `partial`, `incomplete`, `unreadable`, `needs_review`. **No score or percentage is ever produced**; only counts.
- A `Mistake` has: step id, page, recognised text, category (`calculation`, `carry_borrow`, `operation_sign`, `copying`, `place_value`, `final_answer`, `comparison`, `rubric`), confidence, page-coordinate bbox (null for typed steps), explanation, correct method (the column method with the real digits), concept, next teaching action, and a small question with its calculated answer.
- Categories come from the numbers: `47 + 38 = 75` is a carry slip (off by exactly 10); `= 9` for `47 + 38` is a sign slip (the answer of 47 − 38); a different digit count is place value; a first line that copies the question wrongly is a copying slip (but `40 + 30` is a way of splitting, not a copy error).
- Other subjects: compared line by line with an answer key typed by a grown-up or teacher. With no key nothing is judged.
- Live confirmation: a mistake is announced only when it appears on two readings in a row, or the student pressed Check This Step. One misread cannot make the teacher interrupt.
- One analysis runs at a time (`AnalysisJobs`); a newer request replaces any waiting one; a result for an older version is dropped.

## 7. The two workflows

**Live Test.** Question at the top (typed, or "Give me a sum"; or an answer key for another subject) → camera inside the page → paper outlined and followed → the student writes → after a pause the straightened page is read → steps listed and editable → a confirmed wrong step is circled/boxed/underlined/arrowed/labelled on the paper → the selected teacher points at it, says the actual mistake, asks a small question (type or microphone) → teaches the method → "Now fix it on your paper" → the next reading is checked → "Now it is right. Keep going." Check This Step forces an analysis now. The teacher is the student's chosen character with their chosen voice; Tamil and Telugu texts are included (they need a native speaker's review, like the other Tamil and Telugu lines in the app).

**Upload Paper.** Add up to six JPG/PNG pages (upload, or phone's photo capture through a plain file input, which is not WebRTC) → each page can be turned, straightened and cropped to the paper, brightened, or used as the original (the original is always kept) → blurry or dark pictures are refused with a request for a clearer one (with a "use anyway" choice) → one page at a time is read → overall status and counts → Previous / Next over mistakes with the exact line highlighted → Original / Teacher Markup toggle → the teacher explains one mistake at a time → a doubt box. A correct paper shows "no mistakes" and nothing is highlighted as wrong.

**Doubts.** `POST /api/work/doubt` sends text only (the mistake record and the question, wrapped as data, with a system rule not to follow instructions inside it) through the existing `runTask` gates (parent unlock, consent for teaching, limits, ledger). If the AI teacher is unavailable, the reply is the worked method already computed from the numbers, labelled as such.

## 8. Cost, privacy, security

- ₹0 extra: no new provider, no paid vision/OCR/TURN, no paid fallback. WebRTC remains STUN-only. The Qwen reader stays off unless the operator enables it.
- Pictures and video are never stored. Pages live in the browser as object URLs and are revoked on leave; only text lines and verdicts are saved to the learner's existing local `work` records (a test asserts no `data:image` in storage). The straightened page is sent to the reader only; nothing is logged with it.
- Supabase RLS and all server gates are untouched. No keys reach the browser. The doubt route is same-origin only and validated with zod.

## 9. Files changed

New: everything under `src/lib/handwriting/`; `src/components/work/{LiveTest,UploadPaper,LiveOverlay,MarkLayer,TeacherPanel}.tsx`, `useWorkTeacher.ts`; `src/app/test/written/{live,upload}/page.tsx`; `src/app/api/work/doubt/route.ts`; tests `tests/unit/handwriting-evaluate.test.ts`, `tests/unit/handwriting-tracking.test.ts`, `tests/e2e/written-modes.spec.ts`, `tests/e2e/written-screens.spec.ts` (runs only with `SHOTS=1`); screenshots in `docs/screenshots/written/`.
Changed: `src/app/test/written/page.tsx` (now the two-card choice), `src/components/work/Camera.tsx` (inline mode), `src/app/globals.css` (inline camera and overlay styles), `src/components/ui/Icon.tsx` (camera, upload), `src/lib/work/check.ts` (additive `detail`), `tests/e2e/camera.spec.ts` (rewritten for Live Test), `tests/e2e/phone-camera.spec.ts` (Live route, stop-then-check).
Note: the full-screen shutter mode of `Camera.tsx` still exists but no page uses it now.

## 10. Tests actually run

See the "Results" block appended below by the final run (numbers there are from real runs, not estimates).

**Simulated, not real device:** fake camera device looping a still picture; fixture JPEGs of a font; a second Chromium window standing in for an Android phone; the browser speech APIs are the test doubles that already exist.
**Real device results: none.** No real Android-to-Mac pairing, no real webcam, no real child's handwriting, no real TURN-less network test was run by this session.

## 11. Known limitations

- Reader accuracy on real children's handwriting is unmeasured. Apple Vision is built for printed text and reads neat handwriting reasonably; messy or small writing, pencil, and ruled lines can produce wrong characters. The student can correct every line and a low-confidence line is never marked wrong.
- The device reader needs a Mac. Elsewhere only typed steps (or the Qwen reader, if the operator turns it on) work.
- The very first read after a clean test-results folder compiles the Swift reader (up to about a minute), which can time out the first tests of a heavily parallel run.
- Only arithmetic (+, −, ×, ÷, fractions, decimals, brackets) is checked by calculation. Word problems, geometry drawings, and long division layouts are not understood; they are noted, not judged. Other subjects need a typed answer key.
- Paper detection assumes a lit sheet against a darker background and a moderate tilt.
- The reading of a page takes seconds, so a mark appears after the pause, not while the pen moves. That is deliberate.
- Tamil and Telugu teacher lines need native review. Speech recognition in those languages depends on the browser or the server voice setup.
- Live Test results are not yet written into the learner report beyond the existing `work` record.

## Results (real runs, 4 December 2026)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npx eslint .` | clean |
| `npx vitest run` | 67 files, 1,211 tests passed (new: `handwriting-evaluate` 14, `handwriting-tracking` 23: homography and coordinate transforms, paper detection, tracker lock / lost / reacquire, change debounce, job staleness, teacher flow, perspective warp, multi-page merge) |
| Production build for e2e | succeeded |
| Full Playwright run (last) | **195 passed, 5 skipped, 2 failed**. The two failures are on the landing page `/` (`learning.spec.ts` "Learn and Test are the two main actions", and the axe check on `/` reporting `region` on `.hm-*` elements). Those elements come from a landing-page commit (`ea5ed63`) made by another session while this one ran; this work does not touch the landing page. Not fixed here |
| New and changed written-work specs (`written-modes`, `camera`, `phone-camera`) | all pass in that run |
| Earlier full runs | The reader-using tests timed out ("Reading the file took too long") when four workers loaded this Mac at once; they passed alone. Fixed by merging the two upload tests into one and by not reading a page in the phone test. One unrelated Gemini doubt test failed once under that load and passed in the next run |
| Screenshots | `docs/screenshots/written/` at 1280, 820 and 390 widths (`SHOTS=1 npx playwright test --project=chromium tests/e2e/written-screens.spec.ts`) |

Simulated, not real: fake camera device, fixture images, second Chromium window as "phone". **Real-device results: none.**

## 12. December 2026: the board, the correction, and readers that give no positions

- Live Test now has a chalkboard above the camera. With no sum chosen, one is put there when the camera comes on.
- A confirmed wrong line is ringed on the board and on the paper, with "You made a mistake here" and what should be there (`Mistake.correction`). The teacher says "It is not … It should be …".
- A second reading is taken on its own after a first sighting, so a student who stops writing still gets the mark.
- A reader that returns words but no places (the AI reader on a server that is not a Mac) gets its places from the ink rows of the straightened page (`src/lib/handwriting/rows.ts`), only when the row and line counts match.
- A phone's picture is shown when Done is pressed in the pairing window.

**Tested:** unit tests (1,220), full Playwright run (197 passed, 5 skipped), then the camera specs again with a new words-only reader test (4 passed). Camera, paper and reader input are simulated; no real child's handwriting and no real phone were tried.

**AI photo reader, 12 December 2026, switched on at the owner's choice:** `qwen/qwen3.8-27b` is now on the zero-billing allowlist (same account rule as Groq chat: no payment method). It is used only with `GROQ_VISION_ENABLED=true`, the parent's "AI reading of written work" permission, and on a Mac only if the student ticks it. Automatic reads are at least 20 seconds apart. One real call on the drawn test paper read all three lines correctly (1,902 input, 49 output tokens). The hosted site needs `GROQ_VISION_ENABLED=true` in Vercel; that has not been verified.
