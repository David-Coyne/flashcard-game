import { getStore } from '@netlify/blobs';
import type { FamilyAccount, FamilyStore } from './familyApi';

export function createBlobFamilyStore(): FamilyStore {
  const store = getStore('family-accounts');
  return {
    async get(username) {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const value = await store.get(username, { type: 'json' });
        if (value) return value as FamilyAccount;
        if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 200));
      }
      return null;
    },
    async set(account) {
      await store.setJSON(account.username, account);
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
