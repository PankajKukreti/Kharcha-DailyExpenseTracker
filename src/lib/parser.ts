import { CategoryId, PaymentMode, TransactionType } from '../data/categories';
import { roundForCurrency } from './currencies';

export interface ParsedTransaction {
  amount: number;
  type: TransactionType;
  category: CategoryId;
  paymentMode?: PaymentMode;
  note: string;
  date: string; // YYYY-MM-DD local date
  rawText: string;
}

export type VoiceParseResult =
  | { kind: 'transaction'; data: ParsedTransaction }
  | { kind: 'command_update_amount'; amount: number; rawText: string }
  | { kind: 'command_delete_last'; rawText: string }
  | { kind: 'command_done'; rawText: string }
  | { kind: 'unrecognized'; rawText: string };

export interface LiveTokenPill {
  id: string;
  kind: 'amount' | 'category' | 'type' | 'mode' | 'date';
  label: string;
  emoji?: string;
}

export function toLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftLocalDateISO(daysDelta: number): string {
  const dt = new Date();
  dt.setHours(12, 0, 0, 0);
  dt.setDate(dt.getDate() + daysDelta);
  return toLocalDateISO(dt);
}

export function formatReadableDate(iso: string): string {
  const today = toLocalDateISO();
  if (iso === today) return 'Today';
  if (iso === shiftLocalDateISO(-1)) return 'Yesterday';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// Convert spoken English/Hinglish number phrases to digits (e.g. "two fifty" -> "250")
const ONES: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
  panch: 5,
  das: 10,
  bees: 20,
  tees: 30,
  chalis: 40,
  pachas: 50,
  uno: 1,
  dos: 2,
  cinco: 5,
  diez: 10,
  veinte: 20,
  cincuenta: 50,
  cien: 100,
};

const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

function parseSpokenWordsNumber(text: string): number | null {
  const lower = text.toLowerCase();

  // Common Hinglish / colloquial shortcuts
  if (/\bdedh\s*(sau|hundred)\b/.test(lower)) return 150;
  if (/\bdhai\s*(sau|hundred)\b/.test(lower)) return 250;
  if (/\bhalf\s*(a\s*)?(k|thousand|grand)\b/.test(lower)) return 500;
  if (/\b(a|one)\s*grand\b/.test(lower)) return 1000;

  // Compact shorthand like "2k", "1.5k"
  const kMatch = lower.match(/\b(\d+(?:\.\d{1,2})?)\s*k\b/);
  if (kMatch) {
    const val = Number(kMatch[1]) * 1000;
    if (Number.isFinite(val) && val > 0) return val;
  }

  // Spoken sequence like "two fifty", "five thousand", "fifteen hundred", "two hundred thirty five"
  const words = lower.replace(/[^a-z\s-]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);
  let best = 0;
  let current = 0;
  let inNumber = false;
  let prevWasSmall = false;
  let prevSmallVal = 0;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w in ONES) {
      const val = ONES[w];
      // Handle "two fifty" -> 250
      if (prevWasSmall && prevSmallVal >= 1 && prevSmallVal <= 9 && val >= 20 && val <= 99) {
        current = current - prevSmallVal + prevSmallVal * 100 + val;
      } else {
        current += val;
      }
      inNumber = true;
      prevWasSmall = val >= 1 && val <= 9;
      prevSmallVal = val;
    } else if (w in TENS) {
      const val = TENS[w];
      if (prevWasSmall && prevSmallVal >= 1 && prevSmallVal <= 9) {
        current = current - prevSmallVal + prevSmallVal * 100 + val;
      } else {
        current += val;
      }
      inNumber = true;
      prevWasSmall = false;
    } else if (w === 'hundred' || w === 'sau') {
      current = (current === 0 ? 1 : current) * 100;
      inNumber = true;
      prevWasSmall = false;
    } else if (w === 'thousand' || w === 'hazar' || w === 'hazaar') {
      current = (current === 0 ? 1 : current) * 1000;
      best += current;
      current = 0;
      inNumber = true;
      prevWasSmall = false;
    } else if (w === 'lakh' || w === 'lac') {
      current = (current === 0 ? 1 : current) * 100000;
      best += current;
      current = 0;
      inNumber = true;
      prevWasSmall = false;
    } else if (inNumber) {
      if (w === 'and' && i + 1 < words.length && (words[i + 1] in ONES || words[i + 1] in TENS)) {
        continue;
      }
      break;
    }
  }

  const total = best + current;
  return total > 0 ? total : null;
}

