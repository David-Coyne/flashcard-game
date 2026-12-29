import { collectTranscripts, speechMatches } from './matching';
import {
  configureRecognition,
  createConfiguredRecognition,
  DEFAULT_SPEECH_LOCALE,
  type RecognitionLike,
  type RecognitionResultEvent,
} from './speech';
import type { ListeningSensitivity } from './types';

export const RESTART_DELAY_MS = 250;
export const POST_ADVANCE_COOLDOWN_MS = 900;

export type SpeechDecision = 'ignore' | 'heard' | 'match' | 'miss';

export interface RecognitionSnapshot {
  transcripts: string[];
  heard: string;
  isFinal: boolean;
}

export interface ClassifySpeechInput {
  target: string;
  transcripts: readonly string[];
  isFinal: boolean;
  sensitivity?: ListeningSensitivity;
  paused?: boolean;
  coolingDown?: boolean;
}

export function readRecognitionEvent(event: RecognitionResultEvent): RecognitionSnapshot {
  const fromIndex = event.resultIndex ?? 0;
  const transcripts = collectTranscripts(event.results, fromIndex);
  const latest = event.results[event.results.length - 1];
  const heard = latest?.[0]?.transcript?.trim() || transcripts[0] || '';
  let isFinal = false;
  for (let i = fromIndex; i < event.results.length; i += 1) {
    if (event.results[i]?.isFinal) isFinal = true;
  }
  return { transcripts, heard, isFinal };
}

export function classifySpeechResult(input: ClassifySpeechInput): SpeechDecision {
  if (input.paused || input.coolingDown) return 'ignore';
  if (!input.target || input.transcripts.length === 0) return 'ignore';
  if (speechMatches(input.target, input.transcripts, input.sensitivity ?? 'aussie')) return 'match';
  if (!input.isFinal) return 'heard';
  const spoken = input.transcripts.some((item) => item.trim().length > 0);
  return spoken ? 'miss' : 'ignore';
}

export interface ContinuousListeningHandlers {
  onHeard: (snapshot: RecognitionSnapshot) => void;
  onFatalError?: (error: string) => void;
}

export interface ContinuousListeningOptions {
  locale?: string;
  createRecognition?: (locale: string) => RecognitionLike | null;
  restartDelayMs?: number;
  cooldownMs?: number;
  now?: () => number;
  setTimeoutFn?: (handler: () => void, ms: number) => number;
  clearTimeoutFn?: (id: number) => void;
}

const FATAL_ERRORS = new Set(['not-allowed', 'service-not-allowed']);
const QUIET_ERRORS = new Set(['no-speech', 'aborted']);

export class ContinuousListeningController {
  private readonly createRecognition: (locale: string) => RecognitionLike | null;
  private readonly restartDelayMs: number;
  private readonly cooldownMs: number;
  private readonly now: () => number;
  private readonly setTimeoutFn: (handler: () => void, ms: number) => number;
  private readonly clearTimeoutFn: (id: number) => void;
  private readonly handlers: ContinuousListeningHandlers;

  private locale: string;
  private recognition: RecognitionLike | null = null;
  private enabled = false;
  private paused = false;
  private running = false;
  private cooldownUntil = 0;
  private restartTimer: number | null = null;

  constructor(handlers: ContinuousListeningHandlers, options: ContinuousListeningOptions = {}) {
    this.handlers = handlers;
    this.locale = options.locale || DEFAULT_SPEECH_LOCALE;
    this.createRecognition = options.createRecognition ?? createConfiguredRecognition;
    this.restartDelayMs = options.restartDelayMs ?? RESTART_DELAY_MS;
    this.cooldownMs = options.cooldownMs ?? POST_ADVANCE_COOLDOWN_MS;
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

  isCoolingDown(): boolean {
    return this.now() < this.cooldownUntil;
  }

  setLocale(locale: string): void {
    this.locale = locale || DEFAULT_SPEECH_LOCALE;
    if (this.recognition) configureRecognition(this.recognition, this.locale);
  }

  enable(): void {
    this.enabled = true;
    this.paused = false;
    this.startRecognition();
  }

  disable(): void {
    this.enabled = false;
    this.paused = false;
    this.cooldownUntil = 0;
    this.clearRestartTimer();
    this.stopRecognition();
  }

  pause(): void {
    if (!this.enabled) return;
    this.paused = true;
    this.clearRestartTimer();
    this.stopRecognition();
  }

  resume(): void {
    if (!this.enabled) return;
    this.paused = false;
    this.startRecognition();
  }

  notifyCardAdvanced(): void {
    this.cooldownUntil = this.now() + this.cooldownMs;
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
      if (!this.enabled || this.paused || this.isCoolingDown()) return;
      const snapshot = readRecognitionEvent(event);
      if (!snapshot.heard && snapshot.transcripts.length === 0) return;
      this.handlers.onHeard(snapshot);
    };

    recognition.onerror = (event) => {
      if (!this.enabled) return;
      if (FATAL_ERRORS.has(event.error)) {
        this.enabled = false;
        this.paused = false;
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
      if (this.enabled && !this.paused) this.scheduleRestart();
    };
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
