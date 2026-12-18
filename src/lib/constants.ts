import type { AvatarColor, Category, CurrencyCode, PaymentMethod, UserSettings } from '../types/finance';

export const CURRENCIES: Record<CurrencyCode, { symbol: string; name: string; locale: string }> = {
  USD: { symbol: '$', name: 'US Dollar', locale: 'en-US' },
  INR: { symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' },
  EUR: { symbol: '€', name: 'Euro', locale: 'de-DE' },
  GBP: { symbol: '£', name: 'British Pound', locale: 'en-GB' },
  CAD: { symbol: 'C$', name: 'Canadian Dollar', locale: 'en-CA' },
  AUD: { symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU' },
  JPY: { symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP' },
  SGD: { symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG' },
};

export const AVATAR_COLORS: Record<
  AvatarColor,
  { label: string; bg: string; soft: string; text: string; ring: string; hex: string }
> = {
  emerald: {
    label: 'Emerald',
    bg: 'bg-emerald-500',
    soft: 'bg-emerald-500/15',
    text: 'text-emerald-600 dark:text-emerald-400',
    ring: 'ring-emerald-500/30',
    hex: '#10b981',
  },
  indigo: {
    label: 'Indigo',
    bg: 'bg-indigo-500',
    soft: 'bg-indigo-500/15',
    text: 'text-indigo-600 dark:text-indigo-400',
    ring: 'ring-indigo-500/30',
    hex: '#6366f1',
  },
  rose: {
    label: 'Rose',
    bg: 'bg-rose-500',
    soft: 'bg-rose-500/15',
    text: 'text-rose-600 dark:text-rose-400',
    ring: 'ring-rose-500/30',
    hex: '#f43f5e',
  },
  amber: {
    label: 'Amber',
    bg: 'bg-amber-500',
    soft: 'bg-amber-500/15',
    text: 'text-amber-600 dark:text-amber-400',
    ring: 'ring-amber-500/30',
    hex: '#f59e0b',
  },
  cyan: {
    label: 'Cyan',
    bg: 'bg-cyan-500',
    soft: 'bg-cyan-500/15',
    text: 'text-cyan-600 dark:text-cyan-400',
    ring: 'ring-cyan-500/30',
    hex: '#06b6d4',
  },
  violet: {
    label: 'Violet',
    bg: 'bg-violet-500',
    soft: 'bg-violet-500/15',
    text: 'text-violet-600 dark:text-violet-400',
    ring: 'ring-violet-500/30',
    hex: '#8b5cf6',
  },
};

export const PAYMENT_METHODS: PaymentMethod[] = ['Card', 'Bank', 'UPI / Instant', 'Cash', 'Wallet'];

export const DEFAULT_USER_SETTINGS: UserSettings = {
  currency: 'INR',
  monthlyBudget: 30000,
  budgetCycleDay: 1,
  theme: 'system',
  density: 'comfortable',
  shareNotesWithPartner: true,
  defaultVisibility: 'personal',
  budgetAlerts: true,
  partnerActivityAlerts: true,
};

export const CATEGORY_COLOR_PALETTE = [
  '#10b981',
  '#6366f1',
  '#f43f5e',
  '#f59e0b',
  '#06b6d4',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#ea580c',
  '#3b82f6',
];

export const CATEGORY_ICON_OPTIONS = [
  'utensils',
  'shopping-cart',
  'home',
  'car',
  'sparkles',
  'heart-pulse',
  'plane',
  'gamepad-2',
  'briefcase',
  'laptop',
  'gift',
  'wallet',
];

export function buildDefaultCategories(ownerUid: string): Omit<Category, 'id'>[] {
  const now = Date.now();
  const expense = (name: string, color: string, icon: string, monthlyBudget: number): Omit<Category, 'id'> => ({
    ownerUid,
    name,
    type: 'expense',
    color,
    icon,
    monthlyBudget,
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  });
  const income = (name: string, color: string, icon: string): Omit<Category, 'id'> => ({
    ownerUid,
    name,
    type: 'income',
    color,
    icon,
    monthlyBudget: 0,
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  });

  return [
    expense('Food', '#f59e0b', 'utensils', 350),
    expense('Groceries', '#10b981', 'shopping-cart', 450),
    expense('Shopping', '#ec4899', 'sparkles', 250),
    expense('Travel', '#3b82f6', 'plane', 200),
    expense('Transportation', '#06b6d4', 'car', 200),
    expense('Entertainment', '#f43f5e', 'gamepad-2', 200),
    expense('Bills', '#ea580c', 'wallet', 300),
    expense('Rent', '#6366f1', 'home', 1200),
    expense('Health', '#14b8a6', 'heart-pulse', 150),
    expense('Education', '#8b5cf6', 'laptop', 150),
    expense('Subscriptions', '#0ea5e9', 'sparkles', 100),
    expense('Personal Care', '#d946ef', 'sparkles', 120),
    expense('Gifts', '#e11d48', 'gift', 100),
    expense('Other', '#64748b', 'wallet', 150),
    income('Salary', '#10b981', 'briefcase'),
    income('Freelancing', '#8b5cf6', 'laptop'),
    income('Business', '#06b6d4', 'briefcase'),
    income('Gifts', '#3b82f6', 'gift'),
    income('Other', '#64748b', 'wallet'),
  ];
}
