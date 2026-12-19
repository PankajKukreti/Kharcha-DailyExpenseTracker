import { CategoryId, STARTER_ITEMS } from '../data/catalog';

export const STORAGE_KEY = 'kharcha_expense_tracker_v7';

export type TimeBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export interface ExpenseEntry {
  id: string;
  category: CategoryId;
  item: string;
  amount: number;
  timestamp: number;
}

export interface TrackerState {
  expenses: ExpenseEntry[];
  lastPrices: Record<string, number>;
  itemCounts: Record<string, number>;
  timeCounts: Record<string, Partial<Record<TimeBucket, number>>>;
  customItems: Record<CategoryId, string[]>;
  currency: string;
  isDemo?: boolean;
}

export function createEmptyState(currency = ''): TrackerState {
  return {
    expenses: [],
    lastPrices: {},
    itemCounts: {},
    timeCounts: {},
    customItems: {
      Household: [],
      Shopping: [],
      Utility: [],
      Extra: [],
    },
    currency,
    isDemo: false,
  };
}

export function getTimeBucket(date: Date = new Date()): TimeBucket {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) {
    return 'morning';
  }
  if (hour >= 12 && hour < 17) {
    return 'afternoon';
  }
  if (hour >= 17 && hour < 22) {
    return 'evening';
  }
  return 'night';
}

export function makeItemKey(category: CategoryId, item: string): string {
  return `${category}::${item.toLowerCase()}`;
}

