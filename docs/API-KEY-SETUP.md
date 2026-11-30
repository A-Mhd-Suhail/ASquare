# API key setup

Type keys only into `.env.local` on your computer or server. **Never paste a key into a chat, an issue, a screenshot or a file that git tracks.**

**Read first:** a key does not switch anything on for children. Google's terms do not currently allow Gemini in an app for under-18s, so the app keeps it off (see [AI-PROVIDERS.md](AI-PROVIDERS.md)). Nothing in this app needs a key to run built-in lessons.

## 1. Which keys

| Key | Needed now? | Where to get it |
|---|---|---|
| `GEMINI_API_KEY` | Only once Gemini's use is permitted | [Google AI Studio, API keys](https://aistudio.google.com/apikey). Turn on billing for that project: on the free tier Google may use what is sent to improve its products, and people may read it ([terms](https://ai.google.dev/gemini-api/terms)) |
| `AZURE_SPEECH_KEY` | No. For later | Azure portal, an AI Speech resource (Central India, pay as you go), "Keys and Endpoint" |
| `ANTHROPIC_API_KEY` | No. Claude is off | [Claude Console](https://platform.claude.com) |

Two secrets you make yourself are needed on any server other people can reach: `APP_ACCESS_CODE` (the family code) and `ADMIN_PASSCODE`, plus `APP_SECRET` to sign cookies. Run this once for each and paste the result into the file:

```bash
openssl rand -base64 32
```

## 2. Where the file is

```
/Users/suhail/Desktop/AI TEACHER/.env.local
```

Create it from the example only if it does not exist. This command does not overwrite an existing file:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && cp -n .env.example .env.local
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && chmod 600 .env.local && open -e .env.local
```

## 3. What to fill in

### Gemini, once its use for children is permitted in writing

```
GEMINI_API_KEY=
GEMINI_CHILD_APP_APPROVED=true
GEMINI_CHILD_USE_PERMISSION=reference and date of Google's permission or changed terms
PRIVACY_APPROVED_PROVIDERS=gemini
PAID_APPROVED_PROVIDERS=gemini
AI_PRIMARY_PROVIDER=gemini
STT_PROVIDER=gemini
TTS_PROVIDER=gemini
GEMINI_TEACHING_MODEL=gemini-3.8-flash
GEMINI_STT_MODEL=gemini-3.5-transcribe
GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts
APP_ACCESS_CODE=
ADMIN_PASSCODE=
APP_SECRET=
```

**Do not set `GEMINI_CHILD_APP_APPROVED=true` or write a permission reference you do not have.** The app cannot check it. You would be breaking Google's terms and sending children's words to a service that forbids it. A parent account, a developer label or a hidden page does not change this.

Spending limits stay at `LIMIT_DAILY_USD=1` and `LIMIT_MONTHLY_USD=15` until you raise them. [COSTS.md](COSTS.md) estimates about US$4.40 a day for ten children with Gemini voices.

### Azure, if you choose it later for speech

```
STT_PROVIDER=azure
TTS_PROVIDER=azure
AZURE_SPEECH_KEY=
AZURE_SPEECH_ENDPOINT=https://YOUR-RESOURCE.cognitiveservices.azure.com
AZURE_SPEECH_REGION=centralindia
AZURE_SPEECH_ENABLED=true
PRIVACY_APPROVED_PROVIDERS=azure
PAID_APPROVED_PROVIDERS=azure
```

Several approved providers are listed together, for example `PRIVACY_APPROVED_PROVIDERS=gemini,azure`.

## 4. Check what is configured

Restart first (step 5). This asks your own server what is on. It shows no key:

```bash
curl -s http://localhost:3000/api/status
```

Or open the Parent area, **Setup and status**. It names every missing setting and approval.

For Gemini, this says whether each setting is filled in. Only when Gemini is fully approved does it ask Google whether the three models are available to your key. It generates nothing:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run ai:check
```

## 5. Restart the app

Settings are read only when the server starts. Press `Control` + `C` in the terminal that runs it, then:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run dev
```

If port 3000 is already in use, find what holds it, and stop that terminal first:

```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
```

For a production build:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run check:production
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run build
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm start
```

## 6. Give permission in the app

For each child: Parent area, **Permission and privacy**, read the notice, tick what may be sent, confirm you are the parent or guardian, enter the family code, **Give permission**. Without this nothing is sent for that child.

## 7. Run the tests

No key needed, nothing leaves your computer (services are imitated):

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm test
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run test:e2e
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run test:db
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run load:test
```

**Real providers. These send made-up questions, are charged, and run only for providers that are switched on and approved.** Anything else is skipped:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run test:live:providers
```

Read and listen to the results in `test-results/live-providers/`. For Gemini in a real browser, text only:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run test:live
```

## 8. Check usage and cost

- In the app: Parent area, **Usage and limits** (administrator passcode). Requests, tokens, response times, refusals and estimated cost.
- Before spending: `npm run cost:estimate`.
- At the provider, which is the authority: Google AI Studio [usage](https://aistudio.google.com/usage) and [rate limits](https://aistudio.google.com/rate-limit). Set a budget alert there as well.

## 9. Keep keys out of GitHub

`.env.local` is listed in `.gitignore`. Before every push, this should print a line naming `.gitignore`:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && git check-ignore -v .env.local
```

And this should list only `.env.example`:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && git ls-files | grep -i "\.env"
```

If a key ever reaches GitHub or a chat, **delete or disable it at the provider immediately** and make a new one. Removing the file from the repository is not enough: the history keeps it.
