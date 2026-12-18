import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useDuoTrack } from '../../context/DuoTrackContext';
import { filterTransactionsByMonth, filterTransactionsByScope } from '../../lib/analytics';
import { CATEGORY_COLOR_PALETTE } from '../../lib/constants';
import { formatCurrency } from '../../lib/formatters';
import type { Category, TransactionType } from '../../types/finance';

export function BudgetsView() {
  const {
    profile,
    partnerUid,
    partnerProfile,
    allTransactions,
    myCategories,
    partnerCategories,
    viewScope,
    selectedMonth,
    updateSettings,
    addCategory,
    updateCategory,
    deleteCategory,
  } = useDuoTrack();

  const myUid = profile?.uid ?? '';
  const currency =
    viewScope === 'partner' && partnerProfile?.settings.currency
      ? partnerProfile.settings.currency
      : profile?.settings.currency ?? 'USD';

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [color, setColor] = useState(CATEGORY_COLOR_PALETTE[0]);
  const [monthlyBudget, setMonthlyBudget] = useState('300');
  const [saving, setSaving] = useState(false);

  const [editingOverall, setEditingOverall] = useState(false);
  const [overallInput, setOverallInput] = useState(String(profile?.settings.monthlyBudget ?? 3000));

  const monthTransactions = filterTransactionsByMonth(
    filterTransactionsByScope(allTransactions, viewScope, myUid, partnerUid),
    selectedMonth,
  );

  const spentByCategoryName = new Map<string, number>();
  for (const tx of monthTransactions) {
    if (tx.type !== 'expense') continue;
    spentByCategoryName.set(
      tx.categoryName,
      (spentByCategoryName.get(tx.categoryName) ?? 0) + tx.amount,
    );
  }

  const displayedCategories =
    viewScope === 'mine'
      ? myCategories
      : viewScope === 'partner'
        ? partnerCategories
        : [...myCategories, ...partnerCategories];

  // In Combined mode, aggregate same-name expense categories cleanly
  const expenseCards = (() => {
    const expenseCats = displayedCategories.filter((c) => c.type === 'expense');
    if (viewScope !== 'combined') {
      return expenseCats.map((c) => ({
        key: c.id,
        cat: c,
        name: c.name,
        color: c.color,
        budget: c.monthlyBudget,
        spent: spentByCategoryName.get(c.name) ?? 0,
        editable: c.ownerUid === myUid,
      }));
    }
    const grouped = new Map<
      string,
      { key: string; name: string; color: string; budget: number; spent: number; editable: boolean; cat?: Category }
    >();
    for (const c of expenseCats) {
      const existing = grouped.get(c.name);
      if (existing) {
        existing.budget += c.monthlyBudget;
      } else {
        grouped.set(c.name, {
          key: c.name,
          name: c.name,
          color: c.color,
          budget: c.monthlyBudget,
          spent: spentByCategoryName.get(c.name) ?? 0,
          editable: false,
        });
      }
    }
    return Array.from(grouped.values());
  })();

  const incomeCategories = myCategories.filter((c) => c.type === 'income');

  const openCreate = () => {
    setEditingCat(null);
    setName('');
    setType('expense');
    setColor(CATEGORY_COLOR_PALETTE[0]);
    setMonthlyBudget('300');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditingCat(cat);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color);
    setMonthlyBudget(String(cat.monthlyBudget));
    setModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const budgetVal = type === 'expense' ? Math.max(0, Number.parseFloat(monthlyBudget) || 0) : 0;
      if (editingCat) {
        await updateCategory(editingCat.id, {
          name: name.trim(),
          type,
          color,
          monthlyBudget: budgetVal,
        });
      } else {
        await addCategory({
          name: name.trim(),
          type,
          color,
          icon: 'wallet',
          monthlyBudget: budgetVal,
        });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const totalSpent = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const overallBudgetLimit =
    viewScope === 'mine'
      ? profile?.settings.monthlyBudget ?? 0
      : viewScope === 'partner'
        ? partnerProfile?.settings.monthlyBudget ?? 0
        : (profile?.settings.monthlyBudget ?? 0) + (partnerProfile?.settings.monthlyBudget ?? 0);

  const overallPct = overallBudgetLimit > 0 ? Math.min(100, (totalSpent / overallBudgetLimit) * 100) : 0;
  const overallOver = overallBudgetLimit > 0 && totalSpent > overallBudgetLimit;
  const overallWarn = overallBudgetLimit > 0 && !overallOver && overallPct >= 75;

  const handleSaveOverall = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, Number.parseFloat(overallInput) || 0);
    await updateSettings({ monthlyBudget: val });
    setEditingOverall(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Budgets &amp; Categories</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Customize your personal categories and monthly spending limits. Combined mode aggregates both partners.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Category
        </button>
      </div>

      {/* Overall Monthly Budget vs Actual Spending */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold">
              {viewScope === 'combined'
                ? 'Combined Monthly Budget vs. Actual'
                : viewScope === 'partner'
                  ? 'Partner Monthly Budget vs. Actual'
                  : 'Personal Monthly Budget vs. Actual'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatCurrency(totalSpent, currency)} spent of {formatCurrency(overallBudgetLimit, currency)} target
            </p>
          </div>
          {viewScope === 'mine' && !editingOverall && (
            <button
              type="button"
              onClick={() => {
                setOverallInput(String(profile?.settings.monthlyBudget ?? 3000));
                setEditingOverall(true);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Edit Monthly Target
            </button>
          )}
        </div>

        {editingOverall && viewScope === 'mine' && (
          <form onSubmit={handleSaveOverall} className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min="0"
              step="10"
              value={overallInput}
              onChange={(e) => setOverallInput(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm tabular-nums outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingOverall(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}

        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              overallOver ? 'bg-rose-500' : overallWarn ? 'bg-amber-500' : 'bg-gradient-to-r from-emerald-500 to-indigo-500'
            }`}
            style={{ width: `${overallPct}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs font-medium">
          <span
            className={
              overallOver
                ? 'text-rose-600 dark:text-rose-400'
                : overallWarn
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
            }
          >
            {overallOver
              ? `Over budget by ${formatCurrency(totalSpent - overallBudgetLimit, currency)}`
              : overallWarn
                ? `Approaching limit — ${formatCurrency(overallBudgetLimit - totalSpent, currency)} remaining`
                : `${formatCurrency(Math.max(0, overallBudgetLimit - totalSpent), currency)} remaining`}
          </span>
          <span className="text-slate-500 tabular-nums">{overallPct.toFixed(1)}% used</span>
        </div>
      </div>

      {/* Expense Budget Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {expenseCards.map((item) => {
          const pct = item.budget > 0 ? Math.min(100, (item.spent / item.budget) * 100) : 0;
          const over = item.budget > 0 && item.spent > item.budget;
          const warn = item.budget > 0 && !over && pct >= 75;

          return (
            <div
              key={item.key}
              className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 space-y-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <h3 className="truncate font-display text-sm font-bold">{item.name}</h3>
                </div>
                {item.editable && 'cat' in item && item.cat && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(item.cat!)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCategory(item.cat!.id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-baseline justify-between">
                <span className="font-display text-lg font-bold tabular-nums">
                  {formatCurrency(item.spent, currency)}
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  of {formatCurrency(item.budget, currency)}
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    over ? 'bg-rose-500' : warn ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] font-medium">
                <span
                  className={`inline-flex items-center gap-1 ${
                    over
                      ? 'text-rose-600 dark:text-rose-400'
                      : warn
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {over ? (
                    <>
                      <AlertTriangle className="h-3 w-3" />
                      Over by {formatCurrency(item.spent - item.budget, currency)}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      {formatCurrency(Math.max(0, item.budget - item.spent), currency)} left
                    </>
                  )}
                </span>
                <span className="text-slate-400">{pct.toFixed(0)}%</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Personal Income Categories */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 space-y-4">
        <h2 className="font-display text-base font-bold">Your Income Categories</h2>
        <div className="flex flex-wrap gap-2.5">
          {incomeCategories.map((cat) => (
            <div
              key={cat.id}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2 text-xs font-semibold"
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
              <span>{cat.name}</span>
              <button
                type="button"
                onClick={() => openEdit(cat)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <Edit3 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Add/Edit Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {editingCat ? 'Edit Category' : 'New Category'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                {(['expense', 'income'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`rounded-lg py-2 text-xs font-semibold capitalize cursor-pointer ${
                      type === t
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Subscriptions, Pet Care"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              {type === 'expense' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Monthly Budget Limit ({profile?.settings.currency ?? 'USD'})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={monthlyBudget}
                    onChange={(e) => setMonthlyBudget(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Color Tag
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {CATEGORY_COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`h-7 w-7 rounded-full cursor-pointer transition ${
                        color === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110' : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
