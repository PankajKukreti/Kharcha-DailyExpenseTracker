export interface VersionLogEntry {
  version: string;
  items: string[];
}

// Single source of truth for Version History & Future List (shown in Settings -> Version)
// Keep entries short, user-facing feature names so anyone can scan what changed.
export const VERSION_HISTORY: ReadonlyArray<VersionLogEntry> = [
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
  'Unify remaining older modals onto shared SheetShell & design tokens',
  'Direct Google Sheets live sync (requires Drive/Sheets OAuth review)',
  'Dedicated Statistics view',
] as const;
