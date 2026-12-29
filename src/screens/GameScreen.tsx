import { useEffect, useMemo, useRef, useState } from 'react';
import { LEVEL_TITLES } from '../data/sightWords';
import { createAttemptState, encouragement, recordAttempt, remainingAttempts } from '../lib/attempts';
import { playSuccessChime, playTryAgainTone, unlockAudio } from '../lib/audio';
import {
  classifySpeechResult,
  ContinuousListeningController,
  REVEAL_ADVANCE_MS,
  REVEAL_AFTER_SPEECH_MS,
  shouldHoldForSoundingOut,
  STABLE_MISS_MS,
  SUCCESS_ADVANCE_MS,
  type RecognitionSnapshot,
} from '../lib/listening';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSpeaking,
  speakWord,
  unlockSpeech,
} from '../lib/speech';
import { markWordResult, maybeAdvanceLevel, pickSessionWords } from '../lib/progress';
import type { AppSettings, ChildProfile } from '../lib/types';

type Phase = 'ready' | 'listening' | 'success' | 'retry' | 'reveal' | 'done';

interface GameScreenProps {
  profile: ChildProfile;
  settings: AppSettings;
  onExit: () => void;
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

export function GameScreen({ profile, settings, onExit, onProfileChange }: GameScreenProps) {
  const speechSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const [attempts, setAttempts] = useState(() => createAttemptState(settings.maxAttempts));
  const [message, setMessage] = useState(() => readyMessage(speechSupported));
  const [heard, setHeard] = useState('');
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [micOn, setMicOn] = useState(false);

  const word = queue[index] ?? '';
  const triesLeft = remainingAttempts(attempts);
  const wordChars = Math.max(word.replace(/[^A-Za-z]/g, '').length, 1);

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

  wordRef.current = word;
  settingsRef.current = settings;
  phaseRef.current = phase;
  attemptsRef.current = attempts;
  micOnRef.current = micOn;
  indexRef.current = index;
  queueRef.current = queue;
  heardRef.current = heard;

  useEffect(() => {
    const words = pickSessionWords(profile, 10);
    setQueue(words);
    setIndex(0);
    setPhase('ready');
    setAttempts(createAttemptState(settings.maxAttempts));
    setMessage(readyMessage(speechSupported));
    // Start once when the game opens for this child.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const controller = new ContinuousListeningController(
      {
        onHeard: (snapshot) => {
          void handleHeard(snapshot);
        },
        onFatalError: (error) => {
          micOnRef.current = false;
          setMicOn(false);
          setPhase('ready');
          if (error === 'not-allowed' || error === 'service-not-allowed') {
            setMessage('Mic is blocked. Allow it, or use Hear word.');
          } else {
            setMessage('Could not hear that. Try Mic On again, or use Hear word.');
          }
        },
      },
      { locale: settings.locale },
    );
    controllerRef.current = controller;
    return () => {
      clearStableMissTimer();
      controller.disable();
      controllerRef.current = null;
    };
    // Controller is created once; latest state is read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.setLocale(settings.locale);
  }, [settings.locale]);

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

  function pauseListening() {
    controllerRef.current?.pause();
  }

  function muteListening() {
    controllerRef.current?.mute();
  }

