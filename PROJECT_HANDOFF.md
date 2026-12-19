# PROJECT_HANDOFF.md — Kharcha: Daily Expense Tracker (v7)

## Current State (`v7`)
- **App Name:** `Kharcha: Daily Expense Tracker` (home-screen short name: `Kharcha`).
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa`.
- **Storage key:** `kharcha_expense_tracker_v7` in browser `localStorage` (pre-seeded with 2 months of global demo data on first visit; toggleable via `••• → Load demo data` / `Start blank`).
- **Currency default:** Plain numbers (`''`); optional selector inside `••• → App`.
- **Voice:** Continuous multi-item Speech Recognition (`navigator.language || 'en-US'`), Android Chrome duplicate-chunk guard, Stop square button while listening, ~2.4s silence cutoff, word-by-word reveal, and ~2s review pause before saving.
- **PWA Updates:** `registerType: 'prompt'` via `PwaUpdateBanner` (never auto-reloads while typing/saving).
- **Crash Safety:** Root `ErrorBoundary` recovery screen; safe `localStorage` write flags surfacing user-friendly warnings if storage fails.
- **Security & SEO:** Feedback honeypot + 8s cooldown + 400-char max + control-char stripping (no persistent saving yet); semantic H1, title/meta/OG tags, and `FAQPage` JSON-LD matching the `••• → FAQ` accordion.

## Key Files
- `src/data/catalog.ts` — Fixed categories, semantic colours, starter items (`Ride` replacing `Auto`), dynamic starter amounts, real repeat-price logic, currency formatter, and multi-item local parser.
- `src/lib/storage.ts` — Safe `localStorage` persistence, demo generator, derived stats rebuild, edit/delete mutations, local `YYYY-MM-DD` CSV export, JSON backup/restore, and today's momentum counter.
- `src/components/ExpenseSheet.tsx` — Half-screen bottom sheet with horizontal emoji tiles, compact keyboard collapse (`"Item · Change"`), `From your last rate` label, real past prices, pure `0–9` keypad, `visualViewport` lift, swipe-down close, and 2s auto-save.
- `src/components/HistoryView.tsx` — Month switcher (swipe left/right), 4-category bar chart, daily bar strip, `By item` / `All entries` toggle, visible pencil edit icons, date + time formatting, and CSV export.
- `src/components/EditEntrySheet.tsx` — Edit category/item/amount or delete with 3.5s auto-reset `Confirm`.
- `src/components/InfoSheet.tsx` — `App` (currency picker, install prompt, share, backup/restore, demo/blank), `Guide` (incl. v7 notes & privacy), `Feedback` (spam-protected), and `FAQ` (collapsible).
- `src/components/TypewriterHeadline.tsx` — Fixed 2-line looping headline (`Track your` / cycling word).
- `src/components/VoiceCategorySheet.tsx` — `"Which category?"` picker that permanently learns new items.
- `src/components/ErrorBoundary.tsx` — Friendly crash recovery screen.
- `src/components/PwaUpdateBanner.tsx` — Non-intrusive update notification.

## v7 Testing Checklist (Pixel 8)
- Confirm Royal Blue 3D receipt + yellow lightning bolt icon renders cleanly in the header and when installed.
- Confirm `"Track your"` stays on line 1 and changing words stay on line 2 with no jump and a gentle blue glow behind.
- Tap `Household` → `Milk`: confirm `"From your last rate"` and `[28] [56] [30] [Add amount]` show plain numbers (change currency in `•••` to verify `$`, `€`, `₹`, etc.).
- Tap `Add amount`: confirm item tiles collapse to `"Milk · Change"` and pure `0–9` keypad never clips inputs.
- Tap Mic → speak `"milk 28 ride 40"` → confirm red Stop square shows while listening, words reveal word-by-word, ~2s review pause runs before saving, and tapping the bar cancels to edit.
- Open `History`: confirm `· Demo` shows, pencil edit icons appear on both `All entries` and expanded `By item` rows, times show next to dates, and `Export CSV` uses local `YYYY-MM-DD` dates with `Amount` column.
- Test `••• → Feedback` (shows `"Feedback entered"` with cooldown) and `••• → FAQ` accordion, plus pressing `Escape` on desktop keyboard.

## Next Roadmap (`v8+`)
- Dark / Light theme toggle.
- Remove demo auto-seed after 1–2 versions of testing.
- Optional real feedback delivery & optional Google Sign-In / Google Sheets sync.
- Confirm final trademark clearance for `Kharcha`.
