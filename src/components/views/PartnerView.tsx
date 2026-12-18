import React, { useState } from 'react';
import {
  Check,
  Copy,
  HeartHandshake,
  KeyRound,
  Link2Off,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useDuoTrack } from '../../context/DuoTrackContext';
import { computeCoupleSplitBalance } from '../../lib/analytics';
import { formatCurrency, formatDateLabel } from '../../lib/formatters';
import type { InviteDoc } from '../../types/finance';
import { AvatarBadge } from '../ui/AvatarBadge';

export function PartnerView() {
  const {
    profile,
    couple,
    partnerUid,
    partnerSummary,
    partnerProfile,
    isPaired,
    allTransactions,
    createInviteCode,
    redeemInviteCode,
    disconnectPartner,
    updateTransaction,
    setViewScope,
    setActiveTab,
  } = useDuoTrack();

  const [generatedInvite, setGeneratedInvite] = useState<InviteDoc | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [loadingInvite, setLoadingInvite] = useState(false);
  const [joining, setJoining] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const currency = profile?.settings.currency ?? 'USD';

  const activePendingCode =
    !isPaired && couple?.status === 'pending' && couple.inviteCode
      ? couple.inviteCode
      : generatedInvite?.code ?? null;

  const handleGenerateCode = async () => {
    setError('');
    setSuccessMsg('');
    setLoadingInvite(true);
    try {
      const inv = await createInviteCode();
      setGeneratedInvite(inv);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate invite code.');
    } finally {
      setLoadingInvite(false);
    }
  };

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copy failed — please copy the code manually.');
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setJoining(true);
    try {
      await redeemInviteCode(joinCode);
      setJoinCode('');
      setSuccessMsg('Accounts linked! Your partner’s finances are now syncing in real time.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect with that invitation code.');
    } finally {
      setJoining(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setError('');
    try {
      await disconnectPartner();
      setConfirmDisconnect(false);
      setGeneratedInvite(null);
      setSuccessMsg('Disconnected from partner space. Your personal records remain intact.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect.');
    } finally {
      setDisconnecting(false);
    }
  };

  const splitBalance = computeCoupleSplitBalance(
    allTransactions,
    profile?.uid ?? '',
    partnerUid,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Partner Connection</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Connect two independent accounts via a private invitation code to view combined budgets, expenses, and goals in real time.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {successMsg}
        </div>
      )}

      {isPaired && partnerSummary ? (
        <div className="space-y-6">
          {/* Active Couple Banner */}
          <div className="rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 via-white to-indigo-500/10 dark:from-emerald-500/10 dark:via-slate-900 dark:to-indigo-500/10 p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="flex items-center -space-x-3">
                  <AvatarBadge
                    name={profile?.displayName ?? 'Me'}
                    color={profile?.avatarColor}
                    size="lg"
                    online
                  />
                  <AvatarBadge
                    name={partnerSummary.displayName}
                    color={partnerProfile?.avatarColor ?? partnerSummary.avatarColor}
                    size="lg"
                    online
                  />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <Sparkles className="h-3 w-3" />
                    Connected Duo Space
                  </div>
                  <h2 className="mt-1.5 font-display text-xl font-bold">
                    {profile?.displayName} &amp; {partnerSummary.displayName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Linked on {formatDateLabel(new Date(couple?.updatedAt ?? Date.now()).toISOString().slice(0, 10))} • Real-time sync active
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setViewScope('combined');
                    setActiveTab('dashboard');
                  }}
                  className="rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:opacity-95 cursor-pointer"
                >
                  Open Combined Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewScope('partner');
                    setActiveTab('dashboard');
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  View {partnerSummary.displayName.split(' ')[0]}’s Space
                </button>
              </div>
            </div>
          </div>

          {/* Partner Info + Split Balance */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">Partner Profile</h3>
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Name</span>
                  <span className="font-semibold">{partnerProfile?.displayName ?? partnerSummary.displayName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Email</span>
                  <span className="font-medium">{partnerSummary.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Preferred Currency</span>
                  <span className="font-semibold">{partnerProfile?.settings.currency ?? partnerSummary.currency}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Monthly Budget</span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(
                      partnerProfile?.settings.monthlyBudget ?? 0,
                      partnerProfile?.settings.currency ?? currency,
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">Shared Expense Split Balance</h3>
                <HeartHandshake className="h-4 w-4 text-indigo-500" />
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4">
                {splitBalance.owedBy === 'settled' ? (
                  <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                    You and {partnerSummary.displayName.split(' ')[0]} are all settled up!
                  </p>
                ) : splitBalance.owedBy === 'partner' ? (
                  <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                    {partnerSummary.displayName.split(' ')[0]} owes you{' '}
                    <span className="tabular-nums">{formatCurrency(splitBalance.netOwedAmount, currency)}</span>
                  </p>
                ) : (
                  <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                    You owe {partnerSummary.displayName.split(' ')[0]}{' '}
                    <span className="tabular-nums">{formatCurrency(splitBalance.netOwedAmount, currency)}</span>
                  </p>
                )}
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Calculated automatically from transactions tagged “Split 50/50” or “Paid 100% for Partner”.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                  <p className="text-slate-500">You paid (unsettled)</p>
                  <p className="mt-1 font-bold text-sm tabular-nums">
                    {formatCurrency(splitBalance.myPaidForUs, currency)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
                  <p className="text-slate-500">{partnerSummary.displayName.split(' ')[0]} paid (unsettled)</p>
                  <p className="mt-1 font-bold text-sm tabular-nums">
                    {formatCurrency(splitBalance.partnerPaidForUs, currency)}
                  </p>
                </div>
              </div>
              {splitBalance.owedBy !== 'settled' && (
                <button
                  type="button"
                  onClick={async () => {
                    const myUnsettled = allTransactions.filter(
                      (t) => t.ownerUid === profile?.uid && t.splitType !== 'none' && !t.settled,
                    );
                    await Promise.all(myUnsettled.map((t) => updateTransaction(t.id, { settled: true })));
                    setSuccessMsg('Your unsettled split expenses have been marked as settled.');
                  }}
                  className="w-full rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                >
                  Mark My Split Expenses Settled
                </button>
              )}
            </div>
          </div>

          {/* Disconnect Option */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold">Disconnect Partner Space</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Both of you keep all your personal transactions, budgets, and categories. Partner access stops immediately.
              </p>
            </div>
            {confirmDisconnect ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDisconnect(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={disconnecting}
                  onClick={handleDisconnect}
                  className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  {disconnecting ? 'Disconnecting...' : 'Confirm Disconnect'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDisconnect(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer shrink-0"
              >
                <Link2Off className="h-3.5 w-3.5" />
                Disconnect
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Generate Private Invite Code */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 sm:p-7 space-y-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold">Invite Your Partner</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Generate a private one-time code and share it with your partner.
                </p>
              </div>
            </div>

            {activePendingCode ? (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 text-center space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Your Private Invitation Code
                </p>
                <p className="font-mono text-3xl font-extrabold tracking-[0.2em] text-slate-900 dark:text-white">
                  {activePendingCode}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Valid for 48 hours • Single use • Waiting for your partner to join
                </p>
                <div className="flex justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(activePendingCode)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy Code'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No active invitation code yet. Create one to invite your girlfriend to your DuoTrack space.
                </p>
                <button
                  type="button"
                  disabled={loadingInvite}
                  onClick={handleGenerateCode}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:opacity-95 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingInvite ? 'animate-spin' : ''}`} />
                  {loadingInvite ? 'Generating...' : 'Generate Invitation Code'}
                </button>
              </div>
            )}
          </div>

          {/* Card 2: Redeem Partner's Code */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 sm:p-7 space-y-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold">Have a Code? Join Partner</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter the invitation code your partner generated on their account.
                </p>
              </div>
            </div>

            <form onSubmit={handleJoin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Invitation Code
                </label>
                <input
                  type="text"
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="DUO-7K9M"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-4 py-3 font-mono text-base font-bold tracking-widest uppercase outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={joining || !joinCode.trim()}
                className="w-full rounded-xl bg-indigo-600 py-3 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {joining ? 'Connecting Accounts...' : 'Connect With Partner'}
              </button>
            </form>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Once connected, both partners retain full ownership of their own records while gaining real-time read
              visibility into each other’s budgets, transactions, and shared goals.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
