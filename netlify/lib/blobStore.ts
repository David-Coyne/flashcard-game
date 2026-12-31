import { getStore } from '@netlify/blobs';
import type { FamilyAccount, FamilyStore } from './familyApi';

export function createBlobFamilyStore(): FamilyStore {
  const store = getStore({ name: 'family-accounts', consistency: 'strong' });
  return {
    async get(username) {
      const value = await store.get(username, { type: 'json' });
      return (value as FamilyAccount | null) ?? null;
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
