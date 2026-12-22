# PROJECT_HANDOFF.md — Kharcha: Daily Expense Tracker (v10.9)

## Current State (`v10.9`)
- **App Name:** `Kharcha: Daily Expense Tracker` (short name: `Kharcha` / `खर्चा` / `ਖ਼ਰਚਾ`).
- **Live URL:** `https://kharcha-dailyexpensetracker.hi-0ac.workers.dev` (Cloudflare Workers free tier, auto-deployed from `PankajKukreti/Kharcha-DailyExpenseTracker`).
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa`.
- **Storage key:** `kharcha_voice_v10` (offline `localStorage`, zero paid APIs).
- **Version line:** `Version 10.9 · Updated Dec 21, 2026` at the bottom of **Settings**.
- **What's New in `v10.9`:**
  - **Unified Add & Edit Screen:** Same layout and field order whether adding manually or editing (Note → Amount + Backspace + `C / 0 / 00` → Category → Date → Save/Update).
  - **Single Summary Card:** Mobile **`Details` / `Hide details`** toggle sits cleanly inside the spending summary card (no two stacked boxes).
  - **Stronger Search:** Higher contrast, clear **`×`** button, focus-only quick chips (**`UPI` · `Cash` · `Over 500` · `Yesterday`**), inline filtered total (`3 entries · ₹1,497`), and 1-tap **`Show all`** on empty results.
  - **Max 10 Pills + Swipe Filters:** Strictly capped at **10 pills total** (**All · Today · This Week** + up to **7** category/item pills), keeping multi-pill OR select, **`Clear`**, and **`×`** remove, plus **left/right swipe** on the expense list to switch views.
  - **3-Option Language Switcher:** **English · हिन्दी · ਪੰਜਾਬੀ** in Settings (`src/lib/i18n.ts`), switching both UI copy and voice recognition (`en-IN` / `hi-IN` / `pa-IN`).
  - **Voice Brand Fixes:** Normalizes split/misheard OTT & subscription names (`"net felix"` → **Netflix**, `"spot ify"` → **Spotify**, `"you tube music"` → **YouTube Music**, `"hot star"` → **Hotstar**, `"jio cinema"` → **JioCinema**, `"i cloud"` → **iCloud**, `"google one"` → **Google One**).
  - **Reorganized Settings & Plain Copy:** Everyday items first (**Monthly budget** prominent card, **Download your data**, **Restore backup**), one-time items smaller below (**Language**, compact **Currency**, **Theme**), **Install on phone** hidden once installed, tiny **Version** at bottom.
  - **Never-Freeze Recovery, 404 & Offline Notice:** `ErrorBoundary.tsx` auto-retries **2 times** before showing **“We're working on it — don't worry”** (**Try again** / **Go home**). Wrong routes show a clean **404 Page not found** screen. Quiet offline notice appears **only** when internet drops.

## v10.9 Verification Checklist (Phone)
- Open **Settings** → verify **Monthly budget**, **Download your data**, and **Restore backup** appear first, **Currency** is compact, **Version 10.9** is tiny at the bottom, and **Install on phone** hides if already installed.
- Test **Language**: switch to **हिन्दी** or **ਪੰਜਾਬੀ** → verify UI labels update and voice mic listens in Hindi/Punjabi.
- Tap **Keyboard (+)** vs tap an existing row → confirm **Add** and **Edit** now share the exact same layout.
- Check mobile summary → confirm **`Details` / `Hide details`** lives inside the single spending card.
- Tap **Search** → verify stronger contrast, focus-only quick chips (**UPI / Cash / Over 500 / Yesterday**), filtered total line, and 1-tap **`Show all`** on empty results.
- Swipe left/right across the expense list → switches filter views cleanly without breaking vertical scrolling.
- Verify horizontal pill row never exceeds **10 pills total**.
- Speak `"net felix 499"` → saves cleanly as **Netflix** under **Subscriptions**.

## Next Up: `v11` (Optional Free Google Sign-in + Single Google Sheet Backup)
- Free Firebase Spark (Auth + Firestore) + optional Google Sheets OAuth (single sheet tracked by Sheet ID, auto-create if missing, calm prompt if deleted/revoked).
- Per-user data privacy, profile picture, **Sign out** at bottom of Settings (wipes local view cleanly on sign-out, auto-loads on sign-in), first-time Merge/Replace prompt, **Privacy** page + **FAQ**, and old CSV/JSON backup audit before coding.
