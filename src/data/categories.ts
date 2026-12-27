export type CategoryId =
  | 'Food'
  | 'Transport'
  | 'Bills'
  | 'Shopping'
  | 'Health'
  | 'Entertainment'
  | 'Subscriptions'
  | 'Groceries'
  | 'Income'
  | 'Other';

export type TransactionType = 'expense' | 'income';

export type PaymentMode = 'Cash' | 'Card' | 'UPI/Online' | 'Bank';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  emoji: string;
  color: string;
  bgTint: string;
  defaultType: TransactionType;
}

export const CATEGORIES: readonly CategoryMeta[] = [
  { id: 'Subscriptions', label: 'Plans', emoji: '📺', color: '#818CF8', bgTint: 'rgba(129,140,248,0.16)', defaultType: 'expense' },
  { id: 'Food', label: 'Food', emoji: '🍽️', color: '#F97316', bgTint: 'rgba(249,115,22,0.16)', defaultType: 'expense' },
  { id: 'Health', label: 'Health', emoji: '💊', color: '#FB7185', bgTint: 'rgba(251,113,133,0.16)', defaultType: 'expense' },
  { id: 'Entertainment', label: 'Fun', emoji: '🎬', color: '#F472B6', bgTint: 'rgba(244,114,182,0.16)', defaultType: 'expense' },
  { id: 'Shopping', label: 'Shopping', emoji: '🛍️', color: '#A78BFA', bgTint: 'rgba(167,139,250,0.16)', defaultType: 'expense' },
  { id: 'Transport', label: 'Transport', emoji: '🚕', color: '#38BDF8', bgTint: 'rgba(56,189,248,0.16)', defaultType: 'expense' },
  { id: 'Groceries', label: 'Groceries', emoji: '🛒', color: '#22C55E', bgTint: 'rgba(34,197,94,0.16)', defaultType: 'expense' },
  { id: 'Bills', label: 'Bills & Utilities', emoji: '⚡', color: '#EAB308', bgTint: 'rgba(234,179,8,0.16)', defaultType: 'expense' },
  { id: 'Income', label: 'Income', emoji: '💰', color: '#10B981', bgTint: 'rgba(16,185,129,0.18)', defaultType: 'income' },
  { id: 'Other', label: 'Other', emoji: '✨', color: '#94A3B8', bgTint: 'rgba(148,163,184,0.16)', defaultType: 'expense' },
] as const;

export const EXPENSE_CATEGORY_ORDER: readonly CategoryId[] = [
  'Subscriptions',
  'Food',
  'Health',
  'Entertainment',
  'Shopping',
  'Transport',
  'Groceries',
  'Bills',
  'Other',
] as const;

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>
);

export const PAYMENT_MODES: readonly PaymentMode[] = [
  'Cash',
  'Card',
  'UPI/Online',
  'Bank',
] as const;

export interface InterestPreset {
  id: string;
  title: string;
  emoji: string;
  category: CategoryId;
  suggestedItems: string[];
}

// Compact 8-card Personalize grid (easy-to-forget spending first, fixed bills last)
export const INTEREST_PRESETS: readonly InterestPreset[] = [
  {
    id: 'subscriptions',
    title: 'Subscriptions',
    emoji: '📺',
    category: 'Subscriptions',
    suggestedItems: ['Netflix', 'Spotify', 'Cloud', 'Prime Video', 'YouTube Premium'],
  },
  {
    id: 'daily_food',
    title: 'Food & Coffee',
    emoji: '☕',
    category: 'Food',
    suggestedItems: ['Tea', 'Coffee', 'Lunch', 'Snacks', 'Dinner'],
  },
  {
    id: 'health',
    title: 'Health & Care',
    emoji: '🏋️',
    category: 'Health',
    suggestedItems: ['Gym', 'Medicine', 'Salon', 'Skincare', 'Doctor'],
  },
  {
    id: 'entertainment',
    title: 'Fun & Travel',
    emoji: '🎬',
    category: 'Entertainment',
    suggestedItems: ['Movies', 'Flights', 'Hotel', 'Gaming', 'Outings'],
  },
  {
    id: 'shopping',
    title: 'Shopping & Impulse',
    emoji: '🛍️',
    category: 'Shopping',
    suggestedItems: ['Clothes', 'Gadgets', 'Orders', 'Gifts', 'Shoes'],
  },
  {
    id: 'commute',
    title: 'Commute & Rides',
    emoji: '🚕',
    category: 'Transport',
    suggestedItems: ['Uber', 'Auto', 'Fuel', 'Metro', 'Parking'],
  },
  {
    id: 'groceries',
    title: 'Home & Groceries',
    emoji: '🥦',
    category: 'Groceries',
    suggestedItems: ['Milk', 'Bread', 'Veggies', 'Eggs', 'Fruits'],
  },
  {
    id: 'bills',
    title: 'Utilities & Rent',
    emoji: '🏠',
    category: 'Bills',
    suggestedItems: ['Rent', 'Electricity', 'Wi-Fi', 'Mobile', 'Water'],
  },
] as const;

