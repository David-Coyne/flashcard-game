import { LEVEL_COUNT, SIGHT_WORDS, TOTAL_WORDS, wordsForLevel } from '../data/sightWords';
import { applyCorrectTowardBonus, emptyMiniGameBests } from './bonus';
import { SESSION_WORD_COUNT } from './warmup';
import type { ChildProfile, ProfileId, WordProgress } from './types';

export function emptyWordProgress(): WordProgress {
  return { status: 'unseen', correctCount: 0, missCount: 0 };
}

export function createProfile(
  id: ProfileId,
  name: string,
  avatar: string,
  color: string,
): ChildProfile {
  return {
    id,
    name,
    avatar,
    color,
    currentLevel: 1,
    stars: 0,
    streak: 0,
    bestStreak: 0,
    words: {},
    sessionStats: {
      sessions: 0,
      wordsAttempted: 0,
      wordsCorrect: 0,
    },
    bonusCorrectTotal: 0,
    bonusRewardPending: false,
    miniGameBests: emptyMiniGameBests(),
    unlockedGames: ['outbackJump', 'starBlasters'],
    pendingGameUnlock: null,
    activeSession: null,
  };
}

export function wordKey(word: string): string {
  return word.toLowerCase();
}

export function getWordProgress(profile: ChildProfile, word: string): WordProgress {
  return profile.words[wordKey(word)] ?? emptyWordProgress();
}

export function masteredCount(profile: ChildProfile): number {
  return SIGHT_WORDS.filter((word) => getWordProgress(profile, word).status === 'mastered').length;
}

export function practiceWords(profile: ChildProfile): string[] {
  return SIGHT_WORDS.filter((word) => getWordProgress(profile, word).status === 'practice');
}

export function levelMasteredCount(profile: ChildProfile, level: number): number {
  return wordsForLevel(level).filter((word) => getWordProgress(profile, word).status === 'mastered')
    .length;
}

export function cloneProfile(profile: ChildProfile): ChildProfile {
  return {
    ...profile,
    words: { ...profile.words },
    sessionStats: { ...profile.sessionStats },
    miniGameBests: { ...emptyMiniGameBests(), ...(profile.miniGameBests ?? {}) },
    unlockedGames: [...(profile.unlockedGames ?? ['outbackJump', 'starBlasters'])],
    activeSession: profile.activeSession
      ? {
          words: [...profile.activeSession.words],
          index: profile.activeSession.index,
          setCorrect: profile.activeSession.setCorrect,
        }
      : null,
  };
}

export function markWordResult(
  profile: ChildProfile,
  word: string,
  correct: boolean,
  firstTry: boolean,
): ChildProfile {
  const next = cloneProfile(profile);
  const key = wordKey(word);
  const current = getWordProgress(next, word);
  const now = new Date().toISOString();

  if (correct) {
    next.words[key] = {
      status: 'mastered',
      correctCount: current.correctCount + 1,
      missCount: current.missCount,
      lastSeenAt: now,
    };
    next.streak += 1;
    next.bestStreak = Math.max(next.bestStreak, next.streak);
    next.stars += firstTry ? 2 : 1;
    next.sessionStats.wordsCorrect += 1;
    const withBonus = applyCorrectTowardBonus(next);
    next.bonusCorrectTotal = withBonus.bonusCorrectTotal;
    next.bonusRewardPending = withBonus.bonusRewardPending;
    next.unlockedGames = withBonus.unlockedGames;
    next.pendingGameUnlock = withBonus.pendingGameUnlock;
  } else {
    next.words[key] = {
      status: current.status === 'mastered' ? 'mastered' : 'practice',
      correctCount: current.correctCount,
      missCount: current.missCount + 1,
      lastSeenAt: now,
    };
    next.streak = 0;
  }

  next.sessionStats.wordsAttempted += 1;
  next.sessionStats.lastPlayedAt = now;
  return next;
}

export function startSession(profile: ChildProfile): ChildProfile {
  const next = cloneProfile(profile);
  next.sessionStats.sessions += 1;
  next.sessionStats.lastPlayedAt = new Date().toISOString();
  return next;
}

