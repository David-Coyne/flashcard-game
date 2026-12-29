import { unlockAudio } from './audio';
import { ContinuousListeningController, type ContinuousListeningHandlers } from './listening';
import {
  isSpeechRecognitionSupported,
  unlockSpeech,
  type RecognitionLike,
} from './speech';

const PLACEHOLDER_HANDLERS: ContinuousListeningHandlers = {
  onHeard: () => undefined,
};

let playController: ContinuousListeningController | null = null;
let releaseTimer: number | null = null;
let createRecognition: ((locale: string) => RecognitionLike | null) | undefined;

export interface PlayWarmupOptions {
  locale?: string;
  createRecognition?: (locale: string) => RecognitionLike | null;
}

export function setPlayWarmupRecognitionFactory(
  factory?: (locale: string) => RecognitionLike | null,
): void {
  createRecognition = factory;
}

function cancelScheduledRelease(): void {
  if (releaseTimer === null) return;
  window.clearTimeout(releaseTimer);
  releaseTimer = null;
}

function ensureController(locale: string): ContinuousListeningController {
  if (!playController) {
    playController = new ContinuousListeningController(PLACEHOLDER_HANDLERS, {
      locale,
      createRecognition,
    });
  } else {
    playController.setLocale(locale);
  }
  return playController;
}

export function beginPlayWarmup(options: PlayWarmupOptions = {}): ContinuousListeningController | null {
  cancelScheduledRelease();
  void unlockAudio();
  unlockSpeech();

  const locale = options.locale || 'en-AU';
  if (options.createRecognition) createRecognition = options.createRecognition;

  if (!options.createRecognition && !createRecognition && !isSpeechRecognitionSupported()) {
    return playController;
  }

  const controller = ensureController(locale);
  if (!controller.isEnabled()) {
    controller.enableWarmup();
  } else {
    controller.mute({ discard: true });
    if (controller.isPaused() || !controller.isRunning()) controller.resumeWarmup();
  }
  return controller;
}

export function attachPlayListening(
  handlers: ContinuousListeningHandlers,
  locale: string,
): ContinuousListeningController | null {
  cancelScheduledRelease();
  if (!playController) {
    beginPlayWarmup({ locale });
  }
  if (!playController) return null;
  playController.setHandlers(handlers);
  playController.setLocale(locale);
  return playController;
}

export function getPlayListeningController(): ContinuousListeningController | null {
  return playController;
}

export function releasePlayListening(): void {
  cancelScheduledRelease();
  releaseTimer = window.setTimeout(() => {
    releaseTimer = null;
    playController?.disable();
    playController = null;
  }, 0);
}

export function stopPlayListening(): void {
  cancelScheduledRelease();
  playController?.disable();
  playController = null;
}

export function resetPlayWarmupForTests(): void {
  stopPlayListening();
  createRecognition = undefined;
}
