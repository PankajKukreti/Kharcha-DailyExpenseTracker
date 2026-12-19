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

export const STARTER_ITEMS: Record<CategoryId, readonly string[]> = {
  Household: ['Milk', 'Detergent', 'Pen', 'Pencil', 'Stationery', 'Soap', 'Vegetables'],
  Shopping: ['Clothes', 'Shoes', 'Grocery'],
  Utility: ['Electricity', 'Water', 'Gas', 'Internet', 'Mobile recharge'],
  Extra: ['Tea', 'Snacks', 'Petrol', 'Ride', 'Medicine'],
};

const STARTER_AMOUNTS_MAP: Record<string, [number, number]> = {
  pen: [5, 10],
  pencil: [5, 10],
  tea: [10, 20],
  snacks: [10, 20],
  ride: [10, 20],
  auto: [10, 20],
  milk: [30, 50],
  soap: [30, 50],
  vegetables: [30, 50],
  detergent: [100, 200],
  stationery: [100, 200],
  medicine: [100, 200],
  petrol: [100, 200],
  'mobile recharge': [100, 200],
  grocery: [500, 1000],
  clothes: [500, 1000],
  shoes: [500, 1000],
  water: [500, 1000],
  gas: [500, 1000],
  internet: [500, 1000],
  electricity: [500, 1000],
};

const ITEM_EMOJI_MAP: Record<string, string> = {
  milk: '🥛',
  detergent: '🧴',
  pen: '🖊️',
  pencil: '✏️',
  stationery: '📓',
  soap: '🧼',
  vegetables: '🥦',
  vegetable: '🥦',
  clothes: '👕',
  cloth: '👕',
  shoes: '👟',
  shoe: '👟',
  grocery: '🛒',
  groceries: '🛒',
  electricity: '💡',
  water: '💧',
  gas: '🔥',
  internet: '📶',
  'mobile recharge': '📱',
  tea: '☕',
  snacks: '🍪',
  snack: '🍪',
  petrol: '⛽',
  ride: '🚕',
  auto: '🚕',
  taxi: '🚕',
  cab: '🚕',
  medicine: '💊',
  mango: '🥭',
  bread: '🍞',
  eggs: '🥚',
  coffee: '☕',
};

export function getItemIcon(item: string): string {
  const key = item.trim().toLowerCase();
  if (ITEM_EMOJI_MAP[key]) {
    return ITEM_EMOJI_MAP[key];
  }
  return item.trim().charAt(0).toUpperCase() || '?';
}

export function isEmojiIcon(icon: string): boolean {
  return icon.length > 1 || (icon.codePointAt(0) ?? 0) > 127;
}

export interface AmountOption {
  value: number;
  isLastPrice: boolean;
  isPastPrice?: boolean;
}

export function getStarterAmounts(item?: string): [number, number] {
  if (!item) {
    return [10, 20];
  }
  return STARTER_AMOUNTS_MAP[item.trim().toLowerCase()] ?? [10, 20];
}

export function getAmountOptions(
  lastPrice: number | null,
  item?: string,
  pastPrices: number[] = []
): AmountOption[] {
  if (lastPrice === null || !Number.isFinite(lastPrice) || lastPrice <= 0) {
    const [first, second] = getStarterAmounts(item);
    return [
      { value: first, isLastPrice: false },
      { value: second, isLastPrice: false },
    ];
  }

  const rounded = Math.round(lastPrice);
  const step =
    rounded >= 1000 ? 100 : rounded >= 100 ? 50 : rounded <= 10 ? 5 : 10;
  const isRound = rounded % step === 0;

  const below = isRound ? rounded - step : Math.floor(rounded / step) * step;
  const above = isRound ? rounded + step : Math.ceil(rounded / step) * step;

  const options: AmountOption[] = [{ value: rounded, isLastPrice: true }];
  const used = new Set<number>([rounded]);

  const uniquePast = pastPrices
    .map((p) => Math.round(p))
    .filter((p) => p > 0 && !used.has(p));

  if (uniquePast.length > 0) {
    const secondReal = uniquePast[0];
    options.push({ value: secondReal, isLastPrice: false, isPastPrice: true });
    used.add(secondReal);

    const thirdCandidates = [above, below, ...uniquePast.slice(1)];
    for (const candidate of thirdCandidates) {
      if (candidate > 0 && !used.has(candidate)) {
        options.push({ value: candidate, isLastPrice: false });
        used.add(candidate);
        break;
      }
    }
    return options;
  }

  if (below > 0 && !used.has(below)) {
    options.push({ value: below, isLastPrice: false });
    used.add(below);
  }
  if (above > 0 && !used.has(above)) {
    options.push({ value: above, isLastPrice: false });
    used.add(above);
  }

  return options;
}