export function getCategoryMeta(id: CategoryId): CategoryMeta {
  return CATEGORY_MAP[id] ?? CATEGORY_MAP.Other;
}

const SMART_EMOJI_RULES: ReadonlyArray<{ pattern: RegExp; emoji: string }> = [
  // Sweets & desserts (prevents "Sweet Laddu" from showing a coffee cup!)
  { pattern: /\b(laddu|ladoo|sweet|sweets|mithai|jalebi|barfi|burfi|halwa|gulab\s*jamun|rasgulla|peda|kheer|kaju\s*katli|candy|toffee)\b/i, emoji: '🍬' },
  { pattern: /\b(cake|pastry|pastries|cupcake|brownie|donut|doughnut|muffin|dessert)\b/i, emoji: '🍰' },
  { pattern: /\b(chocolate|choco|dairy\s*milk|kitkat)\b/i, emoji: '🍫' },
  { pattern: /\b(ice\s*cream|kulfi|gelato|cone|sundae)\b/i, emoji: '🍨' },
  { pattern: /\b(biscuit|biscuits|cookie|cookies|rusk)\b/i, emoji: '🍪' },
  // Drinks
  { pattern: /\b(tea|chai|green\s*tea|masala\s*chai)\b/i, emoji: '🍵' },
  { pattern: /\b(coffee|latte|espresso|cappuccino|mocha|americano|cafe|starbucks)\b/i, emoji: '☕' },
  { pattern: /\b(juice|smoothie|shake|lassi|buttermilk|chaas)\b/i, emoji: '🧃' },
  { pattern: /\b(water|bisleri|bottle)\b/i, emoji: '💧' },
  { pattern: /\b(soda|cola|pepsi|coke|cold\s*drink|sprite|drink)\b/i, emoji: '🥤' },
  { pattern: /\b(beer|wine|whisky|alcohol|pub|bar)\b/i, emoji: '🍺' },
  // Food & snacks
  { pattern: /\b(pizza|domino|dominos)\b/i, emoji: '🍕' },
  { pattern: /\b(burger|mcdonald|kfc)\b/i, emoji: '🍔' },
  { pattern: /\b(fries|chips|namkeen|bhujia|wafers|popcorn|peanut|peanuts|nuts)\b/i, emoji: '🍟' },
  { pattern: /\b(sandwich|toast|sub|subway)\b/i, emoji: '🥪' },
  { pattern: /\b(momo|momos|dumpling|samosa|kachori|puff|patties)\b/i, emoji: '🥟' },
  { pattern: /\b(roll|rolls|wrap|wraps|shawarma|taco|burrito|frankie)\b/i, emoji: '🌯' },
  { pattern: /\b(noodle|noodles|maggi|pasta|ramen|chowmein|hakka)\b/i, emoji: '🍜' },
  { pattern: /\b(biryani|rice|pulao|fried\s*rice|curry|dal|daal|thali|paneer)\b/i, emoji: '🍛' },
  { pattern: /\b(dosa|idli|vada|paratha|roti|naan|kulcha|chole|bhature|breakfast|lunch|dinner|dining|meal|food|chaat|panipuri|golgappe)\b/i, emoji: '🍽️' },
  { pattern: /\b(salad|healthy\s*bowl)\b/i, emoji: '🥗' },
  // Groceries
  { pattern: /\b(milk|doodh|curd|dahi|yogurt)\b/i, emoji: '🥛' },
  { pattern: /\b(bread|bun|pav)\b/i, emoji: '🍞' },
  { pattern: /\b(egg|eggs|anda)\b/i, emoji: '🥚' },
  { pattern: /\b(apple|apples|fruit|fruits|mango|banana|bananas|orange|grapes)\b/i, emoji: '🍎' },
  { pattern: /\b(veg|veggie|veggies|vegetable|vegetables|sabzi|onion|potato|tomato|spinach)\b/i, emoji: '🥦' },
  { pattern: /\b(soap|detergent|shampoo|toothpaste|clean)\b/i, emoji: '🧴' },
  // Transport
  { pattern: /\b(parking|park)\b/i, emoji: '🅿️' },
  { pattern: /\b(fuel|petrol|diesel|cng|gas\s*station)\b/i, emoji: '⛽' },
  { pattern: /\b(metro|train|rail|irctc|subway)\b/i, emoji: '🚆' },
  { pattern: /\b(bus|volvo)\b/i, emoji: '🚌' },
  { pattern: /\b(flight|flights|airline|airport|indigo|air\s*india)\b/i, emoji: '✈️' },
  { pattern: /\b(bike|scooter|scooty|activas?|motorcycle)\b/i, emoji: '🛵' },
  { pattern: /\b(uber|ola|rapido|auto|cab|taxi|ride|rickshaw)\b/i, emoji: '🚕' },
  // Health & care
  { pattern: /\b(gym|workout|fitness|protein|creatine)\b/i, emoji: '🏋️' },
  { pattern: /\b(yoga|meditation)\b/i, emoji: '🧘' },
  { pattern: /\b(doctor|hospital|clinic|dentist|dental|checkup|lab|test)\b/i, emoji: '🩺' },
  { pattern: /\b(salon|haircut|barber|shave|trim|spa)\b/i, emoji: '✂️' },
  { pattern: /\b(medicine|medicines|pharmacy|tablet|dawai|vitamin)\b/i, emoji: '💊' },
  // Subscriptions & media
  { pattern: /\b(netflix|hotstar|jiocinema|prime\s*video|sonyliv|zee5|disney|movie|movies|cinema|theatre|theater)\b/i, emoji: '🎬' },
  { pattern: /\b(spotify|youtube\s*music|music|concert|show|gaana)\b/i, emoji: '🎵' },
  { pattern: /\b(game|gaming|steam|playstation|xbox)\b/i, emoji: '🎮' },
  { pattern: /\b(cloud|icloud|google\s*one|dropbox|storage)\b/i, emoji: '☁️' },
  { pattern: /\b(recharge|mobile|jio|airtel|sim|prepaid|postpaid|phone\s*bill)\b/i, emoji: '📱' },
  // Bills
  { pattern: /\b(electricity|electric|power|bijli|light\s*bill)\b/i, emoji: '💡' },
  { pattern: /\b(wifi|wi-fi|internet|broadband|fiber)\b/i, emoji: '📶' },
  { pattern: /\b(rent|kiraya|society|maintenance|house)\b/i, emoji: '🏠' },
  { pattern: /\b(cylinder|lpg|cooking\s*gas|gas\s*bill)\b/i, emoji: '🔥' },
  // Shopping
  { pattern: /\b(shirt|t-shirt|clothes|jeans|dress|jacket|hoodie|top|kurta|saree)\b/i, emoji: '👕' },
  { pattern: /\b(shoe|shoes|sneaker|sneakers|sandal|slippers)\b/i, emoji: '👟' },
  { pattern: /\b(gift|gifts|present|birthday)\b/i, emoji: '🎁' },
  { pattern: /\b(book|books|notebook|pen|pencil|stationery)\b/i, emoji: '📚' },
  { pattern: /\b(flower|flowers|bouquet)\b/i, emoji: '💐' },
  { pattern: /\b(laptop|charger|cable|headphone|earbuds|gadget|electronics|phone)\b/i, emoji: '💻' },
  { pattern: /\b(hotel|resort|trip|vacation|holiday|travel|airbnb)\b/i, emoji: '🏨' },
];

export function getSmartEmoji(note: string, category: CategoryId): string {
  const text = note.trim();
  if (text) {
    for (const rule of SMART_EMOJI_RULES) {
      if (rule.pattern.test(text)) {
        return rule.emoji;
      }
    }
  }
  return getCategoryMeta(category).emoji;
}

