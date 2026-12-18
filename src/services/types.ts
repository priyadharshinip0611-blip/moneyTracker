import type {
  Category,
  CoupleDoc,
  InviteDoc,
  SavingsGoal,
  Transaction,
  UserProfile,
  UserSettings,
} from '../types/finance';

export interface AuthSession {
  uid: string;
  email: string;
  displayName: string;
}

export interface FinanceBackend {
  readonly mode: 'firebase' | 'sandbox';
  onAuthChange(cb: (session: AuthSession | null) => void): () => void;
  signInWithEmail(email: string, password: string): Promise<AuthSession>;
  registerWithEmail(email: string, password: string, displayName: string): Promise<AuthSession>;
  signInWithGoogle(): Promise<AuthSession>;
  sendPasswordReset(email: string): Promise<void>;
  signOut(): Promise<void>;

  ensureUserProfile(session: AuthSession): Promise<UserProfile>;
  subscribeUserProfile(uid: string, cb: (profile: UserProfile | null) => void): () => void;
  updateUserProfile(
    uid: string,
    updates: Partial<Pick<UserProfile, 'displayName' | 'avatarColor'>> & {
      settings?: Partial<UserSettings>;
    },
  ): Promise<void>;

  subscribeCouple(coupleId: string, cb: (couple: CoupleDoc | null) => void): () => void;
  createInviteCode(profile: UserProfile): Promise<InviteDoc>;
  redeemInviteCode(code: string, profile: UserProfile): Promise<CoupleDoc>;
  leaveCouple(profile: UserProfile, coupleId: string): Promise<void>;

  subscribeTransactions(ownerUid: string, cb: (items: Transaction[]) => void): () => void;
  addTransaction(tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<string>;
  updateTransaction(id: string, updates: Partial<Omit<Transaction, 'id' | 'ownerUid' | 'createdAt'>>): Promise<void>;
  deleteTransaction(id: string): Promise<void>;

  subscribeCategories(ownerUid: string, cb: (items: Category[]) => void): () => void;
  addCategory(cat: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): Promise<string>;
  updateCategory(id: string, updates: Partial<Omit<Category, 'id' | 'ownerUid' | 'createdAt'>>): Promise<void>;
  deleteCategory(id: string): Promise<void>;

  subscribeSavingsGoals(ownerUid: string, cb: (items: SavingsGoal[]) => void): () => void;
  addSavingsGoal(goal: Omit<SavingsGoal, 'id' | 'createdAt' | 'updatedAt'>): Promise<string>;
  updateSavingsGoal(id: string, updates: Partial<Omit<SavingsGoal, 'id' | 'ownerUid' | 'createdAt'>>): Promise<void>;
  deleteSavingsGoal(id: string): Promise<void>;
}
