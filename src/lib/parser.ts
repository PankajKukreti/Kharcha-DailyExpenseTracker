import {
  CategoryId,
  getCategoryMeta,
  INTEREST_PRESETS,
  PaymentMode,
  TransactionType,
} from '../data/categories';
import { getItemSuggestions } from '../data/catalog';
import { roundForCurrency } from './currencies';

export interface AliasMatchInfo {
  spoken: string;
  canonical: string;
}

export interface HistoryHintItem {
  note: string;
  category: CategoryId;
  type: TransactionType;
  createdAt?: number;
}

export interface ParsedTransaction {
  amount: number;
  type: TransactionType;
  category: CategoryId;
  paymentMode?: PaymentMode;
  note: string;
  memo?: string;
  date: string; // YYYY-MM-DD local date
  rawText: string;
  aliasMatch?: AliasMatchInfo;
  hadExtraDetails?: boolean;
}

export type VoiceParseResult =
  | { kind: 'transaction'; data: ParsedTransaction }
  | { kind: 'transactions'; items: ParsedTransaction[] }
  | {
      kind: 'needs_quantity';
      unitPrice: number;
      note: string;
      category: CategoryId;
      paymentMode?: PaymentMode;
      date: string;
      rawText: string;
    }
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
  const currentYear = Number(today.slice(0, 4));
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(y !== currentYear ? { year: 'numeric' } : {}),
  });
}

export function formatReadableTime(timestampMs?: number): string {
  if (!timestampMs || !Number.isFinite(timestampMs)) return '';
  const dt = new Date(timestampMs);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatReadableDateTime(iso: string, createdAt?: number): string {
  const datePart = formatReadableDate(iso);
  const timePart = formatReadableTime(createdAt);
  return timePart ? `${datePart}, ${timePart}` : datePart;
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

function stripDatePhrases(text: string): string {
  const monthPat =
    '(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)';
  return text
    .replace(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${monthPat}[,]?\\s+20\\d{2}\\b`, 'gi'), ' ')
    .replace(new RegExp(`\\b${monthPat}\\s+\\d{1,2}(?:st|nd|rd|th)?[,]?\\s+20\\d{2}\\b`, 'gi'), ' ')
    .replace(new RegExp(`\\b${monthPat}[,]?\\s+20\\d{2}\\b`, 'gi'), ' ')
    .replace(/\b(?:in|of|year)\s+20\d{2}\b/gi, ' ')
    .replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:this\s+month|current\s+month)\b/gi, ' ')
    .replace(/\bon\s+(?:the\s+)?\d{1,2}(?:st|nd|rd|th)\b/gi, ' ')
    .replace(/\b\d{1,2}(?:st|nd|rd|th)\b/gi, ' ')
    .replace(/\b\d{1,2}\s+days?\s+ago\b/gi, ' ')
    .replace(/\blast\s+(?:sun|sunday|mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)\b/gi, ' ')
    .replace(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${monthPat}\\b`, 'gi'), ' ')
    .replace(new RegExp(`\\b${monthPat}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`, 'gi'), ' ');
}

function normalizeSpeechSlips(text: string): string {
  return text
    // Common speech-to-text splits & mishearings for popular OTT / subscription brands
    .replace(/\bnet\s*(?:felix|flix|flicks|flex)\b/gi, 'Netflix')
    .replace(/\bspot\s*(?:ify|ifi|ty\s*fie)\b/gi, 'Spotify')
    .replace(/\byou\s*tube\s*music\b/gi, 'YouTube Music')
    .replace(/\byt\s*music\b/gi, 'YouTube Music')
    .replace(/\byou\s*tube\s*premium\b/gi, 'YouTube Premium')
    .replace(/\byt\s*premium\b/gi, 'YouTube Premium')
    .replace(/\bhot\s*star\b/gi, 'Hotstar')
    .replace(/\b(?:jio|gio)\s*cinema\b/gi, 'JioCinema')
    .replace(/\b(?:i|eye)\s*cloud\b/gi, 'iCloud')
    .replace(/\bprime\s*video\b/gi, 'Prime Video')
    .replace(/\bsony\s*liv\b/gi, 'SonyLIV')
    .replace(/\bzee\s*(?:five|5)\b/gi, 'ZEE5')
    .replace(/\bat\s+the\s+rate\s*(?:of\s*)?/gi, ' ')
    .replace(/\bred\s+(?=rupees?|rs\.?|inr|₹)/gi, ' ')
    .replace(/\brate\s+(?=rupees?|rs\.?|inr|₹)/gi, ' ')
    .replace(/\bequals?\s+to\b|\bequals?\b/gi, ' ')
    .replace(/\b(a|one)\s+hundred\b/gi, '100')
    .replace(/\b(a|one)\s+thousand\b/gi, '1000');
}

function extractAmount(raw: string): { amount: number | null; cleaned: string } {
  const normalized = normalizeSpeechSlips(raw)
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

  // Standard digits (never confuse dates like "10th of this month", "2 days ago", "15 dec" with amount!)
  const withoutDateDigits = stripDatePhrases(normalized);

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
        cleaned: withoutDateDigits.replace(chosen[0], ' '),
      };
    }
  }

  // Fallback to spoken words ("two fifty", "five thousand", "dedh sau")
  const spoken = parseSpokenWordsNumber(withoutDateDigits);
  if (spoken !== null && spoken <= 100_000_000) {
    return { amount: spoken, cleaned: withoutDateDigits };
  }

  return { amount: null, cleaned: withoutDateDigits };
}

const INCOME_KEYWORDS =
  /\b(received|receive|salary|salaried|freelance|income|earned|earn|credited|credit|bonus|refund|cashback|dividend|reimbursement|got paid|paid me|client payment|stipend|pension|rental income|profit|deposit|deposited|mil gaya|mili|aaya|aaye|kamaya|ingreso|sueldo|cobro|recibi|recibí)\b/i;

const EXPENSE_KEYWORDS =
  /\b(spent|spend|paid|pay|bought|buy|ordered|order|charged|expense|bill|cost|tip|tipped|kharcha|diya|liye|gasto|gaste|pague|pagué|compra|compré)\b/i;

function detectType(_text: string): TransactionType {
  return 'expense';
}

// Light singular/plural stemmer so "peanuts" == "peanut", "pastries" == "pastry", "sweets" == "sweet"
function stemWord(word: string): string {
  const w = word.trim().toLowerCase();
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && (w.endsWith('ches') || w.endsWith('shes') || w.endsWith('xes') || w.endsWith('ses'))) {
    return w.slice(0, -2);
  }
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

