# PROJECT_HANDOFF.md — ApnaParivar: Family Tree Maker

> ## **LIVE WORKING LINK**
> # **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**

- **Current Version:** `v10.2 · 22 Dec 2026`
- **Creator:** Pankaj Kukreti (`https://github.com/PankajKukreti/`)
- **Repository:** `https://github.com/PankajKukreti/ApnaParivar-Family-Tree-Maker`
- **Stack:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `lucide-react` + Firebase (Google Sign-In + encrypted Firestore share links) + `jspdf` + `pdfjs-dist` + `qrcode`.
- **Cost & Safety:** 100% free tier. Zero paid APIs, zero Gemini/LLM calls, zero hardcoded secrets. Only fictional demo data (`24` people + `24` generated portraits) is stored in the public repo.

---

## Simple File Map

### Core Data & Helpers (`src/utils/`)
- `lineage.ts` — Generations, branch colors, compact/full card sizing (`setCompactCards`), wrapped rows for big families, selection highlighting, **`getSearchRelationHint`** (`s/o`, `d/o`, `h/o`, `w/o`).
- `csvImport.ts` — Excel/CSV parser with `No.` + `First Spouse (if married twice)` columns, duplicate warnings, and separate `"Not Known"` placeholders (never merged).
- `relationships.ts` — Plain-English relationship finder & birthdays/dates.
- `storage.ts` — Browser auto-save (`family_tree_v1_*`), image compression, JSON backup export (delayed URL revoke), `clearPrivateStorageKeys()`.
- `googleAuth.ts` — Client-side Google Sign-In, in-memory-only access token (`drive.file` + `spreadsheets`), redirect fallback + hostname-aware error messages.
- `googleSheets.ts` — Multi-tab **`ApnaParivar Family Trees`** workbook sync, `peekTabLastUpdated()`, `clearSavedSheetLink()`.
- `shareCrypto.ts` & `shareStore.ts` — AES-256-GCM password lock (PBKDF2 210k) and Firestore storage for private `?family=` links, comments, and copy requests.
- `pdfExport.ts` — Shared A4 landscape PDF generator (watermark, QR code in every footer + promo last page, optional password lock with print allowed).
- `pngExport.ts` — High-resolution PNG chart helper.
- `i18n.ts` — Offline **English | हिन्दी** strings and click-only feedback email helper.

### Main Screens & Components (`src/components/`)
- `src/App.tsx` — App shell (`APP_VERSION = 'v10.2 · 22 Dec 2026'`), desktop/mobile routing, search dropdown, `desktopProfileOpen` guard, `treeResetKey`, auto-check Drive prompt on Sign-In, undo/redo, safe sign-out cleanup.
- `TreeCanvas.tsx` — Desktop interactive dot-grid canvas, **text-readability `100%` baseline zoom**, 2-pass SVG connector layering, top title bar clearance, bottom-right `With photos | Names only` toggle, Edit Mode `Chart prepared for` box.
- `MemberCard.tsx` — Normal photo card and compact names-only chip.
- `MobileTreeView.tsx` — Vertical scrolling Family Thread view for phones (`< 768px`), edge-swipe to open Menu, generation chips, `My line / Everyone` switch.
- `MemberDrawer.tsx` — Desktop right-side drawer / mobile unified flush bottom sheet (`peek` & `full`), symmetric 2-column actions, Grandparents above Parents, swipeable photo lightbox.
- `MobileMenuDrawer.tsx` — Unified **`☰` Menu** for desktop, mobile, and view-only share links (floating rounded card on desktop, slide-out drawer on mobile).
- `GoogleSheetsModal.tsx` — Clean dropdown workbook selector, inline hostname-aware auth errors, redirect/copy-link fallbacks.
- `ShareLinkModal.tsx` — Owner setup for private view-only share links, comments inbox, and copy requests.
- `SharedTreeViewer.tsx` — Read-only viewer for `?family=` links (desktop & mobile parity, search-only highlight + `s/o` hints).
- `Modals.tsx` — All dialogs including **`PrintPreviewModal`** (low-res protected `<canvas>` previews + optional password box above **Download PDF**).
- `QuickStartModal.tsx`, `StarterTreeWizardModal.tsx`, `FamilyToolsModal.tsx`, `SpreadsheetImportModal.tsx`, `QuickAddFromSearchModal.tsx`, `GuidePage.tsx`, `PWAUpdateBanner.tsx` (manual **Check for update**), `ErrorBoundary.tsx`.

