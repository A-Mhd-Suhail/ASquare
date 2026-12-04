# Nebula: complete premium redesign report

## 1. Skills used
- **Impeccable** (installed into `.claude/skills/impeccable`, lock in `skills-lock.json`). Its SKILL.md, the new-work playbook and the craft floor were read and followed: product context first (`PRODUCT.md`), a committed visual direction, then the craft-floor bans (no eyebrow labels, gradient text, glass, side-stripe borders, hard offset shadows, nested cards, glyph or emoji icons).
- The Impeccable security scanners (Socket, Snyk) flagged warnings at install. They were reported to the owner.
- Not done: the Impeccable interview round (the brief asked for uninterrupted delivery, so `PRODUCT.md` was written from the repository and the brief, and says so); `DESIGN.md`, the surface brief, the detector run and the finish reviewer/documenter sub-agents. These were not run.

## 2. Direction
**A classroom, not a SaaS page.** The green chalkboard is the one dark, saturated object. Everything around it is warm paper and ink, with one chalk-yellow action colour. Each of the five teachers re-tints only the accent and frame, so the app still feels like the same school.

## 3. System decisions
- **Colour:** paper `#f3f5f1`, ink `#10261f`, board `#14453b`, chalk yellow `#f3c13a` (deep `#d9a31c` for borders and text on paper), semantic leaf, danger and info tints. Subject tints are in `src/lib/subject-tint.ts`.
- **Type:** Bricolage Grotesque (display), Atkinson Hyperlegible Next (body), Noto Sans Tamil and Telugu (real fonts, not fallbacks), Andika on the board.
- **Shape:** one radius scale; flat surfaces with hairlines; shadows only for things that float.
- **Components** (`src/app/globals.css`): `.btn` (primary, sun, quiet, danger, big, tool, busy spinner), `.panel`, `.card-link`, `.field`, `.choice`, `.seg`, `.tag`, `.chip`, `.status`, `.notice`, `.meter`, `.empty`, `.nav-link`, `.bottom-nav`, `.source-list`, `.qr-frame`, and the landing set (`.lp-*`). Each has hover, focus-visible, active and disabled states; busy uses `aria-busy`.
- **Icons:** `src/components/ui/Icon.tsx` (SVG check, cross, dash, help) replaces text glyphs.

## 4. Pages redesigned
Landing, onboarding and student login, dashboard (the board is the hero with the ask form, the teacher on a ledge, Continue, subjects with meters), curriculum, classroom and board, teacher chooser, test, written-work check with camera and phone camera, progress, settings, parent area, about, privacy, books, phone-side camera page, 404.

Before and after screenshots (desktop, tablet and mobile where captured) are in `docs/redesign/before/` and `docs/redesign/after/`.

## 5. Interactions
- Camera sources are a radio list (MacBook Camera, other cameras, MacBook Desk View Camera, Phone Camera) instead of a dropdown, with the phone connect control in the phone's own row.
- Phone camera dialog: QR (drawn locally), three plain steps, status steps, countdown, expired and unreachable notices, disconnect.
- Camera mode is a dark full-screen room with a shutter button and a live status line.
- Motion: chalk underline draw, rise-in, waveform. All respect `prefers-reduced-motion`.

## 6. Responsive, accessibility, performance
- Checked at desktop, tablet and 390px phone width with no horizontal overflow (Playwright `fits` checks and screenshots).
- 48px targets on child-facing actions, visible focus, labels on icon-only controls, status in words not colour alone.
- The automated axe checks in `tests/e2e/platform.spec.ts` pass on `/`, onboarding, dashboard, curriculum, progress, privacy, classroom, a running lesson and the parent area. Automated checks only; no screen-reader pass was done.
- Performance: fonts are self-hosted variable fonts via Next; no new runtime dependencies for the UI; no images added for decoration. No Lighthouse run was done.

## 7. Defects found and fixed during verification
- **Shutter button unclickable.** The live `<video>` in camera mode overflowed its stage and covered the Capture button. Fixed in `globals.css` (`.camera-mode-stage` clips, the video fits with `object-fit: contain`). Found by the `camera.spec.ts` e2e test.
- Landing class ruler used `aria-label`s that did not contain the visible text (axe `label-content-name-mismatch`). The labels were removed and the visible text is the name.
- On phones the landing header hid About; it is now always shown.
- Native progress bars rendered grey; fixed.

## 8. Files changed
`src/app/globals.css`, `layout.tsx`, `page.tsx`, `about`, `curriculum`, `dashboard`, `onboarding`, `parent`, `progress`, `settings`, `test`, `test/written`; `src/components/` board, books, characters, classroom, landing, parent, tests, ui (new `Icon.tsx`, `Spotlight.tsx` removed), work (`Camera`, `PhoneCameraConnect`); `src/lib/subject-tint.ts`; tests `groq-free`, `phone-camera`, `doubts`, `teachers` (selectors and copy only, plus the teacher theme test now reads `--accent`); new `PRODUCT.md`, `docs/redesign/`, `skills-lock.json`. No API, data model, permission gate or security code was touched.

## 9. Test results
See section 10 for the final figures. Run in this session: `tsc --noEmit` clean, `eslint` clean, Vitest 65 files and 1175 tests passed, `next build` succeeded.

## 10. Limitations
- No Impeccable detector, DESIGN.md or reviewer pass (section 1).
- Real-AI paths (Groq teaching, Whisper) and a physical phone camera were not exercised; tests use the fake camera device and mock providers.
- Tamil and Telugu were checked for font loading and layout, not by a native reader.
- Some secondary parent sub-screens carry the new tokens but did not get a bespoke layout pass.
