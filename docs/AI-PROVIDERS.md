# AI providers: what to use, why, and how to switch it on

Checked against official pages on **1 December 2026** unless marked otherwise. Terms and prices change: read the linked pages again before relying on them. This is engineering research, not legal advice.

**Status: no outside AI or speech service is switched on, and none has been tested with a real account.** Every cloud adapter has been tested only against a local imitation of its documented interface.

## Recommendation

| Responsibility | Recommended for testing | Alternatives | Tested with the real service? |
|---|---|---|---|
| Teaching: explanations, doubts, lesson plans | Anthropic Claude, start with `claude-sonnet-5-5` and compare `claude-haiku-5-5` | Sarvam `sarvam-105b` (needs written confirmation first); a model you host yourself | No |
| Speech to text | Azure AI Speech, Central India | Sarvam `saaras:v4`; a speech model you host yourself | No |
| Text to speech | Voices installed on the device (free, nothing sent) | Azure neural voices for languages the device lacks | Device voices yes, on one Mac. Cloud voices no |
| Animation | The app's own validator and board. The teaching model suggests drawings, or `ANIMATION_PLANNER=local` draws from its words | none needed | Local code, tested |
| Interruption: pause, save, answer, resume | The app's own code, no model | none needed | Local code, tested |

Why:

- **Claude** is the one teaching provider checked whose published rules describe how a product used by minors may work. Anthropic requires safeguards that **this app only partly has** (see below).
- **Azure** states that real time speech audio and text are not stored, lists all eleven languages the app offers, and no under-18 ban was found in its AI code of conduct. Its Product Terms were **not** checked.
- **Device voices** cost nothing and send nothing. On the Mac used for testing they cover English, Hindi, Tamil, Telugu, Kannada and Bengali, not Malayalam, Marathi, Gujarati, Punjabi or Odia. Tablets and phones differ.
- **Which model teaches better is unknown.** No model has answered a question in this app. Sonnet is suggested as the starting point; Haiku costs about one twentieth as much. Run the live test with each and read the answers.

If no `ANTHROPIC_MODEL` is set, the app uses `claude-opus-5-5`, the most expensive of the three. Set the model you want.

## What the terms say

### Google Gemini: off

