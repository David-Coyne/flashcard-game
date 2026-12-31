import { MINI_GAMES, nextGameUnlock } from '../lib/gamesCatalog';
import type { ChildProfile } from '../lib/types';
import { GuestSavePrompt } from './GuestSavePrompt';

interface GamesMenuScreenProps {
  profile: ChildProfile;
  guest: boolean;
  onBack: () => void;
  onCreateAccount: () => void;
  onPlayGame: (gameId: ChildProfile['unlockedGames'][number]) => void;
}

export function GamesMenuScreen({
  profile,
  guest,
  onBack,
  onCreateAccount,
  onPlayGame,
}: GamesMenuScreenProps) {
  const unlocked = new Set(profile.unlockedGames);
  const next = nextGameUnlock(profile);

  return (
    <main className="screen games-menu-screen" style={{ ['--accent' as string]: profile.color }}>
      <header className="hero compact">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Home
        </button>
        <p className="eyebrow">
          {profile.avatar} {profile.name}
        </p>
        <h1>Games menu</h1>
        <p className="lede">
          {next
            ? `${next.remaining} more correct words to unlock ${next.game.title}.`
            : 'Every bonus game is unlocked. Great reading!'}
        </p>
      </header>

      {next && (
        <p className="unlock-progress">
          Next unlock: {next.progress}/{100}
        </p>
      )}
      {guest && <GuestSavePrompt onCreateAccount={onCreateAccount} />}

      <section className="games-grid" aria-label="Mini games">
        {MINI_GAMES.map((game) => {
          const isUnlocked = unlocked.has(game.id);
          return (
            <article key={game.id} className={`game-tile ${isUnlocked ? 'unlocked' : 'locked'}`}>
              <span className="bonus-pick-art" aria-hidden="true">
                {game.art}
              </span>
              <strong>{game.title}</strong>
              <span>{isUnlocked ? game.blurb : `Unlocks at ${game.unlockAt} correct words`}</span>
              {isUnlocked ? (
                <button type="button" className="btn btn-play" onClick={() => onPlayGame(game.id)}>
                  Play
                </button>
              ) : (
                <span className="locked-label">Locked · {profile.bonusCorrectTotal}/{game.unlockAt}</span>
              )}
            </article>
          );
        })}
      </section>
    </main>
  );
}
