import { useEffect, useMemo, useState } from 'react';
import { LEVEL_TITLES } from '../data/sightWords';
import { createAttemptState, encouragement, recordAttempt, remainingAttempts } from '../lib/attempts';
import { playSuccessChime, playTryAgainTone, unlockAudio } from '../lib/audio';
import { speechMatches } from '../lib/matching';
import { markWordResult, maybeAdvanceLevel, pickSessionWords } from '../lib/progress';
import { isSpeechRecognitionSupported, listenOnce, speakWord, unlockSpeech } from '../lib/speech';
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
    ? 'Tap the microphone and say the word.'
    : 'Listening is off here. Use Hear word or parent help.';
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

  const word = queue[index] ?? '';
  const triesLeft = remainingAttempts(attempts);
  const wordChars = Math.max(word.replace(/[^A-Za-z]/g, '').length, 1);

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
    if (phase !== 'success' && phase !== 'reveal') return;
    const delay = phase === 'success' ? 1400 : 2400;
    const timer = window.setTimeout(() => goNext(), delay);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, index]);

  function goNext() {
    if (index + 1 >= queue.length) {
      setPhase('done');
      onProfileChange((current) => maybeAdvanceLevel(current));
      return;
    }
    setIndex((value) => value + 1);
    setAttempts(createAttemptState(settings.maxAttempts));
    setHeard('');
    setPhase('ready');
    setMessage(readyMessage(speechSupported));
  }

  async function unlockMedia() {
    await unlockAudio();
    unlockSpeech();
  }

  async function handleCorrect(firstTry: boolean) {
    await unlockMedia();
    setPhase('success');
    setMessage('Yes! You got it!');
    setSessionCorrect((value) => value + 1);
    onProfileChange((current) => markWordResult(current, word, true, firstTry));
    await playSuccessChime(settings.muted);
  }

  async function handleMiss(heardText: string) {
    const result = recordAttempt(attempts, false);
    setAttempts(result.state);
    setHeard(heardText);
    if (result.outcome === 'retry') {
      setPhase('retry');
      setMessage(encouragement(remainingAttempts(result.state)));
      await playTryAgainTone(settings.muted);
      return;
    }
    setPhase('reveal');
    setMessage(`This word is “${word}”. We'll try it later!`);
    onProfileChange((current) => markWordResult(current, word, false, false));
    if (settings.speakOnMiss) speakWord(word, settings.locale);
  }

  async function handleListen() {
    if (!word || phase === 'listening' || phase === 'success' || phase === 'reveal' || phase === 'done') {
      return;
    }
    await unlockMedia();
    setPhase('listening');
    setMessage('Listening… say the word.');
    try {
      const transcripts = await listenOnce(settings.locale);
      setHeard(transcripts[0] ?? '');
      if (speechMatches(word, transcripts)) {
        await handleCorrect(attempts.used === 0);
      } else {
        await handleMiss(transcripts[0] ?? '');
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      setPhase('ready');
      if (reason === 'not-allowed' || reason === 'service-not-allowed') {
        setMessage('Mic is blocked. Allow it, or use Hear word.');
      } else {
        setMessage('Could not hear that. Try again, or use Hear word.');
      }
    }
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

  return (
    <main className="screen game-screen" style={{ ['--accent' as string]: profile.color }}>
      <header className="game-top">
        <button type="button" className="btn btn-ghost" onClick={onExit}>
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

      <section className={`flashcard ${phase}`} aria-live="polite">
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
        {heard && phase !== 'success' && <p className="heard">Heard: {heard}</p>}
      </section>

      <div className="game-side">
        <div className="game-controls">
          <button
            type="button"
            className={`btn btn-listen ${phase === 'listening' ? 'pulse' : ''}`}
            onClick={() => void handleListen()}
            disabled={!speechSupported || phase === 'listening' || phase === 'success' || phase === 'reveal'}
          >
            <span className="mic-icon" aria-hidden="true" />
            {phase === 'listening' ? 'Listening…' : 'Say the word'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              void unlockMedia();
              speakWord(word, settings.locale);
            }}
          >
            Hear word
          </button>
        </div>

        {!speechSupported && (
          <p className="mic-hint">This browser cannot listen. Hear word and parent help still work.</p>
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
              disabled={phase === 'listening'}
            >
              {phase === 'reveal' || triesLeft <= 1 ? 'Next' : 'Try again'}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
