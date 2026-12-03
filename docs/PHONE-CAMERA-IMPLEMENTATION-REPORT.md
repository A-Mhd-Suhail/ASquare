# Phone Camera: implementation report

## Architecture
The phone's camera is an **in-app remote video source**, not a system webcam; it is not in `enumerateDevices()`.

- **Pairing and signalling:** one Next.js route, `POST /api/phone-camera` (ops: create, claim, send, poll, close). It passes small WebRTC messages (offer, answer, ICE) between the two browsers by polling (0.8–2 s). Supabase Realtime was not used: students are not Supabase-authenticated, so private channels would have needed new auth and policies. Existing RLS is untouched; no migration was added.
- **Session store:** in memory for a single server; the existing `server_documents` table (service role, no browser access) when `AVT_STATE_STORE=supabase` (Vercel). The database path is **untested**, and I did not check that the migration is applied.
- **Video:** browser WebRTC, phone → Mac, peer to peer. The server never sees video. Nothing is recorded or stored.
- **ICE:** free public STUN only (Google). **No TURN.**

## Files
Created: `src/lib/phone-camera/{protocol,client,useHostCamera}.ts`, `src/lib/server/phone-camera.ts`, `src/app/api/phone-camera/route.ts`, `src/app/phone-camera/page.tsx`, `src/components/work/{PhoneCameraPage,PhoneCameraConnect}.tsx`, `tests/unit/phone-camera.test.ts`, `tests/e2e/phone-camera.spec.ts`, this report.
Modified: `src/components/work/Camera.tsx` (Phone Camera option; phone tracks are never stopped by the local camera's Stop), `src/app/test/written/page.tsx`, `.env.example`, `package.json` (+`qrcode-generator`, zero dependencies).

## How QR pairing works
1. Mac "Connect Phone Camera" → server makes a session id, a host secret and a pairing token (32 random bytes each). Only SHA-256 hashes are stored.
2. QR = `https://<base>/phone-camera#s=<id>&t=<token>`. The token is after `#`, so it is never sent to a server, log or referrer.
3. Phone claims it once; it is then spent. Unused codes expire after 2 minutes; reuse, wrong tokens and expired codes get 410. The phone removes the token from the address bar and keeps only its own secret in sessionStorage.
4. Mac shows Waiting for phone → Phone connected → Camera ready, with a "Make a new code" button.

## Video flow
Phone taps Start Camera (`getUserMedia`, rear camera, ≤1280×960, ~15 fps, ≤1.2 Mbps) → creates the offer → Mac answers → ICE candidates trickle both ways → stream appears in the Camera list. Failures retry up to 3 times, then show an honest message. A Mac refresh resumes (the phone resends its offer); a phone refresh needs one new tap. A silent Mac ends the phone's camera after ~30 s; both sides silent for 45 s ends the session; hard limit 2 hours. Disconnect stops all tracks and closes the connection.

## Security
Hashed single-use short-lived secrets; per-session secrets for Mac and phone, compared in constant time; same-origin checks; rate limits on create and claim; message size and queue caps; no keys in URLs; QR drawn locally; sessions swept after expiry. The user's existing security policies are unchanged.
Note: STUN lets Google's STUN servers see the devices' public IPs.

## Cost and network limits
No paid services. Without TURN, some strict school/office/carrier networks cannot connect directly; the app then says so and suggests another network or photo upload. A TURN relay would fix it but costs money, so it was not added. The phone cannot open `localhost`: the app must be reachable at a public https address (or set `PHONE_CAMERA_BASE_URL`); the modal warns otherwise.

## Test results
**Automated, simulated (two Chromium windows, fake cameras, one machine):**
- typecheck and lint clean; 9 unit tests pass (single use, expiry, wrong secrets, routing, size cap, close, quiet timeout).
- 4 browser tests pass: QR → pair → phone camera started → appears in selector → selected, live video (videoWidth > 100) → switch to computer camera and back → capture → existing check pipeline → phone stays connected → phone disconnect stops the stream; reused/invalid code and strangers refused (403/410, cross-origin 403); Mac and phone refresh reconnect; permission-denied message.
- Screenshots in `test-results/phone-camera-*.png`.

**Real-device tests: NOT done.** Not tested: a real Android phone scanning the QR, Android Chrome permission prompt, real rear camera, two separate internet connections, the Supabase-backed store, and expiry waiting the real 2 minutes (covered by unit tests with a fake clock).

## Remaining issues
- Real Android and cross-network testing is needed, with a public https deployment.
- Phone refresh needs one tap; a Mac that crashes is detected only after ~30–45 s.
- The "Which camera works for paper?" help text does not mention the phone option.
