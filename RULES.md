# RULES.md — Kharcha: Daily Expense Tracker

All 20 Master Rules plus confirmed project-specific operational decisions. Preserve all existing constraints on every version update.

## Master Engineering Rules
1. **STRICT "CODE" GATE:** Never write code, make changes, or compile until all feedback is given and the user explicitly says `"code"`.
2. **UNDERSTAND FIRST, "GO" SECOND:** Repeat requests back in plain words first; ask short questions if unclear and wait for `"go"`.
3. **SIMPLE & NO UNREQUESTED EXTRAS:** Choose the easiest option that works. Add no unrequested features.
4. **AUTOMATIC EDGE-CASE & FIRST-PASS SOLVING:** Handle empty/invalid inputs, offline states, browser storage limits/failures, double-clicks, boundary values, and state resets proactively.
5. **CORE DESIGN RULES:** 10-second readability, no blank/dead/crash screens, no `0`/`-` placeholders, graceful ErrorBoundary recovery, zero overflow outside boxes or viewports.
6. **NO REPEATED INFORMATION ON SCREEN:** Never repeat identical data, labels, counts, statuses, or instructions twice on one screen.
7. **STRICT ANIMATION, HOVER & ACCESSIBILITY RULE:** Every animation and transition uses `ease-in-out` and lasts `>= 500ms` (0.5s), respecting `prefers-reduced-motion`. Smooth hover without layout flicker. Mobile tap targets `>= 44px`, high contrast.
8. **CONSISTENT FLOW, FEEDBACK, ZERO PAID APIs & SAFE PWA UPDATES:** Consistent mobile/desktop flow, clean feedback section, zero paid APIs, safe local storage handling, and PWA updates that never auto-reload mid-entry.
9. **PROTECT EXISTING WORK & VERSIONED UPDATES:** Treat builds as `v1`, `v2`, ..., `v7`. Do not modify approved flows unless explicitly requested.
10. **STRICT SECURITY, BOT/SPAM PROTECTION & ZERO PUBLIC API LEAKS:** Never hardcode/expose secrets. Protect inputs & feedback with honeypot, cooldown, length caps, and safe text sanitization using zero-paid-API client-side methods.
11. **DELIVERY, DOCS BUNDLE, GITHUB & LIVE LINK:** Ship complete files, update `README.md`, `RULES.md`, `DESIGN.md`, and `PROJECT_HANDOFF.md` every change, include non-coder upload steps, GitHub description, honest live URL status, and `docs/assets/` cleanup note.
12. **ANTI-HALLUCINATION, GOAL CLARITY & CONFLICT CHECKS:** State core goal and done criteria first; never guess facts/URLs/APIs; flag conflicts explicitly.
13. **SIGN-IN NOTICE & BOTTOM LOGOUT BUTTON:** Applies once accounts/sign-in are added *(currently deferred by user — Kharcha v7 is local-only)*.
14. **FULL KEYBOARD CONTROL & DAILY-USE ERGONOMICS:** Tab navigation, clear `focus-visible` states, Enter/Space activation, `Esc` to close overlays/drawers.
15. **FAMILIAR DAILY-APP UI:** Use standard recognizable buttons, sheets, and layouts.
16. **USER PRIVACY, SAFE ACTIONS, SAFE LINKS & SESSION SAFETY:** No trackers, no sensitive console logs, plain-word storage disclosure, reversible/confirmed destructive actions (3.5s auto-reset `Confirm`).
17. **PUBLIC SEO & CLEAN FAQ:** Semantic HTML, single H1, title/meta/OG tags using real assets, unobtrusive collapsible FAQ paired with `FAQPage` JSON-LD.
18. **STRUCTURED FEEDBACK TRIAGE & RULEBOOK SYNC:** Triage feedback in a compact `Type | Issue | Impact | Action` table separating Immediate Fixes vs Future Suggestions; append operational decisions here.
19. **LIGHTWEIGHT ENCOURAGEMENT & DAILY MOMENTUM:** Genuine short compliment hidden until earned (2+ saves today), zero heavy gamification/badges/audio.
20. **SMART VIEWPORT FIT & ZERO WASTED SPACE:** Adapt density cleanly to mobile and desktop without clipping or huge empty gaps.

## Project-Specific Operational Decisions (Session Sync)
- **Zero-paid-AI local architecture:** Parsing, learning new items, price suggestions, time-aware sorting, and charts run 100% locally in `localStorage`. Voice uses free browser Speech Recognition (`navigator.language`).
- **Global currency-neutral default:** Plain numbers by default (`currency: ''`); optional symbol picker (`None · $ · € · £ · ₹ · ¥ · AED`). CSV export uses local `YYYY-MM-DD` date and `Amount` header.
- **Starter item update:** `Auto` renamed to `Ride` (retaining `auto`, `taxi`, `cab` as silent voice/text aliases).
- **Voice accuracy safeguard:** Continuous multi-item listening (`~2.4s` silence end), Stop square button while listening, smooth word-by-word reveal, and `~2s` review pause with tap-to-edit/Cancel.
- **Keyboard ergonomics:** Custom amount input collapses the subcategory tile row into a compact `"Item · Change"` bar so nothing clips under the open keyboard; pure `0–9` keypad (`inputMode="numeric"`).
- **Explicit edit affordances:** Editable rows display a visible pencil icon in both `All entries` and expanded `By item` views, with time shown next to date.
- **Demo mode retention:** Demo data remains enabled for testing through the next two versions, with quiet `"Demo"` labeling inside History and `•••`.
- **Feedback form (v7 scope):** Protected form (honeypot, 8s cooldown, 400-char limit, sanitization) displaying `"Feedback entered"` on submit with no persistent backend/saving yet.
- **Deferred to v8+:** Dark/Light theme toggle, Google Sign-In/Logout, direct Google Sheets OAuth sync, and persistent feedback delivery.
- **Hosting status:** AI Studio Publish requires Google Cloud billing on the current account; free static hosting options (e.g., Netlify Drop / GitHub Pages) are documented instead.
