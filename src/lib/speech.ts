import { createNativeRecognition, isNativeSpeechAvailable } from './nativeSpeech';

export interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export interface RecognitionResultEvent {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal: boolean;
    length: number;
    [index: number]: { transcript: string };
  }>;
}

type RecognitionCtor = new () => RecognitionLike;

export const DEFAULT_SPEECH_LOCALE = 'en-AU';
export const SPEECH_MAX_ALTERNATIVES = 10;

export function getSpeechRecognitionCtor(): RecognitionCtor | null {
  const speechWindow = window as typeof window & {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return isNativeSpeechAvailable() || getSpeechRecognitionCtor() !== null;
}

export function configureRecognition(recognition: RecognitionLike, locale = DEFAULT_SPEECH_LOCALE): void {
  recognition.lang = locale || DEFAULT_SPEECH_LOCALE;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = SPEECH_MAX_ALTERNATIVES;
}

export function createConfiguredRecognition(locale = DEFAULT_SPEECH_LOCALE): RecognitionLike | null {
  if (isNativeSpeechAvailable()) {
    const recognition = createNativeRecognition();
    configureRecognition(recognition, locale);
    return recognition;
  }
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;
  const recognition = new Ctor();
  configureRecognition(recognition, locale);
  return recognition;
}

export function unlockSpeech(): void {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.getVoices();
}

export function isSpeechSynthesisSpeaking(): boolean {
  return 'speechSynthesis' in window && window.speechSynthesis.speaking;
}

export function speakWord(word: string, locale: string): Promise<void> {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  unlockSpeech();
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = locale || DEFAULT_SPEECH_LOCALE;
  utterance.rate = 0.86;
  utterance.pitch = 1.05;
  const voices = window.speechSynthesis.getVoices();
  const match =
    voices.find((voice) => voice.lang === locale) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith((locale || DEFAULT_SPEECH_LOCALE).slice(0, 2).toLowerCase()));
  if (match) utterance.voice = match;

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, Math.max(1800, word.length * 280));
    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
  });
}

export function listenOnce(locale: string, timeoutMs = 6000): Promise<string[]> {
  const recognition = createConfiguredRecognition(locale);
  if (!recognition) {
    return Promise.reject(new Error('Speech recognition is not supported in this browser.'));
  }

  return new Promise((resolve, reject) => {
    configureRecognition(recognition, locale);
    recognition.continuous = false;

    let settled = false;
    const transcripts: string[] = [];

    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        // already stopped
      }
      if (error && transcripts.length === 0) reject(error);
      else resolve(transcripts);
    };

    const timer = window.setTimeout(() => finish(new Error('Listening timed out.')), timeoutMs);

    recognition.onresult = (event) => {
      const fromIndex = event.resultIndex ?? 0;
      for (let i = fromIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        for (let j = 0; j < result.length; j += 1) {
          const text = result[j]?.transcript?.trim();
          if (text) transcripts.push(text);
        }
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') {
        finish();
        return;
      }
      finish(new Error(event.error));
    };

    recognition.onend = () => finish();

    try {
      recognition.start();
    } catch (error) {
      finish(error instanceof Error ? error : new Error('Could not start listening.'));
    }
  });
}
