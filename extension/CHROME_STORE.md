# Chrome Web Store Submission Guide: StudyRoom for Canvas

Everything needed to fill out the Chrome Web Store Developer Dashboard cleanly.

---

## Live Listing & Package (`dist/studyroom-4.0.1.zip`)

- **Chrome Web Store URL:** `https://chromewebstore.google.com/detail/studyroom-for-canvas/ponagopmlcojbeanjdlgklinjglkiiho`
- **Welcome page (opened on first install):** `https://maxdahal.github.io/studyroom/welcome.html`
- **Goodbye page (opened on uninstall via `setUninstallURL`):** `https://maxdahal.github.io/studyroom/goodbye.html`

Status (checked Dec 8, 2026): all three done.

1. ✅ Privacy policy is live at `https://maxdahal.github.io/studyroom/privacy.html` (plain HTML, readable without JavaScript; same text as `PRIVACY.md`, including the Lorem Picsum disclosure). Paste that URL into the Privacy Policy field. The only external host in shipped code is `picsum.photos` (disclosed); the rest are links to the StudyRoom site and the Material You credit.
2. ✅ Store graphic assets are ready in `store-assets/` (all 24-bit PNG, no alpha; sizes verified) (regenerate with `node tests/store-shots.js`; fake student data only):
   - Store icon: `store-assets/store-icon-128.png` (128x128, 96x96 artwork with 16px transparent padding, per Google's icon guidelines)
   - Screenshots, `1280x800`. Preferred: real Canvas with names masked, in `store-assets/real-canvas/` (`1-dashboard-light`, `2-your-day`, `3-settings`, `4-covers`, `5-lets-study`; `6-dashboard-dark` is a spare, the store takes 5). Fake-Canvas fallbacks: `store-assets/1-…5-`.
   - Small promo tile: `store-assets/promo-tile-440x280.png`
3. ✅ Upload `dist/studyroom-4.0.0.zip` (built by `bash ci/ci.sh`: static checks + 21/21 browser tests, 69 runtime files only, no `tests/`, `ci/`, docs or mocks). Manifest: name `StudyRoom for Canvas`, version 4.0.0, 128-char description, no `key`; every permission is used in code and justified below.

---

## Store Listing Copy

- **Extension Name:** `StudyRoom for Canvas` (never "Canvas <something>" to respect Instructure's trademark)
- **Category:** `Education` (or `Productivity`)
- **Short Description (under 132 chars):**
  `A calm study space for Canvas: tidy navigation, deadlines, themes, study sounds and warm light. Not affiliated with Instructure.` (same as the manifest description, 128 characters)
- **Detailed Description:**

> I built StudyRoom for Canvas to make Canvas calmer and easier to use without hiding or replacing any native Canvas information.
>
> What StudyRoom adds:
> - Clean workspace and 8 themes: Light, Warm Paper, Sage, Campus Blue, Blossom, Dark, Cozy Dark, and OLED Black, plus Modern or Solid accent styles and custom fonts (including OpenDyslexic).
> - Themes and course covers: Built-in cover art, optional photo packs, cover shuffling, course nicknames, and pinned courses in one live window.
> - Deadlines and schedule: Up Next list, mini calendar, syllabus date parser, personal dates, today's classes under the top bar, and optional 24-hour and 2-hour desktop reminders.
> - Let's study player and warm light: 13 built-in ambient study sounds (Rain, Lo-fi study, Coffee shop, Fireplace, Ocean waves, and more), a floating mini player, and a click-through warm amber tint.
> - Reading comfort: Adjustable reading text size, line spacing, OpenDyslexic font, Bionic reading, grade blur, and Crunch mode to focus on one course.
> - Instant OFF switch: Turn StudyRoom off anytime to bring back plain Canvas right away.
>
> No account is needed, and no data is ever collected. Grades, classes, and activity stay on your computer and are never shared anywhere. Optional photo covers load from Lorem Picsum without cookies or referrer.
>
> Disclaimer: I made this on my own. It is not affiliated with, endorsed by, or supported by Instructure, Inc. (Canvas LMS) or any school.

---

## Single Purpose Description (Chrome Web Store Privacy Tab)

> StudyRoom restyles the Canvas LMS interface and adds local study tools (themes, course cover customization, deadline reminders, reading comfort controls, locally synthesized ambient sounds, and a warm screen tint) strictly on Canvas pages.

---

## Permission Justifications (Copy/Paste into Chrome Web Store)

| Permission | Justification |
|---|---|
| `storage` | Saves user preferences (theme, accent, font, reading comfort, course nicknames, pins, class times, custom due dates) locally and syncs lightweight visual settings across the user's Chrome profile. |
| `unlimitedStorage` | Stores user-uploaded custom course cover images and locally cached optional cover photos without hitting Chrome's default 10 MB local storage quota. |
| `alarms` | Schedules periodic background checks (every 15, 30, or 60 minutes, user-configurable) to refresh the upcoming deadline badge count and trigger optional 24-hour and 2-hour due-date reminders. |
| `notifications` | Displays optional desktop notifications 24 hours and 2 hours before upcoming Canvas assignment deadlines when enabled by the user. |
| `offscreen` | Hosts an offscreen Web Audio document (`offscreen/audio.html`) so user-triggered ambient study sounds continue playing smoothly while navigating between Canvas pages and tabs. |
| `scripting` | Registers StudyRoom's content scripts on custom university Canvas domains (outside `*.instructure.com`) only after the user explicitly clicks "Turn on for this site" in the popup and grants site permission. |
| `activeTab` | Allows the extension popup to check the active tab's origin so users on a self-hosted school Canvas domain can opt in to enabling StudyRoom on that site. |
| `host_permissions` (`*://*.instructure.com/*`) | Applies StudyRoom's stylesheets and interface enhancements on Canvas LMS pages and reads the user's courses and planner deadlines from their signed-in Canvas session locally. |
| `optional_host_permissions` (`*://*/*`) | Requested only on demand via `chrome.permissions.request` when a student manually clicks "Turn on for this site" for a school that hosts Canvas on a custom domain (e.g., `canvas.university.edu`). |
| **Remote code?** | No. All JavaScript, CSS, fonts, and Web Audio synthesis code are bundled inside the extension package. No remote scripts or `eval` are used. |

---

## Chrome Web Store Privacy Practices Disclosures

- **Do you collect or transmit user data?** Select **No** for all categories (StudyRoom does not send any user data to external servers or third parties; all Canvas data stays locally in the user's browser).
- **Certify Google Chrome Web Store Limited Use disclosures:** Check all three compliance boxes (not sold to third parties, not used for unrelated purposes, not used for creditworthiness/lending).
