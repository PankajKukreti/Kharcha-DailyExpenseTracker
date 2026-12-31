export type CategoryId =
  | 'Food'
  | 'Transport'
  | 'Bills'
  | 'Shopping'
  | 'Health'
  | 'Entertainment'
  | 'Subscriptions'
  | 'Groceries'
  | 'Investments'
  | 'Kids'
  | 'Income'
  | 'Other';

export type TransactionType = 'expense' | 'income';

export type PaymentMode = 'Cash' | 'Card' | 'UPI/Online' | 'Bank';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel?: string;
  emoji: string;
  color: string;
  bgTint: string;
  defaultType: TransactionType;
}

export const CATEGORIES: readonly CategoryMeta[] = [
  { id: 'Food', label: 'Food', emoji: '🍽️', color: '#F97316', bgTint: 'rgba(249,115,22,0.16)', defaultType: 'expense' },
  { id: 'Transport', label: 'Transport', emoji: '🚕', color: '#38BDF8', bgTint: 'rgba(56,189,248,0.16)', defaultType: 'expense' },
  { id: 'Groceries', label: 'Household', emoji: '🛒', color: '#22C55E', bgTint: 'rgba(34,197,94,0.16)', defaultType: 'expense' },
  { id: 'Bills', label: 'Bills & Utilities', shortLabel: 'Bills', emoji: '⚡', color: '#EAB308', bgTint: 'rgba(234,179,8,0.16)', defaultType: 'expense' },
  { id: 'Health', label: 'Health', emoji: '💊', color: '#FB7185', bgTint: 'rgba(251,113,133,0.16)', defaultType: 'expense' },
  { id: 'Shopping', label: 'Shopping', emoji: '🛍️', color: '#A78BFA', bgTint: 'rgba(167,139,250,0.16)', defaultType: 'expense' },
  { id: 'Entertainment', label: 'Fun', emoji: '🎬', color: '#F472B6', bgTint: 'rgba(244,114,182,0.16)', defaultType: 'expense' },
  { id: 'Subscriptions', label: 'Plans', emoji: '📺', color: '#818CF8', bgTint: 'rgba(129,140,248,0.16)', defaultType: 'expense' },
  { id: 'Investments', label: 'Investments', shortLabel: 'Invest', emoji: '📈', color: '#14B8A6', bgTint: 'rgba(20,184,166,0.16)', defaultType: 'expense' },
  { id: 'Kids', label: 'Kids & Family', shortLabel: 'Kids', emoji: '🧸', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.16)', defaultType: 'expense' },
  { id: 'Income', label: 'Income', emoji: '💰', color: '#10B981', bgTint: 'rgba(16,185,129,0.18)', defaultType: 'income' },
  { id: 'Other', label: 'Other', emoji: '✨', color: '#94A3B8', bgTint: 'rgba(148,163,184,0.16)', defaultType: 'expense' },
] as const;

export const EXPENSE_CATEGORY_ORDER: readonly CategoryId[] = [
  'Food',
  'Transport',
  'Other',
  'Groceries',
  'Bills',
  'Health',
  'Shopping',
  'Entertainment',
  'Subscriptions',
  'Investments',
  'Kids',
] as const;

export const VALID_EXPENSE_CATEGORY_SET: ReadonlySet<string> = new Set<string>(EXPENSE_CATEGORY_ORDER);

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>
);

export function getCategoryShortLabel(id: CategoryId): string {
  const meta = CATEGORY_MAP[id] ?? CATEGORY_MAP.Other;
  return meta.shortLabel ?? meta.label;
}

/** Resolve either an internal ID ('Groceries') or a visible label ('Household', 'Bills & Utilities', 'Investments', 'Kids & Family'). */
export function resolveCategoryFromLabelOrId(raw: string): CategoryId | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (VALID_EXPENSE_CATEGORY_SET.has(trimmed)) return trimmed as CategoryId;
  const lower = trimmed.toLowerCase();
  for (const cat of CATEGORIES) {
    if (cat.id === 'Income') continue;
    if (
      cat.id.toLowerCase() === lower ||
      cat.label.toLowerCase() === lower ||
      (cat.shortLabel && cat.shortLabel.toLowerCase() === lower)
    ) {
      return cat.id;
    }
  }
  return null;
}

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
  {
    id: 'investments',
    title: 'Investments',
    emoji: '📈',
    category: 'Investments',
    suggestedItems: ['SIP', 'Mutual Funds', 'NPS', 'FD', 'Stocks'],
  },
  {
    id: 'kids',
    title: 'Kids & Family',
    emoji: '🧸',
    category: 'Kids',
    suggestedItems: ['School', 'Diapers', 'Toys', 'Fees', 'Baby food'],
  },
] as const;

