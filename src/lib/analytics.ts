import { format, parseISO, subMonths } from 'date-fns';
import type { Category, Transaction, ViewScope } from '../types/finance';

export interface SummaryStats {
  income: number;
  expenses: number;
  net: number;
  savingsRate: number;
  sharedExpenses: number;
  personalExpenses: number;
  transactionCount: number;
}

export function filterTransactionsByScope(
  transactions: Transaction[],
  scope: ViewScope,
  myUid: string,
  partnerUid: string | null,
): Transaction[] {
  if (scope === 'mine') {
    return transactions.filter((tx) => tx.ownerUid === myUid);
  }
  if (scope === 'partner') {
    if (!partnerUid) return [];
    return transactions.filter((tx) => tx.ownerUid === partnerUid);
  }
  return transactions.filter((tx) => tx.ownerUid === myUid || (partnerUid !== null && tx.ownerUid === partnerUid));
}

export function filterTransactionsByMonth(transactions: Transaction[], monthKey: string): Transaction[] {
  if (!monthKey || monthKey === 'all') return transactions;
  return transactions.filter((tx) => tx.date.startsWith(monthKey));
}

export function computeSummaryStats(transactions: Transaction[]): SummaryStats {
  let income = 0;
  let expenses = 0;
  let sharedExpenses = 0;
  let personalExpenses = 0;

  for (const tx of transactions) {
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      expenses += tx.amount;
      if (tx.visibility === 'shared') {
        sharedExpenses += tx.amount;
      } else {
        personalExpenses += tx.amount;
      }
    }
  }

  const net = income - expenses;
  const savingsRate = income > 0 ? Math.max(-100, Math.min(100, (net / income) * 100)) : 0;

  return {
    income,
    expenses,
    net,
    savingsRate,
    sharedExpenses,
    personalExpenses,
    transactionCount: transactions.length,
  };
}

export interface CategoryBreakdownItem {
  name: string;
  color: string;
  amount: number;
  budget: number;
  percentOfSpend: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
): CategoryBreakdownItem[] {
  const expenseMap = new Map<string, { name: string; color: string; amount: number }>();

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const key = tx.categoryName || 'Uncategorized';
    const existing = expenseMap.get(key);
    if (existing) {
      existing.amount += tx.amount;
    } else {
      expenseMap.set(key, {
        name: key,
        color: tx.categoryColor || '#64748b',
        amount: tx.amount,
      });
    }
  }

  const budgetByName = new Map<string, number>();
  for (const cat of categories) {
    if (cat.type === 'expense') {
      budgetByName.set(cat.name, (budgetByName.get(cat.name) ?? 0) + cat.monthlyBudget);
    }
  }

  const totalSpend = Array.from(expenseMap.values()).reduce((acc, item) => acc + item.amount, 0);

  return Array.from(expenseMap.values())
    .map((item) => ({
      ...item,
      budget: budgetByName.get(item.name) ?? 0,
      percentOfSpend: totalSpend > 0 ? (item.amount / totalSpend) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  expenses: number;
  myExpenses: number;
  partnerExpenses: number;
  net: number;
}

export function computeMonthlyTrend(
  transactions: Transaction[],
  myUid: string,
  partnerUid: string | null,
  months = 6,
  anchorMonthKey?: string,
): MonthlyTrendPoint[] {
  const anchorDate = anchorMonthKey ? parseISO(`${anchorMonthKey}-01`) : new Date();
  const points: MonthlyTrendPoint[] = [];

  for (let i = months - 1; i >= 0; i--) {
    const dt = subMonths(anchorDate, i);
    const monthKey = format(dt, 'yyyy-MM');
    const label = format(dt, 'MMM');

    let income = 0;
    let expenses = 0;
    let myExpenses = 0;
    let partnerExpenses = 0;

    for (const tx of transactions) {
      if (!tx.date.startsWith(monthKey)) continue;
      if (tx.type === 'income') {
        income += tx.amount;
      } else {
        expenses += tx.amount;
        if (tx.ownerUid === myUid) myExpenses += tx.amount;
        else if (partnerUid && tx.ownerUid === partnerUid) partnerExpenses += tx.amount;
      }
    }

    points.push({
      monthKey,
      label,
      income,
      expenses,
      myExpenses,
      partnerExpenses,
      net: income - expenses,
    });
  }

  return points;
}

export interface SharedBalanceResult {
  myPaidForUs: number;
  partnerPaidForUs: number;
  netOwedAmount: number;
  owedBy: 'me' | 'partner' | 'settled';
}

/**
 * Calculates simple split settlement from transactions marked with splitType:
 * - '50-50': payer covered half for partner
 * - 'paid-for-partner': payer covered 100% for partner
 */
export function computeCoupleSplitBalance(
  transactions: Transaction[],
  myUid: string,
  partnerUid: string | null,
): SharedBalanceResult {
  if (!partnerUid) {
    return { myPaidForUs: 0, partnerPaidForUs: 0, netOwedAmount: 0, owedBy: 'settled' };
  }

  let myCredit = 0;
  let partnerCredit = 0;
  let myPaidForUs = 0;
  let partnerPaidForUs = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.splitType === 'none' || tx.settled) continue;

    const shareForOther =
      tx.splitType === '50-50'
        ? tx.amount / 2
        : tx.splitType === 'custom'
          ? Math.min(tx.amount, Math.max(0, tx.customPartnerShare ?? tx.amount / 2))
          : tx.amount;
    if (tx.ownerUid === myUid) {
      myPaidForUs += tx.amount;
      myCredit += shareForOther;
    } else if (tx.ownerUid === partnerUid) {
      partnerPaidForUs += tx.amount;
      partnerCredit += shareForOther;
    }
  }

  const diff = myCredit - partnerCredit;
  if (Math.abs(diff) < 0.01) {
    return { myPaidForUs, partnerPaidForUs, netOwedAmount: 0, owedBy: 'settled' };
  }
  return {
    myPaidForUs,
    partnerPaidForUs,
    netOwedAmount: Math.abs(diff),
    owedBy: diff > 0 ? 'partner' : 'me',
  };
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  resolveOwnerName: (uid: string) => string,
): string {
  const headers = ['Date', 'Owner', 'Type', 'Title', 'Category', 'Amount', 'Visibility', 'Split', 'Payment Method', 'Notes'];
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const rows = transactions.map((tx) =>
    [
      tx.date,
      resolveOwnerName(tx.ownerUid),
      tx.type,
      tx.title,
      tx.categoryName,
      tx.amount.toFixed(2),
      tx.visibility,
      tx.splitType,
      tx.paymentMethod,
      tx.notes,
    ]
      .map(escape)
      .join(','),
  );
  return [headers.join(','), ...rows].join('\n');
}
