import { useEffect, useMemo, useRef, useState } from 'react';
import { LEVEL_TITLES } from '../data/sightWords';
import { createAttemptState, encouragement, recordAttempt, remainingAttempts } from '../lib/attempts';
import { playSuccessChime, unlockAudio } from '../lib/audio';
import {
  bonusCounterLabel,
  consumeBonusReward,
  consumeGameUnlock,
  pauseMicForBonusGame,
  recordMiniGameScore,
  resumeMicWarmupAfterBonusGame,
} from '../lib/bonus';
import {
  classifySpeechResult,
  ContinuousListeningController,
  isRepeatedCorrectWord,
  REVEAL_ADVANCE_MS,
  REVEAL_AFTER_SPEECH_MS,
  shouldHoldForSoundingOut,
  STABLE_MISS_MS,
  SUCCESS_ADVANCE_MS,
  type RecognitionSnapshot,
} from '../lib/listening';
import { speechMatches } from '../lib/matching';
import {
  attachPlayListening,
  beginPlayWarmup,
  releasePlayListening,
  stopPlayListening,
} from '../lib/playWarmup';
import {
  markWordResult,
  prepareNextSessionBatch,
  resumeOrPickSession,
  shouldAutoContinue,
  withActiveSession,
} from '../lib/progress';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSpeaking,
  speakWord,
  unlockSpeech,
} from '../lib/speech';
import type { AppSettings, ChildProfile, MiniGameId } from '../lib/types';
import { BonusRewardScreen } from './BonusRewardScreen';
import { UnlockCelebration } from './UnlockCelebration';
import {
  SET_INTERMISSION_MS,
  SESSION_WORD_COUNT,
  WARMUP_SECONDS,
  WARMUP_TICK_MS,
  warmupMessage,
} from '../lib/warmup';

type Phase =
  | 'warmup'
  | 'ready'
  | 'listening'
  | 'success'
  | 'retry'
  | 'reveal'
  | 'intermission'
  | 'bonus'
  | 'unlock'
  | 'done';

interface GameScreenProps {
  profile: ChildProfile;
  settings: AppSettings;
  guest?: boolean;
  onExit: () => void;
  onCreateAccount?: () => void;
  onProfileChange: (updater: (profile: ChildProfile) => ChildProfile) => void;
}

function readyMessage(speechSupported: boolean): string {
  return speechSupported
    ? 'Tap Mic On and say the word. The microphone stays on until you pause it.'
    : 'Listening is off here. Use Hear word or parent help.';
}

function listeningMessage(): string {
  return 'Mic On (Listening…)';
}

