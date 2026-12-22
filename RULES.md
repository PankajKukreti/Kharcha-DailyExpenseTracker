# RULES.md — Kharcha: Daily Expense Tracker

All 22 Master Rules plus confirmed project-specific operational decisions. Preserve all existing constraints on every version update.

## Master Engineering Rules
1. **STRICT "CODE" GATE:** Never write code, make edits, or compile until the user explicitly types the literal word **`"code"`** — phrases like *"put this in app"* do not override this gate when the user has asked to wait.
2. **UNDERSTAND FIRST, "GO" SECOND:** Repeat requests back in plain words first; ask short questions if unclear and wait for `"go"`.
3. **SIMPLE & NO UNREQUESTED EXTRAS:** Choose the easiest option that works. Add no unrequested features.
4. **AUTOMATIC EDGE-CASE & FIRST-PASS SOLVING:** Handle empty/invalid inputs, offline states, browser storage limits/failures, double-clicks, boundary values, and state resets proactively.
5. **CORE DESIGN RULES:** 10-second readability, no blank/dead/crash screens, no `0`/`-` placeholders, graceful ErrorBoundary recovery, zero overflow outside boxes or viewports.
6. **NO REPEATED INFORMATION ON SCREEN:** Never repeat identical data, labels, counts, statuses, logos, app names, or instructions twice on one screen (including on the opening loading screen).
7. **STRICT ANIMATION, HOVER & ACCESSIBILITY RULE:** Every animation and transition uses `ease-in-out` and lasts `>= 500ms` (0.5s), respecting `prefers-reduced-motion`. Smooth hover without layout flicker. Mobile tap targets `>= 44px`, high contrast.
8. **CONSISTENT FLOW, FEEDBACK, ZERO PAID APIs & SAFE PWA UPDATES:** Consistent mobile/desktop flow, clean feedback section, zero paid APIs, safe local storage handling, and PWA updates that never auto-reload mid-entry.
9. **PROTECT EXISTING WORK & VERSIONED UPDATES:** Treat builds as `v1`, `v2`, ..., `v10.9`. Do not modify approved flows unless explicitly requested.
10. **STRICT SECURITY, BOT/SPAM PROTECTION & ZERO PUBLIC API LEAKS:** Never hardcode/expose secrets. Protect inputs & feedback with honeypot, cooldown, length caps, and safe text sanitization using zero-paid-API client-side methods.
11. **DELIVERY, DOCS BUNDLE, GITHUB & LIVE LINK:** Ship complete files, update `README.md`, `RULES.md`, `DESIGN.md`, and `PROJECT_HANDOFF.md` every change, include non-coder upload steps, GitHub description, honest live URL status, and `docs/assets/` / `public/assets/aistudio/` cleanup note.
12. **ANTI-HALLUCINATION, GOAL CLARITY & CONFLICT CHECKS:** State core goal and done criteria first; never guess facts/URLs/APIs; flag conflicts explicitly.
13. **SIGN-IN NOTICE & BOTTOM LOGOUT BUTTON:** Applies in **v11** (optional Google Sign-in + live sync): show Google profile photo, clear **Privacy** page + **FAQ**, **Sign out** tucked at the bottom of Settings, wipe local account view cleanly on sign-out, auto-load on sign-in, and link **one single Google Sheet by ID**.
14. **FULL KEYBOARD CONTROL & DAILY-USE ERGONOMICS:** Tab navigation, clear `focus-visible` states, Enter/Space activation, `Esc` to close overlays/drawers.
15. **FAMILIAR DAILY-APP UI:** Use standard recognizable buttons, sheets, and layouts.
16. **USER PRIVACY, SAFE ACTIONS, SAFE LINKS & SESSION SAFETY:** No trackers, no sensitive console logs, plain-word storage disclosure, reversible/confirmed destructive actions (3.5s auto-reset `Confirm`).
17. **PUBLIC SEO & CLEAN FAQ:** Semantic HTML, single H1, title/meta/OG tags using real assets, unobtrusive collapsible FAQ paired with `FAQPage` JSON-LD.
18. **STRUCTURED FEEDBACK TRIAGE & RULEBOOK SYNC:** Triage feedback in a compact `Type | Issue | Impact | Action` table separating Immediate Fixes vs Future Suggestions; append operational decisions here.
19. **LIGHTWEIGHT ENCOURAGEMENT & DAILY MOMENTUM:** Genuine short compliment hidden until earned (2+ saves today), zero heavy gamification/badges/audio.
20. **SMART VIEWPORT FIT & ZERO WASTED SPACE:** Adapt density cleanly to mobile and desktop without clipping or huge empty gaps.
21. **NEVER STUCK / ALWAYS RECOVERABLE:** Never trap the user on a blank, frozen, or non-reactive screen. ErrorBoundary auto-retries up to 2 times before showing **“We're working on it — don't worry”** with **Try again** and **Go home**, plus a clean **404 Page not found** screen.
22. **NEVER CHANGE APPROVED UI / LAYOUTS:** Once a layout or flow is approved by the user, future prompts must only change the exact part requested — never silently rearrange or redo existing approved screens.

