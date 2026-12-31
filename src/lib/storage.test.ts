import { beforeEach, describe, expect, it } from 'vitest';
import { markWordResult, resetProfile, startSession } from './progress';
import {
  createDefaultState,
  exportState,
  importState,
  loadState,
  saveState,
  updateProfile,
} from './storage';
import { STORAGE_KEY } from './types';

describe('two-profile persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts with two independent default profiles', () => {
    const state = createDefaultState();
    expect(state.profiles.son1.name).toBe('Son 1');
    expect(state.profiles.son2.name).toBe('Son 2');
    expect(state.settings.locale).toBe('en-AU');
    expect(state.settings.maxAttempts).toBe(3);
    expect(state.settings.listeningSensitivity).toBe('aussie');
    expect(state.settings.autoContinue).toBe(true);
    expect(state.settings.parentHelpEnabled).toBe(true);
  });

  it('keeps mastery, practice words, and stats isolated per child', () => {
    let state = createDefaultState();
    state = updateProfile(state, 'son1', (profile) => markWordResult(profile, 'the', true, true));
    state = updateProfile(state, 'son2', (profile) => markWordResult(profile, 'said', false, false));

    expect(state.profiles.son1.words.the.status).toBe('mastered');
    expect(state.profiles.son1.words.said).toBeUndefined();
    expect(state.profiles.son2.words.said.status).toBe('practice');
    expect(state.profiles.son2.words.the).toBeUndefined();
    expect(state.profiles.son1.stars).toBeGreaterThan(0);
    expect(state.profiles.son2.stars).toBe(0);
  });

  it('round-trips localStorage and JSON export/import without mixing profiles', () => {
    let state = createDefaultState();
    state = updateProfile(state, 'son1', (profile) => ({
      ...markWordResult(profile, 'mum', true, true),
      name: 'Ari',
      currentLevel: 3,
    }));
    state = updateProfile(state, 'son2', (profile) => ({
      ...markWordResult(profile, 'dad', false, false),
      name: 'Ned',
      currentLevel: 2,
    }));

    saveState(state);
    const loaded = loadState();
    expect(loaded.profiles.son1.name).toBe('Ari');
    expect(loaded.profiles.son2.name).toBe('Ned');
    expect(loaded.profiles.son1.words.mum.status).toBe('mastered');
    expect(loaded.profiles.son2.words.dad.status).toBe('practice');
    expect(loaded.profiles.son1.currentLevel).toBe(3);
    expect(loaded.profiles.son2.currentLevel).toBe(2);

    const imported = importState(exportState(loaded));
    expect(imported.profiles.son1.words.mum.status).toBe('mastered');
    expect(imported.profiles.son2.words.mum).toBeUndefined();
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy();
  });

  it('resets one profile to Level 1 without touching the other boy or the kept name and avatar', () => {
    let state = createDefaultState();
    state = updateProfile(state, 'son1', (profile) =>
      startSession({
        ...markWordResult(profile, 'the', true, true),
        name: 'Ari',
        avatar: '🦊',
        currentLevel: 4,
        stars: 12,
        streak: 5,
        bestStreak: 7,
      }),
    );
    state = updateProfile(state, 'son1', (profile) => markWordResult(profile, 'said', false, false));
    state = updateProfile(state, 'son2', (profile) => ({
      ...markWordResult(profile, 'mum', true, true),
      name: 'Ned',
      currentLevel: 3,
    }));

    const son2Before = state.profiles.son2;
    state = updateProfile(state, 'son1', resetProfile);

    expect(state.profiles.son1.name).toBe('Ari');
    expect(state.profiles.son1.avatar).toBe('🦊');
    expect(state.profiles.son1.color).toBe('#0f9d8e');
    expect(state.profiles.son1.currentLevel).toBe(1);
    expect(state.profiles.son1.stars).toBe(0);
    expect(state.profiles.son1.streak).toBe(0);
    expect(state.profiles.son1.bestStreak).toBe(0);
    expect(state.profiles.son1.words).toEqual({});
    expect(state.profiles.son1.sessionStats).toEqual({
      sessions: 0,
      wordsAttempted: 0,
      wordsCorrect: 0,
    });
    expect(state.profiles.son1.bonusCorrectTotal).toBe(0);
    expect(state.profiles.son1.bonusRewardPending).toBe(false);
    expect(state.profiles.son1.miniGameBests.outbackJump).toBe(0);
    expect(state.profiles.son1.miniGameBests.starBlasters).toBe(0);
    expect(state.profiles.son2).toEqual(son2Before);
    expect(state.profiles.son2.name).toBe('Ned');
    expect(state.profiles.son2.words.mum.status).toBe('mastered');
  });

  it('defaults missing listening sensitivity to kid-friendly Aussie and persists Strict', () => {
    const legacy = createDefaultState();
    const parsed = importState(
      JSON.stringify({
        ...legacy,
        settings: { locale: 'en-AU', maxAttempts: 3, muted: false, speakOnMiss: true },
      }),
    );
    expect(parsed.settings.listeningSensitivity).toBe('aussie');
    expect(parsed.settings.autoContinue).toBe(true);

    const strict = {
      ...legacy,
      settings: { ...legacy.settings, listeningSensitivity: 'strict' as const },
    };
    saveState(strict);
    expect(loadState().settings.listeningSensitivity).toBe('strict');
  });

  it('defaults auto-continue on and persists an explicit off setting', () => {
    const legacy = createDefaultState();
    const parsed = importState(
      JSON.stringify({
        ...legacy,
        settings: { locale: 'en-AU', maxAttempts: 3, muted: false, speakOnMiss: true },
      }),
    );
    expect(parsed.settings.autoContinue).toBe(true);

    const stopped = {
      ...legacy,
      settings: { ...legacy.settings, autoContinue: false },
    };
    saveState(stopped);
    expect(loadState().settings.autoContinue).toBe(false);
  });
});