export function GameScreen({
  profile,
  settings,
  guest = false,
  onExit,
  onCreateAccount,
  onProfileChange,
}: GameScreenProps) {
  const speechSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('warmup');
  const [attempts, setAttempts] = useState(() => createAttemptState(settings.maxAttempts));
  const [message, setMessage] = useState(() => warmupMessage(speechSupported));
  const [heard, setHeard] = useState('');
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [setCorrect, setSetCorrect] = useState(0);
  const [micOn, setMicOn] = useState(false);
  const [warmupLeft, setWarmupLeft] = useState(WARMUP_SECONDS);
  const [micBlocked, setMicBlocked] = useState(false);
  const [shakeCard, setShakeCard] = useState(false);

  const word = queue[index] ?? '';
  const triesLeft = remainingAttempts(attempts);
  const wordChars = Math.max(word.replace(/[^A-Za-z]/g, '').length, 1);
  const warmingUp = phase === 'warmup';
  const celebratingSet = phase === 'intermission';

  const wordRef = useRef(word);
  const settingsRef = useRef(settings);
  const phaseRef = useRef(phase);
  const attemptsRef = useRef(attempts);
  const micOnRef = useRef(micOn);
  const busyRef = useRef(false);
  const lastFinalRef = useRef('');
  const controllerRef = useRef<ContinuousListeningController | null>(null);
  const indexRef = useRef(index);
  const queueRef = useRef(queue);
  const heardRef = useRef(heard);
  const stableMissTimerRef = useRef<number | null>(null);
  const stableMissKeyRef = useRef('');
  const profileRef = useRef(profile);
  const setCorrectRef = useRef(setCorrect);
  const intermissionTimerRef = useRef<number | null>(null);
  const micBlockedRef = useRef(micBlocked);
  const pendingBonusRef = useRef(profile.bonusRewardPending);
  const bonusMicResumeRef = useRef(false);
  const warmupAfterBonusRef = useRef(false);
  const lastCorrectWordRef = useRef('');

  wordRef.current = word;
  settingsRef.current = settings;
  phaseRef.current = phase;
  attemptsRef.current = attempts;
  micOnRef.current = micOn;
  indexRef.current = index;
  queueRef.current = queue;
  heardRef.current = heard;
  profileRef.current = profile;
  setCorrectRef.current = setCorrect;
  micBlockedRef.current = micBlocked;

  useEffect(() => {
    startRound({ keepWarmMic: true });
    // Start once when the game opens for this child.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handlers = {
      onHeard: (snapshot: RecognitionSnapshot) => {
        void handleHeard(snapshot);
      },
      onFatalError: (error: string) => {
        micOnRef.current = false;
        setMicOn(false);
        setMicBlocked(true);
        micBlockedRef.current = true;
        if (phaseRef.current === 'warmup' || phaseRef.current === 'intermission') {
          return;
        }
        setPhase('ready');
        if (error === 'not-allowed' || error === 'service-not-allowed') {
          setMessage('Mic is blocked. Allow it, or use Hear word.');
        } else {
          setMessage('Could not hear that. Try Mic On again, or use Hear word.');
        }
      },
    };
    const controller = attachPlayListening(handlers, settings.locale);
    controllerRef.current = controller;
    if (controller?.isEnabled()) {
      micOnRef.current = true;
      setMicOn(true);
    }
    return () => {
      clearStableMissTimer();
      clearIntermissionTimer();
      releasePlayListening();
      controllerRef.current = null;
    };
    // Controller is attached once; latest state is read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.setLocale(settings.locale);
  }, [settings.locale]);

  useEffect(() => {
    if (phase !== 'warmup') return;
    if (warmupLeft <= 0) {
      finishWarmup();
      return;
    }
    const timer = window.setTimeout(() => {
      setWarmupLeft((value) => value - 1);
    }, WARMUP_TICK_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, warmupLeft]);

  useEffect(() => {
    if (phase !== 'success' && phase !== 'reveal') return;
    const delay = phase === 'success' ? SUCCESS_ADVANCE_MS : REVEAL_ADVANCE_MS;
    let cancelled = false;
    let timer = window.setTimeout(() => {
      void finishCelebration();
    }, delay);

    async function finishCelebration() {
      if (phaseRef.current === 'reveal') {
        const started = Date.now();
        let waitedForSpeech = false;
        while (isSpeechSynthesisSpeaking() && Date.now() - started < 2500) {
          waitedForSpeech = true;
          await new Promise((resolve) => window.setTimeout(resolve, 50));
          if (cancelled) return;
        }
        if (waitedForSpeech) {
          await new Promise((resolve) => window.setTimeout(resolve, REVEAL_AFTER_SPEECH_MS));
          if (cancelled) return;
        }
      }
      if (!cancelled) goNext();
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, index]);

  function persistSession(index = indexRef.current, setCorrect = setCorrectRef.current) {
    const words = queueRef.current;
    onProfileChange((current) =>
      withActiveSession(
        current,
        words.length > 0 && index < words.length ? { words, index, setCorrect } : null,
      ),
    );
  }

  function startRound(options: { keepWarmMic: boolean }) {
    const resumed = resumeOrPickSession(profileRef.current, SESSION_WORD_COUNT);
    const words = resumed.words;
    queueRef.current = words;
    indexRef.current = resumed.index;
    wordRef.current = words[resumed.index] ?? '';
    setQueue(words);
    setIndex(resumed.index);
    setAttempts(createAttemptState(settingsRef.current.maxAttempts));
    setHeard('');
    heardRef.current = '';
    setSetCorrect(resumed.setCorrect);
    setCorrectRef.current = resumed.setCorrect;
    persistSession(resumed.index, resumed.setCorrect);
    setWarmupLeft(WARMUP_SECONDS);
    setPhase('warmup');
    warmupAfterBonusRef.current = false;
    lastCorrectWordRef.current = '';
    phaseRef.current = 'warmup';
    setMessage(warmupMessage(speechSupported && !micBlockedRef.current));
    if (!options.keepWarmMic) {
      beginPlayWarmup({ locale: settingsRef.current.locale });
      const controller = attachPlayListening(
        {
          onHeard: (snapshot) => {
            void handleHeard(snapshot);
          },
          onFatalError: (error) => {
            micOnRef.current = false;
            setMicOn(false);
            setMicBlocked(true);
            micBlockedRef.current = true;
            if (phaseRef.current === 'warmup' || phaseRef.current === 'intermission') return;
            setPhase('ready');
            setMessage(
              error === 'not-allowed' || error === 'service-not-allowed'
                ? 'Mic is blocked. Allow it, or use Hear word.'
                : 'Could not hear that. Try Mic On again, or use Hear word.',
            );
          },
        },
        settingsRef.current.locale,
      );
      controllerRef.current = controller;
      if (controller?.isEnabled()) {
        micOnRef.current = true;
        setMicOn(true);
      }
    }
  }

  function finishWarmup() {
    if (phaseRef.current !== 'warmup') return;
    setWarmupLeft(0);
    warmupAfterBonusRef.current = false;
    const controller = controllerRef.current;
    const canListen = Boolean(controller?.isEnabled()) && !micBlockedRef.current;
    if (canListen && controller) {
      controller.unmute();
      if (controller.isPaused() || !controller.isRunning()) controller.resume();
      micOnRef.current = true;
      setMicOn(true);
      setPhase('listening');
      phaseRef.current = 'listening';
      setMessage(listeningMessage());
      return;
    }
    micOnRef.current = false;
    setMicOn(false);
    setPhase('ready');
    phaseRef.current = 'ready';
    setMessage(
      micBlockedRef.current
        ? 'Mic is blocked. Allow it, or use Hear word.'
        : readyMessage(speechSupported),
    );
  }

  function skipWarmup() {
    finishWarmup();
  }

  function pauseListening() {
    controllerRef.current?.pause();
  }

  function muteListening(discard = false) {
    controllerRef.current?.mute(discard ? { discard: true } : {});
  }

  function resumeListeningIfNeeded() {
    if (!micOnRef.current) return;
    const currentPhase = phaseRef.current;
    if (
      currentPhase === 'success' ||
      currentPhase === 'reveal' ||
      currentPhase === 'done' ||
      currentPhase === 'warmup' ||
      currentPhase === 'intermission' ||
      currentPhase === 'bonus'
    ) {
      return;
    }
    const controller = controllerRef.current;
    if (!controller) return;
    controller.unmute();
    if (phaseRef.current === 'success' || phaseRef.current === 'reveal' || phaseRef.current === 'done') {
      return;
    }
    if (controller.isPaused() || !controller.isRunning()) controller.resume();
    setPhase((current) => (current === 'retry' ? current : 'listening'));
    if (phaseRef.current !== 'retry') setMessage(listeningMessage());
  }

  function clearStableMissTimer() {
    if (stableMissTimerRef.current === null) return;
    window.clearTimeout(stableMissTimerRef.current);
    stableMissTimerRef.current = null;
  }

  function clearIntermissionTimer() {
    if (intermissionTimerRef.current === null) return;
    window.clearTimeout(intermissionTimerRef.current);
    intermissionTimerRef.current = null;
  }

  function rememberHeard(text: string) {
    if (!text || text === heardRef.current) return;
    heardRef.current = text;
    setHeard(text);
  }

  function finishSession() {
    persistSession(queueRef.current.length, setCorrectRef.current);
    clearIntermissionTimer();
    controllerRef.current?.disable();
    stopPlayListening();
    micOnRef.current = false;
    setMicOn(false);
    setPhase('done');
    phaseRef.current = 'done';
  }

  function startSetIntermission() {
    busyRef.current = false;
    lastFinalRef.current = '';
    clearStableMissTimer();
    muteListening(true);
    setHeard('');
    heardRef.current = '';
    setPhase('intermission');
    phaseRef.current = 'intermission';
    setMessage(`You ticked ${setCorrectRef.current} of ${queueRef.current.length} words!`);
    clearIntermissionTimer();
    intermissionTimerRef.current = window.setTimeout(() => {
      intermissionTimerRef.current = null;
      continueToNextSet();
    }, SET_INTERMISSION_MS);
  }

  function loadNextSet(options: { startListening: boolean }): boolean {
    const batch = prepareNextSessionBatch(profileRef.current, SESSION_WORD_COUNT);
    if (batch.finishedAll || batch.words.length === 0) {
      finishSession();
      onProfileChange(() => batch.profile);
      return false;
    }
    onProfileChange(() => batch.profile);
    profileRef.current = batch.profile;
    queueRef.current = batch.words;
    indexRef.current = 0;
    wordRef.current = batch.words[0] ?? '';
    setQueue(batch.words);
    setIndex(0);
    setAttempts(createAttemptState(settingsRef.current.maxAttempts));
    setHeard('');
    heardRef.current = '';
    setSetCorrect(0);
    setCorrectRef.current = 0;
    persistSession(0, 0);
    busyRef.current = false;
    lastFinalRef.current = '';
    if (!options.startListening) return true;
    const controller = controllerRef.current;
    if (micOnRef.current && controller?.isEnabled()) {
      controller.unmute();
      if (controller.isPaused() || !controller.isRunning()) controller.resume();
      setPhase('listening');
      phaseRef.current = 'listening';
      setMessage(listeningMessage());
      return true;
    }
    setPhase('ready');
    phaseRef.current = 'ready';
    setMessage(readyMessage(speechSupported));
    return true;
  }

  function continueToNextSet() {
    if (phaseRef.current !== 'intermission') return;
    loadNextSet({ startListening: true });
  }

  function prepareNextWordAfterBonus() {
    const previousWord = wordRef.current;
    if (indexRef.current + 1 >= queueRef.current.length) {
      if (!shouldAutoContinue(settingsRef.current.autoContinue, profileRef.current)) {
        finishSession();
        onProfileChange((current) => prepareNextSessionBatch(current).profile);
        return false;
      }
      if (!loadNextSet({ startListening: false })) return false;
      controllerRef.current?.notifyCardAdvanced(previousWord);
      return true;
    }
    const nextIndex = indexRef.current + 1;
    indexRef.current = nextIndex;
    wordRef.current = queueRef.current[nextIndex] ?? '';
    setIndex(nextIndex);
    setAttempts(createAttemptState(settingsRef.current.maxAttempts));
    heardRef.current = '';
    setHeard('');
    persistSession(nextIndex, setCorrectRef.current);
    controllerRef.current?.notifyCardAdvanced(previousWord);
    return true;
  }

  function startBonusReward() {
    busyRef.current = false;
    lastFinalRef.current = '';
    clearStableMissTimer();
    bonusMicResumeRef.current = pauseMicForBonusGame(controllerRef.current, micOnRef.current);
    setHeard('');
    heardRef.current = '';
    setPhase('bonus');
    phaseRef.current = 'bonus';
  }

  function startWarmupCountdown() {
    setWarmupLeft(WARMUP_SECONDS);
    setPhase('warmup');
    phaseRef.current = 'warmup';
    setHeard('');
    heardRef.current = '';
    setMessage(warmupMessage(speechSupported && !micBlockedRef.current));
  }

  function finishBonusReward(gameId: MiniGameId | null, score: number) {
    pendingBonusRef.current = false;
    onProfileChange((current) => {
      const consumed = consumeBonusReward(current);
      if (!gameId) return consumed;
      return recordMiniGameScore(consumed, gameId, score).profile;
    });
    profileRef.current = consumeBonusReward(profileRef.current);
    const shouldResume = bonusMicResumeRef.current;
    bonusMicResumeRef.current = false;
    if (shouldResume) {
      // Keep the Keep Reading / Back to words click as the user gesture that restarts muted listening.
      beginPlayWarmup({ locale: settingsRef.current.locale });
      const controller = attachPlayListening(
        {
          onHeard: (snapshot) => {
            void handleHeard(snapshot);
          },
          onFatalError: (error) => {
            micOnRef.current = false;
            setMicOn(false);
            setMicBlocked(true);
            micBlockedRef.current = true;
            if (phaseRef.current === 'warmup' || phaseRef.current === 'intermission') return;
            setPhase('ready');
            setMessage(
              error === 'not-allowed' || error === 'service-not-allowed'
                ? 'Mic is blocked. Allow it, or use Hear word.'
                : 'Could not hear that. Try Mic On again, or use Hear word.',
            );
          },
        },
        settingsRef.current.locale,
      );
      controllerRef.current = controller;
      if (resumeMicWarmupAfterBonusGame(controller, true)) {
        micOnRef.current = true;
        setMicOn(true);
      }
    }
    if (!prepareNextWordAfterBonus()) return;
    warmupAfterBonusRef.current = true;
    startWarmupCountdown();
  }

  function goNext() {
    busyRef.current = false;
    lastFinalRef.current = '';
    clearStableMissTimer();
    stableMissKeyRef.current = '';
    if (profileRef.current.pendingGameUnlock) {
      setPhase('unlock');
      phaseRef.current = 'unlock';
      return;
    }
    if (pendingBonusRef.current || profileRef.current.bonusRewardPending) {
      startBonusReward();
      return;
    }
    advanceAfterCard();
  }

  function advanceAfterCard() {
    busyRef.current = false;
    lastFinalRef.current = '';
    clearStableMissTimer();
    stableMissKeyRef.current = '';
    const previousWord = wordRef.current;
    if (indexRef.current + 1 >= queueRef.current.length) {
      if (shouldAutoContinue(settingsRef.current.autoContinue, profileRef.current)) {
        startSetIntermission();
        return;
      }
      finishSession();
      onProfileChange((current) => prepareNextSessionBatch(current).profile);
      return;
    }
    const nextIndex = indexRef.current + 1;
    indexRef.current = nextIndex;
    wordRef.current = queueRef.current[nextIndex] ?? '';
    setIndex(nextIndex);
    setAttempts(createAttemptState(settingsRef.current.maxAttempts));
    heardRef.current = '';
    setHeard('');
    persistSession(nextIndex, setCorrectRef.current);
    controllerRef.current?.notifyCardAdvanced(previousWord);
    if (micOnRef.current) {
      setPhase('listening');
      phaseRef.current = 'listening';
      setMessage(listeningMessage());
      resumeListeningIfNeeded();
    } else {
      setPhase('ready');
      setMessage(readyMessage(speechSupported));
    }
  }

  async function unlockMedia() {
    await unlockAudio();
    unlockSpeech();
  }

  async function handleCorrect(firstTry: boolean) {
    if (
      busyRef.current ||
      phaseRef.current === 'success' ||
      phaseRef.current === 'reveal' ||
      phaseRef.current === 'warmup' ||
      phaseRef.current === 'intermission' ||
      phaseRef.current === 'bonus'
    ) {
      return;
    }
    busyRef.current = true;
    clearStableMissTimer();
    muteListening();
    setPhase('success');
    phaseRef.current = 'success';
    setMessage('Yes! You got it!');
    setSessionCorrect((value) => value + 1);
    setSetCorrect((value) => value + 1);
    setCorrectRef.current += 1;
    lastCorrectWordRef.current = wordRef.current;
    onProfileChange((current) => {
      const next = markWordResult(current, wordRef.current, true, firstTry);
      pendingBonusRef.current = next.bonusRewardPending;
      profileRef.current = next;
      return withActiveSession(next, {
        words: queueRef.current,
        index: indexRef.current,
        setCorrect: setCorrectRef.current,
      });
    });
    void unlockMedia();
    void playSuccessChime(settingsRef.current.muted);
  }

  async function handleMiss(heardText: string) {
    if (
      busyRef.current ||
      phaseRef.current === 'success' ||
      phaseRef.current === 'reveal' ||
      phaseRef.current === 'warmup' ||
      phaseRef.current === 'intermission' ||
      phaseRef.current === 'bonus' ||
      phaseRef.current === 'unlock'
    ) {
      return;
    }
    busyRef.current = true;
    clearStableMissTimer();
    const result = recordAttempt(attemptsRef.current, false);
    setAttempts(result.state);
    attemptsRef.current = result.state;
    rememberHeard(heardText);
    if (result.outcome === 'retry') {
      setPhase('retry');
      phaseRef.current = 'retry';
      setShakeCard(true);
      window.setTimeout(() => setShakeCard(false), 580);
      setMessage(
        micOnRef.current
          ? `${encouragement(remainingAttempts(result.state))} Mic is still on.`
          : encouragement(remainingAttempts(result.state)),
      );
      lastFinalRef.current = '';
      busyRef.current = false;
      return;
    }
    muteListening(true);
    setShakeCard(true);
    window.setTimeout(() => setShakeCard(false), 580);
    setPhase('reveal');
    phaseRef.current = 'reveal';
    setMessage(`This word is “${wordRef.current}”. We'll try it later!`);
    onProfileChange((current) => markWordResult(current, wordRef.current, false, false));
    if (settingsRef.current.speakOnMiss) {
      await speakWord(wordRef.current, settingsRef.current.locale);
    }
  }

  async function handleHeard(snapshot: RecognitionSnapshot) {
    const currentPhase = phaseRef.current;
    if (
      !micOnRef.current ||
      busyRef.current ||
      currentPhase === 'success' ||
      currentPhase === 'reveal' ||
      currentPhase === 'done' ||
      currentPhase === 'warmup' ||
      currentPhase === 'intermission' ||
      currentPhase === 'bonus'
    ) {
      return;
    }

    if (isSpeechSynthesisSpeaking()) return;

    if (shouldIgnoreRepeatedCorrectWord(snapshot)) return;

    const controller = controllerRef.current;
    const decision = classifySpeechResult({
      target: wordRef.current,
      transcripts: snapshot.transcripts,
      isFinal: snapshot.isFinal,
      sensitivity: settingsRef.current.listeningSensitivity,
      paused: controller?.isPaused() ?? false,
      muted: controller?.isMuted() ?? false,
    });

    if (decision === 'ignore') return;

    if (snapshot.heard) rememberHeard(snapshot.heard);

    if (decision === 'match') {
      clearStableMissTimer();
      await handleCorrect(attemptsRef.current.used === 0);
      return;
    }

    if (decision === 'heard') {
      scheduleStableMiss(snapshot);
      return;
    }

    const finalKey = snapshot.transcripts.join('|').toLowerCase();
    if (finalKey && finalKey === lastFinalRef.current) return;
    lastFinalRef.current = finalKey;
    clearStableMissTimer();
    await handleMiss(snapshot.heard);
  }

  function scheduleStableMiss(snapshot: RecognitionSnapshot) {
    const sensitivity = settingsRef.current.listeningSensitivity;
    if (shouldHoldForSoundingOut(wordRef.current, snapshot.transcripts, sensitivity)) {
      clearStableMissTimer();
      return;
    }
    const key = snapshot.transcripts.join('|').toLowerCase();
    if (!key) return;
    if (key === stableMissKeyRef.current && stableMissTimerRef.current !== null) return;
    clearStableMissTimer();
    stableMissKeyRef.current = key;
    stableMissTimerRef.current = window.setTimeout(() => {
      stableMissTimerRef.current = null;
      if (busyRef.current) return;
      const currentPhase = phaseRef.current;
      if (
        currentPhase === 'success' ||
        currentPhase === 'reveal' ||
        currentPhase === 'done' ||
        currentPhase === 'warmup' ||
        currentPhase === 'intermission' ||
        currentPhase === 'bonus'
      ) {
        return;
      }
      if (!micOnRef.current) return;
      if (speechMatchesCurrent(snapshot)) return;
      void handleMiss(snapshot.heard);
    }, STABLE_MISS_MS);
  }

  function speechMatchesCurrent(snapshot: RecognitionSnapshot): boolean {
    return (
      classifySpeechResult({
        target: wordRef.current,
        transcripts: snapshot.transcripts,
        isFinal: false,
        sensitivity: settingsRef.current.listeningSensitivity,
      }) === 'match'
    );
  }

  function shouldIgnoreRepeatedCorrectWord(snapshot: RecognitionSnapshot): boolean {
    const previousCorrect = lastCorrectWordRef.current;
    if (!previousCorrect) return false;
    const sensitivity = settingsRef.current.listeningSensitivity;
    if (speechMatches(wordRef.current, snapshot.transcripts, sensitivity)) return false;
    if (isRepeatedCorrectWord(previousCorrect, snapshot.transcripts, sensitivity, snapshot.heard)) {
      return true;
    }
    return shouldHoldForSoundingOut(previousCorrect, snapshot.transcripts, sensitivity);
  }

  async function handleMicToggle() {
    if (
      !speechSupported ||
      phase === 'success' ||
      phase === 'reveal' ||
      phase === 'done' ||
      phase === 'warmup' ||
      phase === 'intermission'
    ) {
      return;
    }
    await unlockMedia();
    if (micOn) {
      clearStableMissTimer();
      controllerRef.current?.disable();
      micOnRef.current = false;
      setMicOn(false);
      setPhase('ready');
      setMessage(readyMessage(speechSupported));
      return;
    }
    micOnRef.current = true;
    setMicOn(true);
    setMicBlocked(false);
    micBlockedRef.current = false;
    setPhase('listening');
    setMessage(listeningMessage());
    controllerRef.current?.enable();
  }

  async function handleHearWord() {
    if (warmingUp || celebratingSet) return;
    await unlockMedia();
    pauseListening();
    await speakWord(word, settings.locale);
    resumeListeningIfNeeded();
  }

  function handleExit() {
    persistSession();
    clearIntermissionTimer();
    stopPlayListening();
    onExit();
  }

  function handlePlayAgain() {
    beginPlayWarmup({ locale: settings.locale });
    setSessionCorrect(0);
    setMicBlocked(false);
    micBlockedRef.current = false;
    startRound({ keepWarmMic: false });
  }

  if (phase === 'unlock' && profile.pendingGameUnlock) {
    return (
      <UnlockCelebration
        gameId={profile.pendingGameUnlock}
        childName={profile.name}
        guest={guest}
        onCreateAccount={onCreateAccount}
        onContinue={() => {
          onProfileChange((current) => consumeGameUnlock(current));
          profileRef.current = consumeGameUnlock(profileRef.current);
          goNext();
        }}
      />
    );
  }

  if (phase === 'bonus') {
    return (
      <BonusRewardScreen
        profile={profile}
        muted={settings.muted}
        onSkip={() => finishBonusReward(null, 0)}
        onKeepReading={(gameId, score) => finishBonusReward(gameId, score)}
      />
    );
  }

  if (phase === 'done') {
    return (
      <main className="screen game-screen done-screen">
        <section className="done-card">
          <p className="eyebrow">Great session, {profile.name}!</p>
          <h1>You earned more stars</h1>
          <p className="lede">
            {sessionCorrect} words ticked. Come back soon for another go.
          </p>
          <div className="done-actions">
            <button type="button" className="btn btn-play" onClick={handlePlayAgain}>
              Play again
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleExit}>
              Back home
            </button>
          </div>
        </section>
      </main>
    );
  }

  const micLabel = micOn ? (warmingUp ? 'Warming up…' : 'Pause mic') : 'Mic On';
  const showHeard = Boolean(heard) && phase !== 'success' && !warmingUp && !celebratingSet;
  const sessionLabel = warmingUp
    ? 'Get ready'
    : celebratingSet
      ? 'Set complete'
      : `Word ${Math.min(index + 1, queue.length)} of ${queue.length}`;

  return (
    <main className="screen game-screen" style={{ ['--accent' as string]: profile.color }}>
      <header className="game-top">
        <button type="button" className="btn btn-ghost" onClick={handleExit}>
          Home
        </button>
        <div className="game-stats">
          <span className="stat-name">
            {profile.avatar} {profile.name}
          </span>
          <span className="stat-level">
            <span className="level-full">
              Level {profile.currentLevel}: {LEVEL_TITLES[profile.currentLevel - 1]}
            </span>
            <span className="level-short">L{profile.currentLevel}</span>
          </span>
          <span>★ {profile.stars}</span>
          <span className="stat-bonus">{bonusCounterLabel(profile)}</span>
          <span className="stat-streak">Streak {profile.streak}</span>
        </div>
      </header>

      <div className="session-track" aria-hidden="true">
        <div
          className="session-fill"
          style={{
            width: `${((celebratingSet ? queue.length : index + (phase === 'success' ? 1 : 0)) / Math.max(queue.length, 1)) * 100}%`,
          }}
        />
      </div>
      <p className="session-count">{sessionLabel}</p>

      <section
        className={`flashcard ${phase} ${micOn ? 'mic-on' : ''} ${shakeCard ? 'shake-no' : ''}`}
        aria-live="polite"
      >
        {phase === 'success' && (
          <div className="tick" aria-label="Correct">
            ✓
          </div>
        )}
        {warmingUp ? (
          <>
            <p className="countdown-kicker">Get ready!</p>
            <p
              className={`countdown-number${Math.max(warmupLeft, 1) >= 10 ? ' countdown-number-wide' : ''}`}
              aria-label={`${Math.max(warmupLeft, 1)} seconds`}
            >
              {Math.max(warmupLeft, 1)}
            </p>
            <p className="feedback">{message}</p>
            <button type="button" className="btn btn-skip" onClick={skipWarmup}>
              Skip
            </button>
          </>
        ) : celebratingSet ? (
          <>
            <p className="countdown-kicker">Awesome set!</p>
            <p className="set-score">
              {setCorrect} / {queue.length} ticked
            </p>
            <p className="feedback">{message}</p>
            <p className="heard">★ {profile.stars} stars · next 10 coming up</p>
            <button type="button" className="btn btn-skip" onClick={handleExit}>
              Home / Stop
            </button>
          </>
        ) : (
          <>
            <p className="flash-word" style={{ ['--chars' as string]: String(wordChars) }}>
              {word}
            </p>
            <div className="attempt-dots" aria-label={`${triesLeft} tries left`}>
              {Array.from({ length: attempts.maxAttempts }, (_, i) => (
                <span key={i} className={i < attempts.used ? 'dot used' : 'dot'} />
              ))}
            </div>
            <p className="feedback">{message}</p>
            {showHeard && <p className="heard live">Heard: {heard}</p>}
          </>
        )}
      </section>

      <div className="game-side">
        <div className="game-controls">
          <button
            type="button"
            className={`btn btn-listen ${micOn ? 'mic-on pulse' : ''}`}
            onClick={() => void handleMicToggle()}
            disabled={
              !speechSupported ||
              phase === 'success' ||
              phase === 'reveal' ||
              phase === 'warmup' ||
              phase === 'intermission'
            }
            aria-pressed={micOn}
          >
            <span className="mic-icon" aria-hidden="true" />
            {micLabel}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void handleHearWord()}
            disabled={warmingUp || celebratingSet}
          >
            Hear word
          </button>
        </div>

        {!speechSupported && (
          <p className="mic-hint">This browser cannot listen. Hear word and parent help still work.</p>
        )}
        {speechSupported && micOn && !warmingUp && (
          <p className="mic-hint">Listening stays on for every word. Tap Pause mic if you need a break.</p>
        )}
        {speechSupported && warmingUp && !micBlocked && (
          <p className="mic-hint">The mic is warming up. The next word will be ready as soon as the countdown ends.</p>
        )}
        {speechSupported && warmingUp && micBlocked && (
          <p className="mic-hint">Mic is blocked. The next word will still appear, and Hear word plus parent help still work.</p>
        )}

        {settings.parentHelpEnabled && (
          <div className="parent-assist">
            <p>Parent help</p>
            <div className="parent-row">
              <button
                type="button"
                className="btn btn-tick"
                onClick={() => void handleCorrect(attempts.used === 0)}
                disabled={
                  phase === 'success' ||
                  phase === 'reveal' ||
                  phase === 'warmup' ||
                  phase === 'intermission'
                }
              >
                Got it ✓
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (phase === 'reveal' || phase === 'success') {
                    goNext();
                    return;
                  }
                  void handleMiss('');
                }}
                disabled={
                  phase === 'success' || phase === 'warmup' || phase === 'intermission'
                }
              >
                {phase === 'reveal' || triesLeft <= 1 ? 'Next' : 'Try again'}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
