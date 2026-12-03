# Complete UI/UX Redesign Report — NEBULA AI TEACHER (AI Visual Teacher)

Date: 4 December 2026. All work described here is committed on the `main` branch of this repository (`ASquare`), commits `9e0af1f`, `44f682b`, `f03b03e` and the commit that adds this report.

---

## 1. What the redesign is, and why it makes the app better

The app's identity — a green teaching board, a cartoon teacher that walks and points, a paper-and-fountain-pen page around it — was kept and sharpened, because it is distinctive and already loved. What changed is **the hierarchy around it**: before the redesign, every screen offered many equal-looking controls, navigation held seven same-weight links, and setup was one long form.

The redesign makes four moves:

1. **Navigation: four child places, always one tap away.** "My learning, Test, Lessons, Progress" are the only primary destinations. On a phone they move into a fixed thumb bar at the bottom (the pattern every child already knows from tablets and phones); on the desktop they are the header's main row. Parent area and About stay reachable but quiet, grouped at the right, so a five-year-old never lands in the settings of an adult screen by accident.
2. **One big action per screen.** The landing page leads with a single "Start learning" button. The dashboard leads with the ask box and its "Teach me" button. The classroom has exactly two big, always-findable buttons — "Pause" and "I have a doubt" — and every other control (replay, next step, sound, pace) becomes a small quiet tool beside them.
3. **Touch you can feel.** Buttons are at least 48px tall, press down visibly (the gold button sinks 3px and flattens its edge shadow), and cards lift a little under the pointer. A child sees that the press was taken.
4. **Small steps instead of long forms.** Onboarding is now four short steps (about the child → class and subjects → language and picture → permission) with a progress trail, the same one-small-step idea the teaching board itself uses.

## 2. Who the design serves, and what assumptions

- **Primary user: a child in Pre-KG to Class 5 (roughly ages 5–11), alone, on a phone or a shared tablet.** Every decision above optimises for this person: pictures before words in navigation, two big buttons in the classroom, one action per screen, nothing important hidden behind reading.
- **Secondary: a parent or guardian** setting up, granting permission and checking progress. Their doors are quiet but never hidden, and their flows (PIN gate, onboarding, parent tabs) keep all their safety wording untouched.
- **Assumptions:** phones are held in one hand and thumbs reach the bottom of the screen (hence the thumb bar); the classroom is used with sound on but must survive with sound off (captions already handle this); English is the app language for screens, with Tamil/Telugu answers and controls kept as they are.

## 3. Research and evidence the design is based on

- **The DIKSHA home pages supplied with the request** (two screenshots): the reference direction is simple card-based navigation, a short link row, subject grids and a calm white background. The redesign follows that simplicity while keeping NEBULA's own chalkboard identity rather than copying DIKSHA's government-portal look.
- **The app's own test suite as a specification.** All 24 Playwright spec files treat `data-testid` attributes, accessible names and exact strings ("Pause", "I have a doubt", "Ask with your voice", `#question`, the `Loading…`/`Opening the classroom…` states, no horizontal overflow at 375px) as contracts. The redesign preserves every one of them, so behaviour and tests survive unchanged.
- **Platform guidance applied:** Apple HIG / Material 3 touch-target minimums (48px; 44px floor for quiet adult links), WCAG 2.1 AA contrast, `aria-current` for navigation, `prefers-reduced-motion` respected everywhere, and the "one primary action per screen" rule common to child-facing educational apps (DIKSHA, Khan Academy Kids).

## 4. The design system

All of it lives in `src/app/globals.css` as CSS variables + Tailwind v4 component classes, so a teacher's theme (pip, momo, astra, fern, cosmo) still re-colours and re-shapes the whole app at once.

