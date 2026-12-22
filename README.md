# Kharcha: My Expense Tracker

## 👉 [**OPEN THE LIVE APP: https://kharchatracker.pages.dev/**](https://kharchatracker.pages.dev/)

**100% Free · No Login Required · Works Offline · Works on Phone & Laptop**

Simple voice-first daily expense tracker. Speak or tap an expense (*"Tea 20"*), see your monthly total and budget left, and export anytime to a sheet. Zero ads, zero tracking, zero paid AI APIs.

---

## Latest Version: **v11.2**

### What's New in **v11.2** (Minimal Reminders & Calm Comparison)
- **Future & monthly reminders:** Say or enter a future date (*"Rent 15,000 on 1 Jan 2027"*) or a monthly payment (*"Netflix 649 every month"*). Kharcha saves it as a quiet reminder instead of adding it to today's spend.
- **One-tap confirmation when due:** When a reminder is due, one clean card asks if you want to add it with **`OK, add ₹X`**, **`Change`** (with an optional **`Save as new usual amount`** checkbox for monthly items), **`Tomorrow`**, or **`Skip`**.
- **Quiet Reminders manager in Settings:** View, edit, pause/resume, delete, or tap **Calendar** to add a free Google Calendar alert for any reminder.
- **Safe across phone & laptop:** Reminders sync live when signed in and use a deterministic entry ID so confirming on both devices never double-adds.
- **Subtle month comparison:** One muted line under your monthly total shows how this month compares to last month (e.g., *₹1,200 less than last month*) only when both months have spending.

### Previous Versions
- **v11.1:** Better Google Sign-in on installed phone apps (`Try full-page sign-in`, `Copy link for browser`), 1-step visual Mic Help with `Tap here ↑` arrow and auto-listen on allow, `Check for update` link, `meta.fromCache` delete sync fix, `paymentMode` live sync, limit raised 300 → 500, iOS Safari download fix.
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