- The [Gemini API Additional Terms](https://ai.google.dev/gemini-api/terms) (effective 23 March 2026) require API users to be 18 or older. They also bar use in an app "likely to be accessed by individuals under the age of 18". No permission route is described on the page.
- The [Google Cloud Service Specific Terms](https://cloud.google.com/terms/service-terms), section 20(d), carry the same kind of restriction for Generative AI Services. Whether Google's Speech-to-Text and Text-to-Speech count as those services was **not verified**, so no Google speech adapter was built.

The app refuses to call Gemini unless `GEMINI_CHILD_USE_PERMISSION` records Google's written permission or changed terms, and both approvals are given. The check is a record you make; the app cannot verify it.

### Anthropic Claude: allowed with safeguards

- [Guidelines for organisations serving minors](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors) (16 March 2026) and [child safety guidance for developers](https://support.claude.com/en/articles/15591275-child-safety-guidance-for-developers) (26 June 2026).
- [Commercial terms](https://www.anthropic.com/legal/commercial-terms) (effective 17 June 2025): Anthropic may not train models on customer content.
- [Retention](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data): API inputs and outputs are deleted within 30 days, with exceptions (flagged content may be kept up to 2 years). Zero retention only by agreement.

| Safeguard Anthropic lists | In this app |
|---|---|
| Age verification | **Missing.** A parent PIN and a tick box only |
| Content moderation and filtering | Partial: a short English screen, the model's own safety, a teaching-only prompt, a strict drawing format |
| Monitoring and reporting | **Missing.** Usage counts only; no review or report channel |
| Guidance for children on safe use | **Missing** |
| Compliance with child privacy law, stated publicly | **Missing.** The privacy page is a draft |
| Telling users they are talking to AI | Partial: an "AI teacher" label on answers. Add a plain notice |

### Sarvam AI: ask first

- [Terms](https://www.sarvam.ai/terms-of-service) (version 2.0, 29 July 2026): under-18s may use the services only with verifiable parental consent.
- [Privacy policy](https://sarvam.ai/privacy-policy) (29 July 2026): says the services are "NOT directed to children under 18". It also says content is used to train models unless you opt out (the heading says "opt-in"; ask which applies).
- [Retention](https://docs.sarvam.ai/api/platform/data-retention.md): the documentation says data is kept until a workspace owner sets a period; the privacy policy says 30 days by default. Zero retention can be selected for model APIs.
- Data is processed in India and may be transferred abroad.

Before any child: written confirmation that a children's app may use it, training opted out, retention set.

### Microsoft Azure AI Speech

- [Speech to text privacy](https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/speech-to-text/data-privacy-security): real time audio is processed in memory and not stored. The page does not name the short audio REST API this app uses, and states no region for it.
- [Text to speech privacy](https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/text-to-speech/data-privacy-security): real time text and audio are not stored. No processing region is stated.
- Neither page states in words that real time data is never used for training. Ask Microsoft.
- [AI code of conduct](https://learn.microsoft.com/en-us/legal/ai-code-of-conduct) (1 May 2026): requires consent where law requires it and disclosure that voices are synthetic; forbids inferring emotion from speech. No under-18 ban found.

### Others looked at

- **OpenAI** says not to process personal data of children under 13 without zero data retention ([guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)). Not recommended or configured.
- **Browser speech.** Some browsers send audio to their maker to recognise it ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)), and some voices are remote ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService)). The app now uses only on-device recognition and on-device voices unless `BROWSER_CLOUD_SPEECH_APPROVED=true`.

## India: children's data

From secondary sources. The official MeitY pages refused automated access and the Gazette text was **not read**, so have a lawyer confirm each point.

- The Digital Personal Data Protection Act 2023 treats anyone under 18 as a child. Section 9 requires verifiable parental consent before processing a child's data and bars tracking, behavioural monitoring and advertising aimed at children.
- The Rules were notified in November 2025. The children's provisions are reported to start on **13 May 2027** ([overview](https://en.wikipedia.org/wiki/Digital_Personal_Data_Protection_Rules,_2025), [Rule 10](https://dpdpa.com/dpdparules/rule10.html)).
- Educational institutions have some conditional exemptions ([Rule 12](https://dpdpa.com/dpdparules/rule12.html)). Do not assume this app qualifies.
- The app's consent tick box is a declaration, **not** verifiable consent.

## Before a child's words go to any service

1. Read that provider's current terms and privacy pages, and get written answers where this page says to ask.
2. Add what is missing from the safeguards table.
3. Publish a privacy notice naming the provider, and obtain consent that meets the law.
4. Set the provider's retention and training choices.
5. Only then add it to `PRIVACY_APPROVED_PROVIDERS` and `PAID_APPROVED_PROVIDERS`.

The app enforces step 5. Steps 1 to 4 are yours.

## Keys you need

For the recommended test setup. Paste them into `.env.local` yourself; never into a chat, never into git.

| Setting | Where it comes from | Needed for |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude Console (platform.claude.com), with billing | Teaching |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` or `claude-haiku-5-5` | Teaching |
| `AZURE_SPEECH_KEY` | An Azure AI Speech resource (pay as you go, S0), Central India | Listening, and cloud voices |
| `AZURE_SPEECH_ENDPOINT` | The resource's endpoint, `https://NAME.cognitiveservices.azure.com` | Listening |
| `AZURE_SPEECH_REGION` | `centralindia` | Cloud voices only |
| `SARVAM_API_KEY` | Sarvam dashboard | Only if you choose Sarvam |

Not needed: a Gemini key, an OpenAI key, Supabase.

```
AI_PRIMARY_PROVIDER=anthropic
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-5-5
STT_PROVIDER=azure
AZURE_SPEECH_KEY=
AZURE_SPEECH_ENDPOINT=
TTS_PROVIDER=none
PRIVACY_APPROVED_PROVIDERS=anthropic,azure
PAID_APPROVED_PROVIDERS=anthropic,azure
```

Restart the app. The Setup tab in the Parent area shows what is on and why anything is off.

### A server you host yourself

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

A server on your own network needs no spending approval. If it forwards requests to a cloud service, that service's terms still apply. No self-hosted model has been tried.

For a remote OpenAI compatible service (Sarvam's chat API is one: `https://api.sarvam.ai/v2`), put its host name in both approval lists, for example `api.sarvam.ai`, and set `PRICE_INPUT_PER_MTOK` and `PRICE_OUTPUT_PER_MTOK`.

## Test with the real services

Only after approval. Uses made-up questions, not a child's.

```bash
npm run test:live:providers
```

It runs whichever roles are configured and approved: one lesson and one Tamil doubt, a spoken sentence in each of the eleven languages, and recognition of speech generated by this Mac's own voices in six languages. Expected charge for one run with the setup above: **under US$0.10** (estimate). Results and audio go to `test-results/live-providers/`. Read and listen: the checks cannot judge correctness. Synthetic speech also says nothing about how well real children are understood.

Costs for regular use: [COSTS.md](COSTS.md).
