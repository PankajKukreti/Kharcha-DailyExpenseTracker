# RULES.md — Kharcha: Daily Expense Tracker

All 21 Master Rules plus confirmed project-specific operational decisions. Preserve all existing constraints on every version update.

## Master Engineering Rules
1. **STRICT "CODE" GATE:** Never write code, make edits, or compile until the user explicitly types the literal word **`"code"`** — phrases like *"put this in app"* do not override this gate when the user has asked to wait.
2. **UNDERSTAND FIRST, "GO" SECOND:** Repeat requests back in plain words first; ask short questions if unclear and wait for `"go"`.
3. **SIMPLE & NO UNREQUESTED EXTRAS:** Choose the easiest option that works. Add no unrequested features.
4. **AUTOMATIC EDGE-CASE & FIRST-PASS SOLVING:** Handle empty/invalid inputs, offline states, browser storage limits/failures, double-clicks, boundary values, and state resets proactively.
5. **CORE DESIGN RULES:** 10-second readability, no blank/dead/crash screens, no `0`/`-` placeholders, graceful ErrorBoundary recovery, zero overflow outside boxes or viewports.
6. **NO REPEATED INFORMATION ON SCREEN:** Never repeat identical data, labels, counts, statuses, logos, app names, or instructions twice on one screen (including on the opening loading screen).
7. **STRICT ANIMATION, HOVER & ACCESSIBILITY RULE:** Every animation and transition uses `ease-in-out` and lasts `>= 500ms` (0.5s), respecting `prefers-reduced-motion`. Smooth hover without layout flicker. Mobile tap targets `>= 44px`, high contrast.
8. **CONSISTENT FLOW, FEEDBACK, ZERO PAID APIs & SAFE PWA UPDATES:** Consistent mobile/desktop flow, clean feedback section, zero paid APIs, safe local storage handling, and PWA updates that never auto-reload mid-entry.
9. **PROTECT EXISTING WORK & VERSIONED UPDATES:** Treat builds as `v1`, `v2`, ..., `v9`. Do not modify approved flows unless explicitly requested.
10. **STRICT SECURITY, BOT/SPAM PROTECTION & ZERO PUBLIC API LEAKS:** Never hardcode/expose secrets. Protect inputs & feedback with honeypot, cooldown, length caps, and safe text sanitization using zero-paid-API client-side methods.
11. **DELIVERY, DOCS BUNDLE, GITHUB & LIVE LINK:** Ship complete files, update `README.md`, `RULES.md`, `DESIGN.md`, and `PROJECT_HANDOFF.md` every change, include non-coder upload steps, GitHub description, honest live URL status, and `docs/assets/` / `public/assets/aistudio/` cleanup note.
12. **ANTI-HALLUCINATION, GOAL CLARITY & CONFLICT CHECKS:** State core goal and done criteria first; never guess facts/URLs/APIs; flag conflicts explicitly.
13. **SIGN-IN NOTICE & BOTTOM LOGOUT BUTTON:** Applies once accounts/sign-in are added *(currently deferred by user — Kharcha v9 is local-only)*.
14. **FULL KEYBOARD CONTROL & DAILY-USE ERGONOMICS:** Tab navigation, clear `focus-visible` states, Enter/Space activation, `Esc` to close overlays/drawers.
15. **FAMILIAR DAILY-APP UI:** Use standard recognizable buttons, sheets, and layouts.
16. **USER PRIVACY, SAFE ACTIONS, SAFE LINKS & SESSION SAFETY:** No trackers, no sensitive console logs, plain-word storage disclosure, reversible/confirmed destructive actions (3.5s auto-reset `Confirm`).
17. **PUBLIC SEO & CLEAN FAQ:** Semantic HTML, single H1, title/meta/OG tags using real assets, unobtrusive collapsible FAQ paired with `FAQPage` JSON-LD.
18. **STRUCTURED FEEDBACK TRIAGE & RULEBOOK SYNC:** Triage feedback in a compact `Type | Issue | Impact | Action` table separating Immediate Fixes vs Future Suggestions; append operational decisions here.
19. **LIGHTWEIGHT ENCOURAGEMENT & DAILY MOMENTUM:** Genuine short compliment hidden until earned (2+ saves today), zero heavy gamification/badges/audio.
20. **SMART VIEWPORT FIT & ZERO WASTED SPACE:** Adapt density cleanly to mobile and desktop without clipping or huge empty gaps.
21. **NEVER STUCK / ALWAYS RECOVERABLE:** Never trap the user on a blank, frozen, or non-reactive screen. Every loading view or blocking overlay must support tap-to-continue and a hard fail-open timeout (<= 3.2s), and unexpected errors must show a plain **"Something went wrong"** screen with **Go back** and **Reload app** buttons.

