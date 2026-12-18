import { DEFAULT_USER_SETTINGS, buildDefaultCategories } from '../lib/constants';
import { generateInviteCode } from '../lib/formatters';
import type {
  Category,
  CoupleDoc,
  InviteDoc,
  SavingsGoal,
  Transaction,
  UserProfile,
  UserSettings,
} from '../types/finance';
import type { AuthSession, FinanceBackend } from './types';

const DB_KEY = 'duotrack_sandbox_db_v1';
const SESSION_KEY = 'duotrack_sandbox_session_v1'; // sessionStorage so each browser tab can sign in as a different partner!
const CHANNEL_NAME = 'duotrack_sandbox_sync';

interface StoredAccount {
  uid: string;
  email: string;
  password: string;
  displayName: string;
}

interface SandboxDb {
  accounts: Record<string, StoredAccount>;
  users: Record<string, UserProfile>;
  couples: Record<string, CoupleDoc>;
  invites: Record<string, InviteDoc>;
  transactions: Record<string, Transaction>;
  categories: Record<string, Category>;
  savingsGoals: Record<string, SavingsGoal>;
}

function emptyDb(): SandboxDb {
  return {
    accounts: {},
    users: {},
    couples: {},
    invites: {},
    transactions: {},
    categories: {},
    savingsGoals: {},
  };
}

