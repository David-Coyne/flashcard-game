import { parseState } from './storage';
import type { AppState } from './types';

const TOKEN_KEY = 'flashcard-family-token';
const USER_KEY = 'flashcard-family-user';
const GUEST_KEY = 'flashcard-guest-choice';
export const NETLIFY_SITE_URL = 'https://sightwordflashcard.netlify.app';

export interface FamilySession {
  token: string;
  username: string;
}

function capacitorPresent(): boolean {
  return Boolean((window as Window & { Capacitor?: unknown }).Capacitor);
}

export function apiBaseUrl(): string {
  const fromEnv = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '');
  if (fromEnv) return fromEnv;
  if (typeof window !== 'undefined' && capacitorPresent()) return NETLIFY_SITE_URL;
  return '';
}

export function loadFamilySession(
  storage: Pick<Storage, 'getItem'> = localStorage,
): FamilySession | null {
  const token = storage.getItem(TOKEN_KEY);
  const username = storage.getItem(USER_KEY);
  if (!token || !username) return null;
  return { token, username };
}

export function saveFamilySession(
  session: FamilySession,
  storage: Pick<Storage, 'setItem'> = localStorage,
): void {
  storage.setItem(TOKEN_KEY, session.token);
  storage.setItem(USER_KEY, session.username);
}

export function clearFamilySession(
  storage: Pick<Storage, 'removeItem'> = localStorage,
): void {
  storage.removeItem(TOKEN_KEY);
  storage.removeItem(USER_KEY);
}

export function loadGuestChoice(storage: Pick<Storage, 'getItem'> = localStorage): boolean {
  return storage.getItem(GUEST_KEY) === '1';
}

export function saveGuestChoice(storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(GUEST_KEY, '1');
}

export function clearGuestChoice(storage: Pick<Storage, 'removeItem'> = localStorage): void {
  storage.removeItem(GUEST_KEY);
}

export function shouldShowLaunchSignIn(
  session: FamilySession | null,
  guestChoice: boolean,
): boolean {
  return !session && !guestChoice;
}

async function request(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  const headers = {
    'Content-Type': 'application/json',
    ...(init.headers ?? {}),
  };
  const urls = [`${apiBaseUrl()}/api${path}`, `${apiBaseUrl()}/.netlify/functions/api${path}`];
  let lastError = 'Could not reach the family account.';
  for (const url of urls) {
    const response = await fetch(url, { ...init, headers });
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      lastError = 'Could not reach the family account.';
      continue;
    }
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      throw new Error(typeof data.error === 'string' ? data.error : lastError);
    }
    return data;
  }
  throw new Error(lastError);
}

export async function signUpFamily(username: string, password: string): Promise<{
  session: FamilySession;
  progress: AppState | null;
}> {
  const data = await request('/signup', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  return {
    session: { token: String(data.token), username: String(data.username) },
    progress: data.progress ? parseState(data.progress) : null,
  };
}

export async function signInFamily(username: string, password: string): Promise<{
  session: FamilySession;
  progress: AppState | null;
}> {
  let data: Record<string, unknown> | null = null;
  let lastError: unknown;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      data = await request('/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      break;
    } catch (error) {
      lastError = error;
      if (attempt < 5) await new Promise((resolve) => window.setTimeout(resolve, 400));
    }
  }
  if (!data) throw lastError instanceof Error ? lastError : new Error('Could not sign in.');
  return {
    session: { token: String(data.token), username: String(data.username) },
    progress: data.progress ? parseState(data.progress) : null,
  };
}

async function withRetry<T>(work: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await work();
    } catch (error) {
      lastError = error;
      if (attempt < 4) await new Promise((resolve) => window.setTimeout(resolve, 400));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not reach the family account.');
}

export async function fetchFamilyProgress(token: string): Promise<AppState | null> {
  return withRetry(async () => {
    const data = await request('/progress', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return data.progress ? parseState(data.progress) : null;
  });
}

export async function saveFamilyProgress(token: string, progress: AppState): Promise<void> {
  await withRetry(async () => {
    await request('/progress', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ progress }),
    });
  });
}

export function hasLocalProgress(state: AppState): boolean {
  return Object.values(state.profiles).some(
    (profile) =>
      profile.stars > 0 ||
      profile.sessionStats.sessions > 0 ||
      profile.bonusCorrectTotal > 0 ||
      Object.keys(profile.words).length > 0,
  );
}
