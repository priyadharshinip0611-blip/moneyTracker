import {
  ArrowDownRight,
  ArrowUpRight,
  HeartHandshake,
  PiggyBank,
  Sparkles,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useDuoTrack } from '../../context/DuoTrackContext';
import {
  computeCategoryBreakdown,
  computeCoupleSplitBalance,
  computeMonthlyTrend,
  computeSummaryStats,
  filterTransactionsByMonth,
  filterTransactionsByScope,
} from '../../lib/analytics';
import { formatCurrency, formatDateLabel, formatMonthLabel } from '../../lib/formatters';
import type { Transaction } from '../../types/finance';
import { AvatarBadge } from '../ui/AvatarBadge';

interface DashboardViewProps {
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

export function DashboardView({ onAddTransaction, onEditTransaction }: DashboardViewProps) {
  const {
    profile,
    partnerUid,
    partnerSummary,
    partnerProfile,
    isPaired,
    myTransactions,
    allTransactions,
    myCategories,
    partnerCategories,
    allGoals,
    myGoals,
    viewScope,
    selectedMonth,
    setActiveTab,
  } = useDuoTrack();

  const myUid = profile?.uid ?? '';
  const currency =
    viewScope === 'partner' && partnerProfile?.settings.currency
      ? partnerProfile.settings.currency
      : profile?.settings.currency ?? 'USD';

  const scopedAll = filterTransactionsByScope(allTransactions, viewScope, myUid, partnerUid);
  const monthScoped = filterTransactionsByMonth(scopedAll, selectedMonth);
  const stats = computeSummaryStats(monthScoped);

  const activeCategories =
    viewScope === 'mine'
      ? myCategories
      : viewScope === 'partner'
        ? partnerCategories
        : [...myCategories, ...partnerCategories];

  const categoryBreakdown = computeCategoryBreakdown(monthScoped, activeCategories);
  const trendData = computeMonthlyTrend(
    scopedAll,
    myUid,
    partnerUid,
    6,
    selectedMonth === 'all' ? undefined : selectedMonth,
  );

  const monthlyBudgetLimit =
    viewScope === 'mine'
      ? profile?.settings.monthlyBudget ?? 0
      : viewScope === 'partner'
        ? partnerProfile?.settings.monthlyBudget ?? 0
        : (profile?.settings.monthlyBudget ?? 0) + (partnerProfile?.settings.monthlyBudget ?? 0);

  const budgetUsagePct =
    monthlyBudgetLimit > 0 ? Math.min(100, (stats.expenses / monthlyBudgetLimit) * 100) : 0;

  const splitBalance = computeCoupleSplitBalance(allTransactions, myUid, partnerUid);

  const visibleGoals =
    viewScope === 'mine'
      ? myGoals
      : viewScope === 'partner'
        ? allGoals.filter((g) => g.ownerUid === partnerUid)
        : allGoals;

  const sharedGoals = allGoals.filter((g) => g.scope === 'shared');

  const myMonthExpenses = monthScoped
    .filter((t) => t.type === 'expense' && t.ownerUid === myUid)
    .reduce((sum, t) => sum + t.amount, 0);
  const partnerMonthExpenses = monthScoped
    .filter((t) => t.type === 'expense' && partnerUid && t.ownerUid === partnerUid)
    .reduce((sum, t) => sum + t.amount, 0);
  const totalComparedExpenses = myMonthExpenses + partnerMonthExpenses;

  const scopeHeading =
    viewScope === 'mine'
      ? `${profile?.displayName.split(' ')[0] || 'My'} Dashboard`
      : viewScope === 'partner'
        ? `${partnerSummary?.displayName.split(' ')[0] || 'Partner'}’s Dashboard`
        : 'Combined Duo Dashboard';

  const resolveOwner = (uid: string) => {
    if (uid === myUid) {
      return { name: profile?.displayName ?? 'Me', color: profile?.avatarColor ?? 'emerald' };
    }
    return {
      name: partnerSummary?.displayName ?? 'Partner',
      color: partnerProfile?.avatarColor ?? partnerSummary?.avatarColor ?? 'rose',
    };
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
            {selectedMonth === 'all' ? 'All-Time Overview' : formatMonthLabel(selectedMonth)}
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {scopeHeading}
          </h1>
        </div>

        {!isPaired && (
          <button
            type="button"
            onClick={() => setActiveTab('partner')}
            className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 px-4 py-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/70 transition cursor-pointer self-start sm:self-auto"
          >
            <UserPlus className="h-4 w-4" />
            Connect Partner With Invite Code
          </button>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Income</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums">
            {formatCurrency(stats.income, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {monthScoped.filter((t) => t.type === 'income').length} inflow entries
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Expenses</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <ArrowDownRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums">
            {formatCurrency(stats.expenses, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatCurrency(stats.sharedExpenses, currency)} couple-shared
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Net Cashflow</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`mt-3 font-display text-2xl font-bold tabular-nums ${
              stats.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {stats.net >= 0 ? '+' : ''}
            {formatCurrency(stats.net, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Income minus expenses
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Savings Rate</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums">
            {stats.savingsRate.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {visibleGoals.length} active savings {visibleGoals.length === 1 ? 'goal' : 'goals'}
          </p>
        </div>
      </div>

      {/* Budget Progress + Couple Split Settlement */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">Monthly Budget Pulse</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {monthlyBudgetLimit > 0
                  ? `${formatCurrency(stats.expenses, currency)} spent of ${formatCurrency(monthlyBudgetLimit, currency)} target`
                  : 'Set a monthly budget target in Settings'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('budgets')}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Manage Budgets →
            </button>
          </div>
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                budgetUsagePct >= 100
                  ? 'bg-rose-500'
                  : budgetUsagePct >= 75
                    ? 'bg-amber-500'
                    : 'bg-gradient-to-r from-emerald-500 to-indigo-500'
              }`}
              style={{ width: `${budgetUsagePct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[11px] font-medium text-slate-500">
            <span>{budgetUsagePct.toFixed(0)}% used</span>
            <span>
              {monthlyBudgetLimit > stats.expenses
                ? `${formatCurrency(monthlyBudgetLimit - stats.expenses, currency)} remaining`
                : `${formatCurrency(stats.expenses - monthlyBudgetLimit, currency)} over target`}
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Duo Settlement</h2>
            <HeartHandshake className="h-4 w-4 text-indigo-500" />
          </div>
          {!isPaired ? (
            <div className="mt-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Connect with your partner to automatically track 50/50 splits and shared expenses.
              </p>
            </div>
          ) : splitBalance.owedBy === 'settled' ? (
            <div className="mt-3">
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                All settled up!
              </p>
              <p className="mt-0.5 text-xs text-slate-500">No pending split balance between you two.</p>
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-sm font-semibold">
                {splitBalance.owedBy === 'partner'
                  ? `${partnerSummary?.displayName.split(' ')[0]} owes you`
                  : `You owe ${partnerSummary?.displayName.split(' ')[0]}`}
              </p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                {formatCurrency(splitBalance.netOwedAmount, currency)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Combined-Only: Individual Spending Comparison & Shared Savings Goals */}
      {viewScope === 'combined' && isPaired && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Individual Spending Comparison</h2>
              <span className="text-xs text-slate-500">
                {selectedMonth === 'all' ? 'All Time' : formatMonthLabel(selectedMonth)}
              </span>
            </div>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span>{profile?.displayName.split(' ')[0] || 'Me'}</span>
                  <span className="tabular-nums">{formatCurrency(myMonthExpenses, currency)}</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{
                      width: `${totalComparedExpenses > 0 ? (myMonthExpenses / totalComparedExpenses) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span>{partnerSummary?.displayName.split(' ')[0] || 'Partner'}</span>
                  <span className="tabular-nums">{formatCurrency(partnerMonthExpenses, currency)}</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-rose-500"
                    style={{
                      width: `${totalComparedExpenses > 0 ? (partnerMonthExpenses / totalComparedExpenses) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Shared Savings Goals</h2>
              <button
                type="button"
                onClick={() => setActiveTab('goals')}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                View Goals →
              </button>
            </div>
            {sharedGoals.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No shared couple goals yet. Create one in the Goals tab!
              </p>
            ) : (
              <div className="space-y-2.5">
                {sharedGoals.slice(0, 3).map((g) => {
                  const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
                  return (
                    <div key={g.id} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="truncate">{g.title}</span>
                        <span className="tabular-nums text-slate-500">
                          {formatCurrency(g.currentAmount, currency)} / {formatCurrency(g.targetAmount, currency)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: g.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* 6-Month Cashflow Chart */}
        <div className="lg:col-span-3 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold">6-Month Cashflow</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Income vs. Expenses trend</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Deep Analytics →
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value, currency)}
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid rgba(148,163,184,0.2)',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown Donut */}
        <div className="lg:col-span-2 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 sm:p-6 flex flex-col">
          <h2 className="font-display text-base font-bold">Top Spending Categories</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            {categoryBreakdown.length > 0 ? 'Breakdown for selected period' : 'No expenses recorded yet'}
          </p>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <PiggyBank className="h-9 w-9 text-slate-300 dark:text-slate-700" />
              <p className="mt-2 text-xs text-slate-500">Add an expense to see category insights.</p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-3">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown.slice(0, 6)}
                      dataKey="amount"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {categoryBreakdown.slice(0, 6).map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => formatCurrency(value, currency)}
                      contentStyle={{
                        borderRadius: '12px',
                        backgroundColor: '#0f172a',
                        color: '#f8fafc',
                        border: 'none',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {categoryBreakdown.slice(0, 4).map((cat) => (
                  <div key={cat.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                      <span className="truncate font-medium">{cat.name}</span>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(cat.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-base font-bold">Recent Activity</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest synced entries ({myTransactions.length} personal total)
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onAddTransaction}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              + Quick Add
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              View All →
            </button>
          </div>
        </div>

        {monthScoped.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-10 text-center">
            <p className="text-sm font-medium text-slate-500">No transactions in this period yet.</p>
            <button
              type="button"
              onClick={onAddTransaction}
              className="mt-3 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer"
            >
              Record Your First Transaction
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {monthScoped.slice(0, 7).map((tx) => {
              const owner = resolveOwner(tx.ownerUid);
              const isMine = tx.ownerUid === myUid;
              return (
                <div
                  key={tx.id}
                  onClick={() => {
                    if (isMine) onEditTransaction(tx);
                  }}
                  className={`py-3 flex items-center justify-between gap-3 ${
                    isMine ? 'cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-xl px-2 -mx-2 transition' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarBadge name={owner.name} color={owner.color} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold">{tx.title}</p>
                        {tx.visibility === 'shared' && (
                          <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                            Shared
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tx.categoryName} • {formatDateLabel(tx.date)} • {owner.name.split(' ')[0]}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`font-display text-sm font-bold tabular-nums shrink-0 ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount, currency)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
