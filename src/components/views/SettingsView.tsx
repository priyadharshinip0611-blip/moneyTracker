import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Monitor, Moon, Palette, Shield, Sun } from 'lucide-react';
import { useDuoTrack } from '../../context/DuoTrackContext';
import { AVATAR_COLORS, CURRENCIES } from '../../lib/constants';
import { clearStoredFirebaseConfig } from '../../lib/firebase';
import type { AvatarColor, CurrencyCode, ThemePreference } from '../../types/finance';
import { AvatarBadge } from '../ui/AvatarBadge';

export function SettingsView() {
  const { profile, backendMode, updateProfile, updateSettings, signOut } = useDuoTrack();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [avatarColor, setAvatarColor] = useState<AvatarColor>(profile?.avatarColor ?? 'emerald');
  const [currency, setCurrency] = useState<CurrencyCode>(profile?.settings.currency ?? 'USD');
  const [monthlyBudget, setMonthlyBudget] = useState(String(profile?.settings.monthlyBudget ?? 3000));
  const [budgetCycleDay, setBudgetCycleDay] = useState(String(profile?.settings.budgetCycleDay ?? 1));
  const [theme, setTheme] = useState<ThemePreference>(profile?.settings.theme ?? 'system');
  const [density, setDensity] = useState<'comfortable' | 'compact'>(
    profile?.settings.density ?? 'comfortable',
  );
  const [shareNotes, setShareNotes] = useState(profile?.settings.shareNotesWithPartner ?? true);
  const [budgetAlerts, setBudgetAlerts] = useState(profile?.settings.budgetAlerts ?? true);
  const [partnerActivityAlerts, setPartnerActivityAlerts] = useState(
    profile?.settings.partnerActivityAlerts ?? true,
  );
  const [defaultVisibility, setDefaultVisibility] = useState<'personal' | 'shared'>(
    profile?.settings.defaultVisibility ?? 'personal',
  );

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setAvatarColor(profile.avatarColor);
    setCurrency(profile.settings.currency);
    setMonthlyBudget(String(profile.settings.monthlyBudget));
    setBudgetCycleDay(String(profile.settings.budgetCycleDay));
    setTheme(profile.settings.theme);
    setDensity(profile.settings.density);
    setShareNotes(profile.settings.shareNotesWithPartner);
    setBudgetAlerts(profile.settings.budgetAlerts ?? true);
    setPartnerActivityAlerts(profile.settings.partnerActivityAlerts ?? true);
    setDefaultVisibility(profile.settings.defaultVisibility);
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await updateProfile({
        displayName: displayName.trim() || profile?.displayName,
        avatarColor,
      });
      await updateSettings({
        currency,
        monthlyBudget: Math.max(0, Number.parseFloat(monthlyBudget) || 0),
        budgetCycleDay: Math.min(28, Math.max(1, Number.parseInt(budgetCycleDay, 10) || 1)),
        theme,
        density,
        shareNotesWithPartner: shareNotes,
        budgetAlerts,
        partnerActivityAlerts,
        defaultVisibility,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Personal Settings</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Customize your profile, currency, budget cycle, appearance, and partner privacy preferences.
          </p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile Card */}
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 space-y-5">
          <div className="flex items-center gap-4">
            <AvatarBadge name={displayName || 'Me'} color={avatarColor} size="lg" />
            <div>
              <h2 className="font-display text-base font-bold">Profile &amp; Identity</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{profile?.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Avatar Color
              </label>
              <div className="flex items-center gap-2.5 pt-1">
                {(Object.keys(AVATAR_COLORS) as AvatarColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAvatarColor(c)}
                    title={AVATAR_COLORS[c].label}
                    className={`h-8 w-8 rounded-full ${AVATAR_COLORS[c].bg} transition cursor-pointer ${
                      avatarColor === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Financial Preferences */}
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 space-y-5">
          <h2 className="font-display text-base font-bold">Currency &amp; Budget Preferences</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Preferred Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              >
                {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>
                    {code} ({CURRENCIES[code].symbol}) — {CURRENCIES[code].name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Overall Monthly Budget
              </label>
              <input
                type="number"
                min="0"
                step="10"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Month Reset Day (1–28)
              </label>
              <input
                type="number"
                min="1"
                max="28"
                value={budgetCycleDay}
                onChange={(e) => setBudgetCycleDay(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </section>

        {/* Appearance & Privacy */}
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-emerald-500" />
            <h2 className="font-display text-base font-bold">Appearance &amp; Partner Privacy</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Theme
              </label>
              <div className="grid grid-cols-3 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                {(
                  [
                    { id: 'light', label: 'Light', icon: Sun },
                    { id: 'dark', label: 'Dark', icon: Moon },
                    { id: 'system', label: 'Auto', icon: Monitor },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                      theme === t.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    <t.icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Default Transaction Visibility
              </label>
              <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                {(['personal', 'shared'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setDefaultVisibility(v)}
                    className={`rounded-lg py-2 text-xs font-semibold capitalize cursor-pointer ${
                      defaultVisibility === v
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    {v === 'shared' ? 'Couple Shared' : 'Personal'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 p-4 cursor-pointer">
            <div className="flex items-start gap-3">
              <Shield className="h-4 w-4 text-indigo-500 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Share transaction notes with partner</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  When off, your partner still sees titles, categories, and amounts, while personal notes stay hidden.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={shareNotes}
              onChange={(e) => setShareNotes(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 p-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold">Budget limit alerts</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Warn when approaching 75% or 100%.</p>
              </div>
              <input
                type="checkbox"
                checked={budgetAlerts}
                onChange={(e) => setBudgetAlerts(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
            <label className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 p-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold">Partner activity alerts</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Highlight new partner transactions.</p>
              </div>
              <input
                type="checkbox"
                checked={partnerActivityAlerts}
                onChange={(e) => setPartnerActivityAlerts(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Backend:{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {backendMode === 'firebase' ? 'Firebase Cloud Firestore' : 'Local Multi-Tab Sandbox'}
            </span>
            {backendMode === 'firebase' && (
              <button
                type="button"
                onClick={() => {
                  clearStoredFirebaseConfig();
                  window.location.reload();
                }}
                className="ml-2 text-rose-500 hover:underline cursor-pointer"
              >
                Reset local config
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Saved &amp; synced
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 px-6 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
