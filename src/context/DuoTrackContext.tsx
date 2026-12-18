import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isFirebaseConfigured } from '../lib/firebase';
import { getCurrentMonthKey } from '../lib/formatters';
import { FirebaseBackend } from '../services/firebaseBackend';
import { LocalSandboxBackend } from '../services/localSandboxBackend';
import type { AuthSession, FinanceBackend } from '../services/types';
import type {
  AppTab,
  AvatarColor,
  Category,
  CoupleDoc,
  CoupleMemberSummary,
  GoalContribution,
  InviteDoc,
  SavingsGoal,
  Transaction,
  UserProfile,
  UserSettings,
  ViewScope,
} from '../types/finance';

interface DuoTrackContextValue {
  backendMode: 'firebase' | 'sandbox';
  firebaseReady: boolean;
  session: AuthSession | null;
  authLoading: boolean;
  profile: UserProfile | null;
  couple: CoupleDoc | null;
  partnerUid: string | null;
  partnerSummary: CoupleMemberSummary | null;
  partnerProfile: UserProfile | null;
  isPaired: boolean;

  myTransactions: Transaction[];
  partnerTransactions: Transaction[];
  allTransactions: Transaction[];
  myCategories: Category[];
  partnerCategories: Category[];
  myGoals: SavingsGoal[];
  partnerGoals: SavingsGoal[];
  allGoals: SavingsGoal[];

  viewScope: ViewScope;
  setViewScope: (scope: ViewScope) => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;

  enableSandboxMode: () => void;
  refreshBackendConfig: () => void;

  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;

  updateProfile: (updates: Partial<Pick<UserProfile, 'displayName' | 'avatarColor'>>) => Promise<void>;
  updateSettings: (updates: Partial<UserSettings>) => Promise<void>;

  createInviteCode: () => Promise<InviteDoc>;
  redeemInviteCode: (code: string) => Promise<CoupleDoc>;
  disconnectPartner: () => Promise<void>;

