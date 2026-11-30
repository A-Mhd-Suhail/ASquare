# Teaching model settings

Keys, step by step: [API-KEY-SETUP.md](API-KEY-SETUP.md). Providers, terms and approvals: **[AI-PROVIDERS.md](AI-PROVIDERS.md)**. Costs: [COSTS.md](COSTS.md).

| Setting | Default | Meaning |
|---|---|---|
| `AI_PRIMARY_PROVIDER` | `gemini` | `gemini`, `anthropic`, `openai-compatible` or `none`. Choosing one sends nothing: see the approvals |
| `GEMINI_TEACHING_MODEL` | `gemini-3.8-flash` | The older name `GEMINI_MODEL` is still read |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Only with `ANTHROPIC_ENABLED=true` |
| `AI_EFFORT` | `low` | `low`, `medium`, `high` |
| `AI_DAILY_CALL_LIMIT`, `AI_CALLS_PER_MINUTE` | none | Extra caps on calls |
| `TEACHING_MODE` | `hybrid` | `ai-first` sends covered topics to the model too |
| `ANIMATION_PLANNER` | `model` | `local` draws from the model's words |
| `AI_TIMEOUT_MS` | `45000` | Longest silence before giving up |

## Quota and failure behaviour

| Situation | What happens |
|---|---|
| Too many requests (429) or temporary outage | Up to 3 calls with growing delays, only while nothing is on the board. The Anthropic SDK may also retry once within a call |
| Limit does not clear | Paused for 1 to 10 minutes; the child is asked to wait |
| Daily quota used up | No more calls until midnight Pacific time. Built-in lessons continue. The backup is **not** called |
| Model not available, bad key, rejected request | No retry, no other model. The Parent area shows why |
| Silence | Timeout, no automatic retry |
| Same question from the same child within 10 minutes | Earlier answer reused |
| All turns busy | The child is asked to wait; the question is not counted, and the refusal is recorded |
| No parent permission for this child | Nothing is sent; the child is asked to fetch a grown-up |

## Backup for outages only

```
AI_BACKUP_ENABLED=true
```

Uses Claude when the main model is unreachable or silent, never for quota, rate limits, refusals or setup errors. It needs a key, `ANTHROPIC_ENABLED=true`, both approvals for `anthropic`, and a parent's permission that covers both providers. Where supported, the Claude adapter also asks Anthropic to re-run a refused request on another Claude model (`fallbacks: "default"`), billed at that model's price. Haiku 5.5 has no such fallback.

## Staying on school subjects

Questions pass a short local screen (English), then the model is told the child's class and approved subjects. For anything else it replies with a marker, and the app itself says: "That's not related to our subject. Let's continue our lesson!" Unclear questions are asked back. Text from the model containing a web address, email address, phone number or unsuitable phrase is not shown.

## Gemini

**Blocked** for children by Google's terms. The adapters have only been tested against a local imitation. What would switch it on is listed in [AI-PROVIDERS.md](AI-PROVIDERS.md). Until then `npm run ai:check` and `npm run test:live` refuse to send anything.