export function getCategoryMeta(id: CategoryId): CategoryMeta {
  return CATEGORY_MAP[id] ?? CATEGORY_MAP.Other;
}

interface SmartEmojiRule {
  pattern: RegExp;
  emoji: string;
  categories?: readonly CategoryId[];
}

// Ordered deliberately:
// 1) Specific cooked dishes & fuels before raw staples/gas
// 2) Specific food/grocery items BEFORE generic delivery/store names (Swiggy Pizza -> 🍕, Blinkit Milk -> 🥛)
// 3) Category-scoped raw pantry rules (dal/rice/oil/butter/paneer in Groceries vs cooked Food)
const SMART_EMOJI_RULES: ReadonlyArray<SmartEmojiRule> = [
  // Cooked Indian meals / dishes (prevents "Butter Chicken" -> 🧈 or "Dal Fry" -> 🫘 or "Fried Rice" -> 🍚)
  { pattern: /\b(butter\s*chicken|dal\s*(?:fry|makhani|tadka)|fried\s*rice|jeera\s*rice|veg\s*pulao|biryani|pulao|thali|curry|korma|kadhai\s*paneer|shahi\s*paneer|palak\s*paneer|paneer\s*butter|chole\s*bhature|rajma\s*chawal|khichdi)\b/i, emoji: '🍛' },
  { pattern: /\b(butter\s*naan|garlic\s*naan|naan|roti|rotis|chapati|chapatis|paratha|parathas|kulcha|dosa|idli|vada|uttapam|breakfast|lunch|dinner|dining|meal|meals|chaat|panipuri|golgappe|pani\s*puri)\b/i, emoji: '🍽️' },

  // Fuel / Gas station MUST beat LPG / cooking gas and generic oil
  { pattern: /\b(gas\s*station|petrol|diesel|cng|fuel|hpcl|bpcl|iocl|engine\s*oil|bike\s*oil)\b/i, emoji: '⛽' },
  { pattern: /\b(parking|park)\b/i, emoji: '🅿️' },

  // Sweets & desserts
  { pattern: /\b(laddu|ladoo|sweet|sweets|mithai|jalebi|barfi|burfi|halwa|gulab\s*jamun|rasgulla|peda|kheer|kaju\s*katli|candy|toffee)\b/i, emoji: '🍬' },
  { pattern: /\b(cake|cakes|pastry|pastries|cupcake|brownie|donut|doughnut|muffin|dessert)\b/i, emoji: '🍰' },
  { pattern: /\b(chocolate|chocolates|choco|dairy\s*milk|kitkat)\b/i, emoji: '🍫' },
  { pattern: /\b(ice\s*cream|kulfi|gelato|cone|sundae)\b/i, emoji: '🍨' },
  { pattern: /\b(biscuit|biscuits|cookie|cookies|rusk)\b/i, emoji: '🍪' },

  // Drinks
  { pattern: /\b(tea|chai|green\s*tea|masala\s*chai)\b/i, emoji: '🍵' },
  { pattern: /\b(coffee|latte|espresso|cappuccino|mocha|americano|cafe|starbucks)\b/i, emoji: '☕' },
  { pattern: /\b(juice|juices|smoothie|shake|lassi|buttermilk|chaas)\b/i, emoji: '🧃' },
  { pattern: /\b(soda|cola|pepsi|coke|cold\s*drink|sprite|drink|drinks)\b/i, emoji: '🥤' },
  { pattern: /\b(beer|wine|whisky|whiskey|alcohol|pub|bar)\b/i, emoji: '🍺' },

  // Fast food & street snacks
  { pattern: /\b(pizza|pizzas|domino|dominos)\b/i, emoji: '🍕' },
  { pattern: /\b(burger|burgers|mcdonald|mcdonalds|kfc|vada\s*pav|pav\s*bhaji)\b/i, emoji: '🍔' },
  { pattern: /\b(fries|chips|namkeen|bhujia|wafers|popcorn|peanut|peanuts)\b/i, emoji: '🍟' },
  { pattern: /\b(sandwich|sandwiches|toast|subway)\b/i, emoji: '🥪' },
  { pattern: /\b(momo|momos|dumpling|dumplings|samosa|samosas|kachori|pakora|pakoras|bhajiya|puff|patties)\b/i, emoji: '🥟' },
  { pattern: /\b(roll|rolls|wrap|wraps|shawarma|taco|burrito|frankie)\b/i, emoji: '🌯' },
  { pattern: /\b(noodle|noodles|maggi|pasta|ramen|chow\s*mein|chowmein|hakka|manchurian)\b/i, emoji: '🍜' },
  { pattern: /\b(salad|healthy\s*bowl)\b/i, emoji: '🥗' },

  // Pantry & Indian household staples (before generic store names like Reliance/Blinkit!)
  { pattern: /\b(aata|atta|wheat|gehu|flour|maida|besan|sooji|suji|rava|bajra|jowar|ragi|poha|dalia|oats)\b/i, emoji: '🌾' },
  { pattern: /\b(raw\s*rice|basmati|chawal)\b/i, emoji: '🍚' },
  { pattern: /\b(rice)\b/i, emoji: '🍚', categories: ['Groceries'] },
  { pattern: /\b(pulse|pulses|lentil|lentils|moong|toor|urad|masoor)\b/i, emoji: '🫘' },
  { pattern: /\b(dal|daal|rajma|chana|chole)\b/i, emoji: '🫘', categories: ['Groceries'] },
  { pattern: /\b(masala|masalas|spice|spices|haldi|turmeric|mirch|chilli|chili|jeera|cumin|dhaniya|coriander|salt|namak|sugar|cheeni|gur|jaggery)\b/i, emoji: '🧂' },
  { pattern: /\b(milk|doodh|dudh|curd|dahi|yogurt|amul|mother\s*dairy|toned)\b/i, emoji: '🥛' },
  { pattern: /\b(ghee|makkhan|mustard\s*oil|refined\s*oil|cooking\s*oil|olive\s*oil)\b/i, emoji: '🧈' },
  { pattern: /\b(butter|cheese|paneer|oil|oils)\b/i, emoji: '🧈', categories: ['Groceries'] },
  { pattern: /\b(bread|bun|pav)\b/i, emoji: '🍞' },
  { pattern: /\b(egg|eggs|anda|ande)\b/i, emoji: '🥚' },
  { pattern: /\b(apple|apples|fruit|fruits|mango|mangoes|banana|bananas|orange|oranges|grapes)\b/i, emoji: '🍎' },
  { pattern: /\b(veg|veggie|veggies|vegetable|vegetables|sabzi|onion|onions|potato|potatoes|tomato|tomatoes|spinach|palak)\b/i, emoji: '🥦' },
  { pattern: /\b(dry\s*fruit|dry\s*fruits|almond|almonds|badam|cashew|cashews|kaju|raisin|raisins|kishmish|walnut|walnuts|akhrot|makhana|dates?|khajoor|nuts)\b/i, emoji: '🥜' },
  // Shared household cleaning & housekeeping terms (reused by parser.ts so emoji & category never drift)
  { pattern: /\b(wiper|wipers|pocha|pochha|mop|mops|mopping|broom|brooms|jhadu|sweep|sweeping|dusting|wiping)\b/i, emoji: '🧹' },
  { pattern: /\b(soap|soaps|detergent|detergents|surf|ariel|tide|vim|harpic|phenyl|lizol|colin|scrubber|shampoo|shampoos|toothpaste|colgate|tissue|tissues|clean|cleaner|cleaners|cleaning|washing)\b/i, emoji: '🧴' },

  // Remaining cooked Food fallback for rice/dal/paneer
  { pattern: /\b(rice|dal|daal|paneer|food)\b/i, emoji: '🍛', categories: ['Food'] },

  // Utility bills, recharges & home help (before gadget "phone" rule)
  { pattern: /\b(recharge|recharges|prepaid|postpaid|mobile\s*bill|phone\s*bill|phone\s*recharge|top[\s-]?up|jio|airtel|vodafone|vi\s*(?:recharge|bill|prepaid|postpaid)|bsnl|sim)\b/i, emoji: '📱' },
  { pattern: /\b(wifi|wi-fi|internet|broadband|fiber|fibre|jiofiber|xstream|act\s*fibernet|router)\b/i, emoji: '📶' },
  { pattern: /\b(electricity|electric|power\s*bill|bijli|light\s*bill|bescom|bses|tata\s*power|mseb)\b/i, emoji: '💡' },
  { pattern: /\b(cylinder|cylinders|lpg|cooking\s*gas|gas\s*bill|indane|hp\s*gas|bharat\s*gas|png|piped\s*gas|igl|mgl)\b/i, emoji: '🔥' },
  { pattern: /\b(water|bisleri|bottle|pani|paani|tanker|ro\s*filter|purifier)\b/i, emoji: '💧' },
  { pattern: /\b(dth|tata\s*play|tatasky|dish\s*tv|cable|set\s*top\s*box)\b/i, emoji: '📺' },
  { pattern: /\b(rent|kiraya|pg|hostel|society|maintenance|maid|cook|driver|watchman|house)\b/i, emoji: '🏠' },
  { pattern: /\b(emi|loan|insurance|lic|fastag|toll|credit\s*card)\b/i, emoji: '💳' },
  { pattern: /\b(sip|nps|mutual\s*funds?|stocks?|shares?|etf|ppf|fd|fixed\s*deposit|investment|investments|invest)\b/i, emoji: '📈' },
  { pattern: /\b(diaper|diapers|baby|infant|toys?|school|tuition|fees|kid|kids|uniform|daycare)\b/i, emoji: '🧸' },

  // Transport
  { pattern: /\b(metro|dmrc|train|trains|rail|irctc)\b/i, emoji: '🚆' },
  { pattern: /\b(bus|buses|volvo)\b/i, emoji: '🚌' },
  { pattern: /\b(flight|flights|airline|airport|indigo|air\s*india)\b/i, emoji: '✈️' },
  { pattern: /\b(bike|scooter|scooty|activas?|motorcycle)\b/i, emoji: '🛵' },
  { pattern: /\b(uber|ola|rapido|blusmart|namma\s*yatri|auto|autos|cab|cabs|taxi|ride|rides|rickshaw|e-rickshaw)\b/i, emoji: '🚕' },

  // Health & care
  { pattern: /\b(gym|workout|fitness|protein|creatine)\b/i, emoji: '🏋️' },
  { pattern: /\b(yoga|meditation)\b/i, emoji: '🧘' },
  { pattern: /\b(doctor|hospital|clinic|dentist|dental|checkup|lab|test)\b/i, emoji: '🩺' },
  { pattern: /\b(salon|haircut|barber|shave|trim|spa)\b/i, emoji: '✂️' },
  { pattern: /\b(medicine|medicines|pharmacy|tablet|tablets|dawai|vitamin|vitamins)\b/i, emoji: '💊' },

  // Subscriptions & media
  { pattern: /\b(netflix|hotstar|jiocinema|prime\s*video|sonyliv|zee5|disney|movie|movies|cinema|theatre|theater)\b/i, emoji: '🎬' },
  { pattern: /\b(spotify|youtube\s*music|music|concert|show|gaana)\b/i, emoji: '🎵' },
  { pattern: /\b(game|gaming|steam|playstation|xbox)\b/i, emoji: '🎮' },
  { pattern: /\b(cloud|icloud|google\s*one|dropbox|storage)\b/i, emoji: '☁️' },

  // Shopping items
  { pattern: /\b(shirt|t-shirt|clothes|jeans|dress|jacket|hoodie|top|kurta|saree)\b/i, emoji: '👕' },
  { pattern: /\b(shoe|shoes|sneaker|sneakers|sandal|slippers)\b/i, emoji: '👟' },
  { pattern: /\b(gift|gifts|present|birthday)\b/i, emoji: '🎁' },
  { pattern: /\b(book|books|notebook|pen|pencil|stationery)\b/i, emoji: '📚' },
  { pattern: /\b(flower|flowers|bouquet)\b/i, emoji: '💐' },
  { pattern: /\b(laptop|charger|cable|headphone|headphones|earbuds|gadget|gadgets|electronics|phone)\b/i, emoji: '💻' },
  { pattern: /\b(hotel|resort|trip|vacation|holiday|travel|airbnb)\b/i, emoji: '🏨' },

  // Generic delivery apps & store names LAST so specific items win
  { pattern: /\b(swiggy|zomato|eatsure|eatclub|magicpin)\b/i, emoji: '🛵' },
  { pattern: /\b(blinkit|zepto|instamart|bigbasket|jiomart|dmart|d-mart|reliance|kirana|ration|grocery|groceries)\b/i, emoji: '🛒' },
  { pattern: /\b(amazon|flipkart|myntra|meesho|ajio|nykaa)\b/i, emoji: '🛍️' },
];

export function getSmartEmoji(note: string, category: CategoryId): string {
  const text = note.trim();
  if (text) {
    for (const rule of SMART_EMOJI_RULES) {
      if (rule.categories && !rule.categories.includes(category)) continue;
      if (rule.pattern.test(text)) {
        return rule.emoji;
      }
    }
  }
  return getCategoryMeta(category).emoji;
}

