# Cost and capacity

**These are estimates.** Nothing has been run against a real provider, so tokens, speaking time, speed and limits are not measured. Replace them with the figures in the Parent area after the first real sessions.

```bash
npm run cost:estimate -- --students 10
```

Options: `-- --students 1 --days 22 --usd-inr 90`.

## The planned Groq setup, in short

30 minutes a student a day, 30 days, device voices, typical use. US dollars.

| | per day | per 30 days |
|---|---|---|
| 1 student | $0.015 | $0.45 |
| **10 students** | **$0.15** (about ₹13) | **$4.50** (about ₹400) |

| Part, 10 students, typical | per day | per 30 days |
|---|---|---|
| Teaching (`openai/gpt-oss-120b`) | $0.14 | $4.10 |
| Speech recognition (`whisper-large-v3-turbo`) | $0.01 | $0.40 |
| Speaking, device voices | $0 | $0 |
| Optional instead: Groq English voice, if every sentence were English | $1.95 | $58.41 |

| 10 students, by use | light | typical | heavy |
|---|---|---|---|
| **Planned: device voices** | $0.04 / $1.33 | **$0.15 / $4.50** | $0.55 / $16.52 |
| With `whisper-large-v3` for all speech | $0.06 / $1.69 | $0.17 / $5.21 | $0.61 / $18.30 |
| With `openai/gpt-oss-20b` | $0.03 / $0.77 | $0.08 / $2.45 | $0.29 / $8.76 |
| With the Groq English voice | $1.03 / $31.03 | $2.10 / $62.91 | $3.48 / $104.31 |

(per day / per 30 days)

Single units, for any other pattern of use: one typical question about **$0.0011** (2,800 tokens in, 1,200 out); one recording **$0.0001** turbo, **$0.0003** large-v3; one 100 character sentence in the Groq voice **$0.0022**.

## Where the numbers come from

| Figure | Source |
|---|---|
| System prompt about 7,000 characters; a doubt adds about 1,900 | Measured from this app |
| Speaking: about 590 characters and 21 sentences a minute | Measured from six built-in lessons at class speaking rates |
| AI questions per session: 6 light, 12 typical, 25 heavy | Assumption |
| Tokens per question in / out: 2,200/500, 2,800/1,200, 3,800/2,500 (output includes reasoning) | Assumption |
| Recordings per session: 6, 12, 25, each billed as at least 10 seconds | Assumption; the minimum is Groq's |
| Speech heard per session: 1, 2, 5 minutes | Assumption |
| Characters spoken per session: 4,500, 8,850, 13,300 | Assumption |
| 88 rupees to the dollar | Assumption |

Calculation, per day: teaching = questions × (tokens in × input price + tokens out × output price) ÷ 1,000,000. Listening = the larger of minutes heard and recordings × 10 seconds, × price per minute. Speaking = characters × price per million ÷ 1,000,000. Month = day × 30. The code is `scripts/cost-model.mjs`.

## Prices, checked 1 December 2026

