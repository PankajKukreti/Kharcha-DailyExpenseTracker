# DESIGN.md — Kharcha Standardized UI Blueprint (`v11.7.7`)

Every screen in Kharcha follows **one exact blueprint** grounded in **Material Design 3** and **iOS HIG** so screens never drift or fluctuate. Read `LESSONS.md` before changing any layout.

## 1. Visual Tokens (`@theme` in `src/index.css`)
- **Font:** `Plus Jakarta Sans` (`tabular-nums` for amounts, dates, counts).
- **Dynamic Type Scale (never hardcode `text-[13px]` or `text-[var(--type-*)]`):**
  - `text-hero` · `text-title` · `text-body` · `text-ui` · `text-meta` · `text-badge`
- **3-Level Ink Hierarchy (never use `text-[var(--ink-*)]`):**
  - `text-ink-primary` (`#f1f5f9`) — main data, amounts, titles, primary controls
  - `text-ink-secondary` (`#a8b5c7`) — categories, secondary rows, inactive choices
  - `text-ink-muted` (`#7c8ba1`) — quiet dates, hints, section labels
- **Surfaces & Radii:** `--surface-sheet`, `--surface-card`, `--surface-inset`, `--border-subtle`, `--radius-sheet`, `--radius-card`.
- **Accent:** User-selectable (`Amber`, `Blue`, `Green`) via `--accent`, `--accent-soft`, `--accent-text`, `--accent-bright`. **Only the single primary action or active selection uses bright accent.**

## 2. Standard Sheet Blueprint (`SheetShell.tsx`)
Every modal/sheet uses `SheetShell` with this exact structure:
```text
┌──────────────────────────────┐
│  ──── (drag handle)          │  <- touch-none
│  [Icon] Title · meta     [×] │  <- NO orange +Add buttons in header
├──────────────────────────────┤
│  Scrollable body             │  <- background locked via useBodyScrollLock
│  (overscroll-contain)        │  <- grouped inset cards, zero raw <select>
├──────────────────────────────┤
│  [ Primary full-width CTA ]  │  <- pinned footer slot (safe-area aware)
│  [ Optional quiet secondary] │  <- neutral / caution / danger below
└──────────────────────────────┘
```
- **Close:** Header **`×`** or swipe-down when `scrollTop <= 2` or `Esc`/Back. Never put a duplicate `Close` button next to a primary action button.
- **Background scroll:** Always locked via `useBodyScrollLock`.

## 3. Standard Control Patterns
- **Pickers (Language, Currency, CSV columns, Voice Category/Payment):** Always `OptionPickerSheet` (dark sheet, full-width rows, checkmark, word-start-first search when > 6 options). Dates use in-app `DatePickerSheet` (with Today / Yesterday taps). **Zero raw `<select>` or native `type="date"` inputs.**
- **Category & Hint Stability (Add/Edit):** Selected category always stays pinned first in a fixed top row with non-selected choices in fixed order below (zero random order, zero jumping). Suggestions and quick prices always render **below** inputs so fields never shift while typing.
- **Optional Features with Values (e.g. Monthly budget):** Always include an explicit **On / Off `role="switch"` toggle**. Off hides the feature everywhere and remembers the previous value if turned back on.
- **Choice Controls (Suggestion | Bug | Other):** Calm segmented bar (`bg-[var(--surface-inset)]` track, subtle active fill) so the bottom submit button stays the **only** bright accent button.
- **Inputs & Forms:** Always `autoComplete="off"` (and `spellCheck={false}` on numeric/search/code inputs). On phones, use the native numeric keyboard (`inputMode="decimal"`) — **never** render a duplicate custom keypad alongside it.
- **Lists & Pagination:** `6` items initially on main list, `5` direct matches in Search with inline `Show more` directly above **More in \<Category\>** (`5` initially). Consistent summary count/total line across every view (incl. `0 entries` & `0 direct matches`).
- **Empty States:** Honest contextual title (*"Nothing logged today"*, *"No reminders yet"*), 1-line subtitle, and **one centered action button**. No confusing example sentences.
- **Settings Order (M3 + iOS HIG):** Account → Money → Preferences → Voice & smart input → Data & backup → Standalone Install → Help & about → Session (`Sign out`, neutral) → Danger zone (Amber caution *Clear this device*, Red permanent *Delete cloud copy* + 3.5s double-tap confirm).
- **Update Checks:** Always show calm full-screen checking overlay (`Checking for updates…` → `You're up to date` with no reload, `You're offline`, or `Updating…` only when a newer build exists).

## 4. Motion & Accessibility
- Standardized tokens: `--motion-fast` (140ms), `--motion-base` (220ms), `--motion-sheet` (300ms), `--ease-standard`.
- Respects `prefers-reduced-motion: reduce`, pauses ambient animations when tab is hidden (`data-app-hidden='true'`), and adapts to low-power devices (`data-motion='lite'`).
- Touch targets `>= 44px`, full keyboard navigation, `Esc` dismissal, `ErrorBoundary` recovery.
