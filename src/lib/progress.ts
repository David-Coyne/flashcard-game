import { LEVEL_COUNT, SIGHT_WORDS, TOTAL_WORDS, wordsForLevel } from '../data/sightWords';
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

export function pickSessionWords(profile: ChildProfile, count = 10): string[] {
  const levelWords = [...wordsForLevel(profile.currentLevel)];
  const practice = levelWords.filter((word) => getWordProgress(profile, word).status === 'practice');
  const unseen = levelWords.filter((word) => getWordProgress(profile, word).status === 'unseen');
  const mastered = levelWords.filter((word) => getWordProgress(profile, word).status === 'mastered');

  const queue = [...shuffle(practice), ...shuffle(unseen), ...shuffle(mastered)];
  return queue.slice(0, Math.min(count, queue.length));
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