---

## Recent Release Summary

### `v10.2 · 22 Dec 2026` *(Current Live Target)*
- **Always-centered tree rule:** `TreeCanvas` clamps against actual visible card bounds and auto-recenters via `treeResetKey` on sign-out/reset, Drive load, imports, blank tree, starter tree, large tree-size jumps, and **Recenter**.
- **Auto-check Google Drive on Sign-In:** Calm checking overlay searches for existing `ApnaParivar Family Trees` tabs right after sign-in and prompts in plain English to load your tree or keep the demo.
- **Clear red Sign out button & roomy footer:** Soft-red danger **Sign out** button below **Share ApnaParivar**; 2-line credit/version + **Check for update** pill (never truncates); fixed false **Offline** message when online.
- **Gap-free `Add spouse` hover & simple `♂`/`♀` symbols:** Pointer bridge + `420ms` hide delay so quick-add never disappears while hovering; clean muted `♂`/`♀` symbols (no emojis) on desktop & mobile known names.
- **Hardened autofill blocking & cache bump:** Non-`"name"` search labels + `data-1p-ignore`/`data-bwignore`/`data-form-type="other"` across all 3 search bars; cache bumped to `apnaparivar-cache-v12`.

### `v10.1 · 22 Dec 2026`
- **Text-based `100%` zoom baseline:** Opening zoom adapts automatically to screen size and card mode so names read cleanly (~16px on screen) with 3–4+ boxes visible, displayed as **`100%`**. Clicking **`100%`** toggles between full-tree overview and reading size. Title/subtitle clears the top search bar.
- **Search highlights only:** Desktop, mobile, and shared links zoom/scroll to the person centered on screen **without** opening their profile drawer. Profiles open only when clicked. Focus jumps fire strictly once per search/click.
- **Short search hints (`s/o` / `d/o` / `h/o` / `w/o`):** Shown on every search dropdown row (highlighted green when duplicate names match).
- **Separate `"Not Known"` entries:** Spreadsheet import never merges unknown placeholders across branches.
- **Low-res protected PDF previews:** Preview uses shielded low-resolution `<canvas>` elements (`0.5x`, JPEG `0.42`, softly blurred) blocking right-click, open-in-new-tab, and Pinterest `Save` overlays. Full crisp PDF downloads only via **Download PDF**.

### `v10 · 22 Dec 2026`
- Synchronous `setCompactCards(namesOnly)` before layout, 2-pass SVG connectors (active green + halo on top), borderless couple tints, bottom-center contextual notices, safe Sign-out cleanup (`clearPrivateStorageKeys`), `beforeunload` warning only when unsaved, hostname-aware inline auth errors + PWA fallbacks, manual **Check for update**, swipe gestures across Menu/Mobile/Lightbox, symmetric 2-column action grids, Grandparents in Family Line.

### `v8 – v9 · 21 Dec 2026`
- Unified **`☰` Menu** everywhere, PDF QR code on every page footer, email-restricted + password-locked share links, desktop/mobile parity, `English | हिन्दी`, single flush mobile sheet, `My line` / `This is me`, A4 landscape PDF-only preview with optional open password + watermark.

### `v6 – v7 · 20 Dec 2026`
- Big-family layout (`60+` people / `5+` generations), `No.` & second-marriage CSV support, tuck-in spacing, real `pdf.js` preview, private AES-256-GCM share links (`firestore.rules`).

---

## Live Setup Checklist
- **Live URL:** `https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/`
- **GitHub Pages Source:** **GitHub Actions**
- **Firebase Authorized Domains:** Add `pankajkukreti.github.io`
- **Service Worker Cache:** `apnaparivar-cache-v12` (`public/sw.js`, excludes `/__/auth/`)
- **Never upload:** `firebase-applet-config.json`, `public/assets/aistudio/`, `.env`, `node_modules/`
