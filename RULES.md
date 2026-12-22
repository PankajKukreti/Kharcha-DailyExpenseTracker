# RULES.md — Simple Build & Product Rulebook (`ApnaParivar`)

> ## **LIVE WORKING LINK (Only Official URL)**
> # **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**
>
> **Current Version:** `v10.2 · 22 Dec 2026`  
> **GitHub Repo:** `https://github.com/PankajKukreti/ApnaParivar-Family-Tree-Maker`  
> **GitHub Description:** *Free interactive family tree maker for phone and laptop. Build big families easily, search with s/o or h/o hints, back up privately in Google Sheets, share password-locked view-only links, import from Excel, and download watermarked A4 PDFs.*

### Read First — 5 Simple Rules (For Humans & AI)
1. **Use only the one live link above.** Never write old `/apnaparivar/` URLs anywhere.
2. **Keep it simple & free.** Plain everyday English, no jargon, no ads, no paid APIs, no secret keys in code.
3. **Never break approved screens.** Change only what is asked; keep desktop and mobile parity.
4. **Always bump version & cache.** Update `APP_VERSION` in `src/App.tsx`, `CACHE_NAME` in `public/sw.js`, and list changed files for GitHub upload.
5. **Check live & build cleanly.** Run build + lint checks after every code edit.

---

## Core Engineering Rules

1. **Simple & No Unrequested Extras:** Choose the easiest reliable option that works. Do not add unrequested icons, decorative clutter, or chatbots.
2. **Readable in 10 Seconds:** Clean plain-language English everywhere (no technical jargon like `JSON`, `localStorage`, `Master`, `Guest` in visible UI).
3. **Zero Repeated Controls:** Never duplicate status labels or buttons across the screen. Single top-right **Edit Mode (Pencil)** ↔ **Done Editing (Check)** toggle; top-left shows `ApnaParivar | <Family> Family Tree · N people` (or selected person). The people count appears **once** only.
4. **Smooth, Accessible Motion:** Respect `prefers-reduced-motion`; comfortable mobile tap targets (`>= 44px`); clear keyboard focus rings; `Tab` / `Enter` / `Esc` / `Ctrl+Z` / `Ctrl+Y` support disabled while typing.
5. **Zero Paid APIs & Zero Secret Leaks:**
   - **Never** add private API keys, service secrets, webhooks, or paid LLM API calls.
   - Keep only fictional example data in the public repository.
   - Keep Google OAuth access tokens **strictly in memory** (never persisted to `localStorage` or `sessionStorage`).
6. **Reversible Destructive Actions & Safe Persistence:**
   - Keep internal `STORAGE_KEYS` (`family_tree_v1_*`) stable so existing saved browser trees never break.
   - Always support **Undo** when clearing, importing, creating a starter tree, or deleting a person.
   - Confirm before overwriting backups or replacing the tree.
7. **Safe PWA Updates & Clean Assets:** Never auto-reload mid-edit; clean stale hashed bundles when copying builds into `docs/assets/`.

---

## Product Decisions (`ApnaParivar`)

- **Brand & Maker Credit:** `ApnaParivar: Family Tree Maker` — clean wordmark only (no unrequested tree icon beside the logo). Made by **Pankaj Kukreti** (`https://github.com/PankajKukreti/`).
- **Desktop vs. Mobile Separation:**
  - **Desktop (`>= 768px`):** Full-screen dot-grid canvas (`TreeCanvas`), floating pills, bottom tool dock, side drawer (`MemberDrawer`), and the **3-step Starter Tree Wizard** (`StarterTreeWizardModal`).
  - **Mobile (`< 768px`):** Dedicated vertical **Family Thread** feed (`MobileTreeView`) with horizontal generation chips, indented connector lines, spouse quote-cards, bottom-sheet profile drawer, and thumb-friendly Edit Mode pills.
