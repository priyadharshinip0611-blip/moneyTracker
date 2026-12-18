import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AVATAR_COLORS, DEFAULT_USER_SETTINGS, buildDefaultCategories } from '../lib/constants';
import { getFirebaseServices } from '../lib/firebase';
import { generateInviteCode } from '../lib/formatters';
import type {
  AvatarColor,
  Category,
  CoupleDoc,
  InviteDoc,
  SavingsGoal,
  Transaction,
  UserProfile,
  UserSettings,
} from '../types/finance';
import type { AuthSession, FinanceBackend } from './types';

function requireServices() {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase is not configured.');
  }
  return services;
}

const AVATAR_KEYS = Object.keys(AVATAR_COLORS) as AvatarColor[];

function pickAvatarColor(seed: string): AvatarColor {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_KEYS[hash % AVATAR_KEYS.length];
}

export class FirebaseBackend implements FinanceBackend {
  readonly mode = 'firebase' as const;

  onAuthChange(cb: (session: AuthSession | null) => void): () => void {
    const { auth } = requireServices();
    return onAuthStateChanged(auth, (user) => {
      if (!user) {
        cb(null);
        return;
      }
      cb({
        uid: user.uid,
        email: user.email ?? '',
        displayName: user.displayName || user.email?.split('@')[0] || 'DuoTrack User',
      });
    });
  }

  async signInWithEmail(email: string, password: string): Promise<AuthSession> {
    const { auth } = requireServices();
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return {
      uid: cred.user.uid,
      email: cred.user.email ?? email.trim(),
      displayName: cred.user.displayName || email.split('@')[0] || 'User',
    };
  }

  async registerWithEmail(email: string, password: string, displayName: string): Promise<AuthSession> {
    const { auth } = requireServices();
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = displayName.trim() || email.split('@')[0] || 'User';
    await updateProfile(cred.user, { displayName: cleanName });
    const session: AuthSession = {
      uid: cred.user.uid,
      email: cred.user.email ?? email.trim(),
      displayName: cleanName,
    };
    await this.ensureUserProfile(session);
    return session;
  }

  async signInWithGoogle(): Promise<AuthSession> {
    const { auth, googleProvider } = requireServices();
    const cred = await signInWithPopup(auth, googleProvider);
    const session: AuthSession = {
      uid: cred.user.uid,
      email: cred.user.email ?? '',
      displayName: cred.user.displayName || cred.user.email?.split('@')[0] || 'User',
    };
    await this.ensureUserProfile(session);
    return session;
  }

  async sendPasswordReset(email: string): Promise<void> {
    const { auth } = requireServices();
    await sendPasswordResetEmail(auth, email.trim());
  }

  async signOut(): Promise<void> {
    const { auth } = requireServices();
    await firebaseSignOut(auth);
  }

  async ensureUserProfile(session: AuthSession): Promise<UserProfile> {
    const { db } = requireServices();
    const userRef = doc(db, 'users', session.uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...data,
        settings: { ...DEFAULT_USER_SETTINGS, ...(data.settings ?? {}) },
      };
    }

    const now = Date.now();
    const profile: UserProfile = {
      uid: session.uid,
      email: session.email,
      displayName: session.displayName,
      avatarColor: pickAvatarColor(session.uid),
      coupleId: null,
      settings: { ...DEFAULT_USER_SETTINGS },
      createdAt: now,
      updatedAt: now,
    };

