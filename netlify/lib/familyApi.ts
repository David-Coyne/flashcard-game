import {
  hashPassword,
  isValidPassword,
  isValidUsername,
  normaliseUsername,
  readSession,
  sessionSecret,
  signSession,
  verifyPassword,
} from './cryptoAuth.ts';

export interface FamilyAccount {
  username: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  progress: unknown;
}

export interface FamilyStore {
  get(username: string): Promise<FamilyAccount | null>;
  set(account: FamilyAccount): Promise<void>;
}

export interface ApiRequest {
  method: string;
  path: string;
  headers: Record<string, string | undefined>;
  body: unknown;
}

export interface ApiResponse {
  status: number;
  body: Record<string, unknown>;
}

function json(status: number, body: Record<string, unknown>): ApiResponse {
  return { status, body };
}

function bearer(headers: Record<string, string | undefined>): string {
  const raw = headers.authorization || headers.Authorization || '';
  return raw.startsWith('Bearer ') ? raw.slice(7) : '';
}

export async function handleFamilyApi(
  request: ApiRequest,
  store: FamilyStore,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ApiResponse> {
  const path = request.path.replace(/\/+$/, '') || '/';
  if (request.method === 'OPTIONS') return json(204, {});

  try {
    if (path.endsWith('/signup') && request.method === 'POST') {
      return await signup(request.body, store, env);
    }
    if (path.endsWith('/login') && request.method === 'POST') {
      return await login(request.body, store, env);
    }
    if (path.endsWith('/progress') && request.method === 'GET') {
      return await readProgress(request.headers, store, env);
    }
    if (path.endsWith('/progress') && request.method === 'PUT') {
      return await writeProgress(request.headers, request.body, store, env);
    }
    return json(404, { error: 'Not found' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    return json(500, { error: message });
  }
}

async function signup(body: unknown, store: FamilyStore, env: NodeJS.ProcessEnv): Promise<ApiResponse> {
  const data = (body ?? {}) as { username?: string; password?: string };
  const username = normaliseUsername(data.username ?? '');
  const password = data.password ?? '';
  if (!isValidUsername(username) || !isValidPassword(password)) {
    return json(400, { error: 'Use a username or email, and a password of at least 6 characters.' });
  }
  if (await store.get(username)) {
    return json(409, { error: 'That family account already exists. Please sign in.' });
  }
  const now = new Date().toISOString();
  await store.set({
    username,
    passwordHash: hashPassword(password),
    createdAt: now,
    updatedAt: now,
    progress: null,
  });
  return json(200, {
    token: signSession(username, sessionSecret(env)),
    username,
    progress: null,
  });
}

async function login(body: unknown, store: FamilyStore, env: NodeJS.ProcessEnv): Promise<ApiResponse> {
  const data = (body ?? {}) as { username?: string; password?: string };
  const username = normaliseUsername(data.username ?? '');
  const account = await store.get(username);
  if (!account || !verifyPassword(data.password ?? '', account.passwordHash)) {
    return json(401, {
      error: 'Those sign-in details did not match.',
      debug: {
        found: Boolean(account),
        keys: account ? Object.keys(account) : [],
        passwordLength: (data.password ?? '').length,
      },
    });
  }
  return json(200, {
    token: signSession(username, sessionSecret(env)),
    username,
    progress: account.progress ?? null,
  });
}

async function requireAccount(
  headers: Record<string, string | undefined>,
  store: FamilyStore,
  env: NodeJS.ProcessEnv,
): Promise<FamilyAccount | ApiResponse> {
  const session = readSession(bearer(headers), sessionSecret(env));
  if (!session) return json(401, { error: 'Please sign in again.' });
  const account = await store.get(session.username);
  if (!account) return json(401, { error: 'Please sign in again.' });
  return account;
}

async function readProgress(
  headers: Record<string, string | undefined>,
  store: FamilyStore,
  env: NodeJS.ProcessEnv,
): Promise<ApiResponse> {
  const account = await requireAccount(headers, store, env);
  if ('status' in account) return account;
  return json(200, { username: account.username, progress: account.progress ?? null, updatedAt: account.updatedAt });
}

async function writeProgress(
  headers: Record<string, string | undefined>,
  body: unknown,
  store: FamilyStore,
  env: NodeJS.ProcessEnv,
): Promise<ApiResponse> {
  const account = await requireAccount(headers, store, env);
  if ('status' in account) return account;
  const data = (body ?? {}) as { progress?: unknown };
  if (!data.progress || typeof data.progress !== 'object') {
    return json(400, { error: 'Progress data is missing.' });
  }
  const updatedAt = new Date().toISOString();
  await store.set({
    ...account,
    progress: data.progress,
    updatedAt,
  });
  return json(200, { ok: true, updatedAt });
}
