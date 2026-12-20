# DESIGN.md — Kharcha: Daily Expense Tracker (v9)

## Visual Direction
- **Canvas:** Obsidian dark (`#000000`) keeping visual focus on the lower thumb zone.
- **Bottom Edge Wash (everywhere):** Smooth full-width midnight-blue bottom edge gradient rising cleanly into pure black (`animate-edge-wash`, `9s ease-in-out infinite`) on the opening screen, home screen, and `ErrorBoundary` recovery card — zero circular spotlight patch anywhere.
- **Elevated Surfaces:** Charcoal sheets (`#16171B`), secondary tiles (`#212328` / `#17181C`), subtle hairline dividers (`rgba(255,255,255,0.08)`).
- **Primary Accent:** Sapphire Blue (`#2563EB` / `#60A5FA` / `#93C5FD`) strictly for active selections, primary buttons, recent-item dot, pulsing voice ring, and Undo/action affordances.
- **Category Semantic Colours (subtle front icons + History bars only):**
  - Household: `#60A5FA` (Blue)
  - Shopping: `#A78BFA` (Violet)
  - Utility: `#22D3EE` (Cyan)
  - Extra: `#34D399` (Emerald)

## Single Opening Screen & App Icon
- **Seamless pre-mount backdrop (`index.html` `#root`):** Matches the exact midnight-blue bottom edge gradient with zero duplicate logo or second flash screen.
- **One clean opening view (`OpeningSplash.tsx`, fresh open only):** Shows skeleton shapes in the top bar (no duplicate logo/name), **one** centered Kharcha icon + `Kharcha` name + slim progress bar, `2×2` category skeletons, and bottom bar skeleton. Holds smoothly ~1.5s, fades (`500ms ease-in-out`) straight into Home, allows 1-tap skip / `Esc`, and guarantees exit within 3.2s.
- **Approved Option B Icon:** Unbroken matte 3D white curved receipt scroll + glossy yellow lightning bolt on Royal Blue gradient, paired with circle-safe `public/pwa-maskable-512x512.png`.

## Typography & Layout
- **Font Family:** `Plus Jakarta Sans` (400, 500, 600, 700), `tabular-nums` for amounts/bars/ticks.
- **Headline Lock:** Fixed 2-line center headline (`Track your` on line 1, `whitespace-nowrap` cycling word on line 2).
- **Uniform tile symmetry (`ExpenseSheet`):** Equal `h-[96px] w-[92px]` tiles with locked top icon and centered 2-line label slot.
- **Auto-expanding phrase box:** Compact 1-line pill for short input that expands smoothly up to 4 lines (`rounded-[26px]`) for long typed or spoken sentences.

## Motion & Accessibility (Rule #7 & Rule #21)
- Every transition and keyframe uses **`ease-in-out`** and duration **`>= 500ms` (0.5s)**, respecting `prefers-reduced-motion: reduce`.
- Gboard-style voice feedback (`animate-mic-ring`, `animate-mic-glow`) + `EN` badge while listening.
- Unified `StatusSlot` animates smoothly (`animate-popup-up`, `500ms`) above keyboard/bar or open sheet.
- Touch targets `>= 44px` everywhere; full keyboard navigation + `Esc` dismissal.
- **Fail-open recovery:** Opening screen auto-exits within 3.2s and supports tap-to-open; `ErrorBoundary` provides plain **"Something went wrong"** recovery with **Go back** and **Reload app**.
