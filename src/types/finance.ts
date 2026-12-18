export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY' | 'SGD';

export type AvatarColor = 'emerald' | 'indigo' | 'rose' | 'amber' | 'cyan' | 'violet';

export type ThemePreference = 'light' | 'dark' | 'system';

export type ViewScope = 'mine' | 'partner' | 'combined';

export type AppTab = 'dashboard' | 'transactions' | 'budgets' | 'goals' | 'analytics' | 'partner' | 'settings';

export type TransactionType = 'income' | 'expense';

export type TransactionVisibility = 'personal' | 'shared';

export type SplitType = 'none' | '50-50' | 'paid-for-partner' | 'custom';

export type PaymentMethod = 'Card' | 'Bank' | 'UPI / Instant' | 'Cash' | 'Wallet';

export interface UserSettings {
  currency: CurrencyCode;
  monthlyBudget: number;
  budgetCycleDay: number;
  theme: ThemePreference;
  density: 'comfortable' | 'compact';
  shareNotesWithPartner: boolean;
  defaultVisibility: TransactionVisibility;
  budgetAlerts?: boolean;
  partnerActivityAlerts?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  avatarColor: AvatarColor;
  photoDataUrl?: string;
  coupleId: string | null;
  settings: UserSettings;
  createdAt: number;
  updatedAt: number;
}

export interface CoupleMemberSummary {
  uid: string;
  displayName: string;
  email: string;
  avatarColor: AvatarColor;
  currency: CurrencyCode;
  joinedAt: number;
}

export interface CoupleDoc {
  id: string;
  members: string[];
  memberProfiles: Record<string, CoupleMemberSummary>;
  inviteCode: string;
  createdBy: string;
  status: 'pending' | 'active' | 'dissolved';
  createdAt: number;
  updatedAt: number;
}

export interface InviteDoc {
  code: string;
  coupleId: string;
  creatorUid: string;
  creatorName: string;
  creatorEmail: string;
  used: boolean;
  usedBy: string | null;
  expiresAt: number;
  createdAt: number;
}

export interface Category {
  id: string;
  ownerUid: string;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
  monthlyBudget: number;
  isDefault?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Transaction {
  id: string;
  ownerUid: string;
  title: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  visibility: TransactionVisibility;
  splitType: SplitType;
  customPartnerShare?: number;
  settled?: boolean;
  notes: string;
  receiptDataUrl?: string;
  receiptName?: string;
  createdAt: number;
  updatedAt: number;
}

export interface GoalContribution {
  id: string;
  uid: string;
  contributorName: string;
  amount: number;
  date: string;
  note?: string;
}

export interface SavingsGoal {
  id: string;
  ownerUid: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM-DD or ''
  scope: 'personal' | 'shared';
  color: string;
  contributions: GoalContribution[];
  createdAt: number;
  updatedAt: number;
}

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}