  function resumeListeningIfNeeded() {
    if (!micOnRef.current) return;
    const currentPhase = phaseRef.current;
    if (currentPhase === 'success' || currentPhase === 'reveal' || currentPhase === 'done') return;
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

  function rememberHeard(text: string) {
    if (!text || text === heardRef.current) return;
    heardRef.current = text;
    setHeard(text);
  }

  function goNext() {
    busyRef.current = false;
    lastFinalRef.current = '';
    clearStableMissTimer();
    stableMissKeyRef.current = '';
    const previousWord = wordRef.current;
    if (indexRef.current + 1 >= queueRef.current.length) {
      controllerRef.current?.disable();
      micOnRef.current = false;
      setMicOn(false);
      setPhase('done');
      onProfileChange((current) => maybeAdvanceLevel(current));
      return;
    }
    const nextIndex = indexRef.current + 1;
    indexRef.current = nextIndex;
    wordRef.current = queueRef.current[nextIndex] ?? '';
    setIndex(nextIndex);
    setAttempts(createAttemptState(settingsRef.current.maxAttempts));
    heardRef.current = '';
    setHeard('');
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
    if (busyRef.current || phaseRef.current === 'success' || phaseRef.current === 'reveal') return;
    busyRef.current = true;
    clearStableMissTimer();
    muteListening();
    setPhase('success');
    phaseRef.current = 'success';
    setMessage('Yes! You got it!');
    setSessionCorrect((value) => value + 1);
    onProfileChange((current) => markWordResult(current, wordRef.current, true, firstTry));
    void unlockMedia();
    void playSuccessChime(settingsRef.current.muted);
  }

  async function handleMiss(heardText: string) {
    if (busyRef.current || phaseRef.current === 'success' || phaseRef.current === 'reveal') return;
    busyRef.current = true;
    clearStableMissTimer();
    const result = recordAttempt(attemptsRef.current, false);
    setAttempts(result.state);
    attemptsRef.current = result.state;
    rememberHeard(heardText);
    if (result.outcome === 'retry') {
      setPhase('retry');
      phaseRef.current = 'retry';
      setMessage(
        micOnRef.current
          ? `${encouragement(remainingAttempts(result.state))} Mic is still on.`
          : encouragement(remainingAttempts(result.state)),
      );
      lastFinalRef.current = '';
      busyRef.current = false;
      void playTryAgainTone(settingsRef.current.muted);
      return;
    }
    pauseListening();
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
      currentPhase === 'done'
    ) {
      return;
    }

    if (isSpeechSynthesisSpeaking()) return;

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
      if (currentPhase === 'success' || currentPhase === 'reveal' || currentPhase === 'done') return;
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

  async function handleMicToggle() {
    if (!speechSupported || phase === 'success' || phase === 'reveal' || phase === 'done') return;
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
    setPhase('listening');
    setMessage(listeningMessage());
    controllerRef.current?.enable();
  }

  async function handleHearWord() {
    await unlockMedia();
    pauseListening();
    await speakWord(word, settings.locale);
    resumeListeningIfNeeded();
  }

  if (phase === 'done') {
    return (
      <main className="screen game-screen done-screen">
        <section className="done-card">
          <p className="eyebrow">Great session, {profile.name}!</p>
          <h1>You earned more stars</h1>
          <p className="lede">
            {sessionCorrect} of {queue.length} words ticked. Come back soon for another go.
          </p>
          <button type="button" className="btn btn-play" onClick={onExit}>
            Back home
          </button>
        </section>
      </main>
    );
  }

  const micLabel = micOn ? 'Pause mic' : 'Mic On';
  const showHeard = Boolean(heard) && phase !== 'success';

  return (
    <main className="screen game-screen" style={{ ['--accent' as string]: profile.color }}>
      <header className="game-top">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            controllerRef.current?.disable();
            onExit();
          }}
        >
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
          <span className="stat-streak">Streak {profile.streak}</span>
        </div>
      </header>

      <div className="session-track" aria-hidden="true">
        <div
          className="session-fill"
          style={{
            width: `${((index + (phase === 'success' ? 1 : 0)) / Math.max(queue.length, 1)) * 100}%`,
          }}
        />
      </div>
      <p className="session-count">
        Word {Math.min(index + 1, queue.length)} of {queue.length}
      </p>

      <section className={`flashcard ${phase} ${micOn ? 'mic-on' : ''}`} aria-live="polite">
        {phase === 'success' && (
          <div className="tick" aria-label="Correct">
            ✓
          </div>
        )}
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
      </section>

      <div className="game-side">
        <div className="game-controls">
          <button
            type="button"
            className={`btn btn-listen ${micOn ? 'mic-on pulse' : ''}`}
            onClick={() => void handleMicToggle()}
            disabled={!speechSupported || phase === 'success' || phase === 'reveal'}
            aria-pressed={micOn}
          >
            <span className="mic-icon" aria-hidden="true" />
            {micLabel}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void handleHearWord()}>
            Hear word
          </button>
        </div>

        {!speechSupported && (
          <p className="mic-hint">This browser cannot listen. Hear word and parent help still work.</p>
        )}
        {speechSupported && micOn && (
          <p className="mic-hint">Listening stays on for every word. Tap Pause mic if you need a break.</p>
        )}

        <div className="parent-assist">
          <p>Parent help</p>
          <div className="parent-row">
            <button
              type="button"
              className="btn btn-tick"
              onClick={() => void handleCorrect(attempts.used === 0)}
              disabled={phase === 'success' || phase === 'reveal'}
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
              disabled={phase === 'success'}
            >
              {phase === 'reveal' || triesLeft <= 1 ? 'Next' : 'Try again'}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
