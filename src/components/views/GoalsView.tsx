import React, { useState } from 'react';
import { Calendar, Plus, Sparkles, Target, Trash2, Users, X } from 'lucide-react';
import { useDuoTrack } from '../../context/DuoTrackContext';
import { CATEGORY_COLOR_PALETTE } from '../../lib/constants';
import { formatCurrency, formatDateLabel } from '../../lib/formatters';
import type { SavingsGoal } from '../../types/finance';

export function GoalsView() {
  const {
    profile,
    partnerUid,
    partnerSummary,
    partnerProfile,
    isPaired,
    myGoals,
    allGoals,
    viewScope,
    addGoal,
    contributeToGoal,
    deleteGoal,
  } = useDuoTrack();

  const myUid = profile?.uid ?? '';
  const currency =
    viewScope === 'partner' && partnerProfile?.settings.currency
      ? partnerProfile.settings.currency
      : profile?.settings.currency ?? 'USD';

  const visibleGoals =
    viewScope === 'mine'
      ? myGoals
      : viewScope === 'partner'
        ? allGoals.filter((g) => g.ownerUid === partnerUid)
        : allGoals;

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [deadline, setDeadline] = useState('');
  const [scope, setScope] = useState<'personal' | 'shared'>(isPaired ? 'shared' : 'personal');
  const [color, setColor] = useState(CATEGORY_COLOR_PALETTE[0]);
  const [saving, setSaving] = useState(false);

  const [contributingGoal, setContributingGoal] = useState<SavingsGoal | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribNote, setContribNote] = useState('');

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number.parseFloat(targetAmount);
    const current = Math.max(0, Number.parseFloat(currentAmount) || 0);
    if (!title.trim() || !Number.isFinite(target) || target <= 0) return;

    setSaving(true);
    try {
      await addGoal({
        title: title.trim(),
        targetAmount: target,
        currentAmount: current,
        deadline,
        scope,
        color,
        contributions:
          current > 0
            ? [
                {
                  id: `c_${Date.now().toString(36)}`,
                  uid: myUid,
                  contributorName: profile?.displayName ?? 'Me',
                  amount: current,
                  date: new Date().toISOString().slice(0, 10),
                  note: 'Initial deposit',
                },
              ]
            : [],
      });
      setCreateOpen(false);
      setTitle('');
      setTargetAmount('');
      setCurrentAmount('0');
      setDeadline('');
    } finally {
      setSaving(false);
    }
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributingGoal) return;
    const amt = Number.parseFloat(contribAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    setSaving(true);
    try {
      await contributeToGoal(contributingGoal, amt, contribNote);
      setContributingGoal(null);
      setContribAmount('');
      setContribNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Savings Goals</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track personal milestones and shared couple goals like trips, emergency funds, or home deposits.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Goal
        </button>
      </div>

      {visibleGoals.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/50 py-14 text-center px-4">
          <Target className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
          <h2 className="mt-3 font-display text-base font-bold">No savings goals yet</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Create a personal goal or a shared Duo goal that both of you can contribute to in real time.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-4 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer"
          >
            Create First Goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleGoals.map((goal) => {
            const pct = goal.targetAmount > 0 ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100) : 0;
            const isMine = goal.ownerUid === myUid;
            const canContribute = isMine || (goal.scope === 'shared' && isPaired);
            const ownerName = isMine ? 'You' : partnerSummary?.displayName.split(' ')[0] ?? 'Partner';

            return (
              <div
                key={goal.id}
                className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 space-y-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: goal.color }}
                      />
                      <h3 className="font-display text-base font-bold">{goal.title}</h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          goal.scope === 'shared'
                            ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {goal.scope === 'shared' ? (
                          <>
                            <Users className="h-2.5 w-2.5" />
                            Shared Duo
                          </>
                        ) : (
                          `Personal (${ownerName})`
                        )}
                      </span>
                    </div>
                    {goal.deadline && (
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                        <Calendar className="h-3 w-3" />
                        Target: {formatDateLabel(goal.deadline)}
                      </p>
                    )}
                  </div>

                  {isMine && (
                    <button
                      type="button"
                      onClick={() => deleteGoal(goal.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                      title="Delete goal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div>
                  <div className="flex items-baseline justify-between mb-2">
                    <span className="font-display text-2xl font-bold tabular-nums">
                      {formatCurrency(goal.currentAmount, currency)}
                    </span>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      of {formatCurrency(goal.targetAmount, currency)} ({pct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: goal.color }}
                    />
                  </div>
                </div>

                {(goal.contributions?.length ?? 0) > 0 && (
                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Recent Contributions
                    </p>
                    {goal.contributions.slice(0, 3).map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-300 truncate">
                          {c.contributorName}
                          {c.note ? ` • ${c.note}` : ''}
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                          +{formatCurrency(c.amount, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {canContribute && (
                  <button
                    type="button"
                    onClick={() => setContributingGoal(goal)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                    Add Contribution
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Goal Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">New Savings Goal</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateGoal} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Goal Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Kyoto Trip, Emergency Fund"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Target Amount
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="5000"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Starting Saved
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Goal Scope
                  </label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as 'personal' | 'shared')}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold outline-none"
                  >
                    <option value="personal">Personal Goal</option>
                    <option value="shared">Shared Couple Goal</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Target Date (optional)
                  </label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Accent Color
                </label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLOR_PALETTE.slice(0, 7).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`h-7 w-7 rounded-full cursor-pointer ${
                        color === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900' : 'opacity-75'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer"
                >
                  {saving ? 'Creating...' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contribute Modal */}
      {contributingGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Contribute to {contributingGoal.title}</h3>
              <button
                type="button"
                onClick={() => setContributingGoal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleContribute} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Contribution Amount ({currency})
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  autoFocus
                  value={contribAmount}
                  onChange={(e) => setContribAmount(e.target.value)}
                  placeholder="250"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold tabular-nums outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={contribNote}
                  onChange={(e) => setContribNote(e.target.value)}
                  placeholder="e.g. Monthly transfer"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setContributingGoal(null)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer"
                >
                  {saving ? 'Adding...' : 'Add Deposit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
