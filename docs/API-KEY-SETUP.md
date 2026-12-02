# API key setup

Type keys only into `.env.local` on your computer or server. **Never paste a key into a chat, an issue, a screenshot or a file that git tracks.**

**Read first:** a key does not switch anything on. Groq stays off until you also record your review of use by children and approve privacy and spending, and a parent agrees for each child (see [AI-PROVIDERS.md](AI-PROVIDERS.md)). Nothing needs a key to run built-in lessons.

## Free plan only (the easy way)

Set `GROQ_FREE_TIER_ONLY=true` in `.env.local`, then double-click **Groq Setup.command** in the project folder. It asks four yes or no questions that only the account holder can answer (aged 18 or older, free plan with no payment method, Groq's agreement read, duties for children's data looked into and approved) and records the answers. A "no" leaves Groq off. Then give permission for each child in the app. While the app is running in development (`npm run dev`) no restart is needed.

In this mode `PAID_APPROVED_PROVIDERS` is neither needed nor used. The app refuses every other outside provider, any Groq address or model outside its allowed list, Groq's preview voice and any service tier but `on_demand`, and keeps its own request limits within 1,000 a day, 30 a minute and 480 minutes of sound a day. **The app cannot see which plan an account is on.** Groq asks for a payment method before an account can move to a paid plan ([billing FAQs](https://console.groq.com/docs/billing-faqs)), so never add one.

## 1. Which keys

| Key | Needed? | Where to get it |
|---|---|---|
| `GROQ_API_KEY` | For the AI teacher and server speech recognition | [Groq console, API keys](https://console.groq.com/keys). The account holder must be 18 or older. Check the plan and [limits](https://console.groq.com/settings/limits) |
| `GEMINI_API_KEY`, `AZURE_SPEECH_KEY`, `ANTHROPIC_API_KEY` | No. Optional providers, off | Their consoles, only if you later choose them |

Three secrets you make yourself are needed on any server other people can reach: `APP_ACCESS_CODE` (the family code), `ADMIN_PASSCODE`, and `APP_SECRET` to sign cookies. Run this once for each and paste the result into the file:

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

### Step A: add the key (nothing is sent yet)

```
GROQ_API_KEY=
```

With only the key you can already run the live test in section 7, which uses made-up questions and no child's data.

### Step B: switch Groq on, only after your review

First: read [Groq's Services Agreement](https://console.groq.com/docs/legal/services-agreement), the [Data Processing Addendum](https://console.groq.com/docs/legal/customer-data-processing-addendum) and [Your Data](https://console.groq.com/docs/your-data); decide on Zero Data Retention; and settle your duties under India's data protection law with someone qualified. Then:

```
GROQ_CHILD_APP_APPROVED=true
GROQ_CHILD_USE_REVIEW=who reviewed what, and the date
PRIVACY_APPROVED_PROVIDERS=groq
PAID_APPROVED_PROVIDERS=groq
APP_ACCESS_CODE=
ADMIN_PASSCODE=
APP_SECRET=
```

**Do not record a review you have not done.** The app cannot check it.

Already filled in, change only if you want to:

```
AI_PRIMARY_PROVIDER=groq
STT_PROVIDER=groq
TTS_PROVIDER=
GROQ_CHAT_MODEL=openai/gpt-oss-120b
GROQ_STT_MODEL=whisper-large-v3-turbo
GROQ_STT_ACCURACY_MODEL=whisper-large-v3
GROQ_STT_ACCURACY_LANGUAGES=
GROQ_TTS_ENABLED=false
GROQ_TTS_MODEL=canopylabs/orpheus-v1-english
```

- `GROQ_STT_ACCURACY_LANGUAGES=ta,te` (or `all`) hears those languages with the accuracy model, at about 2.8 times the price.
- `GROQ_TTS_ENABLED=true` adds the experimental English voice. Then choose **Server speech** under Parent area, Sound and voice. Other languages still use the device.

Spending limits stay at `LIMIT_DAILY_USD=1` and `LIMIT_MONTHLY_USD=15` until you change them. [COSTS.md](COSTS.md) estimates about US$0.15 a day for ten children with device voices.

## 4. Check what is configured

Restart first (step 5). This asks your own server what is on. It shows no key:

```bash
curl -s http://localhost:3000/api/status
```

Or open the Parent area, **Setup and status**. It names every missing setting and approval.

This says whether each setting is filled in. Only when Groq is fully approved does it ask Groq whether the chosen models are listed for your key. It generates nothing:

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

### The live Groq test

**Real requests, charged to your Groq account.** It needs a key and the explicit flag, sends only made-up school questions and speech made by this Mac, never runs by itself, and without a key reports `BLOCKED BY MISSING KEY`:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && GROQ_LIVE_TEST=1 npm run test:live:groq
```

It teaches English lessons and doubts in Tamil, Hindi and Telugu, turns away unrelated questions, interrupts and times out answers, provokes errors, and transcribes short sentences in four languages (and speaks one English sentence if `GROQ_TTS_ENABLED=true`). About US$0.01 a run. The results of 1 December 2026 are in [LIVE-GROQ-TEST.md](LIVE-GROQ-TEST.md). Read `test-results/live-groq/report.md`: a pass means the service answered in the right form, not that answers are correct or that children are understood.

### Other providers

**These send made-up questions, are charged, and run only for providers that are switched on and approved.** Anything else is skipped:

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
- At the provider, which is the authority: the Groq console's [limits](https://console.groq.com/settings/limits) and billing pages. Set a spending alert or limit there as well.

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

## Gemini beside Groq (2 December 2026)

Groq stays the teacher and the listener. Gemini is set up to speak for the teacher (`TTS_PROVIDER=gemini`, voice `GEMINI_TTS_VOICE`). It stays off until every step below is done by the owner:

1. Put the key after `GEMINI_API_KEY=` in `.env.local` yourself (no quotes, no spaces). The key is never typed into a chat or into the app.
2. Double-click `Gemini Setup.command` and answer its questions. They cover a billing-enabled Google project (Google's unpaid tier may use content to improve its products), accepting charges (the daily limit `LIMIT_DAILY_USD` still applies), Google's written permission for an app that children may use (its terms, effective 23 March 2026, otherwise forbid it), and your duties for children's data. Say yes only to what is true.
3. In the app: Parent area, Permission and privacy, give permission for the cloud voice for each student.

Gemini's own prebuilt voices are listed in `GEMINI_VOICES` in `src/lib/server/config.ts`. Tamil and Telugu are listed by Google for its speech models; how well they sound has not been heard here.
