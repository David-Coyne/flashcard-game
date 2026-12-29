import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  classifySpeechResult,
  ContinuousListeningController,
  isLeftoverPreviousSpeech,
  isRepeatedCorrectWord,
  POST_ADVANCE_DEBOUNCE_MS,
  readRecognitionEvent,
  remainderAfterConsumed,
  RESTART_DELAY_MS,
  shouldHoldForSoundingOut,
  SUCCESS_ADVANCE_MS,
} from './listening';
import { createAttemptState, recordAttempt } from './attempts';
import type { RecognitionLike, RecognitionResultEvent } from './speech';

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

  emitAccumulatedEvent(resultIndex: number): void {
    this.onresult?.({
      resultIndex,
      results: [...this.accumulated],
    });
  }

  emitError(error: string): void {
    this.onerror?.({ error });
  }

  emitEnd(): void {
    this.active = false;
    this.accumulated = [];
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

  it('pauses during TTS and does not restart until resumed', () => {
    vi.useFakeTimers();
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    controller.pause();
    recognition.emitResult(['find'], true);
    expect(heard).toEqual([]);
    vi.advanceTimersByTime(RESTART_DELAY_MS + 50);
    expect(recognition.startCount).toBe(1);
    expect(controller.isPaused()).toBe(true);
    expect(recognition.stopCount).toBe(1);

    controller.resume();
    expect(controller.isPaused()).toBe(false);
    expect(recognition.startCount).toBe(2);
    recognition.emitResult(['find'], true);
    expect(heard).toHaveLength(1);
    controller.disable();
  });

  it('keeps the mic stream running across a normal success card transition', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], true);
    expect(heard).toHaveLength(1);

    controller.mute();
    expect(controller.isMuted()).toBe(true);
    expect(controller.isRunning()).toBe(true);
    expect(recognition.active).toBe(true);
    expect(recognition.stopCount).toBe(0);
    recognition.emitAccumulated(['find'], true);

    controller.notifyCardAdvanced('find');
    controller.unmute();
    expect(controller.isMuted()).toBe(false);
    expect(controller.isPaused()).toBe(false);
    expect(controller.isRunning()).toBe(true);
    expect(recognition.stopCount).toBe(0);
    expect(recognition.startCount).toBe(1);
    expect(recognition.active).toBe(true);
    expect(heard).toHaveLength(1);
    controller.disable();
  });

  it('ignores leftover previous-word speech and accepts the new card immediately', () => {
    vi.useFakeTimers();
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], true);
    controller.mute();
    controller.notifyCardAdvanced('find');
    controller.unmute();

    recognition.emitAccumulatedEvent(0);
    expect(heard).toHaveLength(1);

    vi.advanceTimersByTime(150);
    recognition.emitAccumulated(['look'], true);
    expect(heard).toHaveLength(2);
    expect(heard[1]?.text).toBe('look');
    expect(POST_ADVANCE_DEBOUNCE_MS).toBeLessThanOrEqual(150);
    expect(SUCCESS_ADVANCE_MS).toBeGreaterThanOrEqual(450);
    expect(SUCCESS_ADVANCE_MS).toBeLessThanOrEqual(500);
    controller.disable();
  });

  it('does not leak accumulated transcripts from earlier cards in one session', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], true);
    controller.notifyCardAdvanced('find');

    recognition.emitAccumulatedEvent(0);
    expect(heard).toHaveLength(1);

    recognition.emitAccumulated(['look'], true);
    expect(heard).toHaveLength(2);
    expect(heard[1]?.transcripts).toEqual(['look']);
    expect(heard[1]?.text).toBe('look');

    controller.notifyCardAdvanced('look');
    recognition.emitAccumulatedEvent(0);
    expect(heard).toHaveLength(2);

    recognition.emitAccumulated(['said'], true);
    expect(heard).toHaveLength(3);
    expect(heard[2]?.transcripts).toEqual(['said']);
    expect(heard[2]?.text).toBe('said');
    controller.disable();
  });

  it('stops listening and reports a fatal microphone permission error', () => {
    const { recognition, controller, fatals } = createHarness();
    controller.enable();
    recognition.emitError('not-allowed');
    expect(controller.isEnabled()).toBe(false);
    expect(fatals).toEqual(['not-allowed']);
  });

  it('warms up muted, discards countdown speech, then unmutes for Word 1', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enableWarmup();
    expect(controller.isEnabled()).toBe(true);
    expect(controller.isMuted()).toBe(true);
    expect(controller.isRunning()).toBe(true);
    expect(recognition.startCount).toBe(1);

    recognition.emitAccumulated(['hello'], true);
    recognition.emitAccumulated(['find'], false, 0);
    expect(heard).toEqual([]);

    controller.unmute();
    expect(controller.isMuted()).toBe(false);
    expect(controller.isRunning()).toBe(true);
    expect(recognition.stopCount).toBe(0);
    expect(heard).toEqual([]);

    recognition.emitAccumulated(['find look'], false, 0);
    expect(heard).toHaveLength(1);
    expect(heard[0]?.text).toBe('look');
    controller.disable();
  });

  it('soft-mutes across a set intermission without replaying celebration chatter', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], true);
    expect(heard).toHaveLength(1);

    controller.mute({ discard: true });
    expect(controller.isMuted()).toBe(true);
    expect(controller.isRunning()).toBe(true);
    recognition.emitAccumulated(['find yay'], false, 0);
    expect(heard).toHaveLength(1);

    controller.unmute();
    recognition.emitAccumulated(['find yay'], false, 0);
    expect(heard).toHaveLength(1);

    recognition.emitAccumulated(['look'], true);
    expect(heard).toHaveLength(2);
    expect(heard[1]?.text).toBe('look');
    controller.disable();
  });

  it('ticks the next word when the same resultIndex grows from find to find make', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], false);
    expect(heard).toHaveLength(1);

    controller.mute();
    controller.notifyCardAdvanced('find');
    controller.unmute();

    recognition.emitAccumulated(['find make'], false, 0);
    expect(heard).toHaveLength(2);
    expect(heard[1]?.text).toBe('make');
    expect(heard[1]?.transcripts).toEqual(['make']);
    expect(classifySpeechResult({
      target: 'make',
      transcripts: heard[1]?.transcripts ?? [],
      isFinal: false,
    })).toBe('match');
    controller.disable();
  });

  it('replays a next-word utterance spoken during the success mute', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], false);
    controller.mute();
    recognition.emitAccumulated(['find make'], false, 0);
    expect(heard).toHaveLength(1);

    controller.notifyCardAdvanced('find');
    controller.unmute();
    expect(heard).toHaveLength(2);
    expect(heard[1]?.text).toBe('make');
    expect(heard[1]?.transcripts).toEqual(['make']);
    controller.disable();
  });

  it('does not leak the previous word or double-trigger on rapid back-to-back cards', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], false);
    controller.mute();
    controller.notifyCardAdvanced('find');
    controller.unmute();

    recognition.emitAccumulatedEvent(0);
    expect(heard).toHaveLength(1);

    recognition.emitAccumulated(['find make'], false, 0);
    expect(heard).toHaveLength(2);
    expect(heard[1]?.transcripts).toEqual(['make']);

    controller.mute();
    controller.notifyCardAdvanced('make');
    controller.unmute();
    recognition.emitAccumulated(['find make'], false, 0);
    expect(heard).toHaveLength(2);

    recognition.emitAccumulated(['find make look'], false, 0);
    expect(heard).toHaveLength(3);
    expect(heard[2]?.text).toBe('look');
    expect(heard[2]?.transcripts).toEqual(['look']);
    expect(heard.filter((item) => item.transcripts.includes('find'))).toHaveLength(1);
    controller.disable();
  });
});

