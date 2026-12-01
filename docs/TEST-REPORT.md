# Test report

Run on 1 December 2026, macOS 27.2.1, Node 26.13.1, Playwright 1.65.1. Real requests were sent **only to Groq**, by the opt-in live test with made-up content ([LIVE-GROQ-TEST.md](LIVE-GROQ-TEST.md)). Everything else here is local or imitated.

## Summary

Results of the final run, after the last code change, unless stated.

| Check | Command | Result |
|---|---|---|
| Type check, lint, production build | `npm run check` | pass |
| Unit and contract tests | `npm run check` | **730 passed** (39 files) |
| Browser tests | `npm run test:e2e` | **90 passed**, 0 failed, 2 skipped |
| Database access rules (local PostgreSQL) | `npm run test:db` | **34 passed** |
| Dependencies | `npm audit` | 0 known vulnerabilities |
| Secret patterns in files git would include | search | nothing found |
| Test keys in files sent to browsers | search of 2 builds and `public/` | nothing found |
| Ten students, burst and 10 minutes | `npm run load:test` | 100 requests, **0 failures** (imitation) |
| Production settings | `npm run check:production` | **fails on this computer, as it should:** `APP_SECRET`, `APP_ACCESS_CODE` and `ADMIN_PASSCODE` are not set |
| Formatting check | | none is configured in this project |

Latest run: 730 unit tests, 90 browser tests (2 skipped), 34 database checks. The sound warning that sometimes failed `nothing reaches Groq until a parent unlocks it` was a real fault (below); the test then passed eight times in a row on a fresh server. Repeating it on one running server fails from about the fifth time, because the server reuses saved sound and the imitation gets no new request. No real provider was contacted.

## Real provider tests

| Test | Result |
|---|---|
| `GROQ_LIVE_TEST=1 npm run test:live:groq` | Latest result of each of 41 tests: **38 passed, 2 failed** (Tamil and Telugu detection), 1 skipped. Not in one single run: [details](LIVE-GROQ-TEST.md) |
| `GROQ_LIVE_TEST=1 GROQ_LIVE_VERIFY=1 npx vitest run -c vitest.groq.config.ts` (final six requests) | English and Tamil pass; Telugu fails. Classes 2 to 4 had no successful live answer. Speech made by this Mac |
| `npm run test:live:providers` | **19 skipped**: nothing configured and approved |
| `npm run test:live` (Gemini in a browser) | **4 skipped**: blocked |

**Skipped tests are not passes.** Teaching quality, transcription of real speech, voice quality, behaviour under several users and the actual charges are **unverified**.

## What the tests use

The app's real code against stand-ins written for this project: local imitations of the Groq, Gemini, Anthropic, OpenAI compatible, Azure and Sarvam interfaces, a mock teacher and speech doubles. They show the app behaves correctly **if** a service behaves as documented.

## Groq coverage (imitation)

The live test added unit tests for what real Groq showed: the reply instruction, the off-topic rule, nothing shown after an interruption, and the counting of dropped, timed out and cancelled requests.


| Area | What passed |
|---|---|
| Approval gates | Key alone, approvals without the review, bare "yes", review without the switch, missing privacy or spending approval, missing key: nothing sent. A Groq, Google or Anthropic address used as "OpenAI compatible" gets that vendor's rules |
| Teaching adapter | Request fields, reasoning settings, output cap, usage, each error status, key never repeated, one request per call, connection closed on interruption |
| Teaching engine on Groq | Steps and cost, fixed off-topic reply, retries, quota pause, duplicate reuse, spending limit, estimate for interrupted answers |
| Listening | English, Tamil, Hindi, Telugu sent with their language; Odia without; automatic detection (since removed); accuracy model and its price; ten second minimum; silence, damaged, long and large files; rate limit, outage, bad key; permission; ten at once |
| English voice | Switch, request, joining long sentences, no voice directions from a child's words, other scripts never sent, cost |
| Browser flow (8 tests) | Unlock, refusal without permission, notice, voice question, answer on the same board, withdrawal; nested doubts and abandoned request; "Send it again" after a server failure and a dropped network; spoken off-topic question; Tamil spoken by the device voice; voice language setting (automatic detection since removed); hidden tab; blocked and missing microphone; key never sent to the browser |
| Live test starter | Missing key reported as blocked; key without flag does not run; no other command starts it |

