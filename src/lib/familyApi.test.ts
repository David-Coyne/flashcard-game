import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearGuestChoice,
  loadGuestChoice,
  saveGuestChoice,
  shouldShowLaunchSignIn,
} from './familyApi';

describe('guest launch choice', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows sign-in on first launch and remembers Continue as guest', () => {
    expect(shouldShowLaunchSignIn(null, loadGuestChoice())).toBe(true);
    saveGuestChoice();
    expect(loadGuestChoice()).toBe(true);
    expect(shouldShowLaunchSignIn(null, loadGuestChoice())).toBe(false);
    expect(shouldShowLaunchSignIn({ token: 't', username: 'family' }, false)).toBe(false);
    clearGuestChoice();
    expect(loadGuestChoice()).toBe(false);
  });
});
