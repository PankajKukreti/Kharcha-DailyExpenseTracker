export type CategoryId = 'Household' | 'Shopping' | 'Utility' | 'Extra';

export const CATEGORIES: readonly CategoryId[] = [
  'Household',
  'Shopping',
  'Utility',
  'Extra',
] as const;

export const CATEGORY_COLORS: Record<CategoryId, string> = {
  Household: '#60A5FA',
  Shopping: '#A78BFA',
  Utility: '#22D3EE',
  Extra: '#34D399',
};

export const CURRENCY_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '', label: 'None' },
  { value: '$', label: '$' },
  { value: '€', label: '€' },
  { value: '£', label: '£' },
  { value: '₹', label: '₹' },
  { value: '¥', label: '¥' },
  { value: 'AED', label: 'AED' },
];

export function formatAmount(amount: number, currency: string): string {
  const formatted = Math.round(amount).toLocaleString();
  if (!currency) {
    return formatted;
  }
  if (currency.length > 1) {
    return `${currency} ${formatted}`;
  }
  return `${currency}${formatted}`;
}

// v9: Every built-in starter tile is 1 clean word so the first screen stays balanced & symmetrical
export const STARTER_ITEMS: Record<CategoryId, readonly string[]> = {
  Household: ['Milk', 'Veggies', 'Groceries', 'Soap', 'Detergent', 'Rent'],
  Shopping: ['Clothes', 'Shoes', 'Home', 'Gadgets', 'Style'],
  Utility: ['Electricity', 'Internet', 'Water', 'Recharge', 'Plans', 'Gas'],
  Extra: ['Tea', 'Snacks', 'Fuel', 'Ride', 'Dining', 'Medicine'],
};

// Keep stored names consistent; optionally show familiar local wording for Fuel
export function getDisplayItemName(item: string, _currency: string): string {
  return item;
}

const STARTER_AMOUNTS_MAP: Record<string, [number, number]> = {
  tea: [10, 20],
  chai: [10, 20],
  coffee: [20, 40],
  snacks: [20, 40],
  biscuit: [10, 20],
  peanut: [20, 40],
  ride: [20, 40],
  milk: [30, 60],
  soap: [40, 80],
  veggies: [50, 100],
  detergent: [100, 200],
  medicine: [100, 200],
  dining: [200, 400],
  fuel: [200, 400],
  recharge: [200, 400],
  plans: [200, 400],
  groceries: [500, 1000],
  clothes: [500, 1000],
  shoes: [500, 1000],
  style: [200, 400],
  home: [500, 1000],
  gadgets: [1000, 2000],
  water: [300, 600],
  gas: [500, 1000],
  internet: [500, 1000],
  electricity: [500, 1000],
  rent: [5000, 10000],
};

const ITEM_EMOJI_MAP: Record<string, string> = {
  milk: '🥛',
  detergent: '🧴',
  soap: '🧼',
  veggies: '🥦',
  vegetables: '🥦',
  vegetable: '🥦',
  groceries: '🛒',
  grocery: '🛒',
  rent: '🏠',
  clothes: '👕',
  cloth: '👕',
  shoes: '👟',
  shoe: '👟',
  style: '🎒',
  accessories: '🎒',
  accessory: '🎒',
  home: '🛋️',
  gadgets: '🔌',
  electronics: '🔌',
  electricity: '💡',
  water: '💧',
  gas: '🔥',
  internet: '📶',
  wifi: '📶',
  recharge: '📱',
  plans: '🔄',
  subscriptions: '🔄',
  subscription: '🔄',
  tea: '☕',
  chai: '☕',
  coffee: '☕',
  snacks: '🍿',
  snack: '🍿',
  biscuit: '🍪',
  biscuits: '🍪',
  cookie: '🍪',
  cookies: '🍪',
  peanut: '🥜',
  peanuts: '🥜',
  fuel: '⛽',
  petrol: '⛽',
  diesel: '⛽',
  gasoline: '⛽',
  ride: '🚕',
  auto: '🚕',
  taxi: '🚕',
  cab: '🚕',
  car: '🚗',
  bike: '🏍️',
  service: '🔧',
  repair: '🔧',
  bus: '🚌',
  metro: '🚇',
  train: '🚆',
  flight: '✈️',
  parking: '🅿️',
  toll: '🛣️',
  dining: '🍽️',
  food: '🍽️',
  lunch: '🍱',
  dinner: '🍽️',
  breakfast: '🍳',
  pizza: '🍕',
  burger: '🍔',
  medicine: '💊',
  medical: '💊',
  doctor: '🩺',
  gym: '🏋️',
  haircut: '✂️',
  salon: '✂️',
  laundry: '🧺',
  fruit: '🍎',
  fruits: '🍎',
  apple: '🍎',
  banana: '🍌',
  mango: '🥭',
  juice: '🧃',
  bread: '🍞',
  eggs: '🥚',
  egg: '🥚',
  rice: '🍚',
  sugar: '🧂',
  salt: '🧂',
  oil: '🫗',
  onion: '🧅',
  potato: '🥔',
  tomato: '🍅',
  chocolate: '🍫',
  'ice cream': '🍦',
  cake: '🍰',
  gift: '🎁',
  flowers: '💐',
  book: '📚',
  books: '📚',
  phone: '📱',
  pet: '🐾',
};

