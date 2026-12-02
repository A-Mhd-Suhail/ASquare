# Teaching animations

The board now draws a **picture that explains the idea** while the teacher speaks: seeds that grow, rain that falls, apples that walk in and are counted. The picture is chosen on this computer from the class, subject, topic, the question and the teacher's own words. No extra AI request is made, nothing is generated at run time, and nothing the AI sends is ever run as code.

Everything below was tested with **mocked lessons** (hand-written fixtures and the labelled mock AI). No real AI service was contacted.

## How it works, in plain words

1. The child asks (or opens a topic). The teacher's steps arrive as before.
2. `storyboard()` (`src/lib/animation/storyboard.ts`) reads the question, the curriculum topic, the class and each sentence the teacher says, and picks a **style** from the catalogue (`catalog.ts`). It is a pure function of the steps seen so far, so replaying, pausing, a doubt and resuming always give the same board.
3. Each style is a list of **parts** (for rain: sun and sea, evaporation, cloud, rain, collection). A part appears in the step where the teacher mentions it, timed to where in the sentence it is named. If the words are in Tamil or Telugu and no word is recognised, the parts still appear one after the other, so the picture always finishes.
4. The picture is drawn by the same GSAP step timeline as everything else, so **pause freezes the exact frame, a doubt gets its own picture, and resuming continues from that frame**. Reduced motion shows each part finished at once.

Rules that keep it calm and safe:

* A lesson may use up to three pictures in sequence (for example day and night, then the Moon).
* Built-in lessons and safety messages are left exactly as they were (they already have careful drawings).
* If the teacher has already drawn the idea (for example objects for an addition), nothing is added on top.
* If the question has numbers, only a picture of exactly those numbers is shown, never a stock example. If nobody gave numbers, a small example is used and is labelled as the picture of the idea.
* Nothing is shown for a sentence about something else, for a refusal, or for a message about a child's safety.
* For Tamil or Telugu answers, English headings and labels are left off the picture (the English words that an English lesson teaches, such as nouns, stay).
* Only fixed words from the app are drawn. A child's own words are never written large on the picture.

## Question to animation

| Question (class used in test) | Picture chosen | What happens |
|---|---|---|
| What is 5 + 3? (Class 1) | Built-in lesson, upgraded objects | 5 objects; 3 walk in from the side; each of the 8 is ringed and counted; number line hop; equation |
| How does a plant grow? (2) | `plant-growth` | seed falls into soil, roots reach down with water, sprout, stem, leaves and flower |
| Why does rain happen? (3) | `rain` | sun warms the sea, vapour rises, cloud forms, drops fall, water flows back |
| What is a noun? (1) | `nouns` | people, places and things drop into three labelled boxes and their names are underlined |
| What is multiplication? (2) | `multiply` | one basket, equal baskets, 4 + 4 + 4 = 12, then 3 × 4 = 12 |
| What is 45 + 38? | `column-add` | handwritten column sum, ones first, carries appear |
| What is 9 - 4? | `subtract` | 9 objects, 4 walk away, the rest are counted |
| Share 12 mangoes among 3 children | `divide` | mangoes travel from a pile to the plates |
| What is 3/4? | `fraction` | circle cut into equal parts and shaded |
| Why do plants need sunlight? | `photosynthesis` | leaf with sunlight, water, air, food and oxygen |
| Why do we have day and night? | `day-night`, then `moon` | Earth spins in the Sun's light; moon shapes |
| What is the solar system? | `solar` | planets swing round the Sun |
| Life cycle of a butterfly / frog / hen | `cycle` layout | egg, young, resting, adult around a ring |
| What is a food chain? | `food-chain` | arrows from grass to grasshopper to frog to snake to eagle |
| Where do animals live? | `habitat` | animals move into forest, water, desert and tree homes |
| How is a shadow formed? | `shadow` | torch, ball, shadow that grows when the ball comes closer |
| What does a magnet attract? | `magnet` | pins pulled in, wood and paper ignored, unlike poles attract |
| States of matter | `matter` | tightly packed, sliding, flying particles with heat |
| How do we recycle waste? | `recycle` | items drop into bins |
| Kinds of transport | `lanes` | vehicles travel along road, rail, water and air strips |
| What is a verb / adjective / adverb | `actions`, `describe`, `panels` | a child runs, jumps, eats, reads; words fly to a ball; slow turtle, quick rabbit |
| How do I make a sentence? | `sentence` | word tiles walk into order; capital letter and full stop highlighted |
| Tell me a short story | `story` | beginning, middle, end with two friends and speech bubbles |
| Teach me about angles | `angles` | an arm swings open: acute, right, obtuse |
| மழை ஏன் பெய்கிறது? / మొక్క ఎలా పెరుగుతుంది? | `rain` / `plant-growth` | same pictures, with no English words on them |
| Why is the sky blue? | none | nothing is added rather than something generic |

