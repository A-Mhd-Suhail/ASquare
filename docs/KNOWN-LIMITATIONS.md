# Known limitations and blockers

**Ready for:** local testing with built-in lessons, device voices and imitated services. **Not ready for:** any child using an outside AI or speech service, or production use with children.

## Approval blockers

| Blocker | What would clear it |
|---|---|
| No review of Groq for children recorded | Your review and both approvals ([API-KEY-SETUP.md](API-KEY-SETUP.md)) |
| Groq leaves all legal duty for children's use to the operator | Your legal review of Groq's agreement, data handling and location |
| Verifiable parental consent (DPDP Rules, Rule 10, from about 13 May 2027) | A way to check that the person consenting is an identifiable adult. The app records a declaration only |
| Age verification | Same |
| Privacy notice and contact | The operator's published notice, a named contact, and legal review |
| Breach and security obligations (Rules 6 and 7) | Encryption at rest, access monitoring, backups, and a breach notification process |
| Gemini (optional) | Google bars it in apps for under-18s: written permission or changed terms |
| Azure, Claude or Sarvam (optional) | Their terms, keys, both approvals and the safeguards above |

## Never tested with a real service

- Groq has had one live test with made-up content ([LIVE-GROQ-TEST.md](LIVE-GROQ-TEST.md)), through the test harness, not the app's screens. No teaching, listening or speaking request has reached Gemini, Claude, Azure, Sarvam or OpenAI.
- Teaching accuracy, safety refusals, Indian-language quality, transcription of real speech, voice quality, behaviour with several users and actual charges are unknown or not established.
- Real microphones, real children's speech, real classroom noise, and real phones and tablets have not been tried.
- Supabase, Docker (not installed on this computer) and any deployment have never run.

## Groq

- The account used for testing reports 8,000 tokens a minute and 1,000 requests a day for the teaching model: about three questions a minute, too few for ten children ([COSTS.md](COSTS.md)).
- Automatic language detection was removed: it wrote short Tamil speech in Hindi script and short Telugu speech in Tamil script. With the language given, Tamil and Telugu still had word errors, and in the final check Telugu was misheard.
- Some live Hindi and Telugu answers about plants were wrong or muddled.
- Groq loses some gpt-oss replies that start with `{`. The app's instruction avoids this in the runs so far; it relies on behaviour Groq does not document, so watch for empty answers after any model change.
- No published accuracy for Tamil, Hindi or Telugu speech, or for young children. Whisper can invent words from noise; the app drops stretches the model itself marks as silence, which cannot catch every case. Silence is checked before sending only for WAV recordings, which is what the app normally sends.
- Odia is not in Groq's language list: the model has to detect it.
- No speech in Tamil, Hindi or Telugu. The English voice is a preview model that Groq may change or withdraw, takes 200 characters at a time (a long sentence costs several requests), and its pace is set by playing the sound faster or slower.
- No configurable safety filter was found for the chat interface.
- If an answer is interrupted, Groq's charge for it is not documented; the app counts an estimate.
- The model, its price and its limits can change. An unknown model is priced high.
## Subject limits

- The local screen for unrelated questions is a short English word list. In other languages, and for anything it does not list, the model's judgement decides, and that is untested.
- It can be wrong both ways: a school question mentioning a film or a game without a sum or a word like "spell" would be turned away.
- The Tamil and Telugu wording of "That's not related to our subject" has not been checked by a native speaker. Other languages get the English sentence.
- Approved subjects are four: early literacy, English, mathematics, and EVS and science. Other school subjects (a second language, computers, general knowledge) cannot be switched on separately; the model is asked to judge them.
- The approved-subject list is sent by the browser. It guides the teacher; it is not a security control.

## Teaching quality

- Only arithmetic is checked automatically. Science and language answers can be wrong.
- The safety screen, the check of text from the model, the spoken-sum check and the local drawing planner are pattern lists, mostly English. They will miss things. A grown-up should supervise.
- Built-in lessons cover letters, counting, operations, tables, shapes and fractions, in English only. Their question understanding is deliberately narrow.
- No teacher has reviewed lessons or the curriculum outline.
- The AI is given 25 visual types. A topic without a fitting picture gets a generic flow diagram.

## Voice

- Listening is not live: one recording of up to 20 seconds is sent after the child stops.
- "Send it again" keeps a failed recording in memory only until the next question or leaving the page.
- Automatic detection for the spoken language has been removed; the learner's chosen language is always sent.
- Speech is fetched one sentence at a time, not streamed within a sentence.
- "Stop when I speak" keeps the first word only with server recognition. With on-device or browser recognition the first word can be clipped.
- It reacts to loudness, so a television or a sibling can trigger it.
- Device voices resume from the word reached only where the voice reports words; otherwise the sentence is repeated. Server audio resumes exactly where it stopped.
- Speaking speed for Gemini voices (optional) is requested in words, so it may not be followed precisely.
- The lesson pauses when the tab is hidden and waits for Continue.
- On the Mac used for testing there was no device voice for Malayalam, Marathi, Gujarati, Punjabi or Odia.

## Permission, privacy and safety

- Permission is recorded by anyone who knows the family code, is signed in, or (development only, no code set) anyone at all.
- Where one family code is shared by many families, any of them could give or withdraw permission for a learner whose identifier they know. Use cloud sign-in for several families.
- Redaction covers common phone, email, ID and "my address is" formats. Names are not detected. A voice recording cannot be cleaned before it is sent.
- A reported answer stays in that browser for the parent. Nothing reaches an operator.
- Lessons are removed after the chosen time only for children shown on that device, when the app is opened.
- The server's permission and usage records are plain files on disk.
- The parent PIN can be bypassed by someone who can use browser developer tools.

## Product

- Screens, built-in lessons and the teacher's connecting phrases are English only.
- Practice is limited to questions inside lessons. Tracing is shown, not checked.
- Pictures are system emoji and differ between devices.
- After a reload the current step is replayed from its start.
- An animation in a hidden tab waits until the tab is visible. The offline case is not supported.

## Scale and cost

- One server process. Usage and permission records are local files.
- Per child and per lesson limits trust an identifier from the browser.
- The default spending limits (US$1 a day, US$15 a month) are below the estimate for ten children with any paid setup using cloud voices. The AI stops when a limit is reached.
- Ten sessions were tested only against an imitation. Real provider speed and limits under load are unknown, and no free tier is claimed to be enough.
- Cost figures are estimates; the provider invoice is authoritative.
- Errors are logged by the server (route and error name only); nothing collects or alerts on them. No backups.

## Verification gaps

- Browser coverage is Playwright's engines on macOS, not real iPhones, Android tablets or Windows.
- Accessibility was checked with automated rules only.

## Tests, books and written work

See "Limits" at the top of [FINAL-REPORT.md](FINAL-REPORT.md).
