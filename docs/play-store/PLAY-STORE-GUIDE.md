# Putting Nebula on Google Play

Written 13 December 2026. Google changes its rules; if the Play Console says something different, follow the Console.

## Step 1. Publish the new code

Commit and push. Wait for Vercel to finish, then open:

- https://ai-visual26.vercel.app/privacy
- https://ai-visual26.vercel.app/delete-account
- https://ai-visual26.vercel.app/manifest.webmanifest

Optional: to show your own email in the privacy policy, add `NEXT_PUBLIC_CONTACT_EMAIL` in Vercel and redeploy. Anyone can read it there. Without it the policy points to the email on your Play page.

## Step 2. Make the Android file (free)

1. Open https://www.pwabuilder.com and enter `https://ai-visual26.vercel.app`.
2. Choose Package for stores, then Android.
3. Package ID: `com.nightberriez.nebula` (it must match Play Console and can never be changed). App name: `AI Nebula Learning`.
4. Download the zip. It has the `.aab` file for Play and a signing key.
5. Keep the signing key and its passwords somewhere safe. Never put them in this project or in a chat.

## Step 3. Create the app in Play Console

Create app: name `AI Nebula Learning`, package name `com.nightberriez.nebula`, type App, category Education, Free.

### Store listing

Short description (80 characters at most):

> An AI teacher on a living chalkboard, for Pre-KG to Class 5.

Full description:

> Nebula teaches children on a chalkboard that draws and speaks, in English, Tamil and Telugu.
>
> • Visual lessons with drawings and voice
> • Ask a doubt at any moment and the teacher stops to explain
> • Explains again in a new way when an answer is wrong
> • Five cartoon teachers to choose from
> • Subject tests with a report of what to practise next
> • Check written work with the camera
> • Point, pinch and write in the air with your hand (the video stays on the device)
> • Parent area: permissions, progress and deleting data
>
> For parents: answers from the AI teacher can be wrong, so please learn together with your child. AI features need a parent's permission. No advertisements and no tracking.

Graphics: app icon `public/icons/icon-512.png`, feature graphic `docs/play-store/feature-graphic.png`, phone screenshots in `docs/play-store/screenshots/`.

### App content (the forms that decide rejection)

| Form | Answer |
|---|---|
| Privacy policy | `https://ai-visual26.vercel.app/privacy` |
| App access | "Some features are restricted". Give the family code and write: open Parent area, enter the code, allow the permissions for the child |
| Ads | No ads |
| Target audience | Ages 5 and under, 6–8, 9–12. Do not claim it is for adults: the app is clearly for children |
| Content rating | Education. No violence, no purchases, no users talking to each other. Say yes if asked about AI-generated content |
| Data deletion URL | `https://ai-visual26.vercel.app/delete-account` |
| AI-generated content | Users report with "Report this answer" or "Report this question" inside the app |

### Data safety

Collects data: Yes. Encrypted in transit: Yes. Users can ask for deletion: Yes. Data sold: No.

Hand control (added 14 December 2026) uses the camera on the device only: the video is not saved or sent, so it adds nothing to the table below. The camera and Photos answers stay as they are. Air writing that the student sends to the AI reader is already covered by "Photos".

Vercel, Supabase and Groq process data for you, which Google counts as "collected", not "shared".

| Data type | Why | Optional? |
|---|---|---|
| Email address | Parent account | Yes |
| Name (the child's nickname) | App functionality | No |
| Voice or sound recordings | Spoken questions; not stored | Yes |
| Photos | Reading written work; not stored | Yes |
| Other user-generated content (questions, answers, book text) | App functionality | No |
| App interactions (lessons, progress, tests) | App functionality | No |

## Step 4. Testing before production

1. Test and release, then Closed testing: upload the `.aab`.
2. Add at least 12 testers by their Google email, and send them the join link and the family code.
3. Personal accounts created after 13 November 2023 need 12 testers opted in for 14 days in a row. Invite about 15 so one leaving does not reset it.
4. Then apply for production access and answer the questions about what testers said.

## Step 5. Remove the address bar

After the first upload: Play Console, then App integrity, then App signing. Copy the SHA-256 certificate fingerprint (it is public, not a secret). It goes into `public/.well-known/assetlinks.json`, with the one from PWABuilder's zip too. Push again. Until then the app shows a browser bar at the top.

## Risks that remain

- **Nothing can promise approval.** Google reviews each app, and children's apps are checked more strictly.
- **India's data protection rules (from 13 May 2027):** a child's parent must be verified. The app only records what the person says; it does not check identity or age. Add that check and get legal advice before a public launch.
- **Family code:** strangers who install the app cannot use AI features without it. Removing it would let anyone use up your free AI limit.
- **Groq:** the account holder must be 18 or older, and you are responsible for the laws that apply to children using the app.
- **Free hosting:** Vercel's free plan is for non-commercial use.
