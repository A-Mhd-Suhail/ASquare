# AI providers: what is planned, why it is off, and how to switch it on

Checked against official pages on **1 December 2026** unless marked otherwise. Terms and prices change: read the linked pages again before relying on them. This is engineering research, not legal advice.

**Status: no outside AI or speech service is switched on.** Groq teaching and transcription had a first live test on 1 December 2026 ([LIVE-GROQ-TEST.md](LIVE-GROQ-TEST.md)); every other cloud adapter, and Groq speech, has been tested only against a local imitation of its documented interface.

## The planned setup

| Task | Planned | Setting | Kept for later | Tested with the real service? |
|---|---|---|---|---|
| Teaching: explanations, doubts, drawing instructions | Groq, `openai/gpt-oss-120b` (lower cost: `openai/gpt-oss-20b`) | `AI_PRIMARY_PROVIDER`, `GROQ_CHAT_MODEL` | Gemini, Claude, a server you host | No |
| Speech to text | Groq, `whisper-large-v3-turbo`; `whisper-large-v3` for chosen languages | `STT_PROVIDER`, `GROQ_STT_MODEL`, `GROQ_STT_ACCURACY_MODEL`, `GROQ_STT_ACCURACY_LANGUAGES` | Gemini, Azure, Sarvam, a server you host | No |
| Text to speech | **Voices on the device** (free), in English, Tamil, Hindi, Telugu and others the device has | `TTS_PROVIDER` empty | Gemini, Azure, Sarvam; Groq English voice (experimental) | Device voices: yes, on one Mac |
| Animation | The app's own validator and board; the model only suggests drawings | `ANIMATION_PLANNER` | local drawing planner | Local code, tested |
| Interruption: pause, save, answer, resume | The app's own code, no model | none | | Local code, tested |

No video or image generation is used. Drawing instructions are data checked against a fixed list; nothing from a model is run as code. Teaching, lesson and animation code do not know which provider is in use.

## Groq

### What the app requires before any request reaches Groq

All of these, or nothing is sent:

1. `GROQ_API_KEY`
2. `GROQ_CHILD_APP_APPROVED=true`
3. `GROQ_CHILD_USE_REVIEW`: who reviewed Groq's terms and your duties towards children, and when (a bare "yes" is refused)
4. `groq` in `PRIVACY_APPROVED_PROVIDERS`
5. `groq` in `PAID_APPROVED_PROVIDERS`
6. a parent's permission for that child, in the app

Points 2 and 3 are a record you make. **The app cannot verify it.** Pointing the "OpenAI compatible" setting at a Groq, Google or Anthropic address applies that vendor's own rules, so they cannot be passed by under another name.

### What Groq's terms say