- **Onboarding Flow:**
  - First-time visitors see the **3-screen photo-illustrated Quick Start** (`QuickStartModal`) one concise step at a time.
  - **Skip / Explore / ×** smoothly glides the card into the top-right **Settings** button so users immediately see where it lives.
  - **Add Family** fades out cleanly (no glide to Settings) and opens the desktop **3-step Starter Tree Wizard** (starting with 2–3 starter generations; users can add unlimited generations afterward).
- **Dummy Sample Data Only:** `SAMPLE_FAMILY_DATA` includes 24 fictional family members with 24 unique locally bundled generated portraits in `src/assets/images/`.
- **Exports & Backup:**
  - One top **Download / Print** button (desktop and mobile) always opens the preview (`PrintPreviewModal`) with **A4 / A3**, **Download PDF**, **Save as image** and **Print** inside. No separate Download and Print buttons.
  - Editable JSON backup sits cleanly under **Settings → Save Backup Copy** with inline confirmation.
  - Real private cloud sync uses **Google Sign-In + user-owned Google Sheets** (`ApnaParivar Family Trees` multi-tab workbook, least-privilege `drive.file` + `spreadsheets` scopes).
- **Discovery & Family Utilities:**
  - Search bar supports **Search-to-Add** (`+ Add “[Name]”` when not found, duplicate close-match warning, `"How connected?"` dropdown, zoom-to-card + Undo).
  - **Family Tools Modal** offers plain-English **Relationship Finder** and **Birthdays & Dates**.
- **Public Metadata & SEO:** `index.html` and `metadata.json` carry matching title, description, OpenGraph, Twitter Card, and Schema.org `WebApplication` + `FAQPage` JSON-LD. (`metadata.json` retains platform-required `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` declaration, while zero Gemini API calls exist in app code.)

---

## Decisions added 20 Dec 2026 (big-family update — keep these)

**Plain words only**
- No codes or short forms on screen or in the PDF (no `[3G]`, `4A`, `G3`). Say "3rd Generation", "Son of …".
- Buttons say what they do in everyday words ("Download / Print", "Names only", "Share with friends").

**One control per job**
- Never two buttons for one job. Toggles are one button or one clear two-option switch (e.g. `With photos | Names only`).
- Every button is big enough to click (44 px toolbar height) and works with **one click** — no double-click actions.
- Floating buttons must never overlap; check every corner on desktop and mobile. Install lives in the top bar before Download / Print (desktop) and in the ☰ menu (mobile).
- No Select / Hand tools: dragging anywhere (also on a name chip) moves the tree; a plain click selects. Space + drag still works.

**Spreadsheet import (`csvImport.ts`)**
- Columns: the original 13 (same order) + `No.` + `First Spouse (if married twice)` at the end. Header matching ignores case and spaces.
- People are linked by name; when two people share a name, links use their **No.**. Import must **never quietly merge** two people with the same name — it warns instead.
- "Father only" children (mother unknown) always hang under the father, even if he married twice.
- A first row note starting with `Family origin:` becomes the line under the title; the eldest person's surname names the tree ("Dhyani Family Tree") when the tree has no name yet.