Groq ([models](https://console.groq.com/docs/models), [speech to text](https://console.groq.com/docs/speech-to-text), [speech](https://console.groq.com/docs/text-to-speech/orpheus); the [pricing page](https://groq.com/pricing) showed no table when read):

| Model | Price |
|---|---|
| `openai/gpt-oss-120b`, per million tokens in / out | $0.15 / $0.60 |
| `openai/gpt-oss-20b` | $0.075 / $0.30 |
| `whisper-large-v3-turbo`, per hour heard (at least 10 s each) | $0.04 |
| `whisper-large-v3` | $0.111 |
| `canopylabs/orpheus-v1-english` (preview), per million characters | $22 |

Groq gives a 50% discount on cached input tokens ([prompt caching](https://console.groq.com/docs/prompt-caching)). The app does **not** count it, so teaching may cost less than shown.

Other providers, kept for comparison, checked in earlier passes: Gemini from 1 January 2027 `gemini-3.8-flash` $1.50 / $7.50, transcription $0.005 a minute, voices about $0.018–$0.027 a minute ([source](https://aistudio.google.com/docs/pricing)); Claude Haiku 5.5 $0.10 / $0.50, Sonnet 5.5 $2 / $10 ([source](https://platform.claude.com/docs/en/about-claude/pricing)); Azure listening $1.00 an audio hour, voices $15 per million characters; Sarvam ₹0.49 a minute and ₹2–3 per 1,000 characters.

| Other setups, 10 students, per day / per 30 days | light | typical | heavy |
|---|---|---|---|
| Gemini, lite voice | $1.87 / $56 | $4.43 / $133 | $10.49 / $315 |
| Gemini, device voices | $0.47 / $14 | $1.68 / $51 | $6.36 / $191 |
| Claude Sonnet, Azure listening, device voices | $0.73 / $22 | $2.45 / $73 | $8.98 / $270 |

## The app's spending limits

`LIMIT_DAILY_USD=1` and `LIMIT_MONTHLY_USD=15` are unchanged. The planned setup's typical use fits well inside them. A month of heavy use ($16.52) passes $15, and **server voices do not fit**. The app checks the limit before each call and stops, with a message to the child; it never raises a limit itself. An answer cut off by an interruption is counted with an estimate of its input tokens, so it is not treated as free.

The counts (300 questions a day, 60 per child, 40 per lesson, 60 voice minutes, 200,000 spoken characters) cover the typical case. A heavy day is close to or above some of them. `.env.local` on this computer has 100,000 spoken characters.

## Capacity: everyone at once

| Requests per minute | light | typical | heavy |
|---|---|---|---|
| Teaching | 2 | 4 | 8 |
| Recordings | 2 | 4 | 8 |
| Spoken sentences, with a server voice | 53 | 107 | 160 |

A burst is larger: all ten asking in the same moment is 10 teaching requests and 10 recordings at once.

**Groq's published limits disagree** ([AI-PROVIDERS.md](AI-PROVIDERS.md)). Against the lower table for the developer plan:

| Need, typical, 10 students | Lower published limit | Fits? |
|---|---|---|
| About 16,000 teaching tokens a minute (4 questions × 4,000) | 8,000 a minute | **No** |
| About 480,000 teaching tokens a day | 200,000 a day | **No** |
| 4 recordings a minute, 120 a day | 20 a minute, 2,000 a day | Yes |
| Groq voice: hundreds of requests a day | 100 a day | **No** |

**Measured:** the account tested on 1 December 2026 reported 8,000 tokens a minute and 1,000 requests a day, and one question used about 2,700 of the minute's tokens: about three questions a minute. A question used about 2,200 input and 240 to 600 output tokens, about $0.0005, so the estimates above are likely high for teaching ([LIVE-GROQ-TEST.md](LIVE-GROQ-TEST.md)).

Under the higher table (250,000 tokens a minute) teaching fits. **Check your account's limits before promising this to ten children.** No free tier capacity is promised or assumed.

## How the app protects itself

| Setting | Default | Effect |
|---|---|---|
| `AI_MAX_CONCURRENT`, `STT_MAX_CONCURRENT`, `TTS_MAX_CONCURRENT` | 6, 4, 6 | Others wait their turn |
| `QUEUE_WAIT_MS` | 8000 | Then a friendly "wait a minute"; nothing is charged, and the refusal is counted |
| `LIMIT_PER_MINUTE` | 12 | Questions, and separately recordings, per child |
| Daily and monthly limits | above | Checked before each call |
| Provider says "too many" or "quota used up" | automatic | That service rests; typing and built-in lessons continue |
| Same question again; same sentence again | automatic | Reused without a new charge |
| Silent or damaged recording (Groq) | automatic | Not sent, not charged |
| Retries | at most 3 teaching calls per question; speech is never retried by itself | No runaway spending. A child may press "Send it again" |
| Dearer models | never chosen automatically | Only settings choose a model |

The administrator sees cost for each service separately under Parent area, Usage and limits.

## Measured under load

See [TEST-REPORT.md](TEST-REPORT.md) and [load-test.json](load-test.json). Those runs used an imitation with made-up delays: they show queueing and the app's own overhead, **not** any provider's speed, cost or limits.

Developer testing: one live Groq test run costs about US$0.01 at list price.
