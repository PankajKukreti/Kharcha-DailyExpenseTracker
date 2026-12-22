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

## Project-Specific Operational Decisions (Session Sync — v10.9)
- **Version & build stamping:** `vite.config.ts` stamps `__APP_VERSION__` (`10.9`) and `__BUILD_DATE__` into the bundle; **Settings** displays `Version 10.9 · Updated Dec 21, 2026` at the very bottom.
- **100% expense-only:** Every spoken or typed entry saves as a plain positive spending amount (no `+` / `−` signs, no `Expense / Income` toggle, no `Income` tab or summary line). Legacy saved `income` records are safely normalized to positive expenses under `Other`.
- **Unified Add/Edit screen (`ManualEntryDrawer.tsx`):** Both adding and editing share the **exact same layout & field order** (Item note → Amount + Backspace + `C / 0 / 00` keypad → Category → Date → Save/Update button). Editing keeps **1-tap Delete** (5s Undo).
- **Single summary card (`HeroDashboard.tsx`):** On mobile, **`Details` / `Hide details`** sits directly inside the single spending summary card (no two stacked boxes), saving vertical space.
- **Stronger Search, focus-only chips & filtered total:** High-contrast Search box with a 1-tap `×` clear button, focus-only quick chips (**`UPI` · `Cash` · `Over 500` · `Yesterday`**), a subtle filtered total line (`3 entries · ₹1,497`), and a 1-tap **`Show all`** button in empty search/filter results.
- **Max 10 filter pills + multi-pill OR + `×` remove + swipe:** Horizontal pill row caps strictly at **10 pills total** (**All · Today · This Week** + up to **7** category/item pills). Tap 1 or many personalized pills together (with **Clear**), tap **`×`** to remove any pill persistently, or **swipe left/right** across the expense list to cycle filter views.
- **3-option language switcher (free, zero APIs):** **English · हिन्दी · ਪੰਜਾਬੀ** in Settings (`src/lib/i18n.ts`), automatically switching voice recognition (`en-IN` / `hi-IN` / `pa-IN`).
- **Voice brand split fixes (`src/lib/parser.ts`):** Normalizes split/misheard OTT and subscription brands (`"net felix"` → `Netflix`, `"spot ify"` → `Spotify`, `"you tube music"` → `YouTube Music`, `"hot star"` → `Hotstar`, `"jio cinema"` → `JioCinema`, `"i cloud"` → `iCloud`, `"google one"` → `Google One`, `"sony liv"` → `SonyLIV`, `"zee five"` → `ZEE5`).
- **Reorganized Settings & plain-English copy:** Everyday items first (**Monthly budget** prominent card, **Download your data**, **Restore backup**), one-time items smaller below (**Language**, compact **Currency**, **Theme color**, **Voice & sound**), **Install on phone** hidden once installed, and tiny **Version** at the very bottom.
- **Never-freeze recovery, 404 & offline notice:** `ErrorBoundary.tsx` auto-retries **2 times** before showing **“We're working on it — don't worry”** (**Try again** / **Go home**). Wrong routes show a clean **404 Page not found** screen. Offline strip shows **only** when `!navigator.onLine`.
- **Free hosting & clean repo:** Live on Cloudflare Workers at `https://kharcha-dailyexpensetracker.hi-0ac.workers.dev` (zero billing card). `.gitignore` excludes `.aistudio/`, `dev-dist/`, and `public/assets/aistudio/`.
- **Planned next version — v11 (Free Optional Google Sign-in + Single Google Sheet Backup):**
  - **100% free tier:** Firebase Spark (Auth + Firestore) + optional Google Sheets OAuth into user's own Drive.
  - **Private per-user isolation:** Each signed-in user only ever sees their own data.
  - **Clean sign-in/out:** Profile picture, **Sign out** at bottom of Settings, wipe local account view cleanly on sign-out, auto-load on sign-in, first-time local→account Merge/Replace prompt, **Privacy** page + **FAQ**, and **delete my cloud copy** option.
  - **Single Google Sheet (by Sheet ID, not name):** Auto-creates 1 sheet if missing; still finds it if renamed; prompts calmly if deleted/revoked (never creates silent duplicates). Audit old CSV/JSON backup import before building v11.
