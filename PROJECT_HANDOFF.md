# PROJECT_HANDOFF.md — Kharcha: Daily Expense Tracker (v10.6)

## Current State (`v10.6`)
- **App Name:** `Kharcha: Daily Expense Tracker` (short name: `Kharcha`).
- **Live URL:** `https://kharcha-dailyexpensetracker.hi-0ac.workers.dev` (Cloudflare Workers free tier, auto-deployed from `PankajKukreti/Kharcha-DailyExpenseTracker`).
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa`.
- **Storage key:** `kharcha_voice_v10` (offline `localStorage`, zero paid APIs).
- **Version line:** `Version 10.6 · Updated Dec 21, 2026` at the bottom of **Settings**.
- **100% Expense-Only:** Every spoken or typed entry saves as a plain positive spending amount — no `+` / `−` signs, no `Expense / Income` toggle, no `Income` tab or summary line. Legacy saved `income` entries normalize cleanly to positive expenses under `Other`.
- **Smart Personalized Filter Tabs:** Always shows **All · Today · This Week**, plus **only** categories selected in **Personalize** or with saved entries (e.g., picking only *Subscriptions* shows only **All · Today · This Week · Plans**). The **Ready for you** card shows personalized quick chips.
- **Speed Editing, Multi-Select & Navigation:**
  - `VoiceConfirmSheet.tsx`: Inline tap-to-edit **amount** and **item name** (**Done / Enter** saves immediately).
  - `ManualEntryDrawer.tsx`: Real tappable numeric input box + bold **Backspace** beside it (above `1 2 3`, bottom row `C / 0 / 00`) + **1-tap Delete** (5s Undo).
  - WhatsApp-style **long-press multi-select** (~0.48s) swaps top bar to `← count`, **All**, and **Trash** icon.
  - Smooth **auto-scroll** + **`Just added`** badge (6s glow), **12 entries at a time** (**Show N more** + **`Earlier`** divider after 7 days), and **1-tap `Back to this month`** button when viewing older months.
  - **Settings** hides the **Phone app** install block completely once already installed.

## v10.6 Verification Checklist (Phone)
- Open **Settings** → verify bottom line shows **`Version 10.6 · Updated Dec 21, 2026`** and **Phone app** is hidden if already installed.
- Open **Personalize**, pick only **Subscriptions** (with no other entries) → verify filter bar shows only **`All · Today · This Week · Plans`**.
- Say `"minus 15 pencil"` or `"salary 5000"` → saves as plain positive spending amounts (no green `+` or negative `−`).
- Tap **₹15** on the voice card → type `16` → hit **Done** → saves immediately and auto-scrolls with **`Just added`**.
- `.gitignore` excludes `.aistudio/`, `dev-dist/`, and `public/assets/aistudio/`.