export function getItemIcon(item: string): string {
  const key = item.trim().toLowerCase();
  if (ITEM_EMOJI_MAP[key]) {
    return ITEM_EMOJI_MAP[key];
  }
  // Check individual words inside custom multi-word names (e.g. "Car Service" -> 🚗)
  const words = key.split(/\s+/);
  for (const w of words) {
    if (ITEM_EMOJI_MAP[w]) {
      return ITEM_EMOJI_MAP[w];
    }
  }
  return item.trim().charAt(0).toUpperCase() || '?';
}

export function isEmojiIcon(icon: string): boolean {
  return icon.length > 1 || (icon.codePointAt(0) ?? 0) > 127;
}

export interface AmountOption {
  value: number;
  isLastPrice: boolean;
  isMultiple?: boolean;
}

export function getStarterAmounts(item?: string): [number, number] {
  if (!item) {
    return [10, 20];
  }
  return STARTER_AMOUNTS_MAP[item.trim().toLowerCase()] ?? [10, 20];
}

// Exact 1x, 2x, 3x multiples of the last saved amount (e.g., 21 -> 21, 42, 63)
export function getAmountOptions(
  lastPrice: number | null,
  item?: string
): AmountOption[] {
  if (lastPrice === null || !Number.isFinite(lastPrice) || lastPrice <= 0) {
    const [first, second] = getStarterAmounts(item);
    return [
      { value: first, isLastPrice: false },
      { value: second, isLastPrice: false },
    ];
  }

  const base = Math.round(lastPrice);
  return [
    { value: base, isLastPrice: true },
    { value: base * 2, isLastPrice: false, isMultiple: true },
    { value: base * 3, isLastPrice: false, isMultiple: true },
  ];
}

const ALIAS_MAP: Record<string, { category: CategoryId; item: string }> = {
  chai: { category: 'Extra', item: 'Tea' },
  auto: { category: 'Extra', item: 'Ride' },
  taxi: { category: 'Extra', item: 'Ride' },
  cab: { category: 'Extra', item: 'Ride' },
  petrol: { category: 'Extra', item: 'Fuel' },
  diesel: { category: 'Extra', item: 'Fuel' },
  gasoline: { category: 'Extra', item: 'Fuel' },
  'mobile recharge': { category: 'Utility', item: 'Recharge' },
  grocery: { category: 'Household', item: 'Groceries' },
  vegetables: { category: 'Household', item: 'Veggies' },
  vegetable: { category: 'Household', item: 'Veggies' },
  'home goods': { category: 'Shopping', item: 'Home' },
  electronics: { category: 'Shopping', item: 'Gadgets' },
  accessories: { category: 'Shopping', item: 'Style' },
  accessory: { category: 'Shopping', item: 'Style' },
  subscriptions: { category: 'Utility', item: 'Plans' },
  subscription: { category: 'Utility', item: 'Plans' },
  'cooking gas': { category: 'Utility', item: 'Gas' },
  wifi: { category: 'Utility', item: 'Internet' },
};