## Ten students under load

`npm run load:test -- --minutes 10`: production build, imitation of Groq with **made-up delays** (first words 900 ms, listening 1,000 ms), a question every 150 s per child, shipped concurrency and counting limits (money limits raised). Teacher heard through device voices, so no speech requests. Full figures: [load-test.json](load-test.json).

| Phase | Service | Requests | Failed | Typical | Slowest 5% |
|---|---|---|---|---|---|
| All ten at once | Listening | 10 | 0 | 2,072 ms | 3,093 ms |
| All ten at once | Teaching, complete (first step) | 10 | 0 | 1,959 ms (1,406) | 2,886 ms (2,334) |
| 10 minutes | Listening | 40 | 0 | 1,018 ms | 1,025 ms |
| 10 minutes | Teaching, complete (first step) | 40 | 0 | 1,949 ms (1,397) | 1,955 ms (1,400) |

Nobody was turned away. In the burst, listening queued behind its 4 turns. At a steady pace listening took about 18 ms more than the imitation's delay. **The imitation has no rate limits: with real Groq limits, ten children may be refused** ([COSTS.md](COSTS.md)). The run covered 10 of the 30 minutes. Two small changes were made afterwards (voice language setting in the classroom, model choice for detected speech); neither is on this path.

## Unit tests by file

intent 57, guard 46, math 41, resilience 36, groq-voice 39, groq 36, engine 33, check-production 26, gemini 26, groq-gates 24, director 23, client 22, voice 20, consent 19, groq-client 19, server 19, voice-client 19, gemini-voice 15, policy 15, gemini-gates 13, voice-resume 13, providers 12, animation 10, provider-config 10, voice-routes 10, resources 9, cost 8, engine-roles 8, latency 4, monitoring 4, ai-check 3, groq-live-gate 3, status-route 2, seed 1.

## Browser tests by profile

| Profile | Passed | Skipped |
|---|---|---|
| Chromium: acceptance and platform | 37 | 0 |
| Chromium: Groq (imitation) | 8 | 0 |
| Chromium: Gemini teaching (imitation) | 9 | 0 |
| Chromium: Gemini voice and permission (imitation) | 2 | 0 |
| Chromium: voice, concurrency, privacy (imitation) | 6 | 0 |
| Chromium: voice detection | 2 | 0 |
| Firefox | 3 | 0 |
| WebKit | 2 | 1 |
| Phone emulation | 2 | 1 |

The two skips are checks written for one browser only.

## Defects found in this pass, and fixed

See the table in [AI-AUDIT.md](AI-AUDIT.md). Found by the new browser tests: a network failure told the child to try another way of listening when there was none. Found on review of new code: with automatic language detection the accuracy model could be chosen when not every language had asked for it.

## Changes to existing tests

Groq replaced Gemini as the default, on purpose, so some expectations changed. **No test was removed or skipped.**

- Tests about Gemini now choose Gemini by name; tests of defaults expect Groq.
- The Gemini voice browser server names Gemini explicitly.
- The speech double used by browser tests now reports that it has started, as browsers do.
- The screenshot script captures the parent screens on the Groq server.

## Earlier real checks, not repeated

From the previous passes, on this Mac with no outside service: device voices spoke English, Hindi, Tamil and Telugu (zero volume, how they sound not judged); pause and resume from the reported word (English); real Chromium microphone capture with generated sound; the first word of an interrupting question kept. Interface response times: [performance.json](performance.json).

## Not verified

Groq through the app's own screens; any other provider; real microphones, children and classroom noise; speech recognition in Tamil, Telugu, Hindi or English with real speech; how any voice sounds; real phones and tablets; Supabase; Docker (not installed here); deployment; the translated off-topic sentence by native speakers; the architecture diagrams' rendering.
