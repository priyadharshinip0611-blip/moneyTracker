import React, { useMemo } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  HeartHandshake,
  LayoutDashboard,
  PieChart,
  Plus,
  Settings,
  Target,
  Users,
  Wallet,
} from 'lucide-react';
import { useDuoTrack } from '../../context/DuoTrackContext';
import { formatMonthLabel } from '../../lib/formatters';
import type { AppTab, ViewScope } from '../../types/finance';
import { AvatarBadge } from '../ui/AvatarBadge';

interface AppShellProps {
  children: React.ReactNode;
  onAddTransaction: () => void;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Budgets', icon: PieChart },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'partner', label: 'Partner', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children, onAddTransaction }: AppShellProps) {
  const {
    backendMode,
    profile,
    partnerSummary,
    isPaired,
    activeTab,
    setActiveTab,
    viewScope,
    setViewScope,
    selectedMonth,
    setSelectedMonth,
    allTransactions,
  } = useDuoTrack();

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    const now = new Date();
    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    for (const tx of allTransactions) {
      if (tx.date?.length >= 7) set.add(tx.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [allTransactions]);

  const scopeOptions: { id: ViewScope; label: string; disabled?: boolean }[] = [
    { id: 'mine', label: profile?.displayName.split(' ')[0] || 'Mine' },
    { id: 'partner', label: partnerSummary?.displayName.split(' ')[0] || 'Partner', disabled: !isPaired },
    { id: 'combined', label: 'Combined Duo', disabled: !isPaired },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900/70 backdrop-blur-xl">
        <div className="p-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-indigo-600 text-white shadow-md shadow-emerald-500/20">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-lg font-bold tracking-tight leading-none">DuoTrack</p>
              <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                {backendMode === 'firebase' ? 'Live Cloud Sync' : 'Local Sandbox'}
              </p>
            </div>
          </div>
        </div>

        {/* Couple Status Pill */}
        <div className="px-4 mb-4">
          <button
            type="button"
            onClick={() => setActiveTab('partner')}
            className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3 flex items-center justify-between hover:border-emerald-500/40 transition cursor-pointer text-left"
          >
            <div className="flex items-center -space-x-2">
              <AvatarBadge
                name={profile?.displayName ?? 'Me'}
                color={profile?.avatarColor}
                size="sm"
                online
              />
              {isPaired && partnerSummary ? (
                <AvatarBadge
                  name={partnerSummary.displayName}
                  color={partnerSummary.avatarColor}
                  size="sm"
                  online
                />
              ) : (
                <div className="h-8 w-8 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center text-xs text-slate-400 bg-white dark:bg-slate-900">
                  +
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 ml-3">
              <p className="truncate text-xs font-semibold">
                {isPaired && partnerSummary ? `With ${partnerSummary.displayName}` : 'Pair Partner'}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {isPaired ? 'Synced in real time' : 'Enter invite code'}
              </p>
            </div>
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <item.icon className={`h-4 w-4 ${active ? 'text-emerald-600 dark:text-emerald-400' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <AvatarBadge
              name={profile?.displayName ?? 'User'}
              color={profile?.avatarColor}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{profile?.displayName}</p>
              <p className="truncate text-[11px] text-slate-400">{profile?.email}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-20 lg:pb-8">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#090d16]/80 backdrop-blur-xl px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            {/* Mobile Brand */}
            <div className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-indigo-600 text-white">
                <Wallet className="h-4 w-4" />
              </div>
              <span className="font-display text-base font-bold">DuoTrack</span>
            </div>

            {/* Scope Switcher (Mine / Partner / Combined Duo) */}
            <div className="order-3 sm:order-1 w-full sm:w-auto flex items-center rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
              {scopeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => setViewScope(opt.id)}
                  title={opt.disabled ? 'Connect your partner in the Partner tab first' : undefined}
                  className={`flex-1 sm:flex-initial rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    viewScope === opt.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Right Controls */}
            <div className="order-2 flex items-center gap-2.5 ml-auto">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Filter month"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-emerald-500"
              >
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
                <option value="all">All Time</option>
              </select>

              <button
                type="button"
                onClick={onAddTransaction}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:opacity-95 transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Add Record</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl px-2 py-1.5 flex items-center justify-around">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-medium cursor-pointer ${
                active ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-500'
              }`}
            >
              <item.icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'partner' ? 'settings' : 'partner')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-medium cursor-pointer ${
            activeTab === 'partner' || activeTab === 'settings'
              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
              : 'text-slate-500'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>{activeTab === 'partner' ? 'Settings' : 'More'}</span>
        </button>
      </nav>
    </div>
  );
}
