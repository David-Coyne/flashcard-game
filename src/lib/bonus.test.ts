import { describe, expect, it } from 'vitest';
import {
  applyCorrectTowardBonus,
  BONUS_GAME_EVERY,
  bonusCounterLabel,
  bonusProgressTowardNext,
  consumeBonusReward,
  pauseMicForBonusGame,
  recordMiniGameScore,
  resumeMicAfterBonusGame,
  resumeMicWarmupAfterBonusGame,
  shouldUnlockBonusGame,
} from './bonus';
import { ContinuousListeningController } from './listening';
import { createProfile, markWordResult, resetProfile } from './progress';
import type { RecognitionLike, RecognitionResultEvent } from './speech';
import {
  skipWarmupCountdown,
  startWarmupCountdown,
  tickWarmupCountdown,
  WARMUP_SECONDS,
} from './warmup';

class FakeRecognition implements RecognitionLike {
  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  startCount = 0;
  stopCount = 0;
  active = false;
  onresult: ((event: RecognitionResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;

  start(): void {
    this.startCount += 1;
    this.active = true;
  }

  stop(): void {
    this.stopCount += 1;
    if (!this.active) return;
    this.active = false;
    this.onend?.();
  }

  abort(): void {
    this.stop();
  }

  emitResult(transcripts: string[], isFinal: boolean): void {
    const alternatives = transcripts.map((transcript) => ({ transcript }));
    this.onresult?.({
      resultIndex: 0,
      results: [
        {
          isFinal,
          ...alternatives,
          length: alternatives.length,
        },
      ],
    });
  }
}

function markCorrectTimes(count: number) {
  let profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
  for (let i = 0; i < count; i += 1) {
    profile = markWordResult(profile, `word-${i}`, true, true);
  }
  return profile;
}

describe('20-correct bonus game milestone', () => {
  it('unlocks a bonus game every 20 correct words and wraps the counter', () => {
    expect(BONUS_GAME_EVERY).toBe(20);
    let profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
    expect(bonusCounterLabel(profile)).toBe('🎮 0/20');

    profile = markCorrectTimes(19);
    expect(profile.bonusCorrectTotal).toBe(19);
    expect(profile.bonusRewardPending).toBe(false);
    expect(bonusProgressTowardNext(profile)).toBe(19);
    expect(bonusCounterLabel(profile)).toBe('🎮 19/20');

    profile = markWordResult(profile, 'twenty', true, true);
    expect(profile.bonusCorrectTotal).toBe(20);
    expect(profile.bonusRewardPending).toBe(true);
    expect(shouldUnlockBonusGame(profile.bonusCorrectTotal)).toBe(true);
    expect(bonusCounterLabel(profile)).toBe('🎮 20/20');

    profile = consumeBonusReward(profile);
    expect(profile.bonusRewardPending).toBe(false);
    expect(bonusCounterLabel(profile)).toBe('🎮 0/20');

    for (let i = 0; i < 20; i += 1) {
      profile = markWordResult(profile, `next-${i}`, true, true);
    }
    expect(profile.bonusCorrectTotal).toBe(40);
    expect(profile.bonusRewardPending).toBe(true);
    profile = consumeBonusReward(profile);
    expect(bonusCounterLabel(profile)).toBe('🎮 0/20');

    for (let i = 0; i < 20; i += 1) {
      profile = markWordResult(profile, `later-${i}`, true, true);
    }
    expect(profile.bonusCorrectTotal).toBe(60);
    expect(profile.bonusRewardPending).toBe(true);
    expect(bonusCounterLabel(consumeBonusReward(profile))).toBe('🎮 0/20');
  });

  it('does not count misses toward the bonus game', () => {
    let profile = createProfile('son1', 'Ari', '🐨', '#0f9d8e');
    profile = markWordResult(profile, 'the', false, false);
    expect(profile.bonusCorrectTotal).toBe(0);
    expect(applyCorrectTowardBonus(profile).bonusCorrectTotal).toBe(1);
  });

  it('clears the bonus counter and mini-game bests when an account is reset', () => {
    let profile = markCorrectTimes(20);
    profile = recordMiniGameScore(profile, 'outbackJump', 180).profile;
    profile = recordMiniGameScore(profile, 'starBlasters', 240).profile;
    expect(profile.miniGameBests.outbackJump).toBe(180);
    expect(profile.miniGameBests.starBlasters).toBe(240);

    const reset = resetProfile({ ...profile, name: 'Ari', avatar: '🦊' });
    expect(reset.bonusCorrectTotal).toBe(0);
    expect(reset.bonusRewardPending).toBe(false);
    expect(reset.miniGameBests.outbackJump).toBe(0);
    expect(reset.miniGameBests.starBlasters).toBe(0);
    expect(reset.unlockedGames).toEqual(['outbackJump', 'starBlasters']);
    expect(reset.name).toBe('Ari');
    expect(reset.avatar).toBe('🦊');
  });

  it('records a new personal best only when the score is higher', () => {
    let profile = createProfile('son2', 'Ned', '🦘', '#f08a24');
    let result = recordMiniGameScore(profile, 'outbackJump', 90);
    expect(result.isNewBest).toBe(true);
    profile = result.profile;
    result = recordMiniGameScore(profile, 'outbackJump', 70);
    expect(result.isNewBest).toBe(false);
    expect(result.profile.miniGameBests.outbackJump).toBe(90);
  });
});

describe('mic pause and resume around the mini-game', () => {
  it('pauses recognition for the bonus game and resumes it afterwards', () => {
    const recognition = new FakeRecognition();
    const controller = new ContinuousListeningController(
      { onHeard: () => undefined },
      { createRecognition: () => recognition },
    );
    controller.enable();
    expect(controller.isRunning()).toBe(true);

    const shouldResume = pauseMicForBonusGame(controller, true);
    expect(shouldResume).toBe(true);
    expect(controller.isPaused()).toBe(true);
    expect(controller.isRunning()).toBe(false);
    expect(recognition.stopCount).toBe(1);

    expect(resumeMicAfterBonusGame(controller, shouldResume)).toBe(true);
    expect(controller.isPaused()).toBe(false);
    expect(controller.isRunning()).toBe(true);
    expect(recognition.startCount).toBe(2);
    controller.disable();
  });

  it('does not resume the mic if it was already paused before the bonus game', () => {
    const recognition = new FakeRecognition();
    const controller = new ContinuousListeningController(
      { onHeard: () => undefined },
      { createRecognition: () => recognition },
    );
    controller.enable();
    const shouldResume = pauseMicForBonusGame(controller, false);
    expect(shouldResume).toBe(false);
    expect(controller.isPaused()).toBe(false);
    expect(resumeMicAfterBonusGame(controller, shouldResume)).toBe(false);
    expect(controller.isRunning()).toBe(true);
    controller.disable();
  });

  it('restarts a muted 10-second warmup after Keep Reading or leaving the bonus picker', () => {
    const recognition = new FakeRecognition();
    const heard: string[] = [];
    const controller = new ContinuousListeningController(
      { onHeard: (snapshot) => heard.push(snapshot.heard) },
      { createRecognition: () => recognition },
    );
    controller.enable();
    const shouldResume = pauseMicForBonusGame(controller, true);
    expect(shouldResume).toBe(true);
    expect(controller.isPaused()).toBe(true);

    let warmup = startWarmupCountdown();
    expect(WARMUP_SECONDS).toBe(10);
    expect(warmup).toEqual({ status: 'counting', remaining: 10 });
    expect(resumeMicWarmupAfterBonusGame(controller, shouldResume)).toBe(true);
    expect(controller.isPaused()).toBe(false);
    expect(controller.isMuted()).toBe(true);
    expect(controller.isRunning()).toBe(true);
    expect(recognition.startCount).toBe(2);

    recognition.emitResult(['find'], true);
    expect(heard).toEqual([]);

    for (let i = 0; i < 10; i += 1) warmup = tickWarmupCountdown(warmup);
    expect(warmup.status).toBe('complete');
    controller.unmute();
    expect(controller.isMuted()).toBe(false);
    recognition.emitResult(['make'], true);
    expect(heard).toEqual(['make']);
    controller.disable();
  });

  it('lets Skip end the post-bonus warmup and unmute the warmed mic', () => {
    const recognition = new FakeRecognition();
    const heard: string[] = [];
    const controller = new ContinuousListeningController(
      { onHeard: (snapshot) => heard.push(snapshot.heard) },
      { createRecognition: () => recognition },
    );
    controller.enable();
    const shouldResume = pauseMicForBonusGame(controller, true);
    resumeMicWarmupAfterBonusGame(controller, shouldResume);

    const skipped = skipWarmupCountdown(startWarmupCountdown());
    expect(skipped).toEqual({ status: 'complete', remaining: 0 });
    recognition.emitResult(['ready'], true);
    expect(heard).toEqual([]);
    controller.unmute();
    recognition.emitResult(['look'], true);
    expect(heard).toEqual(['look']);
    controller.disable();
  });
});
