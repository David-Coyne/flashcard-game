import { collectTranscripts, isSoundingOutTarget, normalizeSpeech, speechMatches } from './matching';
import {
  configureRecognition,
  createConfiguredRecognition,
  DEFAULT_SPEECH_LOCALE,
  type RecognitionLike,
  type RecognitionResultEvent,
} from './speech';
import type { ListeningSensitivity } from './types';

export const RESTART_DELAY_MS = 90;
export const POST_ADVANCE_DEBOUNCE_MS = 40;
export const SUCCESS_ADVANCE_MS = 480;
export const REVEAL_ADVANCE_MS = 1700;
export const REVEAL_AFTER_SPEECH_MS = 400;
export const STABLE_MISS_MS = 700;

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
  consumedResultIndex?: number;
  consumedPrefixes?: readonly string[];
  consumedHeard?: string;
}

type ResultLike = {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string };
};

export function remainderAfterConsumed(transcript: string, consumed: string): string {
  const full = normalizeSpeech(transcript);
  const prefix = normalizeSpeech(consumed);
  if (!full) return '';
  if (!prefix) return transcript.trim();
  if (full === prefix) return '';

  const fullTokens = full.split(' ');
  const prefixTokens = prefix.split(' ');
  let matched = 0;
  while (
    matched < prefixTokens.length &&
    matched < fullTokens.length &&
    fullTokens[matched] === prefixTokens[matched]
  ) {
    matched += 1;
  }
  if (matched === prefixTokens.length) {
    return fullTokens.slice(matched).join(' ');
  }
  return transcript.trim();
}

function resultTranscripts(result: ResultLike | undefined): string[] {
  if (!result) return [];
  const transcripts: string[] = [];
  for (let j = 0; j < result.length; j += 1) {
    const text = result[j]?.transcript?.trim();
    if (text) transcripts.push(text);
  }
  return transcripts;
}

export function readRecognitionEvent(
  event: RecognitionResultEvent,
  options: ReadRecognitionOptions = {},
): RecognitionSnapshot {
  const eventIndex = event.resultIndex ?? 0;
  const minResultIndex = options.minResultIndex ?? 0;
  const consumedResultIndex = options.consumedResultIndex ?? -1;
  const consumedPrefixes = options.consumedPrefixes ?? [];
  const consumedHeard = options.consumedHeard ?? '';
  const fromIndex =
    consumedResultIndex >= 0 ? 0 : Math.max(eventIndex, minResultIndex, 0);
  const transcripts: string[] = [];
  let heard = '';
  let isFinal = false;
  let firstFreshIndex = fromIndex;

  for (let i = fromIndex; i < event.results.length; i += 1) {
    if (consumedResultIndex >= 0 && i < consumedResultIndex) continue;
    const result = event.results[i] as ResultLike | undefined;
    if (!result) continue;
    const consumeThisResult = consumedResultIndex >= 0 && i === consumedResultIndex;
    const rawPrimary = result[0]?.transcript?.trim() || '';
    let resultHasFresh = false;

    for (let j = 0; j < result.length; j += 1) {
      const text = result[j]?.transcript?.trim();
      if (!text) continue;
      const fresh = consumeThisResult
        ? remainderAfterConsumed(text, consumedPrefixes[j] || consumedHeard)
        : text;
      if (!fresh) continue;
      transcripts.push(fresh);
      resultHasFresh = true;
    }

    const freshPrimary = consumeThisResult
      ? remainderAfterConsumed(rawPrimary, consumedHeard || consumedPrefixes[0] || '')
      : rawPrimary;
    if (freshPrimary) {
      heard = freshPrimary;
      firstFreshIndex = i;
    }
    if (resultHasFresh && result.isFinal) isFinal = true;
  }

  if (!heard) heard = transcripts[0] || '';
  if (transcripts.length === 0 && minResultIndex === 0 && consumedResultIndex < 0) {
    const fallback = collectTranscripts(event.results, fromIndex);
    return {
      transcripts: fallback,
      heard: heard || fallback[0] || '',
      isFinal: fallbackIsFinal(event.results, fromIndex),
      resultIndex: fromIndex,
      resultCount: event.results.length,
    };
  }

  return {
    transcripts,
    heard,
    isFinal,
    resultIndex: firstFreshIndex,
    resultCount: event.results.length,
  };
}

function fallbackIsFinal(
  results: ArrayLike<{ isFinal: boolean }>,
  fromIndex: number,
): boolean {
  for (let i = fromIndex; i < results.length; i += 1) {
    if (results[i]?.isFinal) return true;
  }
  return false;
}