**Big families (60+ people, `BIG_FAMILY_SIZE` in `lineage.ts`)**
- Start in **Names only** chips (name + tag, no photo circle); the person's own choice is remembered.
- **Wrapped rows**: brothers/sisters whose whole family is narrow stack into rows under their parents instead of one long line. Families with an open wide branch stay side by side so lines never cross.
- The **whole tree is always open** (no folding, no "Show more" buttons). "Only This Line" is the way to focus on one family.
- Left-side generation labels are hidden (wrapped rows don't line up by generation); small families keep them.
- Small families (under 60) must look exactly as before — check the 24-person sample layout is unchanged after any layout change.

**Selection**
- When someone is selected, everything outside their line (cards, lines, arrows) is one flat light grey; only the selected line stays in colour.

**Zoom**
- 5%–300%, follows the mouse/trackpad instantly (no animation while scrolling or pinching); `–` / `+` = 25% steps; Fit places the tree just under the top bar.

**PDF**
- Landscape. Big families / Names only use the **compact list**: 4 columns on A4, 6 on A3, names 10 pt, details 7.5 pt (never below 7 pt), 2 lines per person. Someone who married in with no details of their own appears on their spouse's line ("Wife: Late Jabbu Devi") instead of a repeated entry.
- Thin generation-coloured thread in the left margin and a colour dot per person.
- Footer: date · members · "Made by Pankaj Kukreti" (left), "Chart prepared for" details (right), QR code.

**Chart prepared for**
- Shown at the bottom right of the chart (editable in Edit Mode), the PDF and the PNG. Saved on the device only (`family_tree_v1_prepared_for`) — never in code or the repository.

**Credits**
- On screen (desktop) the bottom-left pill says "Love this? Share with friends". The maker credit stays in the PDF, PNG and guide.

**Real customer data**
- Never commit a customer's family file (names, phones, addresses) to the public repository.

---

## Decisions added 20 Dec 2026 — v6 (keep these)

- **Version label**: `APP_VERSION` in `src/App.tsx` (shown at the bottom of Settings). Bump it with every release: `vN · D Mon YYYY`.
- **Big family** = 60+ people **or** more than 4 generations → Names only by default (desktop and mobile). The card-style switch lives in **Settings → Card style**, not in the bottom bar.
- **Bottom right** shows only: "Chart prepared for" (fixed, above the zoom bar), zoom (– % +) and "?" (Help menu: Quick Start Guide, How It Works & FAQ). Help is never repeated inside Settings.
- **Settings groups**: Your data (Google Sheets, Import, Backup, Restore) · Family tools (Relationship Finder, Birthdays & Dates, Family Notes, Card style) · Start fresh (Blank tree, Example) · version label.
- **Tuck-in spacing** (big families): neighbouring families slide together row by row but must keep their line bands and wrapped-row side lines clear — no line may run behind another family's chip.
- **One PDF behind everything**: the Download / Print preview shows the real PDF pages (pdf.js, loaded only when the preview opens); Download and Print use that same file. Never add a separate HTML print layout again.
- **One family name everywhere**: preview title, PDF heading and file name come from the tree title (`getPdfTitle` / `getPdfFilename` in `pdfExport.ts`). A3 files end in `-A3`.
- **PDF header** shows date · ApnaParivar · app link. **Last page** is the promotional page (steps, quick answers, one QR code). No small QR on other pages.
- **Person drawer**: "Download <Name>'s family PDF" opens the preview with Only This Line selected.
- **Sample scenery photos** appear only for the built-in example family, never for real families.
- **Backup reminder**: shown once after importing a big family; one button, never repeated.

## Decisions added 20 Dec 2026 — v7 private share links (keep these)
- **Private view-only links** (`?family=<id>`): the tree is locked in the browser with the owner's password (AES-256-GCM, PBKDF2 210k) **before** it is saved to Firestore. Never store a readable tree or any password online.
- Viewers: password first (remembered 15 days per device), view only (no Edit Mode, no Settings), search, comment. **No copying**: no text selection, right-click, copy/save/print shortcuts. **Download / Print only with the separate download password**; with no download password, downloading is off.
- Comments: anyone with the link can add one; only the owner can read and delete them (Settings → Share view-only link → Comments).
- Forgotten passwords cannot be recovered — the owner updates the link with a new password.
- Firestore security rules live in `firestore.rules`; publish them in the Firebase console after any change.

---

## Decisions added 21 Dec 2026 — v8 (approved overrides noted)

### Confirmed overrides to v6/v7
1. **PDF QR code on every page footer** *(overrides v6 "No small QR on other pages")*: Every PDF page footer includes a small QR code + short app link **and** the last page keeps the large promotional QR code.
2. **One `☰` Menu everywhere** *(overrides v6 separate top-right Settings + bottom-right floating `?`)*: Desktop, mobile, and view-only share links all use the same calm slide-out `☰` Menu with identical sections in the same order; Quick Start Guide and FAQ live quietly at the bottom of Help & Guide.
3. **Email sharing + password together**: Invited email viewers sign in with Google (matching `allowedEmails`) **and** still enter the view password so end-to-end AES-256-GCM encryption remains intact.

### Mobile rules
- **Search highlights:** Searching on mobile scrolls to and highlights the person's name instead of opening the profile (and never pops up the comment box on view-only links).
- **First tap highlights:** Tapping a person on mobile highlights their line and greys out the rest, opening a calm bottom sheet offering **View profile**, **Show their line**, and **This is me** (plus **Comment** on view-only links).
- **Bottom sheets:** Popups on phones open as bottom sheets within thumb reach.
- **Step-by-step Back button:** Phone Back closes one overlay at a time (modal → menu → profile → bottom sheet → selection) and only asks **"Leave ApnaParivar?"** on the home screen.
- **Sticky generation name:** The current generation name stays visible while scrolling on mobile.
- **Tappable parents:** `"Son of …"` / `"Daughter of …"` jumps straight to the parent.
- **Pin yourself & My line:** **This is me** works on mobile, desktop, and view-only links with a **Me** quick-jump button, relative labels (**"You"**, **"Father"**, **"Your grandfather"**), and a **My line / Everyone** switch on mobile defaulting to **My line** once pinned.
- **Same Download / Print flow everywhere:** Mobile opens the same real PDF preview (`PrintPreviewModal`) as desktop, with PDF as the main option. On view-only mobile links, Download always asks for the download password every time.
- **Speed & battery:** Mobile loads the first batch of cards immediately and renders more while scrolling; all photos lazy-load (`loading="lazy" decoding="async"`).

### Sharing safety
- Private notes starting with `"Check:"` or `"Unconfirmed"` are stripped before packing a shared link.
- Generic titles like `"Family Tree"` prompt for the family name before creating a share link.
- Email-invited viewers can **Ask for a copy**; owners Approve or silently Decline (declining is never shown as rejected).
- The `☰` Menu shows an unread **`N new`** badge for new comments and copy requests.
- When a tree changes after sharing, a calm dismissible bar asks: **"Your tree has changed. Update the shared link?"**
- View-only links include a **Lock** action that clears the saved password on that device.

### PDF protection & names
- **Open password:** Shared-link PDFs lock automatically with the link's download password. Inside the owner app, `PrintPreviewModal` starts blank every time with an optional fresh **Generate** (+ Copy) password control.
- **Print allowed, edit/copy locked:** Anyone who knows the PDF password can print (`userPermissions: ['print']`), while editing and copying stay blocked.
- **Watermark & hidden mark:** Every PDF page carries a faint diagonal `"ApnaParivar"` watermark across the middle plus hidden provenance metadata (`"Made with ApnaParivar + link"`).
- **"Not Known":** Unknown names display plainly as `"Not Known"` without `"Late"` or `"Mrs."` prefixes.

---

## Decisions added 21 Dec 2026 — v9 (keep these)

### Desktop = Mobile Parity
- Desktop and mobile offer the **same features**, only arranged for each screen size.
- **Top-left `☰` Menu** on desktop, mobile, and view-only share links (never repeated on the right).
- **3-step Starter Tree Wizard** is available on mobile as well as desktop.
- Mobile Edit Mode includes editable **family title & origin/subtitle**, **`Chart prepared for`** footer field, and **`Undo` / `Redo`** buttons inside the floating bottom bar.

### Single Flush Mobile Sheet & Vertical Thread Polish
- Tapping a person on mobile opens **one unified flush bottom sheet** (`MemberDrawer`, no floating gap) with **`peek`** preview and **`full`** profile heights, controlled by touch swipe up/down.
- Empty photo album grids stay hidden when a person has `0` photos (showing only a quiet `+ Add photo` link so Family Line sits directly beneath).
- Mobile action buttons sit in a balanced **2-column grid**; copy avoids redundant `"Back"` / `"×"` pairs and Edit Mode helper notes.
- **`My line`** puts **You at the top** with spouse and children underneath and **`Your roots`** going backwards below; **`Everyone`** keeps traditional 1st→8th Gen order.
- When someone is highlighted on mobile, inactive vertical branch lines and dots dim to flat grey (`#DCDCD6`), a **`× Clear`** pill sits under the generation bar, cards scroll with top-bar offset (`scrollMarginTop`), and the floating bottom bar auto-hides while scrolling down.
- Pinning **`This is me`** on a different person while already pinned asks for confirmation first (**Change / Cancel**).

### PDF Preview, Language & Help
- **A4 landscape PDF only** inside `PrintPreviewModal`: **Download PDF** is the single export button (no A3 toggle, Print, or Save as image), password controls stack vertically on phones, and **`Chart prepared for`** is editable right in preview.
- Lightweight offline **`English | हिन्दी`** switch lives inside the `☰` Menu alongside visual mini-previews for **`With photos | Names only`**.
- Keyboard shortcuts in the guide are plain non-clickable inline text; key words in FAQ answers are **bolded** (including Free & Privacy questions).
- Click-only **`Send feedback`** link builds `mailto:pdygsp@gmail.com` only on click to deter scraping.

### Google Sheets & Safe Updates
- Simplified Google Sheets modal (bottom sheet on mobile, no duplicate profile card or `Sign out`, big green **`Open`** button with loading state, quiet secondary save with overwrite confirmation, automatic family naming from tab/eldest surname).
- Returning to the app while signed in runs one lightweight timestamp check (`peekTabLastUpdated`) and shows a calm banner if the sheet has newer changes; the `☰` Menu shows an unsaved-changes dot when local edits differ from the last Google Sheet save.
- `dist/version.json` build stamp powers automatic update checks (`apnaparivar-cache-v9`), and `ErrorBoundary` performs up to 2 silent retries without ever clearing saved browser family data.

---

## Decisions added 22 Dec 2026 — v10 (Design System & Symmetry Rule Sheet)

### Visual Tokens & Exact Sizing (Never Mix Randomly)
- **Fonts:** Display headings = `font-display` (Fraunces/serif), UI & cards = clean sans (`font-sans`), counts/zoom/dates = `tabular-nums`.
- **Colors:** Background `#F7F7F5` (Edit mode `#EFECE5`), Card/Panel `#FFFFFF`, Primary ink `#1C1917`, Muted ink `#57544F` / `#66635E`, Border `#E5E5E0`, Primary accent **Forest Green** `#14532D` (hover `#166534`), Danger `#991B1B` on `#FEF2F2` border `#FECACA`, Soft highlight `#FFFDF5` border `#E5C97B`.
- **Radii:** Modals = `rounded-3xl`, Floating drawers/cards = `rounded-2xl`, Buttons/inputs = `rounded-xl` (or `rounded-full` for floating pills), Small badges = `rounded-full` / `.keycap` (`border`, flat tint, non-clickable).
- **Tap Targets & Heights:** Primary buttons = `44px–46px` (`h-11` / `min-h-[44px]`), Compact bar pills = `44px` outer height (`36px` inner buttons), Action button grids = **symmetric `grid-cols-2`** on **both mobile & desktop** (never uneven left-aligned wrapping).
- **Motion:** Calm `ease-in-out` (`260ms–500ms`) for drawer/fade/state changes; instant follow-finger during drag/pan/wheel; respect `prefers-reduced-motion`.

### Layer Order & Tree Rendering Rules
- **Single source of truth for card size:** Call `setCompactCards(namesOnly)` **synchronously inside `useMemo` before `computeTreeLayout(...)`** — NEVER inside `useEffect`, so render dimensions and layout coordinates NEVER disagree.
- **2-Pass SVG Layering:** Draw ALL faded/inactive grey connectors FIRST, ALL active `#14532D` green connectors (with subtle `#F7F7F5` halo) SECOND; draw ALL inactive marriage bridges FIRST, ALL active green bridges SECOND. Active path must never be sliced by grey lines.
- **Zero double-nested boxes:** Couple grouping uses a soft borderless tint only (`opacity: 0.48`).
- **Readable default zoom:** Superseded by **v10.1** below (text-readability `100%` baseline showing 3–4+ boxes clearly).

### Parity, Clarity & Safety Rules
- **Desktop = Mobile Parity:** Same features, same rules, adapted cleanly to screen size (`☰` Menu opens as a floating rounded card below the top-left pill on desktop, edge-swipe/drawer on mobile with swipe-left to close).
- **Keep `With photos | Names only` in BOTH places:** Inside `☰` Menu (visual previews) AND bottom-right quick pill next to zoom on desktop/canvas.
- **Contextual toasts near eyes:** Desktop notices (`Saved`, `Undo`, encouragement) sit bottom-center above the Recenter pill — never top-left far from actions.
- **Zero duplicate inputs:** `Chart prepared for` edits in ONE place (Edit Mode) and still prints in every PDF footer automatically.
- **Locked Share when signed out:** Menu clearly shows `"Sign in to share"`. PDF download stays open to everyone (watermarked A4) with the optional password box highlighted **above** `Download PDF`.
- **Example Family Onboarding:** First edit on the Example family (signed out) offers a 1-tap **"Start my own family"** reset so dummy names never mix into a real tree.
- **No dead empty states:** Empty lists (e.g., `Dates`) always provide a real next action button (`Add birthday`).
- **No developer jargon:** Plain everyday English everywhere — no `Firestore rules`, no raw `.csv` in primary buttons.
- **Mobile keyboard ergonomics:** `enterKeyHint="done"` on search/text inputs; hide floating bottom dock while typing in Search; `Swipe left/right/down` inside Photo Lightbox.
- **PWA / Auth / Sign-Out Safety:**
  - Always show `window.location.hostname` in inline sign-in errors, plus manual **`Try full-page sign-in`** and **`Copy link for browser`** fallback buttons.
  - Service worker (`apnaparivar-cache-v12` in `public/sw.js`) excludes `/__/auth/`; safe **`Check for update`** button next to version stamp (`v10.2 · 22 Dec 2026`) refreshes only code cache, never user data.
  - **Sign out** sits clearly in the Menu footer as a visible soft-red danger button, warns if `hasUnsavedSheetChanges`, clears ALL private `localStorage` keys (`clearPrivateStorageKeys()`), skips auto-save overwrite, and resets cleanly centered on the Example family.
  - `beforeunload` warning triggers **only** when `hasUnsavedSheetChanges` is true.

---

## Decisions added 22 Dec 2026 — v10.1 (Readability, Search & Preview Protection)

- **Text-based `100%` zoom baseline:** Opening zoom adapts automatically to screen size and card mode (`getReadableZoom` in `TreeCanvas.tsx`) so card names read comfortably (~15.5–16.5px on screen) with at least **3–4+ boxes visible**, normalized as **`100%`** on every screen. Clicking **`100%`** toggles between full-tree overview and comfortable reading size. Title/subtitle always clears the top search bar.
- **Search highlights only (Desktop, Mobile & Shared Links):** Searching a name zooms/scrolls to that person and highlights their line **without** opening their profile drawer/sheet. Profiles open **only when you click the person**. Focus jumps fire strictly once per search/click nonce so editing never hijacks pan/zoom.
- **Short search disambiguation (`s/o` / `d/o` / `h/o` / `w/o`):** Every search dropdown row shows a short relative hint (`s/o Father` or Mother fallback; `h/o` / `w/o Spouse` when parents are absent/external), highlighted in Forest Green when two or more people share the same name.
- **Separate `"Not Known"` placeholders:** Spreadsheet imports never merge `"Not Known"` / `"Unknown"` entries across unrelated branches.
- **Low-res protected PDF previews:** `PrintPreviewModal` renders intentionally low-resolution (`0.5x`, JPEG `0.42`, softly blurred) previews onto shielded non-draggable `<canvas>` elements with right-click/long-press/Pinterest-save blocked. Sharp high-resolution PDFs are served **only** via **`Download PDF`**.
- **No cut-off `Great-Great-Great...` badges:** On desktop cards, repeated `Great-` labels shorten cleanly (e.g., **`3× Gt. G-Father`**, **`3× Gt. G-Mother`**) so you always see both count and relationship; hovering shows the full wording (`Great-Great-Great-Grandfather`).
- **Short horizontal photo cards on big trees:** For large families (`60+` people / `5+` generations) in **With photos** mode, cards switch to a compact `152 × 64px` horizontal layout (small photo circle on the left **only** when the person has a photo — skipping empty grey circles!), cutting vertical tree height nearly in half. Small families keep classic `148 × 152px` portrait cards.
- **Continuous marriage-to-children line:** Every couple with children drawn below now has a clean vertical stem connecting the **`+`** marriage circle down to their children's branch line (highlighting in Forest Green together when selected).

---

## Decisions added 22 Dec 2026 — v10.2 (Centering, Drive Auto-Check & Polish)

- **Always-centered tree rule (zero blank/off-screen views):** `TreeCanvas` clamps panning strictly against actual visible card bounds (never empty padding) and automatically re-centers via `treeResetKey` on every login load, sign-out/reset, JSON/CSV import, blank tree, starter tree, large tree-size jump (`249 → 24`, 2-gen vs 8-gen), card style change, or **Recenter** click. Drag state also clears safely on `pointercancel` and window `blur`.
- **Auto-check Google Drive on Sign-In:** Immediately after Google Sign-In, show a calm *"Checking your Google Drive…"* overlay and search for an existing `ApnaParivar Family Trees` spreadsheet. If saved tree tab(s) exist, ask in plain English to **Load “{tabName}”** or **Keep example family for now**.
- **Clear red Sign out danger button:** Inside the `☰` Menu footer, **Sign out** sits directly beneath the primary green **Share ApnaParivar** button as a clearly visible soft-red danger button (`#FEF2F2`, `#FECACA` border, `#991B1B` bold text). The **Sign out & reset** confirmation button uses the same consistent red danger styling. On shared viewer gates, **Switch** also uses a soft-red bordered pill.
- **Unclamped Menu footer & honest update check:** Stack `By Pankaj Kukreti · v10.2 · 22 Dec 2026` cleanly above the **Check for update** pill so nothing ever truncates (`22 Dec 2...`). `checkForAppUpdate()` checks `navigator.onLine` first and returns **`Up to date`** when online and `version.json` is absent or unreadable — it shows **`Offline`** **only** when the device is truly offline.
- **Gap-free `Add spouse` hover menu:** Side quick-add ghost buttons (**Add spouse** / **Add sibling**) include an invisible pointer bridge across the card-to-button gap plus a `420ms` hide grace delay (and `0ms` show delay) so moving the mouse toward the button never causes it to vanish.
- **Simple `♂` / `♀` symbols (no cartoon emojis):** Show clean, muted line symbols (`♂` `#4A6B8A`, `♀` `#9A5D72`) beside known names on both desktop (`MemberCard`) and mobile (`MobileTreeView`), skipped on `"Not Known"` placeholders. `README.md` plainly states that ApnaParivar currently supports standard **Male** and **Female** options by default (anyone wanting more categories can copy and customize it).
- **Hardened autofill & all-version parity:** Every search box (desktop, mobile, and shared viewer) uses `type="text"`, `role="searchbox"`, `autoComplete="off"`, `data-1p-ignore`, `data-bwignore`, `data-lpignore`, `data-form-type="other"`, and non-`"name"` `aria-label="Filter family members"`. Every bug fix and UX rule applies consistently across desktop, mobile, shared viewer, and installed PWA.
