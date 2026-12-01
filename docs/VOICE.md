# Voice

Each learner has a language: English, Tamil or Telugu (other saved languages become English). A parent must also allow voice for each child, and give permission before a recording or the teacher's words go to any outside service. Built-in lessons are in English only; Tamil and Telugu questions go to the AI teacher.

## Languages at a glance

"Documented" means the provider's own documentation lists the language. "Tested" means something was run. Groq transcription has been tried live only with short phrases from this Mac's voices ([LIVE-GROQ-TEST.md](LIVE-GROQ-TEST.md)); Groq speech has not been tried.

| Language | Speech to text: documented | Speech to text: tested | Speech to text: fallback | Text to speech: documented | Text to speech: tested | Text to speech: fallback |
|---|---|---|---|---|---|---|
| English | Yes: Groq Whisper lists `en`. No per-language accuracy published | Live, Mac voice: two phrases exact. No real speakers | Typing. On-device recognition if the device offers English | Yes: Groq English voice (preview, off by default) | Groq: no. Device voice spoke at zero volume; how it sounds was not judged | Device voice (default) |
| Tamil | Yes: Groq Whisper lists `ta`. No per-language accuracy published | Live, Mac voice: word errors; automatic detection removed (it misread them). Final check: answered correctly. No real speakers | Typing. On-device recognition only if the device offers Tamil | No: Groq speech is English only. Device voice | Device voice spoke at zero volume; how it sounds was not judged | Device voice |
| Hindi | Yes: Groq Whisper lists `hi`. No per-language accuracy published | Live, Mac voice: word errors. No real speakers | Typing. On-device recognition only if the device offers Hindi | No: Groq speech is English only. Device voice | Device voice spoke at zero volume; how it sounds was not judged | Device voice |
| Telugu | Yes: Groq Whisper lists `te`. No per-language accuracy published | Live, Mac voice: word errors; automatic detection removed (it misread them). Final check: misheard. No real speakers | Typing. On-device recognition only if the device offers Telugu | No: Groq speech is English only. Device voice | Device voice spoke at zero volume; how it sounds was not judged | Device voice |

Speech to text uses `whisper-large-v3-turbo`, or `whisper-large-v3` for languages named in `GROQ_STT_ACCURACY_LANGUAGES`. Only the turbo model has been run against the real service, and no speech from a real person has been transcribed. Automatic language detection has been removed; the chosen language is always sent. The Hindi row is no longer offered and stays as the earlier record.

## The teacher speaking

| Option | How | Pause and resume |
|---|---|---|
| Voices on the device (default) | Browser speech synthesis, sentence by sentence, **on-device voices only** | From the word reached, where the voice reports words; otherwise the sentence again |
| Server speech | `/api/tts` through an approved provider (planned: Groq's English voice, off until `GROQ_TTS_ENABLED=true`). Other languages use the device voice for that sentence. Next sentence fetched ahead. Captions take over after 20 seconds without an answer | Exact position |
| Words only | Captions timed to reading speed | Exact position |

The **speed** button in the classroom cycles through slower, normal and faster, on top of the pace set for the class. A change takes effect from the next step.

Remote browser voices are used only with `BROWSER_CLOUD_SPEECH_APPROVED=true`. With no suitable voice, or if sound fails, captions take over and the lesson continues.

Real check, 1 December 2026 (earlier passes), macOS 27.2.1, WebKit and Chromium at zero volume: on-device voices spoke English, Hindi, Tamil, Telugu, Kannada and Bengali; there was none for Malayalam, Marathi, Gujarati, Punjabi or Odia. The four voices for English, Hindi, Tamil and Telugu started in 2 to 25 ms and reported word positions, and pause and resume continued from the reported word in both engines (checked in English). **How they sound was not judged.** Check the actual tablets or phones.

## The child speaking

In order of preference:

1. **Recognition on the device**, after a grown-up presses **Set up listening on this device** under Parent area, Sound and voice. Nothing is sent.
2. **Server recognition** through an approved provider (planned: Groq `whisper-large-v3-turbo`, which lists Tamil; no per-language accuracy is published): one recording of up to 20 seconds, converted to 16 kHz WAV, sent after the child stops. A recording with no speech is not sent. A microphone unplugged part way, or no answer in 35 seconds, is reported to the child.
3. **The browser maker's service**, only with `BROWSER_CLOUD_SPEECH_APPROVED=true`.
4. **Typing** always works.

On that Mac, Chromium offered an on-device pack for English and Hindi only, and reported the other nine languages unavailable; WebKit could not be asked. Installing a pack through the app has been tested only with a stand-in. **So voice questions in most Indian languages need a server provider.**

Real recognition with a real microphone, and with children's speech, has not been tried.

## Stop when I speak

The browser measures microphone loudness locally; sustained speech (about 160 ms) pauses the lesson, then listening starts. If nothing is understood, the lesson continues.

- Loudness is not speech recognition. A television, siblings or loud speakers can trigger it. Use headphones.
- The threshold is higher while the teacher talks, so a quiet child may need the button.
- With **server** recognition the app keeps the last 0.8 seconds of sound in memory while this is on, so the first word is included. Older sound is discarded and nothing is sent unless speech starts a question.
- With on-device or browser recognition, listening starts after detection, so the first word can be clipped.

## Server voice settings

See [API-KEY-SETUP.md](API-KEY-SETUP.md). Groq's English voice is `GROQ_TTS_VOICE` (default `diana`; also `autumn`, `hannah`, `austin`, `daniel`, `troy`), on a preview model and off until `GROQ_TTS_ENABLED=true`. No Groq voice has been heard. Gemini is optional and blocked for children; its voice is `GEMINI_TTS_VOICE` (default `Kore`), and no voice has been heard. Sarvam's short recognition takes at most 30 seconds and Azure's 60; the app sends at most 20. Sarvam's `bulbul:v4-flash` does not list Malayalam or Odia, so the default is `bulbul:v3`.

OpenAI lists `whisper-1`, the `gpt-4o` transcription models and its `tts` models as shutting down in early 2027 ([deprecations](https://developers.openai.com/api/docs/deprecations), checked 1 December 2026), if you point the OpenAI compatible adapter there.

## Adding a language

Add it to `lib/languages.ts` with its Azure voice, to a new database migration for `students.language`, check each provider lists it (Groq speaks English only), and have a speaker review the results.
