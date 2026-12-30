import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { RecognitionLike, RecognitionResultEvent } from './speech';

export const DEFAULT_NATIVE_SPEECH_LOCALE = 'en-AU';

export interface NativeSpeechMatchEvent {
  resultIndex?: number;
  isFinal?: boolean;
  matches?: string[];
  results?: Array<{
    isFinal?: boolean;
    length?: number;
    transcripts?: string[];
    [index: string]: unknown;
  }>;
}

export interface NativeSpeechPlugin {
  available(): Promise<{ available: boolean }>;
  start(options: { language: string; maxResults: number }): Promise<void>;
  stop(): Promise<void>;
  addListener(
    eventName: 'partial' | 'result' | 'error' | 'end',
    listenerFunc: (event: NativeSpeechMatchEvent & { error?: string }) => void,
  ): Promise<PluginListenerHandle>;
}

const NativeSpeech = registerPlugin<NativeSpeechPlugin>('NativeSpeech');

export function isNativeSpeechAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function nativeEventToRecognitionEvent(event: NativeSpeechMatchEvent): RecognitionResultEvent {
  const rawResults = Array.isArray(event.results) ? event.results : [];
  const results = rawResults.map((result) => {
    const transcripts = Array.isArray(result.transcripts)
      ? result.transcripts
      : collectIndexedTranscripts(result);
    const mapped: {
      isFinal: boolean;
      length: number;
      [index: number]: { transcript: string };
    } = {
      isFinal: Boolean(result.isFinal),
      length: transcripts.length,
    };
    transcripts.forEach((transcript, index) => {
      mapped[index] = { transcript };
    });
    return mapped;
  });

  if (results.length === 0 && event.matches && event.matches.length > 0) {
    const mapped: {
      isFinal: boolean;
      length: number;
      [index: number]: { transcript: string };
    } = {
      isFinal: Boolean(event.isFinal),
      length: event.matches.length,
    };
    event.matches.forEach((transcript, index) => {
      mapped[index] = { transcript };
    });
    results.push(mapped);
  }

  return {
    resultIndex: event.resultIndex ?? Math.max(results.length - 1, 0),
    results,
  };
}

function collectIndexedTranscripts(result: { length?: number; [index: string]: unknown }): string[] {
  const transcripts: string[] = [];
  const length = typeof result.length === 'number' ? result.length : 0;
  for (let i = 0; i < length; i += 1) {
    const alternative = result[String(i)] as { transcript?: string } | undefined;
    const text = alternative?.transcript?.trim();
    if (text) transcripts.push(text);
  }
  return transcripts;
}

export class NativeSpeechRecognition implements RecognitionLike {
  lang = DEFAULT_NATIVE_SPEECH_LOCALE;
  continuous = true;
  interimResults = true;
  maxAlternatives = 10;
  onresult: ((event: RecognitionResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;

  private started = false;
  private listenersReady: Promise<void> | null = null;
  private handles: PluginListenerHandle[] = [];

  start(): void {
    if (this.started) {
      throw new Error('Recognition already started');
    }
    this.started = true;
    void this.startNative();
  }

  stop(): void {
    void this.stopNative(true);
  }

  abort(): void {
    void this.stopNative(true);
  }

  private async startNative(): Promise<void> {
    try {
      await this.ensureListeners();
      if (!this.started) return;
      await NativeSpeech.start({
        language: this.lang || DEFAULT_NATIVE_SPEECH_LOCALE,
        maxResults: this.maxAlternatives || 10,
      });
    } catch (error) {
      this.started = false;
      const message = error instanceof Error ? error.message : String(error);
      const code = message.includes('not-allowed')
        ? 'not-allowed'
        : message.includes('service-not-allowed')
          ? 'service-not-allowed'
          : 'aborted';
      this.onerror?.({ error: code });
      this.onend?.();
    }
  }

  private async stopNative(emitEnd: boolean): Promise<void> {
    const wasStarted = this.started;
    this.started = false;
    try {
      await NativeSpeech.stop();
    } catch {
      // already stopped
    }
    if (wasStarted && emitEnd) this.onend?.();
  }

  private async ensureListeners(): Promise<void> {
    if (this.listenersReady) return this.listenersReady;
    this.listenersReady = (async () => {
      this.handles.push(
        await NativeSpeech.addListener('partial', (event) => {
          if (!this.started) return;
          this.onresult?.(nativeEventToRecognitionEvent({ ...event, isFinal: false }));
        }),
      );
      this.handles.push(
        await NativeSpeech.addListener('result', (event) => {
          if (!this.started) return;
          this.onresult?.(nativeEventToRecognitionEvent({ ...event, isFinal: true }));
        }),
      );
      this.handles.push(
        await NativeSpeech.addListener('error', (event) => {
          if (!this.started) return;
          this.onerror?.({ error: event.error || 'aborted' });
        }),
      );
      this.handles.push(
        await NativeSpeech.addListener('end', () => {
          if (!this.started) return;
          this.started = false;
          this.onend?.();
        }),
      );
    })();
    return this.listenersReady;
  }
}

export function createNativeRecognition(): RecognitionLike {
  return new NativeSpeechRecognition();
}
