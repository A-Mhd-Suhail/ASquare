# AI architecture audit, 1 December 2026

What existed when this audit began, what was changed, and what is still missing. "Real" means tested with the actual service or device engine. "Simulated" means tested against a stand-in written for this project.

## Found at the start

| Part | State found |
|---|---|
| Board, 25 drawing types, GSAP animation, validator | Implemented, tested locally |
| Interruption, nested doubts, resume | Implemented, tested locally |
| Built-in lessons (letters, numbers, sums, shapes, fractions) | Implemented, English only |
| Teaching adapters: Gemini, Anthropic, OpenAI compatible | Simulated. Only a deliberately invalid key had reached Google |
| Server speech: OpenAI compatible only | Simulated |
| Browser recognition | Test double only |
| Browser voices | Real engines checked once, English |
| Usage limits, quota pause, reply reuse | Implemented, tested locally |
| Accounts (Supabase), deployment | Never run |

## Problems found, and what was done

| # | Problem | Effect | Now |
|---|---|---|---|
| 1 | Gemini was the default and a key alone switched it on | Could put children on a service whose terms forbid it | Off unless written permission is recorded and both approvals given |
| 2 | No approval step before sending words to a provider or spending money | A key in the settings was enough | Privacy and spending approval per vendor, off by default |
| 3 | Browser recognition was preferred | A child's voice could go to the browser maker without anyone deciding | Only on-device recognition unless approved |
| 4 | The browser narrator could use remote voices | Teacher text could leave the device | On-device voices only unless approved |
| 5 | Server recognition was fixed to English; no language setting | No Indian-language voice input | Eleven languages per learner, used for listening, speaking and AI answers |
| 6 | Recordings were sent as WebM | Azure's short audio API does not accept it | Converted to 16 kHz WAV in the browser |
| 7 | A recording with no speech was still uploaded | Paid for silence | Not sent |
| 8 | No limit on simultaneous calls; no per-child limit on recordings; speech "too many requests" not handled | One burst could exceed a provider's limits | Turns per service, per-child recording limit, pause after refusals |
| 9 | Every replayed sentence was synthesised again | Paid twice | Cached in server memory; next sentence fetched ahead |
| 10 | One invalid drawing removed the whole explanation step | Gaps in answers | The words are kept and drawn locally, with a notice. Unknown drawing types and wrong sums are still rejected |
| 11 | Speech adapters could not be chosen per vendor | Switching meant new code | Azure, Sarvam and OpenAI compatible adapters selected by settings |
| 12 | Daily speech limit too small for ten children | Voice would stop during a busy day | Default raised to 200,000 characters |

Found while building this and fixed:

- Asking a browser whether it can recognise speech on the device **crashes** Playwright's headless Chromium. The app now asks only when a grown-up presses a button, and never again after a crash.
- Browsers report a language pack as "downloadable" until it is installed through the app, so on-device listening could never have been used. The button now installs it.

## Separation of responsibilities

| Responsibility | Code | Replaceable by settings |
|---|---|---|
| Teaching | `lib/teaching/`, `lib/ai/` | `AI_PRIMARY_PROVIDER` |
| Speech to text | `lib/voice/` (server), `lib/speech/recognizer.ts` (device) | `STT_PROVIDER` |
| Text to speech | `lib/voice/` (server), `lib/speech/narrators.ts` (device) | `TTS_PROVIDER` |
| Animation planning | `lib/animation/planner.ts`, `lib/scene/` | `ANIMATION_PLANNER` |
| Animation drawing | `components/board/` | local only |
| Interruption | `lib/classroom/director.ts` | local only |
| Permission to use a vendor | `lib/providers/policy.ts` | approvals |

By default the teaching model writes the words and suggests the drawings in one reply, because a second model call per answer would add delay and cost. Choosing `ANIMATION_PLANNER=local` removes drawing from the model. A separate drawing **model** is not implemented.

## Still incomplete or unproven

- No real teaching, listening or cloud speaking provider has been called. Answer quality, Indian-language quality, speed and cost are unknown.
- Real microphones and real children's speech are untested.
- Speech to text is not streamed: one recording of up to 20 seconds is sent after the child stops.
- Text to speech is fetched sentence by sentence, not streamed within a sentence.
- With "Stop when I speak", recording starts after speech is detected, so the first word can be clipped.
- The safety screen, the check of sums in spoken words and the local drawing planner understand English words only (digits and fraction forms work in any language).
- Built-in lessons, the app's screens, and the teacher's connecting phrases ("let us go back to our lesson", praise) are English only.
- Child safeguards required by providers and the law are incomplete: see [AI-PROVIDERS.md](AI-PROVIDERS.md).
- One server process only. Not deployed.
