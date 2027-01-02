# LESSONS.md — Kharcha Bug, Edge-Case & Design Diary

Single notebook recording **every bug caught, root cause, better standard, and permanent automated check** so the same mistake never happens twice. Read before changing any screen.

---

## PERMANENT WORKFLOW RULE #0 (OBEY BEFORE EVERY DESIGN OR FEATURE CHANGE)
1. **Search the web first** for real best-in-class reference patterns (never design from memory alone).
2. **Iterate 3× critically** — challenge your own proposal against clutter, color noise, edge cases, and mobile/desktop layouts.
3. **Ask clarifying questions** (`ask_question`) when multiple UX trade-offs exist — wait for the user's answers before touching code.
4. **THEN code** cleanly, verify with `compile_applet` + `lint_applet` + `npm test`, and update this diary.

---

## Mistake Counter: **48 caught & permanently guarded**

### Zero-Jump Pre-Ship Checklist (run before EVERY UI change)
- [x] **No item teleports on tap/toggle:** Selection grids (`Personalize`, `Add/Edit Category`) stay in **one fixed-order grid** and highlight **in place** — never split into `Selected` vs `More` lists and never filter/swap slots on click.
- [x] **No button shifts while typing:** Hints, quick prices, and suggestions render **below** inputs; search bar keeps constant `min-h-[48px]`; padding for highlight rings is always reserved.
- [x] **No scroll jump on `Show more`:** Expand buttons blur on click, restore `scrollY` / `scrollTop`, disable anchor-snapping (`[overflow-anchor:none]`), and keep `tx-row-cv` off small months (`idx >= 50`).
- [x] **No 4-click crawl & no duplicate expand buttons:** Initial load stays compact (`6` / `5`), then expands in **2–3 clicks max** (`6 → 18 → all`) via **one clean button** (`Show 12 more` → `Show all 10 more`) — never pair `Show more` with a duplicate `Show all` or noisy `(22 left)` beside it.
- [x] **No lookalike search sections:** Direct matches live in a **solid card with matched words highlighted**; same-category suggestions live in a **separate dashed recessed card** labeled `Same category · not in total`.
- [x] **No stacked floating sheets or native checkboxes:** Sub-pickers push **in-place** (`‹ Language`, `‹ Currency`); every boolean setting uses a `role="switch"` pill toggle with a pure white knob.
- [x] **One primary solid CTA per screen:** Never put bright solid accent buttons inside secondary/empty side cards (like `No reminders yet` or row `Add` chips) when the Voice Orb is the main CTA.

---

## Active Diary (`v11.9.0` Notes/Tags, Filter Sheet, Zero-Empty Pills & Hierarchy Polish)

### 48. Dead-end shortcut pills, truncated headers & dull Recap Next button
- **What broke:** Unused quick-item pills (`Gym ×`, `Medicine ×`) stayed visible with 0 entries leading to blank screens; dashed related header clipped to `MORE IN HE...`; mobile header pill clipped to `Happy ... Recap ›`; Search placeholder clipped to `...or setti`; Year in Review `Next`/`Done` (`bg-white/[0.10]`) looked disabled/unclickable.
- **Rule (all apps):** Hide shortcut pills unless they have **>= 1 real direct match** (auto-pruning when edits/deletes hit 0), keep secondary labels short (`1 related`, `Search expenses or notes…`), and give primary modal CTAs like Recap `Next`/`Done` unmistakable clickable contrast (`bg-white text-[#0B0E14]`).
- **Prevented by:** `npm test` Check #26.

