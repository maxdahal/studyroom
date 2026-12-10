# StudyRoom Desk

StudyRoom Desk is the design system of **StudyRoom** ("StudyRoom for Canvas" in the store). Never brand it "Canvas <something>". It started from Material You (Material 3) in Dec 2026 and keeps its best idea, color generated from one accent the student picks. The type, shapes and names are our own (Dec 8, 2026).

What makes it StudyRoom and not a Google app:

- **Type:** Newsreader (a reading serif) for headings, the wordmark and dialog titles; Geist Sans for everything else. Both are bundled in `fonts/`.
- **Shape:** index-card corners. Buttons, fields, nav items and segmented tracks are 12px rounded rectangles, chips 8px, cards 16px, dialogs 24px. Only things that are truly round stay round: switches, avatars, dots and counts.
- **Names:** tokens are `--sr-*` (desk, layer, ink, rule, edge, accent, picked), not M3's role names.

Everything is plain CSS custom properties defined once in `styles/tokens.css` under `body.cf-active`. Shadow roots inherit them from `<body>`.

Rules that sit above this system:

- We restyle Canvas. We never hide or remove anything Canvas shows.
- Never use Inter. Body text is the user's choice (`--cf-font`, default Geist). Headings use `--cf-font-display` (Newsreader), except with OpenDyslexic or Canvas's own font, where headings follow the body font.
- Body text is weight 450, not 400: the user finds 400 too thin. Labels and buttons are 500.
- The Settings sidebar keeps a small credit: "StudyRoom Desk design, built on ideas from Material You".

## Color from your accent

The default Light and Dark themes take their surfaces from the accent (the
Material You idea we kept): `oklch(from var(--cf-accent) L C h)` picks a tone and keeps
chroma low for neutrals. Primary is tone 40 in light (`L 0.50`) and tone 80 in
dark (`L 0.80`); containers sit at `L 0.90` (light) / `L 0.36–0.38` (dark).
Named themes (Warm Paper, Sage, Campus Blue, Blossom, Cozy Dark, OLED Black)
keep their own surfaces; their color roles still come from the accent.

## Color roles (`--sr-*`)

Each role is derived from the theme's base colors (`--cf-bg-shell`,
`--cf-text-primary`, `--cf-accent`), so every theme gets all of them,
including a custom accent.

| Role | Use |
|---|---|
| `desk` | Drawer and panel background |
| `layer-0 … layer-4` | Tonal steps for layering. Dark: each step is lighter. Light: cards are white and controls step darker |
| `ink`, `ink-soft` | Main text, then secondary text and hints |
| `edge` | Borders of interactive controls (buttons, fields, segmented tracks, switch off) |
| `rule` | Dividers and card borders |
| `accent`, `on-accent` | Filled primary actions, switch on, focus rings, selected borders |
| `accent-wash`, `on-accent-wash` | Section header chip |
| `picked`, `on-picked` | The current choice: selected segment, nav item, chip, theme card |
| `toast`, `on-toast`, `toast-accent` | Snackbars and tooltips (inverse surface) |
| `danger`, `danger-wash`, `ok`, `warn` | Status |

## Layering in Settings

1. Dialog: `surface-container-low`, `xl` (28px) corners, `elevation-3`, scrim `rgba(0,0,0,.32)`.
2. Navigation drawer on the left (232px; an 80px icon rail under 860px) and a search bar (`surface-container-highest`, 56px, `full`).
3. Group: a `title-small` heading in `primary`, then one filled card (`surface-container-lowest` light, `surface-container` dark, `lg` 16px) of list rows divided by `outline-variant`.
4. List row: 72px min, headline `body-large` (16px), supporting text `body-medium` in `on-surface-variant`, control trailing.
5. Current choice: `secondary-container` plus a check mark. Theme cards: `primary-container` with a 2px `primary` edge and a check.

Do not mark a selection with color alone. Pair it with a check, a filled shape or a heavier weight.

## Shape

| Token | Value | Use |
|---|---|---|
| `--sr-shape-xs` | 4px | Text fields |
| `--sr-shape-chip` | 8px | Chips, tags, status pills |
| `--sr-shape-inner` | 9px | A segment inside a 12px track (3px inset) |
| `--sr-shape-control` | 12px | Buttons, icon buttons, search, nav items, menus, segmented tracks |
| `--sr-shape-card` | 16px | Cards and panels |
| `--sr-shape-sheet` | 24px | Dialogs and sheets |
| `--sr-shape-round` | 9999px | Switches, avatars, dots, counts only |

