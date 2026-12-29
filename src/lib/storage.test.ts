import { beforeEach, describe, expect, it } from 'vitest';
import { markWordResult } from './progress';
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

  it('defaults missing listening sensitivity to kid-friendly Aussie and persists Strict', () => {
    const legacy = createDefaultState();
    const parsed = importState(
      JSON.stringify({
        ...legacy,
        settings: { locale: 'en-AU', maxAttempts: 3, muted: false, speakOnMiss: true },
      }),
    );
    expect(parsed.settings.listeningSensitivity).toBe('aussie');

    const strict = {
      ...legacy,
      settings: { ...legacy.settings, listeningSensitivity: 'strict' as const },
    };
    saveState(strict);
    expect(loadState().settings.listeningSensitivity).toBe('strict');
  });
});
