# Kharcha: Daily Expense Tracker (v7)

Fast, global, offline-ready daily expense tracker built for 2–3 tap and voice entry. Zero paid AI APIs, zero login, and all data stays privately in your device's browser storage.

## GitHub Repo Description
`Kharcha — Fast offline-first daily expense tracker with voice input, smart repeat prices, monthly charts, and CSV export. Zero paid APIs.`

## Live URL Status
- Public live URL is **not yet deployed** (publishing through Google AI Studio requires Google Cloud billing on the current account).
- You can test immediately inside the preview or deploy the built `dist/` folder for free on static hosting (Netlify Drop, Cloudflare Pages, or GitHub Pages).

## Features (v7)
- **4 fixed thumb-zone categories:** Household, Shopping, Utility, Extra (subtle category colours on front icons, emoji inside subcategory tiles).
- **Smart bottom sheet:** Most-used & time-aware item comes first; real repeat past prices appear next to the last rate (`From your last rate`), with dynamic starter defaults before first save.
- **Global currency neutral:** Plain numbers by default (`28`, `56`, `30`) with an optional currency picker in `••• → App` (`None · $ · € · £ · ₹ · ¥ · AED`).
- **Continuous voice & type bar:** Multi-item local parsing (`"milk 28 ride 40"`, `"28 milk"`, `"mango 50"`), phone-locale speech recognition (`navigator.language`), **Stop** button while listening, word-by-word reveal, and a **~2-second review pause** before saving.
- **Auto-learning unknown items:** Pick a category once for a new item and Kharcha remembers it permanently.
- **History & editing:** Month switcher (swipe left/right), 4-category bar chart, daily spending bars, `By item` / `All entries` toggle, visible pencil edit icons, date + time display, tap to edit/delete (with 3.5s auto-reset `Confirm`), and **Export CSV** using local `YYYY-MM-DD` dates.
- **PWA & Reliability:** Custom Royal Blue 3D universal icon, offline precaching, non-intrusive update prompt (never auto-reloads mid-entry), `ErrorBoundary` recovery screen, spam-protected Feedback tab (honeypot, 8s cooldown, length cap, shows `"Feedback entered"` with no saving yet), collapsible FAQ + `FAQPage` JSON-LD, and full `Esc` keyboard support.

## Non-Coder Upload & Free Deployment Steps
1. Run `npm install` and `npm run build` to create the production `dist/` folder (or download the project zip from AI Studio).
2. **To host free without a billing card:**
   - Open [Netlify Drop](https://app.netlify.com/drop) or create a GitHub repository and enable **GitHub Pages** serving the `dist/` output.
   - Drag and drop the `dist/` folder onto Netlify Drop.
   - Copy the generated `https://...` link and open it directly in **Chrome on your Pixel 8**.
3. **To install the app icon on Pixel 8:**
   - Open that `https://...` link in Chrome → tap **`⋮` → `Install app`** (or **`Add to Home screen`**).
   - Allow **Microphone** when prompted (or in Chrome `lock/tune icon → Permissions → Microphone → Allow`).
4. **When updating GitHub `docs/assets/`:**
   - Replace old bundled assets inside `docs/assets/` so only the newest `index-*.js` and `index-*.css` remain after each build.

## Local Development
```bash
npm install
npm run dev
npm run lint
npm run build
```
