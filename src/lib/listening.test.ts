import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  classifySpeechResult,
  ContinuousListeningController,
  POST_ADVANCE_COOLDOWN_MS,
  readRecognitionEvent,
  RESTART_DELAY_MS,
} from './listening';
import type { RecognitionLike, RecognitionResultEvent } from './speech';

class FakeRecognition implements RecognitionLike {
  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  startCount = 0;
  active = false;
  onresult: ((event: RecognitionResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;

  start(): void {
    this.startCount += 1;
    this.active = true;
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    this.onend?.();
  }

  abort(): void {
    this.stop();
  }

  emitResult(transcripts: string[], isFinal: boolean): void {
    const alternatives = transcripts.map((transcript) => ({ transcript }));
    const result = {
      isFinal,
      ...alternatives,
      length: alternatives.length,
    };
    this.onresult?.({
      resultIndex: 0,
      results: [result],
    });
  }

  emitError(error: string): void {
    this.onerror?.({ error });
  }

  emitEnd(): void {
    this.active = false;
    this.onend?.();
  }
}

function createHarness(locale = 'en-AU') {
  const recognition = new FakeRecognition();
  const heard: Array<{ text: string; isFinal: boolean; transcripts: string[] }> = [];
  const fatals: string[] = [];
  const controller = new ContinuousListeningController(
    {
      onHeard: (snapshot) => {
        heard.push({
          text: snapshot.heard,
          isFinal: snapshot.isFinal,
          transcripts: snapshot.transcripts,
        });
      },
      onFatalError: (error) => fatals.push(error),
    },
    {
      locale,
      createRecognition: (requestedLocale) => {
        recognition.lang = requestedLocale;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 10;
        return recognition;
      },
    },
  );
  return { recognition, heard, fatals, controller };
}

describe('continuous listening lifecycle', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('configures Web Speech API for continuous Australian listening', () => {
    const { recognition, controller } = createHarness();
    controller.enable();
    expect(recognition.lang).toBe('en-AU');
    expect(recognition.continuous).toBe(true);
    expect(recognition.interimResults).toBe(true);
    expect(recognition.maxAlternatives).toBe(10);
    expect(recognition.startCount).toBe(1);
    controller.disable();
  });

  it('automatically restarts after onend while the mic stays on', () => {
    vi.useFakeTimers();
    const { recognition, controller } = createHarness();
    controller.enable();
    recognition.emitEnd();
    expect(recognition.startCount).toBe(1);
    vi.advanceTimersByTime(RESTART_DELAY_MS);
    expect(recognition.startCount).toBe(2);
    expect(controller.isEnabled()).toBe(true);
    controller.disable();
  });

  it('handles no-speech and aborted without dropping out of listening mode', () => {
    vi.useFakeTimers();
    const { recognition, controller, fatals } = createHarness();
    controller.enable();
    recognition.emitError('no-speech');
    recognition.emitEnd();
    vi.advanceTimersByTime(RESTART_DELAY_MS);
    expect(controller.isEnabled()).toBe(true);
    expect(fatals).toEqual([]);
    expect(recognition.startCount).toBe(2);

    recognition.emitError('aborted');
    recognition.emitEnd();
    vi.advanceTimersByTime(RESTART_DELAY_MS);
    expect(controller.isEnabled()).toBe(true);
    expect(recognition.startCount).toBe(3);
    controller.disable();
  });

  it('pauses during TTS or celebration and does not restart until resumed', () => {
    vi.useFakeTimers();
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    controller.pause();
    recognition.emitResult(['find'], true);
    expect(heard).toEqual([]);
    vi.advanceTimersByTime(RESTART_DELAY_MS + 50);
    expect(recognition.startCount).toBe(1);
    expect(controller.isPaused()).toBe(true);

    controller.resume();
    expect(controller.isPaused()).toBe(false);
    expect(recognition.startCount).toBe(2);
    recognition.emitResult(['find'], true);
    expect(heard).toHaveLength(1);
    controller.disable();
  });

  it('ignores residual speech during the post-advance cooldown', () => {
    vi.useFakeTimers();
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    controller.notifyCardAdvanced();
    recognition.emitResult(['find'], true);
    expect(heard).toEqual([]);
    vi.advanceTimersByTime(POST_ADVANCE_COOLDOWN_MS - 1);
    recognition.emitResult(['find'], true);
    expect(heard).toEqual([]);
    vi.advanceTimersByTime(1);
    recognition.emitResult(['look'], true);
    expect(heard).toHaveLength(1);
    expect(heard[0]?.text).toBe('look');
    controller.disable();
  });

  it('stops listening and reports a fatal microphone permission error', () => {
    const { recognition, controller, fatals } = createHarness();
    controller.enable();
    recognition.emitError('not-allowed');
    expect(controller.isEnabled()).toBe(false);
    expect(fatals).toEqual(['not-allowed']);
  });
});

describe('speech result decisions', () => {
  it('awards an instant tick on an interim match', () => {
    expect(
      classifySpeechResult({
        target: 'find',
        transcripts: ['find'],
        isFinal: false,
        sensitivity: 'aussie',
      }),
    ).toBe('match');
  });

  it('does not burn a try on an interim non-match or silence', () => {
    expect(
      classifySpeechResult({
        target: 'find',
        transcripts: ['fi'],
        isFinal: false,
      }),
    ).toBe('heard');
    expect(
      classifySpeechResult({
        target: 'find',
        transcripts: [],
        isFinal: true,
      }),
    ).toBe('ignore');
  });

  it('counts a wrong try only on a final non-matching utterance', () => {
    expect(
      classifySpeechResult({
        target: 'find',
        transcripts: ['funny'],
        isFinal: true,
      }),
    ).toBe('miss');
  });

  it('inspects every recognition alternative, including phrase tokens', () => {
    const snapshot = readRecognitionEvent({
      resultIndex: 0,
      results: [
        {
          isFinal: false,
          length: 3,
          0: { transcript: 'um' },
          1: { transcript: 'um find' },
          2: { transcript: "that's find" },
        },
      ],
    });
    expect(snapshot.transcripts).toEqual(['um', 'um find', "that's find"]);
    expect(
      classifySpeechResult({
        target: 'find',
        transcripts: snapshot.transcripts,
        isFinal: false,
      }),
    ).toBe('match');
  });

  it('ignores speech while paused or cooling down', () => {
    expect(
      classifySpeechResult({
        target: 'find',
        transcripts: ['find'],
        isFinal: true,
        paused: true,
      }),
    ).toBe('ignore');
    expect(
      classifySpeechResult({
        target: 'find',
        transcripts: ['find'],
        isFinal: false,
        coolingDown: true,
      }),
    ).toBe('ignore');
  });
});
