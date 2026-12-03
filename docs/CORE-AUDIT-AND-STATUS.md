# Core audit and status, 3 December 2026

Written after reading the actual code, not the earlier reports. Decision taken with the owner: **spending stays at
₹0**, so no paid voice, speech or model service was added or tested.

## 1. What the code really is (verified)
| Part | Where | Size | Verdict |
|---|---|---|---|
| Session controller (lesson stack, interruption, resume, request cancel) | `src/lib/classroom/director.ts` | ~650 lines | Sound. Keeps lesson position, cancels outdated runs. **Keep.** |
| Microphone, voice activity, recording | `src/lib/speech/vad.ts`, `capture.ts`, `recognizer.ts`, `useListening.ts` | ~1000 lines | Works; one microphone session at a time. **Keep.** |
| Speech to text | `src/lib/voice/groq.ts` (+ four other provider adapters, blocked by the ₹0 mode) | small | Fixed this week (larger model, detection, script check). **Keep.** |
| Teaching brain | `src/lib/teaching/*`, `src/lib/ai/groq.ts` | ~2600 lines | Has intent (simpler, another example, repeat), tried-method memory, history. **Keep.** Quality of explanations is the model's: not benchmarked (see 4). |
| Speaking | `src/lib/speech/narrators.ts`, `voices.ts` | ~400 lines | Sentence by sentence, never uses a wrong-language voice, falls back to captions. Tamil and Telugu depend on voices the **device** has; the only server voice (Groq) is English. **Limit, not a bug.** |
| Teacher face | `src/components/classroom/Teacher.tsx` | 24 lines | Was a small SVG whose mouth moved whenever a lesson was "teaching", even in silence. **Replaced the signal (section 2).** |
| Board and scenes | `src/lib/scene`, `src/lib/animation` | ~1400 lines | Declarative, validated; not touched. |
No duplicate speech stacks were found running at once. Nothing was deleted: no replacement was needed.

## 2. Changed in this step
The mouth is now driven by real sound, not by lesson phase.
- `Narrator.speak` takes `onSound(on)`; `SentenceNarrator` reports true when a sentence really starts, false at the
  end of each sentence, on pause, on cancel, and when the voice fails and captions take over.
- `Director` keeps `state.sounding`; the face shows **speaking** only while it is true, a calm **explaining** pose
  (gentle sway, mouth closed) while a step runs without sound, **waiting** during a check question.
- New "explaining" label in English, Tamil and Telugu. Tests: two new narrator tests; 1028 unit tests, type check,
  lint, production build and 125 browser tests pass (2 skipped, no speech recognition in WebKit/phone).
Not done: lip shapes, hand gestures and per-word timing. The browser's own voice reports word boundaries but not
sound level, so the mouth follows sentences, not syllables.

## 3. Status of each phase
| Phase | Status |
|---|---|
| 1 Audit | Done (this file). |
| 2 Re-architecture | **Not done, deliberately.** The audit found the separation already exists (controller, narrator, recognizer, scenes). A rewrite would risk the working lesson, interruption and security code for no verified gain. |
| 3 Speech recognition | Improved earlier (see the two Tamil/Telugu reports). **No benchmark against other providers**: they cost money. **No real human recordings.** |
| 4 Teaching brain | Not re-engineered. `gpt-oss-120b` gave correct Tamil/Telugu answers in the live tests. **No model comparison done.** |
| 5 Natural voices | **Blocked by ₹0.** A neural Tamil/Telugu voice needs a paid service or a self-hosted model. |
| 6 Interruption | Existing and tested in the browser suite; unchanged. |
| 7 Animation | Mouth now follows real sound (section 2). Facial expressions, gestures and lip shapes not built. |
| 8 Streaming | Teaching already streams step by step; speech is per sentence. Voice streaming needs a streaming voice service. |
| 9 Real-speech testing | **NOT VERIFIED.** Only synthetic voices. No real microphone, children or native speakers were available. |
| 10 Privacy and cost | Unchanged and enforced by the zero-billing mode. No per-session cost report: free tier has no price to measure. |
| 11 Cleanup | Nothing obsolete was found to remove. |

## 4. What would be needed to go further
1. Real recordings from consenting speakers (Tamil, Telugu, Indian English) to measure real accuracy.
2. A voice budget, or accept device voices. Options: a paid neural voice with a hard cap; or free open-source
   voices (quality unmeasured).
3. A native-speaker review of pronunciation.
4. A model comparison, which also needs paid keys beyond Groq's free plan.
