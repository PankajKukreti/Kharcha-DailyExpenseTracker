# PROJECT_HANDOFF.md — Kharcha: My Expense Tracker (v11.2)

## Current State (`v11.2`)
- **Live URL (Cloudflare Pages, free tier):** `https://kharchatracker.pages.dev/`
- **GitHub Repo:** `PankajKukreti/Kharcha-DailyExpenseTracker` (auto-deploys on push to `main`).
- **App Name:** `Kharcha: My Expense Tracker` (`short_name`: `Kharcha My Expense Tracker`).
- **Version:** `Version 11.2` at the bottom of **Settings**.
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa` + Firebase Spark (`gen-lang-client-0674759123`, optional Google Sign-in & live Firestore sync).
- **Storage:** Offline `localStorage` (`kharcha_voice_v10`) + optional private per-user Firestore cloud sync (`users/{uid}`, `users/{uid}/expenses/{expenseId}`, and `users/{uid}/reminders/{reminderId}`).

## What's New in `v11.2`
- **Future & Monthly Recurring Reminders:** One-time future entries and monthly subscriptions with `anchorDay` preservation (e.g., Jan 31 → Feb 28/29 → Mar 31) and conservative voice cue detection (`detectFutureOrRecurringCue`).
- **Due Reminder Confirmation Card (`DueReminderCard.tsx`):** Single minimal card when due with **`OK, add ₹X`**, **`Change`** (inline numeric input + optional **`Save as new usual amount`** for monthly items), **`Tomorrow`**, and **`Skip`**.
- **Quiet Reminders Manager (`RemindersSheet.tsx`):** Accessed from a compact **`Reminders`** row inside Settings; supports Add, Edit, Pause/Resume, Delete, and free 1-tap **Calendar** (Google Calendar URL).
- **Cross-Device Sync & Deduping:** Added `reminders` Firestore rules (deployed), live subscription with `meta.fromCache` guard, offline reminder upload on first sign-in/merge, and deterministic expense IDs (`rem_${id}_${dueDate}`) to prevent double-logging across devices.
- **Calm `vs last month` Line:** Single muted line inside `HeroDashboard.tsx` shown only when both current and previous month have spending > 0 and differ.

## Previous Highlights (`v11.1` & `v11.0`)
- **`v11.1`:** Live URL `https://kharchatracker.pages.dev/`, split popup/redirect auth + `Copy link for browser`, 1-step visual Mic Help (`Tap here ↑` + auto-listen via `permissions.query`), `cleanupOutdatedCaches`, **`Check for update`** button, `meta.fromCache` delete sync fix, `paymentMode` sync, limit `300 → 500`, legacy data/backup sanitizer, `1000ms` iOS Safari Blob revocation, `AbortError`-safe Share.
- **`v11.0`:** Optional Google Sign-in & live mobile↔laptop sync, first-time **Merge both / Use cloud only** prompt, local zero-API voice replies & Q&A, Search bar overhaul with built-in voice mic & dropdown, past-month summary redesign, direct Feedback send to `pdygsp@gmail.com`, 5s Undo for Delete & Edit, smooth `500ms` theme morph, compact Language dropdown, and Privacy & FAQ modal.
