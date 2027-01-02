import fs from 'node:fs';
import path from 'node:path';
import { sanitizeDiagnosticText } from '../src/lib/diagnostics';
import { resolveSeasonalTheme } from '../src/lib/seasonalTheme';
import { getSmartEmoji } from '../src/data/categories';
import {
  classifySearchMatch,
  findAliasMatch,
  formatReadableDate,
  formatReadableDateTime,
  formatReadableTime,
  parseVoiceInput,
  smartSearchMatches,
  toLocalDateISO,
} from '../src/lib/parser';
import { tryAnswerInAppQuestion } from '../src/lib/voiceAssistant';
import {
  clampDayToMonth,
  computeNextDueDate,
  detectFutureOrRecurringCue,
  normalizeReminders,
} from '../src/lib/reminders';
import {
  applyCsvMapping,
  guessCsvMapping,
  parseCsvTable,
} from '../src/lib/csvImport';
import {
  buildSmartSearchSuggestions,
  createDefaultSettings,
  createTransaction,
  mergeSafeSettings,
  mergeTransactions,
  parseBackupJSON,
  parseBackupOrCSV,
  Transaction,
} from '../src/lib/store';

let passed = 0;
let failed = 0;

function check(name: string, fn: () => void): void {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  FAIL  ${name} -> ${msg}`);
  }
}

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

console.log('\nKharcha Pre-Ship Safety & QA Suite\n');

// 1. Cloud settings merge crash protection (prevents v11.3 crash loop!)
check('Cloud settings with explicit undefined keys never wipe local categories', () => {
  const base = {
    ...createDefaultSettings('INR'),
    selectedInterests: ['commute'],
    customQuickItems: { Transport: ['Auto', 'Petrol'] },
  };
  const legacyCloud = {
    currency: 'INR',
    language: 'en' as const,
    monthlyBudget: 25000,
    autoListenOnOpen: undefined,
    soundEnabled: undefined,
    voiceRepliesEnabled: undefined,
    hasCompletedOnboarding: true,
    hasSeenGuide: true,
    accentTheme: undefined,
    selectedInterests: undefined,
    customQuickItems: undefined,
  };
  const merged = mergeSafeSettings(base, legacyCloud as Partial<typeof base>);
  assert(merged.monthlyBudget === 25000, 'Expected cloud budget to apply');
  assert(merged.selectedInterests[0] === 'commute', 'Local selectedInterests vanished');
  assert(
    Object.values(merged.customQuickItems).flat().join(',') === 'Auto,Petrol',
    'Local customQuickItems vanished'
  );
});

check('Cloud settings with null/corrupt fields never throw on Object.values()', () => {
  const base = {
    ...createDefaultSettings('INR'),
    selectedInterests: ['food'],
    customQuickItems: { Food: ['Tea'] },
  };
  const corrupt = {
    selectedInterests: null,
    customQuickItems: null,
    monthlyBudget: Number.NaN,
    currency: 'invalid',
  } as unknown as Partial<typeof base>;
  const merged = mergeSafeSettings(base, corrupt);
  assert(merged.currency === 'INR', 'Invalid currency overwrote valid currency');
  assert(merged.monthlyBudget === 0, 'NaN budget survived');
  assert(Object.values(merged.customQuickItems).flat().join(',') === 'Tea', 'Lost quick items');
});

check('Empty cloud arrays/objects preserve existing local categories', () => {
  const base = {
    ...createDefaultSettings('INR'),
    selectedInterests: ['commute'],
    customQuickItems: { Transport: ['Metro'] },
  };
  const merged = mergeSafeSettings(base, { selectedInterests: [], customQuickItems: {} });
  assert(merged.selectedInterests[0] === 'commute', 'Empty cloud wiped selectedInterests');
  assert(merged.customQuickItems.Transport?.[0] === 'Metro', 'Empty cloud wiped customQuickItems');
});

// 2. Merge & backup restore safety (zero-loss invariants)
check('mergeTransactions never deletes existing entries and deduplicates matches', () => {
  const a: Transaction = {
    id: 't1',
    amount: 120,
    type: 'expense',
    category: 'Food',
    note: 'Lunch',
    date: '2026-12-20',
    createdAt: 1000,
  };
  const b: Transaction = {
    id: 't2',
    amount: 500,
    type: 'expense',
    category: 'Transport',
    note: 'Fuel',
    date: '2026-12-21',
    createdAt: 2000,
  };
  const dupA: Transaction = { ...a, id: 't1_copy' };
  const { merged, addedCount } = mergeTransactions([a], [dupA, b]);
  assert(merged.length === 2, `Expected 2 entries, got ${merged.length}`);
  assert(addedCount === 1, `Expected 1 added entry, got ${addedCount}`);
});

check('JSON and CSV backup parsers safely reject garbage and keep valid entries', () => {
  const fallback = createDefaultSettings('INR');
  assert(parseBackupOrCSV('', fallback) === null, 'Empty input should return null');
  assert(parseBackupOrCSV('not a backup', fallback) === null, 'Garbage input should return null');
  const csv = [
    'Date,Type,Category,Note,Payment Mode,Amount (INR)',
    '2026-12-20,expense,Food,Lunch,UPI/Online,250.00',
  ].join('\n');
  const fromCsv = parseBackupOrCSV(csv, fallback);
  assert(fromCsv && fromCsv.transactions.length === 1, 'Valid CSV failed to parse');
  assert(fromCsv!.transactions[0].amount === 250, 'CSV amount mismatch');

  const jsonState = parseBackupJSON(
    JSON.stringify({
      transactions: [
        { id: 'x', amount: 80, category: 'Transport', note: 'Auto', date: '2026-12-22' },
      ],
      settings: { currency: 'INR', customQuickItems: null, selectedInterests: null },
    })
  );
  assert(jsonState !== null, 'Valid JSON backup returned null');
  assert(
    typeof jsonState!.settings.customQuickItems === 'object' &&
      jsonState!.settings.customQuickItems !== null,
    'JSON restore produced unsafe customQuickItems'
  );
});

// 3. Voice parser & smart 3-month past vs future date window
check('Recent past date ("12th December add 500 for lunch") logs as past expense', () => {
  const text = '12th December add 500 for lunch';
  const cue = detectFutureOrRecurringCue(text);
  assert(cue === null, `Expected null cue for past date, got ${JSON.stringify(cue)}`);
  const res = parseVoiceInput(text, 'INR', []);
  assert(res.kind === 'transaction', `Expected transaction, got ${res.kind}`);
  if (res.kind === 'transaction') {
    assert(res.data.amount === 500, 'Expected amount 500');
    assert(res.data.note === 'Lunch', `Expected clean note "Lunch", got "${res.data.note}"`);
  }
});

check('Hinglish phrase ("Auto ka 80 rupaye diya") parses cleanly', () => {
  const res = parseVoiceInput('Auto ka 80 rupaye diya', 'INR', []);
  assert(res.kind === 'transaction', `Expected transaction, got ${res.kind}`);
  if (res.kind === 'transaction') {
    assert(res.data.amount === 80, 'Expected amount 80');
    assert(res.data.category === 'Transport', 'Expected Transport category');
  }
});

check('Unit-price "each" prompts for count when missing & multiplies when given', () => {
  const missingQty = parseVoiceInput('Kinder Joy at rupees 50 each', 'INR', []);
  assert(missingQty.kind === 'needs_quantity', `Expected needs_quantity, got ${missingQty.kind}`);
  if (missingQty.kind === 'needs_quantity') {
    assert(missingQty.unitPrice === 50, 'Expected unitPrice 50');
  }
  const withQty = parseVoiceInput('3 Kinder Joy 50 each', 'INR', []);
  assert(withQty.kind === 'transaction', `Expected transaction, got ${withQty.kind}`);
  if (withQty.kind === 'transaction') {
    assert(withQty.data.amount === 150, `Expected 150, got ${withQty.data.amount}`);
  }
});

check('Multi-expense sentence splits cleanly into separate items', () => {
  const res = parseVoiceInput('Paid 300 for petrol and 120 for milk', 'INR', []);
  assert(res.kind === 'transactions', `Expected transactions, got ${res.kind}`);
  if (res.kind === 'transactions') {
    assert(res.items.length === 2, `Expected 2 split items, got ${res.items.length}`);
  }
});

check('Future date with explicit year & recurring cue create reminders', () => {
  const nextYear = new Date().getFullYear() + 1;
  const future = detectFutureOrRecurringCue(`1 Jan ${nextYear} rent 15000`);
  assert(future && future.dueDate === `${nextYear}-01-01` && future.repeat === 'once', 'Future cue failed');
  const monthly = detectFutureOrRecurringCue('Netflix 649 every month');
  assert(monthly && monthly.repeat === 'monthly', 'Monthly cue failed');
});

check('Incomplete / garbage inputs never crash or save 0', () => {
  const noAmt = parseVoiceInput('Bought movie tickets', 'INR', []);
  assert(noAmt.kind !== 'transaction', 'Missing amount should not save transaction');
  const chatter = parseVoiceInput('Hello testing mic', 'INR', []);
  assert(chatter.kind !== 'transaction', 'Chatter should not save transaction');
});

// 4. Reminders anchorDay clamping
check('Reminder anchorDay 31 clamps cleanly to Feb 28 and rejects invalid entries', () => {
  assert(clampDayToMonth(2027, 1, 31) === '2027-02-28', 'Expected Feb 28 clamp');
  const normalized = normalizeReminders([
    { id: 'r1', note: 'Rent', amount: 15000, category: 'Bills', dueDate: '2027-01-31', anchorDay: 31, repeat: 'monthly' },
    { id: 'bad', note: 'Broken', amount: -5, dueDate: 'not-a-date' },
  ]);
  assert(normalized.length === 1, `Expected 1 valid reminder, got ${normalized.length}`);
});

// 5. Privacy-safe diagnostics sanitizer
check('Crash diagnostic sanitizer redacts emails, query strings, and long tokens', () => {
  const clean = sanitizeDiagnosticText(
    'Failed for user test.person@gmail.com at https://example.com/auth?token=secret123 uid_1234567890123456789012345'
  );
  assert(!clean.includes('test.person@gmail.com'), 'Email was not redacted');
  assert(!clean.includes('secret123'), 'URL query token was not redacted');
  assert(!clean.includes('uid_1234567890123456789012345'), 'Long token was not redacted');
});

// 6. Static source guardrails to prevent unsafe raw settings spreads from returning
check('Source code contains zero unsafe raw cloudSettings/snap.settings spreads', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
    }
  };
  walk(srcRoot);
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    if (/\.\.\.\s*\(?\s*(target\.cloudSettings|snap\.settings)/.test(content)) {
      throw new Error(`Unsafe raw settings spread found in ${path.relative(process.cwd(), file)}`);
    }
  }
});

// 7. v11.4 Real-data-only Search suggestions (never suggest 0-match terms like UPI)
check('Smart search suggests only real saved entries and puts learned searches first', () => {
  const list: Transaction[] = [
    { id: '1', amount: 600, type: 'expense', category: 'Other', note: 'Diaper Cost', date: '2026-12-22', createdAt: 200 },
    { id: '2', amount: 180, type: 'expense', category: 'Food', note: 'Lunch', date: '2026-12-20', createdAt: 150 },
    { id: '3', amount: 900, type: 'expense', category: 'Bills', note: 'Internet Bill', date: '2026-11-15', createdAt: 100 },
  ];
  const emptyQuery = buildSmartSearchSuggestions(
    list,
    '',
    [
      { term: 'UPI', count: 10, lastUsed: 999 }, // should be ignored — 0 matches!
      { term: 'Internet Bill', count: 3, lastUsed: 500 },
    ],
    5
  );
  assert(!emptyQuery.includes('UPI'), 'Returned 0-match suggestion "UPI"');
  assert(emptyQuery[0] === 'Internet Bill', `Expected learned match first, got ${emptyQuery[0]}`);
  assert(emptyQuery.includes('Diaper Cost'), 'Missing recent real entry');
});

// 8. v11.4 Year-as-amount guard
check('Spoken years (2026/2027) never save as an expense amount', () => {
  const bare = parseVoiceInput('December 2026', 'INR', []);
  assert(bare.kind !== 'transaction', 'Year 2026 should not save as ₹2,026');
  const withAmt = parseVoiceInput('12 Dec 2026 lunch 500', 'INR', []);
  assert(withAmt.kind === 'transaction' && withAmt.data.amount === 500, 'Expected amount 500');
});

// 9. v11.4 Smart on-device CSV import (bank banner, debit/credit, semicolon, income skip)
check('Smart CSV import handles bank headers, Debit/Credit, and skips income rows', () => {
  const messyBankCsv = [
    'Statement Export - Account XXXX',
    '',
    'Txn Date;Description;Debit;Credit;Type',
    '23/12/2026;Zomato Lunch;350.00;;Debit',
    '22/12/2026;Salary Credit;;50,000.00;Credit',
    '21/12/2026;Metro Card;₹1,200.00;;Debit',
  ].join('\n');
  const table = parseCsvTable(messyBankCsv);
  assert(table !== null, 'Failed to parse messy bank CSV');
  assert(table!.delimiter === ';', `Expected semicolon delimiter, got ${table!.delimiter}`);
  const mapping = guessCsvMapping(table!);
  const result = applyCsvMapping(table!, mapping);
  assert(result.transactions.length === 2, `Expected 2 expenses, got ${result.transactions.length}`);
  assert(result.skippedIncome >= 1, `Expected credit row skipped, got ${result.skippedIncome}`);
  assert(result.transactions.some((t) => t.amount === 1200), 'Expected ₹1,200 parsed cleanly');
});

// 10. v11.4.1 Mobile home-screen UX guardrails
check('Mobile search, VoiceDock hide, Back double-tap exit, and no-zero Today guards stay intact', () => {
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  assert(appCode.includes('role="search"'), 'Missing <form role="search"> wrapper');
  assert(appCode.includes('type="search"'), 'Search input must use type="search"');
  assert(appCode.includes('autoComplete="off"'), 'Search input must disable autocomplete');
  assert(appCode.includes('spellCheck={false}'), 'Search input must disable spellcheck');
  assert(
    appCode.includes('!searchFocused && !searchQuery.trim()'),
    'VoiceDock must stay hidden whenever search is active or has text'
  );
  assert(
    appCode.includes('max-h-[min(380px,52vh)]') && appCode.includes('no-scrollbar'),
    'Search dropdown must cap height cleanly with no visible scrollbar'
  );
  assert(appCode.includes('Press back again to exit'), 'Missing Android Back double-tap exit guard');
  assert(heroCode.includes('Nothing yet'), 'HeroDashboard must show "Nothing yet" instead of ₹0');
});

// 11. v11.4.2 Swipe, Search mic removal, highlight sync, and modal scroll-dismiss guardrails
check('Search mic removed, month swipe skips empty months, and sheets guard scrollTop', () => {
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  const cssCode = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const privacyCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PrivacyFaqModal.tsx'), 'utf8');
  const remindersCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RemindersSheet.tsx'), 'utf8');
  const importCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ImportFromAppModal.tsx'), 'utf8');
  assert(!appCode.includes('searchVoiceRef') && !appCode.includes('searchVoiceActive'), 'Shared search voice flag must stay removed');
  assert(appCode.includes('availableMonths'), 'Month swipe must skip empty months via availableMonths');
  assert(heroCode.indexOf('backToThisMonth') < heroCode.indexOf('summary-accordion'), 'Back to this month must stay visible outside collapsed accordion');
  assert(cssCode.includes('entryHighlightGlow 15s'), 'Highlight glow CSS must match 15s HIGHLIGHT_DURATION_MS');
  const sheetShellCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SheetShell.tsx'), 'utf8');
  assert(privacyCode.includes('<SheetShell') && sheetShellCode.includes('scrollTop'), 'PrivacyFaqModal must use SheetShell with scrollTop dismiss guard');
  assert(remindersCode.includes('<SheetShell') && sheetShellCode.includes('scrollTop'), 'RemindersSheet must use SheetShell with scrollTop dismiss guard');
  assert(importCode.includes('<SheetShell') && sheetShellCode.includes('scrollTop'), 'ImportFromAppModal must use SheetShell with scrollTop dismiss guard');
});

// 12. v11.4.3 Updated pill, Bills & Utilities label, all categories visible, and disabled month arrow tooltip
check('Updated pill, Bills & Utilities label, full edit categories, and month tooltip stay intact', () => {
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const catCode = fs.readFileSync(path.resolve(process.cwd(), 'src/data/categories.ts'), 'utf8');
  const drawerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ManualEntryDrawer.tsx'), 'utf8');
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  assert(appCode.includes("highlightedReason === 'updated'"), 'Edited entries must display Updated pill');
  assert(appCode.includes("'updated'"), 'Edit handlers must pass updated reason to highlightNewEntry');
  assert(catCode.includes("label: 'Bills & Utilities'"), 'Bills category label must read Bills & Utilities');
  assert(!drawerCode.includes('preferred.has(id)'), 'ManualEntryDrawer must not hide categories by onboarding interest');
  assert(heroCode.includes('No older entries'), 'HeroDashboard disabled < arrow must explain No older entries');
});

// 13. v11.4.4 CategoryBar all-category filter + legend dimming, read-only budget, and 3-day festival resolver
check('CategoryBar allows every category, dims unselected legend, budget is read-only, and festival windows resolve accurately', () => {
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const barCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CategoryBar.tsx'), 'utf8');
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  const splashCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/OpeningSplash.tsx'), 'utf8');
  assert(appCode.includes('resolveCategoryFromLabelOrId'), 'CategoryBar filters must resolve via single-source categories helper');
  assert(appCode.includes('tempCategoryTab'), 'Missing temporary active pill for non-listed CategoryBar categories');
  assert(barCode.includes('isMuted ? 0.32 : 1'), 'Unselected CategoryBar legend items/dots must dim');
  assert(!heroCode.includes('onEditBudget'), 'HeroDashboard budget numbers must be read-only');
  assert(!appCode.includes('<SeasonalBackdrop'), 'Home screen must not mount continuous SeasonalBackdrop');
  assert(splashCode.includes('<SeasonalBackdrop'), 'OpeningSplash must render SeasonalBackdrop');
  assert(splashCode.includes('<FestiveLogoMark'), 'OpeningSplash must render FestiveLogoMark');
  assert(appCode.includes('<FestiveLogoMark'), 'Header logo must render FestiveLogoMark');
  assert(resolveSeasonalTheme(new Date(2026, 11, 27)).effect === 'christmas', 'Dec 27 should show christmas');
  assert(resolveSeasonalTheme(new Date(2026, 11, 27)).greeting === 'Merry Christmas', 'Dec 27 greeting mismatch');
  assert(resolveSeasonalTheme(new Date(2026, 11, 31)).effect === 'new_year', 'Dec 31 should show new_year');
  assert(resolveSeasonalTheme(new Date(2027, 0, 14)).effect === 'lohri', 'Jan 14 should show lohri');
  assert(resolveSeasonalTheme(new Date(2026, 10, 8)).effect === 'diwali', 'Nov 8 2026 should show diwali');
  assert(resolveSeasonalTheme(new Date(2027, 2, 23)).effect === 'holi', 'Mar 23 2027 should show holi');
  assert(resolveSeasonalTheme(new Date(2026, 5, 10)).effect === 'none', 'Plain summer day should show none');
  assert(resolveSeasonalTheme(new Date(2026, 5, 10), '?season=new_year').greeting === 'Happy New Year', 'Preview query param must override greeting');
});

// 14. v11.5.0 Indian emojis, past-year dates, multi-word/year search, 1m/3m/6m/1y reminders, estimate, and intro
check('v11.5.0 emojis, past-year dates, smart search, 1m-1y reminders, rules enum, and intro pass', () => {
  assert(getSmartEmoji('Reliance Aata Rice Dates', 'Groceries') === '🌾', 'Aata should match wheat emoji');
  assert(getSmartEmoji('Raw Rice', 'Groceries') === '🍚', 'Raw rice should match rice bowl');
  assert(getSmartEmoji('Dal', 'Groceries') === '🫘', 'Dry dal in Groceries should match beans');
  assert(getSmartEmoji('Dal Fry', 'Food') === '🍛', 'Dal Fry should match curry');
  assert(getSmartEmoji('Butter Chicken', 'Food') === '🍛', 'Butter Chicken must not match butter');
  assert(getSmartEmoji('Swiggy Pizza', 'Food') === '🍕', 'Swiggy Pizza must match pizza before Swiggy');
  assert(getSmartEmoji('Swiggy Order', 'Food') === '🛵', 'Plain Swiggy should match delivery scooter');
  assert(getSmartEmoji('Blinkit Milk', 'Groceries') === '🥛', 'Blinkit Milk must match milk before Blinkit');
  assert(getSmartEmoji('Blinkit', 'Groceries') === '🛒', 'Plain Blinkit should match cart');
  assert(getSmartEmoji('Gas Station', 'Transport') === '⛽', 'Gas Station must match fuel pump');
  assert(getSmartEmoji('LPG Cylinder', 'Bills') === '🔥', 'LPG Cylinder should match flame');
  assert(getSmartEmoji('Wiper Pocha', 'Groceries') === '🧹', 'Wiper Pocha should match broom');
  assert(getSmartEmoji('Phone Recharge', 'Bills') === '📱', 'Phone Recharge should match phone');

  assert(formatReadableDate('2025-12-12').includes('2025'), 'Past-year dates must display year');

  assert(
    smartSearchMatches({ note: 'LPG Cylinder', category: 'Bills', amount: 850, date: '2025-11-10' }, 'gas cylinder'),
    'Multi-word gas cylinder must match LPG Cylinder'
  );
  assert(
    smartSearchMatches({ note: 'LPG Cylinder', category: 'Bills', amount: 850, date: '2025-11-10' }, 'cylinder 2025'),
    'Year search must match entry date year'
  );
  assert(
    !smartSearchMatches({ note: 'LPG Cylinder', category: 'Bills', amount: 2025, date: '2026-11-10' }, 'cylinder 2025'),
    'Year search must NOT match amount 2025 on wrong year'
  );

  assert(
    computeNextDueDate('2026-01-15', 15, 'quarterly', '2026-01-15') === '2026-04-15',
    'Quarterly should advance +3 months'
  );
  assert(
    computeNextDueDate('2026-01-15', 15, 'half_yearly', '2026-01-15') === '2026-07-15',
    'Half-yearly should advance +6 months'
  );
  assert(
    computeNextDueDate('2024-02-29', 29, 'yearly', '2024-02-29') === '2025-02-28',
    'Yearly leap-day reminder should clamp safely to Feb 28'
  );
  assert(
    detectFutureOrRecurringCue('Insurance 12000 every year')?.repeat === 'yearly',
    'Voice cue every year should detect yearly'
  );
  assert(
    detectFutureOrRecurringCue('Gym 6000 every 6 months')?.repeat === 'half_yearly',
    'Voice cue every 6 months should detect half_yearly'
  );
  assert(
    detectFutureOrRecurringCue('Broadband 2400 every 3 months')?.repeat === 'quarterly',
    'Voice cue every 3 months should detect quarterly'
  );

  const rulesCode = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const guideCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/QuickGuideOverlay.tsx'), 'utf8');
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert(
    rulesCode.includes("'quarterly', 'half_yearly', 'yearly'"),
    'firestore.rules must permit all 5 reminder repeat options'
  );
  assert(guideCode.includes('Excel (CSV)') && guideCode.includes('Get Started'), 'QuickGuideOverlay must use updated intro copy');
  assert(heroCode.includes('Est. next month'), 'HeroDashboard must render next-month estimate line');
  assert(appCode.includes('scrollIntoView') && appCode.includes('getCategoryMeta(tab as CategoryId).label'), 'App.tsx must auto-scroll active pill and derive labels from getCategoryMeta');
});

// 15. v11.6.0 Modular tokens, SheetShell, Version History, MAP.md, exact time/date search, seamless reminder & repeat flows
check('v11.6.0 exact time, day/month/time search, modular shell, Version History, and seamless UX guards pass', () => {
  const eveTs = new Date(2026, 11, 24, 17, 30, 0).getTime();
  const mornTs = new Date(2026, 11, 24, 8, 15, 0).getTime();
  assert(formatReadableTime(eveTs).length > 0, 'formatReadableTime must return formatted time');
  assert(formatReadableDateTime('2025-12-24', eveTs).includes('2025'), 'formatReadableDateTime must include past year');

  assert(
    smartSearchMatches({ note: 'Milk', category: 'Groceries', amount: 60, date: '2026-12-24', createdAt: eveTs }, 'milk 24 dec'),
    'Day+month search "milk 24 dec" must match Dec 24 entry'
  );
  assert(
    !smartSearchMatches({ note: 'Milk', category: 'Groceries', amount: 60, date: '2026-12-23', createdAt: eveTs }, 'milk 24 dec'),
    'Day+month search "milk 24 dec" must reject Dec 23 entry'
  );
  assert(
    smartSearchMatches({ note: 'Milk', category: 'Groceries', amount: 60, date: '2026-12-24', createdAt: eveTs }, 'milk 5pm'),
    'Time search "milk 5pm" must match 17:30 entry'
  );
  assert(
    smartSearchMatches({ note: 'Milk', category: 'Groceries', amount: 60, date: '2026-12-24', createdAt: eveTs }, 'milk 5:30 pm'),
    'Spaced time search "milk 5:30 pm" must match 17:30 entry'
  );
  assert(
    !smartSearchMatches({ note: 'Milk', category: 'Groceries', amount: 60, date: '2026-12-24', createdAt: mornTs }, 'milk 5pm'),
    'Time search "milk 5pm" must reject 08:15 morning entry'
  );
  assert(
    smartSearchMatches({ note: 'Tea', category: 'Food', amount: 20, date: '2026-12-24', createdAt: mornTs }, 'morning'),
    'Bucket search "morning" must match 08:15 entry'
  );

  const cssCode = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const mapExists = fs.existsSync(path.resolve(process.cwd(), 'MAP.md'));
  const vhCode = fs.readFileSync(path.resolve(process.cwd(), 'src/data/versionHistory.ts'), 'utf8');
  const drawerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ManualEntryDrawer.tsx'), 'utf8');
  const settingsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SettingsModal.tsx'), 'utf8');
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

  assert(mapExists, 'MAP.md must exist');
  assert(cssCode.includes('--surface-sheet') && cssCode.includes('--radius-card'), 'CSS design tokens must be defined in src/index.css');
  assert(vhCode.includes('VERSION_HISTORY') && vhCode.includes('FUTURE_LIST') && vhCode.includes('11.6.0'), 'versionHistory.ts must export VERSION_HISTORY and FUTURE_LIST with 11.6.0');
  assert(drawerCode.includes('Add again today') && !drawerCode.includes('frequentItems.slice(0, 4)'), 'ManualEntryDrawer must include Add again today without top frequent-item clutter');
  assert(settingsCode.includes('onOpenVersionHistory') && settingsCode.includes('onOpenReminders'), 'SettingsModal must link Version History and Reminders');
  assert(appCode.includes('lazy(') && appCode.includes('returnToSettingsRef') && appCode.includes('targetDateISO') && appCode.includes('pendingReminderHighlightId'), 'App.tsx must include lazy modals, Settings return ref, targetDateISO, and reminder breadcrumb');
});

// 16. v11.6.1 Dynamic viewport height, ResizeObserver dock clearance, and subtle desktop-only insights panel
check('v11.6.1 dynamic dock clearance, desktop split scroll, and desktop-only insights guards pass', () => {
  const dockCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/VoiceDock.tsx'), 'utf8');
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const panelCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DesktopInsightsPanel.tsx'), 'utf8');
  assert(dockCode.includes('ResizeObserver') && dockCode.includes('onHeightChange'), 'VoiceDock must dynamically measure height via ResizeObserver');
  assert(appCode.includes('--dock-clearance') && appCode.includes('lg:h-[100dvh] lg:overflow-hidden'), 'App.tsx must use dynamic --dock-clearance and desktop split-scroll shell');
  const panelNoComments = panelCode.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  assert(panelNoComments.includes('hidden flex-col gap-3 lg:flex') && panelNoComments.includes('Due soon') && panelNoComments.includes('Upcoming') && !panelNoComments.includes('Month pace'), 'DesktopInsightsPanel must be desktop-only with Due soon / Upcoming reminders only');
  assert(!panelCode.includes('Est. next month') && !panelCode.includes('Budget left'), 'DesktopInsightsPanel must not repeat HeroDashboard metrics');
});

// 17. v11.7.0 Unified design tokens, all modals on SheetShell, decimal keypad, priority Settings & budget % bar
check('v11.7.0 unified design tokens, SheetShell modals, decimal keypad, and layout polish guards pass', () => {
  const cssCode = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const drawerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ManualEntryDrawer.tsx'), 'utf8');
  const dueCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DueReminderCard.tsx'), 'utf8');
  const settingsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SettingsModal.tsx'), 'utf8');
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  const feedbackCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/FeedbackModal.tsx'), 'utf8');
  const privacyCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PrivacyFaqModal.tsx'), 'utf8');
  const micHelpCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MicHelpModal.tsx'), 'utf8');
  const importCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ImportFromAppModal.tsx'), 'utf8');
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

  for (const token of [
    '--text-hero',
    '--text-title',
    '--text-body',
    '--text-ui',
    '--text-meta',
    '--text-badge',
    '--color-ink-primary',
    '--color-ink-secondary',
    '--color-ink-muted',
  ]) {
    assert(cssCode.includes(token), `Missing @theme token ${token} in src/index.css`);
  }

  assert(!drawerCode.includes('Math.round(initial'), 'ManualEntryDrawer must not round initial decimal amounts');
  assert(!dueCode.includes('Math.round(reminder.amount)'), 'DueReminderCard must preserve decimal reminder amounts');
  assert(drawerCode.includes('<SheetShell') && drawerCode.includes('inputMode="decimal"') && drawerCode.includes('smartThreeCategories') && drawerCode.includes("t(language, 'editEntry')"), 'ManualEntryDrawer must use SheetShell, decimal input, 3 smart categories, and plain edit header');
  assert(!drawerCode.includes('Edit ${note.trim()}'), 'ManualEntryDrawer header must not duplicate the item name');
  assert(drawerCode.includes('Add again today') && drawerCode.includes("t(language, 'deleteBtn')"), 'ManualEntryDrawer footer must include Add again today and Delete');

  assert(settingsCode.includes('<SheetShell') && settingsCode.includes('RefreshCw') && settingsCode.includes('Money'), 'SettingsModal must use SheetShell, RefreshCw update action, and Money group');
  assert(heroCode.includes('% used') && heroCode.includes('% left') && heroCode.includes('% over'), 'HeroDashboard budget bar must show % used and % left/% over');

  assert(feedbackCode.includes('<SheetShell'), 'FeedbackModal must use SheetShell');
  assert(privacyCode.includes('<SheetShell'), 'PrivacyFaqModal must use SheetShell');
  assert(micHelpCode.includes('<SheetShell'), 'MicHelpModal must use SheetShell');
  assert(importCode.includes('<SheetShell'), 'ImportFromAppModal must use SheetShell');

  assert(appCode.includes('minmax(360px,430px)') && appCode.includes('text-ink-secondary'), 'App.tsx must use fluid desktop column and distinct category ink');
});

// 18. v11.7.1 Anti-regression guardrails: ban broken Tailwind v4 var(--type/ink) utilities, day-grouping, ToastBanner, Reminders, Household keywords
check('v11.7.1 @theme CSS safety, no repeated dates, ToastBanner, Reminders & Household guards pass', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, out);
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  for (const file of walk(srcRoot)) {
    const content = fs.readFileSync(file, 'utf8');
    assert(
      !content.includes('text-[var(--type-') && !content.includes('text-[var(--ink-'),
      `Broken Tailwind v4 ambiguous token found in ${path.relative(process.cwd(), file)} — use @theme text-* classes`
    );
  }

  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const toastCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ToastBanner.tsx'), 'utf8');
  const remCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RemindersSheet.tsx'), 'utf8');
  const catCode = fs.readFileSync(path.resolve(process.cwd(), 'src/data/categories.ts'), 'utf8');

  assert(appCode.includes('list[idx - 1].date !== tx.date'), 'App.tsx must group expenses by exact day');
  assert(!appCode.includes('formatReadableDateTime('), 'App.tsx list must not repeat date inside every row');
  assert(toastCode.includes('line-clamp-2') && appCode.includes('<ToastBanner'), 'ToastBanner must wrap up to 2 lines and be reused in App.tsx');
  assert(remCode.includes('titleMeta={reminders.length > 0') && remCode.includes('divide-y divide-[var(--border-subtle)]'), 'RemindersSheet must use compact inline titleMeta count and grouped inset rows');
  assert(catCode.includes("label: 'Household'"), 'Groceries category display label must read Household');

  for (const [phrase, expectedCat] of [
    ['Maid salary 3000', 'Groceries'],
    ['Laundry 180', 'Groceries'],
    ['Pocha 120', 'Groceries'],
    ['Diapers 650', 'Kids'],
    ['Aata 420', 'Groceries'],
    ['Dahi 45', 'Groceries'],
    ['DTH 350', 'Bills'],
    ['DTH bill 350', 'Bills'],
    ['Postpaid bill 599', 'Bills'],
  ] as const) {
    const parsed = parseVoiceInput(phrase, 'INR', []);
    assert(
      parsed.kind === 'transaction' && parsed.data.category === expectedCat,
      `Expected "${phrase}" -> ${expectedCat}, got ${JSON.stringify(parsed)}`
    );
  }

  // Verify compiled CSS bundle (when dist/assets exists) emits real font-size & color rules
  const distAssetsDir = path.resolve(process.cwd(), 'dist/assets');
  if (fs.existsSync(distAssetsDir)) {
    const cssFiles = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.css'));
    if (cssFiles.length > 0) {
      const bundle = cssFiles.map((f) => fs.readFileSync(path.join(distAssetsDir, f), 'utf8')).join('\n');
      assert(/\.text-meta\s*\{[^}]*font-size\s*:/.test(bundle), 'Compiled .text-meta must set font-size');
      assert(/\.text-ink-muted\s*\{[^}]*color\s*:/.test(bundle), 'Compiled .text-ink-muted must set color');
      assert(!/\.text-meta\s*\{[^}]*color\s*:/.test(bundle), 'Compiled .text-meta must NOT set color');
    }
  }
});

// 19. v11.7.2 Persistent offline queue, adaptive motion, preview-safe mic help, and Home declutter
check('v11.7.2 offline queue, adaptive motion, mic help adaptation, and Home declutter guards pass', () => {
  const cssCode = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const hapticsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/haptics.ts'), 'utf8');
  const queueCode = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/offlineQueue.ts'), 'utf8');
  const micCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MicHelpModal.tsx'), 'utf8');
  const drawerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ManualEntryDrawer.tsx'), 'utf8');
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  const barCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CategoryBar.tsx'), 'utf8');
  const dockCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/VoiceDock.tsx'), 'utf8');
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

  assert(cssCode.includes('--motion-fast') && cssCode.includes('--motion-sheet') && cssCode.includes('--ease-standard'), 'Shared motion tokens must exist in src/index.css');
  assert(cssCode.includes('tx-row-cv') && cssCode.includes("data-app-hidden='true'") && cssCode.includes("data-motion='lite'"), 'CSS must include content-visibility, hidden pause, and lite-device mode');
  const reducedBlock = cssCode.slice(cssCode.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert(reducedBlock.includes('.animate-toast-in'), 'prefers-reduced-motion must include .animate-toast-in');

  assert(hapticsCode.includes('initAdaptiveMotion') && hapticsCode.includes('prefersReducedMotion'), 'haptics.ts must expose initAdaptiveMotion and respect reduced motion');
  assert(queueCode.includes('kharcha_sync_queue_v1') && queueCode.includes('parsed.uid !== uid'), 'offlineQueue.ts must scope persisted queue per signed-in uid');

  assert(micCode.includes('window.self !== window.top') && micCode.includes('Copy link') && !/ai studio|gemini/i.test(micCode), 'MicHelpModal must detect embedded previews without platform/AI branding');
  assert(drawerCode.includes('Added ${label}') && drawerCode.includes('formatReadableDateTime('), 'ManualEntryDrawer edit mode must show Added timestamp metadata');
  assert(!appCode.includes('formatReadableTime(') && !appCode.includes('offlineNotice') && !appCode.includes('will sync to Google when online'), 'Home screen must stay decluttered with calm saved feedback');
  assert(appCode.includes('persistPendingQueue') && appCode.includes('loadOfflineQueue') && appCode.includes('clearOfflineQueue'), 'App.tsx must persist, hydrate, and clear offline queue');
  assert(appCode.includes('hideIdleLabel='), 'App.tsx must hide idle VoiceDock label for experienced users');
  assert(heroCode.indexOf('less than last month') > heroCode.indexOf('summary-accordion'), 'HeroDashboard must tuck last-month comparison inside Details');
  assert(!heroCode.includes('median of last 3 months'), 'HeroDashboard estimate line must stay compact');
  assert(!barCode.includes('Tap a category to filter'), 'CategoryBar must omit redundant helper label');
  assert(dockCode.includes('hideIdleLabel'), 'VoiceDock must support hideIdleLabel');
});

// 20. v11.7.3 Strict split Search (direct vs related), short-query guard, neutral shortcut chips, backdated midday, askWhenUnsure
check('v11.7.3 split search, short-query guard, Household alias, backdated time & ask-to-learn pass', () => {
  // Tea vs Chai vs Dining/Peanut
  assert(
    classifySearchMatch({ note: 'Tea', category: 'Food', amount: 12 }, 'Tea') === 'direct',
    'Tea must be a direct match for "Tea"'
  );
  assert(
    classifySearchMatch({ note: 'Chai', category: 'Food', amount: 20 }, 'Tea') === 'direct',
    'Chai must be a direct synonym match for "Tea"'
  );
  assert(
    classifySearchMatch({ note: 'Dining', category: 'Food', amount: 500 }, 'Tea') === 'related',
    'Dining must be separated as related for "Tea"'
  );
  assert(
    classifySearchMatch({ note: 'Peanut', category: 'Food', amount: 50 }, 'Tea') === 'related',
    'Peanut must be separated as related for "Tea"'
  );
  assert(
    classifySearchMatch({ note: 'Uber', category: 'Transport', amount: 180 }, 'Tea') === 'none',
    'Uber must not match "Tea"'
  );

  // Explicit category display labels are direct matches
  assert(
    classifySearchMatch({ note: 'Maid', category: 'Groceries', amount: 3000 }, 'Household') === 'direct',
    'Household category search must directly match Groceries entries'
  );
  assert(
    classifySearchMatch({ note: 'Netflix', category: 'Subscriptions', amount: 649 }, 'Plans') === 'direct',
    'Plans category search must directly match Subscriptions entries'
  );

  // Short-query guard (1-2 letters match ONLY direct word-starts)
  assert(
    classifySearchMatch({ note: 'Tea', category: 'Food', amount: 12 }, 't') === 'direct',
    'Single letter "t" must match "Tea"'
  );
  assert(
    classifySearchMatch({ note: 'Dining', category: 'Food', amount: 500 }, 't') === 'none',
    'Single letter "t" must NOT match "Dining"'
  );
  assert(
    classifySearchMatch({ note: 'Tea', category: 'Food', amount: 12 }, 'c') === 'none',
    'Single letter "c" must NOT alias-match "Tea" via "chai"'
  );

  // Household alias sync
  assert(
    findAliasMatch('grocery')?.canonical === 'Household',
    'grocery alias should canonicalize to Household'
  );

  // Backdated entry gets neutral local midday timestamp instead of current clock time
  const backdated = createTransaction({
    amount: 100,
    type: 'expense',
    category: 'Food',
    note: 'Lunch',
    date: '2025-11-15',
  });
  assert(new Date(backdated.createdAt).getHours() === 12, 'Backdated entry must use neutral midday hour');

  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const settingsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SettingsModal.tsx'), 'utf8');
  const drawerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ManualEntryDrawer.tsx'), 'utf8');
  assert(appCode.includes('relatedSearchTransactions') && appCode.includes('More in '), 'App.tsx must render separated More in <Category> section');
  assert(appCode.includes('tempCategoryTab && !searchQuery.trim()'), 'App.tsx must hide tempCategoryTab while searching');
  assert(!appCode.includes("boxShadow: 'inset 0 0 0 1px var(--accent-soft)'"), 'Inactive personalized shortcut chips must stay neutral gray');
  assert(settingsCode.includes('Ask when unsure') && settingsCode.includes('askWhenUnsure'), 'SettingsModal must include Ask when unsure toggle');
  assert(drawerCode.includes('isUnsureCategory') && drawerCode.includes('Tap one to remember it'), 'ManualEntryDrawer must include Ask-to-learn category prompt');
});

// 21. v11.7.4 Systemic anti-regression checks (locked to LESSONS.md!)
check('v11.7.4 zero raw <select>, scroll lock, autoComplete off, smooth update, Household cleaning, Settings order & standardized sheets pass', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, out);
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  for (const file of walk(srcRoot)) {
    const content = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    assert(!/<select\b/.test(content), `Raw browser <select> found in ${path.relative(process.cwd(), file)} — use OptionPickerSheet`);
  }

  // Docs & diary exist
  assert(fs.existsSync(path.resolve(process.cwd(), 'LESSONS.md')), 'LESSONS.md diary must exist');
  assert(fs.existsSync(path.resolve(process.cwd(), 'DESIGN.md')), 'DESIGN.md blueprint must exist');

  // Shared background scroll lock wired into every overlay
  const sheetCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SheetShell.tsx'), 'utf8');
  const voiceCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/VoiceConfirmSheet.tsx'), 'utf8');
  const guideCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/QuickGuideOverlay.tsx'), 'utf8');
  const rotateCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RotateNotice.tsx'), 'utf8');
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  for (const [label, code] of [
    ['SheetShell', sheetCode],
    ['VoiceConfirmSheet', voiceCode],
    ['QuickGuideOverlay', guideCode],
    ['RotateNotice', rotateCode],
    ['App.tsx', appCode],
  ] as const) {
    assert(code.includes('useBodyScrollLock('), `${label} must lock background scroll with useBodyScrollLock`);
  }
  assert(sheetCode.includes('footer?:') && sheetCode.includes('titleMeta?:'), 'SheetShell must provide footer and inline titleMeta slots');

  // autoComplete="off" across inputs/forms
  const drawerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ManualEntryDrawer.tsx'), 'utf8');
  const settingsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SettingsModal.tsx'), 'utf8');
  const dueCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DueReminderCard.tsx'), 'utf8');
  const feedbackCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/FeedbackModal.tsx'), 'utf8');
  const pickerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/OptionPickerSheet.tsx'), 'utf8');
  for (const [label, code] of [
    ['ManualEntryDrawer', drawerCode],
    ['SettingsModal', settingsCode],
    ['VoiceConfirmSheet', voiceCode],
    ['DueReminderCard', dueCode],
    ['FeedbackModal', feedbackCode],
    ['OptionPickerSheet', pickerCode],
  ] as const) {
    assert(code.includes('autoComplete="off"'), `${label} inputs/forms must set autoComplete="off"`);
  }

  // No duplicate 12-key pad in ManualEntryDrawer; Other top-right when expanded
  const catsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/data/categories.ts'), 'utf8');
  assert(!drawerCode.includes('KEYPAD_KEYS'), 'ManualEntryDrawer must use native phone numeric keyboard (no duplicate KEYPAD_KEYS)');
  assert(drawerCode.includes('EXPENSE_CATEGORY_ORDER') && catsCode.includes("'Food',\n  'Transport',\n  'Other'"), 'ManualEntryDrawer must use unified EXPENSE_CATEGORY_ORDER with Other top-right');

  // Smooth update check overlay (no blind sudden reload)
  assert(settingsCode.includes('Checking for updates…') && settingsCode.includes("You're up to date") && settingsCode.includes('r.waiting || r.installing'), 'SettingsModal Check for update must show calm checking state and only reload when a new build exists');

  // Settings order, Budget On/Off switch, matching Recover/Restore font, honest Danger zone
  assert(settingsCode.includes('titleMeta={isSubView ? undefined : titleMeta}') && settingsCode.includes('Toggle monthly budget') && settingsCode.includes('Danger zone'), 'SettingsModal must include inline titleMeta, Budget On/Off switch, and isolated Danger zone');
  assert(settingsCode.includes('text-ui font-semibold text-[var(--accent-text)]') && settingsCode.includes('OptionPickerList'), 'SettingsModal Recover/Restore must match text-ui font size and use in-place OptionPickerList');

  // Standardized sheets: Reminders empty CTA, MicHelp single button, Feedback segmented bar & Answer box
  const remCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RemindersSheet.tsx'), 'utf8');
  const micCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MicHelpModal.tsx'), 'utf8');
  assert(!remCode.includes('Netflix 649') && remCode.includes('No reminders yet') && remCode.includes('footer={footer}'), 'RemindersSheet must remove Netflix example copy and use standardized footer CTA');
  assert(micCode.includes('footer={footer}') && !micCode.includes('<span>Close</span>'), 'MicHelpModal must keep single full-width primary button in footer without duplicate Close button');
  assert(feedbackCode.includes('footer={footer}') && feedbackCode.includes('placeholder="Answer"') && !feedbackCode.includes('placeholder="?"'), 'FeedbackModal must use pinned footer Send button and readable Answer box');

  // RotateNotice & App inline dialogs use @theme tokens (no hardcoded pixel font sizes)
  assert(!/text-\[(1[0-9]|20)(\.5)?px\]/.test(rotateCode), 'RotateNotice must use @theme typography tokens instead of hardcoded pixel sizes');
  const dialogSection = appCode.slice(appCode.indexOf('Restore Choice Modal'), appCode.indexOf('Feedback Sheet'));
  assert(!/text-\[(1[0-9]|20)(\.5)?px\]/.test(dialogSection), 'App.tsx inline dialogs must use @theme typography tokens instead of hardcoded pixel sizes');

  // Household cleaning words synced between emoji & category detection
  for (const phrase of ['Mopping Other Stuff 1500', 'Cleaning 300', 'Harpic 95', 'Phenyl 120', 'Vim liquid 80', 'Sweeping 200']) {
    const parsed = parseVoiceInput(phrase, 'INR', []);
    assert(parsed.kind === 'transaction' && parsed.data.category === 'Groceries', `Expected "${phrase}" -> Groceries (Household), got ${JSON.stringify(parsed)}`);
  }

  // Zero-shift budget %, calm over-budget tone, toggle-off filters, blank-click reset, multi-use settings search, no Select-All delete, Off repeat label, SheetShell min-h-0
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  const remindersLibCode = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/reminders.ts'), 'utf8');
  const i18nCode = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/i18n.ts'), 'utf8');
  assert(!heroCode.includes('{showBudgetPct && (') && heroCode.includes("opacity-100' : 'opacity-0'"), 'HeroDashboard budget % must fade in Row 2 with zero layout shift');
  assert(!heroCode.includes("isOverBudget ? 'text-[#FB7185]'"), 'HeroDashboard over-budget indicator must stay calm amber/white instead of screaming red');
  assert(appCode.includes("active && tab !== 'All' ? 'All' : tab") && appCode.includes('handleBlankSurfaceClick'), 'App.tsx must toggle active filter tabs off and reset filters on blank-surface click');
  assert(!appCode.includes('toggleSelectAll') && !appCode.includes('aria-label="Select all"'), 'App.tsx multi-select must not offer risky 1-click Select All delete');
  assert(appCode.includes('matchSettingsSearch') && settingsCode.includes('highlightSetting') && settingsCode.includes('data-setting-id="language"'), 'Search must find and highlight Settings rows');
  assert(sheetCode.includes('min-h-0 flex-1 overflow-y-auto'), 'SheetShell scroll body must include min-h-0 so tall sheets always scroll');
  assert(remindersLibCode.includes("shortLabel: 'Off'") && remindersLibCode.includes("return 'One-time'"), 'Repeat row must use clear Off / One-time labels instead of confusing Once');
  assert(i18nCode.includes('Search expenses or notes…'), 'Search placeholder must stay short and mention expenses and notes');
  assert(drawerCode.includes('InlineDatePicker') && !/type="date"/.test(drawerCode), 'ManualEntryDrawer must use in-place InlineDatePicker instead of stacked popup or fragile native type="date"');
  const onboardingCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/InterestOnboarding.tsx'), 'utf8');
  assert(catsCode.includes("id: 'investments'") && catsCode.includes("id: 'kids'"), 'INTEREST_PRESETS must include Investments and Kids & Family');
  assert(onboardingCode.includes('min-h-0 flex-1 grid-cols-2'), 'InterestOnboarding grid must include min-h-0 for smooth scrolling');
  assert(appCode.includes('setMobileSummaryExpanded(false)'), 'App.tsx must auto-collapse mobile Details on filter/search');
  // Fixed-order zero-jump category grids in both Add/Edit (A-Z, Other last) and Personalize (habit-first snapshot on mount, zero teleporting on tap)
  assert(drawerCode.includes('[...EXPENSE_CATEGORY_ORDER]') && !drawerCode.includes('EXPENSE_CATEGORY_ORDER.filter'), 'ManualEntryDrawer must use one fixed-order category list (no slot swapping on tap)');
  assert(!onboardingCode.includes('Selected ({selected.length})') && onboardingCode.includes('orderedPresets.map'), 'InterestOnboarding must use one fixed-order grid (no teleporting between Selected and More)');
  // Suggestions sit BELOW inputs so typing never shifts inputs under user finger
  assert(drawerCode.indexOf('name="kharcha-note-entry"') < drawerCode.indexOf('{typedSuggestions.length > 0'), 'ManualEntryDrawer note suggestions must render below note input');
  assert(drawerCode.indexOf('name="kharcha-amount-entry"') < drawerCode.indexOf('{quickPriceOptions.length > 0'), 'ManualEntryDrawer quick prices must render below amount input');
  // VoiceConfirmSheet uses direct in-place OptionPickerList instead of blind cycling or stacked popup
  const voiceConfirmCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/VoiceConfirmSheet.tsx'), 'utf8');
  assert(voiceConfirmCode.includes('<OptionPickerList') && !voiceConfirmCode.includes('pauseAndCycleMode'), 'VoiceConfirmSheet must use direct in-place OptionPickerList instead of blind cycling');
  // Steady hero spent amount size on mobile Details toggle
  assert(!heroCode.includes("mobileExpanded\n                ? 'text-hero'"), 'HeroDashboard amount size must remain steady when toggling mobile Details');
  // OptionPickerSheet prefers word-start prefix matches
  assert(pickerCode.includes('isWordStart'), 'OptionPickerSheet must prioritize word-start matches');
  // Stable search input height + expenses ranked above settings
  assert(!appCode.includes('min-h-[54px] border-[var(--accent-bright)]'), 'Search input must keep constant min-h-[48px] height on focus');
  assert(appCode.indexOf('{searchSuggestions.map') < appCode.indexOf('{matchingSettings.map'), 'Real saved expenses must render above Settings in search dropdown');
  // Full-height blank swipe zone below empty/short filter cards + unclipped search placeholder
  assert(appCode.includes('min-h-[44dvh] flex-1 space-y-3'), 'Transaction list wrapper must cover blank area below empty card for horizontal swipe');
  assert(appCode.includes("searchQuery ? 'pr-12' : 'pr-4'"), 'Search input must use pr-4 when clear button is hidden so placeholder fits cleanly');
  assert(appCode.includes('const PAGE_SIZE = 14;') && appCode.includes('const SEARCH_PAGE_SIZE = 6;') && appCode.includes('hasInlineDirectMore'), 'App.tsx must use natural 14-entry pagination / 6 direct search matches before More in <Category>');
  assert(appCode.includes('isInCurrentWeek(tx.date)') && appCode.includes('weekCount > todayCount'), 'App.tsx must use Mon-Sun current week and hide Today/This Week when empty or redundant');
  assert(appCode.includes('if (!tx.date.startsWith(selectedMonth)) continue;'), 'Current-month list & category tabs must match HeroDashboard month total');
  assert(appCode.includes('0 direct matches') && appCode.includes('Nothing logged today') && appCode.includes('Nothing logged this week'), 'App.tsx must show consistent summary counts and contextual empty states');
  assert(heroCode.includes('Same as last month'), 'HeroDashboard must display Same as last month on exact ties');
  assert(heroCode.includes('onClick={onToggleMobileExpand}') && heroCode.includes('lg:pointer-events-none'), 'HeroDashboard Row 1 label must toggle mobile Details on tap');
  // Strict word-start Settings search (no 'pea' matching 'repeat'/'appearance'/'speak')
  assert(settingsCode.includes('function matchesWordStart('), 'matchSettingsSearch must use word-start prefix matching');
  assert(smartSearchMatches({ note: 'Peanuts Half Kg', category: 'Food', amount: 100 }, 'peanut'), 'Peanuts Half Kg must match search "peanut"');
  // Compact zero-waste layout guards (v11.7.6)
  const dockCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/VoiceDock.tsx'), 'utf8');
  const remindersSheetCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RemindersSheet.tsx'), 'utf8');
  assert(appCode.includes('idx === 0 && (') && appCode.includes('filteredTotal, state.settings.currency'), 'App.tsx must show entry count & total inline inside the first date header row');
  assert(dockCode.includes('{(isLive || isProcessing || Boolean(statusHint)) && ('), 'VoiceDock must collapse its empty live pill spacer when idle');
  assert(dueCode.includes('{!editingAmount && (') && remindersSheetCode.includes('titleMeta={reminders.length > 0'), 'DueReminderCard must place Add inline on row 1 and RemindersSheet must use inline titleMeta count');
  // v11.7.7 distinct More in <Category> card, match highlight & 2-3 click zero-jump pagination
  assert(appCode.includes('border-dashed border-white/[0.14]') && appCode.includes('} related'), 'More in <Category> must render in its own dashed card with concise related count');
  assert(appCode.includes('function renderHighlightedMatch(') && appCode.includes('function getNextExpandLimit(') && appCode.includes('expandWithoutJump'), 'App.tsx must highlight direct search matches and use zero-jump progressive expansion');
  assert(appCode.includes('Scroll back to top') && appCode.includes('showScrollTop'), 'App.tsx must include a subtle scroll-to-top pill for long lists');
  assert(!/>\s*Show all\s*<\/button>/.test(appCode) && !appCode.includes("({rem} {t(lang, 'left')})"), 'App.tsx must use one clean expand button per list (no duplicate Show all button or noisy (X left) suffix)');
});

// 22. v11.8.0 Single-source unified backbone checks
check('v11.8.0 single-source categories, Investments/Kids, Voice+Search parity, smart CSV, full CategoryBar, 3-day reminders & theme tokens pass', () => {
  const storeCode = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/store.ts'), 'utf8');
  const voiceCode = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/voiceAssistant.ts'), 'utf8');
  const barCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CategoryBar.tsx'), 'utf8');
  const privacyCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PrivacyFaqModal.tsx'), 'utf8');
  const guideCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/QuickGuideOverlay.tsx'), 'utf8');
  const panelCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DesktopInsightsPanel.tsx'), 'utf8');
  const cssCode = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const rulesCode = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

  // Real Investments & Kids classification + Gas cylinder -> Bills
  for (const [phrase, expectedCat] of [
    ['NPS Investment 500', 'Investments'],
    ['Zerodha Broking 100', 'Investments'],
    ['Diaper Cost 600', 'Kids'],
    ['Diapers 1014', 'Kids'],
    ['School fees 2500', 'Kids'],
    ['Gas cylinder 900', 'Bills'],
  ] as const) {
    const parsed = parseVoiceInput(phrase, 'INR', []);
    assert(
      parsed.kind === 'transaction' && parsed.data.category === expectedCat,
      `Expected "${phrase}" -> ${expectedCat}, got ${JSON.stringify(parsed)}`
    );
  }

  // No duplicate hardcoded category lists in store/voice/App
  assert(!storeCode.includes('const VALID_CATEGORIES = new Set'), 'store.ts must reuse resolveCategoryFromLabelOrId');
  assert(!voiceCode.includes('CATEGORY_WORDS'), 'voiceAssistant.ts must reuse CATEGORIES instead of duplicate CATEGORY_WORDS');
  assert(voiceCode.includes('classifySearchMatch') && voiceCode.includes('isInCurrentWeek') && voiceCode.includes('searchQueryToApply'), 'Voice Orb must share Search engine and Mon-Sun week');
  assert(!appCode.includes('CATEGORY_FILTER_ORDER'), 'App.tsx must derive filter tabs from EXPENSE_CATEGORY_ORDER and real entries');
  assert(rulesCode.includes("'Investments'") && rulesCode.includes("'Kids'"), 'firestore.rules must permit Investments and Kids');

  // Smart CSV export without dead Type column
  assert(!storeCode.includes("'Type', 'Category'"), 'CSV export must omit redundant Type column');
  assert(storeCode.includes('hasPaymentModes') && storeCode.includes('getCategoryMeta(tx.category).label'), 'CSV export must skip empty Payment Mode column and export readable labels');

  // Full CategoryBar legend, theme-tokenized PrivacyFaqModal, 3-day reminders & mobile scrollbar hide
  assert(!barCode.includes('breakdown.slice(0, 5)'), 'CategoryBar legend must show all active categories without top-5 cutoff');
  assert(!privacyCode.includes('#34D399') && !privacyCode.includes('#A7F3D0') && privacyCode.includes('var(--accent-text)'), 'PrivacyFaqModal must use active theme tokens instead of hardcoded green');
  assert(!guideCode.includes('on your phone') && guideCode.includes('this device'), 'QuickGuideOverlay must use device-agnostic copy');
  assert(panelCode.includes('getUpcomingRemindersWithinDays') && panelCode.includes('onQuickAddReminder') && panelCode.includes('EmptyRemindersCard'), 'DesktopInsightsPanel must provide 3-day lookahead with 1-click Add and shared EmptyRemindersCard');
  assert(cssCode.includes('@media (max-width: 1023px)') && cssCode.includes('scrollbar-width: none'), 'src/index.css must hide outer scrollbar on mobile/installed PWA');
});

// 23. v11.8.1 Polish, contrast, hierarchy, 13 languages, 4-state pills & Year in Review guards
check('v11.8.1 polish pass: zero native checkboxes, flush sheets, in-place drill-down, 4-state pills, 13 languages, collapsed FAQ, dirty Save & Year in Review', () => {
  const componentsDir = path.resolve(process.cwd(), 'src/components');
  for (const file of fs.readdirSync(componentsDir)) {
    if (!file.endsWith('.tsx')) continue;
    const code = fs.readFileSync(path.join(componentsDir, file), 'utf8');
    assert(!code.includes('type="checkbox"'), `${file} must use accessible role="switch" pill toggles instead of native type="checkbox"`);
  }

  const sheetCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SheetShell.tsx'), 'utf8');
  const settingsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SettingsModal.tsx'), 'utf8');
  const voiceConfirmCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/VoiceConfirmSheet.tsx'), 'utf8');
  const importCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ImportFromAppModal.tsx'), 'utf8');
  const drawerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ManualEntryDrawer.tsx'), 'utf8');
  const privacyCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PrivacyFaqModal.tsx'), 'utf8');
  const remCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RemindersSheet.tsx'), 'utf8');
  const i18nCode = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/i18n.ts'), 'utf8');
  const seasonCode = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/seasonalTheme.ts'), 'utf8');
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

  // Flush bottom-anchored SheetShell with right-aligned headerMeta
  assert(sheetCode.includes('headerMeta?:') && sheetCode.includes('items-end justify-center') && !sheetCode.includes('sm:items-center'), 'SheetShell must anchor flush bottom-edge across viewports and support headerMeta');

  // In-place drill-down pickers (zero stacked bottom sheets)
  for (const [label, code] of [
    ['SettingsModal', settingsCode],
    ['VoiceConfirmSheet', voiceConfirmCode],
    ['ImportFromAppModal', importCode],
  ] as const) {
    assert(code.includes('OptionPickerList') && !code.includes('<OptionPickerSheet'), `${label} must drill down in-place with OptionPickerList instead of stacking OptionPickerSheet`);
  }

  // ImportFromAppModal preserves ambiguous date order toggle
  assert(importCode.includes('table.hasAmbiguousDates') && importCode.includes('DD/MM/YYYY'), 'ImportFromAppModal must preserve DD/MM vs MM/DD date order toggle');

  // 13 Indian languages with native script + English subtitle + speech locale
  assert(i18nCode.includes('englishName') && i18nCode.includes("'mr'") && i18nCode.includes("'bn'") && i18nCode.includes("'ta'") && i18nCode.includes("'te'") && i18nCode.includes("'gu'") && i18nCode.includes("'kn'") && i18nCode.includes("'ml'") && i18nCode.includes("'pa'") && i18nCode.includes("'or'") && i18nCode.includes("'ur'") && i18nCode.includes("'as'"), 'i18n.ts must support 13 Indian languages with English subtitles');

  // Calm Privacy FAQ (collapsed by default, grouped headings, no paid AI jargon)
  assert(!/paid AI/i.test(privacyCode) && privacyCode.includes('useState<string | null>(null)'), 'PrivacyFaqModal must start collapsed and omit paid AI jargon');

  // ManualEntryDrawer dirty-state Save, Add reminder title, headerMeta & tactile Added today
  assert(drawerCode.includes('hasChanges') && drawerCode.includes("headerMeta={subView === 'form' ? editSubtitle : undefined}") && drawerCode.includes('Add reminder') && drawerCode.includes('Added today'), 'ManualEntryDrawer must gate Update entry on hasChanges, show Add reminder title, headerMeta, and Added today feedback');

  // Smooth theme transition overlay & shared EmptyRemindersCard
  assert(settingsCode.includes('themeTransition'), 'SettingsModal must animate theme switches with themeTransition overlay');
  assert(remCode.includes('export function EmptyRemindersCard'), 'RemindersSheet must export shared EmptyRemindersCard');

  // 4-state filter pills, dynamic regional greetings, Year in Review & fluid dialogs
  assert(appCode.includes('relatedParentCategories') && appCode.includes('data-pill-state='), 'App.tsx must highlight related parent categories with 4th outline state');
  assert(seasonCode.includes('isYearInReviewWindow') && seasonCode.includes('resolveRegionalGreeting'), 'seasonalTheme.ts must export isYearInReviewWindow and resolveRegionalGreeting');
  assert(appCode.includes('showYearReview') && appCode.includes('yearInReviewData') && appCode.includes('max-w-[min(460px,92vw)]'), 'App.tsx must provide Year in Review modal and fluid dialog widths');
});

// 24. v11.8.2 Dead-space header strip, 3-step Year in Review, calm Add reminder, quiet CTA, language/RTL & theme sync
check('v11.8.2 header dead-space strip, 3-step Year in Review, calm Add reminder (1 mo default, no Off pill, 3 smart cats, in-place calendar), quiet home CTA & RTL/theme sync', () => {
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const drawerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ManualEntryDrawer.tsx'), 'utf8');
  const guideCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/QuickGuideOverlay.tsx'), 'utf8');
  const panelCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DesktopInsightsPanel.tsx'), 'utf8');
  const splashCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/OpeningSplash.tsx'), 'utf8');
  const errCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ErrorBoundary.tsx'), 'utf8');

  // Single-row editorial greeting/recap strip INSIDE <header> (no extra row below)
  const mainHeaderStart = appCode.indexOf('<header className="mb-2.5 flex items-center');
  const mainHeaderEnd = appCode.indexOf('</header>', mainHeaderStart);
  assert(mainHeaderStart > 0 && mainHeaderEnd > mainHeaderStart, 'Main <header> block must exist in App.tsx');
  const mainHeaderBlock = appCode.slice(mainHeaderStart, mainHeaderEnd);
  assert(mainHeaderBlock.includes('View recap') && mainHeaderBlock.includes('yearInReviewData'), 'Editorial recap strip must live inside main <header> between logo and profile');

  // 3-step swipeable Year in Review with single-month fallback, real repeats (>= 2) & Eye privacy toggle
  assert(appCode.includes('yearReviewHideAmounts') && appCode.includes('isSingleMonth') && appCode.includes('repeatedItems') && appCode.includes('TOTAL_RECAP_STEPS'), 'Year in Review must support 3 swipeable steps, single-month fallback, real repeats, and hide-amounts toggle');

  // Calm Add reminder: default 'monthly', 4 intervals without 'Off' pill, steady 3 smart categories + More drill-down, in-place InlineDatePicker
  assert(drawerCode.includes('RECURRING_INTERVAL_OPTIONS') && drawerCode.includes("o.value !== 'once'") && drawerCode.includes('smartThreeCategories') && drawerCode.includes('<InlineDatePicker'), 'ManualEntryDrawer must use 4 repeat intervals (no Off pill), 3 smart categories, and in-place InlineDatePicker');
  assert(drawerCode.includes("forceReminderMode ? 'monthly' : 'once'") || drawerCode.includes("'monthly'"), 'ManualEntryDrawer must default reminder repeat to monthly (1 mo)');

  // Quiet home screen empty reminders CTA so Voice Orb stays the sole primary action
  assert(panelCode.includes('variant="quiet"'), 'DesktopInsightsPanel must use quiet EmptyRemindersCard variant');

  // Quiet neutral header strip (no orange glow/border shout)
  assert(mainHeaderBlock.includes('bg-white/[0.03]') && mainHeaderBlock.includes('border-white/[0.08]') && !mainHeaderBlock.includes('var(--accent-ring)'), 'Header recap pill must stay calm neutral without orange glow border');

  // Useful multi-color recap cards (real meta.color bars, calm neutral button, 1-tap filter & Remind, zero apology copy)
  assert(appCode.includes('handleFilterFromRecap') && appCode.includes('handleRemindFromRecap') && appCode.includes('backgroundColor: meta.color') && !appCode.includes('No repeated items yet'), 'Recap cards must use real category colors, offer 1-tap filter & Remind, and remove apology copy');

  // Larger, balanced Name input inside ManualEntryDrawer
  assert(drawerCode.includes('min-h-[56px]') && drawerCode.includes('text-[clamp(1.125rem,4.2vw,1.3rem)]'), 'ManualEntryDrawer Name input must be enlarged and balanced with Amount');

  // English & Hindi default + expandable More languages, RTL sync, and themed Splash/ErrorBoundary
  assert(guideCode.includes('showMoreLangs'), 'QuickGuideOverlay must default to English & Hindi with expandable More languages');
  assert(appCode.includes("root.dir = lang === 'ur' ? 'rtl' : 'ltr'") && appCode.includes('root.dataset.theme'), 'App.tsx must sync html lang, dir (RTL for Urdu), and dataset.theme globally');
  assert(splashCode.includes('var(--orb-1)') && splashCode.includes('var(--accent-text)') && !splashCode.includes('#F59E0B'), 'OpeningSplash must follow active theme CSS tokens instead of hardcoded orange');
  assert(errCode.includes('var(--accent)') && errCode.includes('var(--accent-text)') && !errCode.includes('#EA580C'), 'ErrorBoundary must follow active theme CSS tokens instead of hardcoded orange');
});

// 25. v11.8.4 Shortcut pill direct/related split, All months honesty, Settings calm rows & mobile color/breathing room
check('v11.8.4 shortcut pill direct/related split, All months label, neutral Save as sheet, compact mobile color strip & quiet DueReminder Add', () => {
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  const settingsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SettingsModal.tsx'), 'utf8');
  const dueCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DueReminderCard.tsx'), 'utf8');

  // Shortcut pills must separate direct vs related via classifySearchMatch (never put Policy Kid under Gym direct matches)
  assert(appCode.includes('classifySearchMatch(tx, pill)') && appCode.includes('filteredTransactions.some((item) => !item.date.startsWith(selectedMonth))'), 'selectedPills must split direct/related matches and display All months · whenever outside selectedMonth');

  // Neutral Save as sheet row & clean single-line Ask when unsure copy
  assert(settingsCode.includes('Ask once for new words & remember') && !settingsCode.includes('<span>Save as sheet</span>\n                </span>\n                <ChevronRight className="h-4 w-4 text-[var(--accent-text)]"'), 'SettingsModal must neutralize Save as sheet row and prevent orphan word wrap on Ask when unsure');

  // Single clean budget bar at rest (no stacked unlabeled second bar) + category dots + calm DueReminderCard Add button
  assert(!heroCode.includes('compactCategoryBarSlot') && !appCode.includes('compactCategoryBarSlot'), 'HeroDashboard must not stack a second unlabeled category bar below the budget bar at rest');
  assert(appCode.includes('getCategoryMeta(tab as CategoryId).color'), 'Filter pills must show subtle category color dots');
  assert(dueCode.includes("boxShadow: 'inset 0 0 0 1px var(--accent-ring)'"), 'DueReminderCard Add button must use calm outlined pill styling');
});

// 26. v11.9.0 Searchable memo/tag, smart Policy routing, multi-select Filter sheet, zero-empty pills, A-Z/habit pickers, Search scrim & Hero/Settings/Recap polish
check('v11.9.0 searchable memo/tag, Policy routing, CategoryFilterSheet, zero-empty pills, A-Z/habit pickers, Search scrim & Hero/Settings/Recap polish', () => {
  const burgerMemo = parseVoiceInput('add burger 150 with note for party', 'INR', []);
  assert(
    burgerMemo.kind === 'transaction' &&
      burgerMemo.data.amount === 150 &&
      burgerMemo.data.note.toLowerCase().includes('burger') &&
      !/with\s+note/i.test(burgerMemo.data.note) &&
      burgerMemo.data.memo === 'for party',
    `Expected memo "for party" cleanly separated from Burger note, got ${JSON.stringify(burgerMemo)}`
  );

  const policyKid = parseVoiceInput('policy kid 5000', 'INR', []);
  assert(
    policyKid.kind === 'transaction' && policyKid.data.category === 'Kids',
    `Expected "policy kid 5000" -> Kids, got ${JSON.stringify(policyKid)}`
  );

  const licBill = parseVoiceInput('lic premium 2000', 'INR', []);
  assert(
    licBill.kind === 'transaction' && licBill.data.category === 'Bills',
    `Expected "lic premium 2000" -> Bills, got ${JSON.stringify(licBill)}`
  );

  const healthIns = parseVoiceInput('health insurance 3000', 'INR', []);
  assert(
    healthIns.kind === 'transaction' && healthIns.data.category === 'Health',
    `Expected "health insurance 3000" -> Health, got ${JSON.stringify(healthIns)}`
  );

  // Memo must be searchable as a direct match in Search bar AND Voice Orb
  const memoTx = {
    id: 'tx_memo_test',
    amount: 150,
    type: 'expense' as const,
    category: 'Food' as const,
    note: 'Burger',
    memo: 'for party',
    date: toLocalDateISO(),
    createdAt: Date.now(),
  };
  assert(
    classifySearchMatch(memoTx, 'party') === 'direct',
    'classifySearchMatch must find optional memo/tag words as direct matches'
  );
  const voiceMemoSearch = tryAnswerInAppQuestion(
    'search tagged party',
    { spentToday: 150, spentThisMonth: 150, monthlyBudget: 0, remainingBalance: 0, daysLeft: 10, breakdown: [] },
    [memoTx],
    'INR'
  );
  assert(
    Boolean(voiceMemoSearch && voiceMemoSearch.searchQueryToApply?.toLowerCase() === 'party'),
    `Voice Orb search must find memo tags cleanly, got ${JSON.stringify(voiceMemoSearch)}`
  );

  const rulesCode = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const filterSheetCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CategoryFilterSheet.tsx'), 'utf8');
  const drawerCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ManualEntryDrawer.tsx'), 'utf8');
  const interestCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/InterestOnboarding.tsx'), 'utf8');
  const heroCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroDashboard.tsx'), 'utf8');
  const settingsCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SettingsModal.tsx'), 'utf8');
  const appCode = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

  assert(rulesCode.includes("'memo'"), 'firestore.rules must allow optional memo field on expenses');
  assert(filterSheetCode.includes('Only') && filterSheetCode.includes('Hide') && filterSheetCode.includes('Show {previewStats.count}'), 'CategoryFilterSheet must provide Only/Hide multi-select filtering with live preview CTA');
  assert(drawerCode.includes('Note or tag') && drawerCode.includes("if (a === 'Other') return 1"), 'ManualEntryDrawer must include optional Note/tag field and A-Z Category picker (Other last)');
  assert(interestCode.includes('orderedPresets') && interestCode.includes('counts.get(b.category)'), 'InterestOnboarding must snapshot habit-first order with A-Z fallback');
  assert(heroCode.includes('new Date().getDate() > 5') && heroCode.includes('flex-nowrap items-baseline'), 'HeroDashboard must guard early-month comparison and keep budget on one line');
  assert(settingsCode.includes('text-ui font-medium text-ink-primary') && settingsCode.includes('Recover: {latestSnapshotLabel}'), 'SettingsModal Recover and Install app rows must match sibling primary ink');
  assert(appCode.includes('bg-black/45 backdrop-blur-[4px]') && appCode.includes('Clear filter') && appCode.includes('bg-white text-body font-semibold text-[#0B0E14]') && appCode.includes('SlidersHorizontal'), 'App.tsx must include Search scrim, Clear filter copy, crisp white Recap Next/Done button, and pinned Filter sheet button');
});

console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