    const batch = writeBatch(db);
    batch.set(userRef, profile);
    for (const cat of buildDefaultCategories(session.uid)) {
      const catRef = doc(collection(db, 'categories'));
      batch.set(catRef, cat);
    }
    await batch.commit();
    return profile;
  }

  subscribeUserProfile(uid: string, cb: (profile: UserProfile | null) => void): () => void {
    const { db } = requireServices();
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) {
          cb(null);
          return;
        }
        const data = snap.data() as UserProfile;
        cb({
          ...data,
          settings: { ...DEFAULT_USER_SETTINGS, ...(data.settings ?? {}) },
        });
      },
      () => cb(null),
    );
  }

  async updateUserProfile(
    uid: string,
    updates: Partial<Pick<UserProfile, 'displayName' | 'avatarColor'>> & {
      settings?: Partial<UserSettings>;
    },
  ): Promise<void> {
    const { db } = requireServices();
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    const current = snap.data() as UserProfile;
    const nextSettings = updates.settings
      ? { ...DEFAULT_USER_SETTINGS, ...current.settings, ...updates.settings }
      : current.settings;

    const now = Date.now();
    await updateDoc(userRef, {
      ...(updates.displayName !== undefined ? { displayName: updates.displayName } : {}),
      ...(updates.avatarColor !== undefined ? { avatarColor: updates.avatarColor } : {}),
      settings: nextSettings,
      updatedAt: now,
    });

    if (current.coupleId) {
      try {
        const coupleRef = doc(db, 'couples', current.coupleId);
        await updateDoc(coupleRef, {
          [`memberProfiles.${uid}.displayName`]: updates.displayName ?? current.displayName,
          [`memberProfiles.${uid}.avatarColor`]: updates.avatarColor ?? current.avatarColor,
          [`memberProfiles.${uid}.currency`]: nextSettings.currency,
          updatedAt: now,
        });
      } catch {
        // Ignore if couple was already dissolved
      }
    }
  }

  subscribeCouple(coupleId: string, cb: (couple: CoupleDoc | null) => void): () => void {
    const { db } = requireServices();
    return onSnapshot(
      doc(db, 'couples', coupleId),
      (snap) => {
        if (!snap.exists()) {
          cb(null);
          return;
        }
        cb({ id: snap.id, ...(snap.data() as Omit<CoupleDoc, 'id'>) });
      },
      () => cb(null),
    );
  }

  async createInviteCode(profile: UserProfile): Promise<InviteDoc> {
    const { db } = requireServices();

    // Check if user already owns a pending couple with an active invite
    if (profile.coupleId) {
      const existingCoupleSnap = await getDoc(doc(db, 'couples', profile.coupleId));
      if (existingCoupleSnap.exists()) {
        const existingCouple = existingCoupleSnap.data() as CoupleDoc;
        if (existingCouple.status === 'active' && existingCouple.members.length >= 2) {
          throw new Error('Your account is already connected to a partner.');
        }
        if (existingCouple.status === 'pending' && existingCouple.inviteCode) {
          const inviteSnap = await getDoc(doc(db, 'invites', existingCouple.inviteCode));
          if (inviteSnap.exists()) {
            const invite = inviteSnap.data() as InviteDoc;
            if (!invite.used && invite.expiresAt > Date.now()) {
              return invite;
            }
          }
        }
      }
    }

    let code = generateInviteCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const check = await getDoc(doc(db, 'invites', code));
      if (!check.exists()) break;
      code = generateInviteCode();
    }

    const now = Date.now();
    const coupleRef = doc(collection(db, 'couples'));
    const coupleId = coupleRef.id;

    const coupleDoc: Omit<CoupleDoc, 'id'> = {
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

    const inviteDoc: InviteDoc = {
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

    const batch = writeBatch(db);
    batch.set(coupleRef, coupleDoc);
    batch.set(doc(db, 'invites', code), inviteDoc);
    batch.update(doc(db, 'users', profile.uid), { coupleId, updatedAt: now });
    await batch.commit();

    return inviteDoc;
  }

  async redeemInviteCode(rawCode: string, profile: UserProfile): Promise<CoupleDoc> {
    const { db } = requireServices();
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      throw new Error('Please enter an invitation code.');
    }

    if (profile.coupleId) {
      const currentCoupleSnap = await getDoc(doc(db, 'couples', profile.coupleId));
      if (currentCoupleSnap.exists()) {
        const currentCouple = currentCoupleSnap.data() as CoupleDoc;
        if (currentCouple.status === 'active' && currentCouple.members.length >= 2) {
          throw new Error('You are already connected to a partner. Disconnect first to use a new code.');
        }
      }
    }

    const inviteRef = doc(db, 'invites', code);
    const inviteSnap = await getDoc(inviteRef);
    if (!inviteSnap.exists()) {
      throw new Error('Invitation code not found. Double-check the code and try again.');
    }
    const inviteData = inviteSnap.data() as InviteDoc;
    if (inviteData.used) {
      throw new Error('This invitation code has already been used.');
    }
    if (inviteData.expiresAt < Date.now()) {
      throw new Error('This invitation code has expired. Ask your partner to generate a new one.');
    }
    if (inviteData.creatorUid === profile.uid) {
      throw new Error('You cannot redeem your own invitation code.');
    }

    const coupleRef = doc(db, 'couples', inviteData.coupleId);
    const now = Date.now();

    const joinedCouple = await runTransaction(db, async (tx) => {
      const freshInviteSnap = await tx.get(inviteRef);
      const freshCoupleSnap = await tx.get(coupleRef);

      if (!freshInviteSnap.exists() || !freshCoupleSnap.exists()) {
        throw new Error('Invitation is no longer valid.');
      }
      const freshInvite = freshInviteSnap.data() as InviteDoc;
      const freshCouple = freshCoupleSnap.data() as Omit<CoupleDoc, 'id'>;

      if (freshInvite.used) {
        throw new Error('This invitation code has already been claimed.');
      }
      if (freshCouple.members.length >= 2) {
        throw new Error('This couple space already has two members.');
      }

      const updatedMembers = [...freshCouple.members, profile.uid];
      const updatedProfiles = {
        ...freshCouple.memberProfiles,
        [profile.uid]: {
          uid: profile.uid,
          displayName: profile.displayName,
          email: profile.email,
          avatarColor: profile.avatarColor,
          currency: profile.settings.currency,
          joinedAt: now,
        },
      };

      tx.update(inviteRef, {
        used: true,
        usedBy: profile.uid,
      });

      tx.update(coupleRef, {
        members: updatedMembers,
        memberProfiles: updatedProfiles,
        status: 'active',
        updatedAt: now,
      });

      tx.update(doc(db, 'users', profile.uid), {
        coupleId: inviteData.coupleId,
        updatedAt: now,
      });

      return {
        id: inviteData.coupleId,
        ...freshCouple,
        members: updatedMembers,
        memberProfiles: updatedProfiles,
        status: 'active' as const,
        updatedAt: now,
      };
    });

    return joinedCouple;
  }

  async leaveCouple(profile: UserProfile, coupleId: string): Promise<void> {
    const { db } = requireServices();
    const now = Date.now();
    const coupleRef = doc(db, 'couples', coupleId);
    const coupleSnap = await getDoc(coupleRef);

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', profile.uid), {
      coupleId: null,
      updatedAt: now,
    });

    if (coupleSnap.exists()) {
      const couple = coupleSnap.data() as CoupleDoc;
      const remaining = couple.members.filter((m) => m !== profile.uid);
      batch.update(coupleRef, {
        members: remaining,
        status: 'dissolved',
        updatedAt: now,
      });
    }

    await batch.commit();
  }

  subscribeTransactions(ownerUid: string, cb: (items: Transaction[]) => void): () => void {
    const { db } = requireServices();
    const q = query(collection(db, 'transactions'), where('ownerUid', '==', ownerUid));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }))
          .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date)));
        cb(items);
      },
      () => cb([]),
    );
  }

  async addTransaction(tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const { db } = requireServices();
    const ref = doc(collection(db, 'transactions'));
    const now = Date.now();
    await setDoc(ref, {
      ...tx,
      createdAt: now,
      updatedAt: now,
    });
    return ref.id;
  }

  async updateTransaction(
    id: string,
    updates: Partial<Omit<Transaction, 'id' | 'ownerUid' | 'createdAt'>>,
  ): Promise<void> {
    const { db } = requireServices();
    await updateDoc(doc(db, 'transactions', id), {
      ...updates,
      updatedAt: Date.now(),
    });
  }

  async deleteTransaction(id: string): Promise<void> {
    const { db } = requireServices();
    await deleteDoc(doc(db, 'transactions', id));
  }

  subscribeCategories(ownerUid: string, cb: (items: Category[]) => void): () => void {
    const { db } = requireServices();
    const q = query(collection(db, 'categories'), where('ownerUid', '==', ownerUid));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        cb(items);
      },
      () => cb([]),
    );
  }

  async addCategory(cat: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const { db } = requireServices();
    const ref = doc(collection(db, 'categories'));
    const now = Date.now();
    await setDoc(ref, {
      ...cat,
      createdAt: now,
      updatedAt: now,
    });
    return ref.id;
  }

  async updateCategory(
    id: string,
    updates: Partial<Omit<Category, 'id' | 'ownerUid' | 'createdAt'>>,
  ): Promise<void> {
    const { db } = requireServices();
    await updateDoc(doc(db, 'categories', id), {
      ...updates,
      updatedAt: Date.now(),
    });
  }

  async deleteCategory(id: string): Promise<void> {
    const { db } = requireServices();
    await deleteDoc(doc(db, 'categories', id));
  }

  subscribeSavingsGoals(ownerUid: string, cb: (items: SavingsGoal[]) => void): () => void {
    const { db } = requireServices();
    const q = query(collection(db, 'savingsGoals'), where('ownerUid', '==', ownerUid));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SavingsGoal, 'id'>) }))
          .sort((a, b) => b.createdAt - a.createdAt);
        cb(items);
      },
      () => cb([]),
    );
  }

  async addSavingsGoal(goal: Omit<SavingsGoal, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const { db } = requireServices();
    const ref = doc(collection(db, 'savingsGoals'));
    const now = Date.now();
    await setDoc(ref, {
      ...goal,
      createdAt: now,
      updatedAt: now,
    });
    return ref.id;
  }

  async updateSavingsGoal(
    id: string,
    updates: Partial<Omit<SavingsGoal, 'id' | 'ownerUid' | 'createdAt'>>,
  ): Promise<void> {
    const { db } = requireServices();
    await updateDoc(doc(db, 'savingsGoals', id), {
      ...updates,
      updatedAt: Date.now(),
    });
  }

  async deleteSavingsGoal(id: string): Promise<void> {
    const { db } = requireServices();
    await deleteDoc(doc(db, 'savingsGoals', id));
  }
}
