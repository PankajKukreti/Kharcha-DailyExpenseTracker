# Kharcha: My Expense Tracker

## 👉 [**OPEN THE LIVE APP: https://kharchatracker.pages.dev/**](https://kharchatracker.pages.dev/)

**100% Free · No Login Required · Works Offline · Works on Phone & Laptop**

Simple voice-first daily expense tracker. Speak or tap an expense (*"Tea 20"*), see your monthly total and budget left, and export anytime to a sheet. Zero ads, zero tracking, zero paid AI APIs.

---

## Latest Version: **v11.1**

### What's New in **v11.1** (Reliability & Mobile Fixes)
- **Better Google Sign-in on phone apps:** Stopped the popup-to-redirect flicker loop, showed clear error messages right inside Settings, and added **`Try full-page sign-in`** plus **`Copy link for browser`** (with **`Copied!`** confirmation).
- **Simpler 1-step Mic Help:** Removed long text walls. Browser shows a bouncing **`Tap here ↑`** arrow pointing straight to the address bar icon (**`Tap icon → Mic → Allow`**). Installed apps skip straight to the clean device Settings path.
- **Auto-start after allowing mic:** In Chrome, the moment you switch **Microphone → Allow**, the help popup closes itself and starts listening automatically.
- **Easy updates for older versions:** Auto-cleans old cached app files, checks for updates on open, and adds a **`Check for update`** link in Settings (never deletes your saved expenses).
- **Safer phone ↔ laptop sync:** Deleting your last expense on laptop now removes it on phone too. Payment mode edits (`Cash` ↔ `UPI/Online`) sync live. Offline cache never wipes real local data. Sync limit raised from 300 to 500 entries.
- **Older backups & files:** Automatically cleans up old stored entries and older JSON backups on load/restore so everything stays expense-only and sync-safe.
- **iPhone & mobile polish:** Fixed CSV/backup downloads on Safari, stopped Share from copying the link when you press Cancel, and cleaned up sign-out state safely.

### Previous Versions
- **v11.0:** Optional free Google Sign-in with live phone ↔ laptop sync (Merge or Use cloud only), local voice-to-voice replies & Q&A (*"What is my monthly spend?"*), Search bar with built-in voice mic & dropdown suggestions, past-month summary redesign (`Back to this month`), direct Feedback send, 5s Undo for both Delete and Edit, smooth theme morph, Privacy & FAQ modal.
- **v10.x:** 100% expense-only cleanup (removed income toggle/signs), smart emojis, comma-grouped currency inputs, unified Add/Edit sheet with big date card, ErrorBoundary auto-retry + 404 screen.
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