export type ParsedExpenseItem =
  | { type: 'matched'; category: CategoryId; item: string; amount: number }
  | { type: 'unknown'; itemLabel: string; amount: number };

const FILLER_WORDS =
  /\b(rs|inr|usd|eur|gbp|aed|dollars|dollar|euros|euro|pounds|pound|rupee|rupees|for|added|add|spent|paid|bought|got|and|on|of|the)\b/gi;

function titleCase(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function buildLookupMap(
  customItems: Record<CategoryId, string[]>
): Record<string, { category: CategoryId; item: string }> {
  const map: Record<string, { category: CategoryId; item: string }> = {
    auto: { category: 'Extra', item: 'Ride' },
    taxi: { category: 'Extra', item: 'Ride' },
    cab: { category: 'Extra', item: 'Ride' },
    coffee: { category: 'Extra', item: 'Tea' },
  };

  for (const category of CATEGORIES) {
    const combined = [...STARTER_ITEMS[category], ...(customItems[category] ?? [])];
    for (const item of combined) {
      const lower = item.toLowerCase();
      map[lower] = { category, item };
      if (lower.endsWith('es') && lower.length > 4) {
        map[lower.slice(0, -1)] = { category, item };
        map[lower.slice(0, -2)] = { category, item };
      } else if (lower.endsWith('s') && lower.length > 3) {
        map[lower.slice(0, -1)] = { category, item };
      }
    }
  }

  return map;
}

function matchPhraseToExpense(
  phrase: string,
  amount: number,
  lookup: Record<string, { category: CategoryId; item: string }>
): ParsedExpenseItem | null {
  const cleanedPhrase = phrase
    .toLowerCase()
    .replace(/[₹$€£¥.,!?;:()]/g, ' ')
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
      };
    }
  }

  return {
    type: 'unknown',
    itemLabel: titleCase(cleanedPhrase).slice(0, 32),
    amount,
  };
}

export function parseExpenseInput(
  rawInput: string,
  customItems: Record<CategoryId, string[]>
): ParsedExpenseItem[] {
  const cleaned = rawInput.trim().slice(0, 240).toLowerCase().replace(/[₹$€£¥]/g, ' ');
  if (!cleaned) {
    return [];
  }

  const lookup = buildLookupMap(customItems);
  const results: ParsedExpenseItem[] = [];

  const tokens = cleaned
    .replace(/\band\b/gi, ',')
    .split(/[,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const chunk of tokens) {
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
      const parsed = matchPhraseToExpense(phrase, only.value, lookup);
      if (parsed) {
        results.push(parsed);
      }
      continue;
    }

    const startsWithNumber =
      matches[0].start === 0 || /^[\s₹$€£¥rs.]*$/i.test(chunk.slice(0, matches[0].start));
    if (startsWithNumber) {
      for (let i = 0; i < matches.length; i++) {
        const cur = matches[i];
        const nextStart = i + 1 < matches.length ? matches[i + 1].start : chunk.length;
        const phrase = chunk.slice(cur.end, nextStart).trim();
        const parsed = matchPhraseToExpense(phrase, cur.value, lookup);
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
        const parsed = matchPhraseToExpense(phrase, cur.value, lookup);
        if (parsed) {
          results.push(parsed);
        }
      }
    }
  }

  return results;
}

export function formatSavedPopup(
  items: Array<{ item: string; amount: number }>,
  currency: string
): string {
  if (items.length === 1) {
    return `${items[0].item} ${formatAmount(items[0].amount, currency)} added. Your details have been saved.`;
  }
  const formatted = items.map((entry) => `${entry.item} ${formatAmount(entry.amount, currency)}`);
  const summary =
    formatted.length === 2
      ? `${formatted[0]} and ${formatted[1]}`
      : `${formatted.slice(0, -1).join(', ')} and ${formatted[formatted.length - 1]}`;
  return `${summary} added. Your details have been saved.`;
}
