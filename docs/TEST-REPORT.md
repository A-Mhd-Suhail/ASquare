# Test report

Run on 1 December 2026, macOS 27.2.1, Node 26.13.1, Playwright 1.65.1.

## Summary

| Check | Result |
|---|---|
| Type check, lint, production build (`npm run check`) | pass |
| Unit and contract tests | **502 passed**, 0 failed, 0 skipped |
| Browser tests (`npm run test:e2e`) | **63 passed**, 0 failed, 2 skipped (Firefox-only checks) |
| Database access rules (local PostgreSQL) | **34 passed** |
| Ten students, burst and 10 minutes (`load:test`) | about 1,200 requests, **0 failures** (imitation) |
| `npm audit` | 0 known vulnerabilities |
| Secret patterns in files git would include; test keys in browser bundles | nothing found |
| `npm run check:production` | **fails on this computer, as it should:** `APP_SECRET`, `APP_ACCESS_CODE` and `ADMIN_PASSCODE` are not set |
| Real provider tests (`test:live:providers`) | **19 skipped: nothing permitted and approved** |
| Gemini browser tests (`test:live`) | **4 skipped: blocked** |

## Real provider tests

**None.** No request was sent to Gemini, Azure, Claude, Sarvam or OpenAI. Teaching quality, transcription accuracy, cloud voice quality, Indian-language quality, real latency, real rate limits, real token and audio use and real cost are all **unverified**.

## Real, with no outside provider

| Check | Result |
|---|---|
| Device voices for English, Hindi, Tamil and Telugu (WebKit and Chromium, zero volume) | all four spoke; start 2–25 ms; each reported word positions (voices Rishi, Lekha, Vani, Geeta) |
| Pause and resume with a real device voice | resumes from the reported word in both engines (checked in English) |
| Microphone capture, loudness detection, WAV conversion (real Chromium, generated sound file) | pass |
| First word of an interrupting question | the recording held 594 ms of sound from before the voice began |
| PostgreSQL migrations and Row Level Security | pass |
| Interface response times, built-in lessons (below) | measured |

How voices sound was not judged. No person spoke into a microphone. No real speech sample was transcribed.

## Simulated tests

The app's real code against stand-ins: a mock model and local imitations of the Gemini, Anthropic, OpenAI compatible, Azure and Sarvam interfaces, plus speech doubles. They show the app behaves correctly **if** a service behaves as documented.

| Area | What passed |
|---|---|
| Approval gates | Key alone, switch alone, record alone, bare "yes": nothing sent. Azure and Claude need their switches |
| Parent permission | Nothing sent without it; wrong code, non-adult, old notice refused; covers one child and purpose; stops on withdrawal; asked again if the provider changes |
| Gemini, all three tasks, in the browser | Parent unlocks, is refused before permission, agrees, child speaks, hears an answer; only the three configured models called, all with `store: false`; after withdrawal nothing more |
| Gemini speech adapters | Request shape, language hints (none for Tamil), pace, WAV output, one attempt per failure, no service text repeated |
| Subject limits | Fixed reply in English, Tamil, Telugu, Hindi; school questions let through; injection phrases turned away; unsafe output removed |
| Voice | Timeouts, captions fallback, unplugged microphone, resume position |
| Interruption | Pause, same board, resume same frame, nested doubts, repeated interruptions, restore after reload |
| Concurrency, browser | Ten sessions each with two doubts: about 9 s, at most 3 AI calls at once, nothing crossed between children |

## Ten students under load

`node scripts/load-test.mjs --minutes 10`, production build, imitation of Google with **made-up delays** (first reply 900 ms, listening 1,000 ms, speaking 1,200 ms). Pace of a typical lesson: a spoken sentence every 5.6 s and a question every 150 s per child, with the shipped concurrency and counting limits (money limits raised). Full figures: [load-test.json](load-test.json).

| Phase | Service | Requests | Failed | Typical | Slowest 5% |
|---|---|---|---|---|---|
| All ten at once | Listening | 10 | 0 | 2,080 ms | 3,106 ms |
| All ten at once | Teaching, complete (first step) | 10 | 0 | 1,967 ms (1,410) | 2,889 ms (2,334) |
| All ten at once | Speaking | 10 | 0 | 1,222 ms | 1,410 ms |
| 10 minutes | Listening | 40 | 0 | 1,015 ms | 1,018 ms |
| 10 minutes | Teaching, complete (first step) | 40 | 0 | 1,952 ms (1,398) | 1,956 ms (1,403) |
| 10 minutes | Speaking | 1,065 | 0 | 1,214 ms | 1,216 ms |

Reading it: at a steady pace the app added about 15 ms to the imitation's delay. In the burst, listening queued behind its 4 turns, adding 1 to 2 seconds. Nobody was turned away. **With a real service the delays, and so the queueing, will differ.** The run covered 10 of the 30 minutes. A change to the Tamil language hint was made while it ran; it used English only.

## Response times in the interface

Built-in lessons, headless Chromium, local build, speech double ([performance.json](performance.json)).

| Measure | Median | 95th percentile | Samples |
|---|---|---|---|
| Question to first teaching step | 17 ms | 17 ms | 40 |
| Question to first drawing (animation start) | 31 ms | 33 ms | 40 |
| Question to first speech | 32 ms | 33 ms | 40 |
| Question to complete answer | 19 ms | 26 ms | 40 |
| Action to board paused | 0.5 ms | 0.8 ms | 40 |
| Continue to resumed | 0.1 ms | 0.1 ms | 20 |

Script times; the screen changes with the next frame. No real network or provider involved.

## Unit tests by file

intent 57, guard 46, math 41, resilience 36, engine 33, gemini 26, director 23, client 22, voice 20, consent 19, server 19, voice-client 19, gemini-voice 15, policy 15, check-production 14, gemini-gates 13, voice-resume 13, providers 12, animation 10, provider-config 10, voice-routes 10, resources 9, engine-roles 8, cost 5, latency 4, status-route 2, seed 1.

## Browser tests by profile

| Profile | Passed | Skipped |
|---|---|---|
| Chromium: acceptance and platform | 37 | 0 |
| Chromium: Gemini teaching (imitation) | 9 | 0 |
| Chromium: Gemini voice and permission (imitation) | 2 | 0 |
| Chromium: voice, concurrency, privacy (imitation) | 6 | 0 |
| Chromium: voice detection | 2 | 0 |
| Firefox | 3 | 0 |
| WebKit | 2 | 1 |
| Phone emulation | 2 | 1 |

## Defects found by testing in this pass, and fixed

- The speed button's spoken name did not match its label (accessibility check).
- The new notice and button left the board under 35% of a phone screen.
- A script check compared answers with a counter that had moved on (load script only).
- Ten children behind one connection could not all unlock: right codes counted as attempts.

## Changes to existing tests

Behaviour changed on purpose, so some expectations changed; none was removed:

- Defaults: Gemini is now the planned provider (was none); Azure and Claude need switches.
- Voice route tests and two browser voice tests now give a parent's permission first, as do the Gemini teaching tests.
- Browser test servers set the new settings.
- The screenshot and real speech scripts gained new captures and checks.

## Not verified

Real providers; real microphones, children and classroom noise; Tamil, Telugu, Hindi and English speech recognition; how any voice sounds; installing an on-device language pack; the translated off-topic sentence by native speakers; Supabase; Docker; deployment; real phones and tablets; the architecture diagrams' rendering.
