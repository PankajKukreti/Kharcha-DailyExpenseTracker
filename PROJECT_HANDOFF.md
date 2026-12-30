# PROJECT_HANDOFF.md — Kharcha: My Expense Tracker (v11.7.7)

## Current State (`v11.7.7`)
- **Live URL (Cloudflare Pages, free tier):** `https://kharchatracker.pages.dev/`
- **GitHub Repo:** `PankajKukreti/Kharcha-DailyExpenseTracker` (**81 files**, safely under GitHub's 100-file manual upload limit; upload changed files in one commit).
- **App Name:** `Kharcha: My Expense Tracker` (`short_name`: `Kharcha My Expense Tracker`).
- **Version:** `Version 11.7.7` (stamped via `vite.config.ts` `__APP_VERSION__` + `__BUILD_DATE__`, displayed in **Settings** and **Version History**).
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa` + Firebase Spark (`gen-lang-client-0674759123`, optional Google Sign-in & live Firestore sync).
- **Storage:** Offline `localStorage` (`kharcha_voice_v10`), persistent UID-scoped offline queue (`kharcha_sync_queue_v1`), last-3 automatic safety snapshots (`kharcha_safety_snapshots_v1`), and optional private per-user Firestore sync (`users/{uid}`, `expenses`, `reminders`).

## What's New in `v11.7.6`–`v11.7.7`
- **Fixed-order zero-jump grids:** Both `InterestOnboarding` (`2×5` with inline selected count) and `ManualEntryDrawer` (`3×3` with `Bills` short label and `Other` top-right) highlight in place — zero slot swapping, teleporting, or clipping on tap.
- **Distinct Search hierarchy:** `More in <Category>` renders in its own **dashed recessed card** showing count (`X more · not in total` or `0 direct matches · X related`), and direct matches highlight matched characters in both note and category label.
- **2–3 click max, zero-jump pagination + `↑ Top`:** `getNextExpandLimit` steps `6 → 18 → all` (max 3 clicks even on long months) via **one clean button** (`Show 12 more` → `Show all 10 more`), `expandWithoutJump` (`blur()` + `scrollY`/`scrollTop` preservation + `[overflow-anchor:none]`), `tx-row-cv` threshold raised to `idx >= 50`, and a subtle `↑ Top` pill above `VoiceDock` when scrolled past `520px`.
- **Compact zero-waste layout (`v11.7.6`):** Summary count/total inline on first date header row (`DEC 20`), idle `VoiceDock` pill spacer collapsed, tighter spacing across Home, Hero Details (`Today` / `Budget left` single-line), `CategoryBar` (`Top spending`), `DueReminderCard` (inline `Add`), `ManualEntryDrawer` (inline `Repeat`), `RemindersSheet` (inline count), `VoiceConfirmSheet`, `SettingsModal`, and info modals.

## Key Reference Docs
- `README.md` — GitHub homepage & user-facing overview (`v11.7.7`)
- `MAP.md` — Single-page codebase index (`v11.7.7`)
- `DESIGN.md` — Standardized M3 + iOS HIG sheet/picker/control blueprints (`v11.7.7`)
- `RULES.md` — Permanent product rules & checklists (`v11.7.7`)
- `LESSONS.md` — Bug & edge-case diary (**Mistake Counter: 15** + Zero-Jump Pre-Ship Checklist) linked to `npm test` (`scripts/qa-check.ts`)

## Verification Commands
- `npm test` — Pre-ship QA & anti-regression suite (**29/29 passing**)
- `npm run lint` — `tsc --noEmit`
- `npm run build` — Production Vite + PWA bundle
