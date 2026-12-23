# PROJECT_HANDOFF.md — Kharcha: My Expense Tracker (v11.3)

## Current State (`v11.3`)
- **Live URL (Cloudflare Pages, free tier):** `https://kharchatracker.pages.dev/`
- **GitHub Repo:** `PankajKukreti/Kharcha-DailyExpenseTracker` (auto-deploys on push to `main`).
- **App Name:** `Kharcha: My Expense Tracker` (`short_name`: `Kharcha My Expense Tracker`).
- **Version:** `Version 11.3` at the bottom of **Settings**.
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa` + Firebase Spark (`gen-lang-client-0674759123`, optional Google Sign-in & live Firestore sync).
- **Storage:** Offline `localStorage` (`kharcha_voice_v10`) + last-3 automatic local safety snapshots (`kharcha_safety_snapshots_v1`) + optional private per-user Firestore cloud sync (`users/{uid}`, `users/{uid}/expenses/{expenseId}`, `users/{uid}/reminders/{reminderId}`).

## What's New in `v11.3`
- **Zero-loss sync & pending-write guard:** Tracked all in-flight/unsynced expense, reminder, delete, and settings mutations so live `onSnapshot` never wipes restored, added, edited, undone, or voice-created items before cloud upload finishes; auto-retries pending queue when `isOnline` returns.
- **All 3 Restore paths sync to Google Cloud:** Direct restore, **Merge with current entries** (strictly additive), and **Replace with backup only** (uploads new first, removes stale cloud docs only on explicit Replace) all show a non-blocking **`Syncing X/Y entries to Google…`** banner.
- **One button = one clear job:** **Clear this device** wipes only this device & signs out (keeps cloud safe); **Delete cloud copy** loops in batches until completely empty (no 450/200 cap).
- **Undo Delete re-upload & safety snapshots:** `handleUndoDelete` re-uploads restored entries to Firestore (side effects moved outside updater). Last-3 automatic safety snapshots saved before Restore, Replace, Clear, or Sign-out with one-tap recovery inside Settings.
- **Sign-out / Sign-in & custom quick items sync:** Added `customQuickItemsJson` to `UserProfile` rules/blueprint/sync, included `reminders` in `fetchCloudSnapshot`, ordered expenses `createdAt desc` (`limit(500)`) with owner-scoped list rule (no composite index needed), and added **`Import backup file & merge`** inside the sign-in choice modal.
- **Incremental backup filenames:** `DD-Mon-YYYY_HH-mm-ss_Kharcha-Expense-Backup.csv/.json`.
- **Reminders Back fix:** Editing or adding a reminder from `RemindersSheet` returns to `RemindersSheet` on Close, Save, Delete, or `Esc`.
- **Smart 3-month past vs future date window:** No-year dates within the past 3 months (e.g., *"12th December add 500"* on Dec 23) log as past expenses this year; toast shows exact resolved date for backdated entries.
- **Unit-price `"each"` parser + prompt:** *"3 Kinder Joy 50 each"* auto-calculates `3 × 50 = 150`; missing count triggers a minimal **`How many?`** prompt (`1 / 2 / 3 / 4` or custom).
- **Search clarity:** Empty search shows **`0 of X entries match "…"`** + **`Clear search`** reassuring the user all entries are safe.

## Previous Highlights (`v11.2`, `v11.1`, `v11.0`)
- **`v11.2`:** Future & monthly reminders (`anchorDay`, `DueReminderCard`, `RemindersSheet`, Google Calendar link), subtle `vs last month` line.
- **`v11.1`:** `kharchatracker.pages.dev`, split popup/redirect auth + `Copy link for browser`, 1-step visual Mic Help, `cleanupOutdatedCaches`, `Check for update`, `meta.fromCache` guard, iOS Safari Blob delay.
- **`v11.0`:** Optional Google Sign-in, local voice replies & Q&A, Search bar overhaul, past-month redesign, Feedback send, 5s Undo, theme morph, Privacy & FAQ.

## Deployment Cleanup Reminder
- Upload changed files in **one single commit** (or use AI Studio GitHub sync), exclude `public/assets/aistudio/`, and disconnect/delete the 3 unused duplicate Cloudflare projects (`Cloudflare Pages: kharcha`, `Workers Builds: kharcha`, `Workers Builds: kharcha-dailyexpensetracker`) — keep only **`Cloudflare Pages: kharchatracker`**.