function readDb(): SandboxDb {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return emptyDb();
    return { ...emptyDb(), ...(JSON.parse(raw) as Partial<SandboxDb>) };
  } catch {
    return emptyDb();
  }
}

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export class LocalSandboxBackend implements FinanceBackend {
  readonly mode = 'sandbox' as const;
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<() => void>();
  private authListeners = new Set<(session: AuthSession | null) => void>();

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = () => this.notifyDbChange();
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (evt) => {
        if (evt.key === DB_KEY) {
          this.notifyDbChange();
        }
      });
    }
  }

  private writeDb(db: SandboxDb): void {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    this.notifyDbChange();
    this.channel?.postMessage({ type: 'db_updated', at: Date.now() });
  }

  private notifyDbChange(): void {
    for (const fn of this.listeners) fn();
  }

  private notifyAuthChange(): void {
    const session = this.getCurrentSession();
    for (const fn of this.authListeners) fn(session);
  }

  private getCurrentSession(): AuthSession | null {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as AuthSession) : null;
    } catch {
      return null;
    }
  }

  private setCurrentSession(session: AuthSession | null): void {
    if (session) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
    this.notifyAuthChange();
  }

  onAuthChange(cb: (session: AuthSession | null) => void): () => void {
    this.authListeners.add(cb);
    cb(this.getCurrentSession());
    return () => {
      this.authListeners.delete(cb);
    };
  }

  async signInWithEmail(email: string, password: string): Promise<AuthSession> {
    const db = readDb();
    const normalized = email.trim().toLowerCase();
    const account = Object.values(db.accounts).find((a) => a.email.toLowerCase() === normalized);
    if (!account) {
      throw new Error('No account found with this email in local sandbox.');
    }
    if (account.password !== password) {
      throw new Error('Incorrect password.');
    }
    const session: AuthSession = {
      uid: account.uid,
      email: account.email,
      displayName: account.displayName,
    };
    this.setCurrentSession(session);
    return session;
  }

  async registerWithEmail(email: string, password: string, displayName: string): Promise<AuthSession> {
    const db = readDb();
    const normalized = email.trim().toLowerCase();
    const exists = Object.values(db.accounts).some((a) => a.email.toLowerCase() === normalized);
    if (exists) {
      throw new Error('An account with this email already exists.');
    }
    const uid = makeId('usr');
    const cleanName = displayName.trim() || normalized.split('@')[0] || 'User';
    db.accounts[uid] = {
      uid,
      email: normalized,
      password,
      displayName: cleanName,
    };
    this.writeDb(db);
    const session: AuthSession = { uid, email: normalized, displayName: cleanName };
    await this.ensureUserProfile(session);
    this.setCurrentSession(session);
    return session;
  }

  async signInWithGoogle(): Promise<AuthSession> {
    throw new Error('Google Sign-In requires Firebase configuration. Use Email/Password in Local Sandbox.');
  }

  async sendPasswordReset(): Promise<void> {
    throw new Error('Password reset emails require Firebase configuration.');
  }

  async signOut(): Promise<void> {
    this.setCurrentSession(null);
  }

  async ensureUserProfile(session: AuthSession): Promise<UserProfile> {
    const db = readDb();
    const existing = db.users[session.uid];
    if (existing) {
      return {
        ...existing,
        settings: { ...DEFAULT_USER_SETTINGS, ...(existing.settings ?? {}) },
      };
    }

    const now = Date.now();
    const isSecond = Object.keys(db.users).length % 2 === 1;
    const profile: UserProfile = {
      uid: session.uid,
      email: session.email,
      displayName: session.displayName,
      avatarColor: isSecond ? 'rose' : 'emerald',
      coupleId: null,
      settings: { ...DEFAULT_USER_SETTINGS },
      createdAt: now,
      updatedAt: now,
    };
    db.users[session.uid] = profile;

    for (const cat of buildDefaultCategories(session.uid)) {
      const catId = makeId('cat');
      db.categories[catId] = { id: catId, ...cat };
    }
    this.writeDb(db);
    return profile;
  }

  subscribeUserProfile(uid: string, cb: (profile: UserProfile | null) => void): () => void {
    const emit = () => {
      const db = readDb();
      const user = db.users[uid];
      cb(
        user
          ? {
              ...user,
              settings: { ...DEFAULT_USER_SETTINGS, ...(user.settings ?? {}) },
            }
          : null,
      );
    };
    this.listeners.add(emit);
    emit();
    return () => {
      this.listeners.delete(emit);
    };
  }

  async updateUserProfile(
    uid: string,
    updates: Partial<Pick<UserProfile, 'displayName' | 'avatarColor'>> & {
      settings?: Partial<UserSettings>;
    },
  ): Promise<void> {
    const db = readDb();
    const user = db.users[uid];
    if (!user) return;
    const now = Date.now();
    const nextSettings = updates.settings
      ? { ...DEFAULT_USER_SETTINGS, ...user.settings, ...updates.settings }
      : user.settings;
    db.users[uid] = {
      ...user,
      ...(updates.displayName !== undefined ? { displayName: updates.displayName } : {}),
      ...(updates.avatarColor !== undefined ? { avatarColor: updates.avatarColor } : {}),
      settings: nextSettings,
      updatedAt: now,
    };
    if (user.coupleId && db.couples[user.coupleId]) {
      const c = db.couples[user.coupleId];
      if (c.memberProfiles[uid]) {
        c.memberProfiles[uid] = {
          ...c.memberProfiles[uid],
          displayName: db.users[uid].displayName,
          avatarColor: db.users[uid].avatarColor,
          currency: nextSettings.currency,
        };
        c.updatedAt = now;
      }
    }
    this.writeDb(db);
  }

  subscribeCouple(coupleId: string, cb: (couple: CoupleDoc | null) => void): () => void {
    const emit = () => {
      const db = readDb();
      cb(db.couples[coupleId] ?? null);
    };
    this.listeners.add(emit);
    emit();
    return () => {
      this.listeners.delete(emit);
    };
  }

  async createInviteCode(profile: UserProfile): Promise<InviteDoc> {
    const db = readDb();
    if (profile.coupleId && db.couples[profile.coupleId]) {
      const existingCouple = db.couples[profile.coupleId];
      if (existingCouple.status === 'active' && existingCouple.members.length >= 2) {
        throw new Error('Your account is already connected to a partner.');
      }
      if (existingCouple.status === 'pending' && db.invites[existingCouple.inviteCode]) {
        const inv = db.invites[existingCouple.inviteCode];
        if (!inv.used && inv.expiresAt > Date.now()) return inv;
      }
    }

    let code = generateInviteCode();
    while (db.invites[code]) {
      code = generateInviteCode();
    }
    const now = Date.now();
    const coupleId = makeId('cpl');
    db.couples[coupleId] = {
      id: coupleId,
      members: [profile.uid],
      memberProfiles: {
        [profile.uid]: {
          uid: profile.uid,
          displayName: profile.displayName,
          email: profile.email,
          avatarColor: profile.avatarColor,
          currency: profile.settings.currency,
          joinedAt: now,
        },
      },
      inviteCode: code,
      createdBy: profile.uid,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    const invite: InviteDoc = {
      code,
      coupleId,
      creatorUid: profile.uid,
      creatorName: profile.displayName,
      creatorEmail: profile.email,
      used: false,
      usedBy: null,
      expiresAt: now + 48 * 60 * 60 * 1000,
      createdAt: now,
    };
    db.invites[code] = invite;
    db.users[profile.uid] = { ...db.users[profile.uid], coupleId, updatedAt: now };
    this.writeDb(db);
    return invite;
  }

  async redeemInviteCode(rawCode: string, profile: UserProfile): Promise<CoupleDoc> {
    const db = readDb();
    const code = rawCode.trim().toUpperCase();
    const invite = db.invites[code];
    if (!invite) throw new Error('Invitation code not found.');
    if (invite.used) throw new Error('This invitation code has already been used.');
    if (invite.expiresAt < Date.now()) throw new Error('This invitation code has expired.');
    if (invite.creatorUid === profile.uid) throw new Error('You cannot redeem your own invitation code.');

    const couple = db.couples[invite.coupleId];
    if (!couple || couple.members.length >= 2) {
      throw new Error('This couple space is no longer available.');
    }

    const now = Date.now();
    invite.used = true;
    invite.usedBy = profile.uid;
    couple.members = [...couple.members, profile.uid];
    couple.memberProfiles[profile.uid] = {
      uid: profile.uid,
      displayName: profile.displayName,
      email: profile.email,
      avatarColor: profile.avatarColor,
      currency: profile.settings.currency,
      joinedAt: now,
    };
    couple.status = 'active';
    couple.updatedAt = now;
    db.users[profile.uid] = { ...db.users[profile.uid], coupleId: couple.id, updatedAt: now };
    this.writeDb(db);
    return couple;
  }

  async leaveCouple(profile: UserProfile, coupleId: string): Promise<void> {
    const db = readDb();
    const now = Date.now();
    if (db.users[profile.uid]) {
      db.users[profile.uid].coupleId = null;
      db.users[profile.uid].updatedAt = now;
    }
    if (db.couples[coupleId]) {
      db.couples[coupleId].members = db.couples[coupleId].members.filter((m) => m !== profile.uid);
      db.couples[coupleId].status = 'dissolved';
      db.couples[coupleId].updatedAt = now;
    }
    this.writeDb(db);
  }

  subscribeTransactions(ownerUid: string, cb: (items: Transaction[]) => void): () => void {
    const emit = () => {
      const db = readDb();
      const items = Object.values(db.transactions)
        .filter((t) => t.ownerUid === ownerUid)
        .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date)));
      cb(items);
    };
    this.listeners.add(emit);
    emit();
    return () => {
      this.listeners.delete(emit);
    };
  }

  async addTransaction(tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const db = readDb();
    const id = makeId('tx');
    const now = Date.now();
    db.transactions[id] = { id, ...tx, createdAt: now, updatedAt: now };
    this.writeDb(db);
    return id;
  }

  async updateTransaction(
    id: string,
    updates: Partial<Omit<Transaction, 'id' | 'ownerUid' | 'createdAt'>>,
  ): Promise<void> {
    const db = readDb();
    if (!db.transactions[id]) return;
    db.transactions[id] = { ...db.transactions[id], ...updates, updatedAt: Date.now() };
    this.writeDb(db);
  }

  async deleteTransaction(id: string): Promise<void> {
    const db = readDb();
    delete db.transactions[id];
    this.writeDb(db);
  }

  subscribeCategories(ownerUid: string, cb: (items: Category[]) => void): () => void {
    const emit = () => {
      const db = readDb();
      const items = Object.values(db.categories)
        .filter((c) => c.ownerUid === ownerUid)
        .sort((a, b) => a.name.localeCompare(b.name));
      cb(items);
    };
    this.listeners.add(emit);
    emit();
    return () => {
      this.listeners.delete(emit);
    };
  }

  async addCategory(cat: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const db = readDb();
    const id = makeId('cat');
    const now = Date.now();
    db.categories[id] = { id, ...cat, createdAt: now, updatedAt: now };
    this.writeDb(db);
    return id;
  }

  async updateCategory(
    id: string,
    updates: Partial<Omit<Category, 'id' | 'ownerUid' | 'createdAt'>>,
  ): Promise<void> {
    const db = readDb();
    if (!db.categories[id]) return;
    db.categories[id] = { ...db.categories[id], ...updates, updatedAt: Date.now() };
    this.writeDb(db);
  }

  async deleteCategory(id: string): Promise<void> {
    const db = readDb();
    delete db.categories[id];
    this.writeDb(db);
  }

  subscribeSavingsGoals(ownerUid: string, cb: (items: SavingsGoal[]) => void): () => void {
    const emit = () => {
      const db = readDb();
      const items = Object.values(db.savingsGoals)
        .filter((g) => g.ownerUid === ownerUid)
        .sort((a, b) => b.createdAt - a.createdAt);
      cb(items);
    };
    this.listeners.add(emit);
    emit();
    return () => {
      this.listeners.delete(emit);
    };
  }

  async addSavingsGoal(goal: Omit<SavingsGoal, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const db = readDb();
    const id = makeId('goal');
    const now = Date.now();
    db.savingsGoals[id] = { id, ...goal, createdAt: now, updatedAt: now };
    this.writeDb(db);
    return id;
  }

  async updateSavingsGoal(
    id: string,
    updates: Partial<Omit<SavingsGoal, 'id' | 'ownerUid' | 'createdAt'>>,
  ): Promise<void> {
    const db = readDb();
    if (!db.savingsGoals[id]) return;
    db.savingsGoals[id] = { ...db.savingsGoals[id], ...updates, updatedAt: Date.now() };
    this.writeDb(db);
  }

  async deleteSavingsGoal(id: string): Promise<void> {
    const db = readDb();
    delete db.savingsGoals[id];
    this.writeDb(db);
  }
}
