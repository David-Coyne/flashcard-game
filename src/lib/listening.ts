import { collectTranscripts, normalizeSpeech, speechMatches } from './matching';
import {
  configureRecognition,
  createConfiguredRecognition,
  DEFAULT_SPEECH_LOCALE,
  type RecognitionLike,
  type RecognitionResultEvent,
} from './speech';
import type { ListeningSensitivity } from './types';

export const RESTART_DELAY_MS = 90;
export const POST_ADVANCE_DEBOUNCE_MS = 120;
export const SUCCESS_ADVANCE_MS = 680;
export const REVEAL_ADVANCE_MS = 1700;
export const REVEAL_AFTER_SPEECH_MS = 400;

export type SpeechDecision = 'ignore' | 'heard' | 'match' | 'miss';

export interface RecognitionSnapshot {
  transcripts: string[];
  heard: string;
  isFinal: boolean;
  resultIndex: number;
  resultCount: number;
}

export interface ClassifySpeechInput {
  target: string;
  transcripts: readonly string[];
  isFinal: boolean;
  sensitivity?: ListeningSensitivity;
  paused?: boolean;
  muted?: boolean;
  coolingDown?: boolean;
}

export interface ReadRecognitionOptions {
  minResultIndex?: number;
}

export function readRecognitionEvent(
  event: RecognitionResultEvent,
  options: ReadRecognitionOptions = {},
): RecognitionSnapshot {
  const eventIndex = event.resultIndex ?? 0;
  const minResultIndex = options.minResultIndex ?? 0;
  const fromIndex = Math.max(eventIndex, minResultIndex);
  const transcripts = collectTranscripts(event.results, fromIndex);
  let heard = '';
  for (let i = event.results.length - 1; i >= fromIndex; i -= 1) {
    const text = event.results[i]?.[0]?.transcript?.trim();
    if (text) {
      heard = text;
      break;
    }
  }
  if (!heard) heard = transcripts[0] || '';
  let isFinal = false;
  for (let i = fromIndex; i < event.results.length; i += 1) {
    if (event.results[i]?.isFinal) isFinal = true;
  }
  return {
    transcripts,
    heard,
    isFinal,
    resultIndex: fromIndex,
    resultCount: event.results.length,
  };
}

export function classifySpeechResult(input: ClassifySpeechInput): SpeechDecision {
  if (input.paused || input.muted || input.coolingDown) return 'ignore';
  if (!input.target || input.transcripts.length === 0) return 'ignore';
  if (speechMatches(input.target, input.transcripts, input.sensitivity ?? 'aussie')) return 'match';
  if (!input.isFinal) return 'heard';
  const spoken = input.transcripts.some((item) => item.trim().length > 0);
  return spoken ? 'miss' : 'ignore';
}

export function isLeftoverPreviousSpeech(
  snapshot: Pick<RecognitionSnapshot, 'transcripts' | 'heard'>,
  previousWord: string,
  previousHeard = '',
): boolean {
  const allowed = leftoverTokens(previousWord, previousHeard);
  if (allowed.size === 0) return false;
  const texts = snapshot.transcripts.length > 0 ? snapshot.transcripts : [snapshot.heard];
  if (texts.every((text) => !normalizeSpeech(text))) return false;
  return texts.every((text) => isLeftoverTranscript(text, allowed));
}

function leftoverTokens(previousWord: string, previousHeard: string): Set<string> {
  const tokens = new Set<string>();
  for (const source of [previousWord, previousHeard]) {
    const normalised = normalizeSpeech(source);
    if (!normalised) continue;
    tokens.add(normalised);
    for (const part of normalised.split(' ')) tokens.add(part);
  }
  return tokens;
}

function isLeftoverTranscript(text: string, allowed: Set<string>): boolean {
  const normalised = normalizeSpeech(text);
  if (!normalised) return true;
  if (allowed.has(normalised)) return true;
  return normalised.split(' ').every((part) => allowed.has(part));
}

function isPrefixLeftover(text: string, previousWord: string, previousHeard: string): boolean {
  const normalised = normalizeSpeech(text);
  if (!normalised) return false;
  for (const source of [previousWord, previousHeard]) {
    const previous = normalizeSpeech(source);
    if (!previous || normalised.length >= previous.length) continue;
    if (previous.startsWith(normalised)) return true;
  }
  return false;
}

export interface ContinuousListeningHandlers {
  onHeard: (snapshot: RecognitionSnapshot) => void;
  onFatalError?: (error: string) => void;
}