### 47. Static un-sorted pickers & mismatched Settings row weights
- **What broke:** `ManualEntryDrawer` `Category` drill-down used arbitrary grid order (`Other` at #3); `InterestOnboarding` always showed `Subscriptions` first regardless of actual entries; `SettingsModal` `Recover:` and `Install app` rendered muted gray while sibling rows used crisp primary ink.
- **Rule (all apps):** Vertical category pickers sort **A → Z** (`Other` last); preference grids sort **habit-first** (snapshotted once on mount so tapping never shifts cards, A → Z fallback when empty); sibling Settings rows share matching `text-ui font-medium text-ink-primary`.
- **Prevented by:** `npm test` Check #26.

### 46. Missing multi-category include/exclude filter & noisy Search overlay
- **What broke:** Users could only filter 1 category at a time with no way to view `Food + Household` or hide `Investments`; focusing Search showed a loud orange ring and opaque dropdown cutoff.
- **Rule (all apps):** Pin one compact `Filter` icon button at the left of the pill row opening **one simple A → Z `SheetShell`** (`Only` / `Hide` rows for used categories + live `Show X entries · ₹Y` CTA). Use an iOS Spotlight/MD3 dimmed+blurred scrim (`bg-black/45 backdrop-blur-[4px]`) behind focused Search.
- **Prevented by:** `npm test` Check #26.

### 45. Past-month Hero truncation, wrapped budget & premature early-month comparison
- **What broke:** On narrow phones, past-month Row 1 crushed `Spent in Dec 2026` to `Spe...`, `of ₹20,000` wrapped onto a second line, and day 2 of a new month celebrated `"₹18k less than last month"`.
- **Rule (all apps):** Make Hero amount Row 2 clickable on mobile to toggle `Details`, keep `₹X of ₹Y` single-line (`flex-nowrap`), shorten past-month mobile actions (`Today` + chevron), and suppress `"less than last month"` during days 1–5.
- **Prevented by:** `npm test` Check #26.

### 44. Voice `"with note ..."` leaked literally into item name & `"Policy Kid"` routed to `Health`
- **What broke:** `"add burger with note for party"` dumped `"with note"` into `note` because transactions lacked a separate searchable `memo` field; `"Policy Kid"` had no `policy`/`lic` rule and fell into `Health`.
- **Rule (all apps):** Extract explicit note/tag cues (`with note`, `note:`, `tagged`) into optional `memo?: string` (synced in Firestore rules, CSV, Search bar, AND Voice Orb search), and route `policy`/`lic`/`insurance` smartly (`Kids` when paired with `kid`/`child`, `Health` with `health`/`medical`, else `Bills`).
- **Prevented by:** `npm test` Check #26.

---

## Earlier Diary (`v11.8.4` Mobile Color, Pill Parity & Settings Calm Audit)

### 43. Two unlabeled bars stacked inside collapsed mobile Hero card
- **What broke:** Placing a full-width multi-color category strip directly under the 8%-full budget progress bar created two unlabeled bars with conflicting meanings (8% vs 100%) right under `₹1,685 of ₹20,000`.
- **Rule (all apps):** **Never stack two unlabeled horizontal bars** inside one summary card. At rest, show only the **single budget progress bar** (clearly tied to `₹X of ₹Y`); keep the labeled `Top spending` multi-color bar + legend strictly inside `Details`.
- **Prevented by:** `npm test` Check #25 asserts `compactCategoryBarSlot` does NOT exist in `HeroDashboard` or `App.tsx`.

### 42. Mobile home hid budget bar behind `Details ⌄` & had competing orange `Add`
- **What broke:** On mobile, collapsing `Details` hid the budget progress bar, leaving a cramped gray card plus a bright solid orange `✓ Add` on `DueReminderCard` fighting the Voice Orb.
- **Rule (all apps):** Keep the **single slim budget bar** visible on mobile even when `Details` is closed, add subtle category dots to inactive filter pills, give mobile cards comfortable padding (`px-4 py-3.5`, `gap-3.5`), and soften `DueReminderCard`'s `Add` button to an outlined pill so the Voice Orb remains the sole bright CTA.
- **Prevented by:** `npm test` Check #25 asserts outlined `DueReminderCard` `Add` and category dots on filter pills.

### 41. Stuck orange highlight on `Save as sheet` & orphan `"it"` line wrap in Settings
- **What broke:** `SettingsModal` hardcoded `var(--accent-soft)` orange background/icon/chevron onto `Save as sheet` beside neutral `Restore backup`/`Import`, and `Ask when unsure`'s subtitle wrapped a lone `"it"` onto a second line.
- **Rule (all apps):** Action rows inside Settings groups share the same calm neutral styling unless actively highlighted by search; keep toggle subtitles tight enough to avoid single-word orphan wraps (`Ask once for new words & remember`).
- **Prevented by:** `npm test` Check #25 checks neutral `Save as sheet` row and short `Ask when unsure` subtitle.

### 40. Shortcut pill `Gym` pulled unrelated `Health` item (`Policy Kid`) into main results with no `All months` label
- **What broke:** `selectedPills` used `smartSearchMatches` (which mixes `direct` + `related` category matches) instead of `classifySearchMatch`, so tapping `Gym` showed `Policy Kid` (`Health`, Dec 24) inside the main card while `All months ·` only appeared when viewing a *past* month.
- **Rule (all apps):** Shortcut pills MUST split `direct` vs `related` matches using `classifySearchMatch` (never pollute direct results with same-category entries), show the dashed `More in <Category>` card for `selectedPills` too, and display `All months ·` whenever returned entries span outside `selectedMonth`.
- **Prevented by:** `npm test` Check #25 checks `classifySearchMatch(tx, pill)` and `filteredTransactions.some((item) => !item.date.startsWith(selectedMonth))`.

---

## Earlier Diary (`v11.8.3` Restraint & Utility Audit)

### 39. Tiny Name input next to giant Amount input inside Add/Edit drawer
- **What broke:** Inside `Edit entry` / `Add expense`, the item name (`Ghee`) sat in a narrow 46px / 15px box while the amount (`205`) loomed at ~28px bold — making names harder to scan and edit.
- **Rule (all apps):** Balance primary text inputs and numeric inputs cleanly (`min-h-[56px]` and crisp readable `text-[clamp(1.125rem,4.2vw,1.3rem)] font-medium` on the item name paired with balanced `text-[clamp(1.4rem,5.2vw,1.75rem)]` on the amount).
- **Prevented by:** `npm test` Check #24 checks `min-h-[56px]` on `ManualEntryDrawer`'s note input.

### 38. All-orange, wordy, zero-action Year in Review recap cards
- **What broke:** Slide 2 colored every category bar the exact same bright orange, repeated `Household · 30% · ₹6,036` twice right above each other, Slide 3 apologized (*"No repeated items yet…"*), and neither card offered a useful 1-tap action.
- **Rule (all apps):** Use **real semantic category colors** (`meta.color`) on recap bars/dots matching `CategoryBar`, keep `Next`/`Done` calm neutral, strip duplicate/apology copy, and give every card real utility (**tap category to filter**, **1-tap `Remind`** pre-filled in reminder mode, **Highest day / Categories** on single-month).
- **Prevented by:** `npm test` Check #24 verifies `backgroundColor: meta.color`, `handleFilterFromRecap`, `handleRemindFromRecap`, and no `'No repeated items yet'` copy.

### 37. Glowing orange header greeting pill shouted louder than the app
- **What broke:** Even inside `<header>`, giving the New Year pill a brown-orange gradient + bright orange border + bold white text + uppercase orange `VIEW RECAP ›` turned an ambient greeting into a billboard competing with the spending total and Voice Orb.
- **Rule (all apps):** Ambient seasonal header pills use **Linear/Vercel restraint**: `bg-white/[0.03] border border-white/[0.08]`, muted `text-ink-secondary` copy, mixed-case quiet `View recap ›`, and at most one tiny muted dot (`h-1.5 w-1.5`).
- **Prevented by:** `npm test` Check #24 verifies the header pill uses `bg-white/[0.03]` / `border-white/[0.08]` with no `accent-ring` glow.

---

## Earlier Diary (`v11.8.2` Polish Audit & Earlier Key Lessons)

### 36. Secondary languages promised full UX & missing global RTL/theme sync
- **What broke:** Showing all 13 languages equally implied complete menus/voice in every language (when English & Hindi are complete and others are partial); `document.documentElement.lang`/`dir` wasn't synced for Urdu RTL; `OpeningSplash` & `ErrorBoundary` used hardcoded orange/amber instead of active theme tokens.
- **Rule (all apps):** Feature complete languages (**English & Hindi**) by default with secondary languages on demand (`More languages`), state honest coverage notes, sync `<html lang dir="rtl" data-theme>` globally, and theme splash/error screens via CSS variables (`--accent*`, `--orb-*`).
- **Prevented by:** `npm test` Check #24 verifies `showMoreLangs` in `QuickGuideOverlay`, `root.dir = lang === 'ur' ? 'rtl' : 'ltr'` in `App.tsx`, and theme tokens in `OpeningSplash` & `ErrorBoundary`.

### 35. Stacked calendar popup, clipped row `31`, and wrong reminder quick picks
- **What broke:** Tapping Date inside `Add reminder` stacked a second floating `DatePickerSheet` over the drawer, clipped row `31` at the bottom, and showed `Today / Yesterday` for *future* reminders.
- **Rule (all apps):** Push date pickers **in-place** inside the same sheet (`InlineDatePicker` with `‹ Select date` and bottom padding so row `31` breathes cleanly). Show `Today / Tomorrow` on reminders and `Today / Yesterday` on expenses.
- **Prevented by:** `npm test` Check #21 & #24 verify `InlineDatePicker` replaces `DatePickerSheet`.

### 34. Loud Add reminder form: `Off` repeat pill, jumping 11-category box & orange border clash
- **What broke:** Adding a reminder defaulted Repeat to `Off` (making users tap extra every month and highlighting `Off` when nothing was chosen), exploded all 11 categories open while typing (jumping the layout), turned 3 borders orange at once, and showed red errors before submit.
- **Rule (all apps):** Default recurring reminders to **`1 mo`** with **4 clean interval pills** (`1 mo · 3 mo · 6 mo · 1 yr` — **NO `Off` pill**; tap active pill again to toggle one-time). Show a steady **3 smart categories + `More ›`** in-place drill-down (zero mid-typing expansion/jump), calm neutral borders, and quiet disabled submit until amount > 0.
- **Prevented by:** `npm test` Check #24 verifies `RECURRING_INTERVAL_OPTIONS`, `smartThreeCategories`, default `'monthly'`, and zero `Off` pill in `ManualEntryDrawer`.

### 33. Flat single-month Year in Review listing `1 time` items as "Most frequent"
- **What broke:** A 4-box wall of numbers dumped raw totals with no privacy toggle, called `Dec 2026` the "Biggest month" when only 1 month existed, and labeled `1 time` expenses as "Most frequent".
- **Rule (all apps):** Build Year in Review as **3 swipeable story cards** with **smart single-month fallback**, honest **regular picks (`count >= 2`)** vs **biggest single entries**, and a privacy **Eye/EyeOff hide-amounts toggle**.
- **Prevented by:** `npm test` Check #24 verifies `yearReviewHideAmounts`, `isSingleMonth`, and `repeatedItems` in `App.tsx`.

### 32. Extra full-width banner row below `<header>` created unnecessary vertical clutter
- **What broke:** Lesson #31 mistakenly added a whole second horizontal banner strip below `<header>` instead of using the existing dead area *between* the `Kharcha` logo and the profile picture.
- **Rule (all apps):** **Never add a new horizontal strip row** when the existing `<header>` has dead horizontal space. Place a single sleek `flex-1` editorial greeting/recap pill **inside `<header>`** between Logo and Profile/Settings, keeping the main 2-column composition untouched.
- **Prevented by:** `npm test` Check #24 checks `<header>` contains `View recap` with zero extra strip row after `</header>`.

---

## Earlier Diary (`v11.8.1` Polish Audit & Earlier Key Lessons)

### 31. *(Superseded by #32)* Cramped center header pill wasted horizontal space
- **What broke:** Placing `Happy New Year · 2026` as a tiny centered pill left dead space on desktop — and our first fix wrongly added a separate banner row below `<header>`.
- **Rule (now see #32):** Utilize the dead space **directly inside `<header>`** with a fluid `flex-1` strip between Logo and Avatar (no extra vertical row).

### 30. Secondary empty states & row chips stole focus from the primary Voice Orb
- **What broke:** Putting a bright solid orange `+ Add reminder` inside `No reminders yet` (and solid `Add` pills on desktop `Due soon` rows) dragged the eye straight away from the Voice Orb and spending total.
- **Rule (all apps):** Empty/ambient home panels use a **quiet variant** (`variant="quiet"`, muted surface + subtle hairline border). Reserve solid bright accent fill strictly for the single primary action on that screen (or inside a dedicated sheet like `RemindersSheet`).

### 29. Raw native checkboxes render muddy dark checkmarks on bright themes
- **What broke:** `<input type="checkbox">` with `accentColor: 'var(--accent-bright)'` rendered dark grey/blue check glyphs that disappeared against bright Amber/Blue/Green backgrounds.
- **Rule (all apps):** Ban raw `<input type="checkbox">` in dark UIs. Use accessible `role="switch"` pill toggles with crisp pure-white knobs on `--accent` tracks, and custom SVG checkmarks (`text-white stroke-[3]`) inside filled accent circles.
- **Prevented by:** `npm test` Check #23 scans `src/components/` and fails if any `type="checkbox"` returns.

### 28. Three-button color clash & always-loud Save button on Edit entry
- **What broke:** `Edit entry` showed a bright solid blue `Update entry` even when nothing had changed, beside a bright gray `Add again today` AND a loud red `Delete` — three competing colors screaming equally.
- **Rule (all apps):** **Dirty-state Save buttons** stay muted/disabled until a field actually changes, then light up in the theme accent. Keep at most **two visual tones** at rest: secondary (`Add again today`) uses subtle neutral surface with tactile `✓ Added today` feedback; destructive (`Delete`) sits quiet at rest and only turns red on second `"Tap to confirm"` click.
- **Prevented by:** `npm test` Check #23 checks `hasChanges`, `Added today`, and calm two-step `Delete` in `ManualEntryDrawer`.

### 27. Triple signaling on selected chips (`emoji + highlight + checkmark`) & clipped labels
- **What broke:** On `Edit entry`, selected `Household` showed an emoji icon AND a bright border/fill AND a separate right checkmark (3 indicators for 1 state), squeezing the label into `Househo...`.
- **Rule (all apps):** **One action, one clean signal.** Collapse the 11-category grid into one sleek row (`Change ▾`) until tapped; when expanded, swap the left emoji slot for the filled accent circle + **white checkmark** in place — zero extra width, zero label clipping.
- **Prevented by:** `npm test` Check #23 verifies collapsible category row and slot-swapping white checkmark in `ManualEntryDrawer`.

### 26. Filter pills had 3 states instead of 4 (missing related-parent outline ring)
- **What broke:** Selecting a sub-item pill like `Gym` filled `Gym` solid while its parent category `Health` looked only subtly bolded — indistinguishable from normal pills at a glance.
- **Rule (all apps):** Interactive filter pills need **4 unmistakable states**: (1) Default (muted surface), (2) Hover/Focus (lifted surface + `focus-visible` ring), (3) **Related/Parent** (crisp **outline ring** `inset 0 0 0 1.5px var(--accent-ring)` + accent text), (4) Pressed/Selected (tactile press scale + solid filled pill).
- **Prevented by:** `npm test` Check #23 checks `relatedParentCategories` and `data-pill-state` in `App.tsx`.

### 25. Wall-of-text Privacy FAQ with shouting accent banner & technical jargon
- **What broke:** Opening `Privacy & FAQ` dumped one bright accent-bordered box above an already-expanded Q&A referencing `"no paid AI APIs"` — zero visual hierarchy or plain-English trust.
- **Rule (all apps):** Group FAQ answers under quiet section headings (`Your Data`, `Account & Sync`, `Voice & App`), start **all accordions collapsed** (`openKey = null`), soften hero callouts to calm inset cards, and never leak developer jargon (`paid AI APIs`) to users.
- **Prevented by:** `npm test` Check #23 asserts `PrivacyFaqModal` defaults collapsed, groups sections, and omits `'paid AI'`.

### 24. Stacked bottom sheets (popup on top of popup)
- **What broke:** Tapping `Language`, `Currency`, `Category`, `Payment mode`, or CSV column matchers stacked a second floating modal over the first sheet with cramped rounded desktop corners.
- **Rule (all apps):** Never stack bottom sheets. Push **in-place** inside the same `SheetShell` using `OptionPickerList` + a `‹` back button in the header. Anchor sheets flush to the bottom (`items-end`, `rounded-t-*`) across all viewports.
- **Prevented by:** `npm test` Check #23 enforces `OptionPickerList` in `SettingsModal`, `VoiceConfirmSheet`, and `ImportFromAppModal`, and flush bottom-anchored `SheetShell`.

### 23. Duplicate empty states & missing `"Add reminder"` context
- **What broke:** Front-screen empty reminders looked completely different from the `Reminders` sheet empty state, and tapping `+ Add reminder` opened a sheet titled `"Add expense"`.
- **Rule (all apps):** Share one exported `<EmptyRemindersCard />` component wherever the same empty state appears, and match sheet titles dynamically (`"Add reminder"` when saving a reminder).
- **Prevented by:** `npm test` Check #23 verifies shared `EmptyRemindersCard` and dynamic `'Add reminder'` title.

### 22. Permanent loud `Done` button, abrupt theme snap & narrow dialogs
- **What broke:** Monthly budget showed a loud permanent orange `Done` button; switching themes snapped colors instantaneously with no confirmation; inline dialogs stayed pinned at `340–360px` on wide screens.
- **Rule (all apps):** Auto-save inline fields with a calm `Saving…` → `✓ Saved` fade; give global theme switches a smooth transition overlay (`themeTransition`) so the whole app breathes into the new palette; size dialogs fluidly (`max-w-[min(460px,92vw)]`).
- **Prevented by:** `npm test` Check #23 checks `themeTransition`, auto-save indicator, and fluid `max-w-[min(460px,92vw)]` dialogs.

### 21. Language picker hid regional scripts & limited users to 3 languages
- **What broke:** Regional users only saw 3 languages without English subtitles to recover if tapped by mistake.
- **Rule (all apps):** Follow India's consumer-app standard (WhatsApp/PhonePe/Google): show **native script primary label + English subtitle** (`हिन्दी` / *Hindi*) across 13 major Indian languages with searchable filtering and real speech locale codes.
- **Prevented by:** `npm test` Check #23 verifies `i18n.ts` exports 13 languages with `englishName` subtitles and `speechLang` codes.

### 20. Dead header space & missed seasonal moments
- **What broke:** Wide header gap between the Kharcha logo and user avatar sat empty even during New Year, Diwali, Christmas, Eid, or Lunar New Year.
- **Rule (all apps):** Keep the **main layout composition untouched** and gently use the existing center header space for a dynamic worldwide/regional greeting (`resolveRegionalGreeting` based on currency) and a clean 1-screen **Year in Review** sheet during Dec 18 – Jan 15.
- **Prevented by:** `npm test` Check #23 verifies `isYearInReviewWindow`, `resolveRegionalGreeting`, and `showYearReview` in `App.tsx`.

### 19. Right-aligned sheet metadata prevents cramped subtitles
- **What broke:** `"Added Dec 17, 3:42 PM"` squeezed directly underneath `"Edit entry"`, making the header feel heavy and tall.
- **Rule (all apps):** Place secondary timestamps/counts right-aligned opposite the sheet title using `SheetShell`'s `headerMeta` prop so the title stays crisp and scannable.
- **Prevented by:** `npm test` Check #23 checks `headerMeta?:` in `SheetShell` and usage in `ManualEntryDrawer`.

---

## Earlier Diary (`v11.8.0` Audit & Earlier Key Lessons)

### 18. Dead `Type` column & internal IDs in CSV export
- **What broke:** Excel/CSV backups included a constant `Type` (`expense`) column, an empty `Payment Mode` column when unused, and internal IDs (`Groceries`, `Bills`) instead of readable labels (`Household`, `Bills & Utilities`).
- **Fix & rule:** `exportTransactionsCSV` drops `Type`, omits `Payment Mode` unless at least one entry has one, and writes `getCategoryMeta(tx.category).label`; `parseBackupOrCSV` accepts both IDs and readable labels via `resolveCategoryFromLabelOrId`.
- **Prevented by:** `npm test` Check #22 asserts no `'Type', 'Category'` header, checks `hasPaymentModes`, and checks `getCategoryMeta(tx.category).label`.

### 17. Disconnected category lists, Voice Orb ≠ Search & `CategoryBar` top-5 cutoff
- **What broke:** 8 duplicate category lists drifted apart (`Investments` & `Kids & Family` fell into `Other`), `CategoryBar` sliced legend at `5` (hiding active slice #6+), `visibleFilterTabs` showed 0-entry pills (`Plans`, `Transport`), and Voice Orb ignored non-numeric search queries / used last-7-days instead of Mon–Sun.
- **Fix & rule:** Single source of truth in `src/data/categories.ts` (`EXPENSE_CATEGORY_ORDER`, `VALID_EXPENSE_CATEGORY_SET`, `getCategoryShortLabel`, `resolveCategoryFromLabelOrId`) shared by `parser.ts`, `voiceAssistant.ts`, `store.ts`, `reminders.ts`, `csvImport.ts`, `firebase.ts`, `ManualEntryDrawer`, `CategoryBar`, and `App.tsx`; real-entry-only filter tabs; Voice Orb calls `classifySearchMatch` + `isInCurrentWeek` and filters the list directly.
- **Prevented by:** `npm test` Check #22 enforces single-source categories, real `Investments`/`Kids` parsing, full `CategoryBar` legend, and Voice Orb + Search parity.

### 16. Rogue hardcoded green on Privacy & FAQ + cramped phone-width desktop modals
- **What broke:** `PrivacyFaqModal`, Settings Privacy shield, and Import template icon hardcoded `#34D399` / `#A7F3D0` regardless of active theme; `QuickGuideOverlay` locked to `368px` saying `"your phone"` on laptops; outer scrollbar appeared on mobile PWA.
- **Fix & rule:** Branded UI chrome always uses `--accent*` theme tokens (green reserved for live Synced/saved/less-spent states); fluid `sm:`/`lg:` modal and shell widths (`max-w-[min(1280px,95vw)]`); device-agnostic `"this device"` copy; `@media (max-width: 1023px)` hides outer document scrollbar.
- **Prevented by:** `npm test` Check #22 checks theme tokens in `PrivacyFaqModal`, `"this device"` in `QuickGuideOverlay`, and mobile scrollbar hiding in `src/index.css`.

### 15. Duplicate `Show all` button & noisy `(22 left)` beside `Show 12 more`
- **What broke:** Every list footer rendered **`[ Show 12 more (22 left) ]   Show all`** side by side — two competing expand buttons doing the same job plus redundant `(22 left)` text when `28 entries` already sat at the top of the card (`DEC 20`).
- **Why:** Added a secondary `Show all` button on top of the progressive `getNextExpandLimit` button without re-checking the single-job/zero-duplication rule against the live screen.
- **Fix & rule:** Removed the duplicate `Show all` button AND the `({rem} left)` suffix across all 3 pagination blocks in `App.tsx`. Strictly **one clean button** per list: `Show 12 more` → `Show all 10 more` (still **2 clicks max** on 28 entries, **3 clicks max** on 100+).
- **Prevented by:** `npm test` Check #21 fails if any standalone `>Show all</button>` or `({rem} {t(lang, 'left')})` returns in `App.tsx`.

### 14. Tapping cards/categories caused layout jumps (`Personalize` & `Add/Edit`)
- **What broke:** Selecting/deselecting in **Personalize** teleported cards between `Selected (N)` and `More categories` (leaving orphan half-rows and clipping `Kids & Family`). In **Add/Edit**, picking a category swapped it out of the 3-col grid.
- **Why:** Reordering items into separate groups on every click breaks spatial memory and reflows every sibling under the user's thumb.
- **Fix & rule:** **One fixed-order grid** everywhere (`InterestOnboarding` 2×5 + `ManualEntryDrawer` 3×3 with `Other` top-right). Selected state highlights **in place** with accent border + checkmark — zero movement, zero clipping, zero jump.
- **Prevented by:** `npm test` Check #21 verifies `InterestOnboarding` has no `Selected (` split section and `ManualEntryDrawer` renders `categoryOptions` directly from `EXPANDED_CATEGORY_ORDER`.

### 13. `Show 6 more` took 4 clicks & jumped scroll position
- **What broke:** Loading 28 entries required tapping `Show 6 more` 4 times in a row, and newly inserted rows + focus-tracking jumped the viewport.
- **Why:** Constant `+6` step size, `tx-row-cv` (`66px` estimate) on `idx >= 12`, and no focus-blur/scroll guard.
- **Fix & rule:** Progressive `getNextExpandLimit` (`6 → 18 → all`, max 3 clicks even on 100+ entries) + `expandWithoutJump` (`blur()` + `scrollY`/`scrollTop` lock + `[overflow-anchor:none]`) + `tx-row-cv` `58px` threshold raised to `idx >= 50` (single clean button — see Lesson #15).
- **Prevented by:** `npm test` Check #21 asserts `getNextExpandLimit` and `expandWithoutJump` exist in `App.tsx`.

### 12. `MORE IN FOOD` looked identical to a date divider (`DEC 1`)
- **What broke:** In Search (`"Tea"`), `MORE IN FOOD` sat inside the exact same card with the same hairline border and tiny gray label as `DEC 1`, making users wonder where it came from and why it wasn't in `₹102`.
- **Why:** Both direct matches and same-category suggestions shared one `<section>` container with no matched-word highlight.
- **Fix & rule:** Separate **dashed recessed card** (`border-dashed border-white/[0.14] bg-white/[0.02]`) labeled **`Same category · not in total`** (or `0 direct matches`), plus safe React `<mark>` highlight on matched words in direct results only.
- **Prevented by:** `npm test` Check #21 asserts `border-dashed border-white/[0.14]`, `Same category · not in total`, and `renderHighlightedMatch` exist in `App.tsx`.

### 11. Floating `28 entries · ₹5,757` & idle dock spacer wasted vertical space
- **What broke:** Summary text floated alone above the empty right side of `DEC 20`, and the idle voice dock reserved ~48px of invisible blank strip above the mic.
- **Fix & rule:** Move summary count/total inline onto the right side of the first date header row, collapse the idle live-pill spacer in `VoiceDock`, and compact card/row padding across Hero, Due Reminder, Add/Edit, Reminders, Voice confirm, Settings, and modals (`v11.7.6`).
- **Prevented by:** `npm test` Check #21 asserts inline `idx === 0` summary, collapsible `VoiceDock` spacer, inline `Add` in `DueReminderCard`, and inline `titleMeta` in `RemindersSheet`.

### 1. Background screen scrolled behind open sheets/popups
- **What broke:** Touching/dragging while **Edit entry** (or other overlays) was open moved the Home screen up and down behind it.
- **Why:** No shared background scroll lock existed, and `ManualEntryDrawer` didn't block touch chaining on its backdrop, header, footer, or inner scroll body.
- **Fix & rule:** Created reference-counted `src/lib/useBodyScrollLock.ts` (saves & restores exact `scrollY` for iOS Safari & Android Chrome) and wired it into `SheetShell`, `VoiceConfirmSheet`, `QuickGuideOverlay`, `RotateNotice`, and inline dialogs in `App.tsx`. Added `touch-none overscroll-none` on backdrops and `overscroll-contain touch-pan-y` on sheet scroll bodies.
- **Prevented by:** `npm test` Check #21 verifies `useBodyScrollLock` is used in `SheetShell`, `VoiceConfirmSheet`, `QuickGuideOverlay`, `RotateNotice`, and `App.tsx`.

### 2. Chrome autofill bar (key / card / address icons) above keyboard
- **What broke:** Editing amount/details popped up Chrome's key/card/location bar above Gboard, wasting huge screen space.
- **Why:** Only 2 inputs in the app had `autoComplete="off"`; 8+ inputs & `<form>` tags lacked it.
- **Fix & rule:** Every text/amount/search input and form uses `autoComplete="off"` (+ `spellCheck={false}` on amounts/search/codes and non-autofill `name` attributes).
- **Honest browser note:** Some Android Chrome versions still show the browser-level accessory bar unless turned off in Chrome Settings → Autofill.
- **Prevented by:** `npm test` Check #21 verifies `autoComplete="off"` across `ManualEntryDrawer`, `SettingsModal`, `VoiceConfirmSheet`, `DueReminderCard`, `FeedbackModal`, `OptionPickerSheet`, and `App.tsx`.

### 3. Double keypad & clipped Date row in Add/Edit entry
- **What broke:** Our built-in 12-key pad stayed open right beside Gboard, hiding the Date row behind `Update entry`.
- **Why:** A custom on-screen keypad collided with native phone keyboards on small viewports.
- **Fix & rule:** Removed the duplicate 12-key pad and let the phone's native decimal keyboard handle entry. Drawer uses `SheetShell` with pinned footer, compact single-row category picker (`More ▾` expands all 9 with `Other` top-right), and edit metadata tucked cleanly into the subtitle (`Added Dec 29 · UPI`).
- **Prevented by:** `npm test` Check #21 asserts `ManualEntryDrawer` uses `<SheetShell`, has no `KEYPAD_KEYS`, and includes `Other` top-right in `EXPANDED_CATEGORY_ORDER`.

### 4. Sudden flash-reload on Check for update
- **What broke:** Tapping the refresh icon in Settings cleared caches and immediately reloaded with no feedback — even when already up to date.
- **Why:** `handleCheckUpdate` bypassed the existing full-screen overlay and called `window.location.reload()` unconditionally.
- **Fix & rule:** Shows a calm full-screen overlay (`Checking for updates…`, minimum ~750ms) and distinguishes **Up to date** (no reload!), **Offline** (no reload!), and **Updating to latest version…** (reloads only when a newer service worker is actually waiting/installing).
- **Prevented by:** `npm test` Check #21 asserts `SettingsModal` checks `navigator.onLine`, `r.waiting || r.installing`, and renders `"Checking for updates…"` & `"You're up to date"`.

### 5. Raw OS `<select>` menus flying off screen & looking inconsistent
- **What broke:** **Currency** opened a tall white/blue OS menu shooting above the top of the screen; **Language** showed a tiny unstyled blue OS box.
- **Why:** Native `<select>` elements render inconsistently across browsers/desktops instead of staying inside the app's dark sheet system.
- **Fix & rule:** **Zero raw `<select>` tags anywhere in the app.** Created reusable `src/components/OptionPickerSheet.tsx` (dark `SheetShell` picker with checkmark rows and optional Search for long lists like Currency). Replaced all `<select>` elements in `SettingsModal`, `QuickGuideOverlay`, and `ImportFromAppModal`.
- **Prevented by:** `npm test` Check #21 scans all of `src/` and fails if ANY `<select` tag exists.

### 6. Category & emoji dictionary drift (`"Mopping Other Stuff"` → Other)
- **What broke:** `"Mopping Other Stuff"` landed in `Other` instead of `Household`.
- **Why:** `categories.ts` had cleaning words (`vim`, `harpic`, `phenyl`, `surf`) for emojis, while `parser.ts` only had `mops?` (missing `mopping`, `cleaning`, `sweeping`, `washing`, `harpic`, `phenyl`, `vim`, `surf`, `lizol`, `colin`).
- **Fix & rule:** Synced cleaning & housekeeping words across both `categories.ts` and `parser.ts` (including search `RELATED_CATEGORY_TERMS`).
- **Prevented by:** `npm test` Check #21 tests `Mopping Other Stuff 1500`, `Cleaning 300`, `Harpic 95`, `Phenyl 120`, `Vim liquid 80`, `Sweeping 200` → `Groceries` (`Household`).

### 7. Settings grouping, severity inversion & missing Budget Off switch
- **What broke:**
  - `Currency` was buried under Data & backup; `Reminders` sat next to `Theme color`; `Install app` lived inside Help & about.
  - `21 entries` sat tiny under `Settings`; `Recover:` (`text-ui`) was larger than `Restore` (`text-meta`).
  - Reversible `Clear this device` was bright red while permanent `Delete cloud copy` was muted gray, right beside `Sign out`.
  - No explicit **On / Off** toggle to completely hide Monthly budget.
- **Fix & rule:** Ranked per Material Design 3 & iOS HIG: **Account → Money (Budget On/Off + Currency + Reminders) → Preferences (Language + Theme) → Voice & smart input → Data & backup → Install → Help & about → Session (neutral Sign out) → Danger zone (amber Clear device, red Delete cloud copy)**. Inline `Settings · 21 entries`. Matching `text-ui` on `Recover:` and `Restore`.
- **Prevented by:** `npm test` Check #21 checks `titleMeta`, `Toggle monthly budget`, `Danger zone`, matching `text-ui` on `Restore`, and red styling strictly on `Delete cloud copy`.

### 8. Desktop Hero wrapping & redundant Month pace card
- **What broke:** `< Dec 2026 >` wrapped underneath `₹19,875 of ₹20,000` in the 420px desktop card; `Month pace` duplicated budget left math (`₹125 ÷ 2 = ₹62`).
- **Fix & rule:** Desktop `< Dec 2026 >` moved onto Row 1 opposite `Spent this month` (mobile keeps `Details ⌄`). `DesktopInsightsPanel` shows **only Upcoming reminders** when active.
- **Prevented by:** `npm test` Check #21 asserts `DesktopInsightsPanel` omits `Month pace` and `HeroDashboard` places `< Month >` in Row 1 for `lg:flex`.

### 9. Inconsistent sheet footers, empty states & Feedback clutter
- **What broke:**
  - `Reminders` had an orange `+ Add` button crammed in its header + confusing `"Netflix 649 every month"` empty text.
  - `Voice unavailable in preview` placed `Close` + `Copy link` side by side inside the body.
  - `Feedback` had 3 bright orange/gray pill buttons competing with `Send` + a cramped `?` box.
- **Fix & rule:** Added a pinned `footer` slot to `SheetShell`. Every sheet uses **clean header (`Title` + `×`)**, **one full-width primary action pinned at bottom**, **honest empty state with centered action**, and **calm segmented controls** so only the primary submit button is accent-colored.
- **Prevented by:** `npm test` Check #21 checks `RemindersSheet`, `MicHelpModal`, and `FeedbackModal` follow the `SheetShell` `footer` blueprint with no `"Netflix 649"` copy.

### 10. Hardcoded pixel sizes in inline dialogs & Rotate notice
- **What broke:** Inline confirmation dialogs in `App.tsx` and `RotateNotice.tsx` bypassed `@theme` responsive typography tokens (`text-[13.5px]`, `text-[17px]`, `text-[20px]`).
- **Fix & rule:** Replaced all dialog font/ink classes with `@theme` tokens (`text-title`, `text-body`, `text-ui`, `text-meta`, `text-badge`, `text-ink-primary/secondary/muted`).
- **Prevented by:** `npm test` Check #21 checks no `text-[10.5px]`..`text-[20px]` remain inside `RotateNotice.tsx` or `App.tsx` dialogs.

---

## Earlier Permanent Lessons (`v11.3`–`v11.7.3`)
- **Cloud settings merge crash (`v11.3`):** Never raw-spread cloud settings; always use `mergeSafeSettings()` (`npm test` Check #1–#3, #6).
- **Tailwind v4 `text-[var(--type-*)]` silent bug (`v11.7.1`):** Register all fonts & ink colors directly inside `@theme` and use `text-hero/title/body/ui/meta/badge` + `text-ink-primary/secondary/muted` (`npm test` Check #18).
- **Offline writes wiped by live `onSnapshot` (`v11.7.2`):** Persist UID-scoped pending queue via `offlineQueue.ts` (`npm test` Check #19).
- **Search over-matching (`v11.7.3`):** Separate `direct` vs `related` matches and restrict 1–2 letter queries to word-starts only (`npm test` Check #20).
