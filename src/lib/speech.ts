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
  results: ArrayLike<{
    isFinal: boolean;
    length: number;
    [index: number]: { transcript: string };
  }>;
}

type RecognitionCtor = new () => RecognitionLike;

export function getSpeechRecognitionCtor(): RecognitionCtor | null {
  const speechWindow = window as typeof window & {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function unlockSpeech(): void {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.getVoices();
}

export function speakWord(word: string, locale: string): void {
  if (!('speechSynthesis' in window)) return;
  unlockSpeech();
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = locale;
  utterance.rate = 0.86;
  utterance.pitch = 1.05;
  const voices = window.speechSynthesis.getVoices();
  const match =
    voices.find((voice) => voice.lang === locale) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(locale.slice(0, 2).toLowerCase()));
  if (match) utterance.voice = match;
  window.speechSynthesis.speak(utterance);
}

export function listenOnce(locale: string, timeoutMs = 6000): Promise<string[]> {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    return Promise.reject(new Error('Speech recognition is not supported in this browser.'));
  }

  return new Promise((resolve, reject) => {
    const recognition = new Ctor();
    recognition.lang = locale;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 5;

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
      for (let i = 0; i < event.results.length; i += 1) {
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
