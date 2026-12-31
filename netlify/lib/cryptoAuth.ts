import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_KEYLEN = 32;
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export interface SessionPayload {
  username: string;
  exp: number;
}

export function normaliseUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidUsername(value: string): boolean {
  return /^[a-z0-9._@+-]{3,64}$/.test(normaliseUsername(value));
}

export function isValidPassword(value: string): boolean {
  return value.length >= 6 && value.length <= 72;
}

export function hashPassword(password: string, salt = randomBytes(16).toString('hex')): string {
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, SCRYPT_KEYLEN);
  const prev = Buffer.from(hash, 'hex');
  if (next.length !== prev.length) return false;
  return timingSafeEqual(next, prev);
}

export function signSession(username: string, secret: string, now = Date.now()): string {
  const payload: SessionPayload = {
    username: normaliseUsername(username),
    exp: now + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function readSession(token: string, secret: string, now = Date.now()): SessionPayload | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret).update(body).digest('base64url');
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.username || payload.exp < now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.SESSION_SECRET?.trim();
  if (secret) return secret;
  if (env.NETLIFY === 'true' && env.CONTEXT === 'production') {
    throw new Error('SESSION_SECRET is not set');
  }
  return 'dev-only-sightword-session-secret';
}
