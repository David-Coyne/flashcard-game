import { getStore } from '@netlify/blobs';
import type { FamilyAccount, FamilyStore } from './familyApi';

export function createBlobFamilyStore(): FamilyStore {
  const store = getStore('family-accounts');
  return {
    async get(username) {
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const raw = await store.get(username, { type: 'json' });
        const value = typeof raw === 'string' ? (JSON.parse(raw) as FamilyAccount) : (raw as FamilyAccount | null);
        if (value?.username && value.passwordHash) return value;
        if (attempt < 11) await new Promise((resolve) => setTimeout(resolve, 300));
      }
      return null;
    },
    async set(account) {
      await store.setJSON(account.username, account);
      for (let attempt = 0; attempt < 16; attempt += 1) {
        const raw = await store.get(account.username, { type: 'json' });
        const value = typeof raw === 'string' ? (JSON.parse(raw) as FamilyAccount) : (raw as FamilyAccount | null);
        if (value?.username === account.username && value.updatedAt === account.updatedAt) return;
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    },
  };
}

export function createMemoryFamilyStore(seed: FamilyAccount[] = []): FamilyStore {
  const records = new Map(seed.map((account) => [account.username, account]));
  return {
    async get(username) {
      return records.get(username) ?? null;
    },
    async set(account) {
      records.set(account.username, account);
    },
  };
}