export function classifySpeechResult(input: ClassifySpeechInput): SpeechDecision {
  if (input.paused || input.muted || input.coolingDown) return 'ignore';
  if (!input.target || input.transcripts.length === 0) return 'ignore';
  if (speechMatches(input.target, input.transcripts, input.sensitivity ?? 'aussie')) return 'match';
  if (!input.isFinal) return 'heard';
  const spoken = input.transcripts.some((item) => item.trim().length > 0);
  return spoken ? 'miss' : 'ignore';
}

export function shouldHoldForSoundingOut(
  target: string,
  transcripts: readonly string[],
  sensitivity: ListeningSensitivity = 'aussie',
): boolean {
  return isSoundingOutTarget(target, transcripts, sensitivity);
}

export function isRepeatedCorrectWord(
  previousWord: string,
  transcripts: readonly string[],
  sensitivity: ListeningSensitivity = 'aussie',
  previousHeard = '',
): boolean {
  const targets = repeatedCorrectTargets(previousWord, previousHeard);
  if (targets.length === 0) return false;
  const texts = transcripts.map((text) => text.trim()).filter((text) => normalizeSpeech(text));
  if (texts.length === 0) return false;
  return texts.every((text) => transcriptRepeatsCorrectWord(text, targets, sensitivity));
}

export function isLeftoverPreviousSpeech(
  snapshot: Pick<RecognitionSnapshot, 'transcripts' | 'heard'>,
  previousWord: string,
  previousHeard = '',
  sensitivity: ListeningSensitivity = 'aussie',
): boolean {
  const texts = snapshot.transcripts.length > 0 ? snapshot.transcripts : [snapshot.heard];
  if (texts.every((text) => !normalizeSpeech(text))) return false;
  if (isRepeatedCorrectWord(previousWord, texts, sensitivity, previousHeard)) return true;
  if (previousWord && shouldHoldForSoundingOut(previousWord, texts, sensitivity)) return true;
  if (previousHeard && shouldHoldForSoundingOut(previousHeard, texts, sensitivity)) return true;
  const allowed = leftoverTokens(previousWord, previousHeard);
  if (allowed.size === 0) return false;
  return texts.every((text) => isLeftoverTranscript(text, allowed));
}

function repeatedCorrectTargets(previousWord: string, previousHeard: string): string[] {
  const targets: string[] = [];
  for (const source of [previousWord, previousHeard]) {
    const normalised = normalizeSpeech(source);
    if (!normalised) continue;
    targets.push(normalised);
    for (const part of normalised.split(' ')) {
      if (part) targets.push(part);
    }
  }
  return [...new Set(targets)];
}

