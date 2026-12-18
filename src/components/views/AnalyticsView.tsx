import { useMemo, useState } from 'react';
import { format, parseISO, startOfWeek } from 'date-fns';
import { Download } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useDuoTrack } from '../../context/DuoTrackContext';
import {
  computeCategoryBreakdown,
  computeMonthlyTrend,
  computeSummaryStats,
  exportTransactionsToCsv,
  filterTransactionsByMonth,
  filterTransactionsByScope,
} from '../../lib/analytics';
import { formatCurrency } from '../../lib/formatters';

type Granularity = 'daily' | 'weekly' | 'monthly' | 'yearly';

export function AnalyticsView() {
  const {
    profile,
    partnerUid,
    partnerSummary,
    partnerProfile,
    isPaired,
    allTransactions,
    myCategories,
    partnerCategories,
    viewScope,
    selectedMonth,
  } = useDuoTrack();

  const myUid = profile?.uid ?? '';
  const currency =
    viewScope === 'partner' && partnerProfile?.settings.currency
      ? partnerProfile.settings.currency
      : profile?.settings.currency ?? 'USD';

  const [granularity, setGranularity] = useState<Granularity>('daily');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const scopedAll = filterTransactionsByScope(allTransactions, viewScope, myUid, partnerUid);
  const monthScoped = useMemo(() => {
    const base = dateFrom || dateTo ? scopedAll : filterTransactionsByMonth(scopedAll, selectedMonth);
    return base.filter((tx) => {
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;
      return true;
    });
  }, [scopedAll, selectedMonth, dateFrom, dateTo]);

  const stats = computeSummaryStats(monthScoped);

  const activeCategories =
    viewScope === 'mine'
      ? myCategories
      : viewScope === 'partner'
        ? partnerCategories
        : [...myCategories, ...partnerCategories];

  const categories = computeCategoryBreakdown(monthScoped, activeCategories);
  const highestCategory = categories[0] ?? null;

  const monthlyBudgetLimit =
    viewScope === 'mine'
      ? profile?.settings.monthlyBudget ?? 0
      : viewScope === 'partner'
        ? partnerProfile?.settings.monthlyBudget ?? 0
        : (profile?.settings.monthlyBudget ?? 0) + (partnerProfile?.settings.monthlyBudget ?? 0);

  const budgetUtilization = monthlyBudgetLimit > 0 ? (stats.expenses / monthlyBudgetLimit) * 100 : 0;

  const trend = computeMonthlyTrend(
    allTransactions,
    myUid,
    partnerUid,
    6,
    selectedMonth === 'all' ? undefined : selectedMonth,
  );
  const scopedTrend = computeMonthlyTrend(
    scopedAll,
    myUid,
    partnerUid,
    6,
    selectedMonth === 'all' ? undefined : selectedMonth,
  );

  const granularitySeries = useMemo(() => {
    const buckets = new Map<string, { label: string; expenses: number; sortKey: string }>();
    for (const tx of monthScoped) {
      if (tx.type !== 'expense' || !tx.date) continue;
      let key = tx.date;
      let label = tx.date.slice(5);
      if (granularity === 'weekly') {
        const wk = format(startOfWeek(parseISO(tx.date), { weekStartsOn: 1 }), 'yyyy-MM-dd');
        key = wk;
        label = `Wk ${wk.slice(5)}`;
      } else if (granularity === 'monthly') {
        key = tx.date.slice(0, 7);
        label = key;
      } else if (granularity === 'yearly') {
        key = tx.date.slice(0, 4);
        label = key;
      }
      const existing = buckets.get(key);
      if (existing) {
        existing.expenses += tx.amount;
      } else {
        buckets.set(key, { label, expenses: tx.amount, sortKey: key });
      }
    }
    return Array.from(buckets.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-14);
  }, [monthScoped, granularity]);

  const myName = profile?.displayName.split(' ')[0] ?? 'Me';
  const partnerName = partnerSummary?.displayName.split(' ')[0] ?? 'Partner';

  const downloadCsv = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportTransactions = () => {
    const csv = exportTransactionsToCsv(monthScoped, (uid) => (uid === myUid ? myName : partnerName));
    downloadCsv(`duotrack-transactions-${viewScope}-${selectedMonth}.csv`, csv);
  };

  const handleExportMonthlyReport = () => {
    const header = 'Category,Spent,Budget,PercentOfSpend\n';
    const rows = categories
      .map(
        (c) =>
          `"${c.name.replace(/"/g, '""')}",${c.amount.toFixed(2)},${c.budget.toFixed(2)},${c.percentOfSpend.toFixed(1)}%`,
      )
      .join('\n');
    const summary = `\n\nSummary\nIncome,${stats.income.toFixed(2)}\nExpenses,${stats.expenses.toFixed(2)}\nNet,${stats.net.toFixed(2)}\nBudgetUtilization,${budgetUtilization.toFixed(1)}%\n`;
    downloadCsv(`duotrack-monthly-report-${viewScope}-${selectedMonth}.csv`, header + rows + summary);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Analytics &amp; Reports</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Daily, weekly, monthly, and yearly insights with date-range filtering and CSV exports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportTransactions}
            disabled={monthScoped.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Transactions CSV
          </button>
          <button
            type="button"
            onClick={handleExportMonthlyReport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Monthly Report CSV
          </button>
        </div>
      </div>

      {/* Date Range Filter Bar */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-slate-500">Custom Date Range:</span>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="Analytics start date"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 text-xs outline-none"
        />
        <span className="text-xs text-slate-400">to</span>
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="Analytics end date"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 text-xs outline-none"
        />
        {(dateFrom || dateTo) && (
          <button
            type="button"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
            }}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
          >
            Reset Range
          </button>
        )}
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
          <p className="text-xs font-semibold text-slate-500">Highest Spending Category</p>
          <p className="mt-2 font-display text-xl font-bold truncate">
            {highestCategory ? highestCategory.name : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {highestCategory ? formatCurrency(highestCategory.amount, currency) : 'No expenses'}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
          <p className="text-xs font-semibold text-slate-500">Budget Utilization</p>
          <p className="mt-2 font-display text-xl font-bold tabular-nums">
            {budgetUtilization.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            of {formatCurrency(monthlyBudgetLimit, currency)} target
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
          <p className="text-xs font-semibold text-slate-500">Personal vs. Shared Spend</p>
          <p className="mt-2 font-display text-xl font-bold tabular-nums">
            {formatCurrency(stats.personalExpenses, currency)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {formatCurrency(stats.sharedExpenses, currency)} shared
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5">
          <p className="text-xs font-semibold text-slate-500">Net Savings Rate</p>
          <p className="mt-2 font-display text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.savingsRate.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {stats.transactionCount} transactions
          </p>
        </div>
      </div>

      {/* Granularity Expense Chart (Daily / Weekly / Monthly / Yearly) */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-bold capitalize">{granularity} Expenses</h2>
            <p className="text-xs text-slate-500">Switch between daily, weekly, monthly, and yearly views</p>
          </div>
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                  granularity === g
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={granularitySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={52} />
              <Tooltip
                formatter={(v: number) => formatCurrency(v, currency)}
                contentStyle={{ borderRadius: '14px', backgroundColor: '#0f172a', color: '#fff', border: 'none' }}
              />
              <Bar dataKey="expenses" name="Expenses" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6">
          <h2 className="font-display text-base font-bold">Income vs. Expenses (6 Months)</h2>
          <p className="text-xs text-slate-500 mb-4">Monthly cashflow trend</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={scopedTrend}>
                <defs>
                  <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v, currency)}
                  contentStyle={{ borderRadius: '14px', backgroundColor: '#0f172a', color: '#fff', border: 'none' }}
                />
                <Legend />
                <Area type="monotone" dataKey="income" name="Income" stroke="#10b981" fill="url(#incGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#6366f1" fill="url(#expGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6">
          <h2 className="font-display text-base font-bold">
            {isPaired ? `${myName} vs. ${partnerName} Spending` : 'Monthly Expense Comparison'}
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            {isPaired ? 'Side-by-side monthly spending breakdown' : 'Connect a partner to unlock side-by-side stats'}
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v, currency)}
                  contentStyle={{ borderRadius: '14px', backgroundColor: '#0f172a', color: '#fff', border: 'none' }}
                />
                <Legend />
                <Bar dataKey="myExpenses" name={myName} fill="#10b981" radius={[6, 6, 0, 0]} />
                {isPaired && <Bar dataKey="partnerExpenses" name={partnerName} fill="#f43f5e" radius={[6, 6, 0, 0]} />}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Table */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6">
        <h2 className="font-display text-base font-bold mb-4">Category Distribution</h2>
        {categories.length === 0 ? (
          <p className="text-xs text-slate-500">No expense data in this period.</p>
        ) : (
          <div className="space-y-3">
            {categories.map((cat) => (
              <div key={cat.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                    <span className="font-semibold">{cat.name}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-slate-500">{cat.percentOfSpend.toFixed(1)}%</span>
                    <span className="font-bold">{formatCurrency(cat.amount, currency)}</span>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(100, cat.percentOfSpend)}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