  addTransaction: (tx: Omit<Transaction, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateTransaction: (id: string, updates: Partial<Omit<Transaction, 'id' | 'ownerUid' | 'createdAt'>>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;

  addCategory: (cat: Omit<Category, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateCategory: (id: string, updates: Partial<Omit<Category, 'id' | 'ownerUid' | 'createdAt'>>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  addGoal: (goal: Omit<SavingsGoal, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  contributeToGoal: (goal: SavingsGoal, amount: number, note?: string) => Promise<void>;
  updateGoal: (id: string, updates: Partial<Omit<SavingsGoal, 'id' | 'ownerUid' | 'createdAt'>>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
}

const DuoTrackContext = createContext<DuoTrackContextValue | null>(null);

const SANDBOX_OPT_IN_KEY = 'duotrack_use_sandbox';

export function DuoTrackProvider({ children }: { children: React.ReactNode }) {
  const [firebaseReady, setFirebaseReady] = useState<boolean>(() => isFirebaseConfigured());
  const [sandboxOptIn, setSandboxOptIn] = useState<boolean>(() => {
    if (isFirebaseConfigured()) return false;
    return sessionStorage.getItem(SANDBOX_OPT_IN_KEY) === 'true';
  });

  const backendMode: 'firebase' | 'sandbox' = firebaseReady && !sandboxOptIn ? 'firebase' : 'sandbox';

  const backend: FinanceBackend = useMemo(() => {
    return backendMode === 'firebase' ? new FirebaseBackend() : new LocalSandboxBackend();
  }, [backendMode]);

  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [couple, setCouple] = useState<CoupleDoc | null>(null);
  const [partnerProfile, setPartnerProfile] = useState<UserProfile | null>(null);

  const [myTransactions, setMyTransactions] = useState<Transaction[]>([]);
  const [partnerTransactions, setPartnerTransactions] = useState<Transaction[]>([]);
  const [myCategories, setMyCategories] = useState<Category[]>([]);
  const [partnerCategories, setPartnerCategories] = useState<Category[]>([]);
  const [myGoals, setMyGoals] = useState<SavingsGoal[]>([]);
  const [partnerGoals, setPartnerGoals] = useState<SavingsGoal[]>([]);

  const [viewScope, setViewScope] = useState<ViewScope>('mine');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');

  const refreshBackendConfig = useCallback(() => {
    const ready = isFirebaseConfigured();
    setFirebaseReady(ready);
    if (ready) {
      sessionStorage.removeItem(SANDBOX_OPT_IN_KEY);
      setSandboxOptIn(false);
    }
  }, []);

  const enableSandboxMode = useCallback(() => {
    sessionStorage.setItem(SANDBOX_OPT_IN_KEY, 'true');
    setSandboxOptIn(true);
  }, []);

  // Auth subscription
  useEffect(() => {
    if (backendMode === 'firebase' && !firebaseReady) {
      setSession(null);
      setAuthLoading(false);
      return;
    }

    setAuthLoading(true);
    const unsub = backend.onAuthChange(async (nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        try {
          await backend.ensureUserProfile(nextSession);
        } catch {
          // Profile subscription handles creation fallback if needed
        }
      } else {
        setProfile(null);
        setCouple(null);
        setPartnerProfile(null);
        setMyTransactions([]);
        setPartnerTransactions([]);
        setMyCategories([]);
        setPartnerCategories([]);
        setMyGoals([]);
        setPartnerGoals([]);
      }
      setAuthLoading(false);
    });

    return () => unsub();
  }, [backend, backendMode, firebaseReady]);

  // Own profile subscription
  useEffect(() => {
    if (!session) return;
    return backend.subscribeUserProfile(session.uid, setProfile);
  }, [backend, session]);

  // Couple subscription
  useEffect(() => {
    if (!profile?.coupleId) {
      setCouple(null);
      return;
    }
    return backend.subscribeCouple(profile.coupleId, (nextCouple) => {
      if (nextCouple && nextCouple.status === 'dissolved' && profile) {
        // Partner dissolved the couple space; detach cleanly
        void backend.updateUserProfile(profile.uid, {}).catch(() => undefined);
      }
      setCouple(nextCouple);
    });
  }, [backend, profile?.coupleId, profile?.uid]);

  const partnerUid = useMemo(() => {
    if (!couple || couple.status !== 'active' || !profile) return null;
    return couple.members.find((id) => id !== profile.uid) ?? null;
  }, [couple, profile]);

  const partnerSummary = useMemo(() => {
    if (!couple || !partnerUid) return null;
    return couple.memberProfiles?.[partnerUid] ?? null;
  }, [couple, partnerUid]);

  const isPaired = Boolean(partnerUid && couple?.status === 'active');

  // If partner disconnected while viewing partner/combined, snap back to 'mine'
  useEffect(() => {
    if (!isPaired && viewScope !== 'mine') {
      setViewScope('mine');
    }
  }, [isPaired, viewScope]);

  // Own data subscriptions
  useEffect(() => {
    if (!session) return;
    const u1 = backend.subscribeTransactions(session.uid, setMyTransactions);
    const u2 = backend.subscribeCategories(session.uid, setMyCategories);
    const u3 = backend.subscribeSavingsGoals(session.uid, setMyGoals);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [backend, session]);

  // Partner real-time subscriptions
  useEffect(() => {
    if (!partnerUid || !isPaired) {
      setPartnerProfile(null);
      setPartnerTransactions([]);
      setPartnerCategories([]);
      setPartnerGoals([]);
      return;
    }
    const u0 = backend.subscribeUserProfile(partnerUid, setPartnerProfile);
    const u1 = backend.subscribeTransactions(partnerUid, setPartnerTransactions);
    const u2 = backend.subscribeCategories(partnerUid, setPartnerCategories);
    const u3 = backend.subscribeSavingsGoals(partnerUid, setPartnerGoals);
    return () => {
      u0();
      u1();
      u2();
      u3();
    };
  }, [backend, partnerUid, isPaired]);

  // Theme application
  useEffect(() => {
    const pref = profile?.settings.theme ?? 'system';
    const root = document.documentElement;
    const apply = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = pref === 'dark' || (pref === 'system' && prefersDark);
      root.classList.toggle('dark', shouldBeDark);
    };
    apply();
    if (pref === 'system') {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      mql.addEventListener('change', apply);
      return () => mql.removeEventListener('change', apply);
    }
  }, [profile?.settings.theme]);

  const allTransactions = useMemo(() => {
    const merged = [...myTransactions, ...partnerTransactions];
    return merged.sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date)));
  }, [myTransactions, partnerTransactions]);

  const allGoals = useMemo(() => {
    return [...myGoals, ...partnerGoals].sort((a, b) => b.createdAt - a.createdAt);
  }, [myGoals, partnerGoals]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await backend.signInWithEmail(email, password);
    },
    [backend],
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      await backend.registerWithEmail(email, password, displayName);
    },
    [backend],
  );

  const signInWithGoogle = useCallback(async () => {
    await backend.signInWithGoogle();
  }, [backend]);

  const sendPasswordReset = useCallback(
    async (email: string) => {
      await backend.sendPasswordReset(email);
    },
    [backend],
  );

  const signOut = useCallback(async () => {
    await backend.signOut();
  }, [backend]);