function transcriptRepeatsCorrectWord(
  text: string,
  targets: readonly string[],
  sensitivity: ListeningSensitivity,
): boolean {
  const parts = normalizeSpeech(text).split(' ').filter(Boolean);
  if (parts.length === 0) return true;
  return parts.every((part) =>
    targets.some((target) => speechMatches(target, [part], sensitivity)),
  );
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
  private handlers: ContinuousListeningHandlers;

  private locale: string;
  private recognition: RecognitionLike | null = null;
  private enabled = false;
  private paused = false;
  private muted = false;
  private discardMutedSpeech = false;
  private running = false;
  private restartTimer: number | null = null;
  private lastHeard = '';
  private previousWord = '';
  private previousHeard = '';
  private leftoverActive = false;
  private leftoverUntil = 0;
  private staleSpeech = new Set<string>();
  private lastEvent: RecognitionResultEvent | null = null;
  private consumedResultIndex = -1;
  private consumedPrefixes: string[] = [];
  private consumedHeard = '';
  private consumedForCurrentCard = false;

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

  setHandlers(handlers: ContinuousListeningHandlers): void {
    this.handlers = handlers;
  }

  enable(options: { muted?: boolean; discardMutedSpeech?: boolean } = {}): void {
    this.enabled = true;
    this.paused = false;
    this.muted = Boolean(options.muted);
    this.discardMutedSpeech = Boolean(options.discardMutedSpeech ?? options.muted);
    this.resetSessionTracking();
    this.startRecognition();
  }

  enableWarmup(): void {
    this.enable({ muted: true, discardMutedSpeech: true });
  }

  disable(): void {
    this.enabled = false;
    this.paused = false;
    this.muted = false;
    this.discardMutedSpeech = false;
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
    this.discardMutedSpeech = false;
    this.startRecognition();
  }

  resumeWarmup(): void {
    if (!this.enabled) return;
    this.paused = false;
    this.muted = true;
    this.discardMutedSpeech = true;
    this.startRecognition();
  }

  mute(options: { discard?: boolean } = {}): void {
    if (!this.enabled || this.paused) return;
    if (options.discard) this.discardMutedSpeech = true;
    if (!this.muted) this.consumeCurrentResults();
    this.muted = true;
  }

  unmute(): void {
    if (!this.enabled) return;
    const wasMuted = this.muted;
    const discard = this.discardMutedSpeech;
    this.muted = false;
    this.discardMutedSpeech = false;
    if (!wasMuted) return;
    if (discard) {
      this.consumeCurrentResults();
      return;
    }
    this.replayFreshSpeech();
  }

  notifyCardAdvanced(previousWord = ''): void {
    if (!this.consumedForCurrentCard) this.consumeCurrentResults();
    this.consumedForCurrentCard = false;
    this.previousWord = previousWord || this.previousWord;
    this.previousHeard = this.consumedHeard || this.previousHeard;
    this.leftoverActive = Boolean(this.previousWord || this.previousHeard);
    this.leftoverUntil = this.now() + this.debounceMs;
    this.staleSpeech = new Set(
      [this.previousWord, this.previousHeard, this.consumedHeard]
        .map((text) => normalizeSpeech(text))
        .filter(Boolean),
    );
  }

  private resetSessionTracking(): void {
    this.lastHeard = '';
    this.previousWord = '';
    this.previousHeard = '';
    this.leftoverActive = false;
    this.leftoverUntil = 0;
    this.staleSpeech = new Set();
    this.lastEvent = null;
    this.consumedResultIndex = -1;
    this.consumedPrefixes = [];
    this.consumedHeard = '';
    this.consumedForCurrentCard = false;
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
      this.lastEvent = event;
      const rawHeard = latestPrimaryTranscript(event);
      if (rawHeard) this.lastHeard = rawHeard;
      if (this.paused) return;
      if (this.muted) {
        if (this.discardMutedSpeech) this.consumeCurrentResults();
        return;
      }
      this.emitFreshSpeech(event);
    };

    recognition.onerror = (event) => {
      if (!this.enabled) return;
      if (FATAL_ERRORS.has(event.error)) {
        this.enabled = false;
        this.paused = false;
        this.muted = false;
        this.discardMutedSpeech = false;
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
      this.lastEvent = null;
      this.consumedResultIndex = -1;
      this.consumedPrefixes = [];
      this.consumedHeard = '';
      this.consumedForCurrentCard = false;
      if (this.enabled && !this.paused) this.scheduleRestart();
    };
  }

  private consumeCurrentResults(): void {
    const event = this.lastEvent;
    if (!event || event.results.length === 0) {
      this.consumedHeard = this.lastHeard;
      this.consumedForCurrentCard = true;
      return;
    }
    const index = event.results.length - 1;
    const result = event.results[index] as ResultLike;
    this.consumedResultIndex = index;
    this.consumedPrefixes = resultTranscripts(result);
    this.consumedHeard = result[0]?.transcript?.trim() || this.lastHeard;
    this.consumedForCurrentCard = true;
  }

  private replayFreshSpeech(): void {
    if (!this.lastEvent || this.paused || this.muted) return;
    this.emitFreshSpeech(this.lastEvent);
  }

  private emitFreshSpeech(event: RecognitionResultEvent): void {
    const snapshot = readRecognitionEvent(event, {
      consumedResultIndex: this.consumedResultIndex,
      consumedPrefixes: this.consumedPrefixes,
      consumedHeard: this.consumedHeard,
    });
    const fresh = this.withoutStaleSpeech(snapshot);
    if (!fresh.heard && fresh.transcripts.length === 0) return;
    if (this.shouldIgnoreLeftover(fresh)) return;
    this.handlers.onHeard(fresh);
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
    if (!this.previousWord && !this.previousHeard) return false;
    if (isLeftoverPreviousSpeech(snapshot, this.previousWord, this.previousHeard)) {
      return true;
    }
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

function latestPrimaryTranscript(event: RecognitionResultEvent): string {
  for (let i = event.results.length - 1; i >= 0; i -= 1) {
    const text = event.results[i]?.[0]?.transcript?.trim();
    if (text) return text;
  }
  return '';
}