export function setProfileLevel(profile: ChildProfile, level: number): ChildProfile {
  const next = cloneProfile(profile);
  next.currentLevel = Math.min(LEVEL_COUNT, Math.max(1, Math.floor(level)));
  return next;
}

export function renameProfile(profile: ChildProfile, name: string): ChildProfile {
  const next = cloneProfile(profile);
  const trimmed = name.trim().slice(0, 18);
  next.name = trimmed || profile.name;
  return next;
}

export function resetProfile(profile: ChildProfile): ChildProfile {
  return createProfile(profile.id, profile.name, profile.avatar, profile.color);
}

export function resumeOrPickSession(
  profile: ChildProfile,
  count = SESSION_WORD_COUNT,
): { words: string[]; index: number; setCorrect: number } {
  const saved = profile.activeSession;
  if (saved && saved.words.length > 0 && saved.index < saved.words.length) {
    return {
      words: [...saved.words],
      index: Math.max(0, saved.index),
      setCorrect: Math.max(0, saved.setCorrect),
    };
  }
  return { words: pickSessionWords(profile, count), index: 0, setCorrect: 0 };
}

export function withActiveSession(
  profile: ChildProfile,
  session: ChildProfile['activeSession'],
): ChildProfile {
  const next = cloneProfile(profile);
  next.activeSession = session;
  return next;
}

export function pickSessionWords(profile: ChildProfile, count = SESSION_WORD_COUNT): string[] {
  const levelWords = [...wordsForLevel(profile.currentLevel)];
  const practice = levelWords.filter((word) => getWordProgress(profile, word).status === 'practice');
  const unseen = levelWords.filter((word) => getWordProgress(profile, word).status === 'unseen');
  const mastered = levelWords.filter((word) => getWordProgress(profile, word).status === 'mastered');

  const queue = [...shuffle(practice), ...shuffle(unseen), ...shuffle(mastered)];
  return queue.slice(0, Math.min(count, queue.length));
}

export function allWordsMastered(profile: ChildProfile): boolean {
  return masteredCount(profile) >= TOTAL_WORDS;
}

export function levelFullySeen(profile: ChildProfile, level = profile.currentLevel): boolean {
  return wordsForLevel(level).every((word) => getWordProgress(profile, word).status !== 'unseen');
}

export function advanceCompletedLevels(profile: ChildProfile): ChildProfile {
  let next = maybeAdvanceLevel(profile);
  while (
    next.currentLevel < LEVEL_COUNT &&
    (levelMasteredCount(next, next.currentLevel) >= wordsForLevel(next.currentLevel).length ||
      levelFullySeen(next, next.currentLevel))
  ) {
    next = setProfileLevel(next, next.currentLevel + 1);
  }
  return next;
}

export interface NextSessionBatch {
  profile: ChildProfile;
  words: string[];
  finishedAll: boolean;
}

export function prepareNextSessionBatch(
  profile: ChildProfile,
  count = SESSION_WORD_COUNT,
): NextSessionBatch {
  if (allWordsMastered(profile)) {
    return { profile, words: [], finishedAll: true };
  }

  const advanced = advanceCompletedLevels(profile);
  const words = pickSessionWords(advanced, count);
  if (words.length === 0) {
    return { profile: advanced, words: [], finishedAll: true };
  }
  return { profile: advanced, words, finishedAll: false };
}

export function shouldAutoContinue(
  autoContinue: boolean,
  profile: ChildProfile,
): boolean {
  return autoContinue && !allWordsMastered(profile);
}

export function maybeAdvanceLevel(profile: ChildProfile): ChildProfile {
  const mastered = levelMasteredCount(profile, profile.currentLevel);
  if (mastered >= 40 && profile.currentLevel < LEVEL_COUNT) {
    return setProfileLevel(profile, profile.currentLevel + 1);
  }
  return profile;
}

export function masteryLabel(profile: ChildProfile): string {
  return `${masteredCount(profile)} / ${TOTAL_WORDS}`;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
