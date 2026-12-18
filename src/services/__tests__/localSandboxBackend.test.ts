import { beforeEach, describe, expect, it } from 'vitest';
import { LocalSandboxBackend } from '../localSandboxBackend';

function makeMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
}

Object.assign(globalThis, {
  localStorage: makeMemoryStorage(),
  sessionStorage: makeMemoryStorage(),
});

describe('LocalSandboxBackend two-user invite & sync flow', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('registers two users, pairs them via private invite code, and isolates/shares records', async () => {
    const backend = new LocalSandboxBackend();

    const s1 = await backend.registerWithEmail('alex@example.com', 'secret123', 'Alex');
    const p1 = await backend.ensureUserProfile(s1);
    const invite = await backend.createInviteCode(p1);
    expect(invite.code).toMatch(/^DUO-[A-Z0-9]{4}$/);

    const s2 = await backend.registerWithEmail('maya@example.com', 'secret123', 'Maya');
    const p2 = await backend.ensureUserProfile(s2);

    const couple = await backend.redeemInviteCode(invite.code, p2);
    expect(couple.status).toBe('active');
    expect(couple.members).toEqual([p1.uid, p2.uid]);

    await backend.addTransaction({
      ownerUid: p1.uid,
      title: 'Grocery Run',
      amount: 85,
      type: 'expense',
      categoryId: 'c1',
      categoryName: 'Groceries',
      categoryColor: '#10b981',
      date: '2026-12-12',
      paymentMethod: 'Card',
      visibility: 'shared',
      splitType: '50-50',
      notes: 'Weekly veggies',
    });

    let p1VisibleToP2 = 0;
    const unsub = backend.subscribeTransactions(p1.uid, (items) => {
      p1VisibleToP2 = items.length;
    });
    expect(p1VisibleToP2).toBe(1);
    unsub();

    // Prevent reusing a claimed code
    await expect(backend.redeemInviteCode(invite.code, p2)).rejects.toThrow(/already been used/i);
  });
});
