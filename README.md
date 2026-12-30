# Kharcha: My Expense Tracker

## 👉 [**OPEN THE LIVE APP: https://kharchatracker.pages.dev/**](https://kharchatracker.pages.dev/)

**100% Free · No Login Required · Works Offline · Works on Phone & Laptop**

Simple, calm, voice-first daily expense tracker. Speak or tap an expense (*"Tea 20"*), track your monthly budget and category totals, set recurring bill reminders, search expenses/reminders/settings, and export anytime to CSV or backup. Zero ads, zero tracking, zero paid AI APIs.

---

## Latest Version: **v11.7.7**

### What's New in **v11.7.7** (Zero-Jump Fixed Grids, Distinct Search Hierarchy, Compact Layout & 2–3 Click Pagination)
- **Zero-jump fixed-order grids:** Both **Personalize** (`2×5` grid with inline count) and **Add/Edit Category** (`3×3` grid with `Bills` short label and `Other` top-right) highlight **in place** — nothing swaps, teleports, or clips on tap.
- **Clear Search separation:** **`More in <Category>`** renders in its own **dashed, dimmed card** showing the count (`12 more · not in total`), while direct matches highlight matching words in the note and category label.
- **2–3 clicks max, zero scroll jump:** One clean expand button steps progressively (`Show 12 more` → `Show all 10 more`, max 3 clicks even on long months) with zero-jump scroll preservation and a subtle **`↑ Top`** pill once scrolled far down.
- **Compact low-scroll UI (`v11.7.6`):** Summary count/total sits inline beside the first date header (`DEC 20`), idle voice dock collapses its empty spacer, Hero Details uses single-line `Today` / `Budget left`, Due Reminders put `Add` on row 1, Add/Edit puts `Repeat` inline, and Reminders shows an inline count.

### Recent Highlights
- **v11.7.5:** Built-in dark calendar **`DatePickerSheet`**, word-start Search (`expenses → reminders → settings`), honest month-matched totals & empty states, Mon–Sun **This Week**, full-area horizontal swipe, direct **VoiceConfirmSheet** pickers, **Investments** & **Kids & Family** presets, and below-input hints/quick prices.
- **v11.7.4:** Unified **`SheetShell`** across all modals with background scroll lock and pinned footer CTAs; replaced every raw `<select>` with dark **`OptionPickerSheet`**; added Monthly Budget **On/Off** toggle, calm **Check for update** overlay, native phone numeric keyboard in Add/Edit, household cleaning words, and ranked Settings layout.
- **v11.7.3:** Split Search (**direct matches** + **More in \<Category\>**), short-query word-start guard, **Ask when unsure** toggle in Settings, neutral shortcut chips, and backdated midday timestamps.
- **v11.7.2:** Persistent offline sync queue, adaptive low-power motion, smart **Mic Help** guidance, and calmer home screen.
- **v11.7.1:** Dynamic `@theme` type scale (respects phone DPI/font size), 3-level ink contrast, exact-day headers (`TODAY`, `YESTERDAY`, `DEC 20`), shared **`ToastBanner`**, and **Household** category naming.
- **v11.7.0:** Unified design tokens, tap/hover budget `% used · % left`, and revamped Add/Edit + Settings sheets.
- **v11.6.x:** Desktop split-scroll layout, exact entry timestamps, day/time search (`milk 24 dec`, `milk 5pm`), **Add again today**, and **Version History** sheet.
- **v11.5.0:** Indian household/food/brand emojis, multi-word & year search (`cylinder 2025`), recurring reminders (`1 mo`, `3 mo`, `6 mo`, `1 yr`), and quiet next-month estimate.
- **v11.4.x:** On-device smart CSV importer, real-data-only search suggestions, spoken-year guard, and month card swipe skipping empty months.
- **v11.3:** Zero-loss sync, pending-write protection, last-3 local safety snapshots, unique backup filenames, and unit-price `"each"` parser (*"3 Kinder Joy 50 each"*).
- **v11.2 – v11.0:** Optional free Google Sign-in & live sync, recurring reminders with Google Calendar link, voice replies & local Q&A, 5s Undo (Delete & Edit), English/Hindi/Punjabi, and Privacy & FAQ.

---

## Common Problems & Simple Solutions

| Problem | Simple Fix |
| --- | --- |
| **Mic is off / flashing** | Tap the icon in the address bar (**`Tap here ↑`**) → **Mic** → **Allow**. It starts listening automatically in Chrome. |
| **No sound when Kharcha replies** | Turn up phone media volume and check **Voice replies** inside **Settings → Voice & sound**. |
| **Sign-in flashes inside installed phone app** | Tap **`Try full-page sign-in`** inside Settings, or tap **`Copy link for browser`** and sign in inside Chrome/Safari. |
| **Sign-in fails inside WhatsApp / Instagram** | In-app browsers block Google sign-in. Tap **`Copy link for browser`** and open `https://kharchatracker.pages.dev/` in Chrome or Safari. |
| **Phone still shows an old version** | Open **Settings** → tap **`Check for update`** (your saved expenses stay safe). |
| **Want to move data without login** | Open **Settings** → **Data & backup** → **Save as sheet** (`.csv`) or backup, then **Restore backup** on your other device. |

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
- **Optional Google Sign-in:** Only needed for automatic phone ↔ laptop sync. Each account's data is strictly private and isolated by Firebase security rules.
- **Zero billing & zero paid APIs:** Hosted free on Cloudflare Pages with Firebase free tier. No ads, no trackers, no chatbots, and no private keys in the code.
- **Delete anytime:** **Clear this device** wipes your device; **Delete cloud copy** wipes your Google-synced copy.

---

## Run Locally (Optional)

```bash
npm install
npm test
npm run lint
npm run build
```

Built with React 19, TypeScript, Vite, Tailwind CSS v4, `vite-plugin-pwa`, and optional Firebase Spark sync.