export interface ContinuousListeningOptions {
  locale?: string;
  createRecognition?: (locale: string) => RecognitionLike | null;
  restartDelayMs?: number;
  debounceMs?: number;
  now?: () => number;
  setTimeoutFn?: (handler: () => void, ms: number) => number;
  clearTimeoutFn?: (id: number) => void;
}

const FATAL_ERRORS = new Set(['not-allowed', 'service-not-allowed']);
const QUIET_ERRORS = new Set(['no-speech', 'aborted']);

export class ContinuousListeningController {
  private readonly createRecognition: (locale: string) => RecognitionLike | null;
  private readonly restartDelayMs: number;
  private readonly debounceMs: number;
  private readonly now: () => number;
  private readonly setTimeoutFn: (handler: () => void, ms: number) => number;
  private readonly clearTimeoutFn: (id: number) => void;
  private readonly handlers: ContinuousListeningHandlers;

  private locale: string;
  private recognition: RecognitionLike | null = null;
  private enabled = false;
  private paused = false;
  private muted = false;
  private running = false;
  private restartTimer: number | null = null;
  private minResultIndex = 0;
  private lastResultCount = 0;
  private lastHeard = '';
  private previousWord = '';
  private previousHeard = '';
  private leftoverActive = false;
  private leftoverUntil = 0;
  private seenSpeech = new Set<string>();
  private staleSpeech = new Set<string>();

