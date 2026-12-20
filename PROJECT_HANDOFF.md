# PROJECT_HANDOFF.md — Kharcha: Daily Expense Tracker (v9)

## Current State (`v9`)
- **App Name:** `Kharcha: Daily Expense Tracker` (short name: `Kharcha`).
- **Live URL:** `https://kharcha-dailyexpensetracker.hi-0ac.workers.dev` (Cloudflare Workers free tier, auto-deployed from `PankajKukreti/Kharcha-DailyExpenseTracker`).
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa`.
- **Storage key:** `kharcha_expense_tracker_v9` (auto-migrates real data from `v8` and `v7`).
- **Single Opening Screen & Never-Stuck Guarantee:** `index.html` renders only the matching smooth midnight-blue bottom edge gradient backdrop; `OpeningSplash.tsx` shows **one** centered Kharcha icon + name + ordered layout skeleton (~1.6s, fresh open only) with tap-to-skip and 3.0s/3.2s fail-open escape timers. `ErrorBoundary.tsx` provides **"Something went wrong"** + **Go back** / **Reload app**.
- **Auto-Expanding Phrase Box:** `Item` `<textarea>` stays compact 1-line and smoothly expands up to 4 lines when speaking or typing long phrases. Messages over 12 words, >3 parsed items, or >3 numeric tokens remain in the box with `"Try 1–2 items at a time for best results."`.
- **Voice, Suggestions & Duplicate Protection:** Gboard-style pulsing mic ring + `EN` badge + `1.5s`/`3.5s` auto-stop; Google-search-style live autocomplete chips; cross-category duplicate protection with auto-jump; `milk @10` and `gas` (`$` → `Fuel`) supported; single unified `StatusSlot` with 2s preview + `Cancel` + `Undo`.

## Key Files
- `index.html` — Seamless full-width blue bottom edge gradient pre-mount backdrop (zero circular patch, zero duplicate splash) + plain-English `FAQPage` JSON-LD.
- `src/components/OpeningSplash.tsx` — Single clean ~1.6s opening skeleton with zero duplicate logo/name, tap-to-skip, `"Tap to open"` fallback, and hard safety timer.
- `src/components/ErrorBoundary.tsx` — Plain **"Something went wrong"** screen with **Go back** and **Reload app** recovery buttons.
- `src/data/catalog.ts` — Balanced 1-word starter items, `@` stripping, currency-aware `gas` mapping (`$` → `Fuel`), rich emoji map, `1×/2×/3×` multiples, `findItemAcrossCategories()`, `getItemSuggestions()`, `parseExpenseInput()`.
- `src/lib/storage.ts` — `v9` persistence + `v8`/`v7` migration, cross-category `addCustomItem()`, `createdIds` Undo, typo guard (`5×+` & `>=100` diff), backup/restore, CSV export.
- `src/components/StatusSlot.tsx` — Single unified status slot (`suggestions`, `listening`, `preview`, `warning`, `saved`, `info`).
- `src/components/ExpenseSheet.tsx` — Uniform `h-[96px] w-[92px]` tiles, duplicate auto-jump highlight, `>3 words` tip, plain `Add amount` + `Other`.
- `src/components/HistoryView.tsx` & `src/components/InfoSheet.tsx` — Monthly History (`Recent` 1-tap edit, date ticks, `Export sheet`, `· Sample`) and plain-English settings/FAQ/backup.
- `src/App.tsx` — Opening splash + parent 3.2s safety timer, auto-expanding `Item` textarea + noisy phrase guard, `trackerRef` synchronous updates, Gboard-style mic ring, single `StatusSlot`, and `Esc` handling.

## v9 Testing Checklist (Pixel 8)
- Fresh app open: verify **one** clean opening screen with smooth full-width blue bottom gradient, **one** Kharcha logo + name, ordered skeleton, smooth fade (~1.6s), and tapping skips instantly (never stuck).
- Confirm zero circular white patch appears on loading or home screen.
- Tap/type/speak a long sentence: verify the `Item` box smoothly grows up to 4 lines so you can read the full text; noisy long lists stay in the box with `"Try 1–2 items at a time for best results."`.
- Type `milk @10` → saves `Milk 10` in `Household`.
- Type `p` → live suggestion chips appear; tap a chip → jumps straight to `Amt` `0–9` keypad.
- Tap Mic → pulsing blue ring + `EN` badge while speaking, auto-stops ~1.5s after stopping speech.
- Try adding `Recharge` inside `Household` (or `chai`) → auto-jumps to existing button.
- Add `Car Service` → neatly aligned with `🚗`; typing >3 words shows gentle tip.
- Save any entry → 2s preview (`Adding … [Cancel]`) in the single status slot, followed by `Undo`.

## Next Roadmap (`v10+`)
- Yearly expense view inside History (total + 12-month bar chart + tap-a-month).
- Dark / Light theme toggle.
- Remove sample auto-seed after testing completes.
- Optional Google Sign-In / Google Sheets sync & persistent feedback backend.
- Move from `workers.dev` to `kharcha.beatthemehta.in` once testing completes.