describe('repeated correct-word leftovers', () => {
  function advanceFromFind(controller: ContinuousListeningController) {
    controller.mute();
    controller.notifyCardAdvanced('find');
    controller.unmute();
  }

  it('treats repeated Aussie or homophone copies of the previous correct word as leftovers', () => {
    expect(isRepeatedCorrectWord('find', ['find'])).toBe(true);
    expect(isRepeatedCorrectWord('find', ['find, find!'])).toBe(true);
    expect(isRepeatedCorrectWord('find', ['find find'])).toBe(true);
    expect(isRepeatedCorrectWord('two', ['to', 'too'])).toBe(true);
    expect(isRepeatedCorrectWord('find', ['make'])).toBe(false);
    expect(isRepeatedCorrectWord('find', ['find make'])).toBe(false);
    expect(
      isLeftoverPreviousSpeech(
        { transcripts: ['find, find!'], heard: 'find, find!' },
        'find',
      ),
    ).toBe(true);
  });

  it('ignores repeated previous-word copies in the same or next result without burning a try', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], true);
    expect(heard).toHaveLength(1);
    advanceFromFind(controller);

    recognition.emitAccumulated(['find, find!'], false, 0);
    recognition.emitAccumulated(['find find'], true, 0);
    recognition.emitAccumulated(['find'], true);
    recognition.emitAccumulated(['find'], false);
    expect(heard).toHaveLength(1);

    let attempts = createAttemptState(3);
    for (const snapshot of heard.slice(1)) {
      const decision = classifySpeechResult({
        target: 'make',
        transcripts: snapshot.transcripts,
        isFinal: snapshot.isFinal,
      });
      if (decision === 'miss') attempts = recordAttempt(attempts, false).state;
    }
    expect(attempts.used).toBe(0);

    recognition.emitAccumulated(['make'], false);
    expect(heard).toHaveLength(2);
    expect(heard[1]?.text).toBe('make');
    expect(
      classifySpeechResult({
        target: 'make',
        transcripts: heard[1]?.transcripts ?? [],
        isFinal: false,
      }),
    ).toBe('match');
    controller.disable();
  });

  it('still counts a genuinely different wrong word as a try on the new card', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], true);
    advanceFromFind(controller);

    recognition.emitAccumulated(['find'], true);
    expect(heard).toHaveLength(1);

    recognition.emitAccumulated(['look'], true);
    expect(heard).toHaveLength(2);
    expect(heard[1]?.text).toBe('look');
    expect(
      classifySpeechResult({
        target: 'make',
        transcripts: heard[1]?.transcripts ?? [],
        isFinal: true,
      }),
    ).toBe('miss');
    expect(recordAttempt(createAttemptState(3), false).state.used).toBe(1);
    controller.disable();
  });

  it('ignores a trailing duplicate of the correct word after the next card appears', () => {
    const { recognition, heard, controller } = createHarness();
    controller.enable();
    recognition.emitAccumulated(['find'], false);
    advanceFromFind(controller);

    recognition.emitAccumulatedEvent(0);
    expect(heard).toHaveLength(1);

    recognition.emitAccumulated(['find'], true);
    expect(heard).toHaveLength(1);

    recognition.emitAccumulated(['make'], true);
    expect(heard).toHaveLength(2);
    expect(heard[1]?.transcripts).toEqual(['make']);
    controller.disable();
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

  it('reads only new accumulated results from resultIndex or a later card floor', () => {
    const event = {
      resultIndex: 0,
      results: [
        {
          isFinal: true,
          length: 1,
          0: { transcript: 'find' },
        },
        {
          isFinal: true,
          length: 1,
          0: { transcript: 'look' },
        },
      ],
    };
    expect(readRecognitionEvent(event).transcripts).toEqual(['find', 'look']);
    expect(readRecognitionEvent(event, { minResultIndex: 1 }).transcripts).toEqual(['look']);
    expect(readRecognitionEvent({ ...event, resultIndex: 1 }).transcripts).toEqual(['look']);
    expect(readRecognitionEvent({ ...event, resultIndex: 1 }).heard).toBe('look');
  });

  it('strips a consumed prefix so an extended interim result yields only the new word', () => {
    expect(remainderAfterConsumed('find make', 'find')).toBe('make');
    expect(remainderAfterConsumed('find', 'find')).toBe('');
    const snapshot = readRecognitionEvent(
      {
        resultIndex: 0,
        results: [
          {
            isFinal: false,
            length: 1,
            0: { transcript: 'find make' },
          },
        ],
      },
      { consumedResultIndex: 0, consumedHeard: 'find', consumedPrefixes: ['find'] },
    );
    expect(snapshot.transcripts).toEqual(['make']);
    expect(snapshot.heard).toBe('make');
    expect(
      classifySpeechResult({
        target: 'make',
        transcripts: snapshot.transcripts,
        isFinal: false,
      }),
    ).toBe('match');
  });

  it('holds a miss while a child is still sounding out the target word', () => {
    expect(shouldHoldForSoundingOut('find', ['fi'])).toBe(true);
    expect(shouldHoldForSoundingOut('find', ['fin'])).toBe(true);
    expect(shouldHoldForSoundingOut('find', ['funny'])).toBe(false);
    expect(shouldHoldForSoundingOut('because', ['be'])).toBe(true);
  });

  it('ignores speech while paused, muted, or cooling down', () => {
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
        muted: true,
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
