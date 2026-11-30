# Cost and capacity for the first test: 10 students, 30 minutes a day

**These are estimates.** Nothing has been run against a real provider, so tokens, speaking time and speed are not measured. Replace them with the figures in the Parent area after the first real sessions.

```bash
npm run cost:estimate
```

Options: `-- --students 20 --days 22 --usd-inr 90`.

## Where the numbers come from

| Figure | Source |
|---|---|
| System prompt 6,552 characters; a doubt adds about 1,900 | Measured from this app |
| Speaking: about 590 characters and 21 sentences per minute | Measured from six built-in lessons at class speaking rates |
| AI questions per session: 6 light, 12 typical, 25 heavy | Assumption |
| Tokens per question in / out: 2,200/500, 2,800/1,200, 3,800/2,500 (output includes reasoning) | Assumption |
| Speech heard per session: 1, 2, 5 minutes | Assumption |
| Teacher speaking: 25%, 50%, 75% of the session | Assumption |
| 88 rupees to the dollar | Assumption |

List prices checked 1 December 2026:

| Service | Price |
|---|---|
| Claude Haiku 5.5, prompts up to 100,000 tokens | $0.10 in, $0.50 out per million tokens |
| Claude Sonnet 5.5 | $2 in, $10 out |
| Claude Opus 5.5 | $4 in, $20 out |
| ([source](https://platform.claude.com/docs/en/about-claude/pricing)) | |
| Sarvam `sarvam-105b` (introductory) | ₹10 in, ₹25 out per million tokens |
| Sarvam speech to text | ₹0.49 per minute |
| Sarvam Bulbul v4 Flash / v3 | ₹2 / ₹3 per 1,000 characters |
| ([source](https://www.sarvam.ai/api-pricing), excluding GST) | |
| Azure speech to text, Central India | $1.00 per audio hour |
| Azure neural voices | $15 per million characters |
| ([retail price list](https://prices.azure.com/api/retail/prices?currencyCode=%27USD%27&$filter=armRegionName%20eq%20%27centralindia%27%20and%20contains(productName,%20%27Speech%27))) | |

## Volume per day

| | light | typical | heavy |
|---|---|---|---|
| AI questions | 60 | 120 | 250 |
| AI input tokens | 132,000 | 336,000 | 950,000 |
| AI output tokens | 30,000 | 144,000 | 625,000 |
| Minutes of speech heard | 10 | 20 | 50 |
| Characters spoken | 45,000 | 88,500 | 133,000 |

## Cost per day / per 30 days, by service

| Teaching | light | typical | heavy |
|---|---|---|---|
| Claude Haiku 5.5 | $0.03 / $0.85 | $0.11 / $3.17 | $0.41 / $12.22 |
| Claude Sonnet 5.5 | $0.56 / $16.92 | $2.11 / $63.36 | $8.15 / $244.50 |
| Claude Opus 5.5 | $1.13 / $33.84 | $4.22 / $126.72 | $16.30 / $489.00 |
| Sarvam 105b | $0.02 / $0.71 | $0.08 / $2.37 | $0.29 / $8.57 |

| Listening | light | typical | heavy |
|---|---|---|---|
| Azure | $0.17 / $5.00 | $0.33 / $10.00 | $0.83 / $25.00 |
| Sarvam | $0.06 / $1.67 | $0.11 / $3.34 | $0.28 / $8.35 |

| Speaking | light | typical | heavy |
|---|---|---|---|
| Device voices | $0 | $0 | $0 |
| Azure | $0.68 / $20.25 | $1.33 / $39.82 | $2.00 / $59.85 |
| Sarvam Bulbul v4 Flash | $1.02 / $30.68 | $2.01 / $60.34 | $3.02 / $90.68 |
| Sarvam Bulbul v3 | $1.53 / $46.02 | $3.02 / $90.51 | $4.53 / $136.02 |

Speaking figures ignore the server's reuse of repeated sentences, so they are on the high side for built-in lessons.

## Recommended setup, total

Azure listening, device voices, and:

| | light | typical | heavy |
|---|---|---|---|
| with Claude Sonnet 5.5 | $0.73 / $22 | $2.44 / $73 | $8.98 / $270 |
| with Claude Haiku 5.5 | $0.20 / $6 | $0.44 / $13 | $1.24 / $37 |

Add about $40 a month (typical) if every word is spoken by Azure voices. Hosting, taxes and exchange charges are not included. Haiku 5.5 counts the same text as roughly 30% more tokens than older models, which these assumptions only partly allow for. Prompt caching, which the Claude adapter requests, may lower input cost and is not counted.

Developer testing: one `npm run test:live:providers` run is estimated under $0.10.

## The app's spending limits

The defaults, `LIMIT_DAILY_USD=1` and `LIMIT_MONTHLY_USD=15`, are deliberately low. With Sonnet a typical day needs about $2.44, so the AI would stop part way. Raise them only when you approve that spend. The counts (300 questions a day, 60 per child, 40 per lesson, 60 voice minutes, 200,000 spoken characters) cover the typical case. A heavy day, 250 questions and 50 voice minutes, is close to them.

The app's figures are estimates from token counts. The provider's invoice is the authority: set a budget alert there too.

## Capacity: everyone at once

| Per minute, peak | light | typical | heavy |
|---|---|---|---|
| Teaching requests | 2 | 4 | 8 |
| Recordings | 2 | 4 | 8 |
| Spoken sentences, if a server voice is used | 53 | 107 | 160 |

| Provider limit | Published | Enough? |
|---|---|---|
| Claude, Start tier | 4,000 requests and 400,000 output tokens a minute, $500 monthly cap ([source](https://platform.claude.com/docs/en/api/rate-limits)). New organisations may start lower, in an evaluation tier with unpublished limits | Yes on the Start tier; check yours |
| Azure standard (S0) | 100 recordings at once; 30 voice requests a second ([source](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-services-quotas-and-limits)) | Yes |
| Azure free (F0) | **1** recording at once; **20** voice requests a minute | **No** |
| Sarvam pay as you go | 60 a minute each for listening, speaking and the 105b model | Listening and teaching yes; **speaking no** at typical use |

## Free tiers

No free tier checked has been shown to carry this test.

- **Azure F0:** the rate limits above are too low for ten children.
- **Sarvam:** ₹100 of signup credit is about 33,000 to 50,000 spoken characters, less than one typical day, or about 200 minutes of listening.
- **Claude:** no free allowance was established. Assume you pay.

## How the app protects itself

| Setting | Default | Effect |
|---|---|---|
| `AI_MAX_CONCURRENT`, `STT_MAX_CONCURRENT`, `TTS_MAX_CONCURRENT` | 6, 4, 6 | Others wait their turn |
| `QUEUE_WAIT_MS` | 8000 | Then a friendly "wait a minute", with nothing counted |
| `LIMIT_PER_MINUTE` | 12 | Questions, and separately recordings, per child |
| Daily and monthly limits | above | Checked before each call |
| Provider says "too many" or "quota used up" | automatic | That service rests; typing and built-in lessons continue |
| Same question again; same sentence again | automatic | Reused without a new charge |

In the simulated test, ten children each interrupting twice finished with at most 3 AI calls running and no errors. That shows the app's queueing, **not** a real provider's speed. At real answer times, 6 turns may be too few or more than enough; measure and adjust.