## Styles implemented (83)

* **Mathematics (26):** putting together, taking away, equal groups, sharing, written column addition and subtraction, number line hops, fractions, parts of a hundred (percent and decimals), perimeter, area, volume with cubes, angles, slide-turn-flip, patterns, shapes, clock, money, measuring, place value, bar chart, comparing, counting, factors, big and small, colours.
* **Science (21):** plant growth, parts of a plant, photosynthesis, water cycle and rain, states of matter, solar system, day and night, Moon shapes, light and shadow, magnets, simple machines, force and motion, breathing, digestion, five senses, body parts, separating mixtures, three life cycles, air.
* **EVS (16):** food chains, food sources, balanced plate, hygiene, habitats, how animals move, living and non-living, recycling, natural resources and saving water, transport, community helpers, family, maps, weather and seasons, nature scene.
* **English (20):** letter tracing, phonics, word building, rhymes, sentences, nouns, pronouns, verbs, adjectives, adverbs, singular and plural, tenses, prepositions, joining words, punctuation, picture story, direct and indirect speech, comprehension, paragraph planning, letter writing.

Subjects: English, Mathematics, Science (inside `evs`) and EVS only. Classes: Pre-KG, LKG, UKG and Classes 1 to 5. A unit test checks that **every topic in `src/lib/curriculum` for all eight classes finds a picture in its own subject**. No topic or NCERT mapping was invented: pictures are chosen from the words of the topic's own title and prompt.

