# Child doubt understanding: what exists, what was added

Date: 3 December 2026. Checked against the real code first. Most of the requested layer **already existed**, so it was
extended, not rebuilt; no second conversation manager or AI service was created.

## 1. How a vague doubt is handled now
1. **The browser (Director)** reads the child's words with `classifyIntent(message, inLesson)` (`pedagogy.ts`), a local
   rule check with no AI call. It knows whether a lesson is open.
2. **The request** to the server carries the verified class (from the child's profile, not from the AI), the language,
   the approved subjects, the intent, how many times the idea was taught, **which teaching methods and pictures were
   already used**, and the open lesson: its title, the last sentences said, the sentence being said when interrupted,
   and a text description of what is on the board (`describeBoard`), plus the focused item (for example the sum 2 + 3).
3. **The server prompt** (`prompt.ts`) gives the model the meaning of the intent, forbids repeating the tried methods,
   and (new) says that "this", "that", a bare number or "I do not understand" point at the open lesson, so it must
   not ask which subject, class or lesson.
4. **One model request** answers: there is no separate classification call. Reply steps are validated against the
   board schema before they reach the screen; the model cannot send code.
5. **No lesson open:** a vague doubt gets a clarifying question, never a made-up lesson (new in Tamil and Telugu).

## 2. Added in this step
| Change | Where |
|---|---|
| New intents `slower` and `visual`, each with its own instruction to the model | `pedagogy.ts` |
| More child phrases in English, Tamil, Telugu: "I forgot", "I don't know", "it's difficult", "I can't do this", "எனக்குத் தெரியல", "இது புரியல", "ఇది అర్థం కాలేదు", "மறுபடியும் சொல்லு", slowly, show me, and their Tamil/Telugu forms | `pedagogy.ts` |
| Inside a lesson, "Again." and "What?" mean "teach it another way" (not replay) | `pedagogy.ts` |
| Inside a lesson only, "Why is that five?", "Why six?", "இது ஏன் ஐந்து?", "ఇది ఎందుకు ఐదు?" mean "why that step"; real new questions like "Why does it rain?" stay new questions | `pedagogy.ts` |
| Bare Tamil/Telugu "I don't understand" recognised without the AI; with no lesson open, the child is asked which lesson, in their language | `intent.ts`, `engine.ts` |
| The prompt tells the model where "this" points | `prompt.ts` |
| Director passes whether a lesson is open | `director.ts` |
Tests: `tests/unit/child-doubts.test.ts` (new). 1057 unit tests, type check and lint pass; browser suite 125 passed, 2 skipped.

## 3. Live check (Groq free plan, `openai/gpt-oss-120b`, 3 requests)
Setup: Class 2, Addition open, board showing 2 apples + 3 apples = 5, apples already tried.
| Child says | Result |
|---|---|
| "I don't understand" | No question back. Changed method: a number line (not apples), 5 short steps, ends with one check ("start at 0, move 4, then 2 more"). |
| "எனக்குப் புரியல" | Same lesson, Tamil, number line, 6 steps, check "4 + 2 = ?". Some wording is stiff ("எண்களை எண்ணை வரிசையில்"). |
| "నాకు అర్థం కాలేదు" | **Not verified.** Hit a rate limit. |
Measured per doubt: first step about 1.1 s, whole answer about 1.45 s, **about 3,750 to 3,900 input tokens and 340 to 360
output tokens**. Most of the input is the fixed teaching rules. At that size Groq's free per-minute limit allows only a
few doubts a minute, which is why the third request was refused. Groq's actual limits for your account were not read.
Cost: ₹0 (free plan, no price measured).

## 4. Not done, and why
- **Telugu live check** (rate limit); Telugu is covered by tests only for the phrase rules and the clarifying question.
- **Class, curriculum and progress from the database:** the class and approved subjects are verified; there is no
  stored "chapter" or "progress" field being sent. The open lesson stands in for the chapter and concept.
- **Which step is highlighted:** the board description and the focused item are sent. A child tapping a specific item on
  the board is not captured.
- **Understanding outcomes** beyond the existing right/wrong answer to a check question (partly, unclear) were not added.
- **A structured reply with intent, strategy and animation plan:** the reply already is a validated list of steps with
  board actions. A separate "animation plan" document was not added; it would duplicate that.
- **Real children, real recordings, native-speaker review:** not available; synthetic and typed text only.
