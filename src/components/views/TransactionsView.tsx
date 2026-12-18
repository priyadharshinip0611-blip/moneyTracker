import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Edit3, Filter, Paperclip, Plus, Search, Trash2, X } from 'lucide-react';
import { useDuoTrack } from '../../context/DuoTrackContext';
import { exportTransactionsToCsv, filterTransactionsByMonth, filterTransactionsByScope } from '../../lib/analytics';
import { formatCurrency, formatDateLabel } from '../../lib/formatters';
import type { Transaction } from '../../types/finance';
import { AvatarBadge } from '../ui/AvatarBadge';

interface TransactionsViewProps {
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

type SortOrder = 'newest' | 'oldest' | 'amount-desc' | 'amount-asc';

export function TransactionsView({ onAddTransaction, onEditTransaction }: TransactionsViewProps) {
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
    deleteTransaction,
  } = useDuoTrack();

  const myUid = profile?.uid ?? '';
  const currency =
    viewScope === 'partner' && partnerProfile?.settings.currency
      ? partnerProfile.settings.currency
      : profile?.settings.currency ?? 'USD';

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState<'all' | 'mine' | 'partner'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sortBy, setSortBy] = useState<SortOrder>('newest');
  const [previewReceipt, setPreviewReceipt] = useState<{ url: string; title: string } | null>(null);

  const scoped = filterTransactionsByMonth(
    filterTransactionsByScope(allTransactions, viewScope, myUid, partnerUid),
    selectedMonth,
  );

  const categoryNames = useMemo(() => {
    const names = new Set<string>();
    for (const c of [...myCategories, ...partnerCategories]) names.add(c.name);
    for (const t of scoped) names.add(t.categoryName);
    return Array.from(names).sort();
  }, [myCategories, partnerCategories, scoped]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minAmt = minAmount ? Number.parseFloat(minAmount) : null;
    const maxAmt = maxAmount ? Number.parseFloat(maxAmount) : null;

    const list = scoped.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.categoryName !== categoryFilter) return false;
      if (memberFilter === 'mine' && tx.ownerUid !== myUid) return false;
      if (memberFilter === 'partner' && tx.ownerUid !== partnerUid) return false;
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;
      if (minAmt !== null && Number.isFinite(minAmt) && tx.amount < minAmt) return false;
      if (maxAmt !== null && Number.isFinite(maxAmt) && tx.amount > maxAmt) return false;
      if (q) {
        const hay = `${tx.title} ${tx.categoryName} ${tx.notes} ${tx.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') {
        return a.date === b.date ? a.createdAt - b.createdAt : a.date.localeCompare(b.date);
      }
      if (sortBy === 'amount-desc') return b.amount - a.amount;
      if (sortBy === 'amount-asc') return a.amount - b.amount;
      return a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date);
    });
  }, [
    scoped,
    typeFilter,
    categoryFilter,
    memberFilter,
    myUid,
    partnerUid,
    dateFrom,
    dateTo,
    minAmount,
    maxAmount,
    search,
    sortBy,
  ]);

  const resolveOwner = (uid: string) => {
    if (uid === myUid) {
      return { name: profile?.displayName ?? 'Me', color: profile?.avatarColor ?? 'emerald' };
    }
    return {
      name: partnerSummary?.displayName ?? 'Partner',
      color: partnerProfile?.avatarColor ?? partnerSummary?.avatarColor ?? 'rose',
    };
  };

  const handleExportCsv = () => {
    const csv = exportTransactionsToCsv(filtered, (uid) => resolveOwner(uid).name);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `duotrack-${viewScope}-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Transactions Ledger</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search, filter by category/date/amount/member, sort, or export your synced history.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onAddTransaction}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Filters & Sorting */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant or notes..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'income' | 'expense')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-medium outline-none"
            >
              <option value="all">All Types</option>
              <option value="expense">Expenses Only</option>
              <option value="income">Income Only</option>
            </select>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-medium outline-none"
          >
            <option value="all">All Categories</option>
            {categoryNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOrder)}
              aria-label="Sort transactions"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-medium outline-none"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="amount-desc">Sort: Highest Amount</option>
              <option value="amount-asc">Sort: Lowest Amount</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {isPaired && (
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value as 'all' | 'mine' | 'partner')}
              aria-label="Filter by member"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-medium outline-none"
            >
              <option value="all">All Members</option>
              <option value="mine">{profile?.displayName.split(' ')[0] || 'Me'} Only</option>
              <option value="partner">{partnerSummary?.displayName.split(' ')[0] || 'Partner'} Only</option>
            </select>
          )}
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
            title="From date"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs outline-none"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
            title="To date"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs outline-none"
          />
          <input
            type="number"
            min="0"
            step="1"
            value={minAmount}
            onChange={(e) => setMinAmount(e.target.value)}
            placeholder="Min amount"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs tabular-nums outline-none"
          />
          <input
            type="number"
            min="0"
            step="1"
            value={maxAmount}
            onChange={(e) => setMaxAmount(e.target.value)}
            placeholder="Max amount"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs tabular-nums outline-none"
          />
        </div>
      </div>

      {/* List */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 text-center px-4">
            <p className="text-sm font-medium text-slate-500">No matching transactions found.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filtered.map((tx) => {
              const owner = resolveOwner(tx.ownerUid);
              const isMine = tx.ownerUid === myUid;
              const canSeeNotes =
                isMine || (partnerProfile?.settings.shareNotesWithPartner ?? true);

              return (
                <div
                  key={tx.id}
                  className="p-4 sm:px-6 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <AvatarBadge name={owner.name} color={owner.color} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold">{tx.title}</p>
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: `${tx.categoryColor}20`,
                            color: tx.categoryColor,
                          }}
                        >
                          {tx.categoryName}
                        </span>
                        {tx.visibility === 'shared' && (
                          <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                            {tx.splitType === '50-50'
                              ? 'Split 50/50'
                              : tx.splitType === 'paid-for-partner'
                                ? 'For Partner'
                                : 'Shared'}
                          </span>
                        )}
                        {tx.receiptDataUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewReceipt({ url: tx.receiptDataUrl!, title: tx.title })}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
                          >
                            <Paperclip className="h-2.5 w-2.5" />
                            Receipt
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatDateLabel(tx.date)} • {tx.paymentMethod} • {owner.name}
                        {canSeeNotes && tx.notes ? ` — “${tx.notes}”` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <p
                      className={`font-display text-sm sm:text-base font-bold tabular-nums ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </p>
                    {isMine && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          title="Edit"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTransaction(tx.id)}
                          title="Delete"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Receipt Preview Modal */}
      {previewReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold truncate">Receipt: {previewReceipt.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewReceipt(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={previewReceipt.url}
              alt={previewReceipt.title}
              className="max-h-[70vh] w-full rounded-2xl object-contain bg-slate-100 dark:bg-slate-800"
            />
          </div>
        </div>
      )}
    </div>
  );
}
