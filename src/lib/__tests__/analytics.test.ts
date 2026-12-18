import { describe, expect, it } from 'vitest';
import {
  computeCategoryBreakdown,
  computeCoupleSplitBalance,
  computeSummaryStats,
  exportTransactionsToCsv,
  filterTransactionsByMonth,
  filterTransactionsByScope,
} from '../analytics';
import type { Category, Transaction } from '../../types/finance';

const makeTx = (overrides: Partial<Transaction>): Transaction => ({
  id: 'tx1',
  ownerUid: 'u1',
  title: 'Coffee',
  amount: 10,
  type: 'expense',
  categoryId: 'c1',
  categoryName: 'Dining',
  categoryColor: '#f59e0b',
  date: '2026-12-10',
  paymentMethod: 'Card',
  visibility: 'personal',
  splitType: 'none',
  notes: '',
  createdAt: 1000,
  updatedAt: 1000,
  ...overrides,
});

describe('DuoTrack analytics helpers', () => {
  it('filters transactions by scope (mine, partner, combined)', () => {
    const txs = [
      makeTx({ id: '1', ownerUid: 'u1' }),
      makeTx({ id: '2', ownerUid: 'u2' }),
      makeTx({ id: '3', ownerUid: 'u3' }),
    ];
    expect(filterTransactionsByScope(txs, 'mine', 'u1', 'u2').map((t) => t.id)).toEqual(['1']);
    expect(filterTransactionsByScope(txs, 'partner', 'u1', 'u2').map((t) => t.id)).toEqual(['2']);
    expect(filterTransactionsByScope(txs, 'combined', 'u1', 'u2').map((t) => t.id)).toEqual(['1', '2']);
  });

  it('computes summary stats accurately', () => {
    const txs = [
      makeTx({ id: '1', type: 'income', amount: 4000 }),
      makeTx({ id: '2', type: 'expense', amount: 1000, visibility: 'shared' }),
      makeTx({ id: '3', type: 'expense', amount: 500, visibility: 'personal' }),
    ];
    const stats = computeSummaryStats(txs);
    expect(stats.income).toBe(4000);
    expect(stats.expenses).toBe(1500);
    expect(stats.net).toBe(2500);
    expect(stats.sharedExpenses).toBe(1000);
    expect(stats.personalExpenses).toBe(500);
    expect(stats.savingsRate).toBeCloseTo(62.5);
  });

  it('computes 50/50 and paid-for-partner split balances accurately', () => {
    const txs = [
      makeTx({ id: '1', ownerUid: 'u1', amount: 100, splitType: '50-50' }), // u2 owes 50
      makeTx({ id: '2', ownerUid: 'u2', amount: 20, splitType: 'paid-for-partner' }), // u1 owes 20
    ];
    const balance = computeCoupleSplitBalance(txs, 'u1', 'u2');
    expect(balance.owedBy).toBe('partner');
    expect(balance.netOwedAmount).toBe(30);
    expect(balance.myPaidForUs).toBe(100);
    expect(balance.partnerPaidForUs).toBe(20);
  });

  it('computes category breakdown and budget aggregation', () => {
    const txs = [
      makeTx({ id: '1', categoryName: 'Groceries', amount: 120 }),
      makeTx({ id: '2', categoryName: 'Groceries', amount: 80 }),
      makeTx({ id: '3', categoryName: 'Dining', amount: 100 }),
    ];
    const cats: Category[] = [
      {
        id: 'c1',
        ownerUid: 'u1',
        name: 'Groceries',
        type: 'expense',
        color: '#10b981',
        icon: 'cart',
        monthlyBudget: 400,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const breakdown = computeCategoryBreakdown(txs, cats);
    expect(breakdown[0].name).toBe('Groceries');
    expect(breakdown[0].amount).toBe(200);
    expect(breakdown[0].budget).toBe(400);
    expect(breakdown[0].percentOfSpend).toBeCloseTo(66.666, 1);
  });

  it('filters by month and exports CSV safely', () => {
    const txs = [
      makeTx({ id: '1', date: '2026-12-01', title: 'Dinner "Special"' }),
      makeTx({ id: '2', date: '2026-11-15', title: 'Old' }),
    ];
    const dec = filterTransactionsByMonth(txs, '2026-12');
    expect(dec).toHaveLength(1);
    const csv = exportTransactionsToCsv(dec, () => 'Alex');
    expect(csv).toContain('"Dinner ""Special"""');
    expect(csv).toContain('"Alex"');
  });
});
