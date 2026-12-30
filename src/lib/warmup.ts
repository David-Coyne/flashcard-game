export const WARMUP_SECONDS = 10;
export const WARMUP_TICK_MS = 1000;
export const SET_INTERMISSION_MS = 2000;
export const SESSION_WORD_COUNT = 10;

export type WarmupStatus = 'idle' | 'counting' | 'complete';

export interface WarmupState {
  status: WarmupStatus;
  remaining: number;
}

export function createIdleWarmup(): WarmupState {
  return { status: 'idle', remaining: 0 };
}

export function startWarmupCountdown(seconds = WARMUP_SECONDS): WarmupState {
  const remaining = Math.max(1, Math.floor(seconds));
  return { status: 'counting', remaining };
}

export function tickWarmupCountdown(state: WarmupState): WarmupState {
  if (state.status !== 'counting') return state;
  if (state.remaining <= 1) return { status: 'complete', remaining: 0 };
  return { status: 'counting', remaining: state.remaining - 1 };
}

export function skipWarmupCountdown(state: WarmupState): WarmupState {
  if (state.status === 'complete') return state;
  return { status: 'complete', remaining: 0 };
}

export function isWarmupCounting(state: WarmupState): boolean {
  return state.status === 'counting';
}

export function warmupMessage(speechSupported: boolean): string {
  return speechSupported ? 'Get ready! Warming up the mic…' : 'Get ready!';
}

export function warmupDurationMs(seconds = WARMUP_SECONDS, tickMs = WARMUP_TICK_MS): number {
  return Math.max(1, Math.floor(seconds)) * tickMs;
}
