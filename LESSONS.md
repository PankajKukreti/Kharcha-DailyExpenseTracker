# LESSONS.md — Kharcha Bug, Edge-Case & Design Diary

Single notebook recording **every bug caught, root cause, better standard, and permanent automated check** so the same mistake never happens twice. Read before changing any screen.

---

## Mistake Counter: **15 caught & permanently guarded**

### Zero-Jump Pre-Ship Checklist (run before EVERY UI change)
- [x] **No item teleports on tap/toggle:** Selection grids (`Personalize`, `Add/Edit Category`) stay in **one fixed-order grid** and highlight **in place** — never split into `Selected` vs `More` lists and never filter/swap slots on click.
- [x] **No button shifts while typing:** Hints, quick prices, and suggestions render **below** inputs; search bar keeps constant `min-h-[48px]`; padding for highlight rings is always reserved.
- [x] **No scroll jump on `Show more`:** Expand buttons blur on click, restore `scrollY` / `scrollTop`, disable anchor-snapping (`[overflow-anchor:none]`), and keep `tx-row-cv` off small months (`idx >= 50`).
- [x] **No 4-click crawl & no duplicate expand buttons:** Initial load stays compact (`6` / `5`), then expands in **2–3 clicks max** (`6 → 18 → all`) via **one clean button** (`Show 12 more` → `Show all 10 more`) — never pair `Show more` with a duplicate `Show all` or noisy `(22 left)` beside it.
- [x] **No lookalike search sections:** Direct matches live in a **solid card with matched words highlighted**; same-category suggestions live in a **separate dashed recessed card** labeled `Same category · not in total`.

---

## Active Diary (`v11.7.7` Audit & Earlier Key Lessons)

### 15. Duplicate `Show all` button & noisy `(22 left)` beside `Show 12 more`
- **What broke:** Every list footer rendered **`[ Show 12 more (22 left) ]   Show all`** side by side — two competing expand buttons doing the same job plus redundant `(22 left)` text when `28 entries` already sat at the top of the card (`DEC 20`).
- **Why:** Added a secondary `Show all` button on top of the progressive `getNextExpandLimit` button without re-checking the single-job/zero-duplication rule against the live screen.
- **Fix & rule:** Removed the duplicate `Show all` button AND the `({rem} left)` suffix across all 3 pagination blocks in `App.tsx`. Strictly **one clean button** per list: `Show 12 more` → `Show all 10 more` (still **2 clicks max** on 28 entries, **3 clicks max** on 100+).
- **Prevented by:** `npm test` Check #21 fails if any standalone `>Show all</button>` or `({rem} {t(lang, 'left')})` returns in `App.tsx`.

### 14. Tapping cards/categories caused layout jumps (`Personalize` & `Add/Edit`)
- **What broke:** Selecting/deselecting in **Personalize** teleported cards between `Selected (N)` and `More categories` (leaving orphan half-rows and clipping `Kids & Family`). In **Add/Edit**, picking a category swapped it out of the 3-col grid.
- **Why:** Reordering items into separate groups on every click breaks spatial memory and reflows every sibling under the user's thumb.
- **Fix & rule:** **One fixed-order grid** everywhere (`InterestOnboarding` 2×5 + `ManualEntryDrawer` 3×3 with `Other` top-right). Selected state highlights **in place** with accent border + checkmark — zero movement, zero clipping, zero jump.
- **Prevented by:** `npm test` Check #21 verifies `InterestOnboarding` has no `Selected (` split section and `ManualEntryDrawer` renders `categoryOptions` directly from `EXPANDED_CATEGORY_ORDER`.

