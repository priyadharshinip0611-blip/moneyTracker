import { format, parseISO } from 'date-fns';
import { CURRENCIES } from './constants';
import type { CurrencyCode } from '../types/finance';

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD', compact = false): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.USD;
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency,
      notation: compact && Math.abs(amount) >= 10000 ? 'compact' : 'standard',
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${meta.symbol}${amount.toFixed(2)}`;
  }
}

export function formatDateLabel(isoDate: string): string {
  if (!isoDate) return '';
  try {
    return format(parseISO(isoDate), 'MMM d, yyyy');
  } catch {
    return isoDate;
  }
}

export function formatMonthLabel(yearMonth: string): string {
  if (!yearMonth) return '';
  try {
    return format(parseISO(`${yearMonth}-01`), 'MMMM yyyy');
  } catch {
    return yearMonth;
  }
}

export function getCurrentMonthKey(): string {
  return format(new Date(), 'yyyy-MM');
}

export function getTodayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `DUO-${suffix}`;
}