  constructor(handlers: ContinuousListeningHandlers, options: ContinuousListeningOptions = {}) {
    this.handlers = handlers;
    this.locale = options.locale || DEFAULT_SPEECH_LOCALE;
    this.createRecognition = options.createRecognition ?? createConfiguredRecognition;
    this.restartDelayMs = options.restartDelayMs ?? RESTART_DELAY_MS;
    this.debounceMs = options.debounceMs ?? POST_ADVANCE_DEBOUNCE_MS;
    this.now = options.now ?? (() => Date.now());
    this.setTimeoutFn = options.setTimeoutFn ?? ((handler, ms) => window.setTimeout(handler, ms));
    this.clearTimeoutFn = options.clearTimeoutFn ?? ((id) => window.clearTimeout(id));
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isPaused(): boolean {
    return this.paused;
  }

  isMuted(): boolean {
    return this.muted;
  }

  isRunning(): boolean {
    return this.running;
  }

  isCoolingDown(): boolean {
    return this.leftoverActive && this.now() < this.leftoverUntil;
  }

  setLocale(locale: string): void {
    this.locale = locale || DEFAULT_SPEECH_LOCALE;
    if (this.recognition) configureRecognition(this.recognition, this.locale);
  }

  enable(): void {
    this.enabled = true;
    this.paused = false;
    this.muted = false;
    this.resetSessionTracking();
    this.startRecognition();
  }

  disable(): void {
    this.enabled = false;
    this.paused = false;
    this.muted = false;
    this.clearRestartTimer();
    this.resetSessionTracking();
    this.stopRecognition();
  }

  pause(): void {
    if (!this.enabled) return;
    this.paused = true;
    this.muted = false;
    this.clearRestartTimer();
    this.stopRecognition();
  }

  resume(): void {
    if (!this.enabled) return;
    this.paused = false;
    this.muted = false;
    this.startRecognition();
  }

  mute(): void {
    if (!this.enabled || this.paused) return;
    this.muted = true;
  }

  unmute(): void {
    if (!this.enabled) return;
    this.muted = false;
  }

  notifyCardAdvanced(previousWord = ''): void {
    this.previousWord = previousWord || this.previousWord;
    this.previousHeard = this.lastHeard || this.previousHeard;
    this.leftoverActive = Boolean(this.previousWord || this.previousHeard);
    this.leftoverUntil = this.now() + this.debounceMs;
    this.minResultIndex = this.lastResultCount;
    this.staleSpeech = new Set(this.seenSpeech);
  }

  private resetSessionTracking(): void {
    this.minResultIndex = 0;
    this.lastResultCount = 0;
    this.lastHeard = '';
    this.previousWord = '';
    this.previousHeard = '';
    this.leftoverActive = false;
    this.leftoverUntil = 0;
    this.seenSpeech = new Set();
    this.staleSpeech = new Set();
  }

  private startRecognition(): void {
    if (!this.enabled || this.paused || this.running) return;
    this.clearRestartTimer();

    if (!this.recognition) {
      this.recognition = this.createRecognition(this.locale);
      if (!this.recognition) {
        this.handlers.onFatalError?.('unsupported');
        this.enabled = false;
        return;
      }
      this.bindRecognition(this.recognition);
    }

    configureRecognition(this.recognition, this.locale);

    try {
      this.recognition.start();
      this.running = true;
    } catch {
      this.running = false;
      this.scheduleRestart();
    }
  }

  private stopRecognition(): void {
    if (!this.recognition) return;
    this.running = false;
    try {
      this.recognition.stop();
    } catch {
      try {
        this.recognition.abort();
      } catch {
        // already stopped
      }
    }
  }

  private bindRecognition(recognition: RecognitionLike): void {
    recognition.onresult = (event) => {
      if (!this.enabled) return;
      const rawSnapshot = readRecognitionEvent(event, { minResultIndex: this.resultFloor(event) });
      this.lastResultCount = rawSnapshot.resultCount;
      this.rememberSpeech(rawSnapshot);
      if (rawSnapshot.heard) this.lastHeard = rawSnapshot.heard;
      if (this.paused || this.muted) return;
      const snapshot = this.withoutStaleSpeech(rawSnapshot);
      if (!snapshot.heard && snapshot.transcripts.length === 0) return;
      if (this.shouldIgnoreLeftover(snapshot)) return;
      this.leftoverActive = false;
      this.handlers.onHeard(snapshot);
    };

    recognition.onerror = (event) => {
      if (!this.enabled) return;
      if (FATAL_ERRORS.has(event.error)) {
        this.enabled = false;
        this.paused = false;
        this.muted = false;
        this.running = false;
        this.clearRestartTimer();
        this.handlers.onFatalError?.(event.error);
        return;
      }
      if (QUIET_ERRORS.has(event.error) || this.paused) {
        this.running = false;
        return;
      }
      this.running = false;
    };

    recognition.onend = () => {
      this.running = false;
      this.minResultIndex = 0;
      this.lastResultCount = 0;
      if (this.enabled && !this.paused) this.scheduleRestart();
    };
  }

  private resultFloor(event: RecognitionResultEvent): number {
    const length = event.results.length;
    if (this.minResultIndex <= 0) return 0;
    if (length > this.minResultIndex) return this.minResultIndex;
    if (length < this.minResultIndex) {
      this.minResultIndex = 0;
      return 0;
    }
    // Same length as at card advance: either a stale re-fire of accumulated
    // results, or a browser that replaced the latest result in place.
    return 0;
  }

  private rememberSpeech(snapshot: RecognitionSnapshot): void {
    for (const text of snapshot.transcripts) {
      const normalised = normalizeSpeech(text);
      if (normalised) this.seenSpeech.add(normalised);
    }
    const heard = normalizeSpeech(snapshot.heard);
    if (heard) this.seenSpeech.add(heard);
  }

  private withoutStaleSpeech(snapshot: RecognitionSnapshot): RecognitionSnapshot {
    if (this.staleSpeech.size === 0) return snapshot;
    const transcripts = snapshot.transcripts.filter(
      (text) => !this.staleSpeech.has(normalizeSpeech(text)),
    );
    const heardNormalised = normalizeSpeech(snapshot.heard);
    const heard =
      heardNormalised && this.staleSpeech.has(heardNormalised)
        ? transcripts[0] || ''
        : snapshot.heard;
    return { ...snapshot, transcripts, heard };
  }

  private shouldIgnoreLeftover(snapshot: RecognitionSnapshot): boolean {
    if (!this.leftoverActive) return false;
    if (isLeftoverPreviousSpeech(snapshot, this.previousWord, this.previousHeard)) return true;
    if (this.now() < this.leftoverUntil) {
      const texts = snapshot.transcripts.length > 0 ? snapshot.transcripts : [snapshot.heard];
      if (texts.every((text) => isPrefixLeftover(text, this.previousWord, this.previousHeard))) {
        return true;
      }
    }
    return false;
  }

  private scheduleRestart(): void {
    if (!this.enabled || this.paused) return;
    this.clearRestartTimer();
    this.restartTimer = this.setTimeoutFn(() => {
      this.restartTimer = null;
      this.startRecognition();
    }, this.restartDelayMs);
  }

  private clearRestartTimer(): void {
    if (this.restartTimer === null) return;
    this.clearTimeoutFn(this.restartTimer);
    this.restartTimer = null;
  }
}
