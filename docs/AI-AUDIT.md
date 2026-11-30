# Code audit, 1 December 2026 (final implementation pass)

"Real" means tested with the actual service or device engine. "Imitation" means tested against a stand-in written for this project.

## Found at the start of this pass

| Part | State found |
|---|---|
| Board, drawings, validator, interruption, resume, nested doubts | Implemented, tested locally |
| Built-in lessons, class and subject choice | Implemented, English only |
| Gemini teaching adapter | Imitation only; off |
| Gemini speech | **Did not exist** |
| Azure, Sarvam, OpenAI compatible speech; Claude teaching | Imitation only; off |
| Subject limits | **Only a short safety screen**; an unrelated question went to the model |
| Parent permission | **A tick box at onboarding**, not checked by the server |
| Automated tests | 373 unit, 60 browser, 34 database |

## Problems found, and what was done

| # | Problem | Effect | Now |
|---|---|---|---|
| 1 | Gemini was not planned for any speech task | The requested setup could not run | Speech to text and text to speech adapters for Gemini |
| 2 | One Gemini model setting | Tasks could not use different models | Separate teaching, listening, speaking settings |
| 3 | Gemini's gate was one free text setting | No explicit off switch | Switch **and** written record **and** approvals |
| 4 | Azure and Claude had no off switch of their own | Approvals alone would start them | `AZURE_SPEECH_ENABLED`, `ANTHROPIC_ENABLED` |
| 5 | The server could not tell whether a parent agreed | One approval covered every child | Per child, per purpose, per provider permission, enforced on teaching, listening and speaking, withdrawable, logged |
| 6 | Nothing kept questions on school subjects | Off-topic answers, prompt injection | Local screen, approved subjects, fixed reply written by the app, output check |
| 7 | Tags other than the app's own were not stripped from a child's words | Injection attempts reached the model as written | All tag shapes removed |
| 8 | Device voice restarted the whole sentence after a pause | Words said twice | Continues from the word reached, where the voice reports it |
| 9 | "Stop when I speak" recorded only after noticing speech | First word lost | The last 0.8 s of sound is kept in memory for server recognition |
| 10 | No time limit on speech requests in the browser; unplugged microphone unnoticed | Lesson could hang | Timeouts, captions, clear messages |
| 11 | No speaking speed control | | Slower, normal, faster |
| 12 | **Wrong and right codes both counted** towards the 8 tries in 5 minutes | A ninth child behind one connection was locked out | Only wrong codes count |
| 13 | No latency, speech token or refusal records | Load could not be judged | Recorded and shown to the administrator |
| 14 | No way to report an answer; no AI notice | | Both added |
| 15 | No automatic history limit | | Parent chooses 30 days to 1 year, or keeps |
| 16 | No production settings check; key guide incomplete | | `npm run check:production`, [API-KEY-SETUP.md](API-KEY-SETUP.md) |

## Verified while doing it

- All the model IDs requested are listed in Google's documentation.
- **Tamil is not in Google's published language list for `gemini-3.5-transcribe`** or the live model. The app lets the model detect it; untested.
- Google's under-18 restriction is unchanged (terms of 23 March 2026).
- The 2025 data protection rules ask for verifiable parental consent from about 13 May 2027, and logs kept a year.

## Separation of responsibilities

| Responsibility | Code | Chosen by |
|---|---|---|
| Teaching | `lib/teaching/`, `lib/ai/` | `AI_PRIMARY_PROVIDER` |
| Speech to text | `lib/voice/` (server), `lib/speech/recognizer.ts` (device) | `STT_PROVIDER` |
| Text to speech | `lib/voice/` (server), `lib/speech/narrators.ts` (device) | `TTS_PROVIDER` |
| Animation planning and drawing | `lib/animation/`, `lib/scene/`, `components/board/` | `ANIMATION_PLANNER` |
| Interruption | `lib/classroom/director.ts` | local only |
| Vendor approval | `lib/providers/policy.ts` | switches and approvals |
| Parent permission | `lib/server/consent.ts` | Parent area |
| Subject limits | `lib/teaching/guard.ts` | approved subjects |

## Still incomplete or unproven

See [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md). In short: no real provider has been called; Gemini is not permitted for this app; verifiable consent, age verification and breach handling are missing; nothing is deployed; real children, microphones and devices are untested.
