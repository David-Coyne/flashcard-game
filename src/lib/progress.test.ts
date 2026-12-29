import { describe, expect, it } from 'vitest';
import { wordsForLevel } from '../data/sightWords';
import {
  allWordsMastered,
  createProfile,
  levelFullySeen,
  markWordResult,
  prepareNextSessionBatch,
  shouldAutoContinue,
} from './progress';

function masterWords(profile: ReturnType<typeof createProfile>, words: readonly string[]) {
  return words.reduce((current, word) => markWordResult(current, word, true, true), profile);
}

describe('auto-continue to the next 10 sight words', () => {
  it('defaults to continuing unless every word is mastered', () => {
    const profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
    expect(shouldAutoContinue(true, profile)).toBe(true);
    expect(shouldAutoContinue(false, profile)).toBe(false);
  });

  it('serves the next 10 words from the same level after a set', () => {
    let profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
    const firstTen = wordsForLevel(1).slice(0, 10);
    profile = masterWords(profile, firstTen);

    const next = prepareNextSessionBatch(profile);
    expect(next.finishedAll).toBe(false);
    expect(next.profile.currentLevel).toBe(1);
    expect(next.words).toHaveLength(10);
    expect(next.words.every((word) => wordsForLevel(1).includes(word))).toBe(true);
    expect(next.words.some((word) => firstTen.includes(word))).toBe(false);
  });

  it('advances into the next level after the last words of a 50-word level', () => {
    let profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
    profile = masterWords(profile, wordsForLevel(1));
    expect(levelFullySeen(profile, 1)).toBe(true);

    const next = prepareNextSessionBatch(profile);
    expect(next.finishedAll).toBe(false);
    expect(next.profile.currentLevel).toBe(2);
    expect(next.words).toHaveLength(10);
    expect(next.words.every((word) => wordsForLevel(2).includes(word))).toBe(true);
  });

  it('advances after a level is fully seen even if some words still need practice', () => {
    let profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
    const levelWords = wordsForLevel(1);
    profile = masterWords(profile, levelWords.slice(0, 40));
    profile = levelWords.slice(40).reduce(
      (current, word) => markWordResult(current, word, false, false),
      profile,
    );
    expect(levelFullySeen(profile, 1)).toBe(true);

    const next = prepareNextSessionBatch(profile);
    expect(next.profile.currentLevel).toBe(2);
    expect(next.words.every((word) => wordsForLevel(2).includes(word))).toBe(true);
  });

  it('stops auto-continue when all 1,000 words are mastered', () => {
    let profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
    for (let level = 1; level <= 20; level += 1) {
      profile = masterWords(profile, wordsForLevel(level));
    }
    profile = { ...profile, currentLevel: 20 };
    expect(allWordsMastered(profile)).toBe(true);
    expect(shouldAutoContinue(true, profile)).toBe(false);

    const next = prepareNextSessionBatch(profile);
    expect(next.finishedAll).toBe(true);
    expect(next.words).toEqual([]);
  });
});
