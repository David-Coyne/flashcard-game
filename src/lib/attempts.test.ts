import { describe, expect, it } from 'vitest';
import {
  createAttemptState,
  encouragement,
  recordAttempt,
  remainingAttempts,
} from './attempts';
import {
  createProfile,
  markWordResult,
  maybeAdvanceLevel,
  setProfileLevel,
} from './progress';
import { wordsForLevel } from '../data/sightWords';

describe('attempts and progression', () => {
  it('gives a couple of goes before marking a word for practice', () => {
    let state = createAttemptState(3);
    expect(remainingAttempts(state)).toBe(3);

    let result = recordAttempt(state, false);
    expect(result.outcome).toBe('retry');
    expect(remainingAttempts(result.state)).toBe(2);
    expect(encouragement(2)).toContain('2 tries left');

    result = recordAttempt(result.state, false);
    expect(result.outcome).toBe('retry');
    expect(remainingAttempts(result.state)).toBe(1);

    result = recordAttempt(result.state, false);
    expect(result.outcome).toBe('exhausted');
    expect(remainingAttempts(result.state)).toBe(0);
  });

  it('marks a correct pronunciation immediately', () => {
    const result = recordAttempt(createAttemptState(3), true);
    expect(result.outcome).toBe('correct');
  });

  it('supports a 2-try setting', () => {
    const first = recordAttempt(createAttemptState(2), false);
    expect(first.outcome).toBe('retry');
    const second = recordAttempt(first.state, false);
    expect(second.outcome).toBe('exhausted');
  });

  it('tracks mastered words, practice words, stars, and streaks', () => {
    let profile = createProfile('son1', 'Son 1', '🐨', '#0f9d8e');
    profile = markWordResult(profile, 'the', true, true);
    expect(profile.words.the.status).toBe('mastered');
    expect(profile.stars).toBe(2);
    expect(profile.streak).toBe(1);

    profile = markWordResult(profile, 'said', false, false);
    expect(profile.words.said.status).toBe('practice');
    expect(profile.streak).toBe(0);
  });

  it('advances a level after most words in that level are mastered', () => {
    let profile = createProfile('son1', 'Son 1', '🐨', '#0f9d8e');
    for (const word of wordsForLevel(1).slice(0, 40)) {
      profile = markWordResult(profile, word, true, true);
    }
    profile = maybeAdvanceLevel(profile);
    expect(profile.currentLevel).toBe(2);
    profile = setProfileLevel(profile, 7);
    expect(profile.currentLevel).toBe(7);
  });
});
