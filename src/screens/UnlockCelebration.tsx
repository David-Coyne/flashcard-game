import { miniGameInfo } from '../lib/gamesCatalog';
import type { MiniGameId } from '../lib/types';

interface UnlockCelebrationProps {
  gameId: MiniGameId;
  childName: string;
  onContinue: () => void;
}

export function UnlockCelebration({ gameId, childName, onContinue }: UnlockCelebrationProps) {
  const game = miniGameInfo(gameId);
  return (
    <main className="screen game-screen unlock-screen">
      <section className="bonus-card unlock-card">
        <p className="eyebrow">New game unlocked!</p>
        <h1>{game.title}</h1>
        <p className="lede">
          Well done, {childName}! {game.title} is now in the games menu.
        </p>
        <p className="unlock-art" aria-hidden="true">
          {game.art}
        </p>
        <button type="button" className="btn btn-play" onClick={onContinue}>
          Keep Reading
        </button>
      </section>
    </main>
  );
}
