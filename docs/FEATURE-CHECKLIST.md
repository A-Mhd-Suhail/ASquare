# Feature checklist

"Verified" means an automated test or a recorded check passed. Anything involving a real AI or voice vendor is listed separately.

## Implemented and verified

| Feature | Evidence |
|---|---|
| Fresh isolated project in this folder | |
| Landing page with a live board demo | e2e, screenshots |
| Onboarding with guardian declaration, class, subjects, voice permission | e2e |
| Dashboard, continue learning, recent lessons | e2e |
| Curriculum explorer, Pre-KG to Class 5 | e2e, unit |
| Progress: lessons, topics, practice answers, history | e2e |
| Parent area: PIN, profiles, class, voice, deletion, export | e2e |
| Administrator: usage, limits, system status | e2e, unit |
| Animated board: letters and numbers traced, counting, operations, number lines, shapes, fractions | e2e, screenshots |
| All 25 visual types accepted by the validator | unit (schema); not each one viewed |
| Zoom, scroll and pan, pause, continue, replay step, replay lesson, next | e2e (pan not automated) |
| Built-in lessons, grade adapted, checked arithmetic | unit across all classes |
| Clarifying questions | e2e |
| Interruption: pause drawing and speech, new section, resume same frame | unit, e2e |
| Repeated and nested interruptions, no duplication | unit, e2e |
| Text questions, follow ups, lesson notes | e2e |
| Practice questions by button, typing or voice text | unit, e2e |
| Streaming step by step with validation | unit |
| Narration with real browser engines (silent check) | real-speech script |
| Caption fallback when audio fails | e2e |
| Voice detection stopping a lesson | e2e with generated audio |
| Student separation, including two tabs | e2e, unit |
| Failure handling: network, no configuration, invalid reply, dropped reply, timeout, microphone denied | unit, e2e |
| Safety screen and redaction | unit |
| Access control, rate and spending limits, security headers | unit, e2e |
| Database schema, seed, Row Level Security | 32 checks on local PostgreSQL |
| Gemini adapter: streaming, private requests, strict safety filters, error mapping | contract tests against an imitation; invalid key checked against Google |
| Whole app on the Gemini adapter: lesson, doubt, nested interruptions, resume | e2e against the imitation |
| Quota pause, backoff, timeouts, call caps, no endless retries | unit, e2e |
| Duplicate and repeated question protection | unit, e2e |
| Claude off by default, never used for quota or refusals | unit, e2e |
| Keys absent from browser files, pages, API replies and storage | e2e |
| Phone layout without sideways scrolling | e2e |
| Outside services off until approved for privacy and spending; Gemini blocked | unit, e2e (no request sent) |
| Learner language for listening, speaking and AI answers (11 languages) | unit, e2e; real device voices for 6 |
| Voice pipeline: microphone, WAV recording, server recognition, spoken answer, resume | e2e in real Chromium with generated audio, imitation provider |
| Local drawing planner and redraw of faulty drawings | unit |
| Calls limited to a set number at once; ten sessions together | unit, e2e with imitation provider |
| Spoken sentence cache and look-ahead | unit |
| Cost and volume estimate | unit |

## Implemented, awaiting approval and credentials (not verified live)

| Feature | Needs |
|---|---|
| AI teaching and doubt solving (Claude or another provider) | key and approvals; child safeguards |
| Answers in Indian languages | same |
| Azure or Sarvam recognition and voices | key and approvals |
| On-device recognition language pack | a browser and device that offer it |
| Backup teaching model | key, approvals, switched on |
| Parent sign-in and cloud sync | Supabase project |
| Usage copy into the database | Supabase service key |
| Gemini | written permission from Google; blocked until then |

## Partially implemented

| Feature | What is missing |
|---|---|
| Voice questions | Whole pipeline works against an imitation; no real recogniser or microphone tried |
| Science, language, EVS topics | Listed and routed to the AI; untested with a real model |
| Curriculum alignment | Outline written, not checked against the full official documents or by an educator |
| Speed targets | Interface timings measured; AI and real recognition timings unknown |
| Guardian consent | Declaration only, not verifiable consent |
| Provider-required child safeguards | Age verification, monitoring and reporting, child guidance missing |
| Deployment | Dockerfile and instructions, never built or deployed |

## Not implemented (future)

Translated screens and built-in lessons, streaming speech recognition, a separate drawing model, state boards, tracing input from the child, separate exercise sets, recorded phonics audio, offline use, several server instances.

## Acceptance tests from the brief

| # | Workflow | Result | Caveat |
|---|---|---|---|
| 1 | LKG, "Teach me A, B, C" | Pass | speech double; real engines checked separately |
| 2 | Numbers 1 to 10 with follow up | Pass | speech double |
| 3 | Class 2 addition | Pass | speech double |
| 4 | Text doubt 2 + 3 | Pass | built-in lesson |
| 5 | Voice doubt, plants and sunlight | Pass with doubles only | **mock AI and fake recognition** |
| 6 | Interruption | Pass | |
| 7 | Three interruptions | Pass | |
| 8 | Grade adaptation | Pass for built-in lessons | AI adaptation only checked in the prompt |
| 9 | Student isolation | Pass | |
| 10 | Failure handling | Pass | provider failures simulated |

**By the brief's own rule the product is not complete:** tests 5 and 8 still need a real AI and a real microphone.
