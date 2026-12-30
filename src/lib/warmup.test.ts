import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  beginPlayWarmup,
  attachPlayListening,
  getPlayListeningController,
  releasePlayListening,
  resetPlayWarmupForTests,
  stopPlayListening,
} from './playWarmup';
import { ContinuousListeningController } from './listening';
import type { RecognitionLike, RecognitionResultEvent } from './speech';
import {
  createIdleWarmup,
  isWarmupCounting,
  SET_INTERMISSION_MS,
  skipWarmupCountdown,
  startWarmupCountdown,
  tickWarmupCountdown,
  WARMUP_SECONDS,
  WARMUP_TICK_MS,
  warmupDurationMs,
  warmupMessage,
} from './warmup';

type FakeResult = {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string };
};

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
  private accumulated: FakeResult[] = [];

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

  emitAccumulated(transcripts: string[], isFinal: boolean, resultIndex?: number): void {
    const alternatives = transcripts.map((transcript) => ({ transcript }));
    const result: FakeResult = {
      isFinal,
      ...alternatives,
      length: alternatives.length,
    };
    const index = resultIndex ?? this.accumulated.length;
    if (index < this.accumulated.length) {
      this.accumulated[index] = result;
    } else {
      this.accumulated.push(result);
    }
    this.onresult?.({
      resultIndex: index,
      results: [...this.accumulated],
    });
  }

  emitError(error: string): void {
    this.onerror?.({ error });
  }
}

describe('10-second warmup countdown lifecycle', () => {
  it('starts at 10 and ticks down to Word 1 after ten seconds', () => {
    let state = startWarmupCountdown();
    expect(WARMUP_SECONDS).toBe(10);
    expect(WARMUP_TICK_MS).toBe(1000);
    expect(warmupDurationMs()).toBe(10000);
    expect(state).toEqual({ status: 'counting', remaining: 10 });
    expect(isWarmupCounting(state)).toBe(true);

    const seen = [state.remaining];
    for (let i = 0; i < 10; i += 1) {
      state = tickWarmupCountdown(state);
      if (state.status === 'counting') seen.push(state.remaining);
    }

    expect(seen).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(state).toEqual({ status: 'complete', remaining: 0 });
    expect(isWarmupCounting(state)).toBe(false);
    expect(tickWarmupCountdown(state)).toEqual(state);
  });

  it('lets Skip finish the countdown immediately from any remaining second', () => {
    let state = startWarmupCountdown();
    state = tickWarmupCountdown(state);
    state = tickWarmupCountdown(state);
    expect(state.remaining).toBe(8);
    state = skipWarmupCountdown(state);
    expect(state).toEqual({ status: 'complete', remaining: 0 });
    expect(skipWarmupCountdown(state)).toEqual(state);
    expect(createIdleWarmup().status).toBe('idle');
  });

  it('uses the kid-friendly warming-up message when speech is available', () => {
    expect(warmupMessage(true)).toBe('Get ready! Warming up the mic…');
    expect(warmupMessage(false)).toBe('Get ready!');
    expect(SET_INTERMISSION_MS).toBe(2000);
  });

  it('starts another 10-second countdown after returning from a bonus mini-game', () => {
    const initial = startWarmupCountdown();
    expect(initial.remaining).toBe(10);
    let afterBonus = startWarmupCountdown();
    const seen = [afterBonus.remaining];
    for (let i = 0; i < 10; i += 1) {
      afterBonus = tickWarmupCountdown(afterBonus);
      if (afterBonus.status === 'counting') seen.push(afterBonus.remaining);
    }
    expect(seen).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(skipWarmupCountdown(startWarmupCountdown()).status).toBe('complete');
  });
});

