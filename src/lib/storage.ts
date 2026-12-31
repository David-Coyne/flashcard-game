import { emptyMiniGameBests, isMiniGameId, unlockedGamesFor } from './gamesCatalog';
import { createProfile } from './progress';
import type {
  ActiveSession,
  AppSettings,
  AppState,
  ChildProfile,
  MiniGameBests,
  MiniGameId,
  ProfileId,
} from './types';
import { STORAGE_KEY } from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  locale: 'en-AU',
  maxAttempts: 3,
  muted: false,
  speakOnMiss: true,
  listeningSensitivity: 'aussie',
  autoContinue: true,
  parentHelpEnabled: true,
};

export function createDefaultState(): AppState {
  return {
    version: 1,
    profiles: {
      son1: createProfile('son1', 'Son 1', '🐨', '#0f9d8e'),
      son2: createProfile('son2', 'Son 2', '🦘', '#f08a24'),
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

function isProfileId(value: string): value is ProfileId {
  return value === 'son1' || value === 'son2';
}

function sanitiseBests(raw: unknown, fallback: MiniGameBests): MiniGameBests {
  const next = { ...fallback };
  if (!raw || typeof raw !== 'object') return next;
  const data = raw as Partial<Record<MiniGameId, unknown>>;
  for (const id of Object.keys(next) as MiniGameId[]) {
    const value = data[id];
    next[id] = Number.isFinite(value) ? Math.max(0, Number(value)) : fallback[id];
  }
  return next;
}

function sanitiseUnlockedGames(raw: unknown, correctTotal: number): MiniGameId[] {
  const earned = unlockedGamesFor(correctTotal);
  if (!Array.isArray(raw)) return earned;
  const saved = raw.filter((item): item is MiniGameId => typeof item === 'string' && isMiniGameId(item));
  return [...new Set([...earned, ...saved])];
}

function sanitiseSession(raw: unknown): ActiveSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<ActiveSession>;
  if (!Array.isArray(data.words) || data.words.length === 0) return null;
  const words = data.words.filter((word): word is string => typeof word === 'string' && word.trim().length > 0);
  if (words.length === 0) return null;
  const index = Number.isFinite(data.index) ? Math.min(words.length - 1, Math.max(0, Number(data.index))) : 0;
  const setCorrect = Number.isFinite(data.setCorrect) ? Math.max(0, Number(data.setCorrect)) : 0;
  return { words, index, setCorrect };
}

function sanitiseProfile(id: ProfileId, raw: unknown, fallback: ChildProfile): ChildProfile {
  if (!raw || typeof raw !== 'object') return fallback;
  const data = raw as Partial<ChildProfile>;
  return {
    ...fallback,
    ...data,
    id,
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 18) : fallback.name,
    avatar: typeof data.avatar === 'string' ? data.avatar : fallback.avatar,
    color: typeof data.color === 'string' ? data.color : fallback.color,
    currentLevel: Number.isFinite(data.currentLevel) ? Math.min(20, Math.max(1, Number(data.currentLevel))) : 1,
    stars: Number.isFinite(data.stars) ? Math.max(0, Number(data.stars)) : 0,
    streak: Number.isFinite(data.streak) ? Math.max(0, Number(data.streak)) : 0,
    bestStreak: Number.isFinite(data.bestStreak) ? Math.max(0, Number(data.bestStreak)) : 0,
    words: data.words && typeof data.words === 'object' ? data.words : {},
    sessionStats: {
      ...fallback.sessionStats,
      ...(data.sessionStats ?? {}),
    },
    bonusCorrectTotal: Number.isFinite(data.bonusCorrectTotal)
      ? Math.max(0, Number(data.bonusCorrectTotal))
      : 0,
    bonusRewardPending: Boolean(data.bonusRewardPending),
    miniGameBests: sanitiseBests(data.miniGameBests, fallback.miniGameBests ?? emptyMiniGameBests()),
    unlockedGames: sanitiseUnlockedGames(
      data.unlockedGames,
      Number.isFinite(data.bonusCorrectTotal) ? Math.max(0, Number(data.bonusCorrectTotal)) : 0,
    ),
    pendingGameUnlock:
      typeof data.pendingGameUnlock === 'string' && isMiniGameId(data.pendingGameUnlock)
        ? data.pendingGameUnlock
        : null,
    activeSession: sanitiseSession(data.activeSession),
  };
}

export function parseState(raw: unknown): AppState {
  const fallback = createDefaultState();
  if (!raw || typeof raw !== 'object') return fallback;
  const data = raw as Partial<AppState>;
  const profiles = data.profiles ?? fallback.profiles;
  return {
    version: 1,
    profiles: {
      son1: sanitiseProfile('son1', profiles.son1, fallback.profiles.son1),
      son2: sanitiseProfile('son2', profiles.son2, fallback.profiles.son2),
    },
    settings: {
      locale: typeof data.settings?.locale === 'string' ? data.settings.locale : DEFAULT_SETTINGS.locale,
      maxAttempts: data.settings?.maxAttempts === 2 ? 2 : 3,
      muted: Boolean(data.settings?.muted),
      speakOnMiss: data.settings?.speakOnMiss !== false,
      listeningSensitivity: data.settings?.listeningSensitivity === 'strict' ? 'strict' : 'aussie',
      autoContinue: data.settings?.autoContinue !== false,
      parentHelpEnabled: data.settings?.parentHelpEnabled !== false,
    },
  };
}

export function loadState(storage: Pick<Storage, 'getItem'> = localStorage): AppState {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return parseState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: AppState, storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function exportState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function importState(json: string): AppState {
  return parseState(JSON.parse(json));
}

export function updateProfile(
  state: AppState,
  id: ProfileId,
  updater: (profile: ChildProfile) => ChildProfile,
): AppState {
  if (!isProfileId(id)) return state;
  return {
    ...state,
    profiles: {
      ...state.profiles,
      [id]: updater(state.profiles[id]),
    },
  };
}
