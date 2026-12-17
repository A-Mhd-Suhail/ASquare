# Automatic switching between AI providers

The AI teacher keeps answering when one provider runs out. Order: **Groq → OpenRouter → Gemini**.

## How it works

1. The teacher asks Groq (`openai/gpt-oss-120b`). On a minute limit or an outage it asks Groq's own second model (`openai/gpt-oss-20b`).
2. If Groq still cannot answer (a minute limit again, a used-up day, an outage, a time-out), the next provider in `AI_FALLBACK_CHAIN` answers. Then the next.
3. A provider that is **used up** or **paused** is skipped at once on the next questions. Nobody waits for it. It comes back by itself:
   - Groq and Gemini: at midnight Pacific time (or at the time the provider says in its answer).
   - OpenRouter: at midnight UTC.
   - Minute limits: after 15 seconds to 10 minutes. An outage: after 1 minute.
4. Only when **every** provider is used up or paused does the child see the busy / "free limit reached" message.
5. The same chain is used for tests and for marking written answers.

A refused key (`auth` error) never switches: it is shown as a set-up problem. A refusal and a rejected request never switch either.

## What a provider needs before it is used

All of these, for each provider:

| Needed | Groq | OpenRouter | Gemini |
|---|---|---|---|
| Key | `GROQ_API_KEY` | `OPENROUTER_API_KEY` | `GEMINI_API_KEY` |
| Privacy approval | `groq` in `PRIVACY_APPROVED_PROVIDERS` | `openrouter` in `PRIVACY_APPROVED_PROVIDERS` | `gemini` in `PRIVACY_APPROVED_PROVIDERS` |
| Other approval | `GROQ_CHILD_APP_APPROVED=true` + `GROQ_CHILD_USE_REVIEW`, `GROQ_ACCOUNT_HOLDER_ADULT=true` | none extra in free mode (free `:free` models only) | `GEMINI_CHILD_APP_APPROVED=true` + `GEMINI_CHILD_USE_PERMISSION` (a written record), and `gemini` in `PAID_APPROVED_PROVIDERS` |
| Model rule (zero billing) | the two gpt-oss models | model id must end in `:free` | a model in the free-tier list |
| Parent permission | Parent area, per child | Parent area, per child | Parent area, per child |

A provider missing any of these is **left out without a word**. Nothing about the child is sent to it.

### Gemini stays off unless you record permission

Google's Gemini API terms do not allow apps directed at, or likely to be used by, anyone under 18. Gemini therefore stays off until `GEMINI_CHILD_APP_APPROVED=true` **and** `GEMINI_CHILD_USE_PERMISSION` holds Google's written permission or the changed terms (a reference and date). A key alone does nothing. The Admin screen says so.

### OpenRouter and children's data

OpenRouter is not an under-18 service by itself, but it passes each question to the company that runs the model. Some free models log or train on prompts. Before adding `openrouter` to `PRIVACY_APPROVED_PROVIDERS`: in OpenRouter, open Settings → Privacy and switch **off** training on prompts, and choose models whose provider does not train. The app cannot check this for you. Terms: https://openrouter.ai/terms

OpenRouter free limits (checked 17 December 2026): 20 requests a minute and 50 a day for the whole account, shared by all `:free` models. More keys do not add to this.

## Settings

| Variable | Default | Meaning |
|---|---|---|
| `AI_FALLBACK_CHAIN` | `openrouter,gemini` | Providers tried after the main one, in order. Names: `openrouter`, `gemini`, `groq`. |
| `OPENROUTER_API_KEY` | none | Secret. Set in Vercel, never in the code. |
| `OPENROUTER_MODEL` | `google/gemma-4-31b-it:free` | Main OpenRouter model. |
| `OPENROUTER_FALLBACK_MODEL` | `google/gemma-4-26b-a4b-it:free` | Second OpenRouter model. `none` turns it off. |
| `OPENROUTER_SITE_URL` | none | Optional. Sent as `HTTP-Referer`. |
| `GEMINI_TEACHING_MODEL` | `gemini-3.1-flash-lite` | Gemini model. |
| `GEMINI_TEACHING_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Second Gemini model. |

Where to set them: on Vercel, Project → Settings → Environment Variables. For local runs, `.env.local`. Redeploy after changing Vercel variables.

## Parent permission

The Parent area lists each provider that can receive the child's questions (Groq, OpenRouter, and Gemini if approved) with what is sent. Permission is saved per provider. A parent who agreed before OpenRouter was switched on is asked again; until then OpenRouter is skipped for that child.

## Admin

Admin → Setup and status shows each provider in order: key present, approvals done, parents who agreed, calls today, and whether it is ready, used up or paused (with the time it returns). Keys are never shown. "Try the AI again now" clears all pauses.

## Cost

Zero billing stays on. OpenRouter `:free` models are counted at 0 cost. Money limits ($1/day, $15/month) are unchanged. The app cannot see your accounts: keep OpenRouter and Groq without a payment method, Google AI Studio without billing.

## Not checked from the code

Real answers from OpenRouter and Gemini, their real limits and reset times, and whether Gemma models accept the app's system prompt have not been tried with live keys.
