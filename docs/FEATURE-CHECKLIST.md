# Feature checklist

"Verified" means an automated test or a recorded check passed on 1 December 2026. "Imitation" means against a stand-in written for this project. Nothing involving a real AI or voice vendor is verified.

## Teaching workflows

| Workflow | State | Evidence |
|---|---|---|
| Choose class (Classes 1 to 5; older Pre-KG, LKG and UKG learners taught as Class 1) and subjects | Verified | e2e, unit across all classes |
| Start a lesson from a topic or a question | Verified | e2e |
| Animated explanation (SVG and GSAP) | Verified | e2e, screenshots |
| Text question during a lesson | Verified | e2e |
| Voice question during a lesson | Verified with imitation or stand-in speech (Groq flow included) | e2e |
| Age-appropriate language | Verified for built-in lessons; AI: only the instructions checked | unit |
| Drawing the answer on the same board | Verified | e2e |
| Correct mathematics | Verified for built-in lessons and checked sums; science and language facts are not checked | unit |
| Interrupt at any moment; animation pauses at once | Verified | unit, e2e |
| Position and animation state saved; board not erased | Verified | unit, e2e |
| Resume from the same position | Verified | unit, e2e |
| Doubts inside doubts, repeated interruptions | Verified | unit, e2e |

## Subject limits

| Feature | State |
|---|---|
| Fixed reply to unrelated questions, typed or spoken | Verified for the local English screen; the model's judgement untested |
| School questions outside the lesson allowed | Verified for the screen; model untested |
| Unclear questions asked back | Verified for built-in cases; model untested |
| Approved subjects respected | Verified for built-in lessons; model instructed |
| Prompt injection: tags removed, rule changes turned away, output checked | Verified for listed cases; no list is complete |

## Voice

| Feature | State |
|---|---|
| Microphone permission and recording controls | Verified (real Chromium, generated sound) |
| Groq Whisper speech to text: language, silence and damaged audio handling | Live with Mac voices (final check: Tamil answered, Telugu misheard; automatic detection since removed); silence check tested locally |
| Groq English voice (preview, off by default); device voice for other languages | Imitation and stand-ins only |
| "Send it again" after a failed recording; spoken language detect option (since removed) | Verified with imitation |
| Lesson and microphone stop when the tab is hidden | Verified (simulated event) |
| Gemini speech to text and text to speech adapters | Imitation only |
| Azure, Sarvam, OpenAI compatible speech | Imitation only; switched off |
| Playback controls: pause, continue, replay, next, mute, speed | Verified (speed: state only, not listened to) |
| Narration stops at once | Verified |
| Resume without lost words: server audio; device voice from the word reached | Verified with stand-ins |
| First word kept in "Stop when I speak" (server recognition) | Verified in real Chromium with generated sound |
| Microphone lost, network silent | Verified with stand-ins |
| Tamil, Telugu, Hindi, English with real speech samples | **Not done.** Device voices spoke all four on one Mac; how they sound was not judged; no recognition tested |

## Safety, privacy and parents

| Feature | State |
|---|---|
| Parent area: PIN, profiles, class, voice, deletion, export | Verified |
| Per child permission by purpose and provider, with notice and withdrawal | Verified; **not verifiable consent** |
| Permission enforced on the server for teaching, listening, speaking | Verified |
| Permission and use log without content, kept at least a year | Verified |
| Delete lessons or learner; automatic history limit; export | Verified (cloud storage not run) |
| Report an answer; parent reads it | Verified |
| AI and personal details notice in the classroom | Verified |
| Safety screen, redaction | Verified, English patterns |
| Keys server only | Verified: scan of browser files and replies |
| Provider status and approval panels shown | Verified |
| Verifiable parental consent, age check, breach process, named contact | **Missing** |

## Providers and cost

| Feature | State |
|---|---|
| Groq teaching (streaming, cancellation, retries, limits, errors, usage) | Built; first live test done, not yet through the app's screens |
| Groq off without key, review, both approvals and parent permission | Verified: no request sent |
| Opt-in live Groq test | Final six-request check: English and Tamil passed, Telugu failed. Earlier full run (before detection was removed): 38 passed, 2 failed, 1 skipped |
| Gemini, Azure, Claude, Sarvam, OpenAI compatible adapters kept | Verified against imitations; off |
| Other vendor's address cannot skip that vendor's rules | Verified |
| Duplicate request protection, retry limits, quota pause, friendly messages | Verified |
| Latency, tokens, cost by service, refusals recorded and shown | Verified |
| Ten sessions at once | Imitation: browser run and timed load run |
| Cost estimate | Estimate only |

## Platform

| Feature | State |
|---|---|
| Landing page, onboarding, dashboard, curriculum, progress | Verified |
| Access control, rate and spending limits, security headers | Verified |
| Database schema, seed, Row Level Security | Verified on local PostgreSQL |
| Production settings check, health check, start-up and error logging | Verified |
| Parent sign-in and cloud sync | Never run |
| Docker, deployment | Never built or deployed |

## Not implemented

Translated screens and built-in lessons, live transcription, streamed speech within a sentence, a separate drawing model, state boards, tracing input, separate exercise sets, offline use, several server instances.

## Acceptance tests from the first brief

All ten in `tests/e2e/acceptance.spec.ts` run with a speech stand-in and, where AI is needed, a mock. **By that brief's own rule the product is not complete:** the voice and AI doubt tests still need a real AI and a real microphone.
