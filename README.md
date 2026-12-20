# README.md — Kharcha: Daily Expense Tracker (v9)

Fast, global, offline-ready daily expense tracker built for 2–3 tap and voice entry. Zero paid AI APIs, zero login, and all data stays privately in your device's browser storage.

## GitHub Repo Description
`Kharcha — Fast offline-first daily expense tracker with Gboard-style voice input, live suggestions, auto-expanding phrase box, 1x/2x/3x quick amounts, Undo, monthly charts, and sheet export. Zero paid APIs.`

## Live URL Status
- **Live URL (Cloudflare Workers free tier, no billing):** `https://kharcha-dailyexpensetracker.hi-0ac.workers.dev`
- GitHub repo: `PankajKukreti/Kharcha-DailyExpenseTracker` (auto-deploys on push to `main`).
- Future clean link option (deferred until testing completes): `kharcha.beatthemehta.in`.

## Features (v9)
- **Single smooth opening screen (fresh open only):** Smooth full-width midnight-blue bottom edge gradient (zero circular spotlight patch, zero duplicate logo/name), centered **Kharcha** icon + name, slim progress bar, and ordered skeleton placeholders fading smoothly into the home screen (~1.6s). Includes tap-to-skip and fail-open safety timers so you can never get stuck.
- **Never-stuck recovery:** `ErrorBoundary` displays a plain **"Something went wrong"** card with **Go back** and **Reload app** buttons while keeping saved data safe.
- **Auto-expanding phrase box + long-list safety:** The `Item` field stays compact on 1 line normally and grows smoothly up to 4 lines when speaking or typing longer phrases so words never scroll off-screen. Overly long/noisy voice lists (`> 12` words, `> 3` items, or `> 3` numbers) stay in the box for editing with a gentle tip (`Try 1–2 items at a time for best results.`).
- **Balanced 1-word starter buttons (supports 2+ word custom names):** Equal-height aligned tiles lock icons at the top and handle custom 2-word names like `Car Service` cleanly (gentle tip when > 3 words).
- **Cross-category duplicate protection:** Adding an item that already exists in another category (such as `Recharge` or `chai`) automatically jumps to that category and highlights it.
- **One unified status slot:** Suggestions, listening status, 2-second preview countdown (`Adding Tea 10 for Yesterday… [Cancel]`), typo warning (`Change` / `Yes, save`), and `Saved` + `Undo` share one calm position.
- **Gboard-style voice button & faster auto-stop:** Pulsing blue ring and locale badge (`EN`) while listening. Stops automatically `1.5s` after you finish speaking (`3.5s` initial silence). Strips filler words and `@` shorthand (`milk @10` → `Milk 10`), and maps `gas` to `Fuel` when currency is `$`.
- **Live Google-search-style suggestions:** Typing 1+ letter in the `Item` box shows matching item chips; tap any chip to fill `Item` and jump straight to the `0–9` amount keypad.
- **Plain everyday wording:** `Export sheet`, `Save backup` / `Load backup`, `Practice data` / `Try sample data`, plain-English FAQ, `"Thank you for making Kharcha better!"`, safe PWA updates, and full `Esc` keyboard control.

## Non-Coder Upload & Free Deployment Steps
1. Export or download your updated files from AI Studio (skipping `node_modules`, `dist`, `dev-dist`, `.aistudio`, and `public/assets/aistudio/`).
2. **Privacy cleanup:** Exclude/delete `public/assets/aistudio/` before pushing so uploaded screenshots never go public on GitHub.
3. Push to **`PankajKukreti/Kharcha-DailyExpenseTracker`** (`main` branch). Cloudflare Workers auto-builds (`bun run build`) and deploys (`npx wrangler deploy --assets=dist --name=kharcha-dailyexpensetracker --compatibility-date=2025-01-01`).
4. **Refresh on Pixel 8:** Open `https://kharcha-dailyexpensetracker.hi-0ac.workers.dev` in Chrome → accept the update banner (or reopen the installed app).

## Local Development
```bash
npm install
npm run dev
npm run lint
npm run build
```