export function toLocalDateString(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function rebuildDerived(
  expenses: ExpenseEntry[]
): Pick<TrackerState, 'lastPrices' | 'itemCounts' | 'timeCounts'> {
  const lastPrices: Record<string, number> = {};
  const itemCounts: Record<string, number> = {};
  const timeCounts: Record<string, Partial<Record<TimeBucket, number>>> = {};

  const sorted = [...expenses].sort((a, b) => a.timestamp - b.timestamp);
  for (const entry of sorted) {
    const key = makeItemKey(entry.category, entry.item);
    lastPrices[key] = entry.amount;
    itemCounts[key] = (itemCounts[key] ?? 0) + 1;
    const bucket = getTimeBucket(new Date(entry.timestamp));
    timeCounts[key] = {
      ...(timeCounts[key] ?? {}),
      [bucket]: (timeCounts[key]?.[bucket] ?? 0) + 1,
    };
  }

  return { lastPrices, itemCounts, timeCounts };
}

function makeDemoTimestamp(monthOffset: number, day: number, hour: number, minute = 15): number {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(Math.max(1, day), maxDay);
  const finalDay = monthOffset === 0 ? Math.min(clampedDay, now.getDate()) : clampedDay;
  return new Date(target.getFullYear(), target.getMonth(), finalDay, hour, minute).getTime();
}

export function createDemoState(currency = ''): TrackerState {
  const seeds: Array<{ category: CategoryId; item: string; amount: number; m: number; d: number; h: number }> = [
    { category: 'Household', item: 'Milk', amount: 28, m: 0, d: 1, h: 7 },
    { category: 'Extra', item: 'Tea', amount: 15, m: 0, d: 1, h: 8 },
    { category: 'Household', item: 'Vegetables', amount: 90, m: 0, d: 2, h: 18 },
    { category: 'Utility', item: 'Electricity', amount: 1240, m: 0, d: 3, h: 10 },
    { category: 'Household', item: 'Milk', amount: 56, m: 0, d: 4, h: 7 },
    { category: 'Extra', item: 'Ride', amount: 40, m: 0, d: 4, h: 18 },
    { category: 'Shopping', item: 'Grocery', amount: 850, m: 0, d: 5, h: 19 },
    { category: 'Extra', item: 'Snacks', amount: 30, m: 0, d: 6, h: 17 },
    { category: 'Utility', item: 'Internet', amount: 699, m: 0, d: 7, h: 11 },
    { category: 'Household', item: 'Milk', amount: 28, m: 0, d: 8, h: 7 },
    { category: 'Household', item: 'Detergent', amount: 165, m: 0, d: 8, h: 14 },
    { category: 'Extra', item: 'Petrol', amount: 300, m: 0, d: 9, h: 9 },
    { category: 'Household', item: 'Soap', amount: 45, m: 0, d: 10, h: 16 },
    { category: 'Utility', item: 'Mobile recharge', amount: 299, m: 0, d: 11, h: 12 },
    { category: 'Extra', item: 'Medicine', amount: 180, m: 0, d: 12, h: 20 },
    { category: 'Household', item: 'Pen', amount: 10, m: 0, d: 13, h: 15 },
    { category: 'Shopping', item: 'Clothes', amount: 799, m: 0, d: 14, h: 19 },
    { category: 'Extra', item: 'Tea', amount: 15, m: 0, d: 15, h: 8 },
    { category: 'Household', item: 'Vegetables', amount: 120, m: 0, d: 16, h: 18 },
    { category: 'Household', item: 'Milk', amount: 28, m: 0, d: 17, h: 7 },
    { category: 'Extra', item: 'Ride', amount: 50, m: 0, d: 18, h: 19 },
    { category: 'Household', item: 'Milk', amount: 28, m: 0, d: 19, h: 7 },

    { category: 'Household', item: 'Milk', amount: 28, m: -1, d: 2, h: 7 },
    { category: 'Utility', item: 'Electricity', amount: 1120, m: -1, d: 4, h: 11 },
    { category: 'Shopping', item: 'Grocery', amount: 940, m: -1, d: 6, h: 19 },
    { category: 'Utility', item: 'Gas', amount: 903, m: -1, d: 10, h: 13 },
    { category: 'Extra', item: 'Petrol', amount: 400, m: -1, d: 12, h: 9 },
    { category: 'Shopping', item: 'Shoes', amount: 1250, m: -1, d: 16, h: 18 },
    { category: 'Household', item: 'Vegetables', amount: 110, m: -1, d: 20, h: 18 },
    { category: 'Utility', item: 'Internet', amount: 699, m: -1, d: 22, h: 11 },
    { category: 'Extra', item: 'Snacks', amount: 45, m: -1, d: 25, h: 17 },
  ];

  const expenses: ExpenseEntry[] = seeds.map((s, idx) => ({
    id: `demo-${idx}-${s.item.toLowerCase().replace(/\s+/g, '-')}`,
    category: s.category,
    item: s.item,
    amount: s.amount,
    timestamp: makeDemoTimestamp(s.m, s.d, s.h, (idx * 7) % 55),
  }));

  return {
    expenses,
    customItems: {
      Household: [],
      Shopping: [],
      Utility: [],
      Extra: [],
    },
    ...rebuildDerived(expenses),
    currency,
    isDemo: true,
  };
}

export function saveTrackerState(state: TrackerState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadTrackerState(): { state: TrackerState; storageUnavailable: boolean } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const demo = createDemoState('');
      const saved = saveTrackerState(demo);
      return { state: demo, storageUnavailable: !saved };
    }
    const parsed = JSON.parse(raw) as Partial<TrackerState>;
    const customItems: Record<CategoryId, string[]> = {
      Household: Array.isArray(parsed.customItems?.Household) ? parsed.customItems.Household : [],
      Shopping: Array.isArray(parsed.customItems?.Shopping) ? parsed.customItems.Shopping : [],
      Utility: Array.isArray(parsed.customItems?.Utility) ? parsed.customItems.Utility : [],
      Extra: Array.isArray(parsed.customItems?.Extra) ? parsed.customItems.Extra : [],
    };
    const expenses = Array.isArray(parsed.expenses)
      ? parsed.expenses.filter(
          (e): e is ExpenseEntry =>
            typeof e === 'object' &&
            e !== null &&
            typeof e.id === 'string' &&
            typeof e.item === 'string' &&
            typeof e.amount === 'number' &&
            Number.isFinite(e.amount) &&
            e.amount > 0 &&
            typeof e.timestamp === 'number' &&
            (e.category === 'Household' || e.category === 'Shopping' || e.category === 'Utility' || e.category === 'Extra')
        )
      : [];
    const currency = typeof parsed.currency === 'string' ? parsed.currency.slice(0, 6) : '';
    return {
      state: {
        expenses,
        customItems,
        ...rebuildDerived(expenses),
        currency,
        isDemo: Boolean(parsed.isDemo),
      },
      storageUnavailable: false,
    };
  } catch {
    return { state: createDemoState(''), storageUnavailable: true };
  }
}

export interface SaveExpensePayload {
  category: CategoryId;
  item: string;
  amount: number;
  learnAsCustom?: boolean;
}

