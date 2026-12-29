import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { OutbackJumpEngine } from '../games/outbackJump';
import { StarBlastersEngine } from '../games/starBlasters';
import type { MiniGameEngine } from '../games/types';
import { playMiniGameSound, unlockAudio } from '../lib/audio';
import { BONUS_GAME_DURATION_MS } from '../lib/bonus';
import type { ChildProfile, MiniGameId } from '../lib/types';

type BonusStage = 'pick' | 'play' | 'result';

interface BonusRewardScreenProps {
  profile: ChildProfile;
  muted: boolean;
  onSkip: () => void;
  onKeepReading: (gameId: MiniGameId | null, score: number) => void;
}

export function BonusRewardScreen({ profile, muted, onSkip, onKeepReading }: BonusRewardScreenProps) {
  const [stage, setStage] = useState<BonusStage>('pick');
  const [gameId, setGameId] = useState<MiniGameId | null>(null);
  const [score, setScore] = useState(0);
  const [hud, setHud] = useState({ score: 0, shields: 3, secondsLeft: Math.ceil(BONUS_GAME_DURATION_MS / 1000) });
  const [soundOn, setSoundOn] = useState(!muted);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MiniGameEngine | null>(null);
  const frameRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const soundOnRef = useRef(soundOn);
  const finishedRef = useRef(false);

  soundOnRef.current = soundOn;

  useEffect(() => {
    void unlockAudio();
    void playMiniGameSound('unlock', muted);
  }, [muted]);

  useEffect(() => {
    if (stage !== 'play' || !gameId) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine: MiniGameEngine =
      gameId === 'outbackJump' ? new OutbackJumpEngine(profile.avatar) : new StarBlastersEngine();
    engineRef.current = engine;
    finishedRef.current = false;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(280, Math.floor(rect.height));
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.floor(width * ratio);
      canvas.height = Math.floor(height * ratio);
      const ctx = canvas.getContext('2d');
      ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
      engine.resize(width, height);
    };
    resize();

    const onKeyDown = (event: KeyboardEvent) => {
      if ([' ', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Spacebar'].includes(event.key)) {
        event.preventDefault();
      }
      engine.keyDown(event.key);
      if (gameId === 'outbackJump' && (event.key === ' ' || event.key === 'ArrowUp')) {
        void playMiniGameSound('jump', !soundOnRef.current);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => engine.keyUp(event.key);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', resize);

    const tick = (time: number) => {
      const last = lastTimeRef.current || time;
      lastTimeRef.current = time;
      engine.update((time - last) / 1000);
      const ctx = canvas.getContext('2d');
      if (ctx) engine.draw(ctx);
      const nextHud = engine.hud();
      setHud(nextHud);
      if (engine.isFinished() && !finishedRef.current) {
        finishedRef.current = true;
        setScore(nextHud.score);
        setStage('result');
        return;
      }
      frameRef.current = window.requestAnimationFrame(tick);
    };
    frameRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', resize);
      engineRef.current = null;
      lastTimeRef.current = 0;
    };
  }, [stage, gameId, profile.avatar]);

  function startGame(nextGame: MiniGameId) {
    setGameId(nextGame);
    setStage('play');
    setHud({ score: 0, shields: 3, secondsLeft: Math.ceil(BONUS_GAME_DURATION_MS / 1000) });
  }

  function finishEarly() {
    const current = engineRef.current?.hud().score ?? hud.score;
    setScore(current);
    setStage('result');
  }

  function canvasPoint(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  const best = gameId ? profile.miniGameBests[gameId] : 0;
  const isNewBest = gameId !== null && score > best;

  if (stage === 'pick') {
    return (
      <main className="screen game-screen bonus-screen" style={{ ['--accent' as string]: profile.color }}>
        <section className="bonus-card">
          <p className="eyebrow">Bonus Game Unlocked!</p>
          <h1>You got 20 words!</h1>
          <p className="lede">Pick a quick game, {profile.name}, or hop straight back to reading.</p>
          <div className="bonus-picks">
            <button type="button" className="bonus-pick" onClick={() => startGame('outbackJump')}>
              <span className="bonus-pick-art" aria-hidden="true">
                {profile.avatar} ⭐
              </span>
              <strong>Outback Jump</strong>
              <span>Tap to hop over logs and catch stars</span>
            </button>
            <button type="button" className="bonus-pick" onClick={() => startGame('starBlasters')}>
              <span className="bonus-pick-art" aria-hidden="true">
                🚀 👾
              </span>
              <strong>Star Blasters</strong>
              <span>Drag or tap arrows to blast silly aliens</span>
            </button>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onSkip}>
            Back to words
          </button>
        </section>
      </main>
    );
  }

  if (stage === 'result') {
    return (
      <main className="screen game-screen bonus-screen" style={{ ['--accent' as string]: profile.color }}>
        <section className="bonus-card">
          <p className="eyebrow">Great playing!</p>
          <h1>Score {score}</h1>
          {isNewBest && <p className="new-best">New Best!</p>}
          <p className="lede">
            {gameId === 'outbackJump' ? 'Outback Jump' : 'Star Blasters'} · Best {Math.max(best, score)}
          </p>
          <button
            type="button"
            className="btn btn-play"
            onClick={() => onKeepReading(gameId, score)}
          >
            Keep Reading
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="screen game-screen bonus-screen bonus-play" style={{ ['--accent' as string]: profile.color }}>
      <header className="bonus-hud">
        <span>Score {hud.score}</span>
        <span>🛡 {hud.shields}</span>
        <span>⏱ {hud.secondsLeft}s</span>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => setSoundOn((value) => !value)}
        >
          {soundOn ? 'Sound on' : 'Muted'}
        </button>
      </header>
      <canvas
        ref={canvasRef}
        className="bonus-canvas"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          const point = canvasPoint(event);
          engineRef.current?.pointerDown(point.x, point.y);
          if (gameId === 'outbackJump') void playMiniGameSound('jump', !soundOnRef.current);
        }}
        onPointerMove={(event) => {
          if (gameId !== 'starBlasters') return;
          const point = canvasPoint(event);
          engineRef.current?.pointerMove(point.x, point.y);
        }}
        onPointerUp={() => engineRef.current?.pointerUp()}
      />
      {gameId === 'starBlasters' && (
        <div className="bonus-thumbs">
          <button
            type="button"
            className="btn btn-listen"
            onPointerDown={() => (engineRef.current as StarBlastersEngine | null)?.setMoveDir(-1)}
            onPointerUp={() => (engineRef.current as StarBlastersEngine | null)?.setMoveDir(0)}
            onPointerLeave={() => (engineRef.current as StarBlastersEngine | null)?.setMoveDir(0)}
          >
            Left
          </button>
          <button
            type="button"
            className="btn btn-listen"
            onPointerDown={() => (engineRef.current as StarBlastersEngine | null)?.setMoveDir(1)}
            onPointerUp={() => (engineRef.current as StarBlastersEngine | null)?.setMoveDir(0)}
            onPointerLeave={() => (engineRef.current as StarBlastersEngine | null)?.setMoveDir(0)}
          >
            Right
          </button>
        </div>
      )}
      <button type="button" className="btn btn-secondary bonus-back" onClick={finishEarly}>
        Back to words
      </button>
    </main>
  );
}
