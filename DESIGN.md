# DESIGN.md — Kharcha: Daily Expense Tracker (v7)

## Visual Direction
- **Canvas:** Obsidian dark (`#000000`) inspired by calm mobile assistant bottom sheets, keeping visual focus on the lower thumb zone.
- **Elevated Surfaces:** Charcoal sheets (`#16171B`), secondary tiles (`#212328` / `#17181C`), subtle hairline dividers (`rgba(255,255,255,0.08)`).
- **Primary Accent:** Sapphire Blue (`#2563EB` / `#60A5FA` / `#93C5FD`) strictly for active selections, primary buttons, and calm ambient glow.
- **Category Semantic Colours (subtle front icons + History bars only):**
  - Household: `#60A5FA` (Blue)
  - Shopping: `#A78BFA` (Violet)
  - Utility: `#22D3EE` (Cyan)
  - Extra: `#34D399` (Emerald)
- **Subcategory Icons:** Friendly system emoji with first-letter fallback for learned custom items.

## Typography
- **Font Family:** `Plus Jakarta Sans` (400, 500, 600, 700).
- **Numerals:** `tabular-nums` across all amounts, charts, and totals for crisp alignment.
- **Headline Lock:** Fixed 2-line center headline (`Track your` on line 1, `whitespace-nowrap` cycling phrase on line 2) so vertical layout never jumps.

## App Icon
- Approved **Option B**: Clean unbroken matte 3D white curved receipt scroll with a single glossy golden-yellow lightning bolt on a **Royal Blue gradient background** (`#3B82F6` → `#1E40AF`).
- Universal: zero currency symbols, zero text, generous safe-zone margin for Android circular cropping.
- Exported sizes in `public/`: `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png` (`180x180`), and vector `icon.svg`.

## Motion & Accessibility (Rule #7)
- Every transition and keyframe uses **`ease-in-out`** and duration **`>= 500ms` (0.5s)**.
- Respects `prefers-reduced-motion: reduce`.
- Touch targets `>= 44px` across all buttons, tabs, and rows; `>= 48px–58px` on primary entry controls.
- Full keyboard navigation: visible `focus-visible` rings, `Enter`/`Space` actions, and `Escape` to close any open overlay.

## Layout & Viewport Ergonomics
- Mobile-first full-bleed (`100dvh`) with `env(safe-area-inset-*)` padding for Pixel 8 cutout and gesture bar.
- Centered `440px` mobile frame on larger desktop browsers so bottom sheets and thumb ergonomics remain identical during testing.
- Custom amount input collapses the tile row into a slim `"Item · Change"` chip so `inputMode="numeric"` input + `OK` stay clearly visible above the soft keyboard.
- Subtle breathing ambient glow behind the center headline keeps the upper space calm without stealing focus from the 4 category boxes and voice/type bar.
