# ApnaParivar: Family Tree Maker

> ## **LIVE WORKING LINK (Click Here)**
> # **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**

**Current Version:** `v10.2 · 22 Dec 2026`  
**Made by:** Pankaj Kukreti ([GitHub Profile](https://github.com/PankajKukreti/))  
**Cost:** **100% Free** (no ads, no paid APIs, no tracking)

---

### GitHub Repo Description *(paste into GitHub → About → Description)*
> **Free interactive family tree maker for phone and laptop. Build big families easily, search with s/o or h/o hints, back up privately in Google Sheets, share password-locked view-only links, import from Excel, and download watermarked A4 PDFs.**

### GitHub Repo Website *(paste into GitHub → About → Website)*
> **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**

---

## What ApnaParivar Does (Simple Summary)

- **Easy on Laptop & Phone:** Full-screen interactive tree on laptop (`>= 768px`) and a clean vertical scrolling family list on phone (`< 768px`). Same features on both.
- **Always Readable Text (`100%` Baseline Zoom):** Big or small trees open automatically at a comfortable, easy-to-read text size showing 3–4+ boxes clearly — shown as **`100%`** on your screen. Click **`100%`** anytime to zoom out to the whole tree.
- **Smart Search (No Surprises):** Searching highlights the person and zooms straight to them without opening their profile drawer. Profiles open only when you click the card. Duplicate names show short hints like **`s/o`** / **`d/o`** / **`h/o`** / **`w/o`**.
- **Two Card Views:** Switch anytime between **With photos** and **Names only** (great for large 60+ person families).
- **Private Google Sheets Backup & Auto-Find:** Sign in with your own Google account and ApnaParivar checks your Google Drive for saved family trees right away, offering a 1-tap option to load your tree or stay on the demo. Login tokens stay in memory only.
- **Password-Locked View-Only Share Links:** Create a private `?family=` link locked with your password before saving online. Viewers can search, view, and send comments, and need a separate download password if enabled.
- **Protected A4 PDF Download:** Preview shows low-resolution protected pages (no right-click or save-image bypass). Clicking **Download PDF** creates a sharp A4 landscape PDF with watermark, QR code, and optional password lock.
- **Excel / CSV Import:** Upload an entire family at once with duplicate-name protection (`No.` column supported and separate `"Not Known"` placeholders).
- **Simple Male / Female Symbols (`♂` / `♀`):** Cards show clean, subtle `♂` and `♀` line symbols (not cartoon emojis) beside known names so families are easy to scan at any age. **Standard note:** Right now, ApnaParivar only includes **Male** and **Female** options by default; if you want extra options, feel free to copy this project and customize it for your needs.
- **English & Hindi:** Switch language anytime inside the **`☰` Menu**.
- **Safe Offline App (PWA):** Works offline and shows a clean **Check for update** option next to the version number in the **`☰` Menu**.

---

## Privacy & Safety

- **No secret keys in code:** Zero Gemini/LLM calls, zero paid backends, zero private credentials.
- **Demo data only in this repo:** The built-in 24-person example family uses fictional names and generated portraits. Real family data stays only on your device or inside your own private Google Sheet.
- **Do NOT upload these to GitHub:**
  - `firebase-applet-config.json`
  - `public/assets/aistudio/`
  - `node_modules/`
  - `.env`

---

## How to Run Locally or Update GitHub

### Run on your computer
```bash
npm install
npm run dev
```

### Build production files
```bash
npm run build
```

### Publishing on GitHub Pages
1. Open this repo: **[https://github.com/PankajKukreti/ApnaParivar-Family-Tree-Maker](https://github.com/PankajKukreti/ApnaParivar-Family-Tree-Maker)**
2. Keep **Settings → Pages → Source** set to **GitHub Actions**.
3. For Google Sign-In on the live site, add your `VITE_FIREBASE_*` keys under **Settings → Secrets and variables → Actions**, and add **`pankajkukreti.github.io`** under **Firebase Console → Authentication → Settings → Authorized domains**.
4. After each push, wait ~1–2 minutes and open:
   **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**
5. Confirm the bottom of the **`☰` Menu** shows **`v10.2 · 22 Dec 2026`**.

---

## Guide for Humans & AI Tools

| File | What it is for |
| --- | --- |
| **`README.md`** | Quick overview, the one live link, and setup steps |
| **`RULES.md`** | All product & coding rules to follow before changing code |
| **`PROJECT_HANDOFF.md`** | File map and short update history |
| **`DESIGN.md`** | Colors, spacing, fonts, and desktop/mobile layout rules |