| Topic | What was read | Source |
|---|---|---|
| Account holder | Must be 18 or older. The services are "not for consumer use" | [Services Agreement](https://console.groq.com/docs/legal/services-agreement), last modified 22 June 2026, section 2 and preamble |
| Apps for children | **No outright ban.** For an application directed at, or likely accessed by, minors, you are solely responsible for complying with all applicable law, including on collecting their data (section 6.3(d)) | same |
| Notices and consent | You represent that you obtained all consents and gave all notices (section 6.2) | same |
| Training | Groq may not train on inputs or outputs without your permission or instruction (section 4.2) | same |
| Retention | Inference data is not kept by default; logs for reliability or misuse up to 30 days; Zero Data Retention can be switched on in Data Controls. The data page says all customers may, the agreement says eligible customers | [Your Data](https://console.groq.com/docs/your-data) |
| Location | Retained data is in the United States | same, and the [DPA](https://console.groq.com/docs/legal/customer-data-processing-addendum) (15 October 2025) |
| Children in the DPA | Not mentioned | DPA |
| Preview models | Provided "as is", may be withdrawn at any time, and the DPA may not apply to them (section 3.6). The English voice is a preview model | Services Agreement |
| Acceptable use | [AI policy](https://console.groq.com/docs/legal/ai-policy), 15 October 2025 | |

So Groq, unlike Gemini, does not rule this app out, but it puts the whole legal duty on the operator. **Do that review before setting the switch**, including India's rules below, which apply whichever provider is used.

### Models and interfaces

| Model | Documented | Used for |
|---|---|---|
| `openai/gpt-oss-120b`, `openai/gpt-oss-20b` | Production | Teaching: `POST /openai/v1/chat/completions`, streamed, `max_completion_tokens`, `reasoning_effort` low/medium/high, `include_reasoning: false` |
| `whisper-large-v3-turbo`, `whisper-large-v3` | Production, multilingual | `POST /openai/v1/audio/transcriptions`, `response_format: verbose_json`, the learner's language. Never the translation endpoint |
| `canopylabs/orpheus-v1-english` | **Preview** | `POST /openai/v1/audio/speech`, up to 200 characters, WAV. Off by default |

None is listed as deprecated ([models](https://console.groq.com/docs/models), [deprecations](https://console.groq.com/docs/deprecations)). The interface is called directly over HTTPS, so no new software package was added. For gpt-oss the request also says `tool_choice: "none"` and asks for each reply to open with the word `LESSON`: without this, real Groq discarded many replies. Groq's documentation does not describe `stream_options`, so it is not sent; token counts are read from the stream where Groq puts them. Word timings are not requested: nothing in the app uses them.

Choice of default: 120b for teaching quality, at $0.15 / $0.60 per million tokens; 20b costs half. **The app never moves to a dearer model by itself.**

### Languages

- **Listening:** Groq describes Whisper as multilingual (99+ languages). Its official code library lists `en`, `ta`, `hi`, `te`, `kn`, `ml`, `mr`, `bn`, `gu` and `pa`; **Odia (`or`) is not listed**, so no hint is sent for it. Published error rates (turbo 12%, large-v3 10.3%) are overall. **No figure for Tamil, Hindi or Telugu, and none for young children.** Test each before relying on it.
- **Speaking:** Groq's speech models are **English and Arabic only**. Tamil, Hindi and Telugu are always spoken by the device, even when the Groq voice is on.

### Safety

No configurable safety filter was found in the chat interface documentation. The app relies on its local screens, the teaching instructions, a check of every reply before display, and whatever the model itself refuses. The model's behaviour with children's questions is **untested**.

### Rate limits: the documentation disagrees with itself

| Model, developer plan | [Rate limits page](https://console.groq.com/docs/rate-limits) | [Models page](https://console.groq.com/docs/models) |
|---|---|---|
| gpt-oss, each | 30 requests/min, 1,000/day, **8,000 tokens/min, 200,000/day** | 1,000 requests/min, 250,000 tokens/min |
| Whisper, each | 20 requests/min, 2,000/day, 7,200 audio seconds/hour | 300–400 requests/min |
| Orpheus | 10 requests/min, **100/day** | 250 requests/min |

The reply headers of the account tested on 1 December 2026 showed **1,000 requests a day and 8,000 tokens a minute** for gpt-oss-120b, matching the lower table. Your account's [limits page](https://console.groq.com/settings/limits) is the authority. With these figures, **ten children would exceed them** (see [COSTS.md](COSTS.md)). Free plan figures were not found. No free capacity is claimed.

## Gemini (optional, blocked)

## The blocker: Google's age rule

The [Gemini API Additional Terms](https://ai.google.dev/gemini-api/terms), effective 23 March 2026, say under "Age Requirements" that API users must be 18 or older, and that the services will not be used in an app "directed towards or is likely to be accessed by individuals under the age of 18". No permission route is described on that page.

This app is directed at children aged 3 to 11. **So Gemini stays off, for teaching, listening and speaking.** A parent account, an adult login, a hidden address or calling the app something else does not change what the app is. The [Google Cloud Service Specific Terms](https://cloud.google.com/terms/service-terms), section 20(d), carry the same kind of restriction (checked in the earlier audit).

### What the app requires before any request reaches Gemini

All of these, or nothing is sent:

1. `GEMINI_API_KEY`
2. `GEMINI_CHILD_APP_APPROVED=true`
3. `GEMINI_CHILD_USE_PERMISSION`, a reference and date of Google's written permission or changed terms (a bare "yes" is refused)
4. `gemini` in `PRIVACY_APPROVED_PROVIDERS`
5. `gemini` in `PAID_APPROVED_PROVIDERS`
6. a parent's permission for that child, in the app

Points 2 and 3 are a record you make. **The app cannot verify it.** The Parent area, Setup and status, shows whether Gemini is recorded as permitted.

To change this you would need Google's written permission, or changed terms. To choose Gemini once permitted, set `AI_PRIMARY_PROVIDER`, `STT_PROVIDER` and `TTS_PROVIDER` to `gemini`.

### Other Google terms that matter

From the same page:

- **Unpaid quota:** Google uses what is sent to improve its products, and people may read it. Use only a project with billing for anything involving a real person.
- **Paid services:** prompts and responses are not used to improve products; they are logged for a limited period to detect misuse, and may be processed in any country where Google has facilities.
- Users in the European Economic Area, Switzerland and the UK may only be served with paid services.
- Requests from this app set `store: false`, so no conversation is stored for later retrieval.

## What was verified about the Gemini models (earlier pass)

From Google's documentation, now at `aistudio.google.com/docs` (the old `ai.google.dev` addresses redirect there). **Verified on paper, not by calling Google.** With Gemini chosen and permitted, `npm run ai:check` checks whether your account can use a model.

| Model | Documented | Interface used |
|---|---|---|
| [`gemini-3.8-flash`](https://aistudio.google.com/docs/models/gemini-3.8-flash) | Listed as stable, called "previous-generation" now that Gemini 4 models exist | Interactions API, streamed |
| [`gemini-3.5-transcribe`](https://aistudio.google.com/docs/transcribe) | Telugu, Hindi, Indian English and the app's other languages are listed. **Tamil is not** (see below). WAV, WebM, M4A and others; up to 1 hour | Interactions API, recording sent inline, `language_codes` (left empty for Tamil) |
| [`gemini-3.5-transcribe-live`](https://aistudio.google.com/docs/live-api/live-transcribe) | Telugu, Hindi, Indian English listed; **Tamil is not**; 16 kHz PCM over WebSocket; sessions up to 10 minutes | **Not used** |
| [`gemini-3.8-flash-lite-tts`](https://aistudio.google.com/docs/speech-generation) | Tamil, Telugu, Hindi, English, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia, Bangla listed (101 languages) | Interactions API, one sentence, WAV back; pace asked through `speech_metadata.style` |
| [`gemini-3.8-flash-tts`](https://aistudio.google.com/docs/models/gemini-3.8-flash-tts) | Same, 130 languages, higher fidelity | same |

### Tamil speech to text is unconfirmed

On 1 December 2026, `ta-IN` and "Tamil" did not appear in the language table of Google's [transcription guide](https://aistudio.google.com/docs/transcribe#supported-languages), its live transcription guide, or the [Google Cloud model page](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/gemini/3-5-transcribe), as read for this audit. Some third-party pages say Tamil is supported, and the model is described as detecting 85 or more languages. So:

- the app sends **no language hint** for Tamil and lets the model detect it;
- **do not rely on Tamil voice questions** until real Tamil recordings have been tested;
- if it fails, Azure (which lists `ta-IN`) can be used for speech to text while Gemini does the rest.

Speech **output** in Tamil is listed for both TTS models.

The SDK is Google's `@google/genai` 3.6.1, the newest published when checked (the speech documentation asks for 2.24.0 or newer).

**Not verified:** voice quality, naturalness, latency, accuracy with children's speech, and the real rate limits of any model.

### Why live transcription is not used

- A child's question is one short recording (at most 20 seconds). The ordinary model takes exactly that.
- Live transcription needs a WebSocket. This app's server routes are plain requests. The alternative, connecting the browser straight to Google with a temporary token, would bypass the server's permission checks, limits and removal of personal details.
- It costs more: about $0.009 a minute against $0.005 ([pricing](https://aistudio.google.com/docs/pricing)).
- What it would add is words appearing while the child speaks, and a faster result. Measure the delay of the ordinary model first. If it is too slow, a live adapter is the next step.

### Rate limits

Google does not publish fixed limits for these models: they depend on the project and its tier, and are shown in [AI Studio](https://aistudio.google.com/rate-limit) ([how they work](https://aistudio.google.com/docs/rate-limits)). Paid tiers also have a spending limit over any 10 minutes ($10 in Tier 1). **No capacity is claimed, free or paid.** Compare your project's limits with the peak figures in [COSTS.md](COSTS.md).

## Azure AI Speech: kept, switched off

Needs `AZURE_SPEECH_ENABLED=true`, both approvals and a parent's permission. It can serve speech with any teaching provider.

- [Speech to text privacy](https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/speech-to-text/data-privacy-security): real time audio is processed in memory and not stored. The page does not name the short audio REST API this app uses.
- [Text to speech privacy](https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/text-to-speech/data-privacy-security): real time text and audio are not stored. No processing region is stated.
- Neither page states in words that real time data is never used for training. Ask Microsoft.
- [AI code of conduct](https://learn.microsoft.com/en-us/legal/ai-code-of-conduct) (1 May 2026): requires consent where law requires it and disclosure that voices are synthetic; forbids inferring emotion from speech. No under-18 ban found. The Product Terms were **not** checked.

## Anthropic Claude: kept, switched off

Needs `ANTHROPIC_ENABLED=true`, both approvals and a parent's permission. No Claude call is made otherwise, and the backup stays off.

- [Guidelines for organisations serving minors](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors) and [child safety guidance for developers](https://support.claude.com/en/articles/15591275-child-safety-guidance-for-developers) allow products used by minors with safeguards.
- [Commercial terms](https://www.anthropic.com/legal/commercial-terms): no training on customer content. [Retention](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data): deleted within 30 days, with exceptions.

| Safeguard Anthropic lists | In this app |
|---|---|
| Age verification | **Missing** |
| Content moderation and filtering | Partial: local screens, subject limits, the model's own safety, checked output |
| Monitoring and reporting | Partial: a child or parent can mark an answer; the parent reads it on the same device. Nothing reaches an operator |
| Guidance for children on safe use | Partial: a short notice in the classroom |
| Compliance with child privacy law, stated publicly | **Missing.** The privacy page is a draft |
| Telling users they are talking to AI | Yes: a notice in the classroom |

## Sarvam AI: ask first

[Terms](https://www.sarvam.ai/terms-of-service) require verifiable parental consent for under-18s; the [privacy policy](https://sarvam.ai/privacy-policy) says the services are not directed to children and that content is used for training unless opted out. Get written confirmation before any child.

## Others

- **OpenAI** says not to process personal data of children under 13 without zero data retention ([guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)). Not configured.
- **Browser speech.** Some browsers send audio to their maker ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)). Only on-device recognition and voices are used unless `BROWSER_CLOUD_SPEECH_APPROVED=true`.

## India: children's data

Read from the text of the Digital Personal Data Protection Rules, 2025, dated 13 November 2025 (a [copy of the Gazette notification](https://www.dpdpa.com/DPDP_Rules_2025_English_only.pdf) hosted by a private site; the government's own page refused automated access in the earlier audit). Have a lawyer confirm each point.

| Rule | What it says, briefly | This app |
|---|---|---|
| 1(4) | Rules 3 and 5 to 16 start 18 months after publication: **about 13 May 2027** | |
| 3 | A clear, standalone notice: itemised data, purposes, how to withdraw, exercise rights and complain | Partial: itemised notice per child with withdraw and a mention of the Board. No contact link |
| 6 | Security safeguards, including encryption or masking, access control, logs; logs kept a year | **Partial.** Pseudonymous identifiers and a permission log. No encryption at rest, access monitoring or backups |
| 7 | Tell affected people and the Board about a breach; details within 72 hours | **Missing**: no process |
| 8(3) | Keep personal data, traffic data and processing logs for at least one year | Permission and use log kept at least 365 days. Lesson content a parent deletes is not kept. **Ask a lawyer how this rule and deletion fit together** |
| 9 | Publish a contact for data questions | **Missing**: the operator must add one |
| 10 | Verifiable consent of the parent, checking they are an identifiable adult using identity and age details | **Missing.** The app records a declaration by someone who knows the family code or is signed in |
| 12, Fourth Schedule | Limited exemptions, for example an educational institution's tracking for education or safety | Does not cover this app's processing. Do not assume it applies |

The Act itself (section 9) also bars tracking, behavioural monitoring and advertising aimed at children. The app has none.

## Keys

See [API-KEY-SETUP.md](API-KEY-SETUP.md). Costs: [COSTS.md](COSTS.md).

## A server you host yourself

```
AI_PRIMARY_PROVIDER=openai-compatible
AI_BASE_URL=http://192.168.1.20:8000/v1
AI_MODEL=your-model
STT_PROVIDER=openai-compatible
STT_BASE_URL=http://192.168.1.20:8001/v1
STT_API_KEY=any-value
STT_MODEL=your-speech-model
PRIVACY_APPROVED_PROVIDERS=192.168.1.20
```

A server on your own network needs no spending approval or per-child permission, because nothing leaves it. If it forwards requests to a cloud service, that service's terms and the permission rules apply, and this setting must not be used that way. No self-hosted model has been tried.

## Test with the real services

Only when a provider is permitted and approved. Uses made-up questions.

```bash
npm run test:live:providers
```

For Groq there is a separate command that needs only a key and an explicit flag, because it sends nothing about any child: see [API-KEY-SETUP.md](API-KEY-SETUP.md).

The command above runs whichever tasks are switched on: a lesson and a Tamil doubt, a spoken sentence in each of the eleven languages, and recognition of speech made by this Mac's own voices in six languages (including Tamil, Telugu, Hindi and English). Results and audio go to `test-results/live-providers/`. Read and listen: the checks cannot judge correctness, and synthetic speech says nothing about how well children are understood.

## Switching between providers

Groq, OpenRouter and Gemini can answer in turn when one hits a limit or an outage. See [PROVIDER-CHAIN.md](PROVIDER-CHAIN.md).