export function recordExpenses(
  prev: TrackerState,
  entries: SaveExpensePayload[]
): { state: TrackerState; saved: boolean } {
  if (entries.length === 0) {
    return { state: prev, saved: true };
  }

  const now = Date.now();
  const nextExpenses = [...prev.expenses];
  const nextCustomItems: Record<CategoryId, string[]> = {
    Household: [...prev.customItems.Household],
    Shopping: [...prev.customItems.Shopping],
    Utility: [...prev.customItems.Utility],
    Extra: [...prev.customItems.Extra],
  };

  for (const payload of entries) {
    const cleanItem = payload.item.trim().slice(0, 32);
    const cleanAmount = Math.min(Math.round(payload.amount), 10_000_000);
    if (!cleanItem || !Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      continue;
    }

    nextExpenses.push({
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      category: payload.category,
      item: cleanItem,
      amount: cleanAmount,
      timestamp: now,
    });

    if (payload.learnAsCustom) {
      const lower = cleanItem.toLowerCase();
      const existsInStarter = STARTER_ITEMS[payload.category].some(
        (starter) => starter.toLowerCase() === lower
      );
      const existsInCustom = nextCustomItems[payload.category].some(
        (custom) => custom.toLowerCase() === lower
      );
      if (!existsInStarter && !existsInCustom) {
        nextCustomItems[payload.category].push(cleanItem);
      }
    }
  }

  const next: TrackerState = {
    expenses: nextExpenses,
    customItems: nextCustomItems,
    ...rebuildDerived(nextExpenses),
    currency: prev.currency,
    isDemo: prev.isDemo,
  };

  const saved = saveTrackerState(next);
  return { state: next, saved };
}

export function updateExpenseEntry(
  prev: TrackerState,
  id: string,
  updates: { category: CategoryId; item: string; amount: number }
): { state: TrackerState; saved: boolean } {
  const nextExpenses = prev.expenses.map((entry) =>
    entry.id === id
      ? {
          ...entry,
          category: updates.category,
          item: updates.item.trim().slice(0, 32) || entry.item,
          amount: Math.min(Math.max(1, Math.round(updates.amount)), 10_000_000),
        }
      : entry
  );

  const next: TrackerState = {
    expenses: nextExpenses,
    customItems: prev.customItems,
    ...rebuildDerived(nextExpenses),
    currency: prev.currency,
    isDemo: prev.isDemo,
  };
  return { state: next, saved: saveTrackerState(next) };
}

export function deleteExpenseEntry(
  prev: TrackerState,
  id: string
): { state: TrackerState; saved: boolean } {
  const nextExpenses = prev.expenses.filter((entry) => entry.id !== id);
  const next: TrackerState = {
    expenses: nextExpenses,
    customItems: prev.customItems,
    ...rebuildDerived(nextExpenses),
    currency: prev.currency,
    isDemo: prev.isDemo,
  };
  return { state: next, saved: saveTrackerState(next) };
}

export function updateCurrencyPreference(
  prev: TrackerState,
  currency: string
): { state: TrackerState; saved: boolean } {
  const next: TrackerState = {
    ...prev,
    currency: currency.slice(0, 6),
  };
  return { state: next, saved: saveTrackerState(next) };
}

export function getSortedItems(
  category: CategoryId,
  itemCounts: Record<string, number>,
  timeCounts: Record<string, Partial<Record<TimeBucket, number>>>,
  customItems: Record<CategoryId, string[]>
): string[] {
  const base = [...STARTER_ITEMS[category], ...(customItems[category] ?? [])];
  const bucket = getTimeBucket();

  return [...base].sort((a, b) => {
    const keyA = makeItemKey(category, a);
    const keyB = makeItemKey(category, b);
    const totalA = itemCounts[keyA] ?? 0;
    const totalB = itemCounts[keyB] ?? 0;
    const bucketA = timeCounts[keyA]?.[bucket] ?? 0;
    const bucketB = timeCounts[keyB]?.[bucket] ?? 0;

    const scoreA = totalA + bucketA * 2;
    const scoreB = totalB + bucketB * 2;

    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }
    return base.indexOf(a) - base.indexOf(b);
  });
}

export function getLastPrice(
  category: CategoryId,
  item: string,
  lastPrices: Record<string, number>
): number | null {
  const value = lastPrices[makeItemKey(category, item)];
  return typeof value === 'number' && value > 0 ? value : null;
}

