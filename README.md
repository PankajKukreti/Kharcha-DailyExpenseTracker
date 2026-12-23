# Kharcha: My Expense Tracker

## 👉 [**OPEN THE LIVE APP: https://kharchatracker.pages.dev/**](https://kharchatracker.pages.dev/)

**100% Free · No Login Required · Works Offline · Works on Phone & Laptop**

Simple voice-first daily expense tracker. Speak or tap an expense (*"Tea 20"*), see your monthly total and budget left, and export anytime to a sheet. Zero ads, zero tracking, zero paid AI APIs.

---

## Latest Version: **v11.3**

### What's New in **v11.3** (Zero-Loss Sync, Safety Snapshots & Smart Parsing)
- **Zero-loss backup restore & live upload status:** Restoring, merging, or replacing a backup while signed in now automatically uploads to Google Cloud with a live **`Syncing X/Y entries to Google…`** banner — you can keep adding new entries safely while it uploads.
- **One button = one clear job:** **Merge** strictly adds (never deletes), **Replace** replaces both local & cloud, **Clear this device** wipes only this device and signs out (keeps Google Cloud safe), and **Delete cloud copy** wipes only Google Cloud in full batches.
- **Automatic last-3 safety snapshots:** Before any Restore, Replace, Clear, or Sign-out, Kharcha keeps a private local safety snapshot so you can recover from Settings with one tap.
- **Pending-write protection & Undo re-upload:** Brand-new entries, edits, reminders, and **Undo Delete** stay protected from being wiped by live sync while uploading, and automatically retry when internet returns.
- **Unique backup filenames:** Downloads now include date and time (e.g., `23-Dec-2026_14-35_Kharcha-Expense-Backup.csv`) so downloading twice never asks to replace the file.
- **Exact categories preserved on sign-in:** Custom quick items now sync to Google Cloud alongside selected categories, and the sign-in choice modal includes **`Import backup file & merge`**.
- **Smart 3-month date window & Reminders Back fix:** Saying *"12th December add 500"* on Dec 23 logs a **past expense** (not next year's reminder). Editing a reminder now returns to the **Reminders list**, not the homepage.
- **Unit-price helper (`"each"`):** Saying *"3 Kinder Joy 50 each"* calculates **₹150** automatically; saying *"Kinder Joy 50 each"* pops up a quick **`How many?`** picker (`1 / 2 / 3 / 4` or custom).
- **Clearer Search empty state:** Shows **`0 of X entries match "UPI"`** with **`Clear search`** so you always know your saved entries are safe.

### Previous Versions
- **v11.2:** Future & monthly reminders (`OK, add` / `Change` + optional `Save as new usual amount` / `Tomorrow` / `Skip`), quiet `Reminders` sheet in Settings with free Google Calendar link, subtle `vs last month` comparison line.
- **v11.1:** Better Google Sign-in on installed phone apps (`Try full-page sign-in`, `Copy link for browser`), 1-step visual Mic Help with `Tap here ↑` arrow and auto-listen on allow, `Check for update` link, `meta.fromCache` delete sync fix, `paymentMode` live sync, limit raised 300 → 500, iOS Safari download fix.
- **v11.0:** Optional free Google Sign-in with live phone ↔ laptop sync, local voice-to-voice replies & Q&A, Search bar with built-in voice mic & dropdown suggestions, past-month summary redesign, direct Feedback send, 5s Undo for both Delete and Edit, smooth theme morph, Privacy & FAQ modal.
- **v9:** Offline-first PWA install, Gboard-style voice button, quick 1x/2x/3x repeat amounts, CSV sheet export & backup/restore, multi-language support (English, Hindi, Punjabi).

---

## Common Problems & Simple Solutions

| Problem | Simple Fix |
| --- | --- |
| **Mic is off / flashing** | Tap the icon in the address bar (**`Tap here ↑`**) → **Mic** → **Allow**. It starts listening automatically in Chrome. |
| **No sound when Kharcha replies** | Turn up phone media volume and tap **Turn on** in the Mic Help bar (or toggle **Voice replies** in Settings). |
| **Sign-in flashes inside installed phone app** | Tap **`Try full-page sign-in`** inside Settings, or tap **`Copy link for browser`** and sign in inside Chrome/Safari. |
| **Sign-in fails inside WhatsApp / Instagram** | In-app browsers block Google sign-in. Tap **`Copy link for browser`** and open `https://kharchatracker.pages.dev/` in Chrome or Safari. |
| **Phone still shows an old version** | Open **Settings** → scroll to the bottom → tap **`Check for update`** (your saved expenses stay safe). |
| **Want to move data without login** | Open **Settings** → **Save as sheet** (`.csv`) or backup, then **Restore backup** on your other device. |

---

## Honest Limitations (Browser Rules)

- **Cannot open phone Settings directly:** Chrome and Safari block websites from opening Settings pages for security.
- **Voice input needs Chrome or Safari:** Some smaller browsers and in-app browsers do not support speech recognition.
- **Installed web app pop-ups:** Android/iOS home-screen apps sometimes restrict Google sign-in pop-ups (use **`Try full-page sign-in`** or open in Chrome).
- **Offline voice recognition:** Adding expenses manually works offline anytime; browser voice recognition needs internet on most phones.
- **Free cloud sync cap:** Optional sync loads up to **500** latest expenses per account to stay fast and 100% free (all older items remain exportable to CSV/backup).

---

## Privacy & Free Forever

- **No login required:** Use Kharcha privately on your device right away — everything stays in your browser's local storage.
- **Optional Google Sign-in:** Only needed if you want automatic phone ↔ laptop sync. Each account's data is strictly private and isolated by Firebase security rules.
- **Zero billing & zero paid APIs:** Hosted free on Cloudflare Pages with Firebase free tier. No ads, no trackers, no chatbots, and no private keys in the code.
- **Delete anytime:** **Clear all data** wipes your device; **Delete cloud copy** wipes your Google-synced copy.

---

## Run Locally (Optional)

```bash
npm install
npm run dev
npm run lint
npm run build
```

Built with React, TypeScript, Vite, Tailwind CSS, `vite-plugin-pwa`, and optional Firebase Spark sync.
