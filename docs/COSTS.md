# Cost and capacity: 10 students, 30 minutes a day

That is 5 student hours a day. **These are estimates.** Nothing has been run against a real provider, so tokens, speaking time, speed and limits are not measured. Replace them with the figures in the Parent area after the first real sessions.

```bash
npm run cost:estimate
```

Options: `-- --students 20 --days 22 --usd-inr 90`.

## Where the numbers come from

| Figure | Source |
|---|---|
| System prompt 7,018 characters; a doubt adds about 1,900 | Measured from this app (the doubt figure in the earlier audit) |
| Speaking: about 590 characters and 21 sentences a minute | Measured from six built-in lessons at class speaking rates |
| AI questions per session: 6 light, 12 typical, 25 heavy | Assumption |
| Tokens per question in / out: 2,200/500, 2,800/1,200, 3,800/2,500 (output includes reasoning) | Assumption |
| Speech heard per session: 1, 2, 5 minutes | Assumption |
| Teacher speaking: 25%, 50%, 75% of the session | Assumption |
| 88 rupees to the dollar | Assumption |

## Prices, checked 1 December 2026

Gemini, [paid tier](https://aistudio.google.com/docs/pricing), US dollars:

| Model | Until 31 December 2026 | **From 1 January 2027 (used here)** |
|---|---|---|
| `gemini-3.8-flash`, per million tokens in / out | $0.75 / $3.75 | **$1.50 / $7.50** |
| `gemini-3.8-flash-lite-tts`, per million tokens text in / audio out (per minute spoken) | $0.50 / $6 ($0.009) | **$1 / $12 ($0.018)** |
| `gemini-3.8-flash-tts` | $0.50 / $9 ($0.0135) | **$1 / $18 ($0.027)** |
| `gemini-3.5-transcribe`, per minute (Google's blended estimate) | $0.005 | $0.005 as listed |
| `gemini-3.5-transcribe-live` (not used) | $0.009 | $0.009 as listed |

The app counts spoken characters, so TTS is priced at $31 (lite) and $47 per million characters, from the 2027 per minute rate at 590 characters a minute.

Kept for comparison: Claude Haiku 5.5 $0.10 / $0.50, Sonnet 5.5 $2 / $10, Opus 5.5 $4 / $20 ([source](https://platform.claude.com/docs/en/about-claude/pricing)); Azure Central India, listening $1.00 an audio hour, voices $15 per million characters ([source](https://prices.azure.com/api/retail/prices?currencyCode=%27USD%27&$filter=armRegionName%20eq%20%27centralindia%27%20and%20contains(productName,%20%27Speech%27))); Sarvam ₹0.49 a minute and ₹2–3 per 1,000 characters ([source](https://www.sarvam.ai/api-pricing)). These three were read in the earlier audit the same day.

## Volume per day

| | light | typical | heavy |
|---|---|---|---|
| AI questions | 60 | 120 | 250 |
| AI input tokens | 132,000 | 336,000 | 950,000 |
| AI output tokens | 30,000 | 144,000 | 625,000 |
| Minutes of speech heard | 10 | 20 | 50 |
| Characters spoken | 45,000 | 88,500 | 133,000 |

## Whole setup: per day / per 30 days

| Setup | light | typical | heavy |
|---|---|---|---|
| **Gemini, lite voice (planned)** | $1.87 / $56 | **$4.43 / $133** | $10.49 / $315 |
| Gemini, higher quality voice | $2.59 / $78 | $5.84 / $175 | $12.61 / $378 |
| Gemini, voices on the device | $0.47 / $14 | $1.68 / $51 | $6.36 / $191 |
| Claude Sonnet, Azure listening, device voices | $0.73 / $22 | $2.45 / $73 | $8.98 / $270 |

By task, typical day: Gemini teaching $1.58, listening $0.10, lite voice $2.74. **The voice is the largest cost**; device voices remove it, where a device has a voice for the language.

Speaking figures ignore the server's reuse of repeated sentences, so they are on the high side. Hosting, taxes and exchange charges are not included. Until 31 December 2026 Gemini teaching and voice cost about half.

## The app's spending limits

`LIMIT_DAILY_USD=1` and `LIMIT_MONTHLY_USD=15` are deliberately low and **below the typical day of any setup with cloud voices**. The AI would stop part way through the day, with a message to the child. Raise them only when you accept the cost, and set a budget alert at the provider.

The counts (300 questions a day, 60 per child, 40 per lesson, 60 voice minutes, 200,000 spoken characters) cover the typical case. A heavy day is close to or above some of them.

## Capacity: everyone at once

| Requests per minute | light | typical | heavy |
|---|---|---|---|
| Teaching | 2 | 4 | 8 |
| Recordings | 2 | 4 | 8 |
| Spoken sentences, with a cloud voice | 53 | 107 | 160 |

A burst is larger: all ten asking in the same moment is 10 teaching requests, 10 recordings and 10 sentences at once.

**Gemini's limits for these models are not published as fixed numbers.** They are shown per project in [AI Studio](https://aistudio.google.com/rate-limit). Check that each model allows the peaks above, especially speech at 107 or more requests a minute, and that Tier 1's spending limit of $10 in any 10 minutes is enough (it is well above these estimates).

## Free tiers

**No free capacity is promised or assumed.** Google's free quota for these models is not published as a number, and on the free tier Google may use what is sent to improve its products, which rules it out for children. Azure's free tier (1 recording at a time, 20 voice requests a minute) is too small for this group.

## How the app protects itself

| Setting | Default | Effect |
|---|---|---|
| `AI_MAX_CONCURRENT`, `STT_MAX_CONCURRENT`, `TTS_MAX_CONCURRENT` | 6, 4, 6 | Others wait their turn |
| `QUEUE_WAIT_MS` | 8000 | Then a friendly "wait a minute"; nothing is charged, and the refusal is counted |
| `LIMIT_PER_MINUTE` | 12 | Questions, and separately recordings, per child |
| Daily and monthly limits | above | Checked before each call |
| Provider says "too many" or "quota used up" | automatic | That service rests; typing and built-in lessons continue |
| Same question again; same sentence again | automatic | Reused without a new charge |
| Retries | at most 3 teaching calls per question; speech never retries | No runaway spending |

## Measured under load

See [TEST-REPORT.md](TEST-REPORT.md) and [load-test.json](load-test.json). Those runs used an imitation with made-up delays: they show queueing and the app's own overhead, **not** Google's speed, cost or limits.

Developer testing: one `npm run test:live:providers` run is estimated under US$0.15 with Gemini.