export function getPastPrices(
  category: CategoryId,
  item: string,
  expenses: ExpenseEntry[],
  excludePrice: number | null
): number[] {
  const lower = item.trim().toLowerCase();
  const freq = new Map<number, { count: number; latest: number }>();

  for (const entry of expenses) {
    if (entry.category === category && entry.item.toLowerCase() === lower) {
      const amt = Math.round(entry.amount);
      if (excludePrice !== null && amt === Math.round(excludePrice)) {
        continue;
      }
      const prev = freq.get(amt);
      if (prev) {
        freq.set(amt, { count: prev.count + 1, latest: Math.max(prev.latest, entry.timestamp) });
      } else {
        freq.set(amt, { count: 1, latest: entry.timestamp });
      }
    }
  }

  return [...freq.entries()]
    .sort((a, b) => {
      if (b[1].count !== a[1].count) {
        return b[1].count - a[1].count;
      }
      return b[1].latest - a[1].latest;
    })
    .map(([amt]) => amt);
}

export function exportMonthCSV(
  expenses: ExpenseEntry[],
  year: number,
  month: number,
  currency: string
): number {
  const filtered = expenses
    .filter((entry) => {
      const d = new Date(entry.timestamp);
      return d.getFullYear() === year && d.getMonth() === month;
    })
    .sort((a, b) => a.timestamp - b.timestamp);

  if (filtered.length === 0) {
    return 0;
  }

  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const amountHeader = currency ? `Amount (${currency})` : 'Amount';
  const rows = [
    ['Date', 'Time', 'Category', 'Item', amountHeader].join(','),
    ...filtered.map((entry) => {
      const d = new Date(entry.timestamp);
      const dateStr = toLocalDateString(entry.timestamp);
      const timeStr = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
      return [dateStr, escapeCsv(timeStr), escapeCsv(entry.category), escapeCsv(entry.item), String(entry.amount)].join(',');
    }),
  ];

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const monthLabel = new Date(year, month, 1)
    .toLocaleString('en-US', { month: 'short', year: 'numeric' })
    .replace(/\s+/g, '-');
  const link = document.createElement('a');
  link.href = url;
  link.download = `Kharcha-${monthLabel}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filtered.length;
}

export function exportBackupJSON(state: TrackerState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStr = toLocalDateString(Date.now());
  const link = document.createElement('a');
  link.href = url;
  link.download = `kharcha-backup-${dateStr}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseBackupJSON(raw: string): TrackerState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<TrackerState>;
    if (!Array.isArray(parsed.expenses)) {
      return null;
    }
    const validExpenses = parsed.expenses.filter(
      (e): e is ExpenseEntry =>
        typeof e === 'object' &&
        e !== null &&
        typeof e.id === 'string' &&
        typeof e.item === 'string' &&
        typeof e.amount === 'number' &&
        Number.isFinite(e.amount) &&
        e.amount > 0 &&
        typeof e.timestamp === 'number' &&
        (e.category === 'Household' || e.category === 'Shopping' || e.category === 'Utility' || e.category === 'Extra')
    );
    const customItems: Record<CategoryId, string[]> = {
      Household: Array.isArray(parsed.customItems?.Household) ? parsed.customItems.Household : [],
      Shopping: Array.isArray(parsed.customItems?.Shopping) ? parsed.customItems.Shopping : [],
      Utility: Array.isArray(parsed.customItems?.Utility) ? parsed.customItems.Utility : [],
      Extra: Array.isArray(parsed.customItems?.Extra) ? parsed.customItems.Extra : [],
    };
    const currency = typeof parsed.currency === 'string' ? parsed.currency.slice(0, 6) : '';
    const next: TrackerState = {
      expenses: validExpenses,
      customItems,
      ...rebuildDerived(validExpenses),
      currency,
      isDemo: false,
    };
    saveTrackerState(next);
    return next;
  } catch {
    return null;
  }
}

export function getTodaySavedCount(expenses: ExpenseEntry[]): number {
  const today = toLocalDateString(Date.now());
  let count = 0;
  for (const e of expenses) {
    if (!e.id.startsWith('demo-') && toLocalDateString(e.timestamp) === today) {
      count += 1;
    }
  }
  return count;
}
