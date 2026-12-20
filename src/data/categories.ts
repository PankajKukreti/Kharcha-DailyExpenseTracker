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
  { id: 'Food', label: 'Food', emoji: '☕', color: '#F97316', bgTint: 'rgba(249,115,22,0.16)', defaultType: 'expense' },
  { id: 'Health', label: 'Health', emoji: '💊', color: '#FB7185', bgTint: 'rgba(251,113,133,0.16)', defaultType: 'expense' },
  { id: 'Entertainment', label: 'Fun', emoji: '🎬', color: '#F472B6', bgTint: 'rgba(244,114,182,0.16)', defaultType: 'expense' },
  { id: 'Shopping', label: 'Shopping', emoji: '🛍️', color: '#A78BFA', bgTint: 'rgba(167,139,250,0.16)', defaultType: 'expense' },
  { id: 'Transport', label: 'Transport', emoji: '🚕', color: '#38BDF8', bgTint: 'rgba(56,189,248,0.16)', defaultType: 'expense' },
  { id: 'Groceries', label: 'Groceries', emoji: '🛒', color: '#22C55E', bgTint: 'rgba(34,197,94,0.16)', defaultType: 'expense' },
  { id: 'Bills', label: 'Bills', emoji: '⚡', color: '#EAB308', bgTint: 'rgba(234,179,8,0.16)', defaultType: 'expense' },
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