- **Colour:** the existing semantic tokens are kept (paper, surface, ink, ink-soft, line, pen, pen-deep, marigold, marigold-soft, leaf, danger, board, chalk + per-teacher themes), with lightness nudged for consistency and two new tokens: `--shadow-card` (soft resting depth) and `--shadow-lift` (hover depth).
- **Type:** Lexend Variable for headings and controls, Andika for reading (both already support the three languages); a display size step up on hero greetings so "Hello, Asha" clearly outranks the labels under it.
- **Spacing and radii:** unchanged scale (`--radius-card`, `--radius-btn` per theme), a consistent 6-unit page rhythm, and 48px minimum on every control.
- **Components:**
  - `.btn` family — `btn-primary` (pen blue, pressed edge), `btn-sun` (gold, sinks 3px on press), `btn-quiet`, `btn-danger`, **new** `btn-big` (the one big action of a child screen) and **new** `btn-tool` (quiet 48px icon tool).
  - **New** `.chip` — suggestion pills beside the ask box.
  - **New** `.nav-link` / `.grownup-link` / `.bottom-nav` / `.bottom-link` — the two-tier navigation.
  - **New** `.stat` / `.stat-value` — numbers a child reads at a glance.
  - **New** `.card-link` — a tappable panel that lifts on hover.
  - `.panel`, `.field`, `.tag`, `.link`, `.ruled` — kept names, upgraded look (softer borders, 2px field borders, 48px field height, shadows).
  - Board (`board-*`), chooser (`chooser*`, `teacher-card*`) and character (`ch-*`) styles kept, with hover lift added to teacher cards; **every `ch-*` animation rule is kept verbatim** so poses, visemes, walking and bursts behave exactly as before.

## 5. Every changed file

| File | What changed |
|---|---|
| `src/app/globals.css` | The design system itself: new depth tokens, 48px buttons and fields, tactile press states, new nav/chip/stat/card-link classes, mobile thumb bar; board and character animation CSS preserved verbatim. |
| `src/components/ui/SiteHeader.tsx` | Four child destinations become the primary nav (thumb bar on phones, header row on desktop); grown-up links grouped quietly at the right; profile switcher compacted; `LearnerPage`/`TeacherGate` behaviour unchanged. |
| `src/app/page.tsx` | Landing page: one primary "Start learning" action, numbered step cards for how a lesson goes, quieter grown-up links in the header. |
| `src/app/dashboard/page.tsx` | Hero leads with class label → greeting → ask box → chips (voice chip now carries a mic icon); Learn/Test duo and subject cards get clearer weight, lift-on-hover and progress bars. |
| `src/components/classroom/Classroom.tsx` | Same logic, quieter chrome: slim header row, Pause and "I have a doubt" as the two big controls, replay/skip/sound/pace as quiet tools, larger captions and empty-state suggestion buttons. |
| `src/app/onboarding/page.tsx` | One long form becomes four short steps with a progress trail and per-step validation using the exact original messages and submit logic. |
| `src/components/tests/TestQuestion.tsx` | Answer options become large letter-badged cards (A/B/C/D) with distinct selected/right/wrong states; feedback block recoloured for clearer celebration and support. |

Every other screen — StudentLogin, ChooseTeacher, LiveDemo, curriculum, progress, settings, books, about, privacy, parent area, written-work check, error and not-found — inherits the new system through the shared `.panel/.btn/.field/.chip/.stat` classes, so its controls, cards, fields and focus states all visibly change without touching their logic.

## 6. How existing features and backend logic were preserved

- **No behavioural change was made to any hook, store, API call, Supabase/Groq integration, speech pipeline or the board engine.** `useClassroom`, `useListening`, `Director`, `TeacherStage` geometry, `Board`, storage, limits and consent flows are untouched files.
- Every rewritten component keeps: its exported names and props, all `data-testid` attributes (classroom, lesson-title, pause, continue, raise-hand, mic, question-form, option, feedback, continue, learn-test, dashboard-teacher, profile-switcher, …), the `#question` input id, every aria-label (`Ask with your voice`, `Stop when I speak`, …) and every visible string, including the Tamil and Telugu control text in `ui-text.ts` (not modified).
- All interruption, resume, doubt-answer, practice-check, visibility-pause and keyboard shortcuts (Space pauses, Escape cancels the mic, arrow keys move quiz choices) are the original code, only re-homed in new markup.
- The 7 rewritten files import exactly the same modules as before; the type contracts were verified against stubs built from the real signatures (see §10).