const CATEGORY_RULES: Array<{ category: CategoryId; pattern: RegExp }> = [
  {
    category: 'Investments',
    pattern:
      /\b(investments?|invest|nps|sip|mutual\s*funds?|stocks?|shares?|etf|ppf|demat|zerodha|broking|brokers?|groww|upstox|fixed\s*deposits?|fd)\b/i,
  },
  {
    category: 'Kids',
    pattern:
      /\b(kids?|child(?:ren)?|baby|babies|infant|diapers?|school(?:\s+fees?)?|tuition|uniforms?|daycare|toys?|baby\s*food)\b/i,
  },
  {
    category: 'Subscriptions',
    pattern:
      /\b(netflix|hotstar|jiocinema|sonyliv|zee5|prime video|amazon prime|spotify|youtube music|youtube premium|disney|hulu|apple tv|icloud|google one|chatgpt|subscriptions?|ott|memberships?|plans?|recharges?|mobile recharges?|jio|airtel)\b/i,
  },
  {
    category: 'Food',
    pattern:
      /\b(foods?|lunch|dinner|breakfast|brunch|meals?|coffees?|teas?|chai|lattes?|espresso|cafes?|restaurants?|dining|pizzas?|burgers?|biryani|dosas?|momos?|sandwich(?:es)?|snacks?|biscuits?|cookies?|chocolates?|desserts?|cakes?|pastr(?:y|ies)|pastels?|puffs?|samosas?|kachoris?|patties|rolls?|wraps?|noodles|maggi|pasta|fries|shakes?|smoothies?|ice cream|peanuts?|sweets?|mithai|ladoos?|laddus?|jalebis?|barfis?|halwa|chips|namkeen|bhujia|nuts?|almonds?|cashews?|popcorn|chaat|panipuri|golgappe|parathas?|thalis?|idlis?|vadas?|rotis?|dal|daal|lassi|sodas?|cold drinks?|zomato|swiggy|ubereats|doordash|drinks?|juices?|water bottle|comida|almuerzo|cena|desayuno|khana|nashta|bakery)\b/i,
  },
  {
    category: 'Transport',
    pattern:
      /\b(uber|lyft|ola|rapido|autos?|taxis?|cabs?|rides?|fuel|petrol|diesel|gas station|gasoline|parking|tolls?|metro|subway|trains?|bus(?:es)?|flights?|tickets?|airlines?|commute|car wash|car service|bikes?|service|repairs?|tyres?|tires?|viaje|transporte|gasolina)\b/i,
  },
  {
    category: 'Groceries',
    pattern:
      /\b(grocer(?:y|ies)|household|ration|supermarket|milk|doodh|bread|eggs?|veggies?|vegetables?|sabzi|fruits?|apples?|bananas?|onions?|tomato(?:es)?|potato(?:es)?|rice|flour|atta|aata|dahi|masala|oil|sugar|salt|spices?|kirana|bigbasket|blinkit|instamart|zepto|walmart|costco|whole foods|aldi|trader joe|paneer|butter|cheese|yogurt|curd|soaps?|detergents?|surf|ariel|tide|vim|harpic|phenyl|lizol|colin|scrubber|shampoos?|toothpaste|colgate|maids?|cooks?|househelp|clean(?:er|ers|ing)?|sweep(?:ing)?|dusting|wiping|washing|laundry|ironing|dhobi|brooms?|jhadu|mops?|mopping|pocha|pochha|wipers?|tissues?|toilet paper|garbage|plumbers?|electricians?|carpenters?)\b/i,
  },
  {
    category: 'Bills',
    pattern:
      /\b(rent|electricity|power|electric|water bill|water|gas bill|cooking gas|cylinders?|lpg|indane|hp\s*gas|bharat\s*gas|png|wifi|wi-fi|internet|broadband|phone bill|postpaid|dth|cable|tata sky|society fees?|newspaper|utilit(?:y|ies)|insurance|polic(?:y|ies)|lic|term\s+plan|life\s+insurance|tax(?:es)?|emi|loans?|mortgage|maintenance|society|factura|alquiler|luz|agua|bijli|kiraya)\b/i,
  },
  {
    category: 'Health',
    pattern:
      /\b(medicines?|medical|pharmacy|doctors?|clinics?|hospitals?|dentists?|dental|checkups?|tests?|labs?|health|gym|fitness|workouts?|yoga|vitamins?|protein|supplements?|salons?|haircuts?|barbers?|skincare|grooming|spa|facial|cosmetics|self[\s-]?care|personal[\s-]?care|therapy|salud|farmacia|medico|dawai)\b/i,
  },
  {
    category: 'Shopping',
    pattern:
      /\b(shopping|shop|clothes?|shirts?|t-shirts?|jeans|dress(?:es)?|shoes?|sneakers|jackets?|watches?|bags?|wallets?|accessor(?:y|ies)|style|electronics|gadgets?|phones?|laptops?|headphones|chargers?|cables?|amazon|flipkart|myntra|zara|nike|ikea|furniture|home goods|gifts?|presents?|flowers?|books?|compra|ropa)\b/i,
  },
  {
    category: 'Entertainment',
    pattern:
      /\b(movies?|cinema|theatres?|theaters?|concerts?|shows?|events?|part(?:y|ies)|clubs?|bars?|pubs?|games?|gaming|steam|playstation|xbox|trips?|vacations?|holidays?|hotels?|resorts?|airbnb|travel|tours?|getaways?|outings?|parks?|museums?|bowling|fun|entertainment|cine|fiesta)\b/i,
  },
];

const EXPLICIT_CATEGORY_WORDS: ReadonlyArray<{ pattern: RegExp; category: CategoryId }> = [
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(investments?|invest|sip|nps|stocks?)(?:\s+category)?\b/i, category: 'Investments' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(kids?|family|baby|school)(?:\s+category)?\b/i, category: 'Kids' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(subscriptions?|plans?)(?:\s+category)?\b/i, category: 'Subscriptions' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(food|dining|meals?)(?:\s+category)?\b/i, category: 'Food' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(health|fitness|care|medical)(?:\s+category)?\b/i, category: 'Health' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(fun|entertainment|travel|trips?)(?:\s+category)?\b/i, category: 'Entertainment' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(shopping|shop|style)(?:\s+category)?\b/i, category: 'Shopping' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(transport|commute|rides?)(?:\s+category)?\b/i, category: 'Transport' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(grocer(?:y|ies)|home|household)(?:\s+category)?\b/i, category: 'Groceries' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(bills?|utilit(?:y|ies)|rent)(?:\s+category)?\b/i, category: 'Bills' },
  { pattern: /\b(?:in|into|under|to|as)\s+(?:the\s+)?(other|misc)(?:\s+category)?\b/i, category: 'Other' },
];