The class changes the choice: a sum too big to count as objects (more than the class's object limit) is written out in columns; numbers above what a picture can hold get no picture.

## Pictures

Before (the app as it was, same mocked lessons) and after, in `docs/screenshots/animations/before/` and `docs/screenshots/animations/after/` (24 matching names, for example `plant-growth.jpg`, `rain.jpg`, `noun.jpg`, `multiplication.jpg`, `sum.jpg`, `rain-tamil.jpg`).

## Tests and results

| Check | Result |
|---|---|
| Unit tests (`npm test`) | 801 passed (730 existing, none changed, plus 71 new in `tests/unit/teaching-animations.test.ts`) |
| `tsc --noEmit`, `eslint` | clean |
| New real-browser tests, Chromium desktop and 390 px phone, ports 3401 (`playwright.anim.config.ts`) | 37 passed: five required questions, parts appear in order, pause freezes the exact frame, a doubt gets its own picture while the first waits, exact resume, reduced motion, Tamil and Telugu, phone has no sideways overflow, replay gives the same board, unrelated question gets nothing |
| All 92 existing browser tests, moved to ports 3401 to 3406 in three batches (Chromium, Firefox, WebKit, phone, mock, Gemini, providers, Groq and free-tier imitations) | 90 passed, 2 skipped (they skip by design on WebKit and phone), 0 failed |

Build used for the browser tests: `AVT_DIST_DIR=.next-anim next build --webpack`. Turbopack refuses a symlinked `node_modules`, so webpack was used here; a normal checkout builds as usual (not verified with Turbopack).

## Performance (mocked lessons, processor slowed 4 times)

| Lesson | Median frame | 95th percentile frame | Long tasks | Picture nodes |
|---|---|---|---|---|
| plant growth | 16.7 ms | 16.7 ms | 0 | 60 |
| rain | 16.7 ms | 16.7 ms | 0 | 72 |
| solar system | 16.7 ms | 16.7 ms | 0 | 77 |
| noun | 16.7 ms | 16.8 ms | 0 | 50 |
| multiplication | 16.7 ms | 16.7 ms | 0 | 54 |
| habitat | 16.7 ms | 16.7 ms | 0 | 54 |

Memory: after nine pictures built and cleared (three rounds) the page held 8.1 MB heap and 209 DOM nodes, against 7.8 MB and 291 at the start (no growth). Choosing a picture for a whole lesson takes well under a millisecond. No images or libraries are added; pictures are SVG plus emoji already used by the board. Lessons can be a little longer than before because each step now waits for its picture (at most 8 seconds, normally about the time the sentence takes to say).

## Limitations

* Choosing is by words. A sentence that names none of a picture's parts only advances it steadily, so a part can appear a little before or after it is spoken.
* Tamil and Telugu keywords are a short list for common ideas and **need a native speaker's check**. If a word is not recognised, no picture is shown rather than a wrong one.
* When the teacher already drew the idea (for example a model that draws an addition with objects) nothing is added. The local planner's own drawings (one group of counted objects, a sentence in a note) are not replaced: a sum then shows its objects and, separately, the planner's notes.
* A stock example is used when the question gives no numbers (for example 3 groups of 4 for "What is multiplication?"). The teacher may then use other numbers; a new picture is added when she says them, up to three per section.
* The picture knows the class only from the topic id, unless `Classroom.tsx` passes it (see step 3 below). Without it, the class defaults to Class 1 for free questions.
* Pictures use emoji characters like the rest of the board, so they look slightly different on each device.
* The app offers only Classes 1 to 5 (`CLASS_IDS`) by an earlier owner decision, and Science sits under the `evs` subject; this was not changed. The catalogue and selection still cover Pre-KG, LKG and UKG.
* Not checked on a real phone, with real speech engines, or against a real AI answer (only mocks).

## Files

Changed (existing files): `src/components/board/Board.tsx` (draws the pictures, optional `grade` prop, scroll keeps a whole picture in view), `src/components/board/ElementView.tsx` (shared drawing list, smaller notes beside a picture), `src/components/board/animator.ts` (new motions: move, count, grow, turn; timing to the sentence; 8 second cap), `src/components/board/visuals-basic.tsx` (objects walk in and are counted; sharing travels), `src/components/board/visuals-world.tsx` (column sums written step by step).

New: `src/lib/animation/{types,numbers,catalog,storyboard}.ts`, `src/components/board/scenes/{kit,maths,science,world,english,SceneCard}.tsx`, `tests/unit/teaching-animations.test.ts`, `tests/fixtures/lessons.ts`, `tests/e2e-anim/{animations,performance,screenshots}.spec.ts`, `tests/e2e-anim/lesson-routes.ts`, `playwright.anim.config.ts`, `docs/ANIMATIONS.md`, `docs/screenshots/animations/**`.

Not touched: the Green Board colours, frame and CSS, `planner.ts`, the engine, prompts, the classroom hooks, providers, approvals, spending limits and child-safety checks.

## Putting it in the main checkout (no commits, no overwriting)

The main checkout has other uncommitted edits, so do these in order and stop if a command complains.

1. From the main checkout (`/Users/suhail/Desktop/AI TEACHER`), save the five changed files as a patch and test it first:
   `git -C "<worktree>" diff -- src/components/board > /tmp/animations.patch`
   `git apply --check /tmp/animations.patch`
   If the check passes: `git apply /tmp/animations.patch` (this only changes files, it does not commit). If it complains, someone else edited the same file: apply by hand using the patch as a guide.
2. Copy the new files without replacing any that exist: `cp -Rn "<worktree>/src/components/board/scenes" src/components/board/`, `cp -n "<worktree>"/src/lib/animation/{types,numbers,catalog,storyboard}.ts src/lib/animation/`, `cp -Rn "<worktree>/tests/fixtures" "<worktree>/tests/e2e-anim" tests/`, `cp -n "<worktree>/tests/unit/teaching-animations.test.ts" tests/unit/`, `cp -n "<worktree>/playwright.anim.config.ts" .`, `cp -Rn "<worktree>/docs/screenshots/animations" docs/screenshots/`, `cp -n "<worktree>/docs/ANIMATIONS.md" docs/`.
3. Optional, recommended (one line, `src/components/classroom/Classroom.tsx`, not edited here because it is being changed elsewhere): add `grade={profile.grade}` to the `<Board ... />` element. Pictures then follow the child's class even for free questions.
4. Check: `npm run typecheck && npm run lint && npm test`, then `AVT_DIST_DIR=.next-anim npx next build` and `npx playwright test -c playwright.anim.config.ts`.
