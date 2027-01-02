import {
  CategoryId,
  getCategoryMeta,
  PaymentMode,
  resolveCategoryFromLabelOrId,
  TransactionType,
} from '../data/categories';
import { detectDefaultCurrency, getCurrencySpec } from './currencies';
import { AppLanguage } from './i18n';
import { shiftLocalDateISO, toLocalDateISO } from './parser';
import { normalizeReminders, Reminder } from './reminders';

export interface Transaction {
  id: string;
  amount: number;
  type: TransactionType;
  category: CategoryId;
  paymentMode?: PaymentMode;
  note: string;
  memo?: string;
  date: string; // YYYY-MM-DD
  createdAt: number;
}

export type AccentTheme = 'amber' | 'blue' | 'emerald';

export interface AppSettings {
  currency: string;
  language: AppLanguage;
  monthlyBudget: number;
  autoListenOnOpen: boolean;
  soundEnabled: boolean;
  voiceRepliesEnabled: boolean;
  askWhenUnsure?: boolean;
  hasCompletedOnboarding: boolean;
  hasSeenGuide: boolean;
  accentTheme: AccentTheme;
  selectedInterests: string[];
  customQuickItems: Record<string, string[]>;
}

export interface AppState {
  transactions: Transaction[];
  reminders?: Reminder[];
  settings: AppSettings;
  isDemo?: boolean;
}

export const STORAGE_KEY = 'kharcha_voice_v10';

