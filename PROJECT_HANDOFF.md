# PROJECT_HANDOFF.md — Kharcha: My Expense Tracker (v11.0)

## Current State (`v11.0`)
- **App Name:** `Kharcha: My Expense Tracker` (`short_name`: `Kharcha My Expense Tracker` so phone searches for `"expense tracker"` find it).
- **Version:** `Version 11.0` at the bottom of **Settings**.
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa` + Firebase Spark (optional Google Sign-in & live Firestore sync).
- **Storage:** Offline `localStorage` (`kharcha_voice_v10`) + optional private per-user Firestore cloud sync (`users/{uid}` and `users/{uid}/expenses/{expenseId}`).

## What's New in `v11.0`
- **Optional Google Sign-in & Live Mobile↔Laptop Sync:** Sign in in Settings (shows profile photo in header & Settings), automatic real-time sync across phone and laptop, first-time **Merge both / Use cloud only** prompt, **Sign out** tucked at the bottom of Settings (clears local account view cleanly), **Delete cloud copy**, plus **Privacy & FAQ** modal.
- **Voice-to-Voice Replies & Local Q&A:** Zero paid APIs; speaks *"Saved Tea, ₹20."* and answers app-only questions (*"What is my monthly spend?"*, daily average, budget left, top category, today, this week, last entry, category spend) with an on/off **Voice replies** toggle in Settings.
- **Step-by-Step Phone & Laptop Mic Help:** Shows tailored troubleshooting tabs for **Phone** and **Laptop** (plus quick Turn on sound/voice replies button) whenever mic access is blocked, muted, or unavailable.
- **Search Overhaul:** Larger active search bar, built-in voice mic inside Search, Google-style dropdown suggestions directly attached below Search, hides bottom VoiceDock while typing.
- **Past-Month Summary Redesign:** Tappable `Oct 2026` label jumps back to current month; **Back to this month** sits cleanly beside **Budget left**; tapping the budget amount opens Settings straight on Monthly Budget.
- **Polish & Reliability:** Reliable swipe-down on Settings, Enter/Done on Monthly Budget, compact Language dropdown, smooth `500ms` theme morph with inline confirmation notice, direct Feedback send to `pdygsp@gmail.com` (no Gmail redirect, honeypot + math CAPTCHA + 30s cooldown), 5s Undo for both Delete & Edit, minimal Settings helper text, and calm `"Categories updated"` Personalize toast.