function extractAmount(raw: string): { amount: number | null; cleaned: string } {
  const normalized = raw
    .replace(/(\d),(\d{2,3})/g, '$1$2')
    .replace(/(\d),(\d{3})/g, '$1$2');

  // Check shorthand "2k" / "1.5k" first
  const kMatch = normalized.match(/\b(\d+(?:\.\d{1,2})?)\s*k\b/i);
  if (kMatch) {
    const val = Number(kMatch[1]) * 1000;
    if (Number.isFinite(val) && val > 0 && val <= 100_000_000) {
      return { amount: val, cleaned: normalized.replace(kMatch[0], ' ') };
    }
  }

  // Standard digits (ignore lone date numbers like "15 dec" if another number exists)
  const monthPat =
    '(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)';
  const withoutDateDigits = normalized
    .replace(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${monthPat}\\b`, 'gi'), ' ')
    .replace(new RegExp(`\\b${monthPat}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`, 'gi'), ' ');

  const digitMatches = Array.from(withoutDateDigits.matchAll(/\d+(?:\.\d{1,3})?/g));
  if (digitMatches.length > 0) {
    // Prefer the largest reasonable currency number when e.g. "2 coffees for 180"
    let chosen = digitMatches[0];
    if (digitMatches.length > 1) {
      const candidates = digitMatches.map((m) => ({ match: m, val: Number(m[0]) }));
      const largest = candidates.reduce((best, cur) => (cur.val > best.val ? cur : best), candidates[0]);
      chosen = largest.match;
    }
    const val = Number(chosen[0]);
    if (Number.isFinite(val) && val > 0 && val <= 100_000_000) {
      return {
        amount: val,
        cleaned: normalized.replace(chosen[0], ' '),
      };
    }
  }

  // Fallback to spoken words ("two fifty", "five thousand", "dedh sau")
  const spoken = parseSpokenWordsNumber(normalized);
  if (spoken !== null && spoken <= 100_000_000) {
    return { amount: spoken, cleaned: normalized };
  }

  return { amount: null, cleaned: normalized };
}

const INCOME_KEYWORDS =
  /\b(received|receive|salary|salaried|freelance|income|earned|earn|credited|credit|bonus|refund|cashback|dividend|reimbursement|got paid|paid me|client payment|stipend|pension|rental income|profit|deposit|deposited|mil gaya|mili|aaya|aaye|kamaya|ingreso|sueldo|cobro|recibi|recibí)\b/i;

const EXPENSE_KEYWORDS =
  /\b(spent|spend|paid|pay|bought|buy|ordered|order|charged|expense|bill|cost|tip|tipped|kharcha|diya|liye|gasto|gaste|pague|pagué|compra|compré)\b/i;

function detectType(text: string): TransactionType {
  if (INCOME_KEYWORDS.test(text) && !/\b(spent|bought|paid for|ordered)\b/i.test(text)) {
    return 'income';
  }
  if (EXPENSE_KEYWORDS.test(text)) {
    return 'expense';
  }
  return 'expense';
}

const CATEGORY_RULES: Array<{ category: CategoryId; pattern: RegExp }> = [
  {
    category: 'Subscriptions',
    pattern:
      /\b(netflix|hotstar|prime video|amazon prime|spotify|youtube premium|disney|hulu|apple tv|icloud|chatgpt|subscription|subscriptions|ott|membership|plan|plans|recharge|mobile recharge|jio|airtel)\b/i,
  },
  {
    category: 'Food',
    pattern:
      /\b(food|lunch|dinner|breakfast|brunch|meal|coffee|tea|chai|latte|espresso|cafe|restaurant|dining|pizza|burger|biryani|dosa|momos|sandwich|snack|snacks|biscuit|cookie|chocolate|dessert|cake|ice cream|zomato|swiggy|ubereats|doordash|drink|juice|water bottle|comida|almuerzo|cena|desayuno|khana|nashta|bakery|peanut)\b/i,
  },
  {
    category: 'Transport',
    pattern:
      /\b(uber|lyft|ola|rapido|auto|taxi|cab|ride|fuel|petrol|diesel|gas station|gasoline|parking|toll|metro|subway|train|bus|flight|ticket|airline|commute|car wash|car service|bike|service|repair|tyre|tire|viaje|transporte|gasolina)\b/i,
  },
  {
    category: 'Groceries',
    pattern:
      /\b(grocery|groceries|supermarket|milk|doodh|bread|eggs|egg|veggies|vegetable|vegetables|sabzi|fruit|fruits|apple|banana|onion|tomato|potato|rice|flour|atta|oil|sugar|salt|spices|kirana|bigbasket|blinkit|instamart|zepto|walmart|costco|whole foods|aldi|trader joe|paneer|butter|cheese|yogurt|curd|soap|detergent|shampoo)\b/i,
  },
  {
    category: 'Bills',
    pattern:
      /\b(rent|electricity|power|electric|water bill|water|gas bill|cooking gas|cylinder|wifi|wi-fi|internet|broadband|phone bill|utility|utilities|insurance|tax|taxes|emi|loan|mortgage|maintenance|society|factura|alquiler|luz|agua|bijli|kiraya)\b/i,
  },
  {
    category: 'Health',
    pattern:
      /\b(medicine|medicines|medical|pharmacy|doctor|clinic|hospital|dentist|dental|checkup|test|lab|health|gym|fitness|workout|yoga|vitamin|vitamins|protein|supplement|salon|haircut|barber|skincare|therapy|salud|farmacia|medico|dawai)\b/i,
  },
  {
    category: 'Shopping',
    pattern:
      /\b(shopping|shop|clothes|cloth|shirt|t-shirt|jeans|dress|shoes|shoe|sneakers|jacket|watch|bag|wallet|accessories|accessory|style|electronics|gadget|gadgets|phone|laptop|headphones|charger|cable|amazon|flipkart|myntra|zara|nike|ikea|furniture|home goods|gift|gifts|present|flowers|book|books|compra|ropa)\b/i,
  },
  {
    category: 'Entertainment',
    pattern:
      /\b(movie|movies|cinema|theatre|theater|concert|show|event|party|club|bar|pub|game|gaming|steam|playstation|xbox|trip|vacation|holiday|hotel|travel|tour|park|museum|bowling|fun|entertainment|cine|fiesta)\b/i,
  },
];

function detectCategory(text: string, type: TransactionType, currencyCode: string): CategoryId {
  if (type === 'income') {
    return 'Income';
  }
  // Currency-aware shortcut: "gas" means Transport fuel in USD/CAD
  if (/\bgas\b/i.test(text) && !/\bcooking gas\b/i.test(text) && (currencyCode === 'USD' || currencyCode === 'CAD')) {
    return 'Transport';
  }
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(text)) {
      return rule.category;
    }
  }
  if (/\bgas\b/i.test(text)) {
    return 'Bills';
  }
  return 'Other';
}

function detectPaymentMode(text: string): PaymentMode | undefined {
  if (/\b(upi|gpay|google pay|phonepe|paytm|venmo|zelle|paypal|online|wallet)\b/i.test(text)) {
    return 'UPI/Online';
  }
  if (/\b(card|credit card|debit card|credit|debit|visa|mastercard|amex|tap to pay)\b/i.test(text)) {
    return 'Card';
  }
  if (/\b(cash|nakad|efectivo)\b/i.test(text)) {
    return 'Cash';
  }
  if (/\b(bank|transfer|neft|imps|rtgs|wire|ach|account)\b/i.test(text)) {
    return 'Bank';
  }
  return undefined;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function detectDateISO(text: string): string {
  const lower = text.toLowerCase();
  if (/\b(day before yesterday|parso|parson)\b/.test(lower)) {
    return shiftLocalDateISO(-2);
  }
  if (/\b(yesterday|last night|kal|ayer)\b/.test(lower)) {
    return shiftLocalDateISO(-1);
  }
  if (/\b(today|just now|now|right now|aaj|hoy)\b/.test(lower)) {
    return toLocalDateISO();
  }

  // Specific date like "15 dec" or "december 15"
  const m1 = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\b/);
  const m2 = lower.match(/\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+(\d{1,2})(?:st|nd|rd|th)?\b/);

  const day = m1 ? Number(m1[1]) : m2 ? Number(m2[2]) : null;
  const monKey = m1 ? m1[2] : m2 ? m2[1] : null;
  if (day && monKey && day >= 1 && day <= 31 && monKey in MONTH_INDEX) {
    const now = new Date();
    const target = new Date(now.getFullYear(), MONTH_INDEX[monKey], day, 12);
    if (target.getTime() > now.getTime() + 86_400_000 * 7) {
      target.setFullYear(now.getFullYear() - 1);
    }
    return toLocalDateISO(target);
  }

  return toLocalDateISO();
}

const NOISE_WORDS =
  /\b(rs|inr|usd|eur|gbp|jpy|aed|dollars|dollar|bucks|buck|euros|euro|pounds|pound|rupees|rupee|dirhams|dirham|spent|spend|paid|pay|bought|buy|ordered|order|received|receive|credited|credit|earned|earn|got|just|now|right|today|yesterday|last|night|day|before|on|at|for|from|to|in|my|the|a|an|of|and|with|via|by|using|through|please|can|you|could|would|will|hey|ok|okay|me|i|want|like|tell|about|around|maybe|record|track|add|added|log|logged|enter|save|put|upi|gpay|phonepe|paytm|cash|card|credit|debit|bank|transfer|online|expense|income|rs\.)\b/gi;

function buildCleanNote(rawCleaned: string, category: CategoryId, type: TransactionType): string {
  const withoutDates = rawCleaned
    .replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\b/gi, ' ')
    .replace(/\b(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}(?:st|nd|rd|th)?\b/gi, ' ')
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|grand|sau|hazar|hazaar|lakh|dedh|dhai)\b/gi, ' ');

  const stripped = withoutDates
    .replace(/[₹$€£¥₩₱₺฿@=.,!?;:()/-]/g, ' ')
    .replace(NOISE_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped) {
    return type === 'income' ? 'Income' : category;
  }

  return stripped
    .split(/\s+/)
    .slice(0, 5)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .slice(0, 48);
}

// Shared 5x+ typo guard used by BOTH Style A (Classic Tap) and Style B (Voice Orb)
export function checkUnusuallyHighAmount(
  note: string,
  category: CategoryId,
  amount: number,
  history: Array<{ note: string; category: CategoryId; type: TransactionType; amount: number }>
): { unusual: boolean; typical: number } {
  const lower = note.trim().toLowerCase();
  const amounts = history
    .filter(
      (tx) =>
        tx.type === 'expense' &&
        tx.amount > 0 &&
        tx.category === category &&
        tx.note.trim().toLowerCase() === lower
    )
    .map((tx) => tx.amount)
    .sort((a, b) => a - b);

  if (amounts.length === 0) {
    return { unusual: false, typical: 0 };
  }
  const mid = Math.floor(amounts.length / 2);
  const typical =
    amounts.length % 2 === 0
      ? Math.round((amounts[mid - 1] + amounts[mid]) / 2)
      : amounts[mid];

  if (typical <= 0) {
    return { unusual: false, typical: 0 };
  }
  return {
    unusual: amount >= typical * 5 && amount - typical >= 100,
    typical,
  };
}

// Instant local regex/keyword parser (< 50ms)
export function parseVoiceInput(rawText: string, currencyCode: string): VoiceParseResult {
  const text = rawText.trim();
  if (!text) {
    return { kind: 'unrecognized', rawText: text };
  }

  const lower = text.toLowerCase();

  // Batch mode exit command
  if (/^(done|stop|finish|finished|exit|close|that'?s all|bas|khatam)[.!?]*$/i.test(lower.trim())) {
    return { kind: 'command_done', rawText: text };
  }

  // Voice delete/undo command
  if (
    /\b(delete|remove|undo|cancel|scratch)\b.*\b(last|previous|that|entry|expense|transaction)\b/i.test(lower) ||
    /^(undo|delete last|remove last)[.!?]*$/i.test(lower)
  ) {
    return { kind: 'command_delete_last', rawText: text };
  }

  // Voice correction command ("change that to 300", "make it 250", "update last to 400")
  if (/\b(change|make|update|fix|correct|set)\b.*\b(to|it)\b/i.test(lower) && !/\b(bought|spent|paid for|ordered)\b/i.test(lower)) {
    const { amount } = extractAmount(text);
    if (amount !== null && amount > 0) {
      return {
        kind: 'command_update_amount',
        amount: roundForCurrency(amount, currencyCode),
        rawText: text,
      };
    }
  }

  // Standard expense/income extraction
  const { amount, cleaned } = extractAmount(text);
  if (amount === null || amount <= 0) {
    return { kind: 'unrecognized', rawText: text };
  }

  const type = detectType(text);
  const category = detectCategory(text, type, currencyCode);
  const paymentMode = detectPaymentMode(text);
  const date = detectDateISO(text);
  const note = buildCleanNote(cleaned, category, type);

  return {
    kind: 'transaction',
    data: {
      amount: roundForCurrency(amount, currencyCode),
      type,
      category,
      paymentMode,
      note,
      date,
      rawText: text,
    },
  };
}

// Live slot-machine pills floating above the Voice Orb as words arrive
export function parseLiveTokens(interimText: string, currencySymbol: string, currencyCode: string): LiveTokenPill[] {
  const text = interimText.trim();
  if (!text) return [];

  const pills: LiveTokenPill[] = [];
  const { amount } = extractAmount(text);
  if (amount !== null && amount > 0) {
    pills.push({ id: 'amount', kind: 'amount', label: `${currencySymbol}${amount}` });
  }

  const type = detectType(text);
  if (INCOME_KEYWORDS.test(text) || EXPENSE_KEYWORDS.test(text)) {
    pills.push({
      id: 'type',
      kind: 'type',
      label: type === 'income' ? 'Income' : 'Expense',
    });
  }

  const category = detectCategory(text, type, currencyCode);
  if (category !== 'Other' || pills.length > 0) {
    const emojiMap: Record<CategoryId, string> = {
      Food: '🍜',
      Transport: '🚕',
      Bills: '⚡',
      Shopping: '🛍️',
      Groceries: '🛒',
      Health: '💊',
      Entertainment: '🎬',
      Subscriptions: '📺',
      Income: '💰',
      Other: '✨',
    };
    if (category !== 'Other') {
      pills.push({ id: 'category', kind: 'category', emoji: emojiMap[category], label: category });
    }
  }

  const mode = detectPaymentMode(text);
  if (mode) {
    pills.push({ id: 'mode', kind: 'mode', label: mode });
  }

  const date = detectDateISO(text);
  if (date !== toLocalDateISO()) {
    pills.push({ id: 'date', kind: 'date', label: formatReadableDate(date) });
  }

  return pills;
}

// Clean fallback hook ready for an optional LLM parser endpoint in future versions
export async function parseWithOptionalLLM(
  rawText: string,
  currencyCode: string,
  llmEndpoint?: string
): Promise<VoiceParseResult> {
  const fastResult = parseVoiceInput(rawText, currencyCode);
  if (fastResult.kind !== 'unrecognized' || !llmEndpoint) {
    return fastResult;
  }
  try {
    const res = await fetch(llmEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: rawText, currency: currencyCode }),
    });
    if (!res.ok) return fastResult;
    const data = (await res.json()) as Partial<ParsedTransaction>;
    if (typeof data.amount === 'number' && data.amount > 0) {
      return {
        kind: 'transaction',
        data: {
          amount: roundForCurrency(data.amount, currencyCode),
          type: data.type === 'income' ? 'income' : 'expense',
          category: data.category ?? 'Other',
          paymentMode: data.paymentMode,
          note: (data.note || 'Expense').slice(0, 48),
          date: data.date || toLocalDateISO(),
          rawText,
        },
      };
    }
    return fastResult;
  } catch {
    return fastResult;
  }
}

// Safe built-in + / - calculator evaluator for the manual drawer (no eval!)
export function evaluateQuickMath(expr: string, currencyCode: string): number | null {
  const cleaned = expr.replace(/[^0-9.+\-]/g, '');
  if (!cleaned) return null;
  const tokens = cleaned.match(/[+-]?[0-9]*\.?[0-9]+/g);
  if (!tokens || tokens.length === 0) return null;
  let total = 0;
  for (const tok of tokens) {
    const num = Number(tok);
    if (!Number.isFinite(num)) return null;
    total += num;
  }
  if (!Number.isFinite(total) || total <= 0) return null;
  return roundForCurrency(Math.min(total, 100_000_000), currencyCode);
}