function makeId(): string {
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultSettings(currency = detectDefaultCurrency()): AppSettings {
  return {
    currency,
    language: 'en',
    monthlyBudget: 0,
    autoListenOnOpen: false,
    soundEnabled: true,
    voiceRepliesEnabled: true,
    askWhenUnsure: true,
    hasCompletedOnboarding: false,
    hasSeenGuide: false,
    accentTheme: 'amber',
    selectedInterests: [],
    customQuickItems: {},
  };
}

function sanitizeQuickItems(raw: unknown): Record<string, string[]> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, string[]> = {};
  for (const [key, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    out[key] = list.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
  }
  return out;
}

export function mergeSafeSettings(
  base: AppSettings,
  incoming?: Partial<AppSettings> | null
): AppSettings {
  const safeBaseQuick = sanitizeQuickItems(base.customQuickItems) ?? {};
  const safeBaseInterests = Array.isArray(base.selectedInterests)
    ? base.selectedInterests.filter((x): x is string => typeof x === 'string')
    : [];
  const next: AppSettings = {
    ...base,
    selectedInterests: safeBaseInterests,
    customQuickItems: safeBaseQuick,
  };
  if (!incoming || typeof incoming !== 'object') return next;

  if (typeof incoming.currency === 'string' && /^[A-Z]{3}$/.test(incoming.currency)) {
    next.currency = incoming.currency;
  }
  if (incoming.language === 'en' || incoming.language === 'hi' || incoming.language === 'pa') {
    next.language = incoming.language;
  }
  if (typeof incoming.monthlyBudget === 'number' && Number.isFinite(incoming.monthlyBudget)) {
    next.monthlyBudget = Math.max(0, incoming.monthlyBudget);
  }
  if (typeof incoming.autoListenOnOpen === 'boolean') {
    next.autoListenOnOpen = incoming.autoListenOnOpen;
  }
  if (typeof incoming.soundEnabled === 'boolean') {
    next.soundEnabled = incoming.soundEnabled;
  }
  if (typeof incoming.voiceRepliesEnabled === 'boolean') {
    next.voiceRepliesEnabled = incoming.voiceRepliesEnabled;
  }
  if (typeof incoming.askWhenUnsure === 'boolean') {
    next.askWhenUnsure = incoming.askWhenUnsure;
  }
  if (typeof incoming.hasCompletedOnboarding === 'boolean') {
    next.hasCompletedOnboarding = incoming.hasCompletedOnboarding;
  }
  if (typeof incoming.hasSeenGuide === 'boolean') {
    next.hasSeenGuide = incoming.hasSeenGuide;
  }
  if (
    incoming.accentTheme === 'amber' ||
    incoming.accentTheme === 'blue' ||
    incoming.accentTheme === 'emerald'
  ) {
    next.accentTheme = incoming.accentTheme;
  }
  if (Array.isArray(incoming.selectedInterests)) {
    const cleanInterests = incoming.selectedInterests.filter(
      (x): x is string => typeof x === 'string' && x.trim().length > 0
    );
    if (cleanInterests.length > 0 || safeBaseInterests.length === 0) {
      next.selectedInterests = cleanInterests;
    }
  }
  const incomingQuick = sanitizeQuickItems(incoming.customQuickItems);
  if (incomingQuick) {
    const hasIncomingItems = Object.values(incomingQuick).some((list) => list.length > 0);
    if (hasIncomingItems || Object.keys(safeBaseQuick).length === 0) {
      next.customQuickItems = incomingQuick;
    }
  }
  return next;
}

export function createSampleTransactions(currency: string): Transaction[] {
  const scale =
    currency === 'INR' ? 1 : currency === 'JPY' ? 1.8 : currency === 'KRW' ? 16 : currency === 'KWD' ? 0.004 : 0.014;
  const r = (inr: number) => {
    const raw = inr * scale;
    if (currency === 'KWD') return Math.round(raw * 100) / 100;
    if (currency === 'INR' || currency === 'JPY' || currency === 'KRW') return Math.max(5, Math.round(raw / 5) * 5);
    return Math.max(1, Math.round(raw));
  };

  const now = Date.now();
  return [
    {
      id: makeId(),
      amount: r(180),
      type: 'expense',
      category: 'Transport',
      paymentMode: 'UPI/Online',
      note: 'Uber to office',
      date: toLocalDateISO(),
      createdAt: now - 1000 * 60 * 35,
    },
    {
      id: makeId(),
      amount: r(240),
      type: 'expense',
      category: 'Food',
      paymentMode: 'Card',
      note: 'Lunch bowl & coffee',
      date: toLocalDateISO(),
      createdAt: now - 1000 * 60 * 140,
    },
    {
      id: makeId(),
      amount: r(450),
      type: 'expense',
      category: 'Groceries',
      paymentMode: 'Cash',
      note: 'Milk, veggies & fruit',
      date: shiftLocalDateISO(-1),
      createdAt: now - 1000 * 60 * 60 * 22,
    },
    {
      id: makeId(),
      amount: r(649),
      type: 'expense',
      category: 'Subscriptions',
      paymentMode: 'Card',
      note: 'Netflix monthly',
      date: shiftLocalDateISO(-2),
      createdAt: now - 1000 * 60 * 60 * 48,
    },
    {
      id: makeId(),
      amount: r(1200),
      type: 'expense',
      category: 'Bills',
      paymentMode: 'UPI/Online',
      note: 'Fiber internet bill',
      date: shiftLocalDateISO(-3),
      createdAt: now - 1000 * 60 * 60 * 72,
    },
  ];
}

export function createInitialState(): AppState {
  const currency = detectDefaultCurrency();
  return {
    transactions: createSampleTransactions(currency),
    settings: createDefaultSettings(currency),
    isDemo: true,
  };
}

export type ClassicCategoryId = 'Household' | 'Shopping' | 'Utility' | 'Extra';

export function mapV9ToV10Category(cat: string, item: string): CategoryId {
  const lower = item.toLowerCase();
  if (/netflix|hotstar|prime|spotify|plan|subscription|recharge/.test(lower)) return 'Subscriptions';
  if (/uber|auto|taxi|cab|ride|fuel|petrol|diesel|bus|metro|parking|car|bike/.test(lower)) return 'Transport';
  if (/medicine|doctor|gym|health|pharmacy/.test(lower)) return 'Health';
  if (/movie|cinema|game|party|trip|concert/.test(lower)) return 'Entertainment';
  if (/tea|chai|coffee|snack|biscuit|peanut|dining|lunch|dinner|breakfast|pizza|burger|food/.test(lower)) return 'Food';
  if (cat === 'Household') return 'Groceries';
  if (cat === 'Shopping') return 'Shopping';
  if (cat === 'Utility') return 'Bills';
  return 'Other';
}

export function mapV10ToV9Category(cat: CategoryId): ClassicCategoryId {
  if (cat === 'Groceries') return 'Household';
  if (cat === 'Shopping') return 'Shopping';
  if (cat === 'Bills' || cat === 'Subscriptions') return 'Utility';
  return 'Extra';
}

function tryMigrateLegacyV9(): AppState | null {
  const legacyKeys = ['kharcha_expense_tracker_v9', 'kharcha_expense_tracker_v8', 'kharcha_expense_tracker_v7'];
  for (const key of legacyKeys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as {
        expenses?: Array<{ id?: string; category?: string; item?: string; amount?: number; timestamp?: number }>;
        currency?: string;
        isDemo?: boolean;
      };
      if (!parsed || !Array.isArray(parsed.expenses) || parsed.expenses.length === 0) continue;
      // Only migrate if there are real entries or keep currency
      const hasReal = parsed.expenses.some((e) => typeof e.id === 'string' && !e.id.startsWith('demo-'));
      if (!hasReal && parsed.isDemo) continue;

      const cur =
        parsed.currency === '₹'
          ? 'INR'
          : parsed.currency === '$'
            ? 'USD'
            : parsed.currency === '€'
              ? 'EUR'
              : parsed.currency === '£'
                ? 'GBP'
                : parsed.currency === '¥'
                  ? 'JPY'
                  : parsed.currency === 'AED'
                    ? 'AED'
                    : detectDefaultCurrency();

      const transactions: Transaction[] = parsed.expenses
        .filter(
          (e) =>
            typeof e.item === 'string' &&
            typeof e.amount === 'number' &&
            Number.isFinite(e.amount) &&
            e.amount > 0 &&
            typeof e.timestamp === 'number'
        )
        .map((e) => {
          const dt = new Date(e.timestamp!);
          const y = dt.getFullYear();
          const m = String(dt.getMonth() + 1).padStart(2, '0');
          const d = String(dt.getDate()).padStart(2, '0');
          return {
            id: typeof e.id === 'string' ? e.id : makeId(),
            amount: e.amount!,
            type: 'expense' as const,
            category: mapV9ToV10Category(e.category ?? 'Extra', e.item!),
            note: e.item!.slice(0, 60),
            date: `${y}-${m}-${d}`,
            createdAt: e.timestamp!,
          };
        });

      if (transactions.length > 0) {
        return {
          transactions,
          settings: createDefaultSettings(cur),
          isDemo: false,
        };
      }
    } catch {
      // Ignore corrupt legacy entry
    }
  }
  return null;
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const migrated = tryMigrateLegacyV9();
      if (migrated) {
        saveAppState(migrated);
        return migrated;
      }
      return createInitialState();
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') {
      return createInitialState();
    }
    const fallbackSettings = createDefaultSettings();
    const rawList = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    const transactions: Transaction[] = rawList
      .filter((tx): tx is Transaction =>
        Boolean(tx && Number.isFinite(Number(tx.amount)) && Math.abs(Number(tx.amount)) > 0)
      )
      .map((tx) => {
        const safeCategory =
          (typeof tx.category === 'string' ? resolveCategoryFromLabelOrId(tx.category) : null) ??
          'Other';
        const safeDate =
          typeof tx.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tx.date)
            ? tx.date
            : toLocalDateISO();
        const safeNote =
          typeof tx.note === 'string' && tx.note.trim() ? tx.note.trim().slice(0, 80) : safeCategory;
        const safeMode =
          typeof tx.paymentMode === 'string' && VALID_MODES.has(tx.paymentMode)
            ? (tx.paymentMode as PaymentMode)
            : undefined;
        const safeMemo =
          typeof tx.memo === 'string' && tx.memo.trim() ? tx.memo.trim().slice(0, 120) : undefined;
        return {
          id: typeof tx.id === 'string' && tx.id.trim() ? tx.id : makeId(),
          amount: Math.abs(Number(tx.amount)),
          type: 'expense' as const,
          category: safeCategory,
          paymentMode: safeMode,
          note: safeNote,
          ...(safeMemo ? { memo: safeMemo } : {}),
          date: safeDate,
          createdAt:
            typeof tx.createdAt === 'number' && Number.isFinite(tx.createdAt)
              ? tx.createdAt
              : Date.now(),
        };
      });
    const rawSettings = parsed.settings ?? ({} as Partial<AppSettings>);
    return {
      transactions,
      reminders: normalizeReminders(parsed.reminders),
      settings: mergeSafeSettings(fallbackSettings, rawSettings),
      isDemo: Boolean(parsed.isDemo),
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function createTransaction(
  partial: Omit<Transaction, 'id' | 'createdAt'>
): Transaction {
  const todayISO = toLocalDateISO();
  let createdAt = Date.now();
  if (partial.date && partial.date !== todayISO) {
    const [y, m, d] = partial.date.split('-').map(Number);
    if (y && m && d) {
      // Neutral midday timestamp avoids stamping today's clock time onto backdated entries
      createdAt = new Date(y, m - 1, d, 12, 0, 0, 0).getTime() + (Date.now() % 1000);
    }
  }
  return {
    ...partial,
    amount: Math.abs(Number(partial.amount) || 0),
    type: 'expense',
    category: partial.category === 'Income' ? 'Other' : partial.category,
    id: makeId(),
    createdAt,
  };
}

export function getMonthPrefix(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftMonthPrefix(monthPrefix: string, delta: number): string {
  const [y, m] = monthPrefix.split('-').map(Number);
  const dt = new Date(y || new Date().getFullYear(), (m || 1) - 1 + delta, 1);
  return getMonthPrefix(dt);
}

export function formatMonthLabel(monthPrefix: string): string {
  const [y, m] = monthPrefix.split('-').map(Number);
  if (!y || !m) return monthPrefix;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export function getDaysRemainingInMonth(date: Date = new Date()): number {
  const totalDays = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return Math.max(1, totalDays - date.getDate() + 1);
}

export function isWithinLast7Days(dateISO: string): boolean {
  const today = toLocalDateISO();
  const weekAgo = shiftLocalDateISO(-6);
  return dateISO >= weekAgo && dateISO <= today;
}

/** True when dateISO falls inside the current local calendar week (Monday through Sunday). */
export function isInCurrentWeek(dateISO: string, now: Date = new Date()): boolean {
  const today = toLocalDateISO(now);
  const day = now.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const daysSinceMonday = (day + 6) % 7;
  const monday = shiftLocalDateISO(-daysSinceMonday);
  return dateISO >= monday && dateISO <= today;
}

export function getRecentPriceForItem(
  transactions: Transaction[],
  itemName: string
): number | null {
  const key = itemName.trim().toLowerCase();
  if (!key) return null;
  const match = [...transactions]
    .sort((a, b) => b.createdAt - a.createdAt)
    .find(
      (tx) =>
        tx.type === 'expense' &&
        tx.amount > 0 &&
        tx.note.trim().toLowerCase() === key
    );
  return match ? match.amount : null;
}

export function computeDashboardStats(
  transactions: Transaction[],
  monthlyBudget: number,
  monthPrefix: string = getMonthPrefix()
) {
  const todayISO = toLocalDateISO();
  const currentMonth = getMonthPrefix();
  const isCurrentMonth = monthPrefix === currentMonth;

  let spentToday = 0;
  let spentThisMonth = 0;
  let incomeThisMonth = 0;

  const categoryTotals: Record<string, number> = {};

  for (const tx of transactions) {
    const absAmount = Math.abs(tx.amount);
    if (tx.date.startsWith(monthPrefix)) {
      spentThisMonth += absAmount;
      const cat = tx.category === 'Income' ? 'Other' : tx.category;
      categoryTotals[cat] = (categoryTotals[cat] ?? 0) + absAmount;
    }
    if (tx.date === todayISO) {
      spentToday += absAmount;
    }
  }

  const effectivePool = monthlyBudget > 0 ? monthlyBudget : 0;
  const remainingBalance = effectivePool > 0 ? effectivePool - spentThisMonth : 0;
  const daysLeft = isCurrentMonth ? getDaysRemainingInMonth() : 0;
  const dailySafeAllowance =
    effectivePool > 0 && remainingBalance > 0 && daysLeft > 0 ? remainingBalance / daysLeft : 0;

  const breakdown = Object.entries(categoryTotals)
    .map(([category, amount]) => ({
      category: category as CategoryId,
      amount,
      share: spentThisMonth > 0 ? amount / spentThisMonth : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    monthPrefix,
    isCurrentMonth,
    spentToday,
    spentThisMonth,
    incomeThisMonth,
    effectivePool,
    remainingBalance,
    dailySafeAllowance,
    daysLeft,
    breakdown,
  };
}

function escapeCSV(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatBackupTimestamp(now: Date = new Date()): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dd = String(now.getDate()).padStart(2, '0');
  const mon = months[now.getMonth()];
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${dd}-${mon}-${yyyy}_${hh}-${mm}-${ss}`;
}

export interface SafetySnapshot {
  id: string;
  label: string;
  createdAt: number;
  state: AppState;
}

const SAFETY_SNAPSHOT_KEY = 'kharcha_safety_snapshots_v1';
const MAX_SAFETY_SNAPSHOTS = 3;

export function loadSafetySnapshots(): SafetySnapshot[] {
  try {
    const raw = window.localStorage.getItem(SAFETY_SNAPSHOT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (s): s is SafetySnapshot =>
          Boolean(
            s &&
              typeof s === 'object' &&
              typeof (s as SafetySnapshot).id === 'string' &&
              typeof (s as SafetySnapshot).label === 'string' &&
              typeof (s as SafetySnapshot).createdAt === 'number' &&
              (s as SafetySnapshot).state &&
              Array.isArray((s as SafetySnapshot).state.transactions)
          )
      )
      .slice(0, MAX_SAFETY_SNAPSHOTS);
  } catch {
    return [];
  }
}

export function saveSafetySnapshot(label: string, state: AppState): void {
  if (state.isDemo || (state.transactions.length === 0 && (state.reminders?.length ?? 0) === 0)) {
    return;
  }
  try {
    const existing = loadSafetySnapshots();
    const next: SafetySnapshot = {
      id: `snap_${Date.now()}`,
      label: label.slice(0, 48),
      createdAt: Date.now(),
      state: {
        transactions: state.transactions.slice(0, 500),
        reminders: (state.reminders ?? []).slice(0, 100),
        settings: state.settings,
        isDemo: false,
      },
    };
    const merged = [next, ...existing].slice(0, MAX_SAFETY_SNAPSHOTS);
    window.localStorage.setItem(SAFETY_SNAPSHOT_KEY, JSON.stringify(merged));
  } catch {
    // Storage quota exceeded — keep app functional without blocking user
  }
}

export function exportTransactionsCSV(transactions: Transaction[], currencyCode: string): void {
  const spec = getCurrencySpec(currencyCode);
  const hasPaymentModes = transactions.some((tx) => Boolean(tx.paymentMode?.trim()));
  const hasMemos = transactions.some((tx) => Boolean(tx.memo?.trim()));
  const header = ['Date', 'Category', 'Note'];
  if (hasMemos) header.push('Memo/Tag');
  if (hasPaymentModes) header.push('Payment Mode');
  header.push(`Amount (${spec.code})`);
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .map((tx) => {
      const visibleCategory = getCategoryMeta(tx.category).label;
      const base = [
        escapeCSV(tx.date),
        escapeCSV(visibleCategory),
        escapeCSV(tx.note),
      ];
      if (hasMemos) {
        base.push(escapeCSV(tx.memo ?? ''));
      }
      if (hasPaymentModes) {
        base.push(escapeCSV(tx.paymentMode ?? ''));
      }
      base.push(escapeCSV(tx.amount.toFixed(spec.decimals)));
      return base;
    });

  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${formatBackupTimestamp()}_Kharcha-Expense-Backup.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportBackupJSON(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${formatBackupTimestamp()}_Kharcha-Expense-Backup.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupJSON(raw: string): AppState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions)) {
      return null;
    }
    const fallback = createDefaultSettings();
    const transactions: Transaction[] = parsed.transactions
      .filter((t): t is Transaction =>
        Boolean(
          t &&
            Number.isFinite(Number(t.amount)) &&
            Math.abs(Number(t.amount)) > 0 &&
            typeof t.date === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(t.date)
        )
      )
      .map((t) => {
        const safeCategory =
          (typeof t.category === 'string' ? resolveCategoryFromLabelOrId(t.category) : null) ??
          'Other';
        const safeMode =
          typeof t.paymentMode === 'string' && VALID_MODES.has(t.paymentMode)
            ? (t.paymentMode as PaymentMode)
            : undefined;
        const safeMemo =
          typeof t.memo === 'string' && t.memo.trim() ? t.memo.trim().slice(0, 120) : undefined;
        return {
          id: typeof t.id === 'string' && t.id.trim() ? t.id : makeId(),
          amount: Math.abs(Number(t.amount)),
          type: 'expense' as const,
          category: safeCategory,
          paymentMode: safeMode,
          note: typeof t.note === 'string' && t.note.trim() ? t.note.trim().slice(0, 80) : safeCategory,
          ...(safeMemo ? { memo: safeMemo } : {}),
          date: t.date,
          createdAt:
            typeof t.createdAt === 'number' && Number.isFinite(t.createdAt)
              ? t.createdAt
              : Date.now(),
        };
      });
    const rawSettings = parsed.settings ?? ({} as Partial<AppSettings>);
    return {
      transactions,
      reminders: normalizeReminders(parsed.reminders),
      settings: mergeSafeSettings(fallback, rawSettings),
      isDemo: false,
    };
  } catch {
    return null;
  }
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

const VALID_MODES = new Set<string>(['Cash', 'Card', 'UPI/Online', 'Bank']);

export function parseBackupOrCSV(raw: string, fallbackSettings: AppSettings): AppState | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Accept older JSON backups transparently
  if (trimmed.startsWith('{')) {
    const jsonState = parseBackupJSON(trimmed);
    if (jsonState) {
      return {
        ...jsonState,
        settings: {
          ...fallbackSettings,
          ...jsonState.settings,
        },
      };
    }
  }

  // 2. Parse Excel/Sheets .csv exported by Kharcha
  const lines = trimmed
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  const header = parseCSVLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = header.findIndex((h) => h.startsWith('date'));
  const catIdx = header.findIndex((h) => h.startsWith('category'));
  const noteIdx = header.findIndex((h) => h.startsWith('note') || h.startsWith('item'));
  const memoIdx = header.findIndex((h) => h.startsWith('memo') || h.startsWith('tag'));
  const modeIdx = header.findIndex((h) => h.includes('mode') || h.includes('payment'));
  const amountIdx = header.findIndex((h) => h.startsWith('amount'));
  if (dateIdx === -1 || amountIdx === -1) return null;

  const amountHeader = header[amountIdx] ?? '';
  const codeMatch = amountHeader.match(/\(([a-z]{3})\)/i);
  const currency = codeMatch ? codeMatch[1].toUpperCase() : fallbackSettings.currency;

  const baseTime = Date.now();
  const transactions: Transaction[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i]);
    const date = (cols[dateIdx] ?? '').trim();
    const rawAmount = Math.abs(Number((cols[amountIdx] ?? '').replace(/[^0-9.-]/g, '')));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(rawAmount) || rawAmount <= 0) {
      continue;
    }
    const rawCat = catIdx >= 0 ? (cols[catIdx] ?? '').trim() : 'Other';
    const category: CategoryId = resolveCategoryFromLabelOrId(rawCat) ?? 'Other';
    const note = (noteIdx >= 0 ? cols[noteIdx] ?? '' : '').trim() || category;
    const rawMemo = memoIdx >= 0 ? (cols[memoIdx] ?? '').trim().slice(0, 120) : '';
    const rawMode = modeIdx >= 0 ? (cols[modeIdx] ?? '').trim() : '';
    const paymentMode = VALID_MODES.has(rawMode) ? (rawMode as PaymentMode) : undefined;

    transactions.push({
      id: `${makeId()}_${i}`,
      amount: rawAmount,
      type: 'expense',
      category,
      paymentMode,
      note: note.slice(0, 60),
      ...(rawMemo ? { memo: rawMemo } : {}),
      date,
      createdAt: baseTime - i * 10,
    });
  }

  if (transactions.length === 0) return null;

  return {
    transactions,
    settings: { ...fallbackSettings, currency },
    isDemo: false,
  };
}

export function mergeTransactions(
  existing: Transaction[],
  incoming: Transaction[]
): { merged: Transaction[]; addedCount: number } {
  const sig = (tx: Transaction) =>
    `${tx.date}|${tx.type}|${Math.round(tx.amount * 100)}|${tx.note.trim().toLowerCase()}`;
  const seen = new Set(existing.map(sig));
  const added: Transaction[] = [];
  for (const tx of incoming) {
    const key = sig(tx);
    if (!seen.has(key)) {
      seen.add(key);
      added.push(tx);
    }
  }
  return {
    merged: [...added, ...existing].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
    ),
    addedCount: added.length,
  };
}

const SEARCH_HISTORY_KEY = 'kharcha_search_history_v1';

export interface SearchHistoryEntry {
  term: string;
  count: number;
  lastUsed: number;
}

export function loadSearchHistory(): SearchHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (e): e is SearchHistoryEntry =>
          Boolean(
            e &&
              typeof (e as SearchHistoryEntry).term === 'string' &&
              (e as SearchHistoryEntry).term.trim().length >= 2 &&
              typeof (e as SearchHistoryEntry).count === 'number'
          )
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}

export function recordSuccessfulSearch(rawTerm: string): void {
  const term = rawTerm.trim().slice(0, 40);
  if (term.length < 2) return;
  try {
    const existing = loadSearchHistory();
    const key = term.toLowerCase();
    const idx = existing.findIndex((e) => e.term.toLowerCase() === key);
    if (idx >= 0) {
      existing[idx] = {
        term: existing[idx].term,
        count: existing[idx].count + 1,
        lastUsed: Date.now(),
      };
    } else {
      existing.push({ term, count: 1, lastUsed: Date.now() });
    }
    existing.sort((a, b) => b.count - a.count || b.lastUsed - a.lastUsed);
    window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(existing.slice(0, 20)));
  } catch {
    // Ignore storage issues
  }
}

export function buildSmartSearchSuggestions(
  transactions: Transaction[],
  rawQuery: string,
  searchHistory: SearchHistoryEntry[] = [],
  limit = 6
): string[] {
  if (!transactions.length) return [];
  const q = rawQuery.trim().toLowerCase();
  const hasMatch = (term: string): boolean => {
    const needle = term.trim().toLowerCase();
    if (!needle) return false;
    return transactions.some(
      (tx) =>
        tx.note.toLowerCase().includes(needle) ||
        (tx.memo?.toLowerCase().includes(needle) ?? false) ||
        tx.category.toLowerCase().includes(needle) ||
        (tx.paymentMode?.toLowerCase().includes(needle) ?? false) ||
        String(tx.amount).includes(needle)
    );
  };

  const out: string[] = [];
  const seen = new Set<string>();
  const push = (label: string) => {
    const clean = label.trim();
    const key = clean.toLowerCase();
    if (!clean || clean.length < 2 || seen.has(key)) return;
    if (q && !key.includes(q)) return;
    if (!hasMatch(clean)) return;
    seen.add(key);
    out.push(clean);
  };

  // 1. Most searched real terms first (learned from actual successful searches!)
  const rankedHistory = [...searchHistory].sort(
    (a, b) => b.count - a.count || b.lastUsed - a.lastUsed
  );
  for (const h of rankedHistory) {
    if (out.length >= limit) return out;
    push(h.term);
  }

  // 2. Recently added real items
  const sortedNewest = [...transactions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
  );
  const recentQuota = q ? limit : Math.min(limit, 4);
  for (const tx of sortedNewest) {
    if (out.length >= recentQuota) break;
    push(tx.note);
  }

  // 3. Older real items (10+ days ago so users can quickly jump back to older costs)
  if (out.length < limit) {
    const tenDaysAgo = Date.now() - 10 * 86_400_000;
    const older = sortedNewest.filter((tx) => {
      const ts = new Date(`${tx.date}T12:00:00`).getTime();
      return Number.isFinite(ts) && ts <= tenDaysAgo;
    });
    for (const tx of older) {
      if (out.length >= limit) break;
      push(tx.note);
    }
  }

  // Fill remaining slots from any other real item notes
  if (out.length < limit) {
    for (const tx of sortedNewest) {
      if (out.length >= limit) break;
      push(tx.note);
    }
  }

  if (q) {
    const startsWithWord = (s: string) => {
      const lower = s.toLowerCase();
      return (
        lower.startsWith(q) ||
        lower.split(/[\s,&/-]+/).some((word) => word.startsWith(q))
      );
    };
    out.sort((a, b) => Number(startsWithWord(b)) - Number(startsWithWord(a)));
  }

  return out;
}

