import { describe, expect, it } from 'vitest';
import { hashPassword, readSession, signSession, verifyPassword } from './cryptoAuth';
import { createMemoryFamilyStore } from './blobStore';
import { handleFamilyApi } from './familyApi';

const env = { SESSION_SECRET: 'test-secret' };

describe('family account auth', () => {
  it('hashes passwords with scrypt and rejects the wrong password', () => {
    const stored = hashPassword('koala-reader');
    expect(stored.includes(':')).toBe(true);
    expect(verifyPassword('koala-reader', stored)).toBe(true);
    expect(verifyPassword('wrong-password', stored)).toBe(false);
  });

  it('signs a session token and rejects a tampered token', () => {
    const token = signSession('Family.One', 'test-secret', 1_000);
    expect(readSession(token, 'test-secret', 1_000)?.username).toBe('family.one');
    expect(readSession(`${token}x`, 'test-secret', 1_000)).toBeNull();
  });

  it('signs up, saves progress, and restores it on the next login', async () => {
    const store = createMemoryFamilyStore();
    const created = await handleFamilyApi(
      {
        method: 'POST',
        path: '/api/signup',
        headers: {},
        body: { username: 'david-family', password: 'sightwords' },
      },
      store,
      env,
    );
    expect(created.status).toBe(200);
    const token = String(created.body.token);

    const saved = await handleFamilyApi(
      {
        method: 'PUT',
        path: '/api/progress',
        headers: { authorization: `Bearer ${token}` },
        body: { progress: { version: 1, profiles: { son1: { stars: 12 } } } },
      },
      store,
      env,
    );
    expect(saved.status).toBe(200);

    const login = await handleFamilyApi(
      {
        method: 'POST',
        path: '/api/login',
        headers: {},
        body: { username: 'david-family', password: 'sightwords' },
      },
      store,
      env,
    );
    expect(login.status).toBe(200);
    expect(login.body.progress).toEqual({ version: 1, profiles: { son1: { stars: 12 } } });
  });
});
