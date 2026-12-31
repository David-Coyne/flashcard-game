import {
  emptyMiniGameBests,
  newlyUnlockedGame,
  unlockedGamesFor,
} from './gamesCatalog';
import type { ChildProfile, MiniGameId } from './types';

export { emptyMiniGameBests };
export const BONUS_GAME_EVERY = 20;
export const BONUS_GAME_DURATION_MS = 38000;

export interface BonusMicController {
  isEnabled(): boolean;
  isPaused(): boolean;
  isRunning(): boolean;
  pause(): void;
  resume(): void;
  resumeWarmup(): void;
}

export function bonusProgressTowardNext(profile: Pick<ChildProfile, 'bonusCorrectTotal' | 'bonusRewardPending'>): number {
  if (profile.bonusRewardPending) return BONUS_GAME_EVERY;
  return profile.bonusCorrectTotal % BONUS_GAME_EVERY;
}

export function bonusCounterLabel(
  profile: Pick<ChildProfile, 'bonusCorrectTotal' | 'bonusRewardPending'>,
): string {
  return `🎮 ${bonusProgressTowardNext(profile)}/${BONUS_GAME_EVERY}`;
}

export function shouldUnlockBonusGame(bonusCorrectTotal: number): boolean {
  return bonusCorrectTotal > 0 && bonusCorrectTotal % BONUS_GAME_EVERY === 0;
}

export function applyCorrectTowardBonus(profile: ChildProfile): ChildProfile {
  const previousTotal = profile.bonusCorrectTotal;
  const bonusCorrectTotal = previousTotal + 1;
  const unlockedGames = unlockedGamesFor(bonusCorrectTotal);
  const justUnlocked = newlyUnlockedGame(previousTotal, bonusCorrectTotal);
  return {
    ...profile,
    bonusCorrectTotal,
    bonusRewardPending: profile.bonusRewardPending || shouldUnlockBonusGame(bonusCorrectTotal),
    unlockedGames,
    pendingGameUnlock: profile.pendingGameUnlock ?? justUnlocked,
  };
}

export function consumeBonusReward(profile: ChildProfile): ChildProfile {
  return {
    ...profile,
    bonusRewardPending: false,
  };
}

export function consumeGameUnlock(profile: ChildProfile): ChildProfile {
  return {
    ...profile,
    pendingGameUnlock: null,
  };
}

export function recordMiniGameScore(
  profile: ChildProfile,
  gameId: MiniGameId,
  score: number,
): { profile: ChildProfile; isNewBest: boolean } {
  const safeScore = Math.max(0, Math.floor(score));
  const previous = profile.miniGameBests[gameId] ?? 0;
  const isNewBest = safeScore > previous;
  return {
    isNewBest,
    profile: {
      ...profile,
      miniGameBests: {
        ...profile.miniGameBests,
        [gameId]: Math.max(previous, safeScore),
      },
    },
  };
}

export function pauseMicForBonusGame(
  controller: BonusMicController | null,
  micOn: boolean,
): boolean {
  if (!controller || !micOn || !controller.isEnabled()) return false;
  controller.pause();
  return true;
}

export function resumeMicAfterBonusGame(
  controller: BonusMicController | null,
  shouldResume: boolean,
): boolean {
  if (!controller || !shouldResume || !controller.isEnabled()) return false;
  controller.resume();
  return true;
}

export function resumeMicWarmupAfterBonusGame(
  controller: BonusMicController | null,
  shouldResume: boolean,
): boolean {
  if (!controller || !shouldResume || !controller.isEnabled()) return false;
  controller.resumeWarmup();
  return true;
}
