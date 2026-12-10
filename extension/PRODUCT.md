# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

College and university students using Canvas LMS (`*.instructure.com` and custom Canvas domains) daily to track courses, deadlines, grades, readings, and study sessions across semesters.

## Product Purpose

StudyRoom for Canvas transforms a cluttered, utilitarian Canvas LMS workspace into a calm, legible, high-trust study environment without breaking or hiding any native Canvas functionality. Success means students can scan upcoming deadlines, navigate courses, start a focused study session (timer, ambient sound, warm screen tint), and adjust reading comfort without friction, bugs, or visual noise.

## Positioning

A strictly restyle-only, local-first Chrome MV3 extension for Canvas LMS that pairs real Canvas data (native To Do, Recent Feedback, Grades, Immersive Reader, course trays) with built-in study tools (25/5 focus timer, 13 generated Web Audio soundscapes, warm Desk Lamp overlay, syllabus/deadline tracker, and reading aids) while leaving zero trace when switched OFF.

## Operating Context

- Desktop browsers running Canvas LMS (Dashboard, Course pages, Modules, Assignments, Grades, Inbox) on macOS and Windows.
- Long study sessions in dorms, libraries, cafes, and late-night desks, often with multiple Canvas tabs open simultaneously.
- Native Canvas React/InstUI and legacy Rails DOM coexist on the same page; Canvas notices, course trays, and widget dashboards can appear dynamically.

## Capabilities and Constraints

- **Strict restyle-only rule:** Never hide, remove, replace, or rewrite native Canvas student content (To Do, Coming Up, Recent Feedback, View Grades, Dashboard heading, course modules, or Canvas notices). Turning the master switch OFF must restore plain Canvas cleanly with zero leftover `cf-*` classes or attributes.
- **Static docked course rail:** Inside a course (`/courses/:id`), the global left rail stays docked as a fixed 56px icon rail beside Canvas's course menu with tooltips on hover/focus — no hover-peek, no click-to-expand, and no horizontal slide animation.
- **Focus dialog separation:** One primary Start/Pause control for the Pomodoro timer; ambient sound (13 Web Audio tracks, offscreen persistent playback) uses a compact Sound mute/speaker switch, track stepper/selector, and inline volume control — never two competing Pause buttons.
- **Typography constraint:** Never use Inter (enforced by CI static checks). User-selectable UI and reading fonts (including OpenDyslexic) plus scoped course reading text size and line spacing.
- **Zero network dependencies / privacy-first:** No external analytics, no external audio streaming (all 13 ambient soundscapes synthesized locally via Web Audio API), core settings and saved theme presets mirrored via `chrome.storage.sync`.
- **Whole-app scope:** Dashboard (course cards, filter bar, right-side Important Information / Up Next / Calendar / To Do / Recent Feedback panel), global left rail and top bar, Focus dialog + mini focus banner, and Settings window.
- **Decided (Dec 7, 2026):** no donation or coffee link. About offers feedback, the tour and the website.

## Brand Commitments

- **Name:** StudyRoom ("StudyRoom for Canvas" in Chrome Web Store). Never brand as "Canvas <something>".
- **Voice:** Plain, calm, student-friendly labels with zero hype or gamification.

## Evidence on Hand

- Live Chrome MV3 extension codebase at `/Users/manaharidahal/Desktop/Projects/canvas-extension` with 20 automated Playwright browser tests (`ci/ci.sh`) and visual captures in `tests/shots/`.
- Existing `DESIGN.md` documenting prior M3-based implementation (treated as evidence and anti-reference for whole-app redesign iterations).

## Product Principles

1. **Earn immediate trust:** Students are here to submit work and study; navigation, deadlines, and controls must be immediately scannable and reliable across tabs.
2. **One control per job:** Eliminate competing or ambiguous states (such as dual Pause buttons or accidental hover drawers).
3. **Preserve Canvas truth:** Enhance clarity, hierarchy, and calm without ever concealing native Canvas information or breaking native interactions.
4. **Crisp layering over any background:** Every panel, menu, and dialog must maintain clean contrast and visual separation across light, dark, and translucent wallpaper modes.
5. **Reversible and local:** Every feature runs locally in the browser and tears down cleanly when turned OFF.

## Accessibility & Inclusion

- WCAG 2.1 AA contrast across all light and dark themes (including warm low-glare themes).
- Full keyboard navigation, visible focus rings, screen-reader labels, OpenDyslexic option, scoped reading size/line-spacing controls, and full `prefers-reduced-motion` support.
