# Final report, 1 December 2026

## Readiness

| For | Ready? | Why |
|---|---|---|
| Adults trying the app with built-in lessons and device voices | **Yes** | Tested locally. Nothing is sent to an AI or speech service |
| Adults testing Gemini features in this app | **No** | Google bars the Gemini API in an app directed at under-18s, and this app is one, whoever is at the keyboard |
| Adults testing with another provider (Azure speech, Claude), made-up data | **Not yet** | Possible once you accept its terms, add keys and approvals, and pass `test:live:providers` |
| Children, with any outside AI or speech service | **No** | Provider permission, verifiable consent, age check, privacy notice, safeguards and real tests are missing |
| Production | **No** | The above, and nothing has been deployed |

Whether children may use even the built-in lessons on a public site also needs a legal view on the learner data the site stores.

## 1. Completed (tested locally or against imitations)

- Class (Pre-KG to Class 5) and subject choice; lessons with SVG and GSAP drawings; checked arithmetic.
- Questions by text and voice, answered on the same board; interruption, saved position, resume, nested doubts.
- Gemini adapters for teaching, speech to text and speech, each with its own model setting.
- Gemini gate: switch, written record, privacy and spending approval, and parent permission. Status shown in the Parent area.
- Azure kept and switched off; Claude kept and switched off. Neither depends on Gemini.
- Subject limits with the fixed reply, approved subjects, injection screening and checking of the model's text.
- Parent area: per child permission with notice and withdrawal, history limit, deletion, export, reported answers.
- Voice: timeouts, microphone loss, speed control, resume from the word reached, first word kept in hands free server recognition.
- Duplicate protection, retry limits, quota pauses, friendly messages; latency, token and refusal records.
- Ten session load test, cost estimate, production settings check, key setup guide, documents.

## 2. Incomplete

| Item | What it needs |
|---|---|
| Real teaching, listening and speaking through any provider | Permission or another provider, keys, approvals |
| Tamil, Telugu, Hindi, English speech recognition with real speech | The same, and recordings of real speakers. **Tamil is not in Google's published transcription list** |
| Voice quality and latency | Real service and real devices |
| Real accuracy of AI mathematics and science | Real model and a teacher's review. Only arithmetic is checked automatically |
| Verifiable parental consent, age check | An identity and age verification method |
| Breach process, encryption at rest, monitoring, backups, named contact, legal review | Operator decisions |
| Supabase sign-in, Docker, deployment | A project and a host |
| Live transcription | Evaluated and deliberately not built |
| Translated screens and built-in lessons | Translation work and native review |

## 3. Real provider results

**None.** `test:live:providers`: 19 skipped. `test:live`: 4 skipped. No request reached Gemini, Azure, Claude, Sarvam or OpenAI.

Real checks without a provider: device voices spoke English, Hindi, Tamil and Telugu on this Mac; resume restarted at the reported word (English); real Chromium microphone capture with generated sound.

## 4. Simulated results

502 unit and contract tests passed. 63 browser tests passed, 2 skipped. 34 database checks passed. Ten students for a burst and 10 minutes: about 1,200 requests, none failed, with made-up delays. Details: [TEST-REPORT.md](TEST-REPORT.md).

## 5. API keys

| Key | When |
|---|---|
| None | To run the app now |
| `GEMINI_API_KEY` (project with billing) | Only after Google permits this use |
| `AZURE_SPEECH_KEY`, `ANTHROPIC_API_KEY` | Only if you later choose them |

Codes you create yourself, needed on any shared server: `APP_ACCESS_CODE`, `ADMIN_PASSCODE`, `APP_SECRET`.

## 6. Settings to fill

For Gemini, once permitted: `GEMINI_API_KEY`, `GEMINI_CHILD_APP_APPROVED=true`, `GEMINI_CHILD_USE_PERMISSION`, `PRIVACY_APPROVED_PROVIDERS=gemini`, `PAID_APPROVED_PROVIDERS=gemini`, `APP_ACCESS_CODE`, `ADMIN_PASSCODE`, `APP_SECRET`, and spending limits you accept (`LIMIT_DAILY_USD`, `LIMIT_MONTHLY_USD`). Model and provider settings are already filled in. Step by step: [API-KEY-SETUP.md](API-KEY-SETUP.md).

Changes made to your `.env.local`: nine new settings added; `AI_PRIMARY_PROVIDER` changed from `none` to `gemini`; empty `STT_PROVIDER` and `TTS_PROVIDER` set to `gemini`. No key or filled limit was changed. `LIMIT_DAILY_TTS_CHARS` there is 100,000; a heavy day is estimated at 133,000.

## 7. Commands

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run dev
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run check && npm run test:db && npm run test:e2e
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run load:test
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run check:production
```

## 8. Estimated cost, 10 students × 30 minutes a day

Gemini prices from 1 January 2027, 30 days. **Estimates, not measurements.**

| Setup | Light | Typical | Heavy |
|---|---|---|---|
| Gemini, lite voice (planned) | $56 | **$133 a month ($4.43 a day)** | $315 |
| Gemini, higher quality voice | $78 | $175 | $378 |
| Gemini, device voices | $14 | $51 | $191 |

Hosting and taxes excluded. The default limits ($1 a day, $15 a month) would stop the AI part way. No free tier capacity is claimed. Details: [COSTS.md](COSTS.md).

## 9. Approval blockers

1. [Gemini API terms](https://ai.google.dev/gemini-api/terms): no use in apps directed at, or likely accessed by, under-18s. Ask Google in writing, or choose another provider.
2. DPDP Rules 2025, Rule 10: verifiable parental consent from about 13 May 2027. The app records a declaration only.
3. Rules 3, 6, 7, 8 and 9: complete notice, security safeguards, breach intimation, retention (to be reconciled with deletion by a lawyer), published contact.
4. Any other provider's own conditions for services used by children.