function extractExplicitCategoryOverride(text: string): {
  category: CategoryId | null;
  cleanedText: string;
} {
  for (const rule of EXPLICIT_CATEGORY_WORDS) {
    if (rule.pattern.test(text)) {
      return {
        category: rule.category,
        cleanedText: text.replace(rule.pattern, ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }
  return { category: null, cleanedText: text };
}

function lookupHistoryCategory(
  text: string,
  history: HistoryHintItem[]
): CategoryId | null {
  if (!history.length) return null;
  const words = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const fullNorm = words.join(' ');
  const fullStem = words.map(stemWord).join(' ');
  const wordStems = new Set(words.map(stemWord));

  const sorted = [...history].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  for (const tx of sorted) {
    if (tx.type !== 'expense' || tx.category === 'Income') continue;
    const noteWords = tx.note
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2);
    if (noteWords.length === 0) continue;
    const noteNorm = noteWords.join(' ');
    const noteStem = noteWords.map(stemWord).join(' ');
    if (noteNorm === fullNorm || noteStem === fullStem) return tx.category;
    if (noteWords.length === 1 && wordStems.has(stemWord(noteWords[0]))) return tx.category;
  }
  return null;
}

function detectCategory(
  text: string,
  type: TransactionType,
  currencyCode: string,
  history: HistoryHintItem[] = []
): CategoryId {
  if (type === 'income') {
    return 'Income';
  }
  // 1. User's own history always wins!
  const fromHistory = lookupHistoryCategory(text, history);
  if (fromHistory) return fromHistory;

  // 2. Currency-aware shortcut: "gas" means Transport fuel in USD/CAD
  if (/\bgas\b/i.test(text) && !/\bcooking gas\b/i.test(text) && (currencyCode === 'USD' || currencyCode === 'CAD')) {
    return 'Transport';
  }
  // 3. Built-in smart dictionary (with singular/plural patterns)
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

const WEEKDAY_INDEX: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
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

  // "2 days ago" / "3 days ago"
  const agoMatch = lower.match(/\b(\d{1,2})\s+days?\s+ago\b/);
  if (agoMatch) {
    const days = Number(agoMatch[1]);
    if (days >= 1 && days <= 30) {
      return shiftLocalDateISO(-days);
    }
  }

  // "last Sunday" / "last Monday"
  const wdMatch = lower.match(/\blast\s+(sun|sunday|mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)\b/);
  if (wdMatch && wdMatch[1] in WEEKDAY_INDEX) {
    const targetDay = WEEKDAY_INDEX[wdMatch[1]];
    const now = new Date();
    let diff = now.getDay() - targetDay;
    if (diff <= 0) diff += 7;
    return shiftLocalDateISO(-diff);
  }

  // "10th of this month" / "on the 10th" / "on 10th"
  const monthDayMatch =
    lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(?:this\s+month|current\s+month)\b/) ??
    lower.match(/\bon\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/);
  if (monthDayMatch) {
    const d = Number(monthDayMatch[1]);
    if (d >= 1 && d <= 31) {
      const now = new Date();
      const target = new Date(now.getFullYear(), now.getMonth(), d, 12);
      if (target.getTime() > now.getTime() + 86_400_000) {
        target.setMonth(now.getMonth() - 1);
      }
      return toLocalDateISO(target);
    }
  }

  // Specific date like "15 dec", "december 15", or "12 dec 2025"
  const m1 = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:[,]?\s+(20\d{2}))?\b/);
  const m2 = lower.match(/\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+(\d{1,2})(?:st|nd|rd|th)?(?:[,]?\s+(20\d{2}))?\b/);

  const day = m1 ? Number(m1[1]) : m2 ? Number(m2[2]) : null;
  const monKey = m1 ? m1[2] : m2 ? m2[1] : null;
  const explicitYear = m1?.[3] ? Number(m1[3]) : m2?.[3] ? Number(m2[3]) : null;
  if (day && monKey && day >= 1 && day <= 31 && monKey in MONTH_INDEX) {
    const now = new Date();
    const year = explicitYear ?? now.getFullYear();
    const target = new Date(year, MONTH_INDEX[monKey], day, 12);
    if (!explicitYear && target.getTime() > now.getTime() + 86_400_000 * 7) {
      target.setFullYear(now.getFullYear() - 1);
    }
    return toLocalDateISO(target);
  }

  return toLocalDateISO();
}

const NOISE_WORDS =
  /\b(rs|inr|usd|eur|gbp|jpy|aed|dollars|dollar|bucks|buck|euros|euro|pounds|pound|rupees|rupee|rupaye|rupaya|dirhams|dirham|spent|spend|paid|pay|bought|buy|ordered|order|received|receive|credited|credit|earned|earn|got|just|now|right|today|yesterday|last|night|day|days|ago|this|month|current|before|on|at|rate|for|from|to|in|into|under|category|my|the|a|an|of|and|with|via|by|using|through|please|can|you|could|would|will|hey|ok|okay|me|i|want|like|tell|about|around|maybe|record|track|add|added|log|logged|enter|save|put|entry|entries|item|items|thing|things|expense|expenses|income|each|one|two|three|four|five|another|also|plus|minus|negative|positive|more|first|second|third|dot|dash|equals?|upi|gpay|phonepe|paytm|cash|card|credit|debit|bank|transfer|online|cup|cups|piece|pieces|glass|glasses|plate|plates|rs\.|jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december|ka|ki|ke|ko|se|par|pe|ne|diya|diye|kiya|liye|liya|kharch|kharcha|bhara|bhar|de|do|hai|tha|thi|the|every)\b/gi;

// Phrases that signal extra notes/reminders we don't store separately yet
const EXTRA_DETAILS_REGEX =
  /\b(remind|reminder|next time|owe|owed|owes|udhaar|udhar|borrow|borrowed|lend|lent|later|pay back|pay next|need to pay|have to pay|will pay|pending|split with|note that|remember|because|already paid|not paid|still left|due later|tomorrow i)\b/i;

// Familiar aliases -> clean canonical item name (matches old catalog.ts behavior)
const ITEM_ALIASES: ReadonlyArray<{ spoken: string; canonical: string; category: CategoryId }> = [
  { spoken: 'chai', canonical: 'Tea', category: 'Food' },
  { spoken: 'peanuts', canonical: 'Peanut', category: 'Food' },
  { spoken: 'sweets', canonical: 'Sweet', category: 'Food' },
  { spoken: 'mithai', canonical: 'Sweet', category: 'Food' },
  { spoken: 'auto', canonical: 'Ride', category: 'Transport' },
  { spoken: 'taxi', canonical: 'Ride', category: 'Transport' },
  { spoken: 'cab', canonical: 'Ride', category: 'Transport' },
  { spoken: 'petrol', canonical: 'Fuel', category: 'Transport' },
  { spoken: 'diesel', canonical: 'Fuel', category: 'Transport' },
  { spoken: 'gasoline', canonical: 'Fuel', category: 'Transport' },
  { spoken: 'wifi', canonical: 'Internet', category: 'Bills' },
  { spoken: 'wi-fi', canonical: 'Internet', category: 'Bills' },
  { spoken: 'grocery', canonical: 'Household', category: 'Groceries' },
  { spoken: 'vegetables', canonical: 'Veggies', category: 'Groceries' },
  { spoken: 'vegetable', canonical: 'Veggies', category: 'Groceries' },
  { spoken: 'sabzi', canonical: 'Veggies', category: 'Groceries' },
  { spoken: 'doodh', canonical: 'Milk', category: 'Groceries' },
  { spoken: 'dawai', canonical: 'Medicine', category: 'Health' },
  { spoken: 'subscription', canonical: 'Plans', category: 'Subscriptions' },
  { spoken: 'subscriptions', canonical: 'Plans', category: 'Subscriptions' },
  { spoken: 'mobile recharge', canonical: 'Recharge', category: 'Subscriptions' },
  { spoken: 'electronics', canonical: 'Gadgets', category: 'Shopping' },
  { spoken: 'accessories', canonical: 'Style', category: 'Shopping' },
  { spoken: 'accessory', canonical: 'Style', category: 'Shopping' },
];

