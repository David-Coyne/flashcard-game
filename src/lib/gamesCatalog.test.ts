import { describe, expect, it } from 'vitest';
import { markWordResult, createProfile, resumeOrPickSession, withActiveSession } from './progress';
import { newlyUnlockedGame, nextGameUnlock, unlockedGamesFor } from './gamesCatalog';

describe('mini-game unlocks every 100 correct words', () => {
  it('starts with the two starter games and unlocks Balloon Pop at 100', () => {
    expect(unlockedGamesFor(0)).toEqual(['outbackJump', 'starBlasters']);
    expect(newlyUnlockedGame(99, 100)).toBe('balloonPop');
    expect(unlockedGamesFor(100)).toContain('balloonPop');

    let profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
    for (let i = 0; i < 100; i += 1) {
      profile = markWordResult(profile, `word-${i}`, true, true);
    }
    expect(profile.bonusCorrectTotal).toBe(100);
    expect(profile.unlockedGames).toContain('balloonPop');
    expect(profile.pendingGameUnlock).toBe('balloonPop');
    expect(profile.bonusRewardPending).toBe(true);
    expect(nextGameUnlock(profile)?.game.id).toBe('koalaCatch');
  });

  it('resumes the saved place in a set of 10', () => {
    let profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
    profile = withActiveSession(profile, {
      words: ['the', 'to', 'and', 'a', 'I'],
      index: 3,
      setCorrect: 2,
    });
    expect(resumeOrPickSession(profile)).toEqual({
      words: ['the', 'to', 'and', 'a', 'I'],
      index: 3,
      setCorrect: 2,
    });
  });
});
