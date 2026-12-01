# Teaching model settings

Keys, step by step: **[API-KEY-SETUP.md](API-KEY-SETUP.md)**. Providers, terms and approvals: **[AI-PROVIDERS.md](AI-PROVIDERS.md)**. Costs: [COSTS.md](COSTS.md).

Nothing is sent to any provider until its key and approvals are in place. The approvals for Groq are listed in the [README](../README.md#turn-on-groq).

| Setting | Default | Meaning |
|---|---|---|
| `AI_PRIMARY_PROVIDER` | `groq` | `groq` (planned), `gemini` (optional, off), `anthropic`, `openai-compatible` or `none`. Choosing one sends nothing until the approvals are given |
| `GROQ_CHAT_MODEL` | `openai/gpt-oss-120b` | Teaching model. Alternative: `openai/gpt-oss-20b` |
| `GROQ_MAX_COMPLETION_TOKENS` | `4096` | The most Groq may write in one answer |
| `AI_EFFORT` | `low` | `low`, `medium`, `high`. Sent as the reasoning effort for `openai/gpt-oss` models |
| `GEMINI_TEACHING_MODEL` | `gemini-3.8-flash` | Only if Gemini is switched on. The older name `GEMINI_MODEL` is still read |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Only with `ANTHROPIC_ENABLED=true` |
| `AI_DAILY_CALL_LIMIT`, `AI_CALLS_PER_MINUTE` | none | Extra caps on calls |
| `TEACHING_MODE` | `hybrid` | `ai-first` sends covered topics to the model too |
| `ANIMATION_PLANNER` | `model` | `local` draws from the model's words |
| `AI_TIMEOUT_MS` | `45000` | Longest silence before giving up |

Speech settings (listening and speaking) are in the [README](../README.md#which-engine-speaks-and-hears-which-language).

## Quota and failure behaviour

| Situation | What happens |
|---|---|
| Too many requests (429, Groq's per-minute limit) or no capacity (498) | Up to 3 calls with growing delays, only while nothing is on the board. Paused for 1 to 10 minutes if the limit does not clear; the child is asked to wait |
| Daily quota used up (429 for the day) | No more calls until midnight Pacific time. Built-in lessons continue. The backup is **not** called |
| Temporary outage (5xx) | Same retries as above |
| Model not available (404), bad key (401, 403), request too large (413), rejected request (400, 422) | No retry, no other model. The Parent area shows why |
| Silence | Timeout, no automatic retry |
| Same question from the same child within 10 minutes | Earlier answer reused |
| All turns busy | The child is asked to wait; the question is not counted, and the refusal is recorded |
| No parent permission for this child | Nothing is sent; the child is asked to fetch a grown-up |

## Groq

Groq is the planned teacher. As shipped it is off. The app has been tested against a local imitation, and its Groq adapters and teaching engine once against the real service with made-up content ([LIVE-GROQ-TEST.md](LIVE-GROQ-TEST.md)). The facts behind its rules, with sources and the date they were checked, are in [AI-PROVIDERS.md](AI-PROVIDERS.md).

## Groq fallback model

When `openai/gpt-oss-120b` is unreachable, silent, missing or returns nothing, `openai/gpt-oss-20b` (`GROQ_FALLBACK_MODEL`, or `none`) answers instead, under the same approvals and permission. It is never used to get round a rate limit, a used-up quota or a rejected key.

## Optional, off: Backup for outages only

```
AI_BACKUP_ENABLED=true
```

Uses Claude when the main model is unreachable or silent, never for quota, rate limits, refusals or setup errors. It needs a key, `ANTHROPIC_ENABLED=true`, both approvals for `anthropic`, and a parent's permission that covers both providers. Where supported, the Claude adapter also asks Anthropic to re-run a refused request on another Claude model (`fallbacks: "default"`), billed at that model's price. Haiku 5.5 has no such fallback.

## Staying on school subjects

Questions pass a short local screen (English), then the model is told the child's class and approved subjects. For anything else it replies with a marker, and the app itself says: "That's not related to our subject. Let's continue our lesson!" Unclear questions are asked back. Text from the model containing a web address, email address, phone number or unsuitable phrase is not shown.

## Optional, off: Gemini

**Blocked** for children by Google's terms. The adapters have only been tested against a local imitation. What would switch it on is listed in [AI-PROVIDERS.md](AI-PROVIDERS.md). Until then `npm run ai:check` and `npm run test:live` refuse to send anything.
