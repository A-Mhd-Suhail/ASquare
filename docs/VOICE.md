# Voice

Each learner has a language: English, Hindi, Tamil, Telugu, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi or Odia. A parent must also allow voice for each child, and give permission before a recording or the teacher's words go to any outside service. Built-in lessons and the app's screens are in English.

## The teacher speaking

| Option | How | Pause and resume |
|---|---|---|
| Voices on the device (default) | Browser speech synthesis, sentence by sentence, **on-device voices only** | From the word reached, where the voice reports words; otherwise the sentence again |
| Server speech | `/api/tts` through an approved provider (planned: Gemini TTS), next sentence fetched ahead. Captions take over after 20 seconds without an answer | Exact position |
| Words only | Captions timed to reading speed | Exact position |

The **speed** button in the classroom cycles through slower, normal and faster, on top of the pace set for the class. A change takes effect from the next step.

Remote browser voices are used only with `BROWSER_CLOUD_SPEECH_APPROVED=true`. With no suitable voice, or if sound fails, captions take over and the lesson continues.

Real check, 1 December 2026, macOS 27.2.1, WebKit and Chromium at zero volume: on-device voices spoke English, Hindi, Tamil, Telugu, Kannada and Bengali; there was none for Malayalam, Marathi, Gujarati, Punjabi or Odia. **How they sound was not judged.** Check the actual tablets or phones.

## The child speaking

In order of preference:

1. **Recognition on the device**, after a grown-up presses **Set up listening on this device** under Parent area, Sound and voice. Nothing is sent.
2. **Server recognition** through an approved provider (planned: `gemini-3.5-transcribe`; Tamil unconfirmed): one recording of up to 20 seconds, converted to 16 kHz WAV, sent after the child stops. A recording with no speech is not sent. A microphone unplugged part way, or no answer in 35 seconds, is reported to the child.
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

See [API-KEY-SETUP.md](API-KEY-SETUP.md). Gemini's voice is `GEMINI_TTS_VOICE` (default `Kore`); no voice has been heard yet. Sarvam's short recognition takes at most 30 seconds and Azure's 60; the app sends at most 20. Sarvam's `bulbul:v4-flash` does not list Malayalam or Odia, so the default is `bulbul:v3`.

OpenAI lists `whisper-1`, the `gpt-4o` transcription models and its `tts` models as shutting down in early 2027 ([deprecations](https://developers.openai.com/api/docs/deprecations), checked 1 December 2026), if you point the OpenAI compatible adapter there.

## Adding a language

Add it to `lib/languages.ts` with its Azure voice, to a new database migration for `students.language`, check each provider lists it, and have a speaker review the results.