  const updateProfile = useCallback(
    async (updates: Partial<Pick<UserProfile, 'displayName' | 'avatarColor'>>) => {
      if (!profile) return;
      await backend.updateUserProfile(profile.uid, updates);
    },
    [backend, profile],
  );

  const updateSettings = useCallback(
    async (updates: Partial<UserSettings>) => {
      if (!profile) return;
      await backend.updateUserProfile(profile.uid, { settings: updates });
    },
    [backend, profile],
  );

  const createInviteCode = useCallback(async () => {
    if (!profile) throw new Error('Not signed in');
    return backend.createInviteCode(profile);
  }, [backend, profile]);

  const redeemInviteCode = useCallback(
    async (code: string) => {
      if (!profile) throw new Error('Not signed in');
      return backend.redeemInviteCode(code, profile);
    },
    [backend, profile],
  );

  const disconnectPartner = useCallback(async () => {
    if (!profile || !profile.coupleId) return;
    await backend.leaveCouple(profile, profile.coupleId);
    setViewScope('mine');
  }, [backend, profile]);

  const addTransaction = useCallback(
    async (tx: Omit<Transaction, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>) => {
      if (!profile) throw new Error('Not signed in');
      return backend.addTransaction({ ...tx, ownerUid: profile.uid });
    },
    [backend, profile],
  );

  const updateTransaction = useCallback(
    async (id: string, updates: Partial<Omit<Transaction, 'id' | 'ownerUid' | 'createdAt'>>) => {
      await backend.updateTransaction(id, updates);
    },
    [backend],
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      await backend.deleteTransaction(id);
    },
    [backend],
  );

  const addCategory = useCallback(
    async (cat: Omit<Category, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>) => {
      if (!profile) throw new Error('Not signed in');
      return backend.addCategory({ ...cat, ownerUid: profile.uid });
    },
    [backend, profile],
  );

  const updateCategory = useCallback(
    async (id: string, updates: Partial<Omit<Category, 'id' | 'ownerUid' | 'createdAt'>>) => {
      await backend.updateCategory(id, updates);
    },
    [backend],
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      await backend.deleteCategory(id);
    },
    [backend],
  );

  const addGoal = useCallback(
    async (goal: Omit<SavingsGoal, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>) => {
      if (!profile) throw new Error('Not signed in');
      return backend.addSavingsGoal({ ...goal, ownerUid: profile.uid });
    },
    [backend, profile],
  );

  const contributeToGoal = useCallback(
    async (goal: SavingsGoal, amount: number, note?: string) => {
      if (!profile) throw new Error('Not signed in');
      const contribution: GoalContribution = {
        id: `c_${Date.now().toString(36)}`,
        uid: profile.uid,
        contributorName: profile.displayName,
        amount,
        date: new Date().toISOString().slice(0, 10),
        note: note?.trim() || undefined,
      };
      await backend.updateSavingsGoal(goal.id, {
        currentAmount: Math.max(0, goal.currentAmount + amount),
        contributions: [contribution, ...(goal.contributions ?? [])],
      });
    },
    [backend, profile],
  );

  const updateGoal = useCallback(
    async (id: string, updates: Partial<Omit<SavingsGoal, 'id' | 'ownerUid' | 'createdAt'>>) => {
      await backend.updateSavingsGoal(id, updates);
    },
    [backend],
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      await backend.deleteSavingsGoal(id);
    },
    [backend],
  );

  const value: DuoTrackContextValue = {
    backendMode,
    firebaseReady,
    session,
    authLoading,
    profile,
    couple,
    partnerUid,
    partnerSummary,
    partnerProfile,
    isPaired,
    myTransactions,
    partnerTransactions,
    allTransactions,
    myCategories,
    partnerCategories,
    myGoals,
    partnerGoals,
    allGoals,
    viewScope,
    setViewScope,
    selectedMonth,
    setSelectedMonth,
    activeTab,
    setActiveTab,
    enableSandboxMode,
    refreshBackendConfig,
    signInWithEmail,
    registerWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    signOut,
    updateProfile,
    updateSettings,
    createInviteCode,
    redeemInviteCode,
    disconnectPartner,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addCategory,
    updateCategory,
    deleteCategory,
    addGoal,
    contributeToGoal,
    updateGoal,
    deleteGoal,
  };

  return <DuoTrackContext.Provider value={value}>{children}</DuoTrackContext.Provider>;
}

export function useDuoTrack(): DuoTrackContextValue {
  const ctx = useContext(DuoTrackContext);
  if (!ctx) {
    throw new Error('useDuoTrack must be used inside DuoTrackProvider');
  }
  return ctx;
}

export function getAvatarClass(color?: AvatarColor) {
  return color ?? 'emerald';
}
