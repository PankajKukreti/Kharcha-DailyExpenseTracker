# PROJECT_HANDOFF.md — Kharcha: Daily Expense Tracker (v10.8)

## Current State (`v10.8`)
- **App Name:** `Kharcha: Daily Expense Tracker` (short name: `Kharcha`).
- **Live URL:** `https://kharcha-dailyexpensetracker.hi-0ac.workers.dev` (Cloudflare Workers free tier, auto-deployed from `PankajKukreti/Kharcha-DailyExpenseTracker`).
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa`.
- **Storage key:** `kharcha_voice_v10` (offline `localStorage`, zero paid APIs).
- **Version line:** `Version 10.8 · Updated Dec 21, 2026` at the bottom of **Settings**.
- **100% Expense-Only:** Every spoken or typed entry saves as a plain positive spending amount — no `+` / `−` signs, no `Expense / Income` toggle, no `Income` tab or summary line. Legacy saved `income` entries normalize cleanly to positive expenses under `Other`.
- **Unified Personalized Filter Pills (Single Row Below Search):** Always shows **All · Today · This Week**, plus **only** categories picked in **Personalize** or with saved entries, followed directly by your personalized item pills (e.g. *Netflix · Spotify · Cloud · Prime Video*). Tap **1 pill or many together** to filter together (OR match) with a 1-tap **Clear** chip when active, or tap the small **`×`** on any pill to remove it (saved persistently; re-picking in **Personalize** restores it). Never pops up asking for an amount.
- **Speed Editing, Multi-Select & Navigation:**
  - `VoiceConfirmSheet.tsx`: Inline tap-to-edit **amount** and **item name** (**Done / Enter** saves immediately).
  - `ManualEntryDrawer.tsx`: Real tappable numeric input box + bold **Backspace** beside it (above `1 2 3`, bottom row `C / 0 / 00`) + **1-tap Delete** (5s Undo).
  - WhatsApp-style **long-press multi-select** (~0.48s) swaps top bar to `← count`, **All**, and **Trash** icon.
  - Smooth **auto-scroll** + **`Just added`** badge (6s glow), **12 entries at a time** (**Show N more** + **`Earlier`** divider after 7 days), and **1-tap `Back to this month`** button when viewing older months.
  - **Settings** hides the **Phone app** install block completely once already installed.

## v10.8 Verification Checklist (Phone)
- Open **Settings** → verify bottom line shows **`Version 10.8 · Updated Dec 21, 2026`** and **Phone app** is hidden if already installed.
- Open **Personalize**, pick **Subscriptions** → verify **`Netflix · Spotify · Cloud · Prime Video`** appear directly in the pill row right below Search (no extra box).
- Tap **`Netflix`** AND **`Spotify`** → both highlight and filter matching entries together; tap **Clear** (or tap a pill again) to unselect.
- Tap the **`×`** on an unwanted pill → removes it right away and stays removed after refresh (re-picking the category in **Personalize** brings it back).
- Speak `"minus 15 pencil"` or `"salary 5000"` → saves as plain positive spending amounts.
- `.gitignore` excludes `.aistudio/`, `dev-dist/`, and `public/assets/aistudio/`.
