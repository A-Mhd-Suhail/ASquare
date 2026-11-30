# Test report

Run on 1 December 2026, macOS 27.2.1, Node 26.13.1, from a clean build.

## Summary

| Suite | Result |
|---|---|
| Type check, lint, production build | pass |
| Unit and contract tests (Vitest) | **373 passed**, 0 failed |
| Browser tests (Playwright 1.65.1) | **60 passed**, 2 skipped (Firefox-only checks), 0 failed |
| Database access rules (local PostgreSQL) | **34 passed**, 0 failed |
| `npm audit` | 0 known vulnerabilities |
| Secret scan of project files and browser bundles | nothing found |
| Live provider tests (`npm run test:live:providers`) | **19 skipped: nothing configured and approved** |
| Gemini live tests | not run: blocked |

## Real provider tests

**None.** No request was sent to Claude, Azure, Sarvam, OpenAI or Gemini during this audit. Teaching quality, transcription accuracy, cloud voice quality, Indian-language quality, real latency, real rate limits and real cost are all **unverified**.

## Real, with no outside provider

| Check | Result |
|---|---|
| Device voices speak (WebKit and Chromium, zero volume, started and finished) | English, Hindi, Tamil, Telugu, Kannada, Bengali: yes. Malayalam, Marathi, Gujarati, Punjabi, Odia: no voice on this Mac |
| Real engine pause and resume of speech | pass in both |
| Browser's own report of on-device recognition (Chromium) | English and Hindi "downloadable"; the other nine "unavailable". WebKit cannot be asked |
| Microphone capture, loudness detection, WAV conversion (real Chromium, generated sound file) | pass |
| PostgreSQL migrations and Row Level Security | pass |

How voices sound was not judged. No human spoke into a microphone. No language pack was installed.

## Simulated tests

These use the app's real code against stand-ins: a mock model, local imitations of the Anthropic, Gemini, OpenAI compatible, Azure and Sarvam interfaces, and speech doubles. They show the app behaves correctly **if** a service behaves as documented.

### Voice

| Check | Result |
|---|---|
| Tap microphone in a Tamil lesson: pauses at once, uploads 16 kHz WAV tagged `ta-IN`, answers on the same board, speaks through server voice, returns to the lesson | pass |
| Pause delay in that run | about 1 ms of script time |
| End of speaking to text in that run | about 270 ms, of which 250 ms is the imitation's built-in delay |
| Speech adapters: request format, languages, errors, XML escaping | pass (Azure, Sarvam, OpenAI compatible) |
| Silence not uploaded; server refusal message shown; WebM fallback if conversion fails | pass |
| Interrupt by voice detection | pass |

### Interruption

Unit and browser tests cover pausing drawing and speech, the doubt on the same board, resume from the same frame, doubts inside doubts, three interruptions, interrupting the return line, and restore after reload. All pass.

### Concurrent sessions

| Check | Result |
|---|---|
| Ten browser sessions at once, each a lesson with two interrupting questions (limit 3 AI calls) | all finished in about 10 s; at most 3 calls at once; 20 calls counted; no errors; no child saw another's question |
| Ten recordings and thirty sentences at once (limits 2 and 3) | all answered; limits held |
| Ten engine requests, ten recordings, ten ledger reservations in parallel | counts exact; limits held |

The imitation answers in a quarter of a second. Real providers are slower, so real queueing is untested.

### Child safety and privacy

| Check | Result |
|---|---|
| Keys present, approvals missing: teaching, backup, listening, speaking, connection check | **no request left the app** |
| Gemini with spending and privacy approval but no permission for children | blocked |
| Browser maker recognition and remote voices without approval | not used |
| Private server names hidden from a locked-out visitor | pass |
| Phone numbers and similar removed from questions, lesson context, transcripts and spoken text | pass for the listed formats; **audio itself cannot be cleaned** |
| Keys absent from browser bundles and replies | pass |
| Drawing instructions with HTML or script rejected | pass |
| Distress and unsuitable-question screen | pass for its English patterns only |

### Unit tests by file

intent 57, math 41, resilience 36, engine 33, gemini 26, director 23, voice 20, client 19, server 19, voice-client 19, policy 15, providers 12, animation 10, provider-config 10, voice-routes 10, resources 9, engine-roles 8, cost 3, status-route 2, seed 1.

### Browser tests by profile

| Profile | Passed | Skipped |
|---|---|---|
| Chromium: acceptance and platform | 37 | 0 |
| Chromium: Gemini adapter (imitation) | 9 | 0 |
| Chromium: voice, concurrency, privacy (imitation) | 5 | 0 |
| Chromium: voice detection | 2 | 0 |
| Firefox | 3 | 0 |
| WebKit | 2 | 1 |
| Phone emulation | 2 | 1 |

### Acceptance tests

All ten in `tests/e2e/acceptance.spec.ts` pass, with a speech double and, where a question needs AI, the **mock** model. Tests 5 and 8 therefore do not show that a real teacher answers well.

## Existing tests changed in this audit

Defaults changed on purpose, so some expectations changed with them:

- Provider configuration tests now choose the provider and give approvals (the default used to be Gemini).
- The voice adapter tests pass a provider and language.
- One setup-screen expectation changed wording.
- The browser test servers set the new approval settings for their imitations.

No test was removed.

## Response times

Built-in lessons, headless Chromium, local build, speech double, re-measured after these changes ([performance.json](performance.json)).

| Measure | Median | 95th percentile | Samples |
|---|---|---|---|
| Question to first teaching step | 16 ms | 17 ms | 40 |
| Question to first drawing | 31 ms | 33 ms | 40 |
| Question to complete answer | 19 ms | 24 ms | 40 |
| Action to board paused | 0.5 ms | 0.8 ms | 40 |
| Continue to resumed | 0.1 ms | 0.1 ms | 20 |

These are script times; the screen changes with the next frame. Nothing involving a real network or provider was timed.

## Defects found in this audit

Listed with fixes in [AI-AUDIT.md](AI-AUDIT.md).

## Not verified

Real providers, real microphones and children, installing an on-device language pack, how voices sound, Supabase, Docker, deployment, the architecture diagram's rendering.
