# Adaptive teaching and AI-built pictures (2 December 2026)

## Root causes found in the code

1. **The cache served the explanation that had failed.** `replyKey` in `src/lib/teaching/engine.ts` ignored how many times a child had asked, so a second "I don't understand" at the same step returned the first answer again.
2. **Nothing remembered how an idea had been taught.** A doubt carried the lesson and the last four questions, but not which approach or pictures had been used, and the prompt never said to change the approach.
3. **"Say it again" and "I don't understand" were one thing.** Both were a "vague doubt".
4. **The pictures came from a closed list.** The AI could only choose from 25 fixed visual kinds, and the local picture selector (`src/lib/animation/storyboard.ts`) added one of 83 prepared pictures by keyword, even over what the AI had drawn (seen in a screenshot of this work: a prepared fraction circle appeared beside the AI's own apples).
5. **Built-in lessons answered follow-ups.** For English sums, fractions, letters and shapes, a follow-up that was not "vague" was answered by the same fixed lesson.

## What was built

| Part | Where |
|---|---|
| What the child is asking (new question, repeat, example, not understood, deeper, other method, solve a step, why), in English with the commonest Tamil and Telugu phrases | `src/lib/teaching/pedagogy.ts` |
| The AI names its approach on its first line (`strategy`: name, method, why); it is checked, kept short and stored with the section | `engine.ts`, `protocol.ts`, `director.ts` |
| Ideas have a "thread". A follow-up joins the idea it follows; a new question starts its own. Each request carries what was tried (approach and kinds of picture) | `src/lib/classroom/director.ts` |
| The prompt tells the AI what was asked and not to reuse what was tried; picture choice is by idea, never by habit | `src/lib/teaching/prompt.ts` |
| The cache key includes the follow-up kind, the attempt and what was tried | `engine.ts` |
| Follow-ups go to the AI instead of a repeated built-in lesson | `engine.ts` |
| "Say that again" replays the sentence on the board with no new request | `director.ts` |
| A **stage**: the AI builds a picture from icons, shapes, equal parts (pie or bar), particles with motion, text, arrows and boxes, then gives the stage again in later steps. Moved objects glide, changed ones fade, new ones appear | `src/lib/scene/schema.ts`, `reduce.ts`, `src/components/board/visuals-stage.tsx` |
| A prepared picture is no longer laid over a stage the AI built | `storyboard.ts` |

The AI's output is checked against a typed schema before anything is drawn (no code, no markup, no links, at most 24 objects). A reply that does not pass is dropped step by step, as before.

## Tests

- Unit: 40+ new tests (intents, prompt, stage contract, strategy memory, server behaviour, prepared pictures).
- Browser, with the labelled mock teacher: a first explanation, then "I don't understand" twice gives three different pictures (real things, a pizza cut into parts, a story), each request carries what was tried, and the first lesson then finishes. Another example and "say that again" send no new answer; the stage fits a phone width and holds still when paused. Screenshots are in `docs/screenshots/adaptive/`.

## What is verified and what is not

- **Verified (mock and unit):** intent detection, the strategy memory, the request contents, the cache fix, validation, the stage renderer, resume after doubts.
- **Not verified:** how well a real AI (Groq or Gemini) chooses approaches and writes stage plans. **Live requests used: 0.** The prompt asks for it; a real lesson is the test.
- **Not done:** the AI's comprehension question is the existing one-question check; there is no extra logic that reads a wrong answer to pick the next method. Narration is synchronised per step (each sentence with its drawing), not per word. Animation of a removed object is an instant disappearance.