function buildLookupMap(
  customItems: Record<CategoryId, string[]>,
  currency: string
): Record<string, { category: CategoryId; item: string }> {
  const map: Record<string, { category: CategoryId; item: string }> = {
    ...ALIAS_MAP,
  };

  for (const category of CATEGORIES) {
    const combined = [...STARTER_ITEMS[category], ...(customItems[category] ?? [])];
    for (const item of combined) {
      const lower = item.toLowerCase();
      map[lower] = { category, item };
      if (lower.endsWith('ies') && lower.length > 4) {
        map[`${lower.slice(0, -3)}y`] = { category, item };
      } else if (lower.endsWith('es') && lower.length > 4) {
        map[lower.slice(0, -1)] = { category, item };
        map[lower.slice(0, -2)] = { category, item };
      } else if (lower.endsWith('s') && lower.length > 3) {
        map[lower.slice(0, -1)] = { category, item };
      }
    }
  }

  // When using $, "gas" commonly means car fuel; otherwise Utility Gas
  map.gas =
    currency === '$'
      ? { category: 'Extra', item: 'Fuel' }
      : { category: 'Utility', item: 'Gas' };

  return map;
}

// Check across ALL 4 categories so users never accidentally create duplicates
export function findItemAcrossCategories(
  rawName: string,
  customItems: Record<CategoryId, string[]>
): { category: CategoryId; item: string } | null {
  const lower = rawName.trim().toLowerCase();
  if (!lower) {
    return null;
  }

  for (const category of CATEGORIES) {
    const allItems = [...STARTER_ITEMS[category], ...(customItems[category] ?? [])];
    const match = allItems.find((item) => item.toLowerCase() === lower);
    if (match) {
      return { category, item: match };
    }
  }

  if (ALIAS_MAP[lower]) {
    return ALIAS_MAP[lower];
  }

  return null;
}

export interface ItemSuggestion {
  category: CategoryId;
  item: string;
  icon: string;
  isEmoji: boolean;
}

// Google-search-style live autocomplete suggestions across all 4 categories
export function getItemSuggestions(
  rawQuery: string,
  customItems: Record<CategoryId, string[]>,
  itemCounts: Record<string, number>,
  limit = 4
): ItemSuggestion[] {
  const query = rawQuery.trim().toLowerCase();
  // Only show suggestions while typing an item prefix/word (hide once a number is typed)
  if (!query || /\d/.test(query) || query.length > 24) {
    return [];
  }

  const seen = new Set<string>();
  const matches: Array<{ category: CategoryId; item: string; score: number }> = [];

  for (const category of CATEGORIES) {
    const items = [...STARTER_ITEMS[category], ...(customItems[category] ?? [])];
    for (const item of items) {
      const lower = item.toLowerCase();
      if (seen.has(lower)) {
        continue;
      }
      const startsWith = lower.startsWith(query);
      const wordStarts = lower.split(/\s+/).some((w) => w.startsWith(query));

      if (!startsWith && !wordStarts) {
        continue;
      }
      // Don't clutter with an exact match when user already finished typing it
      if (lower === query) {
        continue;
      }
      seen.add(lower);
      const count = itemCounts[`${category}::${lower}`] ?? 0;
      const matchBoost = startsWith ? 100 : 60;
      matches.push({ category, item, score: matchBoost + count * 3 });
    }
  }

  return matches
    .sort((a, b) => b.score - a.score || a.item.localeCompare(b.item))
    .slice(0, limit)
    .map(({ category, item }) => {
      const icon = getItemIcon(item);
      return { category, item, icon, isEmoji: isEmojiIcon(icon) };
    });
}

export type ParsedExpenseItem =
  | { type: 'matched'; category: CategoryId; item: string; amount: number; dayOffset: 0 | -1 }
  | { type: 'unknown'; itemLabel: string; amount: number; dayOffset: 0 | -1 };

const FILLER_WORDS =
  /\b(rs|inr|usd|eur|gbp|aed|dollars|dollar|euros|euro|pounds|pound|rupee|rupees|for|added|add|at|a|an|to|put|log|enter|save|spent|paid|bought|got|and|on|of|the|my|please|today|yesterday)\b/gi;

function titleCase(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function detectDayOffset(text: string): 0 | -1 {
  return /\byesterday\b/i.test(text) ? -1 : 0;
}

function matchPhraseToExpense(
  phrase: string,
  amount: number,
  dayOffset: 0 | -1,
  lookup: Record<string, { category: CategoryId; item: string }>
): ParsedExpenseItem | null {
  const cleanedPhrase = phrase
    .toLowerCase()
    .replace(/[₹$€£¥@.,!?;:()]/g, ' ')
    .replace(FILLER_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanedPhrase) {
    return null;
  }

  const keys = Object.keys(lookup).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(cleanedPhrase)) {
      const match = lookup[key];
      return {
        type: 'matched',
        category: match.category,
        item: match.item,
        amount,
        dayOffset,
      };
    }
  }

  return {
    type: 'unknown',
    itemLabel: titleCase(cleanedPhrase).slice(0, 40),
    amount,
    dayOffset,
  };
}

