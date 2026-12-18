import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Database,
  HeartHandshake,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useDuoTrack } from '../../context/DuoTrackContext';
import { clearStoredFirebaseConfig, saveStoredFirebaseConfig } from '../../lib/firebase';

export function AuthScreen() {
  const {
    backendMode,
    firebaseReady,
    signInWithEmail,
    registerWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    enableSandboxMode,
    refreshBackendConfig,
  } = useDuoTrack();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showFirebaseModal, setShowFirebaseModal] = useState(false);
  const [configJson, setConfigJson] = useState('');
  const [configError, setConfigError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else if (mode === 'register') {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await registerWithEmail(email, password, displayName);
      } else {
        await sendPasswordReset(email);
        setNotice('Password reset link sent! Check your inbox.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveFirebaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setConfigError('');
    try {
      // Accept either strict JSON or pasted JS object literal from Firebase Console
      const normalized = configJson
        .trim()
        .replace(/^(const|let|var)\s+\w+\s*=\s*/, '')
        .replace(/;\s*$/, '')
        .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
        .replace(/'/g, '"');
      const parsed = JSON.parse(normalized) as Record<string, string>;
      if (!parsed.apiKey || !parsed.authDomain || !parsed.projectId || !parsed.appId) {
        throw new Error('Config must include apiKey, authDomain, projectId, and appId.');
      }
      saveStoredFirebaseConfig({
        apiKey: parsed.apiKey,
        authDomain: parsed.authDomain,
        projectId: parsed.projectId,
        storageBucket: parsed.storageBucket ?? '',
        messagingSenderId: parsed.messagingSenderId ?? '',
        appId: parsed.appId,
      });
      refreshBackendConfig();
      setShowFirebaseModal(false);
      window.location.reload();
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : 'Invalid Firebase configuration format.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white lg:w-[48%] p-8 lg:p-14 flex flex-col justify-between">
        <div className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-indigo-500 shadow-lg shadow-emerald-500/20">
              <HeartHandshake className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="font-display text-2xl font-bold tracking-tight">DuoTrack</span>
              <span className="ml-2 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                For Two
              </span>
            </div>
          </div>

          <h1 className="mt-10 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.12] tracking-tight">
            Independent finances.
            <br />
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-indigo-300 bg-clip-text text-transparent">
              Shared clarity in real time.
            </span>
          </h1>
          <p className="mt-5 max-w-md text-sm sm:text-base text-slate-300 leading-relaxed">
            Keep your own accounts, budgets, and categories — then connect with one private invitation code to see
            combined cashflow, split expenses, and shared savings goals sync live across both devices.
          </p>
        </div>

        <div className="relative z-10 mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {[
            {
              icon: ShieldCheck,
              title: 'Private Couple Space',
              desc: 'Only two linked accounts can view each other via strict Firestore rules.',
            },
            {
              icon: Cloud,
              title: 'Real-Time Sync',
              desc: 'Every expense, budget, and goal updates live on both phones instantly.',
            },
            {
              icon: Sparkles,
              title: '3 Dashboard Modes',
              desc: 'Switch effortlessly between Mine, Partner, and Combined Duo views.',
            },
            {
              icon: Database,
              title: '100% Free-Tier Ready',
              desc: 'Engineered for Firebase Spark Plan with offline local caching.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
            >
              <item.icon className="h-5 w-5 text-emerald-400" />
              <h3 className="mt-2.5 text-sm font-semibold text-white">{item.title}</h3>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md space-y-6">
          {/* Backend Mode Banner */}
          {!firebaseReady && backendMode === 'firebase' ? (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Cloud className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                    Connect Your Free Firebase Backend
                  </h2>
                  <p className="mt-1 text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
                    Add your Firebase Web config in <code className="font-mono">.env</code> or paste it directly here
                    to sync live across devices — or test immediately in the Local Multi-Tab Sandbox.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowFirebaseModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition cursor-pointer"
                >
                  Paste Firebase Config
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={enableSandboxMode}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Try Local Multi-Tab Sandbox
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
                <span
                  className={`h-2 w-2 rounded-full ${
                    backendMode === 'firebase' ? 'bg-emerald-500' : 'bg-indigo-500'
                  }`}
                />
                {backendMode === 'firebase' ? 'Connected to Firebase Cloud' : 'Local Multi-Tab Sandbox Mode'}
              </span>
              <button
                type="button"
                onClick={() => setShowFirebaseModal(true)}
                className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {backendMode === 'firebase' ? 'Config' : 'Connect Firebase'}
              </button>
            </div>
          )}

          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-7 sm:p-8 shadow-xl shadow-slate-200/40 dark:shadow-none">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  {mode === 'login'
                    ? 'Welcome back'
                    : mode === 'register'
                      ? 'Create your account'
                      : 'Reset password'}
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {mode === 'login'
                    ? 'Sign in to your personal DuoTrack space.'
                    : mode === 'register'
                      ? 'Each partner gets their own private login.'
                      : 'We will email you a secure reset link.'}
                </p>
              </div>
            </div>

            {mode !== 'reset' && (
              <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setNotice('');
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setNotice('');
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Your Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Alex or Maya"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Password
                    </label>
                    {mode === 'login' && backendMode === 'firebase' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setError('');
                        }}
                        className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              {notice && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || (!firebaseReady && backendMode === 'firebase')}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : mode === 'register'
                      ? 'Create Account'
                      : 'Send Reset Email'}
                <ArrowRight className="h-4 w-4" />
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 cursor-pointer"
                >
                  Back to Sign In
                </button>
              )}
            </form>

            {mode !== 'reset' && backendMode === 'firebase' && firebaseReady && (
              <>
                <div className="relative my-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white dark:bg-slate-900 px-3 text-slate-400">or continue with</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  Continue with Google
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Firebase Config Modal */}
      {showFirebaseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Connect Firebase Project (Spark Free Tier)</h3>
              <button
                type="button"
                onClick={() => setShowFirebaseModal(false)}
                className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <li>Create a free Firebase project at console.firebase.google.com.</li>
              <li>Enable <strong>Authentication</strong> (Email/Password &amp; Google) and <strong>Cloud Firestore</strong>.</li>
              <li>Publish the <code className="font-mono">firestore.rules</code> file from this repo to Firestore Rules.</li>
              <li>Paste your Web App <code className="font-mono">firebaseConfig</code> object below:</li>
            </ol>

            <form onSubmit={handleSaveFirebaseConfig} className="space-y-3">
              <textarea
                rows={7}
                required
                value={configJson}
                onChange={(e) => setConfigJson(e.target.value)}
                placeholder={`{\n  "apiKey": "...",\n  "authDomain": "your-app.firebaseapp.com",\n  "projectId": "your-app",\n  "storageBucket": "your-app.appspot.com",\n  "messagingSenderId": "...",\n  "appId": "..."\n}`}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 font-mono text-xs outline-none focus:border-emerald-500"
              />
              {configError && <p className="text-xs text-rose-500">{configError}</p>}
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    clearStoredFirebaseConfig();
                    window.location.reload();
                  }}
                  className="text-xs text-slate-500 hover:text-rose-500 cursor-pointer"
                >
                  Clear saved config
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFirebaseModal(false)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer"
                  >
                    Save &amp; Connect
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