No pills. If something new looks like it wants a pill, it gets `control`.

## Type (Newsreader + Geist)

Newsreader 500 (letter-spacing -0.01em): wordmark, Settings and dialog titles, the greeting in Your day, tour titles, the Dashboard heading. Geist: everything else, at the sizes below.


| Token | Use |
|---|---|
| `headline-s` 24/32 | Dialog titles (Share, About), Newsreader |
| `title-l` 22/28, 500 | Top app bar title (Settings), Newsreader |
| `title-m` 16/24, 500 | Card and panel titles |
| `title-s` 14/20, 500 | Group headings (in `primary`), right-panel sections, sentence case |
| `body-l` 16/24, 450 | List row headlines, text fields, search |
| `body-m` 14/20, 450 | Supporting text, hints |
| `label-l` 14/20, 500 | Buttons, tabs, chips, nav items |
| `label-m` 12/16, 500 | Small labels, counts. Nothing below 12px; no uppercase labels |

## State layers

Hover, focus and pressed states lay a wash of the content color over the surface:
`color-mix(in srgb, <content> var(--sr-state-hover), transparent)`.
The amounts are hover 8%, focus 10%, pressed 10%.

## Components

| Component | Spec |
|---|---|
| Button (default) | Outlined, `full` shape, 40px tall, `outline` border, `primary` label |
| Button (primary) | Filled `primary`, `on-primary` label |
| Button (tonal) | `.btn--tonal`: `secondary-container` fill |
| Button (text) | `.link-btn` / `--ghost`: no border, `primary` label. `--danger`: `error` label |
| Segmented button | One outlined track. The selected segment is `secondary-container` with a check |
| On/off | M3 switch (`CF.onoff()`, styles/controls.css), 52×32, the only on/off control: settings header and rows, Widgets dialog, warm light, toolbar popup. Off: outlined track, small thumb. On: `primary` track, large thumb with a check, so state never relies on colour alone |
| Choice pill | `.pick` is an M3 segmented button too (Light/Dark in the top bar). Selected: `--cf-active-bg` (secondary container; primary under Solid) |
| Scrim | Every dialog and pop-up (settings, widgets, about, Let’s study) dims the page with one scrim, rgba(8,6,4,0.6), no blur, so changes still show. A click on it closes the pop-up |
| Primary button | Filled `primary` (the user’s accent) with `on-primary` text: Start/Resume, Back to StudyRoom, Get started, Already done, Save. Amber is only for Paused/Pause; green only for ON and status dots |
| Filter chip | `sm` shape, outlined. Selected: `secondary-container` with a check |
| Text field | M3 outlined, `xs` (4px) corners, 48px tall, `outline` border. Focus: 2px `primary` |
| Snackbar | `CF.notify(text, {undo, draft, tone})` (content/notify.js). Inverse surface, bottom centre, top layer, 4s (7s with Undo), pauses on hover or focus. Use it only for actions that matter and aren't visible in place: saves, deletions (with Undo), errors, and events that happen on their own (timer done). No message for folding, toggles, switches or starting a sound. `draft` adds "Save changes to keep it." while the drawer holds unsaved changes |
| Horizontal top navigation | Single `64px` sticky `#cf-top-bar` across the full viewport (`margin-left: 0` on `#wrapper`): `studyroom.` brand/Settings trigger on the left, Canvas's exact global nav links centered (Account last, red circular Inbox badge, automatic `More ▾` overflow popover for schools with >7 links), and only icons on the right: one light/dark button (moon in light, sun in dark), Settings, panel toggle / Widgets, avatar. On non-dashboard pages, a slim `42px` context sub-bar sits directly underneath with Canvas's `☰` course menu toggle, breadcrumbs, native crumb tools (`Immersive Reader`), centered Today's classes, and a compact 32px `Let's study` at the right end. On the Dashboard, `Let's study` sits in the Your day bar, after the Your day button. One Let's study button per page |
| Course search | M3 search bar (56px, `full`, `surface-container-high`, leading search icon) with the greeting above it; filters Canvas course cards live without losing focus |
| Your today bar | Card (`lg` 16px) with the sun icon in a tonal circle, live daily summary (`due in 24h`, `classes`, `unread`), filled `Show`/`Hide` button, and inline accordion bento (`Up next`, `Today's classes`, `This week`, `Inbox`) |
| Course card layouts | **Frameless gallery** (default, 3-up): borderless rounded `20px` cover art floating on the warm canvas with crisp 2-line caption and muted Canvas quick links underneath (sharpening on hover). **Staggered editorial**: organic varied cover heights. **Floating split**: 2-up elevated rounded cards with left `144px` inset cover. **List**: compact horizontal rows. Switchable anytime under `Display → Layout` and `Settings → Dashboard` |
| Right panel | **Drawer (Dec 8):** slides in from the right edge over the cards (fixed, under the top bar, `lift-3` shadow) so nothing on the page moves. Starts closed each visit; the top-bar panel button, Esc or a click outside closes it. Was: quiet hairline-separated `288px` column (`Important details` + `+ Widgets` pill) sitting directly on the unified canvas with collapsible accordions (`Up next`, `Calendar`, plus Canvas's `To Do`, `Coming Up`, `Recent Feedback` with fold buttons, and `View Grades`) |
| Course & Calendar pages | Full-width `#wrapper` with Canvas's native `#left-side` course menu flush on the left edge (zero double-sidebar squeezing), unified warm stone canvas, pill active course nav links, and elevated `18px` module/assignment cards |
| Pin toggle | Labelled pill: "Pin" outlined, "Pinned" filled `primary` with a solid pin |
| Chapter header | Top band of its card: plain `primary` icon (never in a tile, so it can't look like a button), title-m, hint, divider |
| Toolbar | No container. Left: view filter as a filled `secondary-container` pill. Filter + toolbar sit on one filter bar across the whole middle column (4% text-tint band, 12% hairline below), so the dashboard starts clearly under it. "Filter" is its own row above the toolbar, styled as a section label (`label-m`, sentence case, muted). Left: the view filter. Right: one connected outlined group (Sort, Display), then Customize as its own pill |
| Widgets dialog | content/widgets-dialog.js + styles/widgets-dialog.css. Top bar → Widgets on the Dashboard opens a modal in drawer tokens. "Your Canvas dashboard": one switch per Canvas widget (all 8 in Canvas's picker); Save to Canvas presses Canvas's own Customize, remove, Add widget and Save buttons, so Canvas stores the layout (Cancel on any failure). On the classic view it offers to switch first and reopens itself. "Flow's panel": Up next / Calendar on or off (`panelWidgets`), To Do / Recent Feedback can start folded (never removed, they're Canvas's) |
| Page gutters | Dashboard and course pages: one 24px gutter each side of the page content (Canvas's 48px was too much) |
| Shuffle covers | Display → Covers → Shuffle covers, and a primary "Shuffle covers" button under the packs in Settings. New random covers from the pack the courses use (or all covers), each course different from before and from each other. "Shuffle on its own": Off / Every hour / Every day / Every week choice pill; runs the next time the Dashboard opens after that long, with one snackbar ("Fresh covers for today.") |
| View Grades | Dashboard: Canvas's View Grades link sits as a clean flat hairline-separated row matching Up next, Calendar, To Do, and Recent Feedback |
| Side folds | content/side-folds.js: Canvas's To Do and Recent Feedback fold from their heading (our button lies over it; `data-cf-fold` on the box). Start open; heading and count stay visible while folded |
| Background | Removed page background pictures and gradients so all workspaces use clean, shadcn-consistent neutral surfaces (left menu, Canvas's course menu, page and right panel edge-to-edge separated by `var(--sr-rule)` hairlines) |
| Canvas notices | `#flash_message_holder` is never restyled. content/canvas-notices.js measures it and sets `--cf-notice-h`; rail, top bar and #wrapper move down by that much |
| Top bar | Breadcrumb on the left. Right: Hide panel (classic dashboard) or Widgets (Canvas's new view), then the light/dark switch (sun | moon, current one filled with the accent) at the far right |
| Widgets entry | "+ Widgets" at the top right of the Important information panel (top bar on Canvas's new view). Dialog: the amber "Canvas's new dashboard" warning zone comes first, then "Your panel" (safe); the zone that says what switching replaces and how to come back, and needs a second click ("Switch anyway") |
| New-view banner | Shown on every page while the account's dashboard is on Canvas's new view (remembered in `cfNewDash` whenever the dashboard is seen). "Back to Flow's dashboard": on the dashboard presses Canvas's own Switch to old view; elsewhere opens the dashboard and presses it there. "Not now" hides it for the tab |
| Titles | Panel title, breadcrumb and Canvas's new-view greeting use the UI sans (650), not the serif |
| Unread badge | Inbox count from Canvas's badge shown as a number in a red circle (#e5484d); Canvas's own words stay as the spoken label |
| Settings layout | The one window for every StudyRoom control (Apple and Material both keep settings in one place). M3 dialog (max `1040×800`, 28px): top app bar (close, `Settings`, Tour, About, `StudyRoom` + master switch), navigation drawer (`Appearance · Covers · Dashboard · Classes · Schedule · Focus`, icon + label, 40px pill items with 2px gaps: M3's 56px drawer item is sized for touch and reads oversized on desktop), search bar, then grouped list cards. Changes apply and save instantly; no Save/Cancel bar. Appearance = theme, accent, font, cover style + stickers, Your themes (share sheet). Covers = packs, Your photos, shuffle, a cover per course. Pins and nicknames live only in Classes |
| Customize button | Dashboard toolbar shortcut: opens Settings at Appearance (`CF.openCustomize`). There is no separate Customize dialog |
| Flow button | Top of the left menu: flat clean header trigger (solid accent bolt mark with a green on-dot, "StudyRoom", "Settings ⌘," and a quiet gear) separated from Canvas's menu by a 1px hairline — zero glowing card box. Docked: the mark only |
| Focus + warm light | One tool. Centered Spotify-inspired mobile Media Player (`352px`, zero timer/stopwatch clutter) with a floating Mini Player (`420×60px` bottom-center, no scrim, centered Play/Pause): soundscape mood cover art with live equalizer badge, track title & 13-sound queue overlay, classic 3-button circular transport (Prev · high-contrast circular Play/Pause · Next), sleek volume slider with mute toggle, and a fixed-height Warm light section (`ON | OFF` switch + always-mounted Warmth slider that is truly disabled when OFF so toggling causes 0px layout shift and never accidentally re-enables). Light = full-window amber layer (multiply, pointer-events none) |
| Tool cards | Bottom of the left menu separated by a 1px divider below Canvas's menu. Distinct, tactile elevated button (`var(--card)` fill, `var(--line-focus)` border, `13px` radius, `min-height: 76px`) with accented 32px icon tile, "Let’s study", pill chevron, and two live indicators (Sound, Warm light) plus playing sound label. Docked: framed 42px icon button |
| Let’s study pop-up | Centered 352px Spotify-inspired Media Player over the dim scrim: Minimize (`–`, shrinks to the floating bottom-center mini player while keeping sound playing) · eyebrow/status · Close (`✕`, closes and stops playback — same for `✕` on the mini player); mood-gradient soundscape cover art; track title & queue list overlay (13 sounds + No sound); circular Play/Pause transport; volume bar with mute; fixed-height Warm light + disabled-when-off Warmth slider (0px layout shift) |
| Deadline banner | content/deadline-alerts.js. Work overdue or due within 3 days. Red (alert icon) when overdue or under 24 h, amber (clock) for 1–3 days. Already done, Remind me later ▾, Don’t remind me again, and × Dismiss (top right; hides it for this tab session). Several reminders page with 1 of N |
| Canvas header buttons | Canvas’s “Switch to new dashboard view” and Dashboard Options (⋮) are not drawn in the header; the row stays in the page (visibility hidden, so Canvas’s menu still opens beside our toolbar). Display → `Canvas · Native` is styled as an amber warning zone (alert icon, yellow tint & border) so users know these controls act directly on Canvas: “Dashboard options” presses Canvas’s real button; “Canvas’s new dashboard…” opens Widgets with its warning. The Dashboard heading is untouched |
| Right panel | Flat hairline-divided column aligned on a shared `4px` horizontal inset: `17px/700` `Important information` title + solid-bordered `+ Widgets` pill; uniform `14px/650` section headers (`Up next`, `Calendar`, `To Do`, `Coming Up`, `Recent Feedback`, `View Grades`), consistent `8px 6px` item rows, and solid-bordered `+ Add a date` action |
| First-run tour | content/tour.js + styles/tour.css. First Dashboard visit (`!tourDone`) shows a centered, non-skippable Welcome dialog (`Welcome to StudyRoom`) that steps user-paced through 3 plain-English trust slides one at a time (*No account needed* → **Next** → *No data is ever collected* → **Next** → *Turn it off anytime* → **Start tour**, with **Back** on slides 2–3). Clicking outside or pressing Esc never closes it; **Start tour** walks through all 6 spotlighted controls (`Settings`, `Customize`, `Display`, `Let’s study`, `+ Widgets`, `ⓘ Info`) with `Back`/`Next`/`Done` and saves `tourDone: true` on completion. Returning users can replay anytime from the left-rail `ⓘ Info` row (directly above `Your tools`, collapsing to an icon with tooltip in the docked course rail) or Settings sidebar (`Take a tour`, with `×` available on replay), and closing all browser windows/Canvas tabs ends any active audio session cleanly |
| Nav item | `full` pill, 40px (top bar) or 56px (Settings drawer). Current: `secondary-container` / `on-secondary-container`; `primary` under Solid. No other marker |

## Size and spacing scale (Dec 7 audit)

Measured across every StudyRoom shadow root (`node tests/store-shots.js audit <dir>` with an audit script) and held to:
- Text buttons 40px, 12px corners, 14px/500 label, 18px icons. Icon buttons and the avatar 40px. Leading icon circles 40px.
- Segmented buttons 40px (outlined, check on the selected segment), in Settings, the top bar and the Display menu.
- Switches 52×32 (Settings, player); a 36×20 switch inside menus.
- Info chips 24px, 8px corners, 12px label. Count badges stay round.
- Menus 16px corners, 8px padding, 40px items with 12px corners. List rows (Up next) 40px, 12px corners.
- Cards 16px corners, 16px padding, 8px internal gap. Dialogs 28px. Inner tiles 12px. Text fields 4px (M3 outlined field).
- FAB-style play button 56px, 16px corners.
- Every gap on the 4px grid. Dashboard rhythm (Dec 8, roomier for laptops): 32px between blocks, 40px before the Dashboard heading, 16px from heading to content, 40×32px card grid gaps. Page gutter `max(56, 72 + (w-1152)/5)`, capped at 200px. Top bar gaps 24px, actions 8px.

## Icons

Google Material Symbols, Rounded, weight 400 (Apache 2.0), inlined as path data in `content/core.js` (`PATHS`, drawn by `icon(name, size)` on the 960-unit grid, filled with `currentColor`). Player transport uses the filled variants. The license ships in `assets/licenses/material-symbols-LICENSE.txt`. Cover stickers and cover art are StudyRoom's own drawings. Settings opens from the gear icon button in the top bar (and ⌘,).

## Elevation and motion

`--sr-lift-1..3` are subtle shadows; tone does most of the lifting,
especially in dark themes. Motion uses `--sr-ease`
(`cubic-bezier(.2,0,0,1)`) and `-decelerate`, with `duration-short` 150ms and
`duration-medium` 250ms. Every animation stops under reduced motion.

## Where it's applied

- Settings window (`styles/drawer.css`), left rail & top bar (`styles/shell.css`), and Dashboard (`styles/dashboard.css`): fully on `--sr-*` tokens.
- Deadline banner (`styles/alerts.css`) and shared widgets (`styles/widgets.css`): role aliases mapped to `--sr-*`.
- Themes: Light, Warm Paper, Sage, Campus Blue, Blossom, Dark, Cozy Dark, and OLED Black. Core settings and saved theme presets mirror automatically via `chrome.storage.sync` (excluding uploaded `data:` images).
- Reading controls: Text size (`Small`, `Default`, `Large`, `Larger`) and Line spacing (`Tight`, `Default`, `Relaxed`) under Focus → Reading, scoped to course reading content.
- Ambient sounds: 13 generated Web Audio soundscapes in `offscreen/audio.js`, including Coffee shop (`cafe`) and Lo-fi study (`lofi`).

| Top bar | Three parts: breadcrumbs left, today's classes centred (chips: time, course, room; Now in the accent; pencil opens Classes), actions right. Canvas's own breadcrumb-row buttons (Immersive Reader) are placed right after the breadcrumbs, so that row adds no band above the page. The left menu no longer lists today's classes. |
| Page tools | On course pages with Canvas's big title bar, Immersive Reader and the course's Notebook link are moved (not copied) into one pill container at the right of the title, split by a short hairline. OFF puts both back. Pages without that bar keep Immersive Reader after the breadcrumbs. |