describe('soft-muted mic warmup during countdown', () => {
  afterEach(() => {
    resetPlayWarmupForTests();
    vi.useRealTimers();
  });

  it('starts the mic muted on Play and ignores countdown speech until Word 1', () => {
    const recognition = new FakeRecognition();
    const heard: string[] = [];
    const controller = beginPlayWarmup({
      locale: 'en-AU',
      createRecognition: () => recognition,
    });

    expect(controller).toBeInstanceOf(ContinuousListeningController);
    expect(controller?.isEnabled()).toBe(true);
    expect(controller?.isMuted()).toBe(true);
    expect(controller?.isRunning()).toBe(true);
    expect(recognition.startCount).toBe(1);

    const attached = attachPlayListening(
      {
        onHeard: (snapshot) => heard.push(snapshot.heard),
      },
      'en-AU',
    );
    expect(attached).toBe(controller);

    recognition.emitAccumulated(['hello', 'find'], true);
    expect(heard).toEqual([]);
    expect(controller?.isMuted()).toBe(true);
    expect(controller?.isRunning()).toBe(true);

    controller?.unmute();
    expect(controller?.isMuted()).toBe(false);
    recognition.emitAccumulated(['hello', 'find'], true, 0);
    expect(heard).toEqual([]);

    recognition.emitAccumulated(['look'], true);
    expect(heard).toEqual(['look']);
    stopPlayListening();
  });

  it('unmutes the already-running stream when Skip ends the countdown', () => {
    const recognition = new FakeRecognition();
    const heard: string[] = [];
    const controller = beginPlayWarmup({
      createRecognition: () => recognition,
    });
    attachPlayListening({ onHeard: (snapshot) => heard.push(snapshot.heard) }, 'en-AU');

    recognition.emitAccumulated(['ready'], false);
    const skipped = skipWarmupCountdown(startWarmupCountdown());
    expect(skipped.status).toBe('complete');
    controller?.unmute();

    expect(controller?.isRunning()).toBe(true);
    expect(recognition.stopCount).toBe(0);
    expect(recognition.startCount).toBe(1);
    recognition.emitAccumulated(['find'], true);
    expect(heard).toEqual(['find']);
    stopPlayListening();
  });

  it('keeps a StrictMode remount from dropping the warmed mic session', () => {
    vi.useFakeTimers();
    const recognition = new FakeRecognition();
    beginPlayWarmup({ createRecognition: () => recognition });
    attachPlayListening({ onHeard: () => undefined }, 'en-AU');
    releasePlayListening();
    attachPlayListening({ onHeard: () => undefined }, 'en-AU');
    vi.runAllTimers();
    expect(getPlayListeningController()?.isEnabled()).toBe(true);
    expect(getPlayListeningController()?.isMuted()).toBe(true);
    expect(recognition.startCount).toBe(1);
    stopPlayListening();
  });

  it('falls back without throwing when speech recognition is unavailable', () => {
    const controller = beginPlayWarmup({
      createRecognition: () => null,
    });
    expect(controller?.isEnabled()).toBe(false);
    stopPlayListening();
  });

  it('restarts muted warmup on the Keep Reading gesture after a bonus pause', () => {
    const recognition = new FakeRecognition();
    const heard: string[] = [];
    const controller = beginPlayWarmup({
      createRecognition: () => recognition,
    });
    attachPlayListening({ onHeard: (snapshot) => heard.push(snapshot.heard) }, 'en-AU');
    controller?.unmute();
    recognition.emitAccumulated(['find'], true);
    expect(heard).toEqual(['find']);

    controller?.pause();
    expect(controller?.isPaused()).toBe(true);
    expect(recognition.active).toBe(false);

    const warmed = beginPlayWarmup({ createRecognition: () => recognition });
    expect(warmed).toBe(controller);
    expect(warmed?.isPaused()).toBe(false);
    expect(warmed?.isMuted()).toBe(true);
    expect(warmed?.isRunning()).toBe(true);
    recognition.emitAccumulated(['find'], true);
    expect(heard).toEqual(['find']);

    warmed?.unmute();
    recognition.emitAccumulated(['make'], true);
    expect(heard).toEqual(['find', 'make']);
    stopPlayListening();
  });
});
