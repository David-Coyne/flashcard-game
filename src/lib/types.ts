export type ProfileId = 'son1' | 'son2';

export type WordStatus = 'unseen' | 'mastered' | 'practice';

export type ListeningSensitivity = 'aussie' | 'strict';

export interface WordProgress {
  status: WordStatus;
  correctCount: number;
  missCount: number;
  lastSeenAt?: string;
}

export interface SessionStats {
  sessions: number;
  wordsAttempted: number;
  wordsCorrect: number;
  lastPlayedAt?: string;
}

export type MiniGameId =
  | 'outbackJump'
  | 'starBlasters'
  | 'balloonPop'
  | 'koalaCatch'
  | 'bushMaze'
  | 'memoryMatch'
  | 'frogHop';

export type MiniGameBests = Record<MiniGameId, number>;

export interface ActiveSession {
  words: string[];
  index: number;
  setCorrect: number;
}

export interface ChildProfile {
  id: ProfileId;
  name: string;
  avatar: string;
  color: string;
  currentLevel: number;
  stars: number;
  streak: number;
  bestStreak: number;
  words: Record<string, WordProgress>;
  sessionStats: SessionStats;
  bonusCorrectTotal: number;
  bonusRewardPending: boolean;
  miniGameBests: MiniGameBests;
  unlockedGames: MiniGameId[];
  pendingGameUnlock: MiniGameId | null;
  activeSession: ActiveSession | null;
}

export interface AppSettings {
  locale: string;
  maxAttempts: 2 | 3;
  muted: boolean;
  speakOnMiss: boolean;
  listeningSensitivity: ListeningSensitivity;
  autoContinue: boolean;
  parentHelpEnabled: boolean;
}

export interface AppState {
  version: 1;
  profiles: Record<ProfileId, ChildProfile>;
  settings: AppSettings;
}

export const STORAGE_KEY = 'flashcard-game-v1';

export const LOCALES = [
  { id: 'en-AU', label: 'Australian English' },
  { id: 'en-GB', label: 'British English' },
  { id: 'en-NZ', label: 'New Zealand English' },
  { id: 'en-US', label: 'American English' },
  { id: 'en-IE', label: 'Irish English' },
  { id: 'en-ZA', label: 'South African English' },
] as const;