### 13. `Show 6 more` took 4 clicks & jumped scroll position
- **What broke:** Loading 28 entries required tapping `Show 6 more` 4 times in a row, and newly inserted rows + focus-tracking jumped the viewport.
- **Why:** Constant `+6` step size, `tx-row-cv` (`66px` estimate) on `idx >= 12`, and no focus-blur/scroll guard.
- **Fix & rule:** Progressive `getNextExpandLimit` (`6 → 18 → all`, max 3 clicks even on 100+ entries) + `expandWithoutJump` (`blur()` + `scrollY`/`scrollTop` lock + `[overflow-anchor:none]`) + `tx-row-cv` `58px` threshold raised to `idx >= 50` (single clean button — see Lesson #15).
- **Prevented by:** `npm test` Check #21 asserts `getNextExpandLimit` and `expandWithoutJump` exist in `App.tsx`.

### 12. `MORE IN FOOD` looked identical to a date divider (`DEC 1`)
- **What broke:** In Search (`"Tea"`), `MORE IN FOOD` sat inside the exact same card with the same hairline border and tiny gray label as `DEC 1`, making users wonder where it came from and why it wasn't in `₹102`.
- **Why:** Both direct matches and same-category suggestions shared one `<section>` container with no matched-word highlight.
- **Fix & rule:** Separate **dashed recessed card** (`border-dashed border-white/[0.14] bg-white/[0.02]`) labeled **`Same category · not in total`** (or `0 direct matches`), plus safe React `<mark>` highlight on matched words in direct results only.
- **Prevented by:** `npm test` Check #21 asserts `border-dashed border-white/[0.14]`, `Same category · not in total`, and `renderHighlightedMatch` exist in `App.tsx`.

### 11. Floating `28 entries · ₹5,757` & idle dock spacer wasted vertical space
- **What broke:** Summary text floated alone above the empty right side of `DEC 20`, and the idle voice dock reserved ~48px of invisible blank strip above the mic.
- **Fix & rule:** Move summary count/total inline onto the right side of the first date header row, collapse the idle live-pill spacer in `VoiceDock`, and compact card/row padding across Hero, Due Reminder, Add/Edit, Reminders, Voice confirm, Settings, and modals (`v11.7.6`).
- **Prevented by:** `npm test` Check #21 asserts inline `idx === 0` summary, collapsible `VoiceDock` spacer, inline `Add` in `DueReminderCard`, and inline `titleMeta` in `RemindersSheet`.

### 1. Background screen scrolled behind open sheets/popups
- **What broke:** Touching/dragging while **Edit entry** (or other overlays) was open moved the Home screen up and down behind it.
- **Why:** No shared background scroll lock existed, and `ManualEntryDrawer` didn't block touch chaining on its backdrop, header, footer, or inner scroll body.
- **Fix & rule:** Created reference-counted `src/lib/useBodyScrollLock.ts` (saves & restores exact `scrollY` for iOS Safari & Android Chrome) and wired it into `SheetShell`, `VoiceConfirmSheet`, `QuickGuideOverlay`, `RotateNotice`, and inline dialogs in `App.tsx`. Added `touch-none overscroll-none` on backdrops and `overscroll-contain touch-pan-y` on sheet scroll bodies.
- **Prevented by:** `npm test` Check #21 verifies `useBodyScrollLock` is used in `SheetShell`, `VoiceConfirmSheet`, `QuickGuideOverlay`, `RotateNotice`, and `App.tsx`.

### 2. Chrome autofill bar (key / card / address icons) above keyboard
- **What broke:** Editing amount/details popped up Chrome's key/card/location bar above Gboard, wasting huge screen space.
- **Why:** Only 2 inputs in the app had `autoComplete="off"`; 8+ inputs & `<form>` tags lacked it.
- **Fix & rule:** Every text/amount/search input and form uses `autoComplete="off"` (+ `spellCheck={false}` on amounts/search/codes and non-autofill `name` attributes).
- **Honest browser note:** Some Android Chrome versions still show the browser-level accessory bar unless turned off in Chrome Settings → Autofill.
- **Prevented by:** `npm test` Check #21 verifies `autoComplete="off"` across `ManualEntryDrawer`, `SettingsModal`, `VoiceConfirmSheet`, `DueReminderCard`, `FeedbackModal`, `OptionPickerSheet`, and `App.tsx`.

### 3. Double keypad & clipped Date row in Add/Edit entry
- **What broke:** Our built-in 12-key pad stayed open right beside Gboard, hiding the Date row behind `Update entry`.
- **Why:** A custom on-screen keypad collided with native phone keyboards on small viewports.
- **Fix & rule:** Removed the duplicate 12-key pad and let the phone's native decimal keyboard handle entry. Drawer uses `SheetShell` with pinned footer, compact single-row category picker (`More ▾` expands all 9 with `Other` top-right), and edit metadata tucked cleanly into the subtitle (`Added Dec 29 · UPI`).
- **Prevented by:** `npm test` Check #21 asserts `ManualEntryDrawer` uses `<SheetShell`, has no `KEYPAD_KEYS`, and includes `Other` top-right in `EXPANDED_CATEGORY_ORDER`.

### 4. Sudden flash-reload on Check for update
- **What broke:** Tapping the refresh icon in Settings cleared caches and immediately reloaded with no feedback — even when already up to date.
- **Why:** `handleCheckUpdate` bypassed the existing full-screen overlay and called `window.location.reload()` unconditionally.
- **Fix & rule:** Shows a calm full-screen overlay (`Checking for updates…`, minimum ~750ms) and distinguishes **Up to date** (no reload!), **Offline** (no reload!), and **Updating to latest version…** (reloads only when a newer service worker is actually waiting/installing).
- **Prevented by:** `npm test` Check #21 asserts `SettingsModal` checks `navigator.onLine`, `r.waiting || r.installing`, and renders `"Checking for updates…"` & `"You're up to date"`.

### 5. Raw OS `<select>` menus flying off screen & looking inconsistent
- **What broke:** **Currency** opened a tall white/blue OS menu shooting above the top of the screen; **Language** showed a tiny unstyled blue OS box.
- **Why:** Native `<select>` elements render inconsistently across browsers/desktops instead of staying inside the app's dark sheet system.
- **Fix & rule:** **Zero raw `<select>` tags anywhere in the app.** Created reusable `src/components/OptionPickerSheet.tsx` (dark `SheetShell` picker with checkmark rows and optional Search for long lists like Currency). Replaced all `<select>` elements in `SettingsModal`, `QuickGuideOverlay`, and `ImportFromAppModal`.
- **Prevented by:** `npm test` Check #21 scans all of `src/` and fails if ANY `<select` tag exists.

### 6. Category & emoji dictionary drift (`"Mopping Other Stuff"` → Other)
- **What broke:** `"Mopping Other Stuff"` landed in `Other` instead of `Household`.
- **Why:** `categories.ts` had cleaning words (`vim`, `harpic`, `phenyl`, `surf`) for emojis, while `parser.ts` only had `mops?` (missing `mopping`, `cleaning`, `sweeping`, `washing`, `harpic`, `phenyl`, `vim`, `surf`, `lizol`, `colin`).
- **Fix & rule:** Synced cleaning & housekeeping words across both `categories.ts` and `parser.ts` (including search `RELATED_CATEGORY_TERMS`).
- **Prevented by:** `npm test` Check #21 tests `Mopping Other Stuff 1500`, `Cleaning 300`, `Harpic 95`, `Phenyl 120`, `Vim liquid 80`, `Sweeping 200` → `Groceries` (`Household`).

### 7. Settings grouping, severity inversion & missing Budget Off switch
- **What broke:**
  - `Currency` was buried under Data & backup; `Reminders` sat next to `Theme color`; `Install app` lived inside Help & about.
  - `21 entries` sat tiny under `Settings`; `Recover:` (`text-ui`) was larger than `Restore` (`text-meta`).
  - Reversible `Clear this device` was bright red while permanent `Delete cloud copy` was muted gray, right beside `Sign out`.
  - No explicit **On / Off** toggle to completely hide Monthly budget.
- **Fix & rule:** Ranked per Material Design 3 & iOS HIG: **Account → Money (Budget On/Off + Currency + Reminders) → Preferences (Language + Theme) → Voice & smart input → Data & backup → Install → Help & about → Session (neutral Sign out) → Danger zone (amber Clear device, red Delete cloud copy)**. Inline `Settings · 21 entries`. Matching `text-ui` on `Recover:` and `Restore`.
- **Prevented by:** `npm test` Check #21 checks `titleMeta`, `Toggle monthly budget`, `Danger zone`, matching `text-ui` on `Restore`, and red styling strictly on `Delete cloud copy`.

### 8. Desktop Hero wrapping & redundant Month pace card
- **What broke:** `< Dec 2026 >` wrapped underneath `₹19,875 of ₹20,000` in the 420px desktop card; `Month pace` duplicated budget left math (`₹125 ÷ 2 = ₹62`).
- **Fix & rule:** Desktop `< Dec 2026 >` moved onto Row 1 opposite `Spent this month` (mobile keeps `Details ⌄`). `DesktopInsightsPanel` shows **only Upcoming reminders** when active.
- **Prevented by:** `npm test` Check #21 asserts `DesktopInsightsPanel` omits `Month pace` and `HeroDashboard` places `< Month >` in Row 1 for `lg:flex`.

### 9. Inconsistent sheet footers, empty states & Feedback clutter
- **What broke:**
  - `Reminders` had an orange `+ Add` button crammed in its header + confusing `"Netflix 649 every month"` empty text.
  - `Voice unavailable in preview` placed `Close` + `Copy link` side by side inside the body.
  - `Feedback` had 3 bright orange/gray pill buttons competing with `Send` + a cramped `?` box.
- **Fix & rule:** Added a pinned `footer` slot to `SheetShell`. Every sheet uses **clean header (`Title` + `×`)**, **one full-width primary action pinned at bottom**, **honest empty state with centered action**, and **calm segmented controls** so only the primary submit button is accent-colored.
- **Prevented by:** `npm test` Check #21 checks `RemindersSheet`, `MicHelpModal`, and `FeedbackModal` follow the `SheetShell` `footer` blueprint with no `"Netflix 649"` copy.

### 10. Hardcoded pixel sizes in inline dialogs & Rotate notice
- **What broke:** Inline confirmation dialogs in `App.tsx` and `RotateNotice.tsx` bypassed `@theme` responsive typography tokens (`text-[13.5px]`, `text-[17px]`, `text-[20px]`).
- **Fix & rule:** Replaced all dialog font/ink classes with `@theme` tokens (`text-title`, `text-body`, `text-ui`, `text-meta`, `text-badge`, `text-ink-primary/secondary/muted`).
- **Prevented by:** `npm test` Check #21 checks no `text-[10.5px]`..`text-[20px]` remain inside `RotateNotice.tsx` or `App.tsx` dialogs.

---

## Earlier Permanent Lessons (`v11.3`–`v11.7.3`)
- **Cloud settings merge crash (`v11.3`):** Never raw-spread cloud settings; always use `mergeSafeSettings()` (`npm test` Check #1–#3, #6).
- **Tailwind v4 `text-[var(--type-*)]` silent bug (`v11.7.1`):** Register all fonts & ink colors directly inside `@theme` and use `text-hero/title/body/ui/meta/badge` + `text-ink-primary/secondary/muted` (`npm test` Check #18).
- **Offline writes wiped by live `onSnapshot` (`v11.7.2`):** Persist UID-scoped pending queue via `offlineQueue.ts` (`npm test` Check #19).
- **Search over-matching (`v11.7.3`):** Separate `direct` vs `related` matches and restrict 1–2 letter queries to word-starts only (`npm test` Check #20).