const KNOWN_ITEM_WORDS: readonly string[] = [
  'tea', 'coffee', 'latte', 'lunch', 'dinner', 'breakfast', 'brunch', 'snacks', 'snack',
  'pizza', 'burger', 'biryani', 'dosa', 'momos', 'sandwich', 'biscuit', 'cake', 'pastry',
  'pastel', 'puff', 'samosa', 'kachori', 'patties', 'roll', 'wrap', 'noodles', 'maggi',
  'pasta', 'fries', 'shake', 'smoothie', 'ice cream', 'juice', 'peanut', 'peanuts', 'sweet',
  'sweets', 'mithai', 'ladoo', 'jalebi', 'chips', 'namkeen', 'chaat', 'popcorn', 'uber',
  'ola', 'rapido', 'ride', 'fuel', 'parking', 'toll', 'metro', 'bus', 'train', 'milk',
  'bread', 'eggs', 'egg', 'veggies', 'butter', 'cheese', 'paneer', 'curd', 'fruits',
  'fruit', 'rice', 'flour', 'oil', 'sugar', 'salt', 'soap', 'detergent', 'shampoo',
  'groceries', 'rent', 'electricity', 'internet', 'water', 'recharge', 'plans', 'netflix',
  'spotify', 'hotstar', 'jiocinema', 'sonyliv', 'zee5', 'prime video', 'youtube music',
  'youtube premium', 'icloud', 'google one', 'cloud', 'gym', 'medicine',
  'doctor', 'salon', 'haircut', 'skincare', 'vitamins', 'clothes', 'shoes', 'gadgets',
  'gifts', 'books', 'movie', 'movies', 'cinema', 'concert', 'gaming', 'hotel', 'flight',
  'flights', 'trip', 'party',
];

function titleCase(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function findAliasMatch(text: string): AliasMatchInfo | undefined {
  const lower = text.trim().toLowerCase();
  if (!lower) return undefined;
  for (const entry of ITEM_ALIASES) {
    const escaped = entry.spoken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
      return { spoken: titleCase(entry.spoken), canonical: entry.canonical };
    }
  }
  return undefined;
}

export function inferCategoryAndAlias(
  rawName: string,
  currencyCode: string,
  history: HistoryHintItem[] = []
): { category: CategoryId | null; aliasMatch?: AliasMatchInfo } {
  const cleaned = rawName.trim();
  if (!cleaned) return { category: null };
  // User's own history always wins first!
  const fromHistory = lookupHistoryCategory(cleaned, history);
  const aliasMatch = findAliasMatch(cleaned);
  if (fromHistory) {
    return { category: fromHistory, aliasMatch };
  }
  const aliasRule = aliasMatch
    ? ITEM_ALIASES.find((a) => a.canonical === aliasMatch.canonical)
    : undefined;
  if (aliasRule) {
    return { category: aliasRule.category, aliasMatch };
  }
  const detected = detectCategory(cleaned, 'expense', currencyCode, history);
  return { category: detected === 'Other' ? null : detected };
}

function buildCleanNoteWithMeta(
  rawOriginal: string,
  rawCleaned: string,
  category: CategoryId,
  type: TransactionType
): { note: string; aliasMatch?: AliasMatchInfo; hadExtraDetails: boolean } {
  const hadExtraTrigger = EXTRA_DETAILS_REGEX.test(rawOriginal);
  const withoutDates = stripDatePhrases(rawCleaned)
    .replace(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)\b/gi, ' ')
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|grand|sau|hazar|hazaar|lakh|dedh|dhai)\b/gi, ' ');

  const stripped = withoutDates
    .replace(/[₹$€£¥₩₱₺฿@=.,!?;:()/-]/g, ' ')
    .replace(NOISE_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = stripped ? stripped.split(/\s+/).filter(Boolean) : [];
  const hadExtraDetails = hadExtraTrigger || words.length > 4 || rawOriginal.trim().split(/\s+/).length > 10;

  // Prefer alias canonical name only when the item itself is that alias (e.g. "chai" -> "Tea", "peanuts" -> "Peanut"),
  // so specific names like "Netflix subscription" or "Uber cab" keep their real brand name intact.
  const aliasMatch = findAliasMatch(stripped);
  if (aliasMatch && stripped.toLowerCase() === aliasMatch.spoken.toLowerCase()) {
    return {
      note: aliasMatch.canonical,
      aliasMatch,
      hadExtraDetails,
    };
  }

  // If sentence had extra reminder words or lots of trailing text, pick the cleanest known item word
  if (hadExtraDetails) {
    const lowerStripped = stripped.toLowerCase();
    const matchedItem = KNOWN_ITEM_WORDS.find((kw) =>
      new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lowerStripped)
    );
    if (matchedItem) {
      return {
        note: titleCase(matchedItem),
        hadExtraDetails: true,
      };
    }
    if (words.length > 0) {
      return {
        note: titleCase(words.slice(0, 2).join(' ')).slice(0, 48),
        hadExtraDetails: true,
      };
    }
  }

  if (!stripped) {
    return {
      note: type === 'income' ? 'Income' : category,
      hadExtraDetails,
    };
  }

  return {
    note: words
      .slice(0, 4)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
      .slice(0, 48),
    hadExtraDetails,
  };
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

function extractMemoClause(text: string): { memo?: string; cleanedText: string } {
  const patterns: RegExp[] = [
    /\b(?:with\s+(?:a\s+|the\s+|that\s+)?(?:note|memo|tag)|and\s+(?:a\s+)?(?:note|memo|tag))\s*[:,-]?\s+(.+)$/i,
    /(?:,\s*|\s+)(?:note|memo|tag(?:ged)?)\s*[:=-]\s*(.+)$/i,
    /\s+(?:tagged)\s+(.+)$/i,
    /\s+(?:note|memo)\s+(for\s+.+)$/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      let candidate = m[1]
        .replace(/[.!?]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      let before = text.slice(0, m.index).replace(/[\s,;-]+$/g, '').trim();
      // If amount sits AFTER the note (e.g. "burger with note for party 150"), move it back to before!
      if (before && !/\d/.test(before)) {
        const trailingAmt = candidate.match(/^(.*?)\s+(\d+(?:\.\d{1,2})?)$/);
        if (trailingAmt && trailingAmt[1].trim()) {
          candidate = trailingAmt[1].trim();
          before = `${before} ${trailingAmt[2]}`;
        }
      }
      candidate = candidate.slice(0, 120);
      if (candidate && before) {
        return { memo: candidate, cleanedText: before };
      }
    }
  }
  return { cleanedText: text };
}