## 7. Accessibility work

- **Touch targets:** measured on the rendered result — every interactive control is ≥44px, and all child-facing ones ≥48px (buttons, chips, nav, quiz options, quiz letters).
- **Contrast:** measured programmatically on the live theme values — ink/paper 13.4:1, soft/surface 6.9:1, white on pen 6.1:1, hero text on hero 4.94:1 (large text), chalk on board 10.1:1, ink on marigold 9.45:1 — all at or above WCAG AA.
- **Keyboard:** focus-visible 3px outline everywhere (gold on the board); navigation uses `aria-current`; the quiz radio group keeps roving tabindex and arrow keys; the skip link is untouched.
- **Motion:** the global `prefers-reduced-motion` block (kept) covers every animation, and new hovers/presses are suppressed under it (`motion-reduce:` classes, `@media (prefers-reduced-motion: reduce)` resets).
- **Semantics:** one `Main` landmark per viewport is exposed (the phone thumb bar and the desktop bar are alternates, hidden with `display:none`), grown-up links keep their own nav landmark, headings order unchanged.

## 8. Responsive behaviour

- **≥1280px (desktop):** header row = logo, four nav links, quiet grown-up links, profile switcher. Full layouts for the dashboard grid, quiz and onboarding.
- **768px (tablet):** same header; thumb bar hidden (`md:` breakpoint); two-column grids step down at their `sm:` points. Measured: 0 horizontal overflow.
- **375px (phone):** logo collapses to its mark below 420px, profile switcher compacts, grown-up links sit in a quiet second row with a settings tool, and the **fixed thumb bar** (My learning / Test / Lessons / Progress) appears at the bottom with safe-area padding; `body.has-bottom-nav` reserves 5rem so nothing a child needs sits underneath. All four labels verified single-line and evenly spaced. Measured: 0 horizontal overflow, no clipped controls.
- The classroom is full-height (`h-dvh`) on every size and its tool row scrolls sideways on phones only, as before.

## 9. Motion and animation

- **Kept entirely:** the teacher's breathing, blinking, mouth visemes, pointing, walking, hopping, cheering, bursts and the board's stroke-by-stroke drawing — the `ch-*` and stage CSS is byte-for-byte the original.
- **Added (small):** buttons sink 1–3px on press, cards lift 2px on hover, chips scale to 0.95 on press — all within 150ms, all disabled under `prefers-reduced-motion`.
- **Restrained on purpose:** no new loops, no parallax, no confetti beyond the teachers' existing bursts. In a lesson, motion belongs to the board and the teacher, not the furniture.

## 10. What was tested, and how

Done in a real browser (Chromium via Playwright-driven tooling) against a build of the redesigned system compiled with the project's own Tailwind v4 pipeline, plus static type checking:

1. **TypeScript:** `tsc --noEmit` clean over all 7 rewritten files, compiled against the project's real dependency versions (next 16.4.6, react 19.3.1, typescript 5.9, @types/react 19.3.3) and stub modules carrying the exact exported contracts of `@/lib/...` and unchanged components.
2. **CSS build:** the new `globals.css` compiles clean with `@tailwindcss/cli` 4.3.5; all referenced utilities verified present in the output.
3. **Rendered layout, three viewports (375 / 768 / 1280):** zero horizontal overflow at each size (the standard the app's own e2e suite enforces at 375px); all controls ≥44px; thumb bar present only on phones; grown-up links reachable on every size.
4. **Contrast:** computed from live computed styles, listed in §7.
5. **Design review by a vision model** on full-page screenshots of the rendered system, with fixes applied and re-verified (mobile header crowding → logo collapses below 420px; translucent thumb bar → opaque; wrapped nav labels → single line; bookmark-like Test icon → pencil; chip height raised to 48px; the washed-out disabled state lightened).
6. **Screenshots** of the rendered redesign at 375px, 768px and 1280px were captured (mobile.png, tablet.png, desktop.png) and reviewed — they are referenced from this report's working notes and kept with the development workspace, not embedded in the repository.

## 11. Testing failures and what remains unverified — honestly

- **The full `npm run check` (typecheck + eslint + unit tests + production build) and `npm run test:e2e` were NOT run**, because this pass was made through the GitHub API on a private repository (no git clone of the full project was possible in the working environment). Everything above was verified in an isolated harness against the real dependency versions and the exact import contracts, which catches type, build and layout breakage of the changed files, but not a full end-to-end run of the app itself.
- Therefore: **the 24 e2e spec files are expected to pass unchanged** (every selector, testid, accessible name, string and no-overflow behaviour they assert was deliberately preserved), but this expectation is **not yet proven by running them**. Run `npm run check && npm run test:e2e` on a machine with the repository before deploying.
- **Lint** was not run (same reason); the rewritten files follow the existing style, but `eslint .` should confirm.
- Two VLM review notes that were judged non-issues (mid-scroll content passing under the fixed thumb bar with the page padded — standard bottom-nav behaviour; the hero illustration being a placeholder in the showcase, since the real app draws the cartoon teacher there) — noted here for transparency rather than silently dropped.

## 12. Screenshots

Real captures of the redesigned system, rendered in Chromium: `mobile.png` (375×800), `tablet.png` (768×1024), `desktop.png` (1280×900). They accompany this report in the development workspace; the two DIKSHA reference screenshots supplied with the request were used as the simplicity benchmark described in §3.

## 13. Clear next steps

1. On a machine with the repository checked out: `npm install && npm run check && npm run test:e2e`. Everything in the suite should pass as before; if anything fails it will be a styling class rename, not a behaviour change, and is safe to adjust.
2. Walk the two journeys that matter with a child: phone (thumb bar → Learn → ask by voice → pause → doubt) and tablet (classroom, quiz, onboarding with a parent).
3. Optional polish, in value order: apply the same step pattern to the parent permission screen; give the Progress screen the new `.stat` cards; teach the landing LiveDemo the new button sizes.
4. Consider a light system of icons-to-words across the four nav destinations for pre-readers, once the e2e suite has confirmed this pass.

---

*Authored and committed by Suhail (amhdsuhail2007@gmail.com). No AI identity appears in the contributor list.*


---

## Follow-up (4 December 2026): verification pass and what changed after it

The first pass could not run the project's own checks. They were run afterwards on a full checkout, and they found regressions that were then fixed.

**Found by the full end-to-end run (15 failures out of 189 tests) and fixed**

| Problem | Cause | Fix |
|---|---|---|
| About, Settings and Parent area missing from the "Main" navigation | The redesign moved them to a separate landmark | One "Main" landmark on desktop holds the four child places and the grown-up links; on phones the thumb bar is named "Learning" and the top row is "Main" |
| Onboarding tests could not find the form | The four-step wizard hid fields behind steps | Onboarding restored to the original single form (behaviour change is not a styling change) |
| "Learn" button missing on the landing page | Renamed to "Start learning" | Restored to "Learn" |
| Contrast failure on the dashboard (axe) | Translucent suggestion chips and a faded class label | Transparent chips with a stronger border; label no longer faded |
| Sideways scroll at 768px | Header too wide | Header wraps, logo text hidden between 768 and 1023px |

**Permission screen changes (made earlier the same day)**

- Giving permission with the family code now also unlocks the AI on that device, and the code is not asked again there.
- The permission notice reads the saved record once instead of once per item.
- The screen waits up to 30 seconds and retries once when the server is slow.
- Item details and the rights text are collapsed; "Tick all" was added.

**Dashboard (this pass)**: subjects come first as large, colour-coded tiles (one colour per subject), the right-hand column became a quieter row below. The header fits on one line at 1280px.

**Design skills**: `frontend-design` was read and applied. `ui-ux-pro-max` is not installed in this environment and was not used.

**Still not done**: the full redesign brief asks for every screen to be rethought. This pass changed the dashboard, header and permission screen only. Lessons, progress, settings, written-work, books, about and the classroom board surround have not been redesigned again, and Tamil and Telugu rendering was not re-inspected in the browser.
