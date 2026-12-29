export type AttemptOutcome = 'correct' | 'retry' | 'exhausted';

export interface AttemptState {
  maxAttempts: 2 | 3;
  used: number;
}

export function createAttemptState(maxAttempts: 2 | 3 = 3): AttemptState {
  return { maxAttempts, used: 0 };
}

export function remainingAttempts(state: AttemptState): number {
  return Math.max(0, state.maxAttempts - state.used);
}

export function recordAttempt(
  state: AttemptState,
  matched: boolean,
): { state: AttemptState; outcome: AttemptOutcome } {
  if (matched) {
    return { state: { ...state, used: state.used + 1 }, outcome: 'correct' };
  }
  const used = state.used + 1;
  const next = { ...state, used };
  if (used >= state.maxAttempts) {
    return { state: next, outcome: 'exhausted' };
  }
  return { state: next, outcome: 'retry' };
}

export function encouragement(remaining: number): string {
  if (remaining <= 0) return 'Nice try!';
  if (remaining === 1) return 'Almost! Have another go — 1 try left';
  return `Almost! Have another go — ${remaining} tries left`;
}
