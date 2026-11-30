# Teaching model settings

Choosing a provider, its terms, keys and approvals: **[AI-PROVIDERS.md](AI-PROVIDERS.md)**. Costs: [COSTS.md](COSTS.md).

| Setting | Default | Meaning |
|---|---|---|
| `AI_PRIMARY_PROVIDER` | `none` | `anthropic`, `openai-compatible`, `gemini` (blocked) or `none` |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Set `claude-sonnet-5-5` or `claude-haiku-5-5` for lower cost |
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
| All turns busy | The child is asked to wait; nothing is counted |

## Backup for outages only

```
AI_BACKUP_ENABLED=true
```

Uses Claude when the main model is unreachable or silent, never for quota, rate limits, refusals or setup errors. It needs a key and both approvals for `anthropic`. Where supported, the Claude adapter also asks Anthropic to re-run a refused request on another Claude model (`fallbacks: "default"`), billed at that model's price. Haiku 5.5 has no such fallback.

## Gemini

Kept in the code and **blocked**: Google's terms bar services for under-18s. The adapter has only been tested against a local imitation; the only calls ever made to Google used a deliberately invalid key, to confirm a bad key is recognised. If Google permits your use in writing, record the reference in `GEMINI_CHILD_USE_PERMISSION`, give both approvals, then run `npm run ai:check` and `npm run test:live`. Without those, both refuse to send anything.
