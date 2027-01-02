export interface VersionLogEntry {
  version: string;
  items: string[];
}

// Shared helper formatting the build timestamp in the user's local timezone (with date fallback)
export function formatBuildDateTime(): string {
  try {
    if (typeof __BUILD_TIMESTAMP__ === 'string' && __BUILD_TIMESTAMP__) {
      const dt = new Date(__BUILD_TIMESTAMP__);
      if (!Number.isNaN(dt.getTime())) {
        return dt.toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });
      }
    }
  } catch {
    // Fallback to build date string below
  }
  return typeof __BUILD_DATE__ === 'string' ? __BUILD_DATE__ : '';
}

// Single source of truth for Version History & Future List (shown in Settings -> Version)
// Keep entries short, user-facing feature names so anyone can scan what changed.
export const VERSION_HISTORY: ReadonlyArray<VersionLogEntry> = [
  {
    version: '11.9.1',
    items: [
      'Filter sheet totals and counts now match the currently viewed month (with the month name shown right in the header)',
      'Clearer past-month shortcut label on small phones ("This mo" instead of "Today")',
      'Improved voice note parsing when the amount comes after the note or without "with" (like "burger with note for party 150")',
      'Version info in Settings and Version History now shows the exact local update date and time',
    ],
  },
  {
    version: '11.9.0',
    items: [
      'Optional searchable Note/Tag field on expenses (plus voice like "burger 150 with note for party"), searchable in both the Search bar and Voice Orb',
      'One compact Filter button to show only selected categories (like Food + Household) or hide specific ones (like Investments) with a live total preview',
      'Smarter Policy & insurance detection (Policy Kid routes to Kids & Family; others to Bills & Utilities unless health/medical)',
      'Zero-empty shortcut pills (only items you actually logged show up), softer Search focus dim/blur backdrop, and cleaner related items header',
      'Polished mobile Home & Hero (tap amount to open Details, cleaner past-month header, no misleading early-month comparison), A–Z Category picker (Other last), habit-first Personalize grid, matched Settings text, and crisp clickable Recap Next/Done button',
    ],
  },
  {
    version: '11.8.4',
    items: [
      'Fixed shortcut pills (like Gym) mixing unrelated same-category items into main results — related items now live separately in the dashed More in <Category> card, and All months · shows clearly whenever results include another month',
      'Richer, calmer mobile home view: slim budget bar and multi-color category strip stay visible even when Details is collapsed (tap to expand full breakdown), subtle category color dots on filter pills, roomier card spacing, and softer outlined Add button on due reminders',
      'Clearer mobile header recap hint (shows the recap year beside the greeting)',
      'Cleaned up Settings: Save as sheet now matches the other backup rows neutrally, and Ask when unsure fits cleanly without a wrapped word',
    ],
  },
  {
    version: '11.8.3',
    items: [
      'Calm neutral seasonal header pill (removed orange glow, border, and loud uppercase text) with a quiet View recap link',
      'Redesigned 3-step Recap with real category colors on bars & stacked split, calm neutral Next/Done buttons, zero repeated or apologetic copy, Highest day & Categories summary for single months, tap any category to filter home list, and 1-tap Remind on repeat/biggest entries',
      'Larger, easier-to-read item Name input in Add/Edit balanced cleanly with the Amount box',
    ],
  },
  {
    version: '11.8.2',
    items: [
      'Single-row header recap strip nestled neatly between the Kharcha logo and your profile photo (removed the extra banner strip below the header)',
      '3-step swipeable Year in Review story cards with smart single-month wording, honest regular-vs-biggest items, and a privacy Eye toggle to hide amounts',
      'Calmer Add reminder & Add expense drawer: Repeat defaults to 1 mo with no Off pill (tap the active interval again to make one-time), steady 3 smart categories + More drill-down with zero mid-typing jump, in-place calendar (no clipped row 31, Today/Tomorrow for reminders), and quiet disabled button until ready',
      'Quiet empty reminders card & outlined Due soon Add chip so the Voice Orb remains the clear primary action',
      'English & Hindi shown by default with other languages on demand (plus honest voice/menu notes), automatic Urdu RTL layout sync, and theme-matched Opening Splash & Error screen',
    ],
  },
  {
    version: '11.8.1',
    items: [
      'Clean white checkmarks and unified pill toggle switches everywhere (replaced dark native checkboxes)',
      'Smarter Edit entry: quiet Save until you make a change, calm 2-step Delete, tactile Added today animation, single collapsible Category & Repeat rows with zero triple-highlighting or clipped labels, and Add reminder title',
      '4-state filter pills: tapping a quick item pill highlights its parent category with a crisp outline ring',
      'In-place drill-down pickers inside Settings, Voice confirm, and CSV Import (no stacked popups) with flush bottom-anchored sheets and fluid widths on wide screens',
      '13 major Indian languages with native script + English subtitles and searchable filtering',
      'Smooth animated theme-switching transition, calm auto-save indicator on Monthly budget, reorganized Privacy & FAQ (collapsed by default, plain-English copy), and matching empty Reminders card on home & sheet',
      'Dynamic regional festival greetings (India & worldwide holidays by currency) in the open header space plus a clean 1-screen Year in Review summary (Dec 18 – Jan 15)',
    ],
  },
  {
    version: '11.8.0',
    items: [
      'One unified category system everywhere (added real Investments & Kids & Family categories across parser, Add/Edit picker, charts, CSV export/import, and cloud rules)',
      'Voice Orb and Search now share the same engine — asking for an item or category by voice finds and filters matching entries with count and total, aligned to Mon–Sun This Week',
      'Adaptive filter pills hide 0-entry tabs automatically, auto-show newly used categories, and center the active pill clear of edge fades; Top spending legend displays every active category',
      '3-day upcoming reminder lookahead with 1-click Add right on desktop (and a calm + Add reminder slot when empty); cleaner mobile Details discovery row',
      'Cleaner Excel (CSV) backups: removed redundant Type column and empty Payment Mode column, and exported readable category labels',
      'Responsive fluid layouts across phone, tablet, laptop, desktop, and installed PWA — hidden mobile outer scrollbar, natural list flow, generous dock clearance, and theme-matched Privacy & FAQ styling',
    ],
  },
  {
    version: '11.7.7',
    items: [
      'Separate dashed card for More in <Category> in Search with a clear label (Same category · not in total) and dimmed styling so it never looks like a date divider or direct match',
      'Direct search matches now highlight the matched word (e.g. Tea) so you can instantly see why an item matched',
      'Faster 2–3 click expansion with one clean button (Show 12 more → Show all 10 more, no duplicate button or noisy left counter) and zero scroll jump',
      'Fixed-order zero-jump grids in both Personalize (2×5) and Add/Edit category picker (3×3) — tapping/untapping highlights in place without swapping or clipping cards',
    ],
  },
  {
    version: '11.7.6',
    items: [
      'Inline list summary: entry count & total now sit right beside the first date header (DEC 20), and 0 direct matches sits beside MORE IN <CATEGORY>',
      'Voice dock collapses its idle floating spacer above the mic so more expenses fit on screen',
      'Compact home spacing, date headers, and expense rows (1–2 more entries visible on phones without scrolling)',
      'Compact Hero Details (single-line Today / Budget left pairs, shorter Top spending label, tighter budget bar & forecast spacing)',
      'Due reminder card moves Add onto row 1 for half the height; Add/Edit Repeat sits inline on one row',
      'Tighter spacing across Reminders (inline count), Voice confirm, Personalize, Settings, Version History, Privacy FAQ, Import, Empty filter card, and Desktop Upcoming reminders',
    ],
  },
  {
    version: '11.7.5',
    items: [
      'Selected-first category picker in Add/Edit: selected category stays pinned at the top with fixed-order choices below (zero random order, zero jumping)',
      'Built-in dark calendar date picker (Today / Yesterday quick buttons) replacing unreliable browser date popups',
      'Smarter Search: word-start matching stops false Settings/reminder hits, real saved expenses appear first, search bar stays steady height, and placeholder fits cleanly',
      'Compact 6-entry browsing & 5 direct search matches before Show more so More in <Category> stays visible on phone screens',
      'Honest totals & empty states: All and category tabs match the displayed month card, Today/This Week hide on past months, true Mon–Sun This Week, consistent count/total line (including 0 entries & 0 direct matches), and Same as last month on ties',
      'Full-height blank-area horizontal swipe across tabs, mobile Details auto-collapses on filter/search, and swipe clears active chart/shortcut filters smoothly',
      'Voice confirmation now opens direct Category & Payment mode pickers instead of blind cycling; hints and quick prices sit below inputs so boxes never jump while typing',
      'Added Investments & Kids & Family to Personalize with dynamic responsive layout (2 cols phone, 3 tablet, 5 laptop) and tighter low-scroll sheet spacing',
    ],
  },
  {
    version: '11.7.4',
    items: [
      'Standardized every sheet onto one layout: background scroll lock, clean header (Title + ×), and pinned full-width bottom button',
      'Replaced all raw browser dropdowns with dark in-app picker sheets (searchable Currency, clean Language & CSV pickers)',
      'Monthly budget On/Off switch, ranked Settings order, inline entry count, matching Recover/Restore fonts & honest Danger zone colors',
      'Add/Edit entry now uses your phone’s native number pad (no duplicate keypad or clipped Date row) + compact category row with Other top-right',
      'Smooth Check for update overlay (never suddenly reloads when already up to date) + autoComplete off across all forms/inputs',
      'Desktop Hero puts month switcher cleanly on row 1 & removes redundant Month pace card; synced household cleaning words (mopping, harpic, phenyl, vim, lizol)',
      'Cleaner Reminders empty state, single-button Voice preview sheet, calm Feedback form, and permanent LESSONS.md bug diary',
    ],
  },
  {
    version: '11.7.3',
    items: [
      'Smart split Search: direct matches & honest total on top, related items cleanly separated under More in <Category>',
      'Short-query guard (1–2 letters match word-starts only) & Search now scans all months even while viewing a past month',
      'Calm neutral gray styling for inactive shortcut chips (e.g. Uber ×) & hide conflicting temp category tab while searching',
      'Optional Ask when unsure toggle in Settings: highlights category picker once for new words and remembers your choice',
      'Neutral midday timestamp for backdated entries & grocery alias updated to Household',
    ],
  },
  {
    version: '11.7.2',
    items: [
      'Persistent offline sync queue (survives closing or restarting while offline) with calm Saved feedback',
      'Standardized adaptive motion tokens, low-power device mode, background tab pause, and off-screen row virtualization',
      'Smart Mic Help adapts for embedded previews (Copy link), iOS Safari, Android Chrome, and desktop + keyboard-mic fallback tip',
      'Cleaner Home screen: time & payment mode tucked inside Edit entry, month comparison inside Details, calmer VoiceDock & CategoryBar',
    ],
  },
  {
    version: '11.7.1',
    items: [
      'Dynamic @theme type scale (rem/clamp, respects phone DPI/font size) & true 3-level ink contrast across every screen',
      'Exact-day expense headers (TODAY, YESTERDAY, DEC 20) so dates never repeat on rows',
      'Shared high-contrast ToastBanner (wraps cleanly so Reminder/Undo messages never cut off)',
      'Standardized Reminders sheet onto the same compact grouped list-row style as Home & Settings',
      'Renamed Groceries label to Household + expanded daily Indian household & bill auto-categorize words',
    ],
  },
  {
    version: '11.7.0',
    items: [
      'Unified design system across every screen (6-step type scale, 3-level ink hierarchy, consistent radii)',
      'All modals unified onto shared SheetShell with swipe-down dismiss',
      'Tap or hover the budget progress bar to reveal % used & % left',
      'Calmer Month pace card, wider desktop left column (420px), and distinct category vs. date ink',
      'Revamped Add/Edit entry drawer: plain header, decimal (.) keypad (hold ⌫ to clear), 3×3 category grid, slim date row, safer footer Delete & Add again today',
      'Revamped Settings sheet: priority-ordered grouped cards, top-right Refresh update button, and readable 12px version link',
    ],
  },
  {
    version: '11.6.1',
    items: [
      'Dynamic viewport-fit desktop split layout (only the expense list scrolls)',
      'Auto-measured bottom dock clearance (zero hardcoded spacing, zero phantom scrollbar)',
      'Subtle desktop-only Month pace card (daily avg, safe pace, biggest expense) & Upcoming reminders preview',
    ],
  },
  {
    version: '11.6.0',
    items: [
      'Exact entry time display (e.g. Today, 5:02 PM) & day/time search (milk 24 dec, milk 5pm)',
      'Add again today button inside entry editor + top 4 frequent 1-tap chips in + drawer',
      'Seamless reminder highlight trail (2s confirmation + tap to view, Settings dot, Reminders New glow)',
      'Saved reminders appear inside Search dropdown',
      'Adding/editing a past-month entry stays on that month instead of jumping back',
      'Seamless Settings back-navigation from sub-screens',
      'Import/Restore/Snapshot jumps to newest imported entry & highlights it',
      'Inline Currency confirmation inside Settings',
      'Tappable Version History & Future List sheet',
      'Shared CSS design tokens, reusable SheetShell component & lazy-loaded modals',
    ],
  },
  {
    version: '11.5.0',
    items: [
      'Indian household, grocery, utility, recharge & delivery app emojis (cooked vs raw guards)',
      'Past-year dates visible on entries (e.g. Dec 12, 2025)',
      'Multi-word search, Hinglish synonyms & year/month filtering (cylinder 2025)',
      'Active filter pill auto-scroll, temp-pill swipe guard & Bills & Utilities label sync',
      'Quiet next-month estimate (median of last 3 completed months inside Details)',
      'Recurring reminders: Once, 1 mo, 3 mo, 6 mo, and 1 yr (+ voice cues & Firestore rules)',
      'Play Store-ready 3-slide welcome intro',
    ],
  },
  {
    version: '11.4.7',
    items: [
      'Temporary active removable category pill right after This Week',
      'Plans & Fun chart bar clicks map to existing pills',
    ],
  },
  {
    version: '11.4.6',
    items: ['Tiny festive cap/badge accent on opening splash & header logo'],
  },
  {
    version: '11.4.5',
    items: ['Seasonal & festival greetings moved into opening splash screen'],
  },
  {
    version: '11.4.4',
    items: [
      'Category bar filters every category & dims unselected legend items',
      'Read-only budget figures to stop accidental Settings jumps',
    ],
  },
  {
    version: '11.4.3',
    items: [
      'Updated pill on edited entries (vs Just added)',
      'Bills renamed to Bills & Utilities',
      'All 9 categories always visible in manual editor',
      'Disabled month arrow tooltip (No older entries)',
    ],
  },
  {
    version: '11.4.2',
    items: [
      'Removed competing Search mic button',
      'Month swipe skips empty months & Back to this month stays visible',
      'Swipe-down dismiss checks scrollTop <= 2 on sheets',
      'Synced 15s highlight glow & faster 180ms transitions',
    ],
  },
  {
    version: '11.4.1',
    items: [
      'Mobile search polish & VoiceDock hides while searching',
      'Double-tap Android Back to exit',
      'Nothing yet shown instead of ₹0 on Today',
    ],
  },
  {
    version: '11.4',
    items: [
      'Real-data-only Search suggestions',
      'Year-as-amount voice guard (2026/2027 never save as amount)',
      'On-device CSV import from another app',
    ],
  },
  {
    version: '11.3.2',
    items: ['Consented crash reporting with repeat-crash loop breaker'],
  },
  {
    version: '11.3',
    items: [
      'Zero-loss cloud sync & last-3 local safety snapshots',
      'Unit-price "each" voice parser (e.g. 3 items 50 each)',
    ],
  },
  {
    version: '11.2',
    items: ['Future & monthly recurring reminders with anchor-day clamping'],
  },
] as const;

export const FUTURE_LIST: ReadonlyArray<string> = [
  'Note-only / variable-amount reminders (no forced amount)',
  'Bookmark star toggle inside entry popup & Saved filter pill',
  'Optional extra memo field on an entry',
  'Break up App.tsx into smaller modular hooks & components',
  'Direct Google Sheets live sync (requires Drive/Sheets OAuth review)',
  'Dedicated Statistics view',
] as const;