## Project-Specific Operational Decisions (Session Sync — v11.1)
- **Live URL & version stamping:** Live at `https://kharchatracker.pages.dev/` (Cloudflare Pages, free tier; GitHub repo `PankajKukreti/Kharcha-DailyExpenseTracker`). `vite.config.ts` stamps `__APP_VERSION__` (`11.1`) and `__BUILD_DATE__`; PWA `short_name` is `Kharcha My Expense Tracker`.
- **100% expense-only:** Every spoken, typed, migrated, or restored entry saves as a plain positive spending amount (no `+` / `−` signs, no `Expense / Income` toggle, no `Income` tab or summary line).
- **Optional Google Sign-in & live mobile↔laptop sync (Firebase Spark):** Private per-user Firestore rules (`users/{uid}` and `users/{uid}/expenses/{expenseId}`), authorized domain `kharchatracker.pages.dev`, `limit(500)`, `meta.fromCache` guard (prevents offline wipe while syncing real last-entry deletes and `paymentMode`), explicit inline errors + **`Try full-page sign-in`** + **`Copy link for browser`** (no automatic popup→redirect flicker loop), in-app browser detection, sign-out cleanup, **Delete cloud copy**, and **Privacy & FAQ** modal.
- **Voice replies, local Q&A & 1-step visual Mic Help:** Zero paid APIs; speaks *"Saved Tea, ₹20."* and answers app-only questions with **Voice replies** toggle. `MicHelpModal` shows **1 step at a time** with a bouncing **`Tap here ↑`** pointer to the address bar (hidden inside standalone installed apps) and auto-closes + auto-starts mic via `permissions.query` `onchange`.
- **Update & cross-platform reliability:** `cleanupOutdatedCaches: true`, `navigateFallbackDenylist: [/^\/__\/auth\//]`, immediate SW update check on open, safe **`Check for update`** link in Settings footer, `1000ms` delayed Blob URL revocation for iOS Safari downloads, and `AbortError`-safe native Share sheet.
- **Search UX, HeroDashboard & Settings polish:** Search mic + dropdown suggestions (hides floating `VoiceDock` while typing), `Edit {item}` header with pencil, comma grouping (`15,000` / `1,50,000`), smart emojis, 5s Undo for Delete & Edit, tappable past-month label + **Back to this month**, tap-to-edit budget, swipe-down Settings, Enter/Done budget, compact Language dropdown, smooth `500ms` theme morph, direct Feedback send (`formsubmit.co/ajax/pdygsp@gmail.com` with honeypot, math CAPTCHA & 30s cooldown), `ErrorBoundary` auto-retry (2×), and clean **404 Page not found**.
