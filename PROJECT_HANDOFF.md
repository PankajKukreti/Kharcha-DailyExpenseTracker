# PROJECT_HANDOFF.md — Kharcha: My Expense Tracker (v11.1)

## Current State (`v11.1`)
- **Live URL (Cloudflare Pages, free tier):** `https://kharchatracker.pages.dev/`
- **GitHub Repo:** `PankajKukreti/Kharcha-DailyExpenseTracker` (auto-deploys on push to `main`).
- **App Name:** `Kharcha: My Expense Tracker` (`short_name`: `Kharcha My Expense Tracker`).
- **Version:** `Version 11.1` at the bottom of **Settings**.
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa` + Firebase Spark (`gen-lang-client-0674759123`, optional Google Sign-in & live Firestore sync).
- **Storage:** Offline `localStorage` (`kharcha_voice_v10`) + optional private per-user Firestore cloud sync (`users/{uid}` and `users/{uid}/expenses/{expenseId}`).

## What's New in `v11.1`
- **Live URL & Share Link:** Hardcoded `handleShare` and README/OG metadata to `https://kharchatracker.pages.dev/`.
- **Mobile / Installed PWA Auth Reliability:** Split popup and explicit redirect sign-in (stops flicker loops), added in-app browser detection, rendered inline errors + **`Try full-page sign-in`** + **`Copy link for browser`** (with `Copied!` confirmation and legacy copy fallback) inside Settings.
- **Visual 1-Step Mic Help:** Replaced wordy 3-bullet list with 1 visual step at a time, bouncing **`Tap here ↑`** arrow pointing to the address bar icon (auto-hidden inside installed apps), concise arrow trails (`Settings → Apps → Chrome → Mic → Allow` / `Settings → Privacy → Microphone → On`), and auto-close + auto-listen via `permissions.query({ name: 'microphone' })` `onchange`.
- **Cache & Old-Version Recovery:** Enabled `cleanupOutdatedCaches: true`, added `navigateFallbackDenylist: [/^\/__\/auth\//]`, immediate SW update check on open, and safe **`Check for update`** link next to version footer (never clears `localStorage` expenses).
- **Cross-Device Sync & Legacy Safety:** Fixed deleting last expense across devices (`meta.fromCache` guard), synced `paymentMode` edits live, raised cloud query limit `300 → 500`, sanitized legacy `localStorage` and backup JSON entries (100% expense-only), cancelled pending profile save timer on sign-out, delayed CSV/JSON Blob URL revocation by `1000ms` for iOS Safari, and ignored `AbortError` when cancelling native Share sheet.

## Previous Highlights (`v11.0`)
- Optional Google Sign-in & live mobile↔laptop sync, first-time **Merge both / Use cloud only** prompt, local zero-API voice replies & Q&A, Search bar overhaul with built-in voice mic & dropdown, past-month summary redesign, direct Feedback send to `pdygsp@gmail.com`, 5s Undo for Delete & Edit, smooth `500ms` theme morph, compact Language dropdown, and Privacy & FAQ modal.