export function parseExpenseInput(
  rawInput: string,
  customItems: Record<CategoryId, string[]>,
  currency = ''
): ParsedExpenseItem[] {
  const cleaned = rawInput.trim().slice(0, 240).toLowerCase().replace(/[₹$€£¥]/g, ' ');
  if (!cleaned) {
    return [];
  }

  const globalDayOffset = detectDayOffset(cleaned);
  const lookup = buildLookupMap(customItems, currency);
  const results: ParsedExpenseItem[] = [];

  const tokens = cleaned
    .replace(/\band\b/gi, ',')
    .split(/[,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const chunk of tokens) {
    const chunkDayOffset: 0 | -1 = /\byesterday\b/i.test(chunk)
      ? -1
      : /\btoday\b/i.test(chunk)
        ? 0
        : globalDayOffset;

    const numRegex = /\d+(?:\.\d{1,2})?/g;
    const matches: Array<{ value: number; start: number; end: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = numRegex.exec(chunk)) !== null) {
      const num = Math.round(Number(m[0]));
      if (Number.isFinite(num) && num > 0 && num <= 10_000_000) {
        matches.push({ value: num, start: m.index, end: m.index + m[0].length });
      }
    }

    if (matches.length === 0) {
      continue;
    }

    if (matches.length === 1) {
      const only = matches[0];
      const phrase = (chunk.slice(0, only.start) + ' ' + chunk.slice(only.end)).trim();
      const parsed = matchPhraseToExpense(phrase, only.value, chunkDayOffset, lookup);
      if (parsed) {
        results.push(parsed);
      }
      continue;
    }

    const startsWithNumber =
      matches[0].start === 0 || /^[\s₹$€£¥rs.addat]*$/i.test(chunk.slice(0, matches[0].start));
    if (startsWithNumber) {
      for (let i = 0; i < matches.length; i++) {
        const cur = matches[i];
        const nextStart = i + 1 < matches.length ? matches[i + 1].start : chunk.length;
        const phrase = chunk.slice(cur.end, nextStart).trim();
        const parsed = matchPhraseToExpense(phrase, cur.value, chunkDayOffset, lookup);
        if (parsed) {
          results.push(parsed);
        }
      }
    } else {
      let cursor = 0;
      for (let i = 0; i < matches.length; i++) {
        const cur = matches[i];
        const phrase = chunk.slice(cursor, cur.start).trim();
        cursor = cur.end;
        const parsed = matchPhraseToExpense(phrase, cur.value, chunkDayOffset, lookup);
        if (parsed) {
          results.push(parsed);
        }
      }
    }
  }

  return results;
}

export function formatPreviewText(
  items: Array<{ item: string; amount: number; dayOffset?: 0 | -1 }>,
  currency: string
): string {
  if (items.length === 1) {
    const when = items[0].dayOffset === -1 ? ' for Yesterday' : '';
    return `Adding ${items[0].item} ${formatAmount(items[0].amount, currency)}${when}…`;
  }
  const formatted = items.map((entry) => `${entry.item} ${formatAmount(entry.amount, currency)}`);
  const summary =
    formatted.length === 2
      ? `${formatted[0]} & ${formatted[1]}`
      : `${formatted.slice(0, -1).join(', ')} & ${formatted[formatted.length - 1]}`;
  return `Adding ${summary}…`;
}

export function formatSavedPopup(
  items: Array<{ item: string; amount: number; dayOffset?: 0 | -1 }>,
  currency: string
): string {
  if (items.length === 1) {
    const when = items[0].dayOffset === -1 ? ' (yesterday)' : '';
    return `${items[0].item} ${formatAmount(items[0].amount, currency)}${when} saved.`;
  }
  const formatted = items.map((entry) => `${entry.item} ${formatAmount(entry.amount, currency)}`);
  const summary =
    formatted.length === 2
      ? `${formatted[0]} & ${formatted[1]}`
      : `${formatted.slice(0, -1).join(', ')} & ${formatted[formatted.length - 1]}`;
  return `${summary} saved.`;
}