## Project-Specific Operational Decisions (Session Sync — v9)
- **Single clean opening screen (`OpeningSplash.tsx`):** `index.html` `#root` renders only the matching full-width midnight-blue bottom edge gradient backdrop (no second logo, text, or duplicate splash). On fresh app open only, `OpeningSplash` displays **one** centered Kharcha icon + name + slim progress bar + ordered skeleton placeholders for ~1.5s, fades smoothly (`500ms ease-in-out`) into the home screen, allows 1-tap skip / `Esc`, and auto-exits within 3.2s via parent + component fail-open timers.
- **Auto-expanding Item box + noisy phrase guard:** The `Item` field expands smoothly from 1 to 4 lines (`<textarea>`) so long spoken or typed sentences never scroll off-screen. If a phrase is overly long or noisy (`> 12` words, `> 3` parsed items, or `> 3` numbers), it stays readable inside the box instead of auto-saving junk and shows `"Try 1–2 items at a time for best results."`.
- **Zero-paid-AI local architecture:** Parsing, learning new items, live search suggestions, cross-category duplicate protection, price multiples, typo guard, time-aware sorting, and charts run 100% locally in `localStorage` (`kharcha_expense_tracker_v9`, auto-migrating from `v8` and `v7`). Voice uses free browser Speech Recognition (`navigator.language`).
- **Global currency-neutral default:** Plain numbers by default (`currency: ''`); optional symbol picker (`None · $ · € · £ · ₹ · ¥ · AED`). Typing `gas` under `$` maps to `Extra / Fuel`; otherwise `Utility / Gas`.
- **Balanced 1-word starter buttons + multi-word custom items:** All starter buttons use clean 1-word labels inside equal-height aligned tiles (`h-[96px] w-[92px]`). Custom names allow 2+ words (up to 40 chars, e.g., `Car Service`), with a gentle tip inside `+ Add new` when more than 3 words are entered.
- **Cross-category duplicate protection:** Checking all 4 categories and aliases (`chai → Tea`, `Recharge`, etc.) auto-jumps to the existing category and highlights that button.
- **Unified status slot (`StatusSlot.tsx`):** One fixed slot for suggestions, listening status, 2s preview countdown (`Adding Tea 10 for Yesterday… [Cancel]`), typo warning (`Change` / `Yes, save`), saved confirmation with `Undo`, and info notices.
- **Gboard-style voice button & faster auto-stop:** Pulsing blue ring and short locale badge (`EN`) only while listening. Auto-stops `1.5s` after speech finishes (`3.5s` initial silence).
- **Google-search-style live autocomplete chips:** Typing 1+ letter in the `Item` box displays up to 4 matching chips; tapping fills `Item` and focuses the `0–9` `Amt` input.
- **Plain everyday wording & smooth bottom edge gradient:** Zero circular spotlight patch anywhere (neither on home nor on loading screen nor on error screen). Clean plain wording across all screens.
- **Free hosting:** Live on Cloudflare Workers at `https://kharcha-dailyexpensetracker.hi-0ac.workers.dev` (zero billing card).
- **Deferred to v10+:** Yearly expense view / Insights report, Dark/Light theme toggle, Google Sign-In/Logout, Google Sheets OAuth sync, persistent feedback backend, removing sample auto-seed, and custom domain (`kharcha.beatthemehta.in`).