function parseSingleSegment(
  segmentText: string,
  currencyCode: string,
  inheritedDateISO?: string,
  history: HistoryHintItem[] = []
): ParsedTransaction | null {
  const trimmed = normalizeSpeechSlips(segmentText.trim());
  if (!trimmed) return null;

  // Extract optional searchable note/tag BEFORE cleaning item name
  // e.g. "add burger 150 with note for party" -> note: "Burger", memo: "for party"
  const memoExtract = extractMemoClause(trimmed);
  const baseText = memoExtract.cleanedText || trimmed;

  // Detect explicit category override like "put coffee in food" -> category Food, note "Coffee"
  const override = extractExplicitCategoryOverride(baseText);
  const workingText = override.cleanedText || baseText;

  const { amount, cleaned } = extractAmount(workingText);
  if (amount === null || amount <= 0) return null;

  const type: TransactionType = 'expense';
  let category =
    override.category ?? detectCategory(workingText, type, currencyCode, history);
  // Smart policy / insurance routing: "policy kid" / "kid insurance" -> Kids; "health insurance" -> Health; else Bills
  if (!override.category && /\b(polic(?:y|ies)|lic|term\s+plan|life\s+insurance|insurance)\b/i.test(workingText)) {
    if (/\b(health|medical|hospital|mediclaim)\b/i.test(workingText)) {
      category = 'Health';
    } else if (/\b(kids?|child(?:ren)?|baby|son|daughter)\b/i.test(workingText)) {
      category = 'Kids';
    } else {
      category = 'Bills';
    }
  }
  const paymentMode = detectPaymentMode(workingText);
  const ownDate = detectDateISO(baseText);
  const hasExplicitDate = /\b(yesterday|last night|kal|ayer|day before yesterday|parso|parson|today|aaj|hoy|days?\s+ago|this\s+month|on\s+(?:the\s+)?\d{1,2}(?:st|nd|rd|th)|last\s+(?:sun|sunday|mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday)|jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\b/i.test(
    baseText
  );
  const date = hasExplicitDate ? ownDate : inheritedDateISO ?? ownDate;
  const { note, aliasMatch, hadExtraDetails } = buildCleanNoteWithMeta(
    workingText,
    cleaned,
    category,
    type
  );

  return {
    amount: roundForCurrency(amount, currencyCode),
    type,
    category,
    paymentMode,
    note,
    ...(memoExtract.memo ? { memo: memoExtract.memo } : {}),
    date,
    rawText: segmentText.trim(),
    aliasMatch,
    hadExtraDetails,
  };
}

// Instant local regex/keyword parser (< 50ms) with history learning, explicit overrides & multi-item splitting
export function parseVoiceInput(
  rawText: string,
  currencyCode: string,
  history: HistoryHintItem[] = []
): VoiceParseResult {
  const text = rawText.trim();
  if (!text) {
    return { kind: 'unrecognized', rawText: text };
  }

  const lower = text.toLowerCase();

  // Exit command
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

  // Multi-item "each" phrasing: "burger and pastry 20 each" -> TWO ₹20 entries!
  if (/\b(?:each|per\s+piece|apiece|per\s+item)\b/i.test(text) && !EXTRA_DETAILS_REGEX.test(text)) {
    const unitRe = /\b(?:each|per\s+piece|apiece|per\s+item)\b/gi;
    const hasMultiSep = /,|;|\band\b|\bplus\b|\baur\b/i.test(text);
    const { amount } = extractAmount(text);
    if (amount !== null && amount > 0) {
      const globalDate = detectDateISO(text);
      if (hasMultiSep) {
        const withoutAmountEach = text
          .replace(unitRe, ' ')
          .replace(/\b\d+(?:\.\d{1,3})?\b/g, ' ');
        const items = withoutAmountEach
          .split(/\s*(?:,|;|\band\b|\bplus\b|\baur\b)\s*/i)
          .map((p) => p.trim())
          .filter(Boolean);
        if (items.length >= 2 && items.length <= 5) {
          const parsedEach = items
            .map((item) => parseSingleSegment(`${item} ${amount}`, currencyCode, globalDate, history))
            .filter((p): p is ParsedTransaction => p !== null);
          if (parsedEach.length >= 2) {
            return { kind: 'transactions', items: parsedEach };
          }
        }
      } else {
        // Single-item unit price: e.g. "3 kinder joy 50 each" OR "kinder joy at 50 each"
        const wordNumMap: Record<string, number> = {
          one: 1, two: 2, three: 3, four: 4, five: 5,
          six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
          ek: 1, do: 2, teen: 3, char: 4, paanch: 5,
        };
        const noDates = stripDatePhrases(normalizeSpeechSlips(text));
        const unitPriceMatch =
          noDates.match(/(\d+(?:\.\d{1,2})?)\s*(?:rs\.?|rupees?|rupaye|bucks|₹)?\s*(?:each|per\s+piece|apiece|per\s+item)\b/i) ??
          noDates.match(/\b(?:each|per\s+piece)\s*(?:at|for|of)?\s*(\d+(?:\.\d{1,2})?)\b/i);
        const unitPrice = unitPriceMatch ? Number(unitPriceMatch[1]) : amount;
        if (unitPrice > 0 && unitPrice <= 100_000_000) {
          const withoutUnit = noDates
            .replace(unitPriceMatch?.[0] ?? '', ' ')
            .replace(unitRe, ' ');
          const digitCountMatch = withoutUnit.match(/\b(\d{1,3})\b/);
          const wordCountMatch = withoutUnit.toLowerCase().match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch)\b/);
          const count = digitCountMatch
            ? Number(digitCountMatch[1])
            : wordCountMatch
              ? wordNumMap[wordCountMatch[1]]
              : null;

          const cleanedForNote = withoutUnit
            .replace(/\b\d{1,3}\b/g, ' ')
            .replace(/\b(at|for|of|rs\.?|rupees?|rupaye|bucks|piece|pieces|pcs|item|items|each)\b/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          const category = detectCategory(cleanedForNote || text, 'expense', currencyCode, history);
          const paymentMode = detectPaymentMode(text);
          const { note } = buildCleanNoteWithMeta(
            cleanedForNote || text,
            cleanedForNote || text,
            category,
            'expense'
          );

          if (count !== null && count >= 1 && count <= 500) {
            const total = roundForCurrency(count * unitPrice, currencyCode);
            return {
              kind: 'transaction',
              data: {
                amount: total,
                type: 'expense',
                category,
                paymentMode,
                note: `${note} (${count} × ${unitPrice})`.slice(0, 80),
                date: globalDate,
                rawText: text,
              },
            };
          }

          return {
            kind: 'needs_quantity',
            unitPrice: roundForCurrency(unitPrice, currencyCode),
            note: note || 'Item',
            category,
            paymentMode,
            date: globalDate,
            rawText: text,
          };
        }
      }
    }
  }

  // Multi-item split 1: explicit separators ("tea 20 and uber 180", "milk 60, bread 40")
  const splitParts = text
    .split(/\s*(?:,|;|\band\b|\bplus\b|\baur\b)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);

  if (splitParts.length >= 2 && splitParts.length <= 5 && !EXTRA_DETAILS_REGEX.test(text)) {
    const globalDate = detectDateISO(text);
    const parsedParts = splitParts.map((part) =>
      parseSingleSegment(part, currencyCode, globalDate, history)
    );
    if (parsedParts.every((p): p is ParsedTransaction => p !== null)) {
      return {
        kind: 'transactions',
        items: parsedParts,
      };
    }
  }

  // Multi-item split 2: consecutive "<item> <amount>" pairs even when speech drops "and"/commas
  if (!EXTRA_DETAILS_REGEX.test(text)) {
    const globalDate = detectDateISO(text);
    const normalizedForPairs = normalizeSpeechSlips(text)
      .replace(/(\d),(\d{2,3})/g, '$1$2')
      .replace(/(\d),(\d{3})/g, '$1$2');
    const noDates = stripDatePhrases(normalizedForPairs);
    const numMatches = Array.from(noDates.matchAll(/\d+(?:\.\d{1,3})?/g));

    if (numMatches.length >= 2 && numMatches.length <= 5) {
      const pairs: ParsedTransaction[] = [];
      let cursor = 0;
      for (const m of numMatches) {
        const end = (m.index ?? 0) + m[0].length;
        const segment = noDates.slice(cursor, end).trim();
        cursor = end;
        const parsed = parseSingleSegment(segment, currencyCode, globalDate, history);
        if (parsed) {
          pairs.push(parsed);
        }
      }
      if (pairs.length >= 2) {
        return {
          kind: 'transactions',
          items: pairs,
        };
      }
    }
  }

  // Single expense/income extraction
  const single = parseSingleSegment(text, currencyCode, undefined, history);
  if (!single) {
    return { kind: 'unrecognized', rawText: text };
  }

  return {
    kind: 'transaction',
    data: single,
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
  if (EXPENSE_KEYWORDS.test(text)) {
    pills.push({
      id: 'type',
      kind: 'type',
      label: 'Expense',
    });
  }

  const category = detectCategory(text, type, currencyCode);
  if (category !== 'Other') {
    const meta = getCategoryMeta(category);
    pills.push({ id: 'category', kind: 'category', emoji: meta.emoji, label: meta.label });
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

// Remembered smart suggestions combining real history frequencies, presets, and old catalog.ts
export function getRememberedSuggestions(
  rawQuery: string,
  history: Array<{ note: string; category: CategoryId; type: TransactionType }>,
  customQuickItems: Record<string, string[]> = {},
  limit = 5
): string[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query || /\d/.test(query) || query.length > 24) {
    return [];
  }

  const freqMap = new Map<string, { label: string; count: number }>();
  for (const tx of history) {
    if (tx.type !== 'expense') continue;
    const label = tx.note.trim();
    const key = label.toLowerCase();
    if (!key) continue;
    const existing = freqMap.get(key);
    freqMap.set(key, { label: existing?.label ?? label, count: (existing?.count ?? 0) + 1 });
  }

  const seen = new Set<string>();
  const scored: Array<{ label: string; score: number }> = [];

  const pushCandidate = (label: string, baseBoost: number) => {
    const clean = label.trim();
    const lower = clean.toLowerCase();
    if (!clean || seen.has(lower) || lower === query) return;
    const startsWith = lower.startsWith(query);
    const wordStarts = lower.split(/\s+/).some((w) => w.startsWith(query));
    if (!startsWith && !wordStarts) return;
    seen.add(lower);
    const freq = freqMap.get(lower)?.count ?? 0;
    scored.push({ label: clean, score: (startsWith ? 100 : 60) + baseBoost + freq * 12 });
  };

  // 1. User's own history first (remembers custom words!)
  for (const entry of freqMap.values()) {
    pushCandidate(entry.label, 20);
  }

  // 2. Personalized quick items & preset items
  for (const list of Object.values(customQuickItems ?? {})) {
    if (!Array.isArray(list)) continue;
    for (const item of list) pushCandidate(item, 8);
  }
  for (const preset of INTEREST_PRESETS) {
    for (const item of preset.suggestedItems) pushCandidate(item, 4);
  }

  // 3. Old finalized catalog.ts suggestions (word-start only: "te" -> "Tea", NOT "Detergent")
  const emptyCustom = { Household: [], Shopping: [], Utility: [], Extra: [] };
  const catalogCounts: Record<string, number> = {};
  for (const [k, v] of freqMap.entries()) {
    catalogCounts[`Extra::${k}`] = v.count;
    catalogCounts[`Household::${k}`] = v.count;
    catalogCounts[`Shopping::${k}`] = v.count;
    catalogCounts[`Utility::${k}`] = v.count;
  }
  for (const s of getItemSuggestions(rawQuery, emptyCustom, catalogCounts, 8)) {
    pushCandidate(s.item, 0);
  }

  // 4. Alias hint (e.g. typing "ch" also surfaces "Chai" / "Tea")
  for (const alias of ITEM_ALIASES) {
    if (alias.spoken.startsWith(query)) {
      pushCandidate(alias.canonical, 10);
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))
    .slice(0, limit)
    .map((s) => s.label);
}

const RELATED_CATEGORY_TERMS: Record<CategoryId, string[]> = {
  Investments: ['invest', 'investment', 'investments', 'sip', 'nps', 'mutual', 'stock', 'stocks', 'share', 'shares', 'zerodha', 'broking', 'groww', 'upstox', 'demat', 'ppf', 'etf', 'fd'],
  Kids: ['kid', 'kids', 'baby', 'infant', 'diaper', 'diapers', 'school', 'tuition', 'uniform', 'daycare', 'toy', 'toys', 'family'],
  Subscriptions: ['plan', 'plans', 'subscription', 'subscriptions', 'ott', 'streaming', 'membership', 'recharge', 'cloud'],
  Food: ['food', 'chai', 'tea', 'coffee', 'dining', 'eat', 'drink', 'meal', 'delivery', 'snacks', 'cafe'],
  Health: ['health', 'fitness', 'gym', 'workout', 'medical', 'medicine', 'doctor', 'care', 'self care', 'personal care', 'salon', 'haircut', 'skincare', 'grooming'],
  Entertainment: ['fun', 'movie', 'movies', 'cinema', 'entertainment', 'game', 'gaming', 'travel', 'trip', 'trips', 'vacation', 'holiday', 'hotel', 'flight', 'outing'],
  Shopping: ['shopping', 'shop', 'clothes', 'style', 'impulse', 'gift', 'gifts', 'order', 'orders', 'gadgets', 'electronics'],
  Transport: ['transport', 'commute', 'ride', 'rides', 'cab', 'taxi', 'auto', 'fuel', 'petrol', 'uber', 'ola', 'metro'],
  Groceries: ['groceries', 'grocery', 'household', 'home', 'kirana', 'ration', 'vegetables', 'veggies', 'sabzi', 'milk', 'doodh', 'daily', 'maid', 'laundry', 'pocha', 'jhadu', 'mop', 'mopping', 'clean', 'cleaning', 'sweeping', 'washing', 'harpic', 'phenyl', 'vim', 'surf', 'lizol', 'colin'],
  Bills: ['bills', 'bill', 'utility', 'utilities', 'rent', 'wifi', 'internet', 'electricity', 'water', 'gas', 'cylinder', 'lpg', 'mobile', 'dth', 'cable', 'postpaid', 'newspaper', 'insurance'],
  Income: ['income', 'salary', 'earned', 'refund', 'bonus', 'cashback', 'received'],
  Other: ['other', 'misc'],
};

const SEARCH_MONTH_TOKENS: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const SEARCH_SYNONYM_GROUPS: ReadonlyArray<readonly string[]> = [
  ['gas', 'cylinder', 'cylinders', 'lpg', 'indane', 'png'],
  ['milk', 'doodh', 'dudh', 'amul'],
  ['electricity', 'electric', 'bijli', 'power'],
  ['atta', 'aata', 'wheat', 'gehu', 'flour'],
  ['dal', 'daal', 'pulse', 'pulses', 'lentil', 'lentils'],
  ['chai', 'tea'],
  ['wifi', 'wi-fi', 'broadband', 'fiber', 'fibre', 'internet'],
  ['recharge', 'prepaid', 'postpaid'],
  ['wiper', 'pocha', 'pochha', 'mop', 'broom', 'jhadu'],
  ['rent', 'kiraya'],
  ['sabzi', 'veggies', 'vegetable', 'vegetables'],
  ['dawai', 'medicine', 'medicines', 'pharmacy'],
  ['rice', 'chawal', 'basmati'],
];

export type SearchMatchTier = 'direct' | 'related' | 'none';

const CATEGORY_DISPLAY_TERMS: Record<CategoryId, string[]> = {
  Investments: ['investments', 'investment', 'invest'],
  Kids: ['kids', 'kid', 'family', 'kids & family'],
  Subscriptions: ['plans', 'plan', 'subscriptions', 'subscription'],
  Food: ['food'],
  Health: ['health'],
  Entertainment: ['fun', 'entertainment'],
  Shopping: ['shopping'],
  Transport: ['transport'],
  Groceries: ['household', 'groceries', 'grocery'],
  Bills: ['bills', 'bill', 'utilities', 'utility', 'bills & utilities'],
  Income: ['income'],
  Other: ['other'],
};

function matchSingleSearchToken(
  tx: { note: string; memo?: string; category: CategoryId; paymentMode?: PaymentMode; amount: number },
  token: string,
  allowCategoryFallback: boolean
): SearchMatchTier {
  const noteLower = tx.note.toLowerCase();
  const noteWords = noteLower.split(/[\s,&/-]+/).filter(Boolean);
  const memoLower = (tx.memo ?? '').toLowerCase();
  const memoWords = memoLower.split(/[\s,&/-]+/).filter(Boolean);
  const modeLower = (tx.paymentMode ?? '').toLowerCase();

  // Numeric amount match for standalone numeric tokens (e.g. "205")
  if (/^\d+(?:\.\d+)?$/.test(token)) {
    return String(tx.amount).startsWith(token) || String(Math.round(tx.amount)) === token
      ? 'direct'
      : 'none';
  }

  // Direct word-start match on note, optional memo/tag, payment mode, or explicit category name/label
  if (noteLower.startsWith(token) || noteWords.some((w) => w.startsWith(token))) {
    return 'direct';
  }
  if (memoLower && (memoLower.startsWith(token) || memoWords.some((w) => w.startsWith(token)))) {
    return 'direct';
  }
  if (
    modeLower &&
    (modeLower.startsWith(token) || modeLower.split(/[\s/]+/).some((w) => w.startsWith(token)))
  ) {
    return 'direct';
  }

  const catDisplayTerms = CATEGORY_DISPLAY_TERMS[tx.category] ?? [];
  if (
    tx.category.toLowerCase().startsWith(token) ||
    catDisplayTerms.some((term) => term.startsWith(token) || (token.length >= 4 && token === term))
  ) {
    return 'direct';
  }

  // Short-query guard: 1-2 letter queries match ONLY direct word-starts (never synonyms/related)
  if (token.length < 3) {
    return 'none';
  }

  // Synonym group match (e.g. "gas" <-> "cylinder" <-> "lpg", "doodh" <-> "milk", "tea" <-> "chai")
  for (const group of SEARCH_SYNONYM_GROUPS) {
    const tokenInGroup = group.some((g) => g.startsWith(token) || token === g);
    if (
      tokenInGroup &&
      noteWords.some((w) => w.length >= 3 && group.some((g) => w.startsWith(g) || g.startsWith(w)))
    ) {
      return 'direct';
    }
  }

  // Alias match (e.g. searching "chai" matches saved "Tea")
  const alias = findAliasMatch(token);
  if (alias && noteLower.includes(alias.canonical.toLowerCase())) {
    return 'direct';
  }
  for (const a of ITEM_ALIASES) {
    if (a.spoken.startsWith(token) && noteLower.includes(a.canonical.toLowerCase())) {
      return 'direct';
    }
    if (a.canonical.toLowerCase().startsWith(token) && noteLower.includes(a.spoken)) {
      return 'direct';
    }
  }

  // Related-category items (kept SEPARATE below a divider so totals & direct matches stay honest!)
  if (allowCategoryFallback) {
    const terms = RELATED_CATEGORY_TERMS[tx.category] ?? [];
    if (terms.some((t) => t.startsWith(token) || (t.length >= 3 && token.includes(t)))) {
      return 'related';
    }
  }

  return 'none';
}

// Word-start + multi-word + synonym + year/month/day/time search
// Examples: "cylinder 2025", "gas cylinder", "milk 24 dec", "milk 5pm", "coffee morning", "cash"
function matchesTimeFilter(
  createdAt: number | undefined,
  filter: { kind: 'bucket'; bucket: 'morning' | 'afternoon' | 'evening' | 'night' } | { kind: 'clock'; hour24: number; minute: number | null }
): boolean {
  if (!createdAt || !Number.isFinite(createdAt)) return false;
  const dt = new Date(createdAt);
  if (Number.isNaN(dt.getTime())) return false;
  const h = dt.getHours();
  const m = dt.getMinutes();
  if (filter.kind === 'bucket') {
    if (filter.bucket === 'morning') return h >= 5 && h < 12;
    if (filter.bucket === 'afternoon') return h >= 12 && h < 17;
    if (filter.bucket === 'evening') return h >= 17 && h < 21;
    return h >= 21 || h < 5;
  }
  if (h !== filter.hour24) return false;
  if (filter.minute !== null && m !== filter.minute) return false;
  return true;
}

export function classifySearchMatch(
  tx: {
    note: string;
    memo?: string;
    category: CategoryId;
    paymentMode?: PaymentMode;
    amount: number;
    date?: string;
    createdAt?: number;
  },
  rawQuery: string
): SearchMatchTier {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return 'direct';

  // Smart quick search phrases ("over 500", "above 500", "under 100", "below 100", "yesterday", "today")
  const overMatch = query.match(/^(?:over|above|>)\s*(\d+(?:\.\d+)?)$/);
  if (overMatch) {
    return Math.abs(tx.amount) >= Number(overMatch[1]) ? 'direct' : 'none';
  }
  const underMatch = query.match(/^(?:under|below|<)\s*(\d+(?:\.\d+)?)$/);
  if (underMatch) {
    return Math.abs(tx.amount) <= Number(underMatch[1]) ? 'direct' : 'none';
  }
  if (query === 'yesterday' && tx.date) {
    return tx.date === shiftLocalDateISO(-1) ? 'direct' : 'none';
  }
  if (query === 'today' && tx.date) {
    return tx.date === toLocalDateISO() ? 'direct' : 'none';
  }

  // Standalone numeric amount match
  if (/^\d+(?:\.\d+)?$/.test(query)) {
    return String(tx.amount).startsWith(query) || String(Math.round(tx.amount)) === query
      ? 'direct'
      : 'none';
  }

  // Collapse spaced am/pm tokens ("5 pm" -> "5pm", "5:30 pm" -> "5:30pm")
  const normalizedQuery = query.replace(/\b(\d{1,2}(?::\d{2})?)\s+(am|pm)\b/g, '$1$2');
  const rawTokens = normalizedQuery.split(/[\s,]+/).filter(Boolean);

  let yearFilter: string | null = null;
  let monthFilter: string | null = null;
  let dayFilter: string | null = null;
  const timeFilters: Array<
    | { kind: 'bucket'; bucket: 'morning' | 'afternoon' | 'evening' | 'night' }
    | { kind: 'clock'; hour24: number; minute: number | null }
  > = [];
  const textTokens: string[] = [];

  // First pass: detect month token so "24 dec" / "dec 24" / "24th dec" binds dayFilter accurately
  const hasMonthToken = rawTokens.some((tok) => Boolean(SEARCH_MONTH_TOKENS[tok]));

  for (const tok of rawTokens) {
    if (!yearFilter && /^(202\d|203[0-5])$/.test(tok) && rawTokens.length > 1) {
      yearFilter = tok;
      continue;
    }
    if (!monthFilter && SEARCH_MONTH_TOKENS[tok] && rawTokens.length > 1) {
      monthFilter = SEARCH_MONTH_TOKENS[tok];
      continue;
    }
    // Day number (1–31, optional ordinal st/nd/rd/th) paired with a month token
    if (hasMonthToken && !dayFilter) {
      const dm = tok.match(/^([0-2]?\d|3[01])(?:st|nd|rd|th)?$/);
      if (dm) {
        const dNum = Number(dm[1]);
        if (dNum >= 1 && dNum <= 31) {
          dayFilter = String(dNum).padStart(2, '0');
          continue;
        }
      }
    }
    // Time-of-day words ("morning", "afternoon", "evening", "night")
    if (tok === 'morning' || tok === 'afternoon' || tok === 'evening' || tok === 'night') {
      // Allow matching a literal note word too if someone named an entry "Night snack"
      if (rawTokens.length === 1 && tx.note.toLowerCase().includes(tok)) {
        textTokens.push(tok);
      } else {
        timeFilters.push({ kind: 'bucket', bucket: tok });
      }
      continue;
    }
    // 12-hour clock ("5pm", "5:30pm", "12am")
    const ampmMatch = tok.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)$/);
    if (ampmMatch) {
      const hRaw = Number(ampmMatch[1]);
      const min = ampmMatch[2] ? Number(ampmMatch[2]) : null;
      if (hRaw >= 1 && hRaw <= 12 && (min === null || (min >= 0 && min <= 59))) {
        let hour24 = hRaw % 12;
        if (ampmMatch[3] === 'pm') hour24 += 12;
        timeFilters.push({ kind: 'clock', hour24, minute: min });
        continue;
      }
    }
    // 24-hour clock ("17:00", "09:30")
    const hhmmMatch = tok.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (hhmmMatch) {
      timeFilters.push({
        kind: 'clock',
        hour24: Number(hhmmMatch[1]),
        minute: Number(hhmmMatch[2]),
      });
      continue;
    }

    textTokens.push(tok);
  }

  if (yearFilter && (!tx.date || !tx.date.startsWith(`${yearFilter}-`))) {
    return 'none';
  }
  if (monthFilter && (!tx.date || tx.date.slice(5, 7) !== monthFilter)) {
    return 'none';
  }
  if (dayFilter && (!tx.date || tx.date.slice(8, 10) !== dayFilter)) {
    return 'none';
  }
  if (timeFilters.length > 0 && !timeFilters.every((tf) => matchesTimeFilter(tx.createdAt, tf))) {
    return 'none';
  }

  if (textTokens.length === 0) {
    return yearFilter || monthFilter || dayFilter || timeFilters.length > 0 ? 'direct' : 'none';
  }

  const allowCategoryFallback = textTokens.length === 1;
  let hasRelated = false;
  for (const tok of textTokens) {
    const tier = matchSingleSearchToken(tx, tok, allowCategoryFallback);
    if (tier === 'none') return 'none';
    if (tier === 'related') hasRelated = true;
  }
  return hasRelated ? 'related' : 'direct';
}

export function smartSearchMatches(
  tx: {
    note: string;
    memo?: string;
    category: CategoryId;
    paymentMode?: PaymentMode;
    amount: number;
    date?: string;
    createdAt?: number;
  },
  rawQuery: string
): boolean {
  return classifySearchMatch(tx, rawQuery) !== 'none';
}

